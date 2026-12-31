/**
 * **„Höchstens … Anmeldungen“ in ChurchTools durchsetzen** (G3) – zählen und die Personen-Grenze der Gruppe nachziehen.
 * Gerechnet wird in `@shared/anmeldung/begrenzung`, hier wird nur gelesen, geschrieben und nachgelesen.
 *
 * - **Ein Lesefehler ändert nichts:** Gruppe und Mitglieder müssen vollständig da sein, bevor geschrieben wird.
 * - **Nur `maxMembers`** – Zeitraum und Warteliste bleiben unberührt (der Mail-Abgleich zieht den Anmeldeschluss vor).
 * - **Je Veranstaltung nacheinander** (`nacheinander`): Zählen, Speichern im Fenster, Nachrücken und der Mail-Abgleich
 *   schreiben nie gleichzeitig – sonst hält einer den Stand des anderen für „nicht übernommen“.
 */
import {
  GAESTE_OHNE_ZAHL,
  sollGrenze,
  type Begrenzung,
  type GrenzZahlen,
} from '@shared/anmeldung/begrenzung';
import { SOFORT_DABEI, type AnfrageRegel } from '@shared/anmeldung/anfragen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  belegungAus,
  belegungZahlen,
  lageVon,
  type Veranstaltung,
} from '@shared/anmeldung/uebersicht';
import { ApiError } from '@ui/ct/fehler';
import { ctAlleSeiten } from '@ui/ct/verbindung';
import { setzeAnfrageRegel } from './anfrageRegel';
import {
  aendereEinstellungen,
  anfrageRegelVon,
  anmeldungVon,
  darfVeranstaltungEinrichten,
  einstellungenVon,
  leitungsRollen,
  setzeMaxMembers,
  siehtAlleAnmeldungen,
  speichereAnmeldung,
  wiederherstellen,
  type AnmeldeEinstellungen,
  type Stand,
} from './einrichten';

const laeuft = new Map<number, Promise<unknown>>();

/** **Einer nach dem anderen je Veranstaltung** – ein Fehler hält die Nächsten nicht auf. */
export function nacheinander<T>(id: number, tun: () => Promise<T>): Promise<T> {
  const dran = (laeuft.get(id) ?? Promise.resolve()).then(tun, tun);
  const ende = dran.catch(() => undefined);
  laeuft.set(id, ende);
  void ende.then(() => {
    if (laeuft.get(id) === ende) laeuft.delete(id);
  });
  return dran;
}

/**
 * Frisch gezählt, ohne Leitung – dieselbe Zählung wie Startseite und Liste (`belegungAus`). **Wirft** bei jedem Lesefehler
 * und wenn man nicht alle Anmeldungen sieht: ChurchTools antwortet dann mit einer leeren Liste, nicht mit einem Fehler.
 * `nurBestaetigte` (H3): ohne die Anfragen, auch wenn sie ihren Platz frei halten – beim Bestätigen zählt, wer fest dabei ist.
 */
export async function zaehlen(
  id: number,
  e: OeffentlicheEinstellungen,
  nurBestaetigte = false,
): Promise<GrenzZahlen> {
  const [zaehlung, anfragen] = await Promise.all([zaehlungLesen(id, e), anfrageRegelVon(id)]);
  return zaehlung(nurBestaetigte ? SOFORT_DABEI : anfragen);
}

/** Je Zählweise, was belegt ist (H3) – einmal gelesen. */
export type Zaehlung = (regel: Pick<AnfrageRegel, 'haelt'>) => GrenzZahlen;

/** Wie `zaehlen`, für jede Zählweise – das Fenster „Anmeldung“ sagt damit vor dem Umstellen, was es auslöst. */
export async function zaehlungLesen(id: number, e: OeffentlicheEinstellungen): Promise<Zaehlung> {
  const [mitglieder, leitung] = await Promise.all([
    ctAlleSeiten<Parameters<typeof belegungAus>[0][number]>(`/groups/${id}/members`, 200),
    leitungsRollen(),
  ]);
  // Ohne „Gruppenmitgliedsfelder sehen“ kommen alle ohne Felder, also ohne Anmelde-Nr.
  const dabei = mitglieder.filter((m) => !leitung.has(Number(m.groupTypeRoleId)));
  const felderDa = !dabei.length || dabei.some((m) => m.fields?.length);
  if (!(await siehtAlleAnmeldungen(id, felderDa)))
    throw new ApiError(
      403,
      'Du siehst hier nicht alle Anmeldungen. Zum Zählen brauchst du in ChurchTools „Gruppenmitglieder sehen“ und „Gruppenmitgliedsfelder sehen“.',
    );
  return (regel) => {
    const b = belegungAus(mitglieder, e, leitung, '', regel);
    return {
      ...belegungZahlen(b),
      anmeldungen: b.anmeldungen ?? 0,
      nachzuegler: b.nachzuegler ?? 0,
    };
  };
}

/** Was in ChurchTools steht – und ob dafür geschrieben wurde. `null`: nicht nach Anmeldungen begrenzt. */
export interface Nachgezogen {
  maxPlaetze: number | null;
  geaendert: boolean;
}

/** Zählen und schreiben – nur innerhalb von `nacheinander`. */
async function jetztNachziehen(id: number): Promise<Nachgezogen | null> {
  const e = await einstellungenVon(id);
  if (!e.begrenzung) return null;
  const soll = sollGrenze(e, await zaehlen(id, e))!;
  const ist = (await anmeldungVon(id)).maxPlaetze;
  // Mitarbeiter bearbeiten Anmeldungen, dürfen die Gruppe aber nicht ändern: Dann zieht nach, wer von der Leitung als Nächstes
  // öffnet.
  if (ist === soll || !(await darfVeranstaltungEinrichten(id)))
    return { maxPlaetze: ist, geaendert: false };
  await setzeMaxMembers(id, soll);
  return { maxPlaetze: soll, geaendert: true };
}

/**
 * **Zählen und die Grenze nachziehen** – beim Öffnen, alle zwei Minuten und nach jeder eigenen Änderung. Nur für
 * Personen mit Bearbeiten-Recht aufrufen. Schreibt nur bei einer Abweichung.
 */
export const begrenzungNachziehen = (id: number): Promise<Nachgezogen | null> =>
  nacheinander(id, () => jetztNachziehen(id));

/**
 * **Etwas an den Anmeldungen ändern und danach die Grenze nachziehen** – fürs Nachrücken, Anmelden von Hand und Absagen,
 * auch nach einem Fehler (die Plätze können dafür erhöht worden sein). Scheitert nur das Nachziehen, gilt die Änderung
 * trotzdem; beim nächsten Zählen kommt es nach. Ohne Begrenzung nach Anmeldungen läuft `tun` wie bisher.
 */
export function mitNachziehen<T>(
  id: number,
  e: Pick<OeffentlicheEinstellungen, 'begrenzung'>,
  tun: () => Promise<T>,
): Promise<T> {
  if (!e.begrenzung) return tun();
  return nacheinander(id, async () => {
    try {
      return await tun();
    } finally {
      await jetztNachziehen(id).catch((x: unknown) =>
        console.warn('Begrenzung nach Anmeldungen nicht nachgezogen', x),
      );
    }
  });
}

/**
 * **Das Fenster „Anmeldung“ speichern.** Die Reihenfolge hält auch einen Abbruch mittendrin aus:
 * - **Nach Anmeldungen:** erst zählen, dann die Einstellungen, dann die Grenze in ChurchTools – gleich die richtige, sonst
 *   stünde die Anmeldung kurz offen. Bricht es nach den Einstellungen ab, zieht das nächste Zählen nach.
 * - **Nach Personen:** erst die Grenze in ChurchTools, dann `begrenzung` entfernen. Andersherum bliebe bei einem Abbruch
 *   die Sperrzahl als echte Grenze stehen.
 */
export function speichereAnmeldungMitGrenze(
  id: number,
  a: AnmeldeEinstellungen,
  begrenzung: Begrenzung | null,
  aendern: (e: OeffentlicheEinstellungen) => OeffentlicheEinstellungen,
): Promise<void> {
  return nacheinander(id, async () => {
    if (!begrenzung) {
      await speichereAnmeldung(id, a);
      await aendereEinstellungen(id, (e) => {
        const { begrenzung: _weg, ...ohne } = aendern(e);
        return ohne;
      });
      return;
    }
    const neu = (e: OeffentlicheEinstellungen) => ({
      ...aendern(e),
      begrenzung,
      plaetze: GAESTE_OHNE_ZAHL,
    });
    const zahlen = await zaehlen(id, neu(await einstellungenVon(id)));
    const e = await aendereEinstellungen(id, neu);
    await speichereAnmeldung(id, { ...a, maxPlaetze: sollGrenze(e, zahlen)! });
  });
}

/**
 * **„Rückgängig“** mit der Grenze von jetzt: War der alte Stand nach Anmeldungen begrenzt, steht in seinem `maxPlaetze`
 * die damalige Sperrzahl – gezählt wird darum neu. Ging es damals nach Personen, kommt die Grenze in ChurchTools zuerst
 * zurück (wie in `speichereAnmeldungMitGrenze`). Wie Anfragen zählen (H3), kommt vorher zurück – danach richtet sich das Zählen.
 */
export function standZurueck(id: number, alt: Stand): Promise<void> {
  return nacheinander(id, async () => {
    if (alt.anfragen) await setzeAnfrageRegel(id, alt.anfragen);
    if (alt.einstellungen.begrenzung) {
      const maxPlaetze = sollGrenze(alt.einstellungen, await zaehlen(id, alt.einstellungen))!;
      await wiederherstellen(id, { ...alt, anmeldung: { ...alt.anmeldung, maxPlaetze } });
      return;
    }
    if ((await einstellungenVon(id)).begrenzung) await speichereAnmeldung(id, alt.anmeldung);
    await wiederherstellen(id, alt);
  });
}

/**
 * **Von der Startseite aus** – sie hat die Anmeldungen schon gezählt. Weicht die Grenze in ChurchTools davon ab und darf
 * man die Veranstaltung bearbeiten, wird dort frisch gezählt und nachgezogen. Hält die Startseite nicht auf und wirft nie.
 */
export async function grenzenNachziehen(
  liste: readonly Pick<Veranstaltung, 'id' | 'einstellungen' | 'belegung' | 'maxPlaetze'>[],
): Promise<void> {
  for (const v of liste) {
    const l = lageVon(v);
    // Nicht gezählt (kein Recht, Entwurf) oder nicht nach Anmeldungen begrenzt.
    const soll = l ? sollGrenze(v.einstellungen, l) : undefined;
    if (soll === undefined || soll === v.maxPlaetze) continue;
    try {
      if (await darfVeranstaltungEinrichten(v.id)) await begrenzungNachziehen(v.id);
    } catch (x) {
      console.warn('Begrenzung nach Anmeldungen nicht nachgezogen', v.id, x);
    }
  }
}

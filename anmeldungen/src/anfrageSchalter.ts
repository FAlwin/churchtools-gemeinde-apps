/**
 * **Den Schalter „Leitung bestätigt jede Anmeldung“ umlegen** (H3, Entwurf `entwurf-h3`) – die Reihenfolge beim Speichern und
 * was das Fenster „Anmeldung“ vorher dazu sagt.
 */
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import { ApiError } from '@ui/ct/fehler';
import { LoeschdatumVorbei, ablaeufeNachholen } from './ablaeufe';
import { gleicheRegel, setzeAnfrageRegel } from './anfrageRegel';
import { nacheinander, zaehlungLesen, type Zaehlung } from './begrenzungNachziehen';
import { anfrageRegelVon, darfAblaeufeEinrichten, einstellungenVon } from './einrichten';

export const OHNE_ROUTINEN_RECHT =
  'Damit niemand ohne Nachricht bleibt, gehört zum Bestätigen die Mail „Anfrage eingegangen“. Einrichten kann sie nur, wer in ChurchTools das Recht „Routinen verwalten“ hat.';

/** Freigeben ohne das Recht: Sonst schickt dann ChurchTools seine Standard-Mail – ob auch bei einer Anfrage, ist nicht gemessen. */
export const FREIGEBEN_OHNE_ROUTINEN =
  'Bei dieser Veranstaltung bestätigt die Leitung jede Anmeldung. Dazu gehört die Mail „Anfrage eingegangen“, und einrichten kann sie nur, wer in ChurchTools das Recht „Routinen verwalten“ hat. Bitte lass so jemanden freigeben, oder schalte das Bestätigen unter „Anmeldung“ aus.';

/**
 * **Speichern: erst die Mails, dann der Schalter.** Andersherum bekäme, wer sich dazwischen anmeldet, keine Nachricht und
 * bliebe über das Löschdatum hinaus stehen. Scheitert das Einrichten, bleibt der Schalter aus. Im Entwurf gibt es noch keine
 * Abläufe, dort legt sie das Freigeben an. Beim Ausschalten bleiben sie: Offene Anfragen brauchen sie noch.
 *
 * `alt` ist der Stand in ChurchTools, soweit das Fenster ihn kennt. Ist er gleich `neu`, wird nichts geschrieben – hat jemand
 * anderes inzwischen umgestellt, bleibt das. `merken` meldet, was jetzt dort steht: Scheitert danach das übrige Speichern,
 * bleibt das Fenster offen, und Zurückstellen muss ankommen. `null` heißt „versucht, Ausgang unklar“ – dann wird gelesen.
 */
export async function anfrageRegelSpeichern(
  id: number,
  alt: AnfrageRegel | null,
  neu: AnfrageRegel,
  entwurf: boolean,
  merken: (stand: AnfrageRegel | null) => void,
): Promise<void> {
  if (alt && gleicheRegel(alt, neu)) return;
  await nacheinander(id, async () => {
    const jetzt = alt ?? (await anfrageRegelVon(id));
    if (neu.an && !jetzt.an && !entwurf) {
      if (!(await darfAblaeufeEinrichten(id))) throw new ApiError(403, OHNE_ROUTINEN_RECHT);
      try {
        await ablaeufeNachholen(id, { anfrage: true });
      } catch (x) {
        // Hier gibt es keine Rückfrage zum Löschen – die Meldung nennt den Weg („Datenschutz“).
        throw x instanceof LoeschdatumVorbei ? new ApiError(422, x.message) : x;
      }
    }
    merken(null);
    await setzeAnfrageRegel(id, neu);
    merken(neu);
  });
}

/** Wie viele fest dabei, angefragt und wartend sind – je Zählweise, Personen und Anmeldungen. */
export async function zaehlungZumUmstellen(id: number): Promise<Zaehlung> {
  const e = await einstellungenVon(id);
  // Die Grenze im Fenster kann gerade erst von Personen auf Anmeldungen wechseln – gezählt wird darum beides.
  return zaehlungLesen(id, {
    ...e,
    begrenzung: e.begrenzung ?? { anmeldungen: 1, personen: null },
  });
}

export interface Umstellung {
  alt: AnfrageRegel;
  neu: AnfrageRegel;
  zaehlung: Zaehlung;
  nach: 'personen' | 'anmeldungen';
  /** Plätze bzw. „höchstens … Anmeldungen“, wie es gerade im Fenster steht. `null`: unbegrenzt. */
  grenze: number | null;
  warteliste: boolean;
}

/**
 * **Was das Umstellen auslöst** – vor dem Speichern, mit den Zahlen von jetzt. Niemand ändert dabei seinen Stand, nur gezählt
 * wird anders (gemessen). Wer schon wartet, hält auch danach alle Neuen auf der Warteliste, selbst wenn Plätze frei sind.
 */
export function umstellHinweise(u: Umstellung): string[] {
  const { alt, neu, grenze } = u;
  const z = u.zaehlung(neu);
  const n = z.angefragt ?? 0;
  const hinweise: string[] = [];
  if (alt.an && !neu.an && n > 0)
    hinweise.push(
      n === 1
        ? 'Eine Anfrage ist noch offen. Sie bleibt offen, bis ihr entscheidet. Neue Anmeldungen gelten sofort.'
        : `${n} Anfragen sind noch offen. Sie bleiben offen, bis ihr entscheidet. Neue Anmeldungen gelten sofort.`,
    );
  if (alt.haelt === neu.haelt || n === 0) return hinweise;

  const belegt = u.nach === 'anmeldungen' ? z.anmeldungen : z.belegt;
  const von =
    grenze === null
      ? null
      : u.nach === 'anmeldungen'
        ? `${belegt} von ${grenze} ${grenze === 1 ? 'Anmeldung' : 'Anmeldungen'}`
        : `${belegt} von ${grenze} ${grenze === 1 ? 'Platz' : 'Plätzen'}`;
  if (neu.haelt) {
    if (von && belegt >= grenze!)
      hinweise.push(
        `Mit ${n === 1 ? 'der offenen Anfrage' : `den ${n} offenen Anfragen`} sind es dann ${von}. ${
          u.warteliste
            ? 'Neue Anmeldungen kommen auf die Warteliste.'
            : 'Die Anmeldung ist dann zu.'
        }`,
      );
    return hinweise;
  }
  hinweise.push(
    `${von ? `Belegt sind dann nur noch ${von}. ` : ''}${
      n === 1
        ? 'Die offene Anfrage bleibt offen, zählt aber nicht mehr mit.'
        : `Die ${n} Anfragen bleiben offen, zählen aber nicht mehr mit.`
    }`,
  );
  if (z.wartend > 0)
    hinweise.push(
      `${z.wartend === 1 ? 'Eine Person wartet' : `${z.wartend} Personen warten`}. Lass sie zuerst nachrücken, sonst kommen auch neue Anmeldungen auf die Warteliste.`,
    );
  return hinweise;
}

/**
 * **Nachrücken und Absagen schreiben** (A7-3) – nach dem Plan aus `shared/anmeldung/bewegung.ts`. Gemessen 19.10.2026:
 * - Nachrücken: `PATCH {groupMemberStatus: 'active'}` – ginge auch bei voller Gruppe, darum hebt `platzSchaffen` vorher
 *   die Grenze an (Alwin, 30.12.2026). ChurchTools schickt „war erfolgreich“ – mit eingerichteten
 *   Abläufen (A9-1) stattdessen die Bestätigung mit Betrag. **Kein Rückgängig** (zurück auf die
 *   Warteliste löst die Mail „Du stehst auf der Warteliste“ aus).
 * - Absagen: `DELETE` – keine Mail. Rückgängig: `PUT` mit Rolle, Status, Warteplatz und allen Feldern – keine Mail von
 *   ChurchTools selbst; mit eingerichteten Abläufen kommt die Bestätigung noch einmal (A9-1, echt geprüft 24.10.2026).
 * Jede Person wird vor dem Schreiben frisch gelesen (nicht aus der Liste), jeder Schritt nachgelesen.
 */
import { rohWert, type CtFeldwert } from '@shared/anmeldung/feldwert';
import { ApiError } from '@ui/ct/fehler';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { einmalFelder } from '@shared/anmeldung/liste';
import type {
  AbsagePlan,
  NachrueckPlan,
  NachrueckSchritt,
  NachrueckZahlung,
} from '@shared/anmeldung/bewegung';
import { euroText } from '@shared/anmeldung/preis';
import { NichtUebernommen } from './einrichten';
import { mitNachziehen } from './begrenzungNachziehen';
import { platzSchaffen } from './grenzeAnheben';
import { felderSchreiben } from './zahlung';
import {
  mitgliedAendern,
  mitgliedAnlegen,
  mitgliedEntfernen,
  mitgliedLesen,
} from '@ui/ct/mitglieder';

interface MitgliedRoh {
  personId?: number;
  groupTypeRoleId?: number;
  groupMemberStatus?: string;
  waitinglistPosition?: number | null;
  fields?: { id?: unknown; value?: unknown }[];
}

type Feldwerte = Record<number, CtFeldwert>;

const mitglied = (id: number, personId: number) => mitgliedLesen<MitgliedRoh>(id, personId);

/**
 * Die Felder einer Person, wie ChurchTools sie hält (Auswahl als Options-ID, Mehrfachauswahl als Liste davon, F5c) –
 * zum Kopieren und Zurückschreiben. Gelesen wie überall (`rohWert`).
 */
function rohWerte(m: MitgliedRoh): Map<number, string | string[] | null> {
  const out = new Map<number, string | string[] | null>();
  for (const f of m.fields ?? []) out.set(Number(f.id), rohWert(f.value));
  return out;
}

/** Was beim Nachrücken herauskam – ein Fehler, bevor jemand einen Platz hat, wird geworfen. */
export interface Nachgerueckt {
  /** Wer jetzt einen Platz hat, in der Reihenfolge des Plans. */
  fertig: NachrueckSchritt[];
  /** Mittendrin abgebrochen: Die Übrigen warten weiter. */
  abbruch: {
    fehler: unknown;
    /** Der Betrag bei der ersten Person ließ sich nicht an die anpassen, die jetzt einen Platz haben. */
    betragPruefen: boolean;
  } | null;
}

/** **Nachrücken lassen** – eine Person oder alle Wartenden einer Anmeldung (`familiePlan`). */
export const nachrueckenLassen = (
  id: number,
  e: OeffentlicheEinstellungen,
  plan: NachrueckPlan,
): Promise<Nachgerueckt> => mitNachziehen(id, e, () => nachruecken(id, e, plan));

/** Die Felder einer Zahlung, wie sie geschrieben werden. */
function zahlungFelder(
  f: OeffentlicheEinstellungen['ctFelder'],
  z: NachrueckZahlung | null,
): Feldwerte {
  const felder: Feldwerte = {};
  if (!z || f.betrag === undefined || f.aufschluesselung === undefined) return felder;
  felder[f.betrag] = euroText(z.betragCent);
  felder[f.aufschluesselung] = z.aufschluesselung;
  // Sie beginnt offen – wie bei einer neuen Anmeldung. Auch die der Anmeldung, wenn dort noch 0 € stand: Geerbt von
  // einer bezahlten Absage wäre „bezahlt“ sonst schon angekreuzt.
  if (z.beginntOffen) {
    if (f.bezahlt !== undefined) felder[f.bezahlt] = false;
    if (f.bezahltAm !== undefined) felder[f.bezahltAm] = null;
    if (f.zahlart !== undefined) felder[f.zahlart] = null;
  }
  return felder;
}

/**
 * Erst prüfen, ob alle noch warten, dann die Grenze, dann eine Person nach der anderen: ihre Zahlung (solange sie noch
 * wartet), dann der Platz. Scheitert es bei der ersten, ist alles wie vorher – auch die Grenze. Scheitert es später,
 * behalten die Fertigen ihren Platz (zurück auf die Warteliste löste eine Mail aus) und der Betrag gilt nur für sie.
 */
async function nachruecken(
  id: number,
  e: OeffentlicheEinstellungen,
  plan: NachrueckPlan,
): Promise<Nachgerueckt> {
  const f = e.ctFelder;
  const schritte: NachrueckSchritt[] = [plan, ...plan.weitere];
  for (const s of schritte)
    if ((await mitglied(id, s.personId)).groupMemberStatus !== 'waiting')
      throw new ApiError(
        409,
        `${s.name} steht inzwischen nicht mehr auf der Warteliste. Es ist nichts geändert – bitte die Seite neu laden.`,
      );
  const platz = await platzSchaffen(id, plan.dazu, plan.anheben);

  const fertig: NachrueckSchritt[] = [];
  for (const s of schritte) {
    try {
      await einePersonNachruecken(id, f, s);
      fertig.push(s);
    } catch (fehler) {
      if (!fertig.length) {
        await platz
          .zurueck()
          .catch((y: unknown) => console.warn('Grenze nach Fehler nicht zurückgesetzt', y));
        throw fehler;
      }
      // Zahlt die erste für alle, gilt ihr Betrag jetzt nur noch für die, die einen Platz haben.
      const teil = plan.zahlungTeilweise[fertig.length - 1];
      const betragPruefen =
        !!teil &&
        !(await felderSchreiben(id, teil.personId, zahlungFelder(f, teil), 'die Zahlung').then(
          () => true,
          (y: unknown) => {
            console.warn('Betrag nach Abbruch nicht angepasst', y);
            return false;
          },
        ));
      return { fertig, abbruch: { fehler, betragPruefen } };
    }
  }
  return { fertig, abbruch: null };
}

async function einePersonNachruecken(
  id: number,
  f: OeffentlicheEinstellungen['ctFelder'],
  s: NachrueckSchritt,
): Promise<void> {
  const felder = zahlungFelder(f, s.zahlung);
  const vorher = rohWerte(await mitglied(id, s.personId));
  try {
    if (Object.keys(felder).length) await felderSchreiben(id, s.personId, felder, 'die Zahlung');
    await mitgliedAendern(id, s.personId, { groupMemberStatus: 'active' });
    if ((await mitglied(id, s.personId)).groupMemberStatus !== 'active')
      throw new NichtUebernommen('das Nachrücken');
  } catch (x) {
    // Kam nur die Antwort nicht an, hat sie den Platz vielleicht doch – dann ist nichts zurückzunehmen.
    const da = await mitglied(id, s.personId).catch(() => null);
    if (da?.groupMemberStatus === 'active') return;
    if (Object.keys(felder).length)
      await zuruecksetzen(id, new Map([[s.personId, alteWerte(f, felder, vorher)]]));
    throw x;
  }
}

/** Was in den Feldern stand, bevor `felder` geschrieben wurden – „Bezahlt“ als `true`/`false`, wie gemessen. */
function alteWerte(
  f: OeffentlicheEinstellungen['ctFelder'],
  felder: Feldwerte,
  vorher: Map<number, string | string[] | null>,
): Feldwerte {
  return Object.fromEntries(
    Object.keys(felder).map((k) => {
      const w = vorher.get(Number(k)) ?? null;
      return [k, Number(k) === f.bezahlt ? w === '1' : w];
    }),
  );
}

/** Felder zurückschreiben, so gut es geht – nach einem Fehler; der ursprüngliche Fehler wird danach gemeldet. */
async function zuruecksetzen(id: number, alt: Map<number, Feldwerte>): Promise<void> {
  for (const [personId, felder] of alt)
    await felderSchreiben(id, personId, felder, 'das Zurückschreiben').catch((x: unknown) =>
      console.warn('Zurückschreiben nach Fehler gescheitert', personId, x),
    );
}

/**
 * **Absagen** – Übergabe bzw. neue Zahlung zuerst, dann entfernen. Gibt „Rückgängig“ zurück: Die Person kommt mit
 * Rolle, Status, Warteplatz und allen Antworten zurück, geänderte Felder anderer werden zurückgeschrieben.
 */
export async function absagenLassen(
  id: number,
  e: OeffentlicheEinstellungen,
  plan: AbsagePlan,
): Promise<() => Promise<void>> {
  const zurueck = await mitNachziehen(id, e, () => absagen(id, e, plan));
  return () => mitNachziehen(id, e, zurueck);
}

/** Der neue Stand von „bezahlt“ aus dem Plan – leer, wenn er bleibt, wie er ist. */
function standFelder(f: OeffentlicheEinstellungen['ctFelder'], plan: AbsagePlan): Feldwerte {
  const z = plan.haupt?.stand;
  const felder: Feldwerte = {};
  if (!z) return felder;
  if (f.bezahlt !== undefined) felder[f.bezahlt] = z.bezahlt;
  if (f.bezahltAm !== undefined) felder[f.bezahltAm] = z.bezahltAm;
  if (f.zahlart !== undefined) felder[f.zahlart] = z.zahlart;
  return felder;
}

async function absagen(
  id: number,
  e: OeffentlicheEinstellungen,
  plan: AbsagePlan,
): Promise<() => Promise<void>> {
  const f = e.ctFelder;
  const weg = await mitglied(id, plan.personId);
  const wegWerte = rohWerte(weg);
  const vorher = new Map<number, Feldwerte>();

  const schreiben = async (personId: number, felder: Feldwerte) => {
    vorher.set(personId, alteWerte(f, felder, rohWerte(await mitglied(id, personId))));
    await felderSchreiben(id, personId, felder, 'die Übergabe der Anmeldung');
  };

  if (plan.uebergabeAn !== null) {
    // Kontakt, Unterschrift, Fragen der Anmeldung, Zahlung – wie sie bei der Absagenden stehen.
    const ids = [
      ...einmalFelder(e),
      ...[f.bezahlt, f.bezahltAm, f.zahlart].filter((x): x is number => x !== undefined),
    ];
    const felder: Feldwerte = Object.fromEntries(ids.map((k) => [k, wegWerte.get(k) ?? null]));
    if (f.bezahlt !== undefined) felder[f.bezahlt] = wegWerte.get(f.bezahlt) === '1';
    if (plan.haupt && f.betrag !== undefined && f.aufschluesselung !== undefined) {
      felder[f.betrag] = euroText(plan.haupt.betragCent);
      felder[f.aufschluesselung] = plan.haupt.aufschluesselung;
    }
    // Steht im Plan ein neuer Stand von „bezahlt“, gilt der – nicht der der Absagenden.
    await schreiben(plan.uebergabeAn, { ...felder, ...standFelder(f, plan) });
  } else if (plan.haupt && f.betrag !== undefined && f.aufschluesselung !== undefined) {
    await schreiben(plan.haupt.personId, {
      [f.betrag]: euroText(plan.haupt.betragCent),
      [f.aufschluesselung]: plan.haupt.aufschluesselung,
      ...standFelder(f, plan),
    });
  }

  try {
    await mitgliedEntfernen(id, plan.personId);
    await mitglied(id, plan.personId);
    throw new NichtUebernommen('die Absage');
  } catch (x) {
    // 404 heißt: entfernt (gemessen). Sonst ist sie noch da – dann die Übergabe bzw. neue Zahlung zurücknehmen.
    if (!(x instanceof ApiError && x.status === 404) || x instanceof NichtUebernommen) {
      await zuruecksetzen(id, vorher);
      throw x;
    }
  }

  return async () => {
    const felder: Feldwerte = {};
    for (const [k, v] of wegWerte) if (v !== null && v !== '' && v !== '0') felder[k] = v;
    // Neu anlegen, nie überschreiben – ist sie inzwischen wieder dabei, lehnt ChurchTools ab (403).
    await mitgliedAnlegen(id, plan.personId, {
      groupTypeRoleId: weg.groupTypeRoleId,
      groupMemberStatus: weg.groupMemberStatus,
      ...(weg.groupMemberStatus === 'waiting' && weg.waitinglistPosition
        ? { waitinglistPosition: weg.waitinglistPosition }
        : {}),
      fields: felder,
    });
    const zurueck = await mitglied(id, plan.personId);
    if (zurueck.groupMemberStatus !== weg.groupMemberStatus)
      throw new NichtUebernommen('das Zurückholen');
    for (const [personId, alt] of vorher)
      await felderSchreiben(id, personId, alt, 'das Zurückschreiben');
  };
}

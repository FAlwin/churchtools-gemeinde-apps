/**
 * **Anfragen bestätigen – schreiben** (H3), nach dem Plan aus `@shared/anmeldung/bestaetigen`. Gemessen 30.12.2026, auch mit
 * den Rechten eines Mitarbeiters: `PATCH {groupMemberStatus: 'active'}` geht auch bei voller Gruppe, die Antworten bleiben,
 * und ChurchTools schickt sofort die Bestätigung. **Kein Rückgängig** – die Mail lässt sich nicht zurückholen.
 *
 * Reihenfolge: alle frisch lesen → Grenze anheben → Betrag schreiben und nachlesen (bei einer Übergabe danach die alten
 * Felder leeren) → eine Person nach der anderen bestätigen, die mit dem Betrag zuletzt. Scheitert es, bevor jemand bestätigt
 * ist, steht alles wieder wie vorher. Scheitert es später, bleiben die Bestätigten; „noch einmal“ rechnet aus dem neuen
 * Stand und ergibt dasselbe (`betragOffen`).
 */
import type { BestaetigenPlan, HauptNeu } from '@shared/anmeldung/bestaetigen';
import { werteZumSchreiben, type NachrueckSchritt } from '@shared/anmeldung/bewegung';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { einmalFelder, type ListenAnmeldung } from '@shared/anmeldung/liste';
import { euroText } from '@shared/anmeldung/preis';
import { ApiError } from '@ui/ct/fehler';
import { mitNachziehen } from './begrenzungNachziehen';
import {
  alteWerte,
  einePersonAufnehmen,
  mitglied,
  nichtMehrAngefragt,
  rohWerte,
  zuruecksetzen,
  type Feldwerte,
} from './bewegung';
import { platzSchaffen } from './grenzeAnheben';
import { gruppenfelderLaden } from './mitglieder';
import { felderSchreiben } from './zahlung';

/** Was beim Bestätigen herauskam – ein Fehler, bevor jemand bestätigt ist, wird geworfen. */
export interface Bestaetigt {
  fertig: NachrueckSchritt[];
  /** Mittendrin abgebrochen: Die Übrigen sind weiter angefragt. */
  abbruch: { fehler: unknown } | null;
}

/** **Bestätigen lassen** – ohne Schritte im Plan nur den Betrag richtigstellen (`betragRichtigstellen`). */
export const bestaetigenLassen = (
  id: number,
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  plan: BestaetigenPlan,
): Promise<Bestaetigt> => mitNachziehen(id, e, () => bestaetigen(id, e, x, plan));

async function bestaetigen(
  id: number,
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  plan: BestaetigenPlan,
): Promise<Bestaetigt> {
  for (const s of plan.schritte)
    if ((await mitglied(id, s.personId)).groupMemberStatus !== 'requested')
      throw new ApiError(409, nichtMehrAngefragt(s.name));
  const traeger = plan.haupt?.personId;
  if (
    traeger !== undefined &&
    !plan.schritte.some((s) => s.personId === traeger) &&
    (await mitglied(id, traeger)).groupMemberStatus !== 'active'
  )
    throw new ApiError(
      409,
      'In dieser Anmeldung hat sich inzwischen etwas geändert. Es ist nichts gespeichert – bitte die Seite neu laden.',
    );

  const platz = plan.schritte.length
    ? await platzSchaffen(id, plan.dazu, plan.anheben, true)
    : { zurueck: async () => {} };
  let betragZurueck = async () => {};
  const fertig: NachrueckSchritt[] = [];
  try {
    if (plan.haupt) betragZurueck = await hauptSchreiben(id, e, x, plan.haupt);
    for (const s of plan.schritte) {
      await einePersonAufnehmen(id, e.ctFelder, s, 'die Bestätigung');
      fertig.push(s);
    }
  } catch (fehler) {
    if (fertig.length) return { fertig, abbruch: { fehler } };
    await betragZurueck();
    await platz
      .zurueck()
      .catch((y: unknown) => console.warn('Grenze nach Fehler nicht zurückgesetzt', y));
    throw fehler;
  }
  return { fertig, abbruch: null };
}

/**
 * Die Zahlung der Anmeldung schreiben – und, wenn sie die Person wechselt, alles Einmalige mit (Kontakt, Unterschrift,
 * Fragen der Anmeldung). Erst bei der neuen, dann bei der alten leeren: So fehlt es nie. Gibt „zurück“ her; scheitert es
 * mittendrin, ist es schon zurückgenommen.
 */
async function hauptSchreiben(
  id: number,
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  h: HauptNeu,
): Promise<() => Promise<void>> {
  const f = e.ctFelder;
  if (f.betrag === undefined || f.aufschluesselung === undefined) return async () => {};
  const vorher: [number, Feldwerte][] = [];
  // Zuletzt Geschriebenes zuerst zurück – die alte Person hat ihre Angaben wieder, bevor sie bei der neuen verschwinden.
  const zurueck = () => zuruecksetzen(id, new Map([...vorher].reverse()));
  const schreiben = async (personId: number, felder: Feldwerte) => {
    vorher.push([personId, alteWerte(f, felder, rohWerte(await mitglied(id, personId)))]);
    await felderSchreiben(id, personId, felder, 'den Betrag');
  };
  const betrag: Feldwerte = {
    [f.betrag]: euroText(h.betragCent),
    [f.aufschluesselung]: h.aufschluesselung,
  };
  const bezahlt: Feldwerte = {
    ...(f.bezahlt !== undefined ? { [f.bezahlt]: h.bezahlt } : {}),
    ...(f.bezahltAm !== undefined ? { [f.bezahltAm]: h.bezahltAm } : {}),
    ...(f.zahlart !== undefined ? { [f.zahlart]: h.zahlart } : {}),
  };
  const einmal = einmalFelder(e);
  try {
    if (h.von === null) {
      // „bezahlt“ nur anfassen, wenn es nicht mehr stimmt.
      await schreiben(h.personId, {
        ...betrag,
        ...(h.gezahltCent > 0 && !h.bezahlt ? bezahlt : {}),
      });
    } else if (h.von === 'verlauf') {
      const nurEinmal = Object.fromEntries(
        Object.entries(x.einmal).filter(([k]) => einmal.includes(Number(k))),
      );
      const { felder } = werteZumSchreiben(nurEinmal, await gruppenfelderLaden(id));
      await schreiben(h.personId, { ...felder, ...betrag, ...bezahlt });
    } else {
      const alt = rohWerte(await mitglied(id, h.von));
      await schreiben(h.personId, {
        ...Object.fromEntries(einmal.map((k) => [k, alt.get(k) ?? null])),
        ...betrag,
        ...bezahlt,
      });
      await schreiben(h.von, {
        // Eine Mehrfachauswahl leert man mit einer leeren Liste (F5c).
        ...Object.fromEntries(einmal.map((k) => [k, Array.isArray(alt.get(k)) ? [] : null])),
        ...Object.fromEntries(Object.keys(bezahlt).map((k) => [k, null])),
        ...(f.bezahlt !== undefined ? { [f.bezahlt]: false } : {}),
      });
    }
  } catch (fehler) {
    await zurueck();
    throw fehler;
  }
  return zurueck;
}

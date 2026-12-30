/**
 * **Der eigene Text der Mails und die zweite Mail** (A9-2a, F7b) – was Veranstalter selbst schreiben, wie es in den
 * Beschreibungen der Routinen steht und welche Grenzen gelten. Lag bis G3 in `ablaeufe.ts`; von dort weiter zu haben.
 */
import { z } from 'zod';
import { datumText } from '../ct/datum';

/** Höchstlänge des Betreffs einer Routine-Mail (Schnittstelle: 200). */
export const BETREFF_MAX = 200;

/**
 * **Was Veranstalter an einer Mail selbst schreiben** (A9-2a, Alwin 26.10.2026: fester Rahmen + eigener Absatz). Leer
 * heißt: der Standard (`standardBetreff`, kein eigener Absatz, „Viele Grüße“). Steht als JSON in der **Beschreibung der
 * Routine** – nicht öffentlich, höchstens 1.000 Zeichen, Leerzeichen am Ende schneidet ChurchTools ab (gemessen
 * 26.10.2026); beim Neuschreiben der Schritte bleibt sie stehen. Der Text der Erinnerung (A9-3b, E4) steht mit in der
 * Beschreibung der Routine „Platz“ – beide teilen sich die 1.000 Zeichen.
 */
export interface EigenerText {
  betreff: string;
  absatz: string;
  gruss: string;
  /** F7a, nur Bestätigung: „Alle Angaben mitschicken“ – fehlt bei allem, was vorher gespeichert wurde (= aus). */
  alle?: boolean;
}

export const OHNE_EIGENEN_TEXT: EigenerText = { betreff: '', absatz: '', gruss: '' };

/**
 * **Wann die zweite Mail kommt** (F7b, Klick-Runde 11, Messung M3): gleich nach der Bestätigung, X Tage danach
 * (Warten mit `duration` – zählt in Tagen ab der Bestätigung) oder an einem Datum (`JJJJ-MM-TT`, wie die Erinnerungen).
 */
export type ZweiteWann =
  | { art: 'sofort' }
  | { art: 'tage'; tage: number }
  | { art: 'datum'; datum: string };

/**
 * **Die zweite Mail** (F7b, Alwin 18.11.2026) – eigener Betreff und Text, an jede Person mit Platz; wer nachrückt,
 * bekommt sie dann. `null`: aus. Gespeichert: der Text in der Beschreibung der Routine „Warteliste“ (mit deren Text
 * höchstens 1.000 Zeichen), **wann** in der von „Platz“ – dort stehen ihre Schritte, und beides wird im selben Aufruf
 * geschrieben. So passt beim Lesen der Schritte (`schrittFolge`) immer das „Wann“ zu dem, was in ChurchTools steht.
 */
export interface ZweiteMail {
  wann: ZweiteWann;
  betreff: string;
  text: string;
}

/** Grenzen für „X Tage nach der Anmeldung“. */
export const ZWEITE_TAGE_MIN = 1;
export const ZWEITE_TAGE_MAX = 365;

/** Höchstlänge der Beschreibung einer Routine (Schnittstelle, gemessen: 1.001 → 400). */
export const BESCHREIBUNG_MAX = 1000;

const TextSchema = z.object({
  betreff: z.string().default(''),
  absatz: z.string().default(''),
  gruss: z.string().default(''),
  alle: z.boolean().optional(),
});
const WannSchema = z.discriminatedUnion('art', [
  z.object({ art: z.literal('sofort') }),
  z.object({ art: z.literal('tage'), tage: z.number().int() }),
  z.object({ art: z.literal('datum'), datum: z.string() }),
]);
const EigenSchema = TextSchema.extend({
  v: z.literal(1),
  erinnerung: TextSchema.optional(),
  // F7b: „wann“ in der Beschreibung von „Platz“, Betreff und Text in der von „Warteliste“.
  zweiteWann: WannSchema.optional(),
  zweite: z.object({ betreff: z.string().default(''), text: z.string().default('') }).optional(),
});

/** Die Beschreibung gelesen – `null`, wenn sie nicht von uns stammt. */
function beschreibungLesen(beschreibung: string | null | undefined) {
  if (!beschreibung) return null;
  try {
    const r = EigenSchema.safeParse(JSON.parse(beschreibung));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

const nurText = (t: z.infer<typeof TextSchema>): EigenerText => ({
  betreff: t.betreff,
  absatz: t.absatz,
  gruss: t.gruss,
  ...(t.alle ? { alle: true } : {}),
});

/** Der eigene Text aus der Beschreibung einer Routine. Was nicht von uns stammt (oder leer ist), gilt als „kein eigener“. */
export function eigenerTextAus(beschreibung: string | null | undefined): EigenerText {
  const b = beschreibungLesen(beschreibung);
  return b ? nurText(b) : OHNE_EIGENEN_TEXT;
}

/** F7b: Wann die zweite Mail kommt – aus der Beschreibung der Routine „Platz“; `null`: keine. */
export function zweiteWannAus(beschreibung: string | null | undefined): ZweiteWann | null {
  return beschreibungLesen(beschreibung)?.zweiteWann ?? null;
}

/**
 * **Die zweite Mail** (F7b) aus den Beschreibungen beider Routinen. Fehlt eine Hälfte (nur von Hand in ChurchTools
 * möglich – geschrieben wird erst „Warteliste“, dann „Platz“), gilt sie als aus: lieber keine Mail als eine leere.
 */
export function zweiteMailAus(
  platz: string | null | undefined,
  warte: string | null | undefined,
): ZweiteMail | null {
  const wann = zweiteWannAus(platz);
  const t = beschreibungLesen(warte)?.zweite;
  return wann && t ? { wann, betreff: t.betreff, text: t.text } : null;
}

/** Der eigene Text der Erinnerung (A9-3b) – aus der Beschreibung der Routine „Platz“. */
export function erinnerungsTextAus(beschreibung: string | null | undefined): EigenerText {
  const e = beschreibungLesen(beschreibung)?.erinnerung;
  return e ? nurText(e) : OHNE_EIGENEN_TEXT;
}

const getrimmt = (t: EigenerText): EigenerText => ({
  betreff: t.betreff.trim(),
  absatz: t.absatz.trim(),
  gruss: t.gruss.trim(),
  ...(t.alle ? { alle: true } : {}),
});
const leer = (t: EigenerText) => !t.betreff && !t.absatz && !t.gruss && !t.alle;

/**
 * Der eigene Text als Beschreibung der Routine – `null`, wenn nichts Eigenes da ist. `erinnerung` nur bei der Routine
 * „Platz“ (A9-3b): Sie steht mit in derselben Beschreibung.
 */
export function eigenerTextAlsBeschreibung(
  t: EigenerText,
  erinnerung: EigenerText = OHNE_EIGENEN_TEXT,
  zweite: ZweiteMail | null = null,
): string | null {
  const x = getrimmt(t);
  const er = getrimmt(erinnerung);
  if (leer(x) && leer(er) && !zweite) return null;
  return JSON.stringify({
    v: 1,
    ...x,
    ...(leer(er) ? {} : { erinnerung: er }),
    ...(zweite ? { zweiteWann: zweite.wann } : {}),
  });
}

/** F7b: Die Beschreibung der Routine „Warteliste“ – ihr eigener Text und Betreff + Text der zweiten Mail. */
export function warteBeschreibung(t: EigenerText, zweite: ZweiteMail | null): string | null {
  const x = getrimmt(t);
  if (leer(x) && !zweite) return null;
  return JSON.stringify({
    v: 1,
    ...x,
    ...(zweite ? { zweite: { betreff: zweite.betreff.trim(), text: zweite.text.trim() } } : {}),
  });
}

/**
 * Was am eigenen Text nicht passt – `null`, wenn alles passt. Gezählt wird, was ChurchTools speichern muss – bei der
 * Routine „Platz“ Bestätigung und Erinnerung zusammen (E4).
 */
export function eigenerTextFehler(
  t: EigenerText,
  erinnerung: EigenerText = OHNE_EIGENEN_TEXT,
  zweite: ZweiteMail | null = null,
): string | null {
  if (t.betreff.trim().length > BETREFF_MAX || erinnerung.betreff.trim().length > BETREFF_MAX)
    return `Der Betreff hat höchstens ${BETREFF_MAX} Zeichen.`;
  const laenge = eigenerTextAlsBeschreibung(t, erinnerung, zweite)?.length ?? 0;
  if (laenge > BESCHREIBUNG_MAX)
    return `Eigener Absatz und Gruß sind zusammen zu lang (${laenge - BESCHREIBUNG_MAX} Zeichen zu viel).`;
  return null;
}

/**
 * **Was an Warteliste-Text und zweiter Mail nicht passt** (F7b) – `null`, wenn alles passt. Beide teilen sich die
 * Beschreibung der Routine „Warteliste“. `loeschen`: das Löschdatum – eine zweite Mail an diesem Tag oder danach käme
 * nie an (die Anmeldungen sind dann weg), und das Warten darauf hielte das Löschen auf.
 */
export function warteFehler(
  t: EigenerText,
  zweite: ZweiteMail | null,
  loeschen: string | null = null,
): string | null {
  if (t.betreff.trim().length > BETREFF_MAX)
    return `Der Betreff hat höchstens ${BETREFF_MAX} Zeichen.`;
  if (zweite) {
    if (!zweite.text.trim()) return 'Die zweite Mail braucht einen Text.';
    if (zweite.betreff.trim().length > BETREFF_MAX)
      return `Der Betreff hat höchstens ${BETREFF_MAX} Zeichen.`;
    const w = zweite.wann;
    if (
      w.art === 'tage' &&
      (!Number.isInteger(w.tage) || w.tage < ZWEITE_TAGE_MIN || w.tage > ZWEITE_TAGE_MAX)
    )
      return `Zweite Mail: bitte ${ZWEITE_TAGE_MIN} bis ${ZWEITE_TAGE_MAX} Tage.`;
    if (w.art === 'datum' && !/^\d{4}-\d{2}-\d{2}$/.test(w.datum))
      return 'Zweite Mail: bitte ein Datum wählen.';
    if (w.art === 'datum' && loeschen && w.datum >= loeschen)
      return 'Zweite Mail: Das Datum liegt am Löschdatum oder danach – dann sind die Anmeldungen schon weg.';
  }
  const laenge = warteBeschreibung(t, zweite)?.length ?? 0;
  if (laenge > BESCHREIBUNG_MAX)
    return `Warteliste und zweite Mail sind zusammen zu lang (${laenge - BESCHREIBUNG_MAX} Zeichen zu viel).`;
  return null;
}

/** Wie die Karte „Mails“ und das Fenster den Zeitpunkt nennen. */
export function zweiteWannText(w: ZweiteWann): string {
  if (w.art === 'sofort') return 'gleich nach der Bestätigung';
  if (w.art === 'tage') return `${w.tage === 1 ? '1 Tag' : `${w.tage} Tage`} nach der Anmeldung`;
  return `am ${datumText(w.datum)}`;
}

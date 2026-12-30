/**
 * **Bis wann überwiesen werden soll** – die EINE Stelle für die Zahlungsfrist: „x Tage nach der Anmeldung“ (`fristTage`)
 * oder ein festes Datum (`fristAm`, Rückmeldung einer Freizeit, 29.12.2026), und der Wortlaut für Karte, Mails und „Deine
 * Anmeldung“.
 *
 * Ein festes Datum gibt es nur mit Anmeldeschluss, und es liegt am selben Tag oder danach (Alwin, 29.12.2026) – sonst
 * bekäme jemand bei der Anmeldung ein Datum, das schon vorbei ist. Der Anmeldeschluss gehört ChurchTools und kann sich
 * auch dort ändern: Das Speichern verhindert beides, was es kann (`fristAmProblem`), und die Karte zeigt den Rest.
 *
 * Mit festem Datum steht `fristTage` auf 0: Ein älteres, noch nicht neu hochgeladenes Formular kennt `fristAm` nicht und
 * nennt dann gar keine Frist statt einer falschen.
 */
import { datumText, tagPunkt } from '../ct/datum';
import { tagAusIso } from '../ct/zeit';
import { STANDARD_BEZAHLUNG, type Bezahlung } from './bezahlung';

type Frist = Pick<Bezahlung, 'fristTage' | 'fristAm'>;

/** Der letzte Anmeldetag aus dem Anmeldeschluss von ChurchTools – `null` ohne Anmeldeschluss. */
export function schlussTag(bis: string | null, zeitzone: string): string | null {
  return bis ? tagAusIso(bis, zeitzone) : null;
}

/** **Passt das feste Zahlungsziel zum Anmeldeschluss?** – sonst der Satz, der sagt, warum nicht. `null` = passt. */
export function fristAmProblem(b: Frist, schluss: string | null): string | null {
  if (b.fristAm === undefined) return null;
  if (!schluss)
    return 'Ein festes Zahlungsziel geht nur mit Anmeldeschluss. Trag zuerst bei „Anmeldung“ einen Anmeldeschluss ein.';
  // Noch kein Datum gewählt: Das sagt `pruefeBezahlung`.
  if (b.fristAm && b.fristAm < schluss)
    return `Das Zahlungsziel (${datumText(b.fristAm)}) liegt vor dem Anmeldeschluss (${datumText(schluss)}). Es muss am selben Tag oder danach liegen.`;
  return null;
}

/** Die Bezahlung ohne festes Datum – für Kopie und Vorlage: Das Datum gehört zur alten Veranstaltung, es gilt die Vorgabe. */
export function ohneFristAm(b: Bezahlung): Bezahlung {
  if (!b.fristAm) return b;
  const { fristAm: _alt, ...ohne } = b;
  return { ...ohne, fristTage: STANDARD_BEZAHLUNG.fristTage };
}

/** Für die Karte „Bezahlung“. */
export function fristText(b: Frist): string {
  if (b.fristAm) return `bis ${datumText(b.fristAm)}`;
  return b.fristTage === 0 ? 'keine' : `${b.fristTage} Tage nach der Anmeldung`;
}

/** Ist das feste Zahlungsziel schon vorbei? Dann heißt es „bitte gleich“. */
const vorbei = (b: Frist, heute: string) => !!b.fristAm && b.fristAm < heute;

/** „ gleich“, „ bis zum 03.02.2027“ oder leer – für Texte, die an einem bestimmten Tag entstehen (`heute`). */
export function fristAn(b: Frist, heute: string): string {
  if (vorbei(b, heute)) return ' gleich';
  return b.fristAm ? ` bis zum ${tagPunkt(b.fristAm)}` : '';
}

/**
 * **Der Satz auf „Deine Anmeldung“.** Die Seite weiß nicht, ob schon bezahlt ist – nach dem Datum steht darum nicht für alle
 * „gleich“, sondern nur für die, die noch nicht überwiesen haben.
 */
export function ueberweisenSatz(b: Frist, heute: string): string {
  const frist = b.fristAm
    ? ` bis zum ${tagPunkt(b.fristAm)}`
    : b.fristTage > 0
      ? ` bis ${b.fristTage} Tage nach der Anmeldung`
      : '';
  const danach = vorbei(b, heute) ? ' Hast du noch nicht überwiesen, dann bitte gleich.' : '';
  return `Bitte überweise den Betrag aus deiner Anmeldung${frist}.${danach}`;
}

/**
 * **Derselbe Satz, wenn die Leitung jede Anmeldung bestätigt** (H3) – die Seite weiß nicht, ob das schon geschehen ist.
 * Darum nie „bitte überweise“ ohne die Bedingung.
 */
export function ueberweisenNachBestaetigung(b: Frist, heute: string): string {
  const frist = b.fristAm
    ? vorbei(b, heute)
      ? 'gleich'
      : `bis zum ${tagPunkt(b.fristAm)}`
    : b.fristTage > 0
      ? `innerhalb von ${b.fristTage} Tagen`
      : '';
  return `Bitte überweise erst, wenn die Bestätigung da ist${frist && `, dann ${frist}`}.`;
}

/**
 * **Für die automatische Bestätigung** – sie steht fest in ChurchTools und kennt keinen heutigen Tag; Bedingungen gibt es
 * dort nur für „Feld gefüllt“. Wer nach dem Datum nachrückt, liest darum den zweiten Satz. `§bank§` ersetzt `ablaufMails`.
 */
export function ueberweisenAbsatz(b: Frist): string {
  const frist = b.fristAm
    ? ` bis zum ${tagPunkt(b.fristAm)}`
    : b.fristTage > 0
      ? ` innerhalb von ${b.fristTage} Tagen`
      : '';
  const danach = b.fristAm ? '<p>Ist dieser Tag schon vorbei, überweise bitte gleich.</p>' : '';
  return `<p>Bitte überweise ihn${frist} an:<br>§bank§</p>${danach}`;
}

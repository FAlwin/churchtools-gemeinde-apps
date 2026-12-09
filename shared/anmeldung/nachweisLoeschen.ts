/**
 * **Angaben löschen nach § 72a Abs. 5 SGB VIII** (N5b, Entscheidung E74, Entwurf `n5b-loeschen-v1`) – die EINE Stelle für
 * die Regel „wer erscheint als Vorschlag“ und ihre Texte. Nie wird automatisch gelöscht: Die Vertrauensperson trägt aus
 * oder behält.
 *
 * **Stichtag** einer Person = das späteste von
 * - „zuletzt dabei“: Ende der letzten Veranstaltung mit dieser Art, an der sie teilnahm (im Wert der Angaben, N5b),
 * - „eingetragen am“: Beginn der Mitgliedschaft in der Nachweis-Gruppe,
 * - „behalten“: Tag des letzten „Behalten“.
 *
 * **Vorschlag**, wenn der Stichtag 12 Monate (`LOESCH_VORSCHLAG_JAHRE`) oder länger zurückliegt. **Im Zweifel kein
 * Vorschlag:** Ist der Beginn der Mitgliedschaft unbekannt, gibt es keinen – auch nicht, wenn „zuletzt dabei“ bekannt ist
 * (lieber eine Person zu lange behalten als jemandem fälschlich das Austragen nahelegen).
 *
 * Alles ist rein: „heute“ kommt als `YYYY-MM-DD` herein.
 */
import { tagPunkt } from '../ct/datum';
import { plusJahre } from './nachweisStand';
import type { NachweisZuletzt } from './nachweisAngaben';

/** Nach so vielen Jahren ohne Einsatz erscheint eine Person als Vorschlag (12 Monate). */
export const LOESCH_VORSCHLAG_JAHRE = 1;

/** Das Etikett einer Person, die als Vorschlag erscheint (blau – kein Rot, E74). */
export const LOESCH_ETIKETT = 'seit 12 Monaten ohne Einsatz';

/** Was den Stichtag bestimmt – und damit den Grund im Fenster „Angaben löschen?“. */
export type LoeschGrund =
  | { art: 'zuletzt'; tag: string; veranstaltung: string }
  | { art: 'behalten'; tag: string }
  | { art: 'eingetragen'; tag: string };

/** Was die Regel über eine Person wissen muss. */
export interface LoeschDaten {
  /** Beginn der Mitgliedschaft in der Nachweis-Gruppe (`YYYY-MM-DD`) – `null`, wenn unbekannt. */
  eingetragenAm: string | null;
  zuletzt: NachweisZuletzt | null;
  behalten: string | null;
}

/**
 * **Der Stichtag** – das späteste der drei Daten samt seiner Herkunft; `null`, wenn „eingetragen am“ unbekannt ist. Bei
 * gleichem Tag gilt „zuletzt dabei“ vor „behalten“ vor „eingetragen“ (der Grund, der am meisten sagt).
 */
export function loeschStichtag(p: LoeschDaten): LoeschGrund | null {
  if (!p.eingetragenAm) return null;
  let grund: LoeschGrund = { art: 'eingetragen', tag: p.eingetragenAm };
  if (p.behalten && p.behalten >= grund.tag) grund = { art: 'behalten', tag: p.behalten };
  if (p.zuletzt && p.zuletzt.tag >= grund.tag)
    grund = { art: 'zuletzt', tag: p.zuletzt.tag, veranstaltung: p.zuletzt.veranstaltung };
  return grund;
}

/** **Erscheint die Person als Vorschlag?** Der Grund, wenn der Stichtag 12 Monate oder länger zurückliegt; sonst `null`. */
export function loeschVorschlag(p: LoeschDaten, heute: string): LoeschGrund | null {
  const s = loeschStichtag(p);
  return s && plusJahre(s.tag, LOESCH_VORSCHLAG_JAHRE) <= heute ? s : null;
}

/** Der Grund unter dem Namen im Fenster: „zuletzt dabei: Kinderfreizeit, bis 14.08.2025“. */
export function loeschGrundText(g: LoeschGrund): string {
  switch (g.art) {
    case 'zuletzt':
      return `zuletzt dabei: ${g.veranstaltung}, bis ${tagPunkt(g.tag)}`;
    case 'behalten':
      return `zuletzt behalten am ${tagPunkt(g.tag)}, seitdem keine Veranstaltung`;
    case 'eingetragen':
      return `eingetragen am ${tagPunkt(g.tag)}, seitdem keine Veranstaltung`;
  }
}

/**
 * **„Zuletzt dabei“ nur nach vorn** – das spätere von beiden (ein früheres Ende überschreibt nie ein späteres). Bei gleichem
 * Tag bleibt das Gelesene (kein Schreiben nur wegen eines anderen Namens).
 */
export function zuletztNachVorn(
  alt: NachweisZuletzt | null,
  neu: NachweisZuletzt,
): NachweisZuletzt {
  return alt && alt.tag >= neu.tag ? alt : neu;
}

/** „1 Person“ / „3 Personen“. */
export const personenZahl = (n: number): string => (n === 1 ? '1 Person' : `${n} Personen`);

/** Die Hinweiszeile in der Karte der Art. */
export function loeschHinweisText(n: number): string {
  return `${personenZahl(n)} ${n === 1 ? 'war' : 'waren'} seit 12 Monaten in keiner Veranstaltung mit diesem Nachweis. Arbeiten sie nicht mehr mit, müssen ihre Angaben gelöscht werden (§ 72a SGB VIII).`;
}

/** Die Zeile auf der Startseite („Braucht deine Aufmerksamkeit“). */
export function loeschStartText(artName: string, n: number): string {
  return `${artName}: ${personenZahl(n)} seit 12 Monaten ohne Einsatz – Angaben löschen?`;
}

/** Der Text der Rückfrage – für mehrere aus dem Fenster „Angaben löschen?“ oder einzeln aus „Einsicht festhalten“. */
export function austragenRueckfrage(einzeln: boolean, gruppenName: string): string {
  return einzeln
    ? `Die Angaben zum Nachweis (Einsicht, Ausstellung, Ergebnis) und die Erinnerungen werden gelöscht. Das lässt sich nicht rückgängig machen. In ChurchTools bleibt nur sichtbar, dass die Person in der Gruppe „${gruppenName}“ war.`
    : `Ihre Angaben zum Nachweis (Einsicht, Ausstellung, Ergebnis) und die Erinnerungen werden gelöscht. Das lässt sich nicht rückgängig machen. In ChurchTools bleibt nur sichtbar, dass sie in der Gruppe „${gruppenName}“ war.`;
}

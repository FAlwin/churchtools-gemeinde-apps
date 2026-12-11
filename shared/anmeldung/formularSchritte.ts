/**
 * **Das Formular in Schritten** (Etappe F2a, Entwurf `f2-schritte-v1`, Klick-Runden 7 und 8 am 16.11.2026) – welche
 * Felder auf welcher Seite stehen, welche Seiten gezeigt werden und was auf einer Seite fehlt. Die EINE Stelle dafür
 * für das öffentliche Formular, die Vorschau im Baukasten und die Anmeldung von Hand.
 *
 * - Ein Baustein „Neuer Schritt“ (`typ: 'schritt'`) beginnt eine neue Seite – im Kontakt-Teil wie mitten in den
 *   Fragen je Person. Eine Seite zeigt ihren Teil der Kontakt-Fragen und ihren Teil der Fragen je Person (für alle
 *   Personen untereinander).
 * - Vor dem ersten Baustein steht Schritt 1; sein Name steht in den Einstellungen (`ersterSchritt`).
 * - Die Seiten folgen der Reihenfolge des Formulars (`reihe`): Anmeldungsfragen oben, Personen, Anmeldungsfragen unten
 *   (`unten`, unter dem Kasten). Preis und Datenschutz stehen an ihrer Stelle (A2-3a, E84) – liegt ihre Seite hinter
 *   einer Bedingung, die nicht erfüllt ist, rücken sie auf die nächste gezeigte Seite, sonst auf die letzte (`seiteVon`).
 * - Hat ein Schritt eine Bedingung, wird er übersprungen, solange sie nicht erfüllt ist. Dass dann auch seine Felder
 *   nicht zu sehen sind, regelt `feldSichtbar` (`schrittVon` in `bedingungen.ts`) – so gilt es auch beim Leeren vor
 *   dem Absenden und in der Pflichtprüfung.
 */
import {
  ERSTER_SCHRITT,
  pruefeAntworten,
  type Antworten,
  type Feld,
  type Formular,
  type OeffentlicheEinstellungen,
} from './formular';
import { feldSichtbar } from './bedingungen';
import { nieUebersprungen, reihe } from './reihe';

/**
 * Eine Seite des Formulars. `schritt` = der Baustein, mit dem sie beginnt; `null` = Schritt 1. `anmeldung`: die
 * Anmeldungsfragen über dem Kasten, `unten`: die darunter (A2-3a).
 */
export interface Seite {
  schritt: Feld | null;
  anmeldung: Feld[];
  person: Feld[];
  unten: Feld[];
}

const istSchritt = (x: Feld) => x.typ === 'schritt' && x.zustand !== 'aus';

/** Hat das Formular Schritte? Nur dann gibt es Seiten, Fortschritt und „Weiter“. */
export function mitSchritten(f: Formular): boolean {
  return [...f.anmeldung, ...f.person].some(istSchritt);
}

/**
 * **Die Seiten** in ihrer Reihenfolge – ohne Schritte genau eine. Gezählt wird in der Reihenfolge von `reihe`, der
 * einen Quelle für das Zeichnen und die Seiten. Die Bausteine „Neuer Schritt“ selbst stehen auf keiner Seite.
 */
export function seiten(f: Formular): Seite[] {
  const aus: Seite[] = [{ schritt: null, anmeldung: [], person: [], unten: [] }];
  const r = reihe(f);
  const teile = [
    ['anmeldung', r.oben],
    ['person', r.person],
    ['unten', r.unten],
  ] as const;
  for (const [teil, liste] of teile)
    for (const x of liste) {
      if (istSchritt(x)) aus.push({ schritt: x, anmeldung: [], person: [], unten: [] });
      else if (x.typ !== 'schritt') aus.at(-1)![teil].push(x);
    }
  return aus;
}

/**
 * **Wird die Seite gezeigt?** Schritt 1 immer. Ein Schritt mit Bedingung nur, solange sie erfüllt ist – steht er bei
 * den Fragen je Person, genügt es, wenn sie für eine Person erfüllt ist (für die anderen sind seine Felder dann nicht
 * zu sehen).
 */
export function seiteSichtbar(f: Formular, s: Seite, a: Antworten): boolean {
  if (!s.schritt) return true;
  if (!f.person.includes(s.schritt)) return feldSichtbar(f, s.schritt, a);
  return a.personen.length === 0
    ? feldSichtbar(f, s.schritt, a)
    : a.personen.some((_, i) => feldSichtbar(f, s.schritt!, a, i));
}

/**
 * Die gezeigten Seiten in ihrer Reihenfolge – daraus „Schritt 2 von 3“ und „Weiter“/„Anmelden“. `alle`: schon gebaute
 * Seiten (`seiten` baut bei jedem Aufruf neue) – wer gezeigte und alle vergleicht, muss dieselben übergeben.
 */
export function gezeigteSeiten(f: Formular, a: Antworten, alle: Seite[] = seiten(f)): Seite[] {
  return alle.filter((s) => seiteSichtbar(f, s, a));
}

/**
 * **Ein Schritt im Baukasten** (F2c): seine Nummer – gezählt wie im Formular, Schritt 1 ist der feste Balken oben, also
 * ab 2; bedingte zählen mit – und ob seine Seite noch leer ist (dann blätterte das Formular auf eine Seite ohne Fragen).
 * `null` = kein eingeschalteter Schritt.
 */
export function schrittImBaukasten(f: Formular, x: Feld): { nr: number; leer: boolean } | null {
  const alle = seiten(f);
  const i = alle.findIndex((s) => s.schritt?.id === x.id);
  if (i < 0) return null;
  const s = alle[i];
  return { nr: i + 1, leer: s.anmeldung.length + s.person.length + s.unten.length === 0 };
}

/** Wie der Schritt heißt – Schritt 1 aus den Einstellungen, die übrigen am Baustein. */
export function schrittName(e: Pick<OeffentlicheEinstellungen, 'ersterSchritt'>, s: Seite): string {
  return s.schritt ? s.schritt.frage.trim() : e.ersterSchritt?.trim() || ERSTER_SCHRITT;
}

/**
 * **Auf welcher Seite steht das Feld?** Auf seiner – außer Preis und Datenschutz, wenn ihre Seite übersprungen wird:
 * Dann rücken sie auf die nächste gezeigte Seite, gibt es keine, auf die letzte gezeigte (A2-3a). Sonst ginge eine
 * Anmeldung ohne Einwilligung zum Datenschutz durch. Die EINE Stelle dieser Regel – für das Zeichnen (`useSchritte`)
 * und die Prüfung je Seite (`seiteFehlt`). `gezeigt` aus denselben Seiten wie `alle`.
 */
export function seiteVon(alle: Seite[], gezeigt: Seite[], x: Feld): Seite | undefined {
  const i = alle.findIndex(
    (s) => s.anmeldung.includes(x) || s.person.includes(x) || s.unten.includes(x),
  );
  if (i < 0) return undefined;
  if (!nieUebersprungen(x) || gezeigt.includes(alle[i])) return alle[i];
  return alle.slice(i + 1).find((s) => gezeigt.includes(s)) ?? gezeigt.at(-1);
}

/**
 * **Was auf dieser Seite fehlt** – die Pflichtprüfung des ganzen Formulars (`pruefeAntworten`, dieselbe wie beim
 * Absenden), beschränkt auf die Felder der Seite (`seiteVon`: mit Preis und Datenschutz, die hierher gerückt sind).
 * `alle`: die Seiten, aus denen `s` stammt. Mit `wer`, damit eine Frage „nur für die erste Person“ die weiteren nicht
 * aufhält (`gefragt` in `pruefeAntworten`, A2-3b).
 */
export function seiteFehlt(
  e: Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>,
  a: Antworten,
  s: Seite,
  alle: Seite[],
): string[] {
  const f = e.formular;
  const gezeigt = gezeigteSeiten(f, a, alle);
  const kontakt = new Set(
    f.anmeldung.filter((x) => seiteVon(alle, gezeigt, x) === s).map((x) => x.id),
  );
  const person = new Set(s.person.map((x) => x.id));
  return pruefeAntworten(e, a).filter((pfad) => {
    const teile = pfad.split('.');
    if (teile[0] === 'anmeldung') return kontakt.has(teile[1]);
    if (pfad === 'personen') return person.size > 0;
    if (teile[0] === 'personen') return person.has(teile[2]);
    return false;
  });
}

/**
 * **Die Team-Mail** (Etappe F7c, Entwurf `f7-mails-v1`, Klick-Runden 11 und 12, Messung M2) – nach dem Absenden schickt
 * das Formular über „Leiter kontaktieren“ (`POST /publicgroups/{id}/mailToLeaders`, ohne Login) eine Mail an alle Leiter
 * der Gruppe. Ohne Server-Teil (Alwin ausdrücklich).
 *
 * Gemessen M2 (18.11.2026): Betreff legt ChurchTools fest („Formularanfrage zur Gruppe …“), die Nachricht steht im
 * Kasten „Kommentar“, HTML erscheint als Text. Absender ist die Person, die anmeldet: Antworten gehen an sie.
 * **Gemessen M19 (10.12.2026, Fund 19 im Nutzertest):** ChurchTools liest den Kommentar als **Markdown** – ein einzelner
 * Umbruch verschwindet (darum kam bis dahin alles in einem Absatz an), aber Leerzeilen machen Absätze, „- “-Zeilen eine
 * Aufzählung, `**…**` Fettdruck, zwei Leerzeichen am Zeilenende einen Umbruch. Tabellen gehen nicht. Darum ist die
 * Nachricht jetzt eine Liste „**Frage:** Antwort“ je Anmeldung und je Person (`teamMailTeile` → `alsMarkdown`); Antworten
 * werden geschützt, damit ein `*` oder `#` darin nichts umformatiert.
 *
 * Entschieden (Klick-Runde 12): eine Mail je Anmeldung, auch bei Warteliste (Stand je Person) und wenn jemand noch per
 * Mail bestätigen muss (mit Vermerk); alle Antworten an, die Leitung wählt ab. Bei „Von Hand“ gibt es keine.
 */
import { adresseText } from './adresse';
import { anredeAus } from './anrede';
import { kurzname, leeren } from './bedingungen';
import { fragen } from './druckliste';
import {
  SYSTEMFELDER,
  type Antwort,
  type Antworten,
  type Feld,
  type OeffentlicheEinstellungen,
  type TeamMailEinstellung,
} from './formular';
import { freiAnzeige, freiText } from './freieAntwort';
import { MEHRFACH_TRENNER } from './liste';
import { erziehungText, type PersonErgebnis } from './senden';
import { htmlSicher } from './rundmail';
import { listeAus, listeLesbar } from './zeilenListe';

/** Ohne Einstellung: an, ohne eigenen Text, alle Antworten (Alwin: Standard an). */
export const TEAM_STANDARD: TeamMailEinstellung = { an: true, text: '', ohne: [] };

/** Die Team-Mail einer Veranstaltung – fehlt die Einstellung, der Standard. */
export const teamMailVon = (e: Pick<OeffentlicheEinstellungen, 'teamMail'>): TeamMailEinstellung =>
  e.teamMail ?? TEAM_STANDARD;

/** Die Fragen, die mitkommen können – dieselben wie die Spalten der Tabelle (samt Adresse). */
export const teamFragen = (e: OeffentlicheEinstellungen): Feld[] => fragen(e);

/** Was sich in den eigenen Text einfügen lässt: jede Frage (Kurzname, gleiche nur einmal) und die Anmelde-Nr. */
export function teamBausteinNamen(e: OeffentlicheEinstellungen): string[] {
  const nr = SYSTEMFELDER.find((x) => x.id === 'nr')!.name;
  return [...new Set([...teamFragen(e).map((f) => kurzname(f)), nr])];
}

/**
 * **Eine Antwort aus dem Formular als Text** – wie sie in der Team-Mail steht: Ankreuzen „ja“, Mehrfachauswahl mit
 * `MEHRFACH_TRENNER`, die freie Antwort als ihr Text (wie in Tabelle und Druckliste, `freiAnzeige`), Adresse und
 * Erziehungsberechtigte lesbar, die Unterschrift nur als „unterschrieben“. `null`: nicht beantwortet.
 */
export function antwortAlsText(f: Feld, teil: Record<string, Antwort>): string | null {
  const w = teil[f.id];
  if (w === undefined || w === '' || w === false) return null;
  const frei = (a: string) => freiAnzeige(f, a, freiText(teil, f.id));
  switch (f.typ) {
    case 'check':
      return 'ja';
    case 'adresse':
      return adresseText(w) || null;
    // E77: nur die zwei Worte des Felds – alles andere ist keine Antwort.
    case 'anrede':
      return anredeAus(w, f);
    case 'erziehungsberechtigte':
      return erziehungText(w);
    case 'unterschrift':
      return 'unterschrieben';
    // F6b: die Liste so lesbar wie in ChurchTools (Kopfzeile + eine Zeile je Eintrag; Umbrüche macht `zeile` zu „, “).
    case 'liste':
      return (f.liste && listeLesbar(f.liste, listeAus(w))) || null;
    case 'multi':
      return Array.isArray(w) && w.length ? w.map(frei).join(MEHRFACH_TRENNER) : null;
    default:
      return typeof w === 'string' && w.trim() ? frei(w.trim()) : null;
  }
}

/** Wer in dieser Anmeldung angekommen ist – je Person ihr Stand. Offen gebliebene gehören nicht in die Team-Mail. */
export interface TeamPerson {
  index: number;
  name: string;
  ergebnis: PersonErgebnis;
}

const STAND: Partial<Record<PersonErgebnis, string>> = {
  angemeldet: 'angemeldet',
  angefragt: 'angefragt',
  warteliste: 'Warteliste',
  bestaetigen: 'muss die Anmeldung noch per Mail bestätigen',
};

/** Personen, die in die Team-Mail gehören: angemeldet, angefragt, auf der Warteliste oder noch zu bestätigen. */
export const teamPersonen = (personen: readonly TeamPerson[]): TeamPerson[] =>
  personen.filter((p) => STAND[p.ergebnis] !== undefined);

/** Ein Teil der Team-Mail: Absatz (Zeilen mit Umbruch), fette Zeile mit Zusatz, oder Liste „Frage: Antwort“. */
export type TeamTeil =
  | { art: 'absatz'; zeilen: string[] }
  | { art: 'kopf'; fett: string; zusatz?: string }
  | { art: 'liste'; punkte: { frage: string; antwort: string }[] };

/** Umbrüche in einer Antwort werden „, “ – in einem Listenpunkt hat nur eine Zeile Platz. */
const einzeilig = (x: string) => x.replace(/\s*\n\s*/g, ', ');

/**
 * **Die Teile der Team-Mail** – eigener Text mit gefüllten `[Frage]` (Absätze und Zeilen bleiben), Anmelde-Nr., die
 * Antworten zur Anmeldung, dann je Person Name, Stand und ihre Antworten. Ausgeblendetes zählt nicht (`leeren`, wie beim
 * Absenden). `wert` ersetzt die Antworten – für die Vorschau im Fenster. Daraus werden Mail (`teamMailText`) und
 * Vorschau (`teamMailHtml`) – eine Quelle, damit beide dasselbe zeigen.
 */
export function teamMailTeile(
  e: OeffentlicheEinstellungen,
  roh: Antworten,
  personen: readonly TeamPerson[],
  nr?: string,
  wert: (f: Feld, teil: Record<string, Antwort>) => string | null = antwortAlsText,
): TeamTeil[] {
  const a = leeren(e.formular, roh);
  const t = teamMailVon(e);
  const jePerson = (f: Feld) => e.formular.person.includes(f);
  const dabei = teamPersonen(personen);
  const teilVon = (p: TeamPerson) => a.personen[p.index] ?? {};
  const nrName = SYSTEMFELDER.find((x) => x.id === 'nr')!.name;

  /** `[Frage]` → die Antwort; je Person die verschiedenen Antworten aller Personen. Unbekanntes bleibt stehen. */
  const eigen = t.text
    .replace(/\r\n?/g, '\n')
    .replace(/\[([^[\]\n]+)\]/g, (ganz, name: string) => {
      if (name === nrName) return nr ?? '–';
      const f = teamFragen(e).find((x) => kurzname(x) === name);
      if (!f) return ganz;
      const werte = jePerson(f) ? dabei.map((p) => wert(f, teilVon(p))) : [wert(f, a.anmeldung)];
      const da = [...new Set(werte.filter((x): x is string => !!x).map(einzeilig))];
      return da.length ? da.join(', ') : '–';
    })
    .trim();

  const mit = teamFragen(e).filter((f) => !t.ohne.includes(f.id));
  const punkte = (felder: Feld[], teil: Record<string, Antwort>) =>
    felder
      .map((f) => {
        const x = wert(f, teil);
        // Fund 21: die ganze Frage (die Mail hat Platz) – gekürzt waren „… (KidsWoche)“ und „… (TeensWoche)“ gleich.
        return x === null ? null : { frage: kurzname(f, Infinity), antwort: einzeilig(x) };
      })
      .filter((x): x is { frage: string; antwort: string } => !!x);

  const teile: TeamTeil[] = [];
  if (eigen)
    for (const absatz of eigen.split(/\n\s*\n/))
      teile.push({ art: 'absatz', zeilen: absatz.split('\n').map((z) => z.trim()) });
  if (nr) teile.push({ art: 'kopf', fett: `${nrName}:`, zusatz: nr });
  const einmal = punkte(
    mit.filter((f) => !jePerson(f)),
    a.anmeldung,
  );
  if (einmal.length) teile.push({ art: 'liste', punkte: einmal });
  for (const p of dabei) {
    teile.push({ art: 'kopf', fett: p.name, zusatz: `(${STAND[p.ergebnis]})` });
    const z = punkte(mit.filter(jePerson), teilVon(p));
    if (z.length) teile.push({ art: 'liste', punkte: z });
  }
  if (dabei.some((p) => p.ergebnis === 'bestaetigen'))
    teile.push({
      art: 'absatz',
      zeilen: [
        'Die Person muss ihre Anmeldung noch per Mail bestätigen – erst dann kommt sie bei euch an.',
      ],
    });
  return teile;
}

/** Zeichen, die Markdown als Formatierung liest (M19) – mit `\\` davor erscheinen sie wörtlich. */
const md = (x: string) => x.replace(/[\\`*_[\]]/g, '\\$&');
/** Am Zeilenanfang machen `#`, `>`, `-`, `+` und „1.“ eine Überschrift, ein Zitat oder eine Liste – auch schützen. */
const mdZeile = (x: string) =>
  md(x)
    .replace(/^([#>+-])/, '\\$1')
    .replace(/^(\d+)([.)])/, '$1\\$2');

/** **Die Nachricht als Markdown** – so, wie ChurchTools sie in der Mail setzt (M19). */
export function alsMarkdown(teile: readonly TeamTeil[]): string {
  return teile
    .map((x) => {
      if (x.art === 'absatz') return x.zeilen.map(mdZeile).join('  \n');
      if (x.art === 'kopf') return `**${md(x.fett)}**${x.zusatz ? ` ${md(x.zusatz)}` : ''}`;
      return x.punkte.map((p) => `- **${md(p.frage)}:** ${md(p.antwort)}`).join('\n');
    })
    .join('\n\n');
}

/** **Die Nachricht als HTML** – für die Vorschau im Fenster „Mails“, aus denselben Teilen wie die Mail. */
export function alsHtml(teile: readonly TeamTeil[]): string {
  return teile
    .map((x) => {
      if (x.art === 'absatz') return `<p>${x.zeilen.map(htmlSicher).join('<br>')}</p>`;
      if (x.art === 'kopf')
        return `<p><b>${htmlSicher(x.fett)}</b>${x.zusatz ? ` ${htmlSicher(x.zusatz)}` : ''}</p>`;
      return `<ul>${x.punkte.map((p) => `<li><b>${htmlSicher(p.frage)}:</b> ${htmlSicher(p.antwort)}</li>`).join('')}</ul>`;
    })
    .join('');
}

/** **Die Nachricht der Team-Mail** (Markdown, M19) – siehe `teamMailTeile`. */
export const teamMailText = (...x: Parameters<typeof teamMailTeile>): string =>
  alsMarkdown(teamMailTeile(...x));

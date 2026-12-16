/**
 * **Reiner Text als HTML** (W5-5-2) – für Beiträge und Termin-Beschreibungen aus ChurchTools. Beides ist dort ein schlichter
 * Text ohne Auszeichnung; er wird deshalb **nicht** als Markdown gedeutet (`**fett**` bliebe sonst nicht, was jemand geschrieben
 * hat – `markdown.ts` ist für die Texte der Bausteine da, die jemand absichtlich so setzt).
 *
 * - **Absätze** an Leerzeilen (`<p>`), **einzelne Zeilenumbrüche** werden `<br>`; `\r\n` gilt wie `\n`.
 * - **Adressen** (nur `http://` und `https://`, Groß-/Kleinschreibung egal) werden zum Link, **gefunden auf dem rohen Text**. Satzzeichen
 *   am Ende (`.,;:!?` und Anführungszeichen) gehören nicht zur Adresse, eine schließende Klammer nur, wenn die Adresse selbst eine öffnende
 *   enthält („Wikipedia-Adressen“). Dann prüft `istErlaubteAdresse` noch einmal – wie bei jedem Link der Website.
 * - **Alles wird geschützt:** Text und Adresse einzeln über `htmlText`/`htmlAttr`, nie ein Stück Rohtext im Ergebnis.
 */
import { htmlAttr, htmlText } from './html';
import { istErlaubteAdresse } from './modell';

/** Ein Stück, das mit `http(s)://` beginnt und bis zum nächsten Leerraum oder Zeichen läuft, das in keiner Adresse stehen darf. */
const ADRESSE = /https?:\/\/[^\s<>"]+/gi;
/** Zeichen am Ende, die zum Satz gehören, nicht zur Adresse. */
const SATZZEICHEN = '.,;:!?\'"„“”‚‘’»«';

const anzahl = (text: string, zeichen: string): number => text.split(zeichen).length - 1;

/** Die Adresse ohne das, was am Ende zum Satz gehört. */
function ohneSatzende(roh: string): string {
  let a = roh;
  for (;;) {
    const letztes = a.slice(-1);
    if (SATZZEICHEN.includes(letztes) || (letztes === ')' && anzahl(a, ')') > anzahl(a, '(')))
      a = a.slice(0, -1);
    else return a;
  }
}

/** Eine Zeile als HTML: Text geschützt, erlaubte Adressen als Link. */
function zeileZuHtml(zeile: string): string {
  let aus = '';
  let ab = 0;
  for (const m of zeile.matchAll(ADRESSE)) {
    const adresse = ohneSatzende(m[0]);
    if (!istErlaubteAdresse(adresse)) continue; // bleibt Text
    aus += htmlText(zeile.slice(ab, m.index));
    aus += `<a href="${htmlAttr(adresse)}" rel="noopener">${htmlText(adresse)}</a>`;
    ab = m.index + adresse.length;
  }
  return aus + htmlText(zeile.slice(ab));
}

/** Reiner Text → `<p>…</p>` je Absatz; leerer oder weißer Text ergibt `''`. */
export function reinTextZuHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .map((absatz) => absatz.trim())
    .filter((absatz) => absatz !== '')
    .map((absatz) => `<p>${absatz.split('\n').map(zeileZuHtml).join('<br>')}</p>`)
    .join('');
}

import { strToU8, zipSync } from 'fflate';

/**
 * **Eine Liste als echte Excel-Datei** (H2, 30.12.2026) – der kleinste Satz an XML-Dateien, den Excel, Numbers und
 * LibreOffice verlangen, als ZIP. Für jede App, die eine Tabelle herausgibt; heruntergeladen und geteilt wird über
 * `ui/teilen/excel.ts`.
 *
 * Ein Blatt: Kopfzeile fett und stehend, mit Filterknöpfen; darunter die Zeilen; mit einer Leerzeile Abstand – und damit
 * außerhalb von Filter und Sortierung – die Notizen.
 *
 * **Text bleibt Text.** Vieles kommt aus einem öffentlichen Formular: Was mit `=`, `+`, `-` oder `@` beginnt, darf nie
 * als Formel laufen. Jeder Text steht deshalb als Zeichenkette in der Datei, und die Zelle hat das Zahlenformat „Text“ –
 * so wird er auch dann nicht zur Formel, wenn jemand die Zelle in Excel öffnet und bestätigt. Nebenbei behalten
 * Telefonnummern und Nummern ihre führenden Nullen.
 */

/** Was in einer Zelle steht: Text, eine Zahl, ein Betrag in Euro oder ein Tag (`YYYY-MM-DD`). */
export type ExcelZelle = string | { zahl: number } | { euro: number } | { tag: string };

export interface ExcelBlatt {
  /** Name des Blatts – wird auf das gekürzt, was Excel erlaubt (`blattName`). */
  name: string;
  kopf: string[];
  zeilen: ExcelZelle[][];
  /** Zeilen unter der Tabelle, z. B. Summe und Stand. */
  notizen?: string[];
}

// Die Stellen in `cellXfs` (siehe STILE).
const TEXT = 1;
const KOPF = 2;
const EURO = 3;
const TAG = 4;
const NOTIZ = 5;

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const HAUPT = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const BEZIEHUNG = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PAKET = 'http://schemas.openxmlformats.org/package/2006';
const ART = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const STILE = `${XML}<styleSheet xmlns="${HAUPT}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${[
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf>',
  '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>',
  '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>',
  '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>',
].join(
  '',
)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Mehr Zeichen nimmt eine Zelle nicht – Excel hielte die Datei sonst für beschädigt. */
const ZELLE_MAX = 32767;

/** Nur Zeichen, die XML erlaubt – ein Steuerzeichen aus einem kopierten Text macht sonst die ganze Datei unlesbar. */
const sauber = (t: string) =>
  t
    .replace(/\r\n?/g, '\n')
    .replace(/[^\t\n\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu, '');

const xml = (t: string) =>
  sauber(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Der Name des Blatts: ohne `[ ] : * ? / \`, ohne Apostroph am Rand, höchstens 31 Zeichen, nie leer. */
export function blattName(name: string): string {
  const s = sauber(name)
    .replace(/[[\]:*?/\\\s]+/g, ' ')
    .slice(0, 31)
    .replace(/^[' ]+|[' ]+$/g, '');
  return s || 'Liste';
}

/** Spalte 0 → „A“, 26 → „AA“. */
function buchstabe(i: number): string {
  return (i >= 26 ? buchstabe(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
}

/**
 * Excel zählt Tage ab dem 30.12.1899. `null`, wenn es den Tag nicht gibt (30.02.) oder Excel ihn falsch zählt (vor dem
 * 01.03.1900) – er bleibt dann Text.
 */
function tagNummer(tag: string): number | null {
  const d = new Date(`${tag}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== tag) return null;
  const n = d.getTime() / 86_400_000 + 25_569;
  return n >= 61 ? n : null;
}

function zelle(ort: string, z: ExcelZelle, stil = TEXT): string {
  if (typeof z === 'string') {
    if (z === '') return '';
    const t = xml(sauber(z).slice(0, ZELLE_MAX));
    return `<c r="${ort}" s="${stil}" t="inlineStr"><is><t xml:space="preserve">${t}</t></is></c>`;
  }
  if ('tag' in z) {
    const n = tagNummer(z.tag);
    return n === null ? zelle(ort, z.tag) : `<c r="${ort}" s="${TAG}"><v>${n}</v></c>`;
  }
  const n = 'euro' in z ? z.euro : z.zahl;
  return `<c r="${ort}" s="${'euro' in z ? EURO : 0}"><v>${n}</v></c>`;
}

/** Wie breit eine Zelle etwa ist, in Zeichen – bei mehreren Zeilen die längste. */
const laenge = (z: ExcelZelle) =>
  typeof z === 'string'
    ? Math.max(...z.split('\n').map((t) => t.length))
    : 'zahl' in z
      ? String(z.zahl).length
      : 12;

/** Baut die Datei. */
export function excelDatei(b: ExcelBlatt): Uint8Array {
  const letzte = buchstabe(Math.max(b.kopf.length, 1) - 1);
  const zeile = (nr: number, zellen: ExcelZelle[], stil?: number) =>
    `<row r="${nr}">${zellen.map((z, i) => zelle(`${buchstabe(i)}${nr}`, z, stil)).join('')}</row>`;
  const breiten = b.kopf.map((k, i) => {
    // Der Filterknopf im Kopf braucht Platz; über 50 Zeichen bricht der Text lieber um.
    const bedarf = Math.max(laenge(k) + 3, ...b.zeilen.map((z) => laenge(z[i] ?? '')));
    return `<col min="${i + 1}" max="${i + 1}" width="${Math.min(Math.max(bedarf + 2, 8), 50)}" customWidth="1"/>`;
  });
  const ende = b.zeilen.length + 1;
  const blatt = `${XML}<worksheet xmlns="${HAUPT}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${breiten.join('')}</cols><sheetData>${[
    zeile(1, b.kopf, KOPF),
    ...b.zeilen.map((z, i) => zeile(i + 2, z)),
    // Notizen ohne Umbruch: Sie stehen in der ersten Spalte und dürfen über die leeren Nachbarn hinausragen.
    ...(b.notizen ?? []).map((t, i) => zeile(ende + 2 + i, [t], NOTIZ)),
  ].join(
    '',
  )}</sheetData><autoFilter ref="A1:${letzte}${ende}"/><ignoredErrors><ignoredError sqref="A1:${letzte}${ende}" numberStoredAsText="1"/></ignoredErrors></worksheet>`;
  const teile: Record<string, string> = {
    '[Content_Types].xml': `${XML}<Types xmlns="${PAKET}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ART}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ART}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${ART}.styles+xml"/></Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="${PAKET}/relationships"><Relationship Id="rId1" Type="${BEZIEHUNG}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${XML}<workbook xmlns="${HAUPT}" xmlns:r="${BEZIEHUNG}"><sheets><sheet name="${xml(blattName(b.name))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="${PAKET}/relationships"><Relationship Id="rId1" Type="${BEZIEHUNG}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${BEZIEHUNG}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STILE,
    'xl/worksheets/sheet1.xml': blatt,
  };
  return zipSync(Object.fromEntries(Object.entries(teile).map(([k, v]) => [k, strToU8(v)])));
}

import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { blattName, excelDatei, type ExcelBlatt } from './excel';

/** Die Datei wieder auspacken. Mit einem unabhängigen Leser (openpyxl, Excel, Numbers) von Hand geprüft: TF-ANM-41. */
const teile = (b: Partial<ExcelBlatt>) => {
  const zip = unzipSync(excelDatei({ name: 'Liste', kopf: ['A'], zeilen: [], ...b }));
  return Object.fromEntries(Object.entries(zip).map(([k, v]) => [k, strFromU8(v)]));
};
const blatt = (b: Partial<ExcelBlatt>) => teile(b)['xl/worksheets/sheet1.xml'];
/** Die Zelle an einer Stelle, z. B. „A2“ – `undefined`, wenn sie leer ist. */
const zelle = (b: Partial<ExcelBlatt>, ort: string) =>
  new RegExp(`<c r="${ort}"[^>]*>.*?</c>`, 's').exec(blatt(b))?.[0];
/** Das Zahlenformat einer Zelle. */
const format = (b: Partial<ExcelBlatt>, ort: string) => {
  const stile = teile(b)
    ['xl/styles.xml'].split('<cellXfs')[1]
    .match(/<xf [^>]*>/g)!;
  return /numFmtId="(\d+)"/.exec(stile[Number(/ s="(\d+)"/.exec(zelle(b, ort)!)![1])])![1];
};

describe('Excel-Datei', () => {
  it.each(['=1+1', '+49 170 0123', '-5', '@SUMME(A1)', '=HYPERLINK("https://boese.example")'])(
    'Text bleibt Text: „%s“ ist nie eine Formel',
    (t) => {
      const b = { zeilen: [[t]], notizen: [t] };
      expect(blatt(b)).not.toContain('<f');
      for (const ort of ['A2', 'A4']) {
        expect(zelle(b, ort)).toContain('t="inlineStr"');
        // Format „Text“ (49): Auch wer die Zelle öffnet und bestätigt, macht keine Formel daraus.
        expect(format(b, ort)).toBe('49');
      }
    },
  );

  it('führende Nullen bleiben', () => {
    expect(zelle({ zeilen: [['00123']] }, 'A2')).toContain('>00123</t>');
  });

  it('Zahl und Betrag sind Zahlen, der Betrag mit €', () => {
    const b = { kopf: ['A', 'B'], zeilen: [[{ zahl: 2.5 }, { euro: 1234.5 }]] };
    expect(zelle(b, 'A2')).toBe('<c r="A2" s="0"><v>2.5</v></c>');
    expect(zelle(b, 'B2')).toContain('<v>1234.5</v>');
    expect(format(b, 'B2')).toBe('164');
    expect(teile(b)['xl/styles.xml']).toContain(
      'numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"',
    );
  });

  it('ein Tag ist ein echtes Datum', () => {
    // 01.01.2027 ist in Excel der Tag 46388.
    const b = { zeilen: [[{ tag: '2027-01-01' }]] };
    expect(zelle(b, 'A2')).toContain('<v>46388</v>');
    expect(format(b, 'A2')).toBe('165');
  });

  it.each(['2027-02-30', '1899-05-01', 'quatsch'])('„%s“ ist kein Tag für Excel – Text', (tag) => {
    expect(zelle({ zeilen: [[{ tag }]] }, 'A2')).toContain(`>${tag}</t>`);
  });

  it('Sonderzeichen, Umbrüche und verbotene Steuerzeichen', () => {
    const t = zelle({ zeilen: [['<Müller> & "Söhne"\r\n🎉\u0000\u0007\uFFFF\uD800']] }, 'A2');
    expect(t).toContain('>&lt;Müller&gt; &amp; &quot;Söhne&quot;\n🎉</t>');
  });

  it('ein überlanger Text wird gekürzt, sonst hielte Excel die Datei für beschädigt', () => {
    const t = zelle({ zeilen: [['&'.repeat(40_000)]] }, 'A2')!;
    expect(t.match(/&amp;/g)).toHaveLength(32_767);
  });

  it('Kopf fett und stehend, Filter über genau die Tabelle, Notizen mit Abstand darunter', () => {
    const b = {
      kopf: Array.from({ length: 28 }, (_, i) => `S${i}`),
      zeilen: [['a'], ['b']],
      notizen: ['Stand heute'],
    };
    expect(format(b, 'A1')).toBe('49');
    expect(zelle(b, 'AB1')).toContain('s="2"');
    expect(teile(b)['xl/styles.xml']).toContain('numFmtId="49" fontId="1"');
    expect(blatt(b)).toContain('ySplit="1" topLeftCell="A2"');
    expect(blatt(b)).toContain('<autoFilter ref="A1:AB3"/>');
    expect(zelle(b, 'A4')).toBeUndefined();
    expect(zelle(b, 'A5')).toContain('Stand heute');
  });

  it('Spaltenbreiten nach dem längsten Text, lange brechen um', () => {
    const b = {
      kopf: ['Nr', 'Notiz', 'Adresse'],
      zeilen: [['1', 'x'.repeat(200), 'Kurz\nMusterstraße 12']],
    };
    expect(blatt(b).match(/width="(\d+)"/g)).toEqual(['width="8"', 'width="50"', 'width="17"']);
  });

  it('Name des Blatts: erlaubte Zeichen, höchstens 31, nie leer', () => {
    expect(blattName("'Küche: [A/B]*?\\'")).toBe('Küche A B');
    expect(blattName('x'.repeat(40))).toHaveLength(31);
    expect(blattName(' ?/ ')).toBe('Liste');
    expect(teile({ name: 'Küche & Allergien' })['xl/workbook.xml']).toContain(
      'name="Küche &amp; Allergien"',
    );
  });
});

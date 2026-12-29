import { describe, expect, it } from 'vitest';
import { CSV_BOM, csvFeld, csvText } from './csv';

describe('csvFeld', () => {
  it('entschärft Formeln – auch hinter Tab oder Zeilenumbruch', () => {
    for (const t of ['=1+1', '+49', '-x', '@SUM(A1)']) expect(csvFeld(t)).toBe(`'${t}`);
    expect(csvFeld('\t=1')).toBe("'\t=1");
    expect(csvFeld('\r=1')).toBe('"\'\r=1"');
    expect(csvFeld('a=1')).toBe('a=1');
    expect(csvFeld('')).toBe('');
  });
  it('maskiert Anführungszeichen, Semikolon und Zeilenumbruch', () => {
    expect(csvFeld('Anna "Anni" Test')).toBe('"Anna ""Anni"" Test"');
    expect(csvFeld('Lob; Dank')).toBe('"Lob; Dank"');
    expect(csvFeld('a\nb')).toBe('"a\nb"');
    expect(csvFeld('=A;"B"')).toBe('"\'=A;""B"""');
  });
});

describe('csvText', () => {
  it('BOM, Semikolon, CRLF – als UTF-8-Bytes', async () => {
    const t = csvText([
      ['Name', 'Jürgen'],
      ['a', ''],
    ]);
    expect(t).toBe(`${CSV_BOM}Name;Jürgen\r\na;\r\n`);
    const bytes = new Uint8Array(await new Blob([t]).arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });
});

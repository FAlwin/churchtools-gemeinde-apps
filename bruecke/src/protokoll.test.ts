import { describe, expect, it } from 'vitest';
import { protokoll } from './protokoll';

const neu = (max?: number) => {
  const konsole: string[] = [];
  const p = protokoll({ zeile: (t) => `09:00  ${t}`, ausgabe: (z) => konsole.push(z), max });
  return { p, konsole };
};

describe('protokoll', () => {
  it('schreibt jede Zeile in Konsole und Ringpuffer, mit der Vorsilbe', () => {
    const { p, konsole } = neu();
    p.log('Hallo');
    expect(konsole).toEqual(['09:00  Hallo']);
    expect(p.zeilen()).toEqual(['09:00  Hallo']);
  });

  it('hält nur die letzten Zeilen', () => {
    const { p } = neu(3);
    for (const t of ['a', 'b', 'c', 'd', 'e']) p.log(t);
    expect(p.zeilen()).toEqual(['09:00  c', '09:00  d', '09:00  e']);
  });

  it('schwärzt ein angemeldetes Geheimnis – in Konsole UND Puffer, auch URL-kodiert', () => {
    const { p, konsole } = neu();
    const geheim = 'ab+c/d=ef ghIJKLMNOPQRSTUVWXYZ';
    p.geheim(geheim);
    p.log(`Fehler mit ${geheim} und ${encodeURIComponent(geheim)}`);
    expect(konsole[0]).toBe('09:00  Fehler mit *** und ***');
    expect(p.zeilen()[0]).not.toContain('ghIJ');
  });

  it('auch so, wie JSON es schreibt – mit und ohne die Schreibweise von ChurchTools', () => {
    const { p } = neu();
    p.geheim('Merk"wort/ä');
    p.log(JSON.stringify({ a: 'Merk"wort/ä' }));
    p.log(String.raw`{"a":"Merk\"wort\/\u00e4"}`);
    expect(p.zeilen()).toEqual(['09:00  {"a":"***"}', '09:00  {"a":"***"}']);
  });

  it('ein abgemeldetes Geheimnis (Passwort nach der Anmeldung) wird nicht mehr geschwärzt', () => {
    const { p } = neu();
    const weg = p.geheim('Sommer2026');
    p.log('Sommer2026');
    weg();
    p.log('Sommer2026');
    expect(p.zeilen()).toEqual(['09:00  ***', '09:00  Sommer2026']);
  });

  it('mehrere Geheimnisse zugleich; ein leeres zerstört keine Zeile', () => {
    const { p } = neu();
    p.geheim('');
    p.geheim('SCHLUESSEL');
    p.geheim('Passwort');
    p.log('SCHLUESSEL Passwort bleibt');
    expect(p.zeilen()).toEqual(['09:00  *** *** bleibt']);
  });
});

describe('protokoll → Datei (A17-6b)', () => {
  it('die Datei bekommt den geschwärzten Text ohne Vorsilbe', () => {
    const datei: string[] = [];
    const p = protokoll({ zeile: (t) => `09:00  ${t}`, datei: (t) => datei.push(t) });
    p.geheim('GEHEIMNIS');
    p.log('mit GEHEIMNIS drin');
    expect(datei).toEqual(['mit *** drin']);
  });
});

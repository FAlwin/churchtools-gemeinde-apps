import { describe, expect, it } from 'vitest';
import { ablauf } from './ablauf';
import type { HochladenErgebnis } from './hochladen';
import type { LaufErgebnis } from './lauf';

const lauf = (
  ergebnis: LaufErgebnis['ergebnis'],
  extra: Partial<LaufErgebnis> = {},
): LaufErgebnis => ({
  ergebnis,
  meldung: 'm',
  hinweise: [],
  seiten: 3,
  bilder: 1,
  dauerMs: 1500,
  fingerabdruck: 'cafe0123',
  ...extra,
});
const hoch = (ergebnis: HochladenErgebnis['ergebnis']): HochladenErgebnis => ({
  ergebnis,
  version: 2,
  meldung: 'h',
  hinweise: ['Hinweis A'],
  dauerMs: 2000,
});

function umgebung(l: LaufErgebnis, h: HochladenErgebnis | null) {
  const aufrufe: string[] = [];
  const zeilen: { text: string; fehler: boolean }[] = [];
  return {
    aufrufe,
    zeilen,
    u: {
      lauf: () => Promise.resolve(l),
      hochladen:
        h === null
          ? null
          : (fp: string) => {
              aufrufe.push(fp);
              return Promise.resolve(h);
            },
      ausgabe: (text: string, fehler = false) => zeilen.push({ text, fehler }),
    },
  };
}

describe('ablauf', () => {
  it('lokal gebaut → hochladen mit dem Fingerabdruck des Baus; Exit 0', async () => {
    const x = umgebung(lauf('gebaut'), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(0);
    expect(x.aufrufe).toEqual(['cafe0123']);
    expect(x.zeilen.map((z) => z.text).join('\n')).toMatch(/Hochladen – HOCHGELADEN: h/);
    expect(x.zeilen.some((z) => z.fehler)).toBe(false);
  });

  it('lokal unverändert → trotzdem hochladen (so holt ein abgebrochener Upload beim nächsten Lauf nach)', async () => {
    const x = umgebung(lauf('unveraendert'), hoch('online-unveraendert'));
    expect(await ablauf(x.u)).toBe(0);
    expect(x.aufrufe).toEqual(['cafe0123']);
  });

  it('lokal abgebrochen → NICHTS hochladen; Exit 1', async () => {
    const x = umgebung(lauf('abgebrochen', { fingerabdruck: undefined }), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(1);
    expect(x.aufrufe).toEqual([]);
  });

  it('ohne SFTP-Einstellungen: nur lokal, Exit 0, mit Hinweis in der Konsole', async () => {
    const x = umgebung(lauf('gebaut'), null);
    expect(await ablauf(x.u)).toBe(0);
    expect(x.zeilen.map((z) => z.text).join('\n')).toMatch(/nur lokal gebaut/);
  });

  it('Hochladen abgebrochen → Exit 1 und die Meldung geht auf den Fehlerkanal', async () => {
    const x = umgebung(lauf('gebaut'), hoch('abgebrochen'));
    expect(await ablauf(x.u)).toBe(1);
    expect(x.zeilen.filter((z) => z.fehler).map((z) => z.text)).toEqual([
      'Hochladen – ABGEBROCHEN: h',
    ]);
  });

  it('Hinweise beider Schritte erscheinen, je eine Zeile', async () => {
    const x = umgebung(lauf('gebaut', { hinweise: ['Hinweis Bau'] }), hoch('hochgeladen'));
    await ablauf(x.u);
    const t = x.zeilen.map((z) => z.text);
    expect(t).toContain('  Hinweis: Hinweis Bau');
    expect(t).toContain('  Hinweis: Hinweis A');
  });

  it('ohne Fingerabdruck im Ergebnis (sollte nie vorkommen) wird nicht hochgeladen', async () => {
    const x = umgebung(lauf('gebaut', { fingerabdruck: undefined }), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(1);
    expect(x.aufrufe).toEqual([]);
  });
});

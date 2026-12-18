import { describe, expect, it } from 'vitest';
import { zielBlock } from '@shared/dienstplan/zauberRegeln';
import {
  abschnittVorschau,
  ausnahmeText,
  folgeGrund,
  hoechstensSatz,
  imAbschnitt,
  laengeText,
  mindestensSatz,
  regelSatz,
  START_WAHL,
} from './zielTexte';

describe('folgeGrund (Z1-2)', () => {
  it('Einzahl bei genau einem Termin, sonst Mehrzahl', () => {
    const f = { davor: 1, danach: 0, laenge: 2, plus: false };
    expect(folgeGrund(f, 1)).toBe('schon 1 Termin in Folge (höchstens 1)');
    expect(folgeGrund({ ...f, plus: true }, 1)).toBe('schon 1+ Termine in Folge (höchstens 1)');
    expect(folgeGrund({ ...f, davor: 2, laenge: 3 }, 2)).toBe(
      'schon 2 Termine in Folge (höchstens 2)',
    );
    expect(folgeGrund({ ...f, davor: 0, danach: 1 }, 1)).toBe(
      'wären 2 Termine in Folge (höchstens 1)',
    );
  });
});

describe('Texte zu „Wie oft je Person“ (EO-2b)', () => {
  it('Länge, Startmonate und „im Abschnitt“', () => {
    expect(laengeText(1)).toBe('1 Monat');
    expect(laengeText(4)).toBe('4 Monate');
    expect(START_WAHL).toHaveLength(12);
    expect(START_WAHL[0]).toEqual({ wert: 1, label: 'Januar' });
    expect(START_WAHL[11]).toEqual({ wert: 12, label: 'Dezember' });
    expect(imAbschnitt(1)).toBe('im Monat');
    expect(imAbschnitt(3)).toBe('in 3 Monaten');
  });

  it('die Sätze zur Wirkung', () => {
    expect(mindestensSatz(0, 3)).toBe('Kein Mindestwert.');
    expect(mindestensSatz(2, 3)).toBe(
      'Wer in 3 Monaten weniger als 2-mal dran war, kommt zuerst dran.',
    );
    expect(mindestensSatz(1, 1)).toBe(
      'Wer im Monat weniger als 1-mal dran war, kommt zuerst dran.',
    );
    expect(hoechstensSatz(null, 3)).toBe('Der Zauberstab schlägt so oft vor, wie es passt.');
    expect(hoechstensSatz(0, 3)).toBe('Wird nie vorgeschlagen.');
    expect(hoechstensSatz(2, 3)).toBe('Nach 2-mal in 3 Monaten wird niemand mehr vorgeschlagen.');
  });

  it('eine Ausnahme in einer Zeile', () => {
    expect(ausnahmeText(0, 1)).toBe('mind. 0-mal · max. 1-mal');
    expect(ausnahmeText(2, null)).toBe('mind. 2-mal · keine Grenze');
  });

  it('das Band sagt „Wie oft …“ statt „Ziel …“', () => {
    const r = { an: true, monate: 3, zaehlen: 'tag' as const, min: 1, max: 3, personen: {} };
    expect(regelSatz(r)).toBe('Wie oft 1–3 Diensttage je Quartal');
    expect(regelSatz({ ...r, monate: 4, min: 0, max: null })).toBe(
      'Wie oft ohne Grenzen Diensttage je 4 Monate',
    );
  });
});

describe('abschnittVorschau', () => {
  const lauf = (monate: number, start: number | undefined, heute: string, jahr?: number) =>
    abschnittVorschau({ monate, start, jahr }, heute);

  it('der laufende Abschnitt und die zwei nächsten – Kalenderquartale', () => {
    expect(lauf(3, undefined, '2026-12-01')).toEqual({
      art: 'laeuft',
      jetzt: 'Okt–Dez',
      dann: ['Jan–Mär', 'Apr–Jun'],
    });
  });

  it('ein Monat: nur der Monatsname', () => {
    expect(lauf(1, undefined, '2026-12-15')).toEqual({
      art: 'laeuft',
      jetzt: 'Dez',
      dann: ['Jan', 'Feb'],
    });
  });

  it('teilt die Länge die 12, bleibt das Jahr weg – außer ein Abschnitt kreuzt den Jahreswechsel', () => {
    expect(lauf(4, 9, '2026-12-01')).toEqual({
      art: 'laeuft',
      jetzt: 'Sep–Dez',
      dann: ['Jan–Apr', 'Mai–Aug'],
    });
    expect(lauf(3, 9, '2026-12-01')).toEqual({
      art: 'laeuft',
      jetzt: 'Dez 2026–Feb 2027',
      dann: ['Mär–Mai', 'Jun–Aug'],
    });
  });

  it('wandernde Abschnitte (5 Monate ab Januar 2026) tragen das Jahr hinten und laufen über die Jahre', () => {
    expect(lauf(5, 1, '2026-12-01', 2026)).toEqual({
      art: 'laeuft',
      jetzt: 'Nov 2026–Mär 2027',
      dann: ['Apr–Aug 2027', 'Sep 2027–Jan 2028'],
    });
  });

  it('heute vor dem ersten Abschnitt eines wandernden Zeitraums: „beginnt“, am Starttag selbst läuft er', () => {
    expect(lauf(5, 1, '2026-12-01', 2027)).toEqual({ art: 'beginnt', erster: 'Jan–Mai 2027' });
    expect(lauf(5, 1, '2027-01-01', 2027)).toMatchObject({ art: 'laeuft', jetzt: 'Jan–Mai 2027' });
  });

  it('der Name des laufenden Abschnitts stimmt mit zielBlock überein (eine Rechnung)', () => {
    const r = { monate: 6, start: 4, jahr: undefined };
    const b = zielBlock('2026-12-01', r);
    expect(b.name).toBe('Okt–Mär');
    // zielBlock kürzt ohne Jahr, die Vorschau nennt bei einem Jahreswechsel beide Jahre.
    expect(abschnittVorschau(r, '2026-12-01')).toMatchObject({
      jetzt: 'Okt 2026–Mär 2027',
    });
  });
});

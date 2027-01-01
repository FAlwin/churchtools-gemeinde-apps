import { describe, expect, it } from 'vitest';
import { standAus } from './einteilungAblage';
import { druckGruppen, druckNamen, fehltAufDemBlatt } from './einteilungDruck';

const p = (id: number, vor: string, nach: string, mitarbeiter = false) => ({
  id,
  vor,
  nach,
  mitarbeiter,
});
const namen = (personen: ReturnType<typeof p>[], kuerzen = true) => [
  ...druckNamen(personen, kuerzen).values(),
];

describe('Namen auf dem Blatt', () => {
  it('gekürzt: immer mit dem ersten Buchstaben des Nachnamens', () => {
    expect(namen([p(1, 'Mia', 'Muster'), p(2, 'Leon', 'Ernst')])).toEqual(['Mia M.', 'Leon E.']);
  });

  it('nicht gekürzt: der ganze Name', () => {
    expect(namen([p(1, 'Mia', 'Muster')], false)).toEqual(['Mia Muster']);
  });

  it('zwei Gleiche: nur so viele Buchstaben mehr, wie es braucht – nie gleich der ganze Name', () => {
    expect(
      namen([
        p(1, 'Mia', 'Meier'),
        p(2, 'mia', 'Müller'),
        p(3, 'Mia', 'Berg'),
        p(4, 'Ida', 'Meier'),
      ]),
    ).toEqual(['Mia Me.', 'mia Mü.', 'Mia B.', 'Ida M.']);
  });

  it('ein Nachname steckt im anderen: der kürzere steht ganz da, ohne Punkt', () => {
    expect(namen([p(1, 'Mia', 'Berg'), p(2, 'Mia', 'Bergmann')])).toEqual([
      'Mia Berg',
      'Mia Bergm.',
    ]);
  });

  it('ganz gleiche Namen bleiben kurz', () => {
    expect(namen([p(1, 'Mia', 'Berg'), p(2, 'Mia', 'Berg')])).toEqual(['Mia B.', 'Mia B.']);
  });

  it('ohne Vor- oder Nachnamen steht da, was es gibt', () => {
    expect(namen([p(1, '', 'Berg'), p(2, 'Mia', '')])).toEqual(['Berg', 'Mia']);
  });
});

const PERSONEN = [
  p(1, 'Mia', 'Berg'),
  p(2, 'Leon', 'Ernst'),
  p(3, 'Ida', 'Koch'),
  p(9, 'Anna', 'Fuchs', true),
];
const stand = (zu: Record<number, string>) =>
  standAus(
    [
      { id: 'a', name: 'Rot' },
      { id: 'b', name: 'Blau' },
    ],
    null,
    zu,
  );

describe('Was auf die Blätter kommt', () => {
  it('Gruppen in ihrer Reihenfolge, auch leere; die Mitarbeiter für sich – und sonst keine Angabe', () => {
    expect(
      druckGruppen(stand({ 1: 'a', 2: 'a', 9: 'a' }), PERSONEN, {
        kuerzen: true,
        mitarbeiter: true,
      }),
    ).toEqual([
      { name: 'Rot', farbe: 0, teilnehmer: ['Mia B.', 'Leon E.'], mitarbeiter: ['Anna F.'] },
      { name: 'Blau', farbe: 1, teilnehmer: [], mitarbeiter: [] },
    ]);
  });

  it('Gruppe „nur Mitarbeiter“: ohne Zusatz am Namen; ohne Mitarbeiter fällt sie weg, statt leer zu wirken', () => {
    const s = stand({ 1: 'a', 9: 'b' });
    s.gruppen[1].fuer = 'ma';
    const drucken = (mitarbeiter: boolean) =>
      druckGruppen(s, PERSONEN, { kuerzen: true, mitarbeiter });
    expect(drucken(true)[1]).toEqual({
      name: 'Blau',
      farbe: 1,
      teilnehmer: ['Anna F.'],
      mitarbeiter: [],
    });
    expect(drucken(false).map((g) => g.name)).toEqual(['Rot']);
    // Steht doch ein Teilnehmer darin, darf er nicht verschwinden.
    s.zu[2] = 'b';
    expect(drucken(false)[1].teilnehmer).toEqual(['Leon E.']);
  });

  it('ohne Mitarbeiter', () => {
    const [rot] = druckGruppen(stand({ 1: 'a', 9: 'a' }), PERSONEN, {
      kuerzen: false,
      mitarbeiter: false,
    });
    expect(rot).toEqual({ name: 'Rot', farbe: 0, teilnehmer: ['Mia Berg'], mitarbeiter: [] });
  });

  it('wer fehlt: nur Teilnehmer, in der Einzahl und Mehrzahl', () => {
    expect(fehltAufDemBlatt(stand({ 1: 'a' }), PERSONEN)).toBe(
      '2 Teilnehmer haben noch keine Gruppe und fehlen auf dem Blatt.',
    );
    expect(fehltAufDemBlatt(stand({ 1: 'a', 2: 'a' }), PERSONEN)).toBe(
      '1 Teilnehmer hat noch keine Gruppe und fehlt auf dem Blatt.',
    );
    expect(fehltAufDemBlatt(stand({ 1: 'a', 2: 'a', 3: 'b' }), PERSONEN)).toBeNull();
  });
});

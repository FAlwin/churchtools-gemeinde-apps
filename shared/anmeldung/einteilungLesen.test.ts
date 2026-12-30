import { describe, expect, it } from 'vitest';
import { feldKandidaten, frischAus, gruppenAusTexten } from './einteilungLesen';
import type { CtGruppenfeld, ListenMitglied, MitgliedRoh, Mitgliederstand } from './liste';
import { neueEinstellungen } from './vorlagen';

const optionen = [
  { id: '800', name: 'Rot' },
  { id: '801', name: 'Blau' },
];
const m = (
  personId: number,
  wert: unknown,
  groupMemberStatus = 'active',
  memberEndDate: string | null = null,
): MitgliedRoh => ({
  personId,
  groupMemberStatus,
  memberEndDate,
  fields: [{ id: 50, value: wert }],
});

describe('frischAus', () => {
  const f = frischAus({
    veranstaltung: 165,
    feld: 50,
    optionen,
    roh: [
      m(9, '801'),
      m(2, '800'),
      m(2, '800'),
      m(3, '800', 'waiting'),
      m(4, '801', 'requested'),
      m(5, '801', 'to_delete'),
      m(6, '802', 'active', '2026-01-01'),
      m(7, '999'),
      m(8, ''),
    ],
  });

  it('nur wer dabei ist, nach Nummer, jede einmal', () => {
    expect(f.personen.map((p) => p.id)).toEqual([2, 7, 8, 9]);
    expect(f.personen[0]).toEqual({ id: 2, veranstaltung: 165 });
    expect(f.vollstaendig).toBe(true);
  });

  it('Zuordnung nur für sie und nur zu Antworten, die es gibt', () => {
    expect(f.zu).toEqual({ 2: '800', 9: '801' });
  });

  it('belegt: auch Wartende, Angefragte, Vorgemerkte und Beendete – jede Nummer einmal', () => {
    expect([...f.belegt].sort()).toEqual(['800', '801', '802', '999']);
    for (const status of ['waiting', 'requested', 'to_delete'])
      expect(
        frischAus({ veranstaltung: 1, feld: 50, optionen, roh: [m(1, '800', status)] }).belegt,
      ).toEqual(['800']);
  });
});

it('gruppenAusTexten: getrimmt, Groß/Klein gleich (erste Schreibweise), Zahlen der Größe nach', () => {
  expect(gruppenAusTexten(['Zelt 10', ' Blau ', '', 'blau', 'Zelt 2'])).toEqual([
    'Blau',
    'Zelt 2',
    'Zelt 10',
  ]);
});

describe('feldKandidaten', () => {
  const e = { ...neueEinstellungen('einfach'), ctFelder: { betrag: 1, frage: 2 } };
  const feld = (id: number, name: string, fieldTypeCode: string): CtGruppenfeld => ({
    id,
    name,
    fieldTypeCode,
    options: [
      { id: 1, name: 'A' },
      { id: 2, name: 'B' },
    ],
  });
  const felder = new Map(
    [
      feld(1, 'Irgendwas', 'select'),
      feld(2, 'Formularfrage', 'text'),
      feld(3, 'Betrag', 'text'),
      feld(4, 'Mehrfach', 'multiselect'),
      feld(5, 'Leer', 'text'),
      feld(6, 'Schon benutzt', 'select'),
      feld(7, 'Zelt', 'text'),
      feld(8, 'Stamm', 'radioselect'),
      feld(9, 'Lang', 'textarea'),
    ].map((f) => [f.id, f]),
  );
  const mitglied = (personId: number, status: string, werte: Record<number, string>) =>
    ({ personId, status, werte }) as ListenMitglied;
  const alle = { 2: 'x', 3: 'x', 4: 'A', 6: 'A', 9: 'x' };
  const stand: Mitgliederstand = {
    mitglieder: [
      mitglied(1, 'aktiv', { ...alle, 7: 'Blau' }),
      mitglied(2, 'aktiv', { 7: ' blau ', 8: 'A' }),
      mitglied(3, 'aktiv', { 7: 'Rot' }),
      mitglied(4, 'wartet', { 5: 'nur wartend', 7: 'Grün' }),
    ],
    absagen: [],
  };

  it('nur eigene Auswahl- und Textfelder, ohne Formularfrage, Systemfeld, Mehrfach, leeren Text, schon benutzte', () => {
    expect(feldKandidaten(e, felder, stand, [6])).toEqual([
      { id: 7, name: 'Zelt', art: 'text', gruppen: ['Blau', 'Rot'], personen: 3 },
      { id: 8, name: 'Stamm', art: 'auswahl', gruppen: ['A', 'B'], personen: 1 },
    ]);
  });
});

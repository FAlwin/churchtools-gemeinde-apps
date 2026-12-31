import { describe, expect, it } from 'vitest';
import type { Absage, ListenMitglied, Mitgliederstand } from './mitgliederstand';
import { nichtDabei, nichtDabeiText } from './nichtDabei';

const mitglied = (personId: number, status: string, warteplatz: number | null = null) =>
  ({ personId, vor: `V${personId}`, nach: 'N', status, warteplatz }) as ListenMitglied;
const absage = (personId: number, werte: Record<number, string>) =>
  ({ personId, name: `Weg ${personId}`, werte }) as unknown as Absage;
const stand: Mitgliederstand = {
  mitglieder: [
    mitglied(1, 'aktiv'),
    mitglied(2, 'wartet', 3),
    mitglied(3, 'angefragt'),
    mitglied(4, 'wartet', 1),
    mitglied(5, 'wartet'),
    mitglied(6, 'angefragt'),
  ],
  absagen: [absage(7, { 9: 'Grün' }), absage(8, {})],
};

describe('nichtDabei', () => {
  it('Absagen mit letzter Gruppe, Angefragte nur als Zahl, Warteliste nach Platz', () => {
    const n = nichtDabei(stand, 9);
    expect(n.abgesagt).toEqual([
      { id: 7, name: 'Weg 7', war: 'Grün' },
      { id: 8, name: 'Weg 8', war: null },
    ]);
    expect(n.angefragt).toBe(2);
    expect(n.warteliste.map((w) => w.id)).toEqual([4, 2, 5]);
    expect(nichtDabeiText(n)).toBe('2 abgesagt, 2 angefragt, 3 auf der Warteliste');
  });

  it('ohne Verlauf fehlt „abgesagt“; ohne alle drei kein Text', () => {
    expect(nichtDabei({ ...stand, ohneVerlauf: true }, 9).abgesagt).toEqual([]);
    expect(nichtDabeiText(nichtDabei({ mitglieder: [mitglied(1, 'aktiv')], absagen: [] }, 9))).toBe(
      '',
    );
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Plan } from '@shared/dienstplan/plan';
import type { GruppenStand, PersonenDaten } from '@shared/dienstplan/personenDaten';
import { Planen } from './Planen';
import { nurFolge, OHNE_REGEL, planVon, regelStand, termin } from './zielLage.testutil';

const regeln = vi.hoisted(() => vi.fn());
vi.mock('./ladeZauberRegeln', () => ({ ladeZauberRegeln: regeln, speichereZauberRegeln: vi.fn() }));

/**
 * **„Nicht zu oft hintereinander“ in „Personen“ (Z1-2):** Die Zelle der Einteilung trägt „»3“, wenn die Person an dem Tag der
 * dritte Termin in Folge wäre (höchstens 2). Echter Plan, echter `useZielLage`; ChurchTools nur als Lader nachgebaut.
 */
const TITEL = '3. Termin in Folge – höchstens 2';
// Ben am 04.10. unterbricht: Anna ist am 11., 18. und 25.10. dran – am 25. ist das der dritte in Folge.
const PLAN: Plan = planVon([
  termin(1, '2026-10-04', [[8, 'Ben Test']]),
  termin(2, '2026-10-11', [[5, 'Anna Test']]),
  termin(3, '2026-10-18', [[5, 'Anna Test']]),
  termin(4, '2026-10-25', [[5, 'Anna Test']]),
]);

const person = (id: number, name: string) => ({
  id,
  name,
  bild: null,
  initialen: name.slice(0, 2),
});
const da = (m: ReturnType<typeof person>[]): GruppenStand => ({
  art: 'da',
  mitglieder: m,
  abwesenheiten: [],
});
const STAND: PersonenDaten = new Map<number, GruppenStand>([
  [7, da([person(5, 'Anna Test'), person(8, 'Ben Test')])],
  [9, da([])],
]);
const zeitraum = vi.fn();

function zeige(plan: Plan = PLAN) {
  localStorage.setItem('dienstplaner.planen.ansicht', JSON.stringify({ unteransicht: 'raster' }));
  return render(
    <Planen
      zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      heute="2026-10-01"
      ladeZeitraum={zeitraum}
      ladePersonen={() => Promise.resolve(STAND)}
    />,
  );
}
beforeEach(() => {
  zeitraum.mockImplementation(() => Promise.resolve({ zeilen: [], plan: PLAN }));
  regeln.mockImplementation((id: number) => Promise.resolve(id === 3 ? nurFolge() : OHNE_REGEL));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  zeitraum.mockReset();
  regeln.mockReset();
});

describe('Personen mit „Nicht zu oft hintereinander“', () => {
  it('„»3“ steht genau am dritten Termin in Folge – mit Hinweistext, nirgends sonst; die Legende erklärt es', async () => {
    zeige();
    await screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
    const marke = await screen.findByRole('img', { name: TITEL });
    expect(marke.textContent).toBe('»3');
    expect(marke.getAttribute('title')).toBe(TITEL);
    expect(screen.getAllByRole('img', { name: TITEL })).toHaveLength(1);
    // Es sitzt in der Zelle von Annas Dienst am 25.10. (vierte Terminspalte).
    const zelle = marke.closest('td');
    const reihe = zelle?.closest('tr');
    expect(reihe?.querySelector('th')?.textContent).toContain('Anna');
    expect([...(reihe?.querySelectorAll('td') ?? [])].indexOf(zelle as HTMLTableCellElement)).toBe(
      4,
    );
    expect(screen.getByRole('group', { name: /Legende/ }).textContent).toContain(
      '3. Termin in Folge – über der Grenze der Dienstgruppe',
    );
  });

  it('Regel aus oder in keiner Gruppe: nichts Neues – kein „»“, keine Legende, kein Quartal geladen', async () => {
    regeln.mockImplementation(() => Promise.resolve(OHNE_REGEL));
    zeige();
    await screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
    await waitFor(() => expect(regeln).toHaveBeenCalled());
    expect(screen.queryByRole('img', { name: TITEL })).toBeNull();
    expect(screen.queryByText(/Termin in Folge/)).toBeNull();
    expect(zeitraum).not.toHaveBeenCalled();
  });

  it('nur das Ziel an (Folge aus): „x/y“ wie bisher, aber kein „»“', async () => {
    regeln.mockImplementation((id: number) =>
      Promise.resolve(id === 3 ? regelStand() : OHNE_REGEL),
    );
    zeige();
    await screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
    await waitFor(() => expect(document.querySelectorAll('[data-ziel]').length).toBeGreaterThan(0));
    expect(screen.queryByRole('img', { name: TITEL })).toBeNull();
    expect(screen.queryByText(/Termin in Folge/)).toBeNull();
  });

  it('beides an: Ziel und Folge sind unabhängig voneinander zu sehen', async () => {
    regeln.mockImplementation((id: number) =>
      Promise.resolve(id === 3 ? regelStand({}, { max: 2 }) : OHNE_REGEL),
    );
    zeige();
    await screen.findByRole('img', { name: TITEL });
    expect(document.querySelectorAll('[data-ziel]').length).toBeGreaterThan(0);
  });

  it('Quartal kommt nicht an: kein „»“ (unvollständig, keine falsche Zahl), Hinweis mit „Nochmal“ – der holt es', async () => {
    zeitraum.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    zeige();
    await screen.findByText(/Termine in Folge nicht vollständig geladen/);
    expect(screen.queryByRole('img', { name: TITEL })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal' }));
    await screen.findByRole('img', { name: TITEL });
    expect(screen.queryByText(/Termine in Folge nicht vollständig geladen/)).toBeNull();
  });

  it('die Quartale kommen für ALLE gezeigten Tage, nicht nur für den ersten (der erste liegt im Vorquartal)', async () => {
    const lang = planVon([
      termin(9, '2026-09-27', [[8, 'Ben Test']]),
      termin(2, '2026-10-11', [[5, 'Anna Test']]),
      termin(3, '2026-10-18', [[5, 'Anna Test']]),
      termin(4, '2026-10-25', [[5, 'Anna Test']]),
    ]);
    zeitraum.mockImplementation(() => Promise.resolve({ zeilen: [], plan: lang }));
    zeige(lang);
    await screen.findByRole('img', { name: TITEL });
    // Das Quartal von Juli bis September (erster Tag) UND das von Oktober bis Dezember – je einmal.
    const von = zeitraum.mock.calls.map((c) => c[0] as string);
    expect(von).toContain('2026-07-01');
    expect(von).toContain('2026-10-01');
    expect(new Set(von).size).toBe(von.length);
  });
});

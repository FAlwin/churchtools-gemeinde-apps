// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Plan } from '@shared/dienstplan/plan';
import { Planen } from './Planen';
import { nurFolge, OHNE_REGEL, planVon, termin } from './zielLage.testutil';

const regeln = vi.hoisted(() => vi.fn());
vi.mock('./ladeZauberRegeln', () => ({ ladeZauberRegeln: regeln, speichereZauberRegeln: vi.fn() }));

/**
 * **„Nicht zu oft hintereinander“ in der Matrix und am Handy (Z1-2):** das Zeichen „»3“ steht am Namen des Platzes – auch bei
 * einem gültigen Entwurf. Echter Plan, echter `useZielLage`; ChurchTools nur als Lader nachgebaut.
 */
const TITEL = '3. Termin in Folge – höchstens 2';
const PLAN: Plan = planVon([
  termin(1, '2026-10-04', [[8, 'Ben Test']]),
  termin(2, '2026-10-11', [[5, 'Anna Test']]),
  termin(3, '2026-10-18', [[5, 'Anna Test']]),
  termin(4, '2026-10-25', [[5, 'Anna Test']]),
]);
const zeitraum = vi.fn();

function zeige(handy: boolean) {
  localStorage.setItem('dienstplaner.planen.ansicht', JSON.stringify({ unteransicht: 'matrix' }));
  return render(
    <Planen
      zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
      handy={handy}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      heute="2026-10-01"
      ladeZeitraum={zeitraum}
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

/** Am Handy steht ein Termin nach dem anderen da: der letzte (25.10.) wird in der Datumsleiste gewählt. */
async function zumLetztenTermin() {
  const leiste = await screen.findByRole('group', { name: 'Termine' });
  const chips = within(leiste).getAllByRole('button');
  fireEvent.click(chips[chips.length - 1]);
}

describe.each([
  ['Matrix (Tabelle)', false],
  ['Handy-Plan', true],
])('%s mit „Nicht zu oft hintereinander“', (_name, handy) => {
  it('»3 steht genau am dritten Termin in Folge, am Namen des Platzes – nirgends sonst', async () => {
    zeige(handy);
    if (handy) await zumLetztenTermin();
    const marke = await screen.findByRole('img', { name: TITEL });
    expect(marke.textContent).toBe('»3');
    expect(marke.parentElement?.textContent).toContain('Anna');
    expect(screen.getAllByRole('img', { name: TITEL })).toHaveLength(1);
  });

  it('ohne Regel erscheint nichts, und es wird nichts nachgeladen', async () => {
    regeln.mockImplementation(() => Promise.resolve(OHNE_REGEL));
    zeige(handy);
    await waitFor(() => expect(regeln).toHaveBeenCalled());
    await screen.findAllByText(/Anna|Ben/);
    expect(screen.queryByRole('img', { name: TITEL })).toBeNull();
    expect(zeitraum).not.toHaveBeenCalled();
  });
});

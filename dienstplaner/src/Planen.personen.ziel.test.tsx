// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Plan } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { GruppenStand, PersonenDaten } from '@shared/dienstplan/personenDaten';
import { Planen } from './Planen';
import {
  OHNE_REGEL,
  planVon,
  regelStand,
  ROH_QUARTAL,
  termin,
} from './zielLage.testutil';

const regeln = vi.hoisted(() => vi.fn());
vi.mock('./ladeZauberRegeln', () => ({ ladeZauberRegeln: regeln, speichereZauberRegeln: vi.fn() }));

/**
 * **Ziel je Person in „Personen“** (Z1-1): In Blöcken einer Dienstgruppe mit Regel zeigt „Einsätze“ „1/2“ statt der Zahl, in
 * Blöcken ohne Regel bleibt alles wie vorher. Echter Plan, echter `useZielLage`; ChurchTools nur als Lader nachgebaut.
 */
const mitGesang = (t: RohTermin): RohTermin =>
  ({
    ...t,
    eventServices: [
      ...(t.eventServices ?? []),
      { serviceId: 9, personId: 5, name: 'Anna Test', isAccepted: true, index: null },
    ],
  }) as RohTermin;
const SICHTBAR = planVon([mitGesang(termin(20, '2026-10-18', [[5, 'Anna Test']]))]);
const BLOCK = planVon(ROH_QUARTAL);

const person = (id: number, name: string) => ({ id, name, bild: null, initialen: name.slice(0, 2) });
const da = (m: ReturnType<typeof person>[]): GruppenStand => ({
  art: 'da',
  mitglieder: m,
  abwesenheiten: [],
});
const STAND: PersonenDaten = new Map<number, GruppenStand>([
  [7, da([person(5, 'Anna Test'), person(8, 'Ben Test'), person(11, 'Carla Test')])],
  [9, da([person(5, 'Anna Test')])],
]);

const zeitraum = vi.fn();

function zeige(plan: Plan = SICHTBAR) {
  localStorage.setItem('dienstplaner.planen.ansicht', JSON.stringify({ unteransicht: 'raster' }));
  return render(
    <Planen
      zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      heute="2026-10-14"
      ladeZeitraum={zeitraum}
      ladePersonen={() => Promise.resolve(STAND)}
    />,
  );
}
const raster = () => screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
/** Die Zählzelle der Zeile mit diesem Namen, die ein Ziel trägt. */
const zielZelle = (t: HTMLElement, name: string) =>
  [...t.querySelectorAll('tr')]
    .filter((tr) => tr.querySelector('th')?.textContent?.includes(name))
    .map((tr) => tr.querySelector<HTMLElement>('td [data-ziel]'))
    .find((x) => x !== null && x !== undefined) ?? null;

beforeEach(() => {
  zeitraum.mockImplementation(() => Promise.resolve({ zeilen: [], plan: BLOCK }));
  regeln.mockImplementation((id: number) => Promise.resolve(id === 3 ? regelStand() : OHNE_REGEL));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  zeitraum.mockReset();
  regeln.mockReset();
});

describe('Personen mit Ziel je Person', () => {
  it('„Einsätze“ zeigt 1/2 – unter gestrichelt, im Ziel schlicht, über orange; der Titel sagt es im Klartext', async () => {
    zeige();
    const t = await raster();
    await waitFor(() => expect(zielZelle(t, 'Anna')?.textContent).toBe('3/2'));
    expect(zielZelle(t, 'Anna')?.dataset.ziel).toBe('ueber');
    expect(zielZelle(t, 'Ben')?.textContent).toBe('1/2');
    expect(zielZelle(t, 'Ben')?.dataset.ziel).toBe('ok');
    expect(zielZelle(t, 'Carla')?.textContent).toBe('0/1');
    expect(zielZelle(t, 'Carla')?.dataset.ziel).toBe('unter');
    expect(zielZelle(t, 'Anna')?.closest('td')?.getAttribute('title')).toBe(
      'Oktober bis Dezember 2026: 3 Diensttage, Ziel 1 bis 2',
    );
    // Der Kopf des Blocks sagt, welcher Zeitraum zählt – einmal, für die Dienstgruppe mit Regel.
    expect(within(t).getAllByText('Ziel Okt–Dez')).toHaveLength(1);
  });

  it('Dienstgruppe ohne Regel: genau wie vorher – nur die drei Zeilen der Gruppe mit Regel tragen ein Ziel', async () => {
    zeige();
    const t = await raster();
    await waitFor(() => expect(zielZelle(t, 'Anna')).not.toBeNull());
    expect(t.querySelectorAll('[data-ziel]')).toHaveLength(3);
    // Anna im Dienst Gesang (ohne Regel) zeigt weiter die einfache Zahl.
    const gesang = [...t.querySelectorAll('tr')].find(
      (tr) =>
        tr.querySelector('th')?.textContent?.includes('Anna') && !tr.querySelector('[data-ziel]'),
    );
    expect(gesang?.querySelector('td')?.textContent).toMatch(/^\d+$/);
  });

  it('ohne Regel in keiner Gruppe erscheint nichts Neues: kein Zähler „x/y“, kein Hinweis', async () => {
    regeln.mockImplementation(() => Promise.resolve(OHNE_REGEL));
    zeige();
    const t = await raster();
    await waitFor(() => expect(regeln).toHaveBeenCalled());
    expect(t.querySelectorAll('[data-ziel]')).toHaveLength(0);
    expect(screen.queryByText(/Ziel Okt–Dez/)).toBeNull();
    expect(zeitraum).not.toHaveBeenCalled();
  });

  it('Block kommt nicht an: „?“ mit Hinweis und „Nochmal“ – nichts wird geworfen; „Nochmal“ holt ihn', async () => {
    zeitraum.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    zeige();
    const t = await raster();
    await screen.findByText(/Einsätze Okt–Dez nicht vollständig geladen/);
    expect(zielZelle(t, 'Anna')?.textContent).toBe('?');
    expect(zielZelle(t, 'Anna')?.closest('td')?.getAttribute('title')).toBe(
      'Einsätze Okt–Dez nicht vollständig geladen.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal' }));
    await waitFor(() => expect(zielZelle(t, 'Anna')?.textContent).toBe('3/2'));
  });

  it('der gezeigte Zeitraum reicht über das Quartal: „ab 04.01. neu“ im Kopf', async () => {
    zeige(planVon([termin(40, '2026-12-27', [[5, 'Anna Test']]), termin(41, '2027-01-04', [])]));
    await raster();
    await screen.findByText('Ziel Okt–Dez · ab 04.01. neu');
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Plan } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { GruppenStand, PersonenDaten } from '@shared/dienstplan/personenDaten';
import { Planen } from './Planen';
import { nurVorrang, OHNE_REGEL, planVon, termin } from './zielLage.testutil';

const regeln = vi.hoisted(() => vi.fn());
vi.mock('./ladeZauberRegeln', () => ({ ladeZauberRegelnGemeinsam: regeln }));

/**
 * **„Wichtige Termine zuerst“ im Spaltenkopf (Z1-3):** „zuerst“ (blau) und „später“ (grau) in Matrix, „Personen“ und am Handy –
 * nur für Dienstgruppen, die man planen darf, mit eingeschalteter Regel und an Terminen ab heute. Echter Plan, echter
 * `useZielLage`; ChurchTools nur als Lader nachgebaut.
 */
const ZUERST = 'Wird beim automatischen Planen zuerst gefüllt';
const SPAETER = 'Wird beim automatischen Planen zuletzt gefüllt';
const benannt = (r: RohTermin, name: string): RohTermin => ({ ...r, name });
const ROH: RohTermin[] = [
  termin(1, '2026-10-04', [[8, 'Ben Test']]),
  benannt(termin(2, '2026-10-11', [[5, 'Anna Test']]), 'Weihnachtsgottesdienst'),
  termin(3, '2026-10-18', [[5, 'Anna Test']]),
  termin(4, '2026-10-25', [[5, 'Anna Test']]),
];
const PLAN: Plan = planVon(ROH);
/** Termin 3 ausdrücklich „später“; Termin 2 trifft das Stichwort. */
const REGEL = nurVorrang({
  woerter: ['Weihnacht'],
  termine: { '3': ['2026-10-18', 'spaeter'] },
});
const zeitraum = vi.fn();

function zeige(
  o: { handy?: boolean; plan?: Plan; heute?: string; ansicht?: 'matrix' | 'raster' } = {},
) {
  localStorage.setItem(
    'dienstplaner.planen.ansicht',
    JSON.stringify({ unteransicht: o.ansicht ?? 'matrix' }),
  );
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
  return render(
    <Planen
      zustand={{ art: 'fertig', zeilen: [], plan: o.plan ?? PLAN, wochen: 8 }}
      handy={o.handy ?? false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      heute={o.heute ?? '2026-10-01'}
      ladeZeitraum={zeitraum}
      ladePersonen={() => Promise.resolve(STAND)}
    />,
  );
}
beforeEach(() => {
  zeitraum.mockImplementation(() => Promise.resolve({ zeilen: [], plan: PLAN }));
  regeln.mockImplementation((id: number) => Promise.resolve(id === 3 ? REGEL : OHNE_REGEL));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  zeitraum.mockReset();
  regeln.mockReset();
});

const etiketten = (titel: string) => screen.queryAllByTitle(titel);

describe('Spaltenkopf in der Matrix', () => {
  it('„zuerst“ am Stichwort-Termin, „später“ an der ausdrücklichen Wahl – nur das Wort, solange der Plan nur eine planbare Gruppe zeigt', async () => {
    zeige();
    await waitFor(() => expect(etiketten(ZUERST)).toHaveLength(1));
    const zuerst = etiketten(ZUERST)[0];
    expect(zuerst.textContent).toBe('zuerst');
    expect(zuerst.closest('th')?.textContent).toContain('Weihnachtsgottesdienst');
    const spaeter = etiketten(SPAETER);
    expect(spaeter).toHaveLength(1);
    expect(spaeter[0].textContent).toBe('später');
    expect(spaeter[0].closest('th')?.textContent).toContain('18');
    // Es kam nur das Lesen der Regeln dazu – keine Zeitraum-Anfrage für die Zählung.
    expect(zeitraum).not.toHaveBeenCalled();
  });

  it('ohne Regel nichts', async () => {
    regeln.mockImplementation(() => Promise.resolve(OHNE_REGEL));
    zeige();
    await waitFor(() => expect(regeln).toHaveBeenCalled());
    await screen.findAllByText(/Anna|Ben/);
    expect(etiketten(ZUERST)).toHaveLength(0);
    expect(etiketten(SPAETER)).toHaveLength(0);
  });

  it('Regel an, aber nichts zu zeigen (kein Treffer, keine Wahl): nichts', async () => {
    regeln.mockImplementation(() => Promise.resolve(nurVorrang({ woerter: ['Ostern'] })));
    zeige();
    await waitFor(() => expect(regeln).toHaveBeenCalled());
    await screen.findAllByText(/Anna|Ben/);
    expect(etiketten(ZUERST)).toHaveLength(0);
  });

  it('vergangene Termine tragen kein Etikett – ein Stichwort-Termin von gestern auch nicht', async () => {
    zeige({ heute: '2026-10-12' });
    await waitFor(() => expect(regeln).toHaveBeenCalled());
    await screen.findAllByText(/Anna|Ben/);
    // Der Weihnachtsgottesdienst (11.10.) ist vorbei; „später“ am 18.10. bleibt.
    expect(etiketten(ZUERST)).toHaveLength(0);
    await waitFor(() => expect(etiketten(SPAETER)).toHaveLength(1));
  });

  it('wer die Dienstgruppe nicht planen darf, sieht nichts – und es wird nichts gelesen', async () => {
    const nurLesen: Plan = {
      ...PLAN,
      gruppen: PLAN.gruppen.map((g) => ({
        ...g,
        planbar: false,
        zeilen: g.zeilen.map((z) => ({ ...z, planbar: false })),
      })),
    };
    zeige({ plan: nurLesen });
    await screen.findByText(/Weihnachtsgottesdienst/);
    expect(etiketten(ZUERST)).toHaveLength(0);
    expect(etiketten(SPAETER)).toHaveLength(0);
    expect(regeln).not.toHaveBeenCalled();
  });
});

describe('Handy-Plan', () => {
  it('der gewählte Termin trägt sein Etikett', async () => {
    zeige({ handy: true });
    const leiste = await screen.findByRole('group', { name: 'Termine' });
    const chips = within(leiste).getAllByRole('button');
    // Zweiter Termin = Weihnachtsgottesdienst.
    fireEvent.click(chips[1]);
    await waitFor(() => expect(etiketten(ZUERST)).toHaveLength(1));
    fireEvent.click(chips[3]);
    await waitFor(() => expect(etiketten(ZUERST)).toHaveLength(0));
  });
});

describe('Personen', () => {
  it('Etiketten im Terminkopf und eine Legende – nur, wo ein Etikett zu sehen ist', async () => {
    zeige({ ansicht: 'raster' });
    await screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
    await waitFor(() => expect(etiketten(ZUERST)).toHaveLength(1));
    expect(etiketten(SPAETER)).toHaveLength(1);
    expect(etiketten(ZUERST)[0].closest('th')?.textContent).toContain('Weihnachtsgottesdienst');
    expect(screen.getByRole('group', { name: /Legende/ }).textContent).toContain(
      'wird beim automatischen Planen zuerst gefüllt',
    );
  });

  it('ohne Etikett keine Legende dazu', async () => {
    regeln.mockImplementation(() => Promise.resolve(OHNE_REGEL));
    zeige({ ansicht: 'raster' });
    await screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
    await waitFor(() => expect(regeln).toHaveBeenCalled());
    expect(screen.queryByText(/beim automatischen Planen zuerst gefüllt/)).toBeNull();
  });
});

describe('mehrere planbare Dienstgruppen: mit Namen', () => {
  const GESANG: RohTermin['eventServices'] = [
    { serviceId: 9, personId: null, name: null, isAccepted: false, index: 1 },
  ];
  const zwei: RohTermin[] = ROH.map((r) => ({
    ...r,
    eventServices: [...(r.eventServices ?? []), ...GESANG],
  }));

  it('„zuerst: Technik, Musik“ – beide mit der Regel', async () => {
    regeln.mockImplementation(() => Promise.resolve(REGEL));
    zeige({ plan: planVon(zwei) });
    await waitFor(() =>
      expect(
        etiketten('Wird beim automatischen Planen zuerst gefüllt: Technik, Musik'),
      ).toHaveLength(1),
    );
    const e = etiketten('Wird beim automatischen Planen zuerst gefüllt: Technik, Musik')[0];
    expect(e.textContent).toBe('zuerst: Technik, Musik');
  });

  it('nur eine der beiden hat die Regel: der Name der einen', async () => {
    regeln.mockImplementation((id: number) => Promise.resolve(id === 3 ? REGEL : OHNE_REGEL));
    zeige({ plan: planVon(zwei) });
    await waitFor(() => expect(etiketten(`${ZUERST}: Technik`)).toHaveLength(1));
    expect(etiketten(`${ZUERST}: Technik`)[0].textContent).toBe('zuerst: Technik');
  });
});

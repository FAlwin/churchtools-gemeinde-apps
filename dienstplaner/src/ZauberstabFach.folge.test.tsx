// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Plan } from '@shared/dienstplan/plan';
import type { RohKandidat } from '@shared/dienstplan/werKann';
import { diensttageAus, folgeSicht } from '@shared/dienstplan/folge';
import { standardRegeln, zielEinsaetzeAus } from '@shared/dienstplan/zauberRegeln';
import type { FolgeLage } from '@shared/dienstplan/zauberstab';
import { ZauberstabFach, type ZauberZeile } from './ZauberstabFach';
import { ladeWerKann } from './ladeWerKann';
import { planVon, quelleMit, regelStand, termin } from './zielLage.testutil';

vi.mock('./ladeWerKann', () => ({ ladeWerKann: vi.fn(), vergissWerKann: vi.fn() }));
const laden = vi.mocked(ladeWerKann);
afterEach(() => {
  cleanup();
  laden.mockReset();
});

const k = (id: number, name: string, score = 0): RohKandidat => ({
  person: { domainIdentifier: String(id), title: name },
  score,
});
const ANNA = k(5, 'Anna');
const BEN = k(8, 'Ben', -5);

const ZEILE: ZauberZeile = {
  schluessel: '50|6|1',
  terminId: 50,
  serviceId: 6,
  tag: '2026-12-06',
  schonDa: [],
  dienst: 'Ton',
  nr: 1,
  von: 1,
  kopf: 'So, 06.12. · Gottesdienst · 10:00 Uhr',
  terminName: 'Gottesdienst',
  monatName: 'Dezember',
  index: 1,
  gruppeId: 3,
  gesehen: { art: 'frei' },
  stift: false,
};

/** Die Folge-Lage wie der Hook sie baut – aus einem echten Plan (`diensttageAus`, `zielEinsaetzeAus`, `folgeSicht`). */
function lage(plan: Plan, o: { vollstaendig?: boolean } = {}): FolgeLage {
  const tage = diensttageAus(plan, 3);
  return {
    regel: { an: true, max: 2 },
    basis: zielEinsaetzeAus(plan, 3, () => null, '2026-10-01'),
    sicht: (tag) => ({
      ...folgeSicht(tag, 2, () => ({ art: 'da', tage })),
      ...(o.vollstaendig === false ? { vollstaendig: false } : {}),
    }),
  };
}
const NUR_FOLGE = {
  art: 'an' as const,
  regel: standardRegeln().ziel,
  folge: { an: true, max: 2 },
};

// Ben am 08.11. und am 20.12. begrenzt die Folgen der Anna.
const DAVOR = planVon([
  termin(1, '2026-11-08', [[8, 'Ben Test']]),
  termin(2, '2026-11-15', [[5, 'Anna Test']]),
  termin(3, '2026-11-22', [[5, 'Anna Test']]),
  termin(4, '2026-11-29', [[5, 'Anna Test']]),
  termin(5, '2026-12-06', [[null, null]]),
  termin(6, '2026-12-20', [[8, 'Ben Test']]),
]);
const DANACH = planVon([
  termin(1, '2026-11-15', [[8, 'Ben Test']]),
  termin(2, '2026-11-22', [[5, 'Anna Test']]),
  termin(3, '2026-11-29', [[5, 'Anna Test']]),
  termin(5, '2026-12-06', [[null, null]]),
  termin(6, '2026-12-13', [[5, 'Anna Test']]),
  termin(7, '2026-12-20', [[8, 'Ben Test']]),
]);

function zeige(ziel: Parameters<typeof ZauberstabFach>[0]['ziel']) {
  render(
    <ZauberstabFach
      titel="Automatische Planung · Technik"
      unter="So, 06.12."
      zeilen={[ZEILE]}
      eingeplant={[]}
      mitEntwurf={0}
      uebernehmen={() => Promise.resolve()}
      onClose={() => {}}
      gruppe={{ id: 3, name: 'Technik' }}
      ziel={ziel}
    />,
  );
}
const gewaehlt = () =>
  screen.getByRole<HTMLSelectElement>('combobox').selectedOptions[0].textContent;

describe('Zauberstab-Fenster mit „Nicht zu oft hintereinander“ (Z1-2)', () => {
  it('Band: nur die Folge-Regel – „Eigene Regeln: höchstens 2 in Folge“', async () => {
    laden.mockResolvedValue([BEN]);
    zeige(quelleMit({ regel: NUR_FOLGE, folge: { lage: lage(DAVOR) } }));
    await screen.findByText('1 Vorschlag');
    expect(screen.getByText('Eigene Regeln: höchstens 2 in Folge')).toBeTruthy();
  });

  it('Band: beide Regeln – „Wie oft“, dann „· höchstens 2 in Folge“', async () => {
    laden.mockResolvedValue([BEN]);
    zeige(
      quelleMit({
        regel: { art: 'an', regel: regelStand().inhalt.ziel, folge: { an: true, max: 2 } },
        folge: { lage: lage(DAVOR) },
      }),
    );
    await screen.findByText('1 Vorschlag');
    expect(
      screen.getByText(
        'Eigene Regeln: Wie oft 1–2 Diensttage je Quartal (Okt–Dez) · höchstens 2 in Folge',
      ),
    ).toBeTruthy();
  });

  it('Tage davor: Anna steht unter „Passt eher nicht“ – „schon 3 Termine in Folge (höchstens 2)“; Ben wird vorgeschlagen', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ regel: NUR_FOLGE, folge: { lage: lage(DAVOR) } }));
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Ben/);
    expect(
      screen.getByRole('option', { name: 'Anna – schon 3 Termine in Folge (höchstens 2)' }),
    ).toBeTruthy();
  });

  it('„Neu vorschlagen“ rechnet mit derselben Regel – Anna kommt nicht zurück', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ regel: NUR_FOLGE, folge: { lage: lage(DAVOR) } }));
    await screen.findByText('1 Vorschlag');
    fireEvent.click(screen.getByRole('button', { name: /Neu vorschlagen/ }));
    expect(gewaehlt()).toMatch(/^Ben/);
  });

  it('Nachbar danach: „wären 4 Termine in Folge (höchstens 2)“', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ regel: NUR_FOLGE, folge: { lage: lage(DANACH) } }));
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Ben/);
    expect(
      screen.getByRole('option', { name: 'Anna – wären 4 Termine in Folge (höchstens 2)' }),
    ).toBeTruthy();
  });

  it('nicht vollständig geladen: keine Wirkung (Anna bleibt vorn), das Fenster sagt es', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ regel: NUR_FOLGE, folge: { lage: lage(DAVOR, { vollstaendig: false }) } }));
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Anna/);
    expect(
      screen.getByText(
        'Termine in Folge nicht vollständig geladen – „Nicht zu oft hintereinander“ greift gerade nicht.',
      ),
    ).toBeTruthy();
  });

  it('Regel aus: kein Band, kein Grund – alles wie vorher', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ regel: { art: 'aus' } }));
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Anna/);
    expect(screen.queryByText(/in Folge/)).toBeNull();
  });
});

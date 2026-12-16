// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { RohKandidat } from '@shared/dienstplan/werKann';
import { WerKann, type FreierPlatz } from './WerKann';
import { ladeWerKann } from './ladeWerKann';
import { quelleMit } from './zielLage.testutil';

vi.mock('./ladeWerKann', () => ({ ladeWerKann: vi.fn(), vergissWerKann: vi.fn() }));
const laden = vi.mocked(ladeWerKann);
afterEach(() => {
  cleanup();
  laden.mockReset();
});

const PLATZ: FreierPlatz = {
  eventId: 166,
  serviceId: 6,
  dienst: 'Ton',
  termin: 'Gottesdienst',
  tag: 'So 08.11.',
  datum: '2026-11-08',
  uhrzeit: '10:00',
  monat: '2026-11',
  monatName: 'November',
  nr: 1,
  von: 1,
  schonDa: [],
  index: 1,
  gruppeId: 3,
};
const k = (id: number, name: string): RohKandidat => ({
  person: { domainIdentifier: String(id), title: name },
  score: 0,
});

/** Die Zahlen kommen aus der Quelle (`folgeWaere`, im Hook-Test an echten Plänen belegt); hier zählt, wie sie dastehen. */
const zeige = (waere: Parameters<typeof quelleMit>[0]['folge'], onWahl = vi.fn()) =>
  render(
    <WerKann
      platz={PLATZ}
      onClose={() => {}}
      ziel={quelleMit({ regel: { art: 'aus' }, folge: waere })}
      eintragen={{ art: 'bereit', onWahl }}
    />,
  );

describe('„Wer kann?“ mit „Nicht zu oft hintereinander“ (Z1-2)', () => {
  it('nur Tage davor: „· schon 2 in Folge“ – gerahmt, der Trennpunkt davor; die Person bleibt wählbar', async () => {
    laden.mockResolvedValue([k(1, 'Anna'), k(2, 'Ben')]);
    const onWahl = vi.fn(() => Promise.resolve({ ok: true as const }));
    zeige(
      {
        waere: (id) => (id === 1 ? { max: 2, davor: 2, danach: 0, laenge: 3, plus: false } : null),
      },
      onWahl,
    );
    const hinweis = await screen.findByText('schon 2 in Folge');
    expect(hinweis.parentElement?.textContent).toMatch(/\S · schon 2 in Folge$/);
    expect(hinweis.getAttribute('title')).toBe('schon 2 Termine in Folge (höchstens 2)');
    expect(hinweis.dataset.folge).toBe('ueber');
    // Ben (unter der Grenze): nichts.
    expect(screen.getAllByText(/in Folge/)).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Anna/ }).hasAttribute('disabled')).toBe(false);
  });

  it('ein Nachbar danach ist beteiligt: „· wären 3 in Folge“; bei womöglich längerer Folge mit „+“', async () => {
    laden.mockResolvedValue([k(1, 'Anna'), k(2, 'Ben')]);
    zeige({
      waere: (id) =>
        id === 1
          ? { max: 2, davor: 1, danach: 1, laenge: 3, plus: false }
          : { max: 2, davor: 2, danach: 1, laenge: 4, plus: true },
    });
    expect(await screen.findByText('wären 3 in Folge')).toBeTruthy();
    expect(screen.getByText('wären 4+ in Folge').getAttribute('title')).toBe(
      'wären 4+ Termine in Folge (höchstens 2)',
    );
  });

  it('ohne Regel oder unter der Grenze (kein Wert aus der Quelle): nichts Neues', async () => {
    laden.mockResolvedValue([k(1, 'Anna')]);
    zeige({ waere: () => null });
    await screen.findByText('Anna');
    expect(screen.queryByText(/in Folge/)).toBeNull();
  });
});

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

describe('„Wer kann?“ mit Ziel je Person (Z1-1)', () => {
  it('hinter dem Hinweis steht „· 1/2 Okt–Dez“ mit Klartext im Titel – die Person bleibt wählbar', async () => {
    laden.mockResolvedValue([k(1, 'Anna')]);
    const onWahl = vi.fn();
    const ziel = quelleMit({
      anzeige: {
        text: '1/2',
        stand: 'unter',
        titel: 'Oktober bis Dezember 2026: 1 Diensttag, Vorgabe mindestens 2',
      },
    });
    render(
      <WerKann
        platz={PLATZ}
        onClose={() => {}}
        ziel={ziel}
        eintragen={{ art: 'bereit', onWahl }}
      />,
    );
    const hinweis = await screen.findByText('1/2 Okt–Dez');
    // Der Trennpunkt steht vor dem (gerahmten) Zähler, nicht darin.
    expect(hinweis.parentElement?.textContent).toMatch(/\S · 1\/2 Okt–Dez$/);
    expect(hinweis.getAttribute('title')).toBe(
      'Oktober bis Dezember 2026: 1 Diensttag, Vorgabe mindestens 2',
    );
    expect(hinweis.dataset.ziel).toBe('unter');
    const knopf = screen.getByRole('button', { name: /Anna/ });
    expect(knopf).toHaveProperty('disabled', false);
    // Regeln und Block des Termintages werden bei der Quelle angefordert – dieselbe wie in „Personen“.
    expect(ziel.bereit).toHaveBeenCalledWith([3], ['2026-11-08']);
  });

  it('ohne Regel der Dienstgruppe erscheint nichts Neues', async () => {
    laden.mockResolvedValue([k(1, 'Anna')]);
    render(
      <WerKann
        platz={PLATZ}
        onClose={() => {}}
        ziel={quelleMit({
          regel: { art: 'aus' },
          anzeige: { text: '1/2', stand: 'ok', titel: 'x' },
        })}
      />,
    );
    await screen.findByText('Anna');
    expect(document.querySelector('[data-ziel]')).toBeNull();
  });

  it('ohne Quelle (Termin-Ansicht): wie vorher', async () => {
    laden.mockResolvedValue([k(1, 'Anna')]);
    render(<WerKann platz={PLATZ} onClose={() => {}} />);
    await screen.findByText('Anna');
    expect(document.querySelector('[data-ziel]')).toBeNull();
  });
});

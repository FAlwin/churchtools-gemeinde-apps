// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { Einrichtung, EinrichtungsKarte } from './Einrichtung';
import { ladeErstEinrichtung, ladePruefung } from './einrichtungDaten';
import type { Start } from './start';

vi.mock('./einrichtungDaten', () => ({ ladeErstEinrichtung: vi.fn(), ladePruefung: vi.fn() }));
const lage = vi.mocked(ladeErstEinrichtung);

const props = (teil: Partial<Start> = {}) => ({
  start: {
    verwalten: true,
    kategorienAnlegen: true,
    dienstgruppen: [{ id: 3, name: 'Technik', fuerAlle: false }],
    dienste: new Map([[6, { id: 6, dienstgruppeId: 3 }]]),
    ...teil,
  } as unknown as Start,
  fertigKnopf: 'Planen öffnen',
  onGelaufen: vi.fn(),
  onFertigNeu: vi.fn(),
});
const warten = () => act(async () => {});

beforeEach(() => {
  lage.mockResolvedValue('neu');
});

describe('Karte auf der Startseite', () => {
  it.each([
    ['neu', 'Einrichten'],
    ['angefangen', 'Weiter einrichten'],
  ] as const)('%s: „%s“', async (l, knopf) => {
    lage.mockResolvedValue(l);
    render(<EinrichtungsKarte {...props()} />);
    expect(await screen.findByRole('button', { name: knopf })).toBeTruthy();
  });

  it('schon eingerichtet oder nicht lesbar: keine Karte', async () => {
    lage.mockResolvedValue(null);
    const a = render(<EinrichtungsKarte {...props()} />);
    await warten();
    expect(a.container.textContent).toBe('');
    a.unmount();
    lage.mockRejectedValue(new Error('503'));
    const b = render(<EinrichtungsKarte {...props()} />);
    await warten();
    expect(b.container.textContent).toBe('');
  });
});

describe('Einstellungen › Einrichtung', () => {
  it.each([{ verwalten: false }, { kategorienAnlegen: false }])(
    'fehlt ein Recht (%o): sagt welches und prüft nicht – leer hieße sonst „fehlt“',
    async (teil) => {
      render(<Einrichtung {...props(teil)} />);
      await warten();
      expect(screen.getByText('Dir fehlt noch ein Recht')).toBeTruthy();
      expect(ladePruefung).not.toHaveBeenCalled();
    },
  );
});

// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { Einrichtung, EinrichtungsKarte } from './Einrichtung';
import { ladeErstEinrichtung, ladePruefung } from './einrichtungDaten';
import type { MehrZeile } from '@shared/dienstplan/einrichtungMehr';
import { planbareDienstgruppen, type Start } from './start';

vi.mock('./einrichtungDaten', () => ({ ladeErstEinrichtung: vi.fn(), ladePruefung: vi.fn() }));
vi.mock('./start', async (echt) => ({
  ...(await echt<typeof import('./start')>()),
  planbareDienstgruppen: vi.fn(() => []),
}));
const plant = vi.mocked(planbareDienstgruppen);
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

  const pruefung = (teil: object, mehr?: MehrZeile[]) =>
    vi.mocked(ladePruefung).mockResolvedValue({
      befunde: [],
      auswahl: { dienstgruppen: [], weggelassen: [], fertig: true },
      ohneAuswahl: false,
      neu: false,
      namen: { dienstgruppe: String, gruppe: String, rolle: () => null },
      mehr,
      ...teil,
    });
  const zeigen = async () => {
    render(<Einrichtung {...props()} />);
    await warten();
    return screen.getByRole('region', { name: 'Wer darf noch mehr?' });
  };
  const FREIWILLIG = /^Freiwillig: Manche Planer/;
  const NIEMAND =
    'Hier ist nichts ausgewählt. Schon vergebene Rechte gelten in ChurchTools weiter.';

  it('„Wer darf noch mehr?“: nie gefragt, niemand, gewählt', async () => {
    pruefung({});
    let k = within(await zeigen());
    expect(k.getByText(FREIWILLIG)).toBeTruthy();
    expect(k.queryByText(NIEMAND)).toBeNull();
    expect(k.getByRole('button', { name: 'Festlegen …' })).toBeTruthy();
    cleanup();
    pruefung({}, []);
    k = within(await zeigen());
    expect(k.getByText(NIEMAND)).toBeTruthy();
    expect(k.getByRole('button', { name: 'Ändern …' })).toBeTruthy();
    cleanup();
    pruefung({}, [
      { titel: 'Abläufe schreiben', wer: ['Ton: Leiter', 'Band: Leiter'], kalender: ['A', 'B'] },
      { titel: 'Infos', wer: ['Ton: Leiter'], kalender: null },
      { titel: 'Abwesenheiten', wer: ['Ton: Leiter'] },
    ]);
    k = within(await zeigen());
    expect(k.queryByText(NIEMAND)).toBeNull();
    expect(k.queryByText(FREIWILLIG)).toBeNull();
    expect(k.getAllByRole('listitem').map((l) => l.textContent)).toEqual([
      'Abläufe schreibenTon: LeiterBand: LeiterKalender: A, B',
      'InfosTon: LeiterDie Kalender ließen sich nicht lesen.',
      'AbwesenheitenTon: Leiter',
    ]);
    // Was von Hand vergeben ist, steht nicht in der Liste – das muss immer dastehen.
    expect(k.getByText(/^Geprüft wird nur, was du hier wählst/)).toBeTruthy();
  });

  it.each([
    { ohneAuswahl: true, neu: false },
    { ohneAuswahl: false, neu: true },
  ])('noch keine fertige Auswahl (%o): kein Knopf, sonst käme der Vorschlag mit', async (teil) => {
    pruefung(teil);
    const k = within(await zeigen());
    expect(k.queryByRole('button')).toBeNull();
    expect(k.getByText('Lege zuerst fest, wer mitmacht und wer plant.')).toBeTruthy();
  });

  it('Wege zu Erinnerungen und Bildschirmen – nur für Planer, die Bereiche sehen sonst niemand', async () => {
    pruefung({});
    plant.mockReturnValue([]);
    await zeigen();
    expect(screen.queryByRole('button', { name: /^Erinnerungen per Mail/ })).toBeNull();
    cleanup();
    plant.mockReturnValue([{ id: 3, name: 'Technik', fuerAlle: false }] as never);
    await zeigen();
    act(() => screen.getByRole('button', { name: /^Erinnerungen per Mail/ }).click());
    expect(window.location.hash).toBe('#/einstellungen/erinnerungen');
    act(() => screen.getByRole('button', { name: /^Bildschirm für die Bühne/ }).click());
    expect(window.location.hash).toBe('#/einstellungen/bildschirme');
  });
});

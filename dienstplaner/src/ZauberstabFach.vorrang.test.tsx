// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { RohKandidat } from '@shared/dienstplan/werKann';
import { standardRegeln, type VorrangRegel } from '@shared/dienstplan/zauberRegeln';
import { ZauberstabFach, type ZauberZeile } from './ZauberstabFach';
import { ladeWerKann } from './ladeWerKann';
import { quelleMit } from './zielLage.testutil';
import type { ZielQuelle } from './useZielLage';

vi.mock('./ladeWerKann', () => ({ ladeWerKann: vi.fn(), vergissWerKann: vi.fn() }));
const laden = vi.mocked(ladeWerKann);
afterEach(() => {
  cleanup();
  laden.mockReset();
});

/**
 * **„Wichtige Termine zuerst“ im Zauberstab-Fenster (Z1-3):** Auswahl am Kopf jedes Termins, wirkt sofort, wird gemerkt –
 * oder sagt, dass es nicht gemerkt wurde. Anna kann je Quartal nur einmal (Ziel höchstens 1), also entscheidet die
 * Reihenfolge, welcher Termin sie bekommt.
 */
const k = (id: number, name: string, score = 0): RohKandidat => ({
  person: { domainIdentifier: String(id), title: name },
  score,
});
const ANNA = k(5, 'Anna');
const BEN = k(8, 'Ben', -5);
const EINMAL = {
  ...standardRegeln().ziel,
  an: true,
  monate: 3 as const,
  zaehlen: 'tag' as const,
  min: 0,
  max: 1,
};

const zeile = (terminId: number, tag: string, name: string, kopf: string): ZauberZeile => ({
  schluessel: `${terminId}|6|1`,
  terminId,
  serviceId: 6,
  tag,
  schonDa: [],
  dienst: 'Ton',
  nr: 1,
  von: 1,
  kopf,
  terminName: name,
  monatName: 'Dezember',
  index: 1,
  gruppeId: 3,
  gesehen: { art: 'frei' },
  stift: false,
});
const FRUEH = zeile(50, '2026-12-06', 'Gottesdienst', 'So, 06.12. · Gottesdienst · 10:00 Uhr');
const WICHTIG = zeile(
  51,
  '2026-12-24',
  'Weihnachtsgottesdienst',
  'Do, 24.12. · Weihnachtsgottesdienst · 17:00 Uhr',
);
const REGEL: VorrangRegel = { an: true, woerter: ['Weihnacht'], termine: {} };

function zeige(o: {
  vorrang?: VorrangRegel;
  waehlen?: Mock<ZielQuelle['vorrangWaehlen']>;
  uebernehmen?: () => Promise<void>;
}) {
  const waehlen =
    o.waehlen ?? vi.fn(() => Promise.resolve({ ok: true as const, regeln: standardRegeln() }));
  const vorrang = o.vorrang === undefined ? REGEL : o.vorrang;
  const quelle = quelleMit({
    regel: {
      art: 'an',
      regel: EINMAL,
      ...(vorrang.an ? { vorrang } : {}),
    },
    vorrang: { regel: vorrang.an ? vorrang : undefined, waehlen },
  });
  render(
    <ZauberstabFach
      titel="Automatische Planung · Technik"
      unter="Dezember"
      zeilen={[FRUEH, WICHTIG]}
      eingeplant={[]}
      mitEntwurf={0}
      uebernehmen={o.uebernehmen ?? (() => Promise.resolve())}
      onClose={() => {}}
      gruppe={{ id: 3, name: 'Technik' }}
      ziel={quelle}
    />,
  );
  return { waehlen };
}
const platz = (kopf: string) =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: new RegExp(`^Ton – ${kopf}`) });
const reihenfolge = (kopf: string) =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: `Reihenfolge – ${kopf}` });
const wer = (kopf: string) => platz(kopf).selectedOptions[0].textContent;

describe('Zauberstab-Fenster: Wichtige Termine zuerst (Z1-3)', () => {
  it('ohne Vorrang: früher zuerst (Anna bekommt den frühen), keine Auswahl am Kopf, kein Band', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige({ vorrang: { an: false, woerter: [], termine: {} } });
    await screen.findByText('2 Vorschläge');
    expect(wer(FRUEH.kopf)).toMatch(/^Anna/);
    expect(wer(WICHTIG.kopf)).toMatch(/^Ben/);
    expect(screen.queryByLabelText(/^Reihenfolge – /)).toBeNull();
  });

  it('mit Vorrang: der Stichwort-Termin zuerst – Anna bekommt ihn; die Liste bleibt nach Datum geordnet; Band nennt das Stichwort', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige({});
    await screen.findByText('2 Vorschläge');
    expect(wer(WICHTIG.kopf)).toMatch(/^Anna/);
    expect(wer(FRUEH.kopf)).toMatch(/^Ben/);
    expect(reihenfolge(WICHTIG.kopf).value).toBe('zuerst');
    expect(reihenfolge(FRUEH.kopf).value).toBe('normal');
    const koepfe = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
    expect(koepfe).toEqual([FRUEH.kopf, WICHTIG.kopf]);
    expect(
      screen.getByText(
        'Eigene Regeln: Wie oft höchstens 1 Diensttag je Quartal (Okt–Dez) · Weihnacht zuerst',
      ),
    ).toBeTruthy();
  });

  it('eine Wahl wirkt sofort und wird gemerkt (Termin, Tag, Stufe)', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    const { waehlen } = zeige({});
    await screen.findByText('2 Vorschläge');
    fireEvent.change(reihenfolge(WICHTIG.kopf), { target: { value: 'spaeter' } });
    // Jetzt zuletzt gefüllt: Anna nimmt den frühen.
    await waitFor(() => expect(wer(FRUEH.kopf)).toMatch(/^Anna/));
    expect(wer(WICHTIG.kopf)).toMatch(/^Ben/);
    expect(waehlen).toHaveBeenCalledWith(
      3,
      { id: 51, name: 'Weihnachtsgottesdienst', tag: '2026-12-24' },
      'spaeter',
    );
    expect(screen.queryByText(/Nicht gemerkt/)).toBeNull();
  });

  it('von Hand gewählte Namen bleiben bei einer Wahl am Termin fest', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige({});
    await screen.findByText('2 Vorschläge');
    // Von Hand: am frühen Termin Anna (statt Ben).
    fireEvent.change(platz(FRUEH.kopf), { target: { value: '5' } });
    fireEvent.change(reihenfolge(FRUEH.kopf), { target: { value: 'zuerst' } });
    await waitFor(() => expect(reihenfolge(FRUEH.kopf).value).toBe('zuerst'));
    expect(wer(FRUEH.kopf)).toMatch(/^Anna/);
  });

  it('von Hand gewählt gegen die Rechnung: die Handwahl bleibt, der Rest rechnet mit der neuen Stufe', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige({});
    await screen.findByText('2 Vorschläge');
    // Rechnung mit Vorrang: Anna am Weihnachtstermin, Ben am frühen. Von Hand: am frühen Termin bleibt Ben ausdrücklich.
    fireEvent.change(platz(FRUEH.kopf), { target: { value: '8' } });
    fireEvent.change(reihenfolge(WICHTIG.kopf), { target: { value: 'spaeter' } });
    // Ohne „fest“ käme neu gerechnet Anna an den frühen Termin und Ben an den späten.
    await waitFor(() => expect(wer(WICHTIG.kopf)).toMatch(/^Anna/));
    expect(wer(FRUEH.kopf)).toMatch(/^Ben/);
  });

  it('scheitert das Merken: die Wahl gilt im Fenster weiter, mit Hinweis und Grund', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    const waehlen = vi.fn<ZielQuelle['vorrangWaehlen']>(() =>
      Promise.resolve({ ok: false, grund: 'kein-recht' }),
    );
    zeige({ waehlen });
    await screen.findByText('2 Vorschläge');
    fireEvent.change(reihenfolge(WICHTIG.kopf), { target: { value: 'spaeter' } });
    expect(await screen.findByText(/Nicht gemerkt – gilt nur für dieses Mal\./)).toBeTruthy();
    // Der Grund spricht von den Rechten an den Einstellungen, nicht von Entwürfen.
    expect(screen.getByText(/erlaubt dir das nicht.*„Dienstplaner: Einstellungen“/)).toBeTruthy();
    expect(screen.queryByText(/Entwürfe dieser Dienstgruppe/)).toBeNull();
    expect(reihenfolge(WICHTIG.kopf).value).toBe('spaeter');
    expect(wer(FRUEH.kopf)).toMatch(/^Anna/);
  });

  it('nicht lesbar gespeicherte Regeln beim Merken: eigener Grund', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    const waehlen = vi.fn<ZielQuelle['vorrangWaehlen']>(() =>
      Promise.resolve({ ok: false, grund: 'unlesbar' }),
    );
    zeige({ waehlen });
    await screen.findByText('2 Vorschläge');
    fireEvent.change(reihenfolge(WICHTIG.kopf), { target: { value: 'spaeter' } });
    expect(await screen.findByText(/nicht lesbar – bitte in den Einstellungen/)).toBeTruthy();
  });

  it('gesperrt, sobald übernommen wird', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige({ uebernehmen: () => new Promise(() => {}) });
    await screen.findByText('2 Vorschläge');
    expect(reihenfolge(FRUEH.kopf).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /als Entwurf übernehmen/ }));
    await waitFor(() => expect(reihenfolge(FRUEH.kopf).disabled).toBe(true));
  });

  it('„Neu vorschlagen“ lässt den Stichwort-Termin zuerst – früher zuerst gäbe Anna dem frühen Termin', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige({});
    await screen.findByText('2 Vorschläge');
    fireEvent.click(screen.getByRole('button', { name: 'Neu vorschlagen' }));
    expect(wer(WICHTIG.kopf)).toMatch(/^Anna/);
    expect(wer(FRUEH.kopf)).toMatch(/^Ben/);
  });

  it('„Neu vorschlagen“ rechnet mit derselben Reihenfolge (auch mit der Wahl dieses Fensters)', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige({});
    await screen.findByText('2 Vorschläge');
    fireEvent.change(reihenfolge(WICHTIG.kopf), { target: { value: 'spaeter' } });
    await waitFor(() => expect(wer(FRUEH.kopf)).toMatch(/^Anna/));
    fireEvent.click(screen.getByRole('button', { name: 'Neu vorschlagen' }));
    expect(wer(FRUEH.kopf)).toMatch(/^Anna/);
    expect(wer(WICHTIG.kopf)).toMatch(/^Ben/);
  });
});

describe('Band: Wörter', () => {
  it.each([
    [[], 'Eigene Regeln: wichtige Termine zuerst'],
    [['Weihnachten', 'Ostern'], 'Eigene Regeln: Weihnachten, Ostern zuerst'],
    [['a1', 'b2', 'c3', 'd4', 'e5'], 'Eigene Regeln: a1, b2, c3 +2 zuerst'],
  ])('%j', async (woerter, text) => {
    laden.mockResolvedValue([ANNA, BEN]);
    const vorrang: VorrangRegel = { an: true, woerter, termine: {} };
    const quelle = quelleMit({
      regel: { art: 'an', regel: standardRegeln().ziel, vorrang },
      vorrang: { regel: vorrang },
    });
    render(
      <ZauberstabFach
        titel="x"
        unter="y"
        zeilen={[FRUEH]}
        eingeplant={[]}
        mitEntwurf={0}
        uebernehmen={() => Promise.resolve()}
        onClose={() => {}}
        gruppe={{ id: 3, name: 'Technik' }}
        ziel={quelle}
      />,
    );
    await screen.findByText('1 Vorschlag');
    expect(screen.getByText(text)).toBeTruthy();
  });
});

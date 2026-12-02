// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * „Akkordblatt aus SongSelect“ (#1223): Tonart (vorbelegt mit der des Arrangements, sonst mit dem Vorschlag von CCLI)
 * und ein-/zweispaltig. Geprüft wird, **was beim Holen ankommt** – und dass die Vorgabe aus der richtigen Quelle kommt.
 */
const getArrangements = vi.fn();
const getSongSelectSong = vi.fn();
vi.mock('../services/churchtoolsApi', () => ({
  getArrangements: (...a: unknown[]) => getArrangements(...a),
  getSongSelectSong: (...a: unknown[]) => getSongSelectSong(...a),
}));

const { AkkordblattFenster } = await import('./AkkordblattFenster');

const ARR = (key: string | null) => [
  { id: 70, name: 'Standard', key },
  { id: 71, name: 'Andere', key: 'C' },
];

beforeEach(() => {
  getArrangements.mockResolvedValue(ARR('E'));
  getSongSelectSong.mockResolvedValue({ defaultKey: 'G' });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function zeigen(over: Partial<Parameters<typeof AkkordblattFenster>[0]> = {}) {
  const h = { onHolen: vi.fn(), onZurueck: vi.fn(), onClose: vi.fn() };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <AkkordblattFenster
        songId={7}
        arrangementId={70}
        titel="Treu"
        songNumber={7001}
        arrangementName="Standard"
        holt={false}
        fehler={null}
        {...h}
        {...over}
      />
    </QueryClientProvider>,
  );
  return h;
}

const tonart = () => screen.getByLabelText<HTMLSelectElement>('Tonart');
const holen = () => screen.getByRole<HTMLButtonElement>('button', { name: /Holen|Wird geholt/ });

describe('AkkordblattFenster', () => {
  it('zeigt Titel, CCLI-Nummer und den Hinweis, dass nichts ersetzt wird', async () => {
    zeigen();
    await screen.findByText('E (Tonart des Arrangements)');
    expect(screen.getByText('Akkordblatt aus SongSelect')).toBeTruthy();
    expect(screen.getByText('„Treu“').parentElement?.textContent).toBe('„Treu“ · CCLI 7001');
    expect(
      screen.getByText('Das PDF kommt zusätzlich in „Standard“. Vorhandene Dateien bleiben.'),
    ).toBeTruthy();
  });

  it('Vorgabe ist die Tonart des Arrangements; einspaltig ist der Standard; Holen schickt beides', async () => {
    const h = zeigen();
    await screen.findByText('E (Tonart des Arrangements)');
    expect(tonart().value).toBe('E');
    expect(screen.getByRole('button', { name: 'Einspaltig' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(holen());
    expect(h.onHolen).toHaveBeenCalledWith('E', 1);
    // Der Vorschlag von CCLI wird nicht gebraucht – also auch nicht abgefragt.
    expect(getSongSelectSong).not.toHaveBeenCalled();
  });

  it('Spalten und Tonart lassen sich ändern', async () => {
    const h = zeigen();
    await screen.findByText('E (Tonart des Arrangements)');
    fireEvent.click(screen.getByRole('button', { name: 'Zweispaltig' }));
    fireEvent.change(tonart(), { target: { value: 'G' } });
    fireEvent.click(holen());
    expect(h.onHolen).toHaveBeenCalledWith('G', 2);
  });

  it('bietet Moll-Tonarten an, wenn die Vorgabe Moll ist', async () => {
    getArrangements.mockResolvedValue(ARR('Am'));
    zeigen();
    await screen.findByText('Am (Tonart des Arrangements)');
    const werte = [...tonart().options].map((o) => o.value);
    expect(werte).toContain('Em');
    expect(werte.every((w) => w.endsWith('m'))).toBe(true);
  });

  it('ohne Tonart am Arrangement kommt der Vorschlag von CCLI', async () => {
    getArrangements.mockResolvedValue(ARR(null));
    const h = zeigen();
    await screen.findByText('G (Vorschlag von CCLI)');
    expect(getSongSelectSong).toHaveBeenCalledWith(7001);
    fireEvent.click(holen());
    expect(h.onHolen).toHaveBeenCalledWith('G', 1);
  });

  it('eine Arrangement-Tonart, die SongSelect nicht kennt („H“), zählt nicht – dann CCLI', async () => {
    getArrangements.mockResolvedValue(ARR('H'));
    zeigen();
    await screen.findByText('G (Vorschlag von CCLI)');
    expect(screen.queryByText(/H \(Tonart/)).toBeNull();
  });

  it('ohne Arrangement-Tonart und ohne Vorschlag: erst wählen, Holen ist gesperrt', async () => {
    getArrangements.mockResolvedValue(ARR(null));
    getSongSelectSong.mockResolvedValue({ defaultKey: null });
    const h = zeigen();
    await screen.findByText('Tonart wählen …');
    expect(holen().disabled).toBe(true);
    fireEvent.change(tonart(), { target: { value: 'D' } });
    expect(holen().disabled).toBe(false);
    fireEvent.click(holen());
    expect(h.onHolen).toHaveBeenCalledWith('D', 1);
  });

  it('solange die Vorgabe gesucht wird, ist Holen gesperrt', () => {
    getArrangements.mockReturnValue(new Promise(() => undefined));
    zeigen();
    expect(holen().disabled).toBe(true);
    expect(screen.getByText('Tonart wird gesucht …')).toBeTruthy();
  });

  it('während des Holens: „Wird geholt …“, alles gesperrt', async () => {
    zeigen({ holt: true });
    await screen.findByText('E (Tonart des Arrangements)');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Wird geholt …' }).disabled).toBe(
      true,
    );
    expect(tonart().disabled).toBe(true);
  });

  it('ein Fehler steht im Fenster', async () => {
    zeigen({
      fehler:
        'Das Akkordblatt in E gibt es hier schon – zum Neuholen erst die vorhandene Datei löschen.',
    });
    await screen.findByText('E (Tonart des Arrangements)');
    expect(screen.getByRole('alert').textContent).toContain('gibt es hier schon');
  });

  it('„Abbrechen“ und „‹“ gehen zurück, das X schließt alles', async () => {
    const h = zeigen();
    await screen.findByText('E (Tonart des Arrangements)');
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(h.onZurueck).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(h.onZurueck).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  it('die Vorgabe kommt vom Arrangement dieses Fensters, nicht von einem anderen', async () => {
    zeigen({ arrangementId: 71 });
    await waitFor(() => expect(tonart().value).toBe('C'));
  });
});

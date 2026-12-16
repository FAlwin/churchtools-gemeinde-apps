import { afterEach, describe, expect, it, vi } from 'vitest';

const daten = vi.hoisted(() => vi.fn());
vi.mock('./ladeEntwuerfe', () => ({
  port: {
    daten: (pfad: string) => daten(pfad) as unknown,
    istAbgemeldet: () => false,
    istKeinRecht: () => false,
    istNichtGefunden: () => false,
    jetzt: () => '2026-12-16T10:00:00.000Z',
  },
  modulId: () => Promise.resolve(16),
}));

import { standardRegeln } from '@shared/dienstplan/zauberRegeln';
import {
  ladeZauberRegeln,
  ladeZauberRegelnGemeinsam,
  speichereZauberRegeln,
} from './ladeZauberRegeln';

const VON = { personId: 1, name: 'Alwin Test' };
/** Die Kategorie „Einstellungen“ ohne Werte. */
const leer = (pfad: string): Promise<unknown> =>
  Promise.resolve(
    pfad.endsWith('/customdatacategories')
      ? [{ id: 40, shorty: 'dienstplaner-einstellungen', name: 'Dienstplaner: Einstellungen' }]
      : [],
  );

afterEach(async () => {
  // Leert zugleich den gemeinsamen Merker (er gehört zum Modul).
  await speichereZauberRegeln(3, standardRegeln(), VON, 99).catch(() => undefined);
  daten.mockReset();
});

describe('Zauberstab-Regeln lesen (Z1-2)', () => {
  it('für die Anzeige: drei Gruppen zugleich fragen dieselben zwei Adressen nur einmal', async () => {
    daten.mockImplementation(leer);
    const staende = await Promise.all([3, 4, 5].map((g) => ladeZauberRegelnGemeinsam(g)));
    expect(staende.every((s) => s.fehler === null && !s.inhalt.folge.an)).toBe(true);
    expect(daten).toHaveBeenCalledTimes(2);
  });

  it('zum Bearbeiten wird immer frisch gelesen', async () => {
    daten.mockImplementation(leer);
    await ladeZauberRegelnGemeinsam(3);
    await ladeZauberRegeln(3);
    expect(daten).toHaveBeenCalledTimes(4);
  });

  it('nach dem Speichern liest auch die Anzeige neu', async () => {
    daten.mockImplementation(leer);
    await ladeZauberRegelnGemeinsam(3);
    await speichereZauberRegeln(3, standardRegeln(), VON, 99).catch(() => undefined);
    const vorher = daten.mock.calls.length;
    await ladeZauberRegelnGemeinsam(3);
    expect(daten.mock.calls.length - vorher).toBe(2);
  });

  it('ein Fehlschlag wird nicht gemerkt', async () => {
    daten.mockImplementation(() => Promise.reject(new Error('Netz weg')));
    expect((await ladeZauberRegelnGemeinsam(3)).fehler).not.toBeNull();
    daten.mockImplementation(leer);
    expect((await ladeZauberRegelnGemeinsam(3)).fehler).toBeNull();
  });
});

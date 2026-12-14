// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { _vergissGemeindeZeitzone, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import { BAUSTATUS_ART, bauStatusSchema, type BauStatus } from '@shared/website/bauStatus';
import { gibFrei, nurWebsite } from '@shared/website/freigabe';
import { ENTWUERFE, ONLINE, fakeFreigabeSpeicher } from '@shared/website/freigabe.testutil';
import { seiteSpeichern, websiteAusWerten } from '@shared/website/speicher';
import { WEBSITE_LEITUNG, WEBSITE_REDAKTEUR } from '@shared/website/zugang';
import { baustein, seiteMit } from '@shared/website/website.testdaten';
import type { FreigabeDaten } from './daten';
import { Freigaben } from './Freigaben';

vi.mock('./daten', () => ({
  gebeFrei: vi.fn(),
  gebeAllesFrei: vi.fn(),
  setzeStatus: vi.fn(),
  entferneStatus: vi.fn(),
  entferneSeiteUndOnline: vi.fn(),
  speichereMenue: vi.fn(),
}));
vi.mock('./mailVersand', () => ({
  mailAnLeitung: vi.fn(),
  mailZurueck: vi.fn(),
  mailFreigaben: vi.fn(),
}));

const KAT = { modul: 7, entwuerfe: ENTWUERFE, veroeffentlicht: ONLINE };
const FREIGABE = new Date('2026-12-14T09:50:00Z');
/** „Jetzt“: 14.12.2026, 11:00 Uhr in Berlin – zehn Minuten nach der Freigabe. */
const JETZT = new Date('2026-12-14T10:00:00Z');
const MIN = 60_000;

/** Entwurf und Online-Stand aus echtem Schreiben und Freigeben – die Freigabe trägt die Zeit `FREIGABE` im Kopf. */
async function daten(baustatus?: BauStatus | null): Promise<FreigabeDaten> {
  const s = fakeFreigabeSpeicher();
  const start = {
    ...seiteMit([baustein('text', { id: 't', markdown: 'Hallo' })], {
      id: 's',
      pfad: 's',
      titel: 'Willkommen',
    }),
    startseite: true,
  };
  await seiteSpeichern(s.entwurfsOrt, start, new Date('2026-12-14T08:00:00Z'));
  vi.setSystemTime(FREIGABE);
  await gibFrei(s.freigabeOrt, 'seite', 's');
  vi.setSystemTime(JETZT);
  const entwurf = websiteAusWerten(s.werte[ENTWUERFE]);
  return {
    entwurf,
    online: nurWebsite(entwurf, websiteAusWerten(s.werte[ONLINE])),
    ...(baustatus === undefined ? {} : { baustatus }),
  };
}

const status = (extra: Partial<BauStatus> = {}): BauStatus =>
  bauStatusSchema.parse({
    art: BAUSTATUS_ART,
    fassung: 1,
    zeit: new Date(JETZT.getTime() - 3 * MIN).toISOString(),
    ergebnis: 'hochgeladen',
    onlineSeit: '2026-12-14T09:52:00Z',
    freigabeZeit: FREIGABE.toISOString(),
    ...extra,
  });

async function zeigen(d: FreigabeDaten, zugang = WEBSITE_LEITUNG) {
  render(
    <Freigaben
      kategorien={KAT}
      daten={d}
      zugang={zugang}
      ich={{ person: 1, name: 'Helene Wiebe', fenster: 'f1' }}
      gemeinde="ECG"
      gruppe={344}
      onGeaendert={vi.fn()}
    />,
  );
}
const zeile = () => screen.queryByRole('status');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(JETZT);
  merkeGemeindeZeitzone({ timezone: 'Europe/Berlin' });
});
afterEach(() => {
  vi.useRealTimers();
  _vergissGemeindeZeitzone();
});

describe('Reiter „Freigaben“: die Zeile des Bau-Dienstes (W5-4a)', () => {
  it('„Online seit …“ in der Uhr der Gemeinde, ruhig – auch wenn die Liste leer ist (der Normalfall)', async () => {
    await zeigen(await daten(status()));
    expect(zeile()?.textContent).toBe('Online seit 14.12., 10:52');
    expect(screen.getByText(/Alles ist so online, wie es im Entwurf steht/)).toBeTruthy();
  });

  it('auch Redakteure sehen sie', async () => {
    await zeigen(await daten(status()), WEBSITE_REDAKTEUR);
    expect(zeile()?.textContent).toBe('Online seit 14.12., 10:52');
  });

  it('„Wird gerade online gestellt …“, solange die jüngste Freigabe neuer ist als das, was der Dienst gesehen hat', async () => {
    await zeigen(
      await daten(status({ freigabeZeit: new Date(FREIGABE.getTime() - MIN).toISOString() })),
    );
    expect(zeile()?.textContent).toBe('Wird gerade online gestellt …');
  });

  it('„Online stellen gescheitert: …“ – in der Warnfarbe, nicht als Fehlerkasten', async () => {
    await zeigen(
      await daten(status({ ergebnis: 'abgebrochen', meldung: 'Umschalten fehlgeschlagen.' })),
    );
    expect(zeile()?.textContent).toBe('Online stellen gescheitert: Umschalten fehlgeschlagen.');
    expect(zeile()?.className).toMatch(/bauZeileWarnung/);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('„Der Bau-Dienst hat sich seit … nicht gemeldet“, wenn der Status älter als 24 Stunden ist', async () => {
    await zeigen(
      await daten(status({ zeit: '2026-12-13T08:00:00Z', freigabeZeit: FREIGABE.toISOString() })),
    );
    expect(zeile()?.textContent).toBe('Der Bau-Dienst hat sich seit 13.12., 09:00 nicht gemeldet');
    expect(zeile()?.className).toMatch(/bauZeileWarnung/);
  });

  it('kein Status (null – Lesefehler, kein Recht, Kategorie fehlt) oder gar kein Feld: KEINE Zeile, nichts Rotes', async () => {
    await zeigen(await daten(null));
    expect(zeile()).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ohne das Feld `baustatus` (Aufrufer von vor W5-4a) ebenfalls keine Zeile', async () => {
    await zeigen(await daten());
    expect(zeile()).toBeNull();
  });
});

describe('Reiter „Freigaben“: zweiter Bau-Dienst (W5-4d-1)', () => {
  it('unter der Zeile in Warnfarbe: „Ein zweiter Bau-Dienst (mac) schreibt auf diesen Webspace.“', async () => {
    await zeigen(
      await daten(status({ zweiterSchreiber: { kennung: 'mac', zeit: '2026-12-14T09:55:00Z' } })),
    );
    const zeilen = screen.getAllByRole('status');
    expect(zeilen.map((z) => z.textContent)).toEqual([
      'Online seit 14.12., 10:52',
      'Ein zweiter Bau-Dienst (mac) schreibt auf diesen Webspace.',
    ]);
    expect(zeilen[1].className).toMatch(/bauZeileWarnung/);
  });

  it('nicht bei einem Status älter als 24 Stunden und nicht ohne das Feld', async () => {
    await zeigen(
      await daten(
        status({
          zeit: '2026-12-13T08:00:00Z',
          zweiterSchreiber: { kennung: 'mac', zeit: '2026-12-13T07:55:00Z' },
        }),
      ),
    );
    expect(screen.queryByText(/zweiter Bau-Dienst/)).toBeNull();
  });
});

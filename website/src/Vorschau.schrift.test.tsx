// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { AblageSchrift } from '@shared/website/bilder';
import { baustein, einstellungen, seiteMit } from '@shared/website/website.testdaten';
import { BilderKontext, OHNE_BILDER, type BilderWert } from './bilderKontext';
import type { BilderLage } from './bildablage';
import { Vorschau } from './Vorschau';

/**
 * Die Vorschau holt die Liste der Schriften aus der Bildablage (W4-3b): Sobald eine eigene Schrift gewählt ist, fordert sie die
 * Liste an; die drei Zustände (a) Liste nicht da, (b) Datei nicht in der Liste, (c) Laden scheitert stehen im Hook
 * (`useSchriften.test.tsx`) – hier die Verdrahtung mit dem Anbieter der Bildablage.
 */
const holen = vi.hoisted(() => vi.fn());
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDatei: holen,
}));

afterEach(() => {
  cleanup();
  holen.mockReset();
});

const SEITE = seiteMit([baustein('ueberschrift', { text: 'Willkommen' })], { titel: 'Start' });
const eigene = (datei: string) => ({
  seiten: [],
  menue: null,
  einstellungen: einstellungen({
    schriften: {
      text: { art: 'eigene', name: 'Meine Schrift', datei },
      ueberschrift: { art: 'auswahl', name: 'Inter' },
    },
  }),
});
const schrift = (id: number): AblageSchrift => ({
  dateiId: id,
  name: `s${id}.woff2`,
  groesse: 1,
  erstellt: null,
  adresse: `https://ct.example/?id=${id}`,
});
const wert = (stand: BilderWert['stand'], anfordern = vi.fn()): BilderWert => ({
  ...OHNE_BILDER,
  stand,
  anfordern,
});
const fertig = (
  schriften: AblageSchrift[],
  ablage: BilderLage['ablage'] = ABLAGE,
): BilderWert['stand'] => ({
  art: 'fertig',
  daten: { ablage, bilder: [], schriften },
});
const ABLAGE = { art: 'website-bilder' as const, fassung: 1 as const, kategorie: 951, seite: 's' };
const zeige = (stand: ReturnType<typeof eigene>, w: BilderWert) =>
  render(
    <BilderKontext.Provider value={w}>
      <Vorschau seite={SEITE} stand={stand} gemeinde="ECG" ansicht="computer" />
    </BilderKontext.Provider>,
  );
const srcdoc = () =>
  screen.getByTitle<HTMLIFrameElement>('Vorschau: Start').getAttribute('srcdoc') ?? '';

describe('Vorschau und die Liste der Schriften', () => {
  it('ist eine eigene Schrift gewählt, wird die Liste angefordert – sonst nicht', () => {
    const anfordern = vi.fn();
    zeige(eigene('4001'), wert({ art: 'aus' }, anfordern));
    expect(anfordern).toHaveBeenCalled();
    cleanup();
    const keine = vi.fn();
    zeige({ seiten: [], menue: null, einstellungen: einstellungen() }, wert({ art: 'aus' }, keine));
    expect(keine).not.toHaveBeenCalled();
  });

  it('(a) Liste noch nicht da, Lesefehler, keine Ablage: still die Ersatzschrift, nie „fehlt“', () => {
    for (const stand of [
      { art: 'aus' },
      { art: 'laedt' },
      { art: 'fehler', fehler: { text: 'x' } },
      fertig([], null),
    ] as BilderWert['stand'][]) {
      zeige(eigene('4001'), wert(stand));
      expect(screen.queryByText(/Schrift fehlt/), stand.art).toBeNull();
      expect(srcdoc()).toContain('url("data:,")');
      cleanup();
    }
    expect(holen).not.toHaveBeenCalled();
  });

  it('(b) Liste fertig, Datei nicht darin: „Schrift fehlt“; steht sie darin, lädt sie und der Hinweis ist weg', async () => {
    holen.mockResolvedValue(new Blob([new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1])]));
    const { rerender } = zeige(eigene('4002'), wert(fertig([schrift(1)])));
    expect(
      screen.getByText('Schrift fehlt: Meine Schrift – sie ist nicht mehr in der Ablage.'),
    ).toBeTruthy();
    rerender(
      <BilderKontext.Provider value={wert(fertig([schrift(1), schrift(4002)]))}>
        <Vorschau seite={SEITE} stand={eigene('4002')} gemeinde="ECG" ansicht="computer" />
      </BilderKontext.Provider>,
    );
    expect(screen.queryByText(/Schrift fehlt/)).toBeNull();
    await waitFor(() => expect(srcdoc()).toContain('url("data:font/woff2;base64,'));
    expect(holen).toHaveBeenCalledWith('https://ct.example/?id=4002');
  });
});

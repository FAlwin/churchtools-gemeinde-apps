// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { ANMELDE_ABSTAND_MS, ERNEUERN_MS } from '@shared/ct/ctVerbindung';
import {
  _anmeldeSperreLoesen,
  NEU_LADEN_PRUEFEN_MS,
  neuAnmelden,
  neuLadenAdresse,
  useNeuLaden,
} from './buehnenAnmeldung';

const SCHLUESSEL = 'GEHEIM+schl/uessel';
const antwort = (status: number, daten?: unknown) =>
  new Response(daten === undefined ? null : JSON.stringify({ data: daten }), { status });

beforeEach(() => _anmeldeSperreLoesen());
afterEach(() => vi.unstubAllGlobals());

describe('neuAnmelden', () => {
  it('meldet über whoami mit dem Schlüssel an (kodiert, mit Cookie)', async () => {
    const f = vi.fn(() => Promise.resolve(antwort(200, { id: 42 })));
    vi.stubGlobal('fetch', f);
    expect(await neuAnmelden(SCHLUESSEL, 1)).toBe('ok');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${location.origin}/api/whoami?login_token=${encodeURIComponent(SCHLUESSEL)}`);
    expect(init.credentials).toBe('include');
  });

  it.each([
    [antwort(401), 'abgelehnt'],
    [antwort(403), 'abgelehnt'],
    [antwort(200, { id: -1 }), 'abgelehnt'],
    [antwort(503), 'weg'],
    [antwort(429), 'weg'],
    [antwort(200, 'quatsch'), 'weg'],
  ])('%#: %s → %s', async (r, erwartet) => {
    vi.stubGlobal('fetch', () => Promise.resolve(r));
    expect(await neuAnmelden(SCHLUESSEL, 1)).toBe(erwartet);
  });

  it('Netzfehler → weg', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Load failed')));
    expect(await neuAnmelden(SCHLUESSEL, 1)).toBe('weg');
  });

  it('höchstens einmal je Minute – auch nach einem Fehlschlag', async () => {
    const f = vi.fn(() => Promise.resolve(antwort(503)));
    vi.stubGlobal('fetch', f);
    expect(await neuAnmelden(SCHLUESSEL, 1000)).toBe('weg');
    expect(await neuAnmelden(SCHLUESSEL, 1000 + ANMELDE_ABSTAND_MS - 1)).toBe('warten');
    expect(f).toHaveBeenCalledTimes(1);
    expect(await neuAnmelden(SCHLUESSEL, 1000 + ANMELDE_ABSTAND_MS)).toBe('weg');
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe('neuLadenAdresse', () => {
  it('setzt den Schlüssel wieder vor das #, die Bühnen-Adresse bleibt', () => {
    expect(
      neuLadenAdresse(
        {
          origin: 'https://x.church.tools',
          pathname: '/ccm/dienstplaner/',
          hash: '#/buehne?login_token=a&ansicht=klein',
        },
        'a b',
      ),
    ).toBe(
      'https://x.church.tools/ccm/dienstplaner/?login_token=a%20b#/buehne?login_token=a&ansicht=klein',
    );
  });
});

describe('useNeuLaden', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('lädt kurz vor Ablauf der 24 h neu – nicht früher', () => {
    const laden = vi.fn();
    renderHook(() => useNeuLaden(SCHLUESSEL, laden));
    vi.advanceTimersByTime(ERNEUERN_MS - NEU_LADEN_PRUEFEN_MS);
    expect(laden).not.toHaveBeenCalled();
    vi.advanceTimersByTime(NEU_LADEN_PRUEFEN_MS);
    expect(laden).toHaveBeenCalledWith(
      expect.stringContaining(`?login_token=${encodeURIComponent(SCHLUESSEL)}`),
    );
  });

  it('rechnet mit der Uhr: nach dem Ruhezustand beim Sichtbarwerden sofort', () => {
    const laden = vi.fn();
    renderHook(() => useNeuLaden(SCHLUESSEL, laden));
    // Uhr springt (Timer standen still), dann wird die Seite sichtbar.
    vi.setSystemTime(Date.now() + ERNEUERN_MS);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(laden).toHaveBeenCalledTimes(1);
  });

  it('ohne Schlüssel nie (danach wäre niemand angemeldet)', () => {
    const laden = vi.fn();
    renderHook(() => useNeuLaden(null, laden));
    vi.advanceTimersByTime(2 * ERNEUERN_MS);
    expect(laden).not.toHaveBeenCalled();
  });
});

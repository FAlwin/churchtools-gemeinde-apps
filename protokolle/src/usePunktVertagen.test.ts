// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ToastAktion } from '@ui/fenster/Toast';
import { usePunktVertagen } from './usePunktVertagen';
import type { VertagErgebnis } from './useProtokollVorschlaege';

/** **Rückmeldung beim Vertagen am Punkt** (V1b): Erfolg nur bei Erfolg, Rückgängig mit dem Stand von dann, Doppeltipp. */
const GUT: VertagErgebnis = { ok: true, fehler: null };
const VERTAGT = new Set<string>();

function aufbau(ergebnis: VertagErgebnis = GUT) {
  const showToast = vi.fn<(t: string, a?: ToastAktion) => void>();
  const vertage = vi.fn<(ids: readonly string[]) => Promise<VertagErgebnis>>(() =>
    Promise.resolve(ergebnis),
  );
  const holeZurueck = vi.fn<(id: string) => Promise<VertagErgebnis>>(() =>
    Promise.resolve(ergebnis),
  );
  const h = renderHook((p) => usePunktVertagen(p), {
    initialProps: { moeglich: true, vertagt: VERTAGT, vertage, holeZurueck, showToast },
  });
  const tun = (art: 'vertagen' | 'zurueck') =>
    act(async () => {
      h.result.current.tun!(art, 'p1', 'Bau');
      await Promise.resolve();
    });
  return { h, showToast, vertage, holeZurueck, tun };
}

describe('usePunktVertagen', () => {
  it('Erfolg wird gemeldet – mit Rückgängig, das die Funktionen von JETZT nimmt', async () => {
    const t = aufbau();
    await t.tun('vertagen');
    expect(t.vertage).toHaveBeenCalledWith(['p1']);
    expect(t.showToast).toHaveBeenCalledTimes(1);
    const [text, aktion] = t.showToast.mock.calls[0];
    expect(text).toBe('„Bau“ wird bei den nächsten Sitzungen angeboten.');
    expect(aktion!.label).toBe('Rückgängig');
    // Nach dem Vertagen zeichnet React neu; erst die neue Funktion kennt den Vorschlag.
    const spaeter = vi.fn(() => Promise.resolve(GUT));
    t.h.rerender({
      moeglich: true,
      vertagt: VERTAGT,
      vertage: t.vertage,
      holeZurueck: spaeter,
      showToast: t.showToast,
    });
    await act(async () => {
      aktion!.onClick();
      await Promise.resolve();
    });
    expect(spaeter).toHaveBeenCalledWith('p1');
    expect(t.holeZurueck).not.toHaveBeenCalled();
    expect(t.showToast).toHaveBeenLastCalledWith('„Bau“ wird doch heute besprochen.', undefined);
  });

  it('Fehler: der Text des Fehlers, keine Erfolgsmeldung – und „Erneut versuchen“', async () => {
    const t = aufbau({ ok: false, fehler: 'ChurchTools antwortet gerade nicht.' });
    await t.tun('vertagen');
    expect(t.showToast).toHaveBeenCalledTimes(1);
    const [text, aktion] = t.showToast.mock.calls[0];
    expect(text).toBe('ChurchTools antwortet gerade nicht.');
    expect(aktion!.label).toBe('Erneut versuchen');
  });

  it('nichts geschrieben ist kein Erfolg', async () => {
    const t = aufbau({ ok: false, fehler: null });
    await t.tun('zurueck');
    expect(t.showToast.mock.calls.map((c) => c[0])).toEqual([
      'Der Punkt hat sich gerade geändert – bitte noch einmal versuchen.',
    ]);
  });

  it('läuft schon etwas, ist ein zweiter Tipp wirkungslos – danach geht es wieder', async () => {
    const t = aufbau();
    let fertig: (r: VertagErgebnis) => void = () => {};
    t.vertage.mockImplementationOnce(() => new Promise((ok) => (fertig = ok)));
    await t.tun('vertagen');
    await t.tun('vertagen');
    await t.tun('zurueck');
    expect(t.vertage).toHaveBeenCalledTimes(1);
    expect(t.holeZurueck).not.toHaveBeenCalled();
    await act(async () => {
      fertig(GUT);
      await Promise.resolve();
    });
    await t.tun('zurueck');
    expect(t.holeZurueck).toHaveBeenCalledTimes(1);
  });

  it('ohne „Mitarbeit“ gibt es nichts zu tun', () => {
    const t = aufbau();
    t.h.rerender({
      moeglich: false,
      vertagt: VERTAGT,
      vertage: t.vertage,
      holeZurueck: t.holeZurueck,
      showToast: t.showToast,
    });
    expect(t.h.result.current.tun).toBeNull();
  });
});

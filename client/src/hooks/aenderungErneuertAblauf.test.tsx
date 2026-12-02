// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LiedZugriffKontext } from '@ui/lied/liedZugriff';
import {
  useArrangementAendern,
  useArrangementLoeschen,
  useArrangementStandard,
} from './useServices';
import { useNotenblatt } from '@ui/lied/useNotenblatt';
import { musikLiedZugriff } from './musikLiedZugriff';
import { schluessel } from './abfrageSchluessel';
import * as api from '../services/churchtoolsApi';

/**
 * **Eine neue Tonart steht sofort im offenen Ablauf** (#1231, Alwin 02.12.2026: „Standardtonart ändern wirkt erst nach
 * Minuten“). Das Liedblatt aus einem Ablauf liest Tonart und Text aus der Ablauf-Abfrage (`agenda`), nicht aus dem
 * Liedblatt des Liedes. Geprüft gegen die ECHTEN Erzeuger – die Hooks, die das Stammdaten-Fenster und der Editor
 * benutzen, mit dem echten Liedzugriff der Musik-App; nur die Netzaufrufe sind Attrappen.
 *
 * Gegenprobe (02.12.2026): `agendaAlle` in `musikLiedZugriff.nachAenderung` wieder nur für `'lied'` → alle vier Tests rot.
 */
afterEach(cleanup);

function aufbau() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // Ein geladener Ablauf mit dem Lied darin – wie im offenen Liedblatt.
  qc.setQueryData(schluessel.agenda(500), [{ id: 1, song: { id: 7, targetKey: 'D' } }]);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <LiedZugriffKontext.Provider value={musikLiedZugriff}>{children}</LiedZugriffKontext.Provider>
    </QueryClientProvider>
  );
  const ablaufVeraltet = () => qc.getQueryState(schluessel.agenda(500))?.isInvalidated;
  return { wrapper, ablaufVeraltet };
}

describe('Änderungen am Lied erneuern den offenen Ablauf (#1231)', () => {
  it('Tonart des Arrangements ändern → der Ablauf gilt sofort als veraltet', async () => {
    // Der Liedzugriff hält `api.aendereArrangement` als Wert – deshalb wird am Zugriff selbst abgefangen.
    vi.spyOn(musikLiedZugriff, 'arrangementAendern').mockResolvedValue(
      {} as Awaited<ReturnType<typeof api.aendereArrangement>>,
    );
    const { wrapper, ablaufVeraltet } = aufbau();
    const { result } = renderHook(() => useArrangementAendern(7), { wrapper });
    expect(ablaufVeraltet()).toBe(false);

    await act(() => result.current.mutateAsync({ arrangementId: 70, auftrag: { key: 'E' } }));

    expect(ablaufVeraltet()).toBe(true);
  });

  it('Standard-Arrangement wechseln → ebenso', async () => {
    vi.spyOn(api, 'arrangementZumStandard').mockResolvedValue([]);
    const { wrapper, ablaufVeraltet } = aufbau();
    const { result } = renderHook(() => useArrangementStandard(7), { wrapper });

    await act(() => result.current.mutateAsync(71));

    expect(ablaufVeraltet()).toBe(true);
  });

  // Vorher stand das Erneuern hier eigens im Hook; seit #1231 kommt es aus `nachAenderung` – derselbe Weg wie oben.
  it('Arrangement löschen → ebenso (es kann im Ablauf gestanden haben)', async () => {
    vi.spyOn(api, 'loescheArrangement').mockResolvedValue({ name: 'Akustik' });
    const { wrapper, ablaufVeraltet } = aufbau();
    const { result } = renderHook(() => useArrangementLoeschen(7), { wrapper });

    await act(() => result.current.mutateAsync(71));

    expect(ablaufVeraltet()).toBe(true);
  });

  it('Notenblatt speichern (Stammdaten-Fenster, Lied-Menü) → ebenso', async () => {
    vi.spyOn(api, 'speichereNotenblatt').mockResolvedValue([]);
    const { wrapper, ablaufVeraltet } = aufbau();
    const { result } = renderHook(() => useNotenblatt({ songId: 7, arrangementId: 70 }), {
      wrapper,
    });

    await act(async () => {
      expect(await result.current.speichern('{title: Treu}')).toBe(true);
    });

    expect(ablaufVeraltet()).toBe(true);
  });
});

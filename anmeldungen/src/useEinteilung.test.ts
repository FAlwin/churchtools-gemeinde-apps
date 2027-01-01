// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { binden, zuordnen } from '@shared/anmeldung/einteilungSicht';
import { offene } from '@shared/anmeldung/einteilung';
import { KAT, VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';
import { NEU_LESEN_ABSTAND_MS, useEinteilung } from './useEinteilung';

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

const FELD = 50;
const SCHLUESSEL = `anmeldungen:einteilung:1:${VERANSTALTUNG}:${FELD}`;
let n: ReturnType<typeof nachbau>;

beforeEach(() => {
  sessionStorage.clear();
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  n.ct.feld(FELD, 'Gruppe', 'select', ['Rot', 'Blau', 'Grün']);
  n.ct.mitglieder = [1, 2, 3].map((id) => mitglied(id, {}, { vor: `V${id}` }));
});
afterEach(() => vi.useRealTimers());

async function start(o: { ruht?: boolean; onGespeichert?: () => void } = {}) {
  const h = renderHook(() =>
    useEinteilung(VERANSTALTUNG, FELD, { ruht: o.ruht ?? false, onGespeichert: o.onGespeichert }),
  );
  await waitFor(() => expect(h.result.current.zustand.art).toBe('fertig'));
  return h;
}
type H = Awaited<ReturnType<typeof start>>['result'];
function fertig(r: H) {
  const z = r.current.zustand;
  if (z.art !== 'fertig') throw new Error(z.art);
  return z;
}
const einteilen = (r: H, ids: number[], gruppe: number) =>
  act(() => {
    const s = fertig(r).arbeit.jetzt;
    r.current.aendern(zuordnen(s, ids, s.gruppen[gruppe].key));
  });
const sichtbar = () =>
  act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });

describe('useEinteilung', () => {
  it('merkt Offenes im Tab und legt es nach dem Neuladen wieder auf', async () => {
    const a = await start();
    einteilen(a.result, [1], 0);
    expect(sessionStorage.getItem(SCHLUESSEL)).toContain('"1":"800"');
    a.unmount();
    const b = await start();
    expect(offene(fertig(b.result).arbeit).personen).toEqual([1]);
    act(() => b.result.current.rueckgaengig());
    expect(sessionStorage.getItem(SCHLUESSEL)).toBeNull();
  });

  it('speichert, räumt den Merker weg und meldet es', async () => {
    const onGespeichert = vi.fn();
    const { result } = await start({ onGespeichert });
    einteilen(result, [1, 2], 1);
    let alles = false;
    await act(async () => {
      alles = await result.current.speichern();
    });
    expect(alles).toBe(true);
    expect(n.ct.value(1, FELD)).toBe('801');
    expect(n.ct.value(2, FELD)).toBe('801');
    expect(offene(fertig(result).arbeit).anzahl).toBe(0);
    expect(result.current.ergebnis).toMatchObject({ alles: true, gespeichert: 2 });
    expect(sessionStorage.getItem(SCHLUESSEL)).toBeNull();
    expect(onGespeichert).toHaveBeenCalledTimes(1);
  });

  it('ein Fehler lässt Offenes stehen', async () => {
    const { result } = await start();
    einteilen(result, [1], 0);
    n.ct.vor = (a) => {
      if (a.startsWith('PATCH /groups/165/members/')) throw new ApiError(403, 'Kein Recht.');
    };
    let alles = true;
    await act(async () => {
      alles = await result.current.speichern();
    });
    expect(alles).toBe(false);
    expect(offene(fertig(result).arbeit).personen).toEqual([1]);
    expect(sessionStorage.getItem(SCHLUESSEL)).not.toBeNull();
    expect(result.current.ergebnis?.fehler).toBeTruthy();
  });

  it('nennt beim Namen, wer nicht mehr dabei ist', async () => {
    const { result } = await start();
    einteilen(result, [1], 0);
    n.ct.mitglieder = n.ct.mitglieder.slice(1);
    await act(async () => {
      await result.current.speichern();
    });
    expect(result.current.ergebnis?.weg).toEqual(['V1 N1']);
  });

  it('Zusammenstoß: „Meine“ wird gleich gespeichert', async () => {
    const { result } = await start();
    einteilen(result, [1], 0);
    n.ct.mitglieder[0].fields = [{ id: FELD, value: '802' }];
    let alles = true;
    await act(async () => {
      alles = await result.current.speichern();
    });
    expect(alles).toBe(false);
    expect(result.current.ergebnis?.stoesse).toMatchObject([{ personId: 1, ihre: '802' }]);
    expect(n.ct.value(1, FELD)).toBe('802');
    await act(async () => {
      alles = await result.current.entscheiden({ personen: new Set([1]), bloecke: new Set() });
    });
    expect(alles).toBe(true);
    expect(n.ct.value(1, FELD)).toBe('800');
  });

  it('Zusammenstoß: „So lassen“ schreibt nichts', async () => {
    const { result } = await start();
    einteilen(result, [1], 0);
    n.ct.mitglieder[0].fields = [{ id: FELD, value: '802' }];
    await act(async () => {
      await result.current.speichern();
    });
    await act(async () => {
      await result.current.entscheiden({ personen: new Set(), bloecke: new Set() });
    });
    expect(n.ct.value(1, FELD)).toBe('802');
    expect(result.current.ergebnis).toMatchObject({ stoesse: [], alles: true });
    expect(offene(fertig(result).arbeit).anzahl).toBe(0);
  });

  it('zurück zum Tab: neu lesen, höchstens alle 10 Sekunden, Offenes bleibt; ein Fehler ändert nichts', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { result } = await start();
    einteilen(result, [1], 0);
    n.ct.mitglieder.push(mitglied(4));
    await sichtbar();
    expect(fertig(result).daten.personen).toHaveLength(3);
    vi.setSystemTime(Date.now() + NEU_LESEN_ABSTAND_MS);
    await sichtbar();
    await waitFor(() => expect(fertig(result).daten.personen).toHaveLength(4));
    expect(offene(fertig(result).arbeit).personen).toEqual([1]);
    n.ct.vor = () => {
      throw new ApiError(503, 'weg');
    };
    vi.setSystemTime(Date.now() + NEU_LESEN_ABSTAND_MS);
    await sichtbar();
    expect(fertig(result).daten.personen).toHaveLength(4);
    expect(offene(fertig(result).arbeit).personen).toEqual([1]);
  });

  it('bei offenem Fenster wird nicht neu gelesen', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    await start({ ruht: true });
    const gelesen = vi.mocked(V.ctAlleSeiten).mock.calls.length;
    vi.setSystemTime(Date.now() + NEU_LESEN_ABSTAND_MS);
    await sichtbar();
    expect(vi.mocked(V.ctAlleSeiten).mock.calls.length).toBe(gelesen);
  });

  it('eine Antwort, die nach Beginn des Speicherns ankommt, wird verworfen', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { result } = await start();
    einteilen(result, [1], 0);
    let ankommen!: (x: never[]) => void;
    vi.mocked(V.ctAlleSeiten).mockImplementationOnce(
      () => new Promise<never[]>((r) => (ankommen = r)),
    );
    vi.setSystemTime(Date.now() + NEU_LESEN_ABSTAND_MS);
    await sichtbar();
    // Das Schreiben hängt, damit die alte Antwort mitten ins Speichern fällt.
    let weiter!: () => void;
    const echt = vi.mocked(V.ctAnfrage).getMockImplementation()!;
    vi.mocked(V.ctAnfrage).mockImplementation(async (...args) => {
      await new Promise<void>((r) => (weiter = r));
      return echt(...args);
    });
    let speichern!: Promise<boolean>;
    act(() => {
      speichern = result.current.speichern();
    });
    await waitFor(() => expect(weiter).toBeDefined());
    await act(async () => {
      ankommen([]);
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(fertig(result).daten.personen).toHaveLength(3);
    await act(async () => {
      weiter();
      await speichern;
    });
    expect(n.ct.value(1, FELD)).toBe('800');
  });

  it('Laden schlägt fehl: Meldung und „noch einmal“', async () => {
    n.ct.vor = () => {
      throw new ApiError(503, 'weg');
    };
    const h = renderHook(() => useEinteilung(VERANSTALTUNG, FELD, { ruht: false }));
    await waitFor(() => expect(h.result.current.zustand.art).toBe('fehler'));
    n.ct.vor = null;
    act(() => h.result.current.nochmal());
    await waitFor(() => expect(h.result.current.zustand.art).toBe('fertig'));
  });

  describe('Blöcke, die jemand anderes anders zusammengelegt hat', () => {
    async function stoss() {
      n.ct.werte = [
        {
          id: 500,
          dataCategoryId: KAT,
          value: JSON.stringify({
            art: `anmeldungen-einteilung-${VERANSTALTUNG}`,
            fassung: 1,
            version: 1,
            zeit: 'x',
            von: { personId: 9, name: '' },
            inhalt: { einteilungen: [{ feld: FELD, gruppen: {}, zusammen: [] }] },
          }),
        },
      ];
      const h = await start();
      act(() => h.result.current.aendern(binden(fertig(h.result).arbeit.jetzt, [1, 2])));
      const w = JSON.parse(n.ct.werte[0].value) as {
        inhalt: { einteilungen: { zusammen: number[][] }[] };
      };
      w.inhalt.einteilungen[0].zusammen = [[1, 3]];
      n.ct.werte[0].value = JSON.stringify(w);
      let alles = true;
      await act(async () => {
        alles = await h.result.current.speichern();
      });
      return { ...h, alles };
    }
    const gespeichert = () => (n.ct.wert()[0] as unknown as { zusammen: number[][] }).zusammen;

    it('nichts wird überschrieben, der Zusammenstoß steht da', async () => {
      const { result, alles } = await stoss();
      expect(alles).toBe(false);
      expect(result.current.ergebnis!.blockStoesse).toHaveLength(1);
      expect(gespeichert()).toEqual([[1, 3]]);
    });

    it('solange gefragt wird, wird nicht neu gelesen', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      await stoss();
      const gelesen = vi.mocked(V.ctAlleSeiten).mock.calls.length;
      vi.setSystemTime(Date.now() + NEU_LESEN_ABSTAND_MS);
      await sichtbar();
      expect(vi.mocked(V.ctAlleSeiten).mock.calls.length).toBe(gelesen);
    });

    it('„Meine“ setzt sich durch', async () => {
      const { result } = await stoss();
      await act(async () => {
        await result.current.entscheiden({ personen: new Set(), bloecke: new Set([0]) });
      });
      expect(gespeichert()).toContainEqual([1, 2]);
    });

    it('„So lassen“ lässt den fremden Stand', async () => {
      const { result } = await stoss();
      await act(async () => {
        await result.current.entscheiden({ personen: new Set(), bloecke: new Set() });
      });
      expect(gespeichert()).toEqual([[1, 3]]);
      expect(fertig(result).arbeit.jetzt.zusammen).toEqual([[1, 3]]);
    });
  });
});

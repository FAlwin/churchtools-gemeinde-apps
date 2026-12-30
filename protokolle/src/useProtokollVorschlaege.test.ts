// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { Block } from '@shared/protokolle/dokument';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import type { ProtokollKopf } from '@shared/protokolle/speicher';
import { punktVertagen } from '@shared/protokolle/vertagen';
import type { Vorschlag } from '@shared/protokolle/vorschlaege';
import type { EditorGriff } from './DokumentEditor';
import * as S from './schreiben';
import type { Lage, SchreibSteuerung } from './schreibSteuerung';
import { useProtokollVorschlaege } from './useProtokollVorschlaege';

/** Vertagte Punkte beim Schreiben (V1a) – Lesen und Schreiben sind Attrappen, Editor und Steuerung nachgestellt. */
const VS = vi.hoisted(() => ({ stand: new Map<string, unknown>() }));
vi.mock('./vorschlaegeSchreiben', () => {
  const schreibe = (id: string, f: (v: unknown) => unknown) => {
    const neu = f(VS.stand.get(id));
    VS.stand.set(id, neu);
    return Promise.resolve(neu);
  };
  return {
    vorschlagSchreiben: vi.fn((_o: unknown, id: string, f: (v: unknown) => unknown) =>
      schreibe(id, f),
    ),
    vertagtSchreiben: vi.fn((_o: unknown, id: string, f: (v: unknown) => unknown) =>
      schreibe(id, f),
    ),
  };
});
vi.mock('./schreiben', () => ({ protokollLesen: vi.fn() }));
const lesen = vi.mocked(S.protokollLesen);

const AM = '2027-02-02T20:00:00Z';
const t = (text: string) => [{ type: 'text', text, styles: {} }];
const ALT: Block[] = [
  { id: 'p1', type: 'heading', props: { level: 1 }, content: t('Bau'), children: [] },
  { id: 'n', type: 'paragraph', content: t('Angebot fehlt'), children: [] },
  { id: 'p2', type: 'heading', props: { level: 1 }, content: t('Technik'), children: [] },
];
const KOPF = { sitzung: 'alt' } as unknown as ProtokollKopf;
const vertagt = (punkt: string, titel: string, sitzung = 'alt') =>
  punktVertagen(undefined, {
    gruppe: 1,
    sitzung,
    beginn: '2027-02-02T18:00:00Z',
    punkt,
    titel,
    vorschlaege: [],
    ich: { person: 1, name: 'A' },
    am: AM,
  });
const angenommen = (v: Vorschlag): Vorschlag => ({
  ...v,
  stand: 'angenommen',
  ziel: {
    art: 'sitzung',
    beginn: '2027-03-02T18:00:00Z',
    termin: null,
    treffen: null,
    sitzung: 's2',
  },
});
const SITZ = {
  schluessel: 'p:s2',
  titel: 'x',
  beginn: '2027-03-02T18:00:00Z',
  termin: null,
  treffen: null,
  anfragen: [],
  kopf: { sitzung: 's2' },
} as unknown as Sitzung;

let dokument: Block[] = [];
let offen = false;
const zustand = { lage: 'schreibe' as Lage };
const gespeichert = vi.fn();
const editor = {
  current: {
    dokument: () => dokument,
    einfuegen: (bloecke: Block[]) => {
      dokument = [...dokument, ...bloecke];
    },
  } as unknown as EditorGriff,
};
const steuerung = {
  current: {
    zustand,
    geaendert: () => {
      offen = true;
    },
    jetzt: () => {
      if (offen) gespeichert(dokument.map((b) => b.id));
      offen = false;
      return Promise.resolve(true);
    },
  } as unknown as SchreibSteuerung,
};

const hook = (teil: { direkt?: boolean } = {}) => {
  const q = {
    bereit: false,
    lage: undefined,
    sitzung: SITZ,
    kommend: [SITZ],
    direkt: false,
    mOrt: { modul: 24, kategorie: 65 },
    modul: 24,
    kategorie: 62,
    gruppe: 1,
    protokoll: 's2',
    ichV: { person: 1, name: 'A' },
    editor,
    steuerung,
    ...teil,
  };
  return renderHook(() => useProtokollVorschlaege(q));
};
const ids = () => dokument.map((b) => b.id);
const stand = (v: Vorschlag) => (VS.stand.get(v.id) as Vorschlag).stand;
const ablegen = (...v: Vorschlag[]) => v.forEach((x) => VS.stand.set(x.id, x));

beforeEach(() => {
  dokument = [];
  offen = false;
  zustand.lage = 'schreibe';
  VS.stand.clear();
  vi.clearAllMocks();
  lesen.mockResolvedValue({ kopf: KOPF, dokument: ALT });
});
afterEach(cleanup);

describe('Vertagte Punkte übernehmen', () => {
  it('kommt mit den Notizen ins Protokoll, jede Quelle wird nur einmal gelesen', async () => {
    const v = [angenommen(vertagt('p1', 'Bau')), angenommen(vertagt('p2', 'Technik'))];
    ablegen(...v);
    const h = hook();
    await act(() => h.result.current.insProtokoll(v));
    expect(lesen).toHaveBeenCalledTimes(1);
    expect(lesen).toHaveBeenCalledWith({ modul: 24, kategorie: 62, sitzung: 'alt' });
    expect(ids()).toContain(`vorschlag-${v[0].id}-notiz-1`);
    expect(ids()).toContain(`vorschlag-${v[1].id}`);
    expect(gespeichert).toHaveBeenCalledTimes(1);
    expect(v.map(stand)).toEqual(['imProtokoll', 'imProtokoll']);
  });

  it('Quelle gelöscht oder Punkt weg: nur der Titel, mit Hinweis', async () => {
    const v = [angenommen(vertagt('p1', 'Bau', 'weg')), angenommen(vertagt('fort', 'Fort'))];
    ablegen(...v);
    lesen.mockImplementation((o) =>
      Promise.resolve(
        o.sitzung === 'weg' ? { kopf: null, dokument: null } : { kopf: KOPF, dokument: ALT },
      ),
    );
    const h = hook();
    await act(() => h.result.current.insProtokoll(v));
    expect(ids().filter((i) => i.includes('-notiz-'))).toEqual([]);
    expect(ids()).toContain(`vorschlag-${v[1].id}-text`);
    expect(h.result.current.vorschlagHinweis).toBe(
      'Die Notizen zu „Bau“, „Fort“ gibt es nicht mehr.',
    );
    expect(v.map(stand)).toEqual(['imProtokoll', 'imProtokoll']);
  });

  it.each([
    ['Lesefehler', () => Promise.reject(new Error('Netz weg'))],
    ['unvollständig', () => Promise.resolve({ kopf: KOPF, dokument: null })],
  ])('%s: nichts einfügen, nicht vermerken – die übrigen laufen durch', async (_n, antwort) => {
    const kaputt = angenommen(vertagt('p1', 'Bau', 'kaputt'));
    const gut = angenommen(vertagt('p2', 'Technik'));
    ablegen(kaputt, gut);
    lesen.mockImplementation((o) =>
      o.sitzung === 'kaputt' ? antwort() : Promise.resolve({ kopf: KOPF, dokument: ALT }),
    );
    const h = hook();
    await act(() => h.result.current.insProtokoll([kaputt, gut]));
    expect(ids()).not.toContain(`vorschlag-${kaputt.id}`);
    expect(ids()).toContain(`vorschlag-${gut.id}`);
    expect([stand(kaputt), stand(gut)]).toEqual(['angenommen', 'imProtokoll']);
    expect(h.result.current.vorschlagFehler).toContain('„Bau“');
    expect(h.result.current.vorschlagFehler).toContain('Beim nächsten Öffnen');
  });

  it('ein offener, von Hand übernommener kommt nicht von selbst wieder – das sagt die Meldung', async () => {
    const offener = vertagt('p1', 'Bau');
    ablegen(offener);
    lesen.mockRejectedValue(new Error('Netz weg'));
    const h = hook();
    await act(() => h.result.current.insProtokoll([offener]));
    expect(h.result.current.vorschlagFehler).toContain('Bitte gleich noch einmal übernehmen.');
    expect(stand(offener)).toBe('offen');
  });

  it('verliert das Fenster beim Lesen die Sperre, wird nichts eingefügt', async () => {
    const v = angenommen(vertagt('p1', 'Bau'));
    ablegen(v);
    lesen.mockImplementation(() => {
      zustand.lage = 'gesperrt';
      return Promise.resolve({ kopf: KOPF, dokument: ALT });
    });
    const h = hook();
    await act(() => h.result.current.insProtokoll([v]));
    expect(dokument).toEqual([]);
    expect(stand(v)).toBe('angenommen');
  });

  it('zwei gleichzeitige Aufrufe fügen nichts doppelt ein', async () => {
    const v = angenommen(vertagt('p1', 'Bau'));
    ablegen(v);
    const h = hook();
    await act(() =>
      Promise.all([h.result.current.insProtokoll([v]), h.result.current.insProtokoll([v])]),
    );
    expect(ids().filter((i) => i === `vorschlag-${v.id}`)).toHaveLength(1);
  });
});

describe('Ein vertagter Punkt, den mehrere Sitzungen anbieten', () => {
  it('wird erst beansprucht, dann eingefügt – und trägt den Titel der alten Sitzung', async () => {
    const v = vertagt('p1', 'Bau');
    ablegen(v);
    const h = hook();
    await act(() => h.result.current.insProtokoll([v]));
    const neu = VS.stand.get(v.id) as Vorschlag;
    expect(neu).toMatchObject({ stand: 'imProtokoll', sitzung: 's2', ziel: { sitzung: 's2' } });
    expect(neu.verlauf.map((e) => e.art)).toEqual(['vertagt', 'angenommen', 'imProtokoll']);
  });

  it('inzwischen in einem anderen Protokoll: nichts eingefügt, Meldung – der Rest kommt trotzdem', async () => {
    const weg = vertagt('p1', 'Bau');
    const frei = vertagt('p2', 'Technik');
    // Die Liste hier sagt noch „offen“; im Speicher hat ihn die andere Sitzung schon.
    ablegen({ ...weg, stand: 'imProtokoll', sitzung: 's9' }, frei);
    const h = hook();
    await act(() =>
      h.result.current.insProtokoll([weg, frei]).then(
        () => {},
        () => {},
      ),
    );
    expect(ids()).not.toContain(`vorschlag-${weg.id}`);
    expect(ids()).toContain(`vorschlag-${frei.id}`);
    expect(stand(frei)).toBe('imProtokoll');
    expect((VS.stand.get(weg.id) as Vorschlag).sitzung).toBe('s9');
    await expect(h.result.current.insProtokoll([weg])).rejects.toThrow(
      '„Bau“ ist inzwischen schon vergeben.',
    );
  });

  it('„Direkt eintragen“: ungelesene Notizen versprechen keinen zweiten Versuch von selbst', async () => {
    const v = vertagt('p1', 'Bau');
    ablegen(v);
    lesen.mockRejectedValue(new Error('Netz weg'));
    const h = hook({ direkt: true });
    await act(() => h.result.current.insProtokoll([v]));
    expect(h.result.current.vorschlagFehler).toContain('Bitte gleich noch einmal übernehmen.');
  });

  it('„Direkt eintragen“: im Kasten nur die vertagten, und nichts kommt von selbst', () => {
    const v = vertagt('p1', 'Bau');
    const h = hook({ direkt: true });
    act(() => h.result.current.vorschlaegeGelesen([v]));
    expect(h.result.current.offeneVorschlaege).toEqual([v]);
    expect(dokument).toEqual([]);
  });

  // In der Karte übernommen, als es zur Sitzung noch kein Protokoll gab (`ziel.sitzung` leer) – oder das Protokoll, für das
  // übernommen wurde, gibt es nicht mehr: Beides ist kein Konflikt, niemand sonst hat den Punkt.
  it.each([null, 's-weg'])(
    'schon übernommen, Protokoll im Ziel „%s“: kommt beim Öffnen hinein',
    async (alt) => {
      const v = angenommen(vertagt('p1', 'Bau'));
      const uebernommen = { ...v, ziel: { ...v.ziel, sitzung: alt } } as Vorschlag;
      ablegen(uebernommen);
      const h = hook();
      await act(() => h.result.current.insProtokoll([uebernommen]));
      expect(ids()).toContain(`vorschlag-${v.id}`);
      expect(VS.stand.get(v.id)).toMatchObject({ stand: 'imProtokoll', sitzung: 's2' });
    },
  );

  it('vertagen merkt sich den Titel der Sitzung', async () => {
    dokument = ALT;
    const h = hook();
    await act(() => h.result.current.vertage(['p1']));
    expect(h.result.current.vertagt.get('p1')!.vertagt!.titel).toBe('x');
  });
});

describe('vertage und holeZurueck', () => {
  it('legt an (nach dem Speichern), zählt in `vertagt` mit und holt zurück – ohne Offenes entsteht nichts', async () => {
    dokument = ALT;
    const h = hook();
    const ok = { ok: true, fehler: null };
    expect(await act(() => h.result.current.vertage(['p1', 'n']))).toEqual(ok);
    const v = h.result.current.vertagt.get('p1')!;
    expect(v).toMatchObject({ stand: 'offen', titel: 'Bau', vertagt: { sitzung: 's2', mal: 1 } });
    expect([...h.result.current.vertagt.keys()]).toEqual(['p1']);
    expect(await act(() => h.result.current.holeZurueck('p1'))).toEqual(ok);
    await waitFor(() => expect(h.result.current.vertagt.size).toBe(0));
    expect(stand(v)).toBe('zurueckgezogen');
    expect(gespeichert).not.toHaveBeenCalled();
  });

  it('lässt sich nicht speichern, wird nichts vertagt und gemeldet', async () => {
    dokument = ALT;
    const h = hook();
    const echt = steuerung.current.jetzt;
    steuerung.current.jetzt = () => Promise.resolve(false);
    const r = await act(() => h.result.current.vertage(['p1']));
    steuerung.current.jetzt = echt;
    expect(r.ok).toBe(false);
    expect(r.fehler).toContain('noch nicht gespeichert');
    expect(VS.stand.size).toBe(0);
    expect(h.result.current.vorschlagFehler).toContain('noch nicht gespeichert');
  });

  it('gibt es nichts zu schreiben (kein Punkt, nicht vertagt), ist das kein Erfolg', async () => {
    dokument = ALT;
    const h = hook();
    const nichts = { ok: false, fehler: null };
    expect(await act(() => h.result.current.vertage(['n']))).toEqual(nichts);
    expect(await act(() => h.result.current.holeZurueck('p1'))).toEqual(nichts);
  });
});

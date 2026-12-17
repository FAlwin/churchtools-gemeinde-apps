// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { Plan } from '@shared/dienstplan/plan';
import { zielBlock } from '@shared/dienstplan/zauberRegeln';
import { daten, entwurf } from './entwurfAnschluss.testutil';
import { useZielLage } from './useZielLage';
import { nurFolge, OHNE_REGEL, planVon, regelLader, regelStand, termin } from './zielLage.testutil';

/**
 * **„Nicht zu oft hintereinander“ im Hook (Z1-2):** Quartale über denselben Zwischenspeicher wie das Ziel, nie doppelt,
 * nachladen je Richtung, „Nochmal“, ein neuer Plan, und beide Regeln unabhängig voneinander.
 */
const Q4 = '2026-10-01'; // Okt–Dez 2026
const Q3 = '2026-07-01';
const Q1 = '2027-01-01';
const TAG = '2026-11-08';

/** Ein Quartal als Block-Plan: je Tag die Plätze im Dienst Ton (Gruppe 3) – `null` = freier Platz. Termin-ID = Tag als Zahl. */
const quartal = (...tage: [string, (number | null)[]][]): Plan =>
  planVon(
    tage.map(([tag, ps]) =>
      termin(
        Number(tag.replaceAll('-', '')),
        tag,
        ps.map((p): [number | null, string | null] => (p === null ? [null, null] : [p, `P${p}`])),
      ),
    ),
  );

const PLAENE: Record<string, Plan> = {
  // Anna (5) viermal hintereinander (18.10. bis 15.11. ohne Lücke), davor am 04.10. Ben – das unterbricht.
  [Q4]: quartal(
    ['2026-10-04', [8, null]],
    ['2026-10-18', [5, null]],
    ['2026-11-01', [5, null]],
    ['2026-11-08', [5, null]],
    ['2026-11-15', [8, null]],
  ),
  [Q3]: quartal(['2026-08-30', [5]], ['2026-09-13', [5]]),
  [Q1]: quartal(['2027-01-10', [5]], ['2027-01-17', [5]]),
};

const SICHTBAR = planVon([termin(20, '2026-11-08', [[5, 'Anna Test']])]);

function hook(
  o: {
    regeln?: ReturnType<typeof regelLader>;
    zeitraum?: (von: string, bis: string) => Promise<{ plan: Plan }>;
  } = {},
) {
  const zeitraum =
    o.zeitraum ??
    vi.fn((von: string) => {
      const p = PLAENE[von];
      return p ? Promise.resolve({ plan: p }) : Promise.reject(new Error('unbekannt'));
    });
  const regeln = o.regeln ?? regelLader({ 3: nurFolge({ max: 2 }) });
  const r = renderHook(
    (p: { plan: Plan | null; daten: ReturnType<typeof daten> | null }) =>
      useZielLage({
        plan: p.plan,
        daten: p.daten,
        heute: '2026-10-01',
        ladeZeitraum: zeitraum,
        ladeRegeln: regeln,
      }),
    {
      initialProps: {
        plan: SICHTBAR,
        daten: null as ReturnType<typeof daten> | null,
      },
    },
  );
  return { ...r, zeitraum: vi.mocked(zeitraum), regeln };
}
const geladen = (h: ReturnType<typeof hook>) => h.zeitraum.mock.calls.map((c) => c[0]).sort();

describe('useZielLage – Nicht zu oft hintereinander (Z1-2)', () => {
  it('lädt das Quartal des Tages, dann je Richtung weiter, bis genug Diensttage bekannt sind – jedes Quartal einmal', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], [TAG]));
    // Davor genügen die zwei Diensttage im eigenen Quartal; danach steht nur der 15.11. dort – das Januar-Quartal reicht (2).
    expect(geladen(h)).toEqual([Q4, Q1].sort());
    await act(() => h.result.current.bereit([3], [TAG, '2026-11-15']));
    expect(h.zeitraum).toHaveBeenCalledTimes(2);
    expect(h.result.current.folgeStand(3, TAG)).toEqual({ vollstaendig: true, lage: 'da' });
  });

  it('zwei Tage im selben Quartal zugleich gefragt: auch die Nachbarn des ZWEITEN Tages werden geladen (er wartet mit)', async () => {
    const tage: [string, (number | null)[]][] = [
      ['2026-10-04', [8, null]],
      ['2026-10-11', [8, null]],
      ['2026-10-18', [8, null]],
      ['2026-12-20', [5, null]],
      ['2026-12-27', [5, null]],
    ];
    const zeitraum = vi.fn((von: string) =>
      Promise.resolve({ plan: von === Q4 ? quartal(...tage) : PLAENE[von] }),
    );
    const h = hook({ zeitraum });
    // Der erste Tag braucht nur das Quartal davor, der letzte nur das danach.
    await act(() => h.result.current.folgeBereit([3], ['2026-10-04', '2026-12-27']));
    expect(geladen(h)).toEqual([Q3, Q4, Q1].sort());
    expect(h.result.current.folgeStand(3, '2026-10-04')?.lage).toBe('da');
    expect(h.result.current.folgeStand(3, '2026-12-27')?.lage).toBe('da');
  });

  it('Anzeige: »3 am dritten Termin in Folge bei höchstens 2 – gerechnet über die echten Zähler, nicht über Literale', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], [TAG]));
    const a = h.result.current.folgeAnzeige(3, 5, TAG);
    expect(a).toMatchObject({ position: 3, plus: false, max: 2, text: '»3' });
    expect(a?.titel).toBe('3. Termin in Folge – höchstens 2');
    // Der 01.11. ist erst der 2. in Folge: nichts zu zeigen. Ben (8) war nur einmal dran.
    expect(h.result.current.folgeAnzeige(3, 5, '2026-11-01')).toBeNull();
    expect(h.result.current.folgeAnzeige(3, 8, '2026-11-15')).toBeNull();
  });

  it('die Lage für den Zauberstab trägt Regel, Einsätze und die Sicht je Tag aus derselben Zählung', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], [TAG]));
    const lage = h.result.current.folge(3);
    expect(lage?.regel).toEqual({ an: true, max: 2 });
    expect(lage?.basis.filter((e) => e.personId === 5).map((e) => e.tag)).toContain('2026-11-01');
    expect(lage?.sicht(TAG).vollstaendig).toBe(true);
    expect(lage?.sicht(TAG).diensttage).toEqual(
      expect.arrayContaining(['2026-10-18', '2027-01-17']),
    );
  });

  it('Ziel und Folge sind unabhängig: nur Folge an – kein Ziel (lage/anzeige leer), und umgekehrt keine Folge', async () => {
    const nurF = hook();
    await act(() => nurF.result.current.bereit([3], [TAG]));
    expect(nurF.result.current.lage(3)).toBeUndefined();
    expect(nurF.result.current.anzeige(3, 5, TAG)).toBeNull();
    expect(nurF.result.current.blockStand(3, TAG)).toBeNull();
    expect(nurF.result.current.regel(3).art).toBe('an');

    const nurZ = hook({ regeln: regelLader({ 3: regelStand() }) });
    await act(() => nurZ.result.current.bereit([3], [TAG]));
    expect(nurZ.result.current.folge(3)).toBeUndefined();
    expect(nurZ.result.current.folgeAnzeige(3, 5, TAG)).toBeNull();
    expect(nurZ.result.current.folgeStand(3, TAG)).toBeNull();
    expect(nurZ.result.current.anzeige(3, 5, TAG)).not.toBeNull();
    // Nur das Quartal des Ziels – die Folge fragt nichts dazu.
    expect(geladen(nurZ)).toEqual([Q4]);
  });

  it('beide an: das Quartal des Ziels (3 Monate) und der Folge ist derselbe Block – nicht doppelt geladen', async () => {
    const h = hook({ regeln: regelLader({ 3: regelStand({ monate: 3 }, { max: 2 }) }) });
    await act(() => h.result.current.bereit([3], [TAG]));
    expect(geladen(h).filter((v) => v === zielBlock(TAG, { monate: 3 }).von)).toHaveLength(1);
    expect(h.result.current.anzeige(3, 5, TAG)).not.toBeNull();
    expect(h.result.current.folgeAnzeige(3, 5, TAG)).not.toBeNull();
  });

  it('beides aus oder kein Wert: keine Anfrage', async () => {
    const h = hook({ regeln: regelLader({ 3: OHNE_REGEL }) });
    await act(() => h.result.current.bereit([3, 99], [TAG]));
    expect(h.zeitraum).not.toHaveBeenCalled();
    expect(h.result.current.folge(3)).toBeUndefined();
  });

  it('ein Quartal scheitert: keine Zahl (unvollständig, keine Wirkung), „fehler“; „Nochmal“ lädt nur das gescheiterte neu', async () => {
    const zeitraum = vi
      .fn<(von: string, bis: string) => Promise<{ plan: Plan }>>()
      .mockImplementation((von) =>
        von === Q1 && zeitraum.mock.calls.filter((c) => c[0] === Q1).length === 1
          ? Promise.reject(new Error('offline'))
          : Promise.resolve({ plan: PLAENE[von] }),
      );
    const h = hook({ zeitraum });
    await act(() => h.result.current.bereit([3], [TAG]));
    expect(h.result.current.folgeAnzeige(3, 5, TAG)).toBeNull();
    expect(h.result.current.folgeStand(3, TAG)).toEqual({ vollstaendig: false, lage: 'fehler' });
    expect(h.result.current.folge(3)?.sicht(TAG).vollstaendig).toBe(false);
    await act(async () => {
      h.result.current.nochmal(3, TAG);
      await Promise.resolve();
    });
    await waitFor(() => expect(h.result.current.folgeAnzeige(3, 5, TAG)?.text).toBe('»3'));
    expect(h.zeitraum.mock.calls.filter((c) => c[0] === Q4)).toHaveLength(1);
    expect(h.zeitraum.mock.calls.filter((c) => c[0] === Q1)).toHaveLength(2);
  });

  it('ein neuer sichtbarer Plan holt ALLE bisher geladenen Quartale neu (auch die der Folge); der alte Stand bleibt stehen', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], [TAG]));
    const vorher = h.zeitraum.mock.calls.length;
    h.rerender({ plan: planVon([termin(21, '2026-11-08', [[5, 'Anna Test']])]), daten: null });
    await waitFor(() => expect(h.zeitraum).toHaveBeenCalledTimes(vorher * 2));
    expect(h.result.current.folgeAnzeige(3, 5, TAG)?.text).toBe('»3');
  });

  it('ein neuer Entwurf zählt sofort, ohne Nachladen – er verlängert die Folge', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], [TAG]));
    const geladenVorher = h.zeitraum.mock.calls.length;
    // Carla (11) hat nichts: am 08.11. wäre sie erst die 1. – mit Entwürfen am 18.10. und 01.11. (zweite Plätze) die 3.
    expect(h.result.current.folgeAnzeige(3, 11, TAG)).toBeNull();
    const e = (tag: number) =>
      entwurf({
        ort: { eventId: tag, serviceId: 6, index: 2 },
        ziel: { art: 'person', personId: 11, name: 'Carla Test' },
      });
    h.rerender({ plan: SICHTBAR, daten: daten([e(20261018), e(20261101)]) });
    await waitFor(() =>
      expect(h.result.current.folgeAnzeige(3, 11, TAG)).toMatchObject({ position: 3, text: '»3' }),
    );
    expect(h.zeitraum).toHaveBeenCalledTimes(geladenVorher);
  });

  it('Wer kann?: was die Folge wäre – nur über der Grenze und nur bei vollständig bekannten Nachbartagen', async () => {
    const h = hook();
    await act(() => h.result.current.bereit([3], ['2026-11-15']));
    // Am 15.11. wäre Anna die 6. in Folge: davor 08.11., 01.11., 18.10. (Ben am 04.10. unterbricht), danach beide Tage im Januar.
    expect(h.result.current.folgeWaere(3, 5, '2026-11-15')).toEqual({
      max: 2,
      davor: 3,
      danach: 2,
      laenge: 6,
      // Die Folge nach hinten reicht bis zum letzten geladenen Diensttag (Januar) – womöglich länger.
      plus: true,
    });
    // Carla ist nirgends dran: eine Folge von 1 liegt unter der Grenze.
    expect(h.result.current.folgeWaere(3, 11, '2026-11-15')).toBeNull();
    // Ben: am 04.10. davor niemand, danach niemand (Anna am 18.10.): 1.
    expect(h.result.current.folgeWaere(3, 8, '2026-10-04')).toBeNull();
    // Ohne Regel nichts.
    const aus = hook({ regeln: regelLader({ 3: OHNE_REGEL }) });
    await act(() => aus.result.current.bereit([3], [TAG]));
    expect(aus.result.current.folgeWaere(3, 5, '2026-11-15')).toBeNull();
  });

  it('Wer kann?: ein Quartal fehlt – keine Zahl statt einer falschen (auch dann, wenn die bekannten Tage schon über der Grenze liegen)', async () => {
    // Nur das Januar-Quartal kommt nicht an: nach hinten ist nichts bekannt, nach vorn schon 3 Tage – das wäre „schon 3 in Folge“.
    const h = hook({
      zeitraum: (von) =>
        von === Q1 ? Promise.reject(new Error('offline')) : Promise.resolve({ plan: PLAENE[von] }),
    });
    await act(() => h.result.current.bereit([3], ['2026-11-15']));
    expect(h.result.current.folgeStand(3, '2026-11-15')).toEqual({
      vollstaendig: false,
      lage: 'fehler',
    });
    expect(h.result.current.folgeWaere(3, 5, '2026-11-15')).toBeNull();
    expect(h.result.current.folgeAnzeige(3, 5, '2026-11-15')).toBeNull();
  });
});

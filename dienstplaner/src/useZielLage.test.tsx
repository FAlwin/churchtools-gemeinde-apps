// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { Plan } from '@shared/dienstplan/plan';
import { standardRegeln, zielBlock } from '@shared/dienstplan/zauberRegeln';
import { daten, entwurf } from './entwurfAnschluss.testutil';
import { zauberEingeplant } from './planEntwuerfe';
import { useZielLage } from './useZielLage';
import {
  LESEFEHLER,
  OHNE_REGEL,
  planVon,
  regelLader,
  regelStand,
  ROH_QUARTAL,
  termin,
} from './zielLage.testutil';

const SICHTBAR = planVon([termin(20, '2026-10-18', [[5, 'Anna Test']])]);
const BLOCK = planVon(ROH_QUARTAL);
const TAG = '2026-10-18';

function hook(o: {
  regeln?: ReturnType<typeof regelLader>;
  zeitraum?: (von: string, bis: string) => Promise<{ plan: Plan }>;
  plan?: Plan | null;
  daten?: ReturnType<typeof daten> | null;
  heute?: string;
}) {
  const zeitraum = o.zeitraum ?? vi.fn(() => Promise.resolve({ plan: BLOCK }));
  const regeln = o.regeln ?? regelLader({ 3: regelStand() });
  const r = renderHook(
    (p: { plan: Plan | null; daten: ReturnType<typeof daten> | null }) =>
      useZielLage({
        plan: p.plan,
        daten: p.daten,
        heute: o.heute ?? '2026-10-01',
        ladeZeitraum: zeitraum,
        ladeRegeln: regeln,
      }),
    { initialProps: { plan: o.plan === undefined ? SICHTBAR : o.plan, daten: o.daten ?? null } },
  );
  return { ...r, zeitraum: vi.mocked(zeitraum), regeln };
}

describe('useZielLage – eine Quelle für die Anzeigen (Z1-1)', () => {
  it('Regel an: die Anzeige rechnet über zielEinsaetzeAus/zielZahl – Anna 3 Tage (über), Ben 1 (im Ziel), Carla 0 (unter)', async () => {
    const h = hook({});
    await act(() => h.result.current.bereit([3], [TAG]));
    const z = (id: number) => h.result.current.anzeige(3, id, TAG);
    expect(z(5)).toMatchObject({ text: '3/2', stand: 'ueber' });
    expect(z(8)).toMatchObject({ text: '1/2', stand: 'ok' });
    expect(z(11)).toMatchObject({ text: '0/1', stand: 'unter' });
    expect(z(5)?.titel).toBe('Oktober bis Dezember 2026: 3 Diensttage, Vorgabe 1 bis 2');
    expect(h.zeitraum).toHaveBeenCalledWith(
      zielBlock(TAG, { monate: 3 }).von,
      zielBlock(TAG, { monate: 3 }).bis,
    );
  });

  it('Regel aus, kein Wert oder Lesefehler: nichts Neues (anzeige null), kein Block geladen; der Lesefehler wird gemeldet', async () => {
    const h = hook({ regeln: regelLader({ 3: OHNE_REGEL, 4: LESEFEHLER }) });
    await act(() => h.result.current.bereit([3, 4, 99], [TAG]));
    expect(h.result.current.anzeige(3, 5, TAG)).toBeNull();
    expect(h.result.current.anzeige(4, 5, TAG)).toBeNull();
    expect(h.result.current.regel(3).art).toBe('aus');
    expect(h.result.current.regel(4).art).toBe('fehler');
    expect(h.result.current.lage(4)).toBeUndefined();
    expect(h.zeitraum).not.toHaveBeenCalled();
  });

  it('ein Block für zwei Gruppen mit derselben Regel wird nur einmal geladen – und beim zweiten Fragen nicht noch einmal', async () => {
    const h = hook({ regeln: regelLader({ 3: regelStand(), 4: regelStand() }) });
    await act(() => h.result.current.bereit([3, 4], [TAG]));
    await act(() => h.result.current.bereit([3, 4], [TAG, '2026-11-01']));
    expect(h.zeitraum).toHaveBeenCalledTimes(1);
  });

  it('Block scheitert: „?“, unvollständig (keine Wirkung im Zauberstab), nichts wird geworfen; „Nochmal“ lädt neu', async () => {
    const zeitraum = vi
      .fn<(von: string, bis: string) => Promise<{ plan: Plan }>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ plan: BLOCK });
    const h = hook({ zeitraum });
    await act(() => h.result.current.bereit([3], [TAG]));
    expect(h.result.current.anzeige(3, 5, TAG)).toMatchObject({
      text: '?',
      stand: 'unvollstaendig',
    });
    expect(h.result.current.blockStand(3, TAG)?.lage).toBe('fehler');
    expect(h.result.current.lage(3)?.vollstaendig('2026-10-01')).toBe(false);
    await act(async () => {
      h.result.current.nochmal(3, TAG);
      await Promise.resolve();
    });
    await waitFor(() => expect(h.result.current.anzeige(3, 5, TAG)?.text).toBe('3/2'));
    expect(h.result.current.lage(3)?.vollstaendig('2026-10-01')).toBe(true);
  });

  it('ein neuer sichtbarer Plan verwirft die Blöcke: neu geholt, der bisherige Stand bleibt bis dahin stehen', async () => {
    let los: (v: { plan: Plan }) => void = () => {};
    const zeitraum = vi
      .fn<(von: string, bis: string) => Promise<{ plan: Plan }>>()
      .mockResolvedValueOnce({ plan: BLOCK })
      .mockImplementationOnce(() => new Promise((res) => (los = res)));
    const h = hook({ zeitraum });
    await act(() => h.result.current.bereit([3], [TAG]));
    expect(h.zeitraum).toHaveBeenCalledTimes(1);
    h.rerender({ plan: planVon([termin(20, '2026-10-18', [[5, 'Anna Test']])]), daten: null });
    await waitFor(() => expect(h.zeitraum).toHaveBeenCalledTimes(2));
    // Während des Nachladens steht der alte Stand (kein „?“-Blitzen) …
    expect(h.result.current.anzeige(3, 5, TAG)?.text).toBe('3/2');
    // … und danach der neue.
    await act(async () => los({ plan: planVon([termin(30, '2026-10-18', [[5, 'Anna Test']])]) }));
    await waitFor(() => expect(h.result.current.anzeige(3, 5, TAG)?.text).toBe('1/2'));
  });

  it('ein neuer Entwurf zählt sofort, ohne dass etwas neu geladen wird', async () => {
    const h = hook({ daten: daten() });
    await act(() => h.result.current.bereit([3], [TAG]));
    expect(h.result.current.anzeige(3, 11, TAG)?.text).toBe('0/1');
    // Carla (11) als Entwurf am freien Ton-Platz von Termin 31.
    const e = entwurf({
      ort: { eventId: 31, serviceId: 6, index: 2 },
      ziel: { art: 'person', personId: 11, name: 'Carla Test' },
    });
    h.rerender({ plan: SICHTBAR, daten: daten([e]) });
    await waitFor(() =>
      expect(h.result.current.anzeige(3, 11, TAG)).toMatchObject({ text: '1/2', stand: 'ok' }),
    );
    expect(h.zeitraum).toHaveBeenCalledTimes(1);
  });

  it('ein alter Entwurf (Termin vorbei, nie gesendet) zählt nicht – weder in der Anzeige noch für den Zauberstab', async () => {
    const e = entwurf({
      ort: { eventId: 31, serviceId: 6, index: 2 },
      ziel: { art: 'person', personId: 11, name: 'Carla Test' },
    });
    const h = hook({ daten: daten([e]), heute: '2026-12-16' });
    await act(() => h.result.current.bereit([3], [TAG]));
    expect(h.result.current.anzeige(3, 11, TAG)?.text).toBe('0/1');
    expect(h.result.current.lage(3)?.basis.some((x) => x.personId === 11)).toBe(false);
    // Der Lauf kennt ihn als vorhandenen Entwurf – fürs Ziel zählt er damit nur über die Basis (`Eingeplant.entwurf`).
    expect(zauberEingeplant(BLOCK, daten([e]), BLOCK.gruppen[0])).toEqual([
      { personId: 11, tag: '2026-11-01', ort: '31|6|2', entwurf: true },
    ]);
    // Was in ChurchTools steht, zählt auch im Rückblick.
    expect(h.result.current.anzeige(3, 5, TAG)?.text).toBe('3/2');
  });

  it('die Lage für den Zauberstab trägt Regel, Einsätze und „vollständig“ aus derselben Zählung', async () => {
    const h = hook({});
    await act(() => h.result.current.bereit([3], [TAG]));
    const lage = h.result.current.lage(3);
    expect(lage?.regel.max).toBe(2);
    expect(lage?.basis.filter((e) => e.personId === 5).map((e) => e.tag)).toEqual([
      '2026-10-18',
      '2026-11-01',
      '2026-11-08',
    ]);
    expect(lage?.vollstaendig('2026-10-01')).toBe(true);
    expect(lage?.vollstaendig('2027-01-01')).toBe(false);
  });
});

describe('useZielLage – „Sperre bleibt“ (Z2)', () => {
  const bleibt = (b: boolean) => ({
    ...OHNE_REGEL,
    inhalt: { ...standardRegeln(), sperren: { bleibt: b } },
  });

  it('kommt aus den geladenen Regeln – auch wenn alle Regeln aus sind – ohne zusätzliche Anfrage', async () => {
    const regeln = regelLader({ 3: bleibt(false), 4: bleibt(true) });
    const h = hook({ regeln });
    expect(h.result.current.sperreBleibt(3)).toBe(true); // noch nicht geladen
    await act(() => h.result.current.bereit([3, 4], [TAG]));
    expect(h.result.current.regel(3).art).toBe('aus');
    expect(h.result.current.sperreBleibt(3)).toBe(false);
    expect(h.result.current.sperreBleibt(4)).toBe(true);
    expect(regeln).toHaveBeenCalledTimes(2);
    expect(h.zeitraum).not.toHaveBeenCalled();
  });

  it('Lesefehler oder unlesbar: true – nichts öffnen, was man nicht weiß', async () => {
    const unlesbar = { ...bleibt(false), unlesbar: true };
    const h = hook({
      regeln: regelLader({ 3: { ...LESEFEHLER, inhalt: bleibt(false).inhalt }, 4: unlesbar }),
    });
    await act(() => h.result.current.bereit([3, 4], [TAG]));
    expect(h.result.current.regel(3).art).toBe('fehler');
    expect(h.result.current.sperreBleibt(3)).toBe(true);
    expect(h.result.current.sperreBleibt(4)).toBe(true);
  });

  it('der Lader scheitert ganz: true', async () => {
    const h = hook({ regeln: vi.fn(() => Promise.reject(new Error('Netz'))) });
    await act(() => h.result.current.bereit([3], [TAG]));
    expect(h.result.current.sperreBleibt(3)).toBe(true);
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { liveLage, liveListe, type LiveStand } from '@shared/ct/liveAgenda';
import type { CtAgendaItem } from '@shared/ct/typen';
import { useLive } from './useLive';

/**
 * **Die Sekunden springen** (Fund Alwin, Gottesdienst 20.12.2026): In den Aufnahmen stand eine Sekunde mal 0,5 s, die
 * nächste 1,5 s – immer zu früh, im Takt der Abfrage. Diese Tests lassen ChurchTools mit schwankender Laufzeit antworten
 * und prüfen die **angezeigte** Restzeit (`liveLage` mit `jetzt − versatz`, wie `liveSicht`): Sie fällt jede Sekunde um
 * genau 1 – nie zweimal kurz hintereinander, nie eine Sekunde ausgelassen.
 */

const EVENT = 7;
const ms = (iso: string) => Date.parse(iso);
const ITEMS: CtAgendaItem[] = [
  {
    id: 1,
    title: 'Predigt',
    type: 'text',
    duration: 1800,
    startTimes: { [String(EVENT)]: '2027-03-07T09:00:00Z' },
  },
];
const LISTE = liveListe(ITEMS, EVENT);
/** Wann „Predigt“ geklickt wurde – `switchdate` hat nur ganze Sekunden. */
const SEIT = ms('2027-03-07T09:00:07Z');
/** Die Uhr des Geräts geht der von ChurchTools 2,3 s vor. */
const WAHRER_VERSATZ = 2300;

type Antwort = { laufzeit: number; stempel: number; stand?: Partial<LiveStand> };

/**
 * ChurchTools zum Nachspielen: antwortet nach `laufzeit` ms und stempelt `currentTime` nach dem Anteil `stempel` der Laufzeit
 * (0,5 = genau in der Mitte; Server und Netz sind selten so gefällig).
 */
function falscheAntworten(folge: Antwort[], wiederholen = true) {
  let i = 0;
  return vi.fn(async () => {
    const a = folge[wiederholen ? i++ % folge.length : Math.min(i++, folge.length - 1)];
    await new Promise((r) => setTimeout(r, a.laufzeit * a.stempel));
    const serverZeit = Date.now() - WAHRER_VERSATZ;
    await new Promise((r) => setTimeout(r, a.laufzeit * (1 - a.stempel)));
    return {
      ok: true as const,
      stand: { stelle: 1, seit: SEIT, zusatzSek: 0, serverZeit, ...a.stand },
    };
  });
}

/** Die Restzeit, wie die Anzeige sie zeigt – aus dem Zustand des Hooks. */
function angezeigt(l: ReturnType<typeof useLive>): number | null {
  const lage = liveLage(LISTE, l.stand, l.jetzt - l.versatz, 'bis-beginn');
  return lage.art === 'laeuft' ? lage.restSek : null;
}

/** Den Hook laufen lassen und jede gezeigte Zahl mit dem Zeitpunkt festhalten, an dem sie zuerst zu sehen war. */
async function aufzeichnen(lesen: ReturnType<typeof falscheAntworten>, dauerMs: number) {
  const spur: { t: number; wert: number | null }[] = [];
  const hook = renderHook(() => {
    const l = useLive(EVENT, 99, lesen);
    const wert = angezeigt(l);
    if (spur.at(-1)?.wert !== wert) spur.push({ t: Date.now(), wert });
    return l;
  });
  // In kleinen Schritten, damit jedes Neuzeichnen zu seiner Zeit geschieht.
  for (let t = 0; t < dauerMs; t += 20) await act(() => vi.advanceTimersByTimeAsync(20));
  return { spur, hook };
}

/**
 * Prüft, dass die Zahl ab `ab` jede Sekunde um genau 1 fällt – jede Sekunde steht 1000 ms (± `toleranz`, der Zeitgeber
 * feuert in Schritten von 20 ms).
 */
function gleichmaessig(spur: { t: number; wert: number | null }[], ab: number, toleranz = 20) {
  const wechsel = spur.filter((s) => s.t >= ab && s.wert !== null);
  expect(wechsel.length).toBeGreaterThan(10);
  for (let i = 1; i < wechsel.length; i++) {
    expect(wechsel[i].wert, `Wert nach ${wechsel[i - 1].wert}`).toBe(
      (wechsel[i - 1].wert as number) - 1,
    );
    const abstand = wechsel[i].t - wechsel[i - 1].t;
    expect(abstand, `Sekunde ${wechsel[i - 1].wert} stand ${abstand} ms`).toBeGreaterThanOrEqual(
      1000 - toleranz,
    );
    expect(abstand, `Sekunde ${wechsel[i - 1].wert} stand ${abstand} ms`).toBeLessThanOrEqual(
      1000 + toleranz,
    );
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useLive – die Restzeit zählt gleichmäßig', () => {
  it('schwankende Antwortzeiten (60 ms bis 1,4 s, Stempel mal früh, mal spät): jede Sekunde genau einmal', async () => {
    const start = SEIT + WAHRER_VERSATZ + 3_217; // irgendwo in der Sekunde
    vi.setSystemTime(start);
    const lesen = falscheAntworten([
      { laufzeit: 80, stempel: 0.5 },
      { laufzeit: 900, stempel: 0.9 },
      { laufzeit: 150, stempel: 0.2 },
      { laufzeit: 1400, stempel: 0.95 },
      { laufzeit: 60, stempel: 0.5 },
      { laufzeit: 300, stempel: 0.1 },
      { laufzeit: 1100, stempel: 0.05 },
      { laufzeit: 200, stempel: 0.7 },
    ]);
    const { spur } = await aufzeichnen(lesen, 40_000);
    gleichmaessig(spur, start + 5_000);
  });

  it('eine genauere Messung verschiebt die Uhr ein wenig – die Anzeige springt deshalb nicht außer der Reihe', async () => {
    // Erste Antwort langsam und schief gestempelt (Versatz 150 ms daneben), alle weiteren schnell und genau: Die Uhr von
    // ChurchTools rückt beim zweiten Lesen um 150 ms vor. Begonnen wird so, dass ein Takt ohne Ausrichtung bei ,400 läge.
    const start = SEIT + WAHRER_VERSATZ + 150 + 10_400;
    vi.setSystemTime(start);
    const lesen = falscheAntworten(
      [
        { laufzeit: 600, stempel: 0.25 },
        { laufzeit: 40, stempel: 0.5 },
      ],
      false,
    );
    const { spur, hook } = await aufzeichnen(lesen, 20_000);
    expect(hook.result.current.versatz).toBe(WAHRER_VERSATZ);
    // Die Uhr war 150 ms daneben – EINE Sekunde darf deshalb einmal 150 ms kürzer sein, nie aber halb so lang.
    gleichmaessig(spur, start + 2_000, 160);
  });

  it('ein Klick auf einem anderen Gerät: der neue Punkt beginnt höchstens mit seiner Dauer und zählt gleichmäßig weiter', async () => {
    const start = SEIT + WAHRER_VERSATZ + 5_000;
    vi.setSystemTime(start);
    // Ab dem dritten Lesen ein neuer Wechsel – ChurchTools stempelt `switchdate` ohne Bruchteil (auf die Sekunde abgeschnitten).
    let n = 0;
    let klick = 0;
    const lesen = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 50));
      const serverZeit = Date.now() - WAHRER_VERSATZ;
      await new Promise((r) => setTimeout(r, 50));
      if (++n === 3) klick = Math.floor((serverZeit - 700) / 1000) * 1000;
      const seit = n < 3 ? SEIT : klick;
      return { ok: true as const, stand: { stelle: 1, seit, zusatzSek: 0, serverZeit } };
    });
    const { spur } = await aufzeichnen(lesen, 20_000);
    // Der Klick: die erste Zahl, die größer ist als die davor.
    const k = spur.findIndex((s, i) => {
      const davor = spur[i - 1]?.wert ?? null;
      return s.wert !== null && davor !== null && s.wert > davor;
    });
    expect(k).toBeGreaterThan(0);
    const nachKlick = spur.slice(k);
    // Je nachdem, wie lange der Klick schon her ist, steht 1800 oder schon 1799 da – nie mehr als die Dauer.
    expect(nachKlick[0].wert).toBeLessThanOrEqual(1800);
    expect(nachKlick[0].wert).toBeGreaterThanOrEqual(1799);
    // Die erste Zahl kam mit der Antwort, mitten in der Sekunde; ab dem nächsten Takt steht jede genau 1 s.
    gleichmaessig(nachKlick.slice(1), 0);
  });

  it('nach einem eigenen Klick (`uebernehmen`) steht die volle Dauer da – auch wenn die Antwort spät in der Sekunde kommt', async () => {
    vi.setSystemTime(SEIT + WAHRER_VERSATZ + 5_000);
    const lesen = falscheAntworten([{ laufzeit: 40, stempel: 0.5 }]);
    const { hook } = await aufzeichnen(lesen, 3_000);
    // Geklickt bei ,200 in der Uhr von ChurchTools; Schreiben + Nachlesen sind erst bei ,800 zurück.
    const bisKomma = (1200 - ((Date.now() - WAHRER_VERSATZ) % 1000)) % 1000;
    await act(() => vi.advanceTimersByTimeAsync(bisKomma));
    const seit = Math.floor((Date.now() - WAHRER_VERSATZ) / 1000) * 1000;
    await act(() => vi.advanceTimersByTimeAsync(600));
    act(() =>
      hook.result.current.uebernehmen(
        { stelle: 1, seit, zusatzSek: 0, serverZeit: Date.now() - WAHRER_VERSATZ },
        Date.now(),
      ),
    );
    expect(angezeigt(hook.result.current)).toBe(1800);
    await act(() => vi.advanceTimersByTimeAsync(250));
    expect(angezeigt(hook.result.current)).toBe(1799);
  });
});

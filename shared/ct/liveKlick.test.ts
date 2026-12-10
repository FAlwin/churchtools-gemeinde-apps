import { describe, expect, it, vi } from 'vitest';
import { liveListe, type LiveStand, type LiveZiel } from './liveAgenda';
import { wechselLageAus, wechselSchreiben, type LiveSchreiber } from './liveKlick';
import { wechselAus } from './liveVerlauf';
import type { CtAgendaItem } from './typen';

const EVENT = 397;
const T0 = Date.parse('2027-03-07T09:00:00Z');
const items: CtAgendaItem[] = [1, 2, 3].map((id) => ({
  id,
  title: `P${id}`,
  type: 'normal',
  duration: 300,
}));
const punkte = liveListe(items, EVENT);

const stand = (stelle: number, seit: number, zusatzSek = 0): LiveStand => ({
  stelle,
  seit,
  zusatzSek,
  serverZeit: seit,
});

/** ChurchTools zum Nachstellen: Jedes Schreiben setzt die Stelle; ein Wechsel der Stelle setzt `seit` auf `jetzt`. */
function ct(jetzt: number, scheitertAb = Infinity) {
  let aktuell: LiveStand | null = null;
  let n = 0;
  const schreiben = vi.fn<LiveSchreiber>(async (z: LiveZiel) => {
    n++;
    if (n >= scheitertAb) return { ok: false, grund: 'voruebergehend' };
    const seit = aktuell && aktuell.stelle === z.stelle ? (aktuell.seit ?? jetzt) : jetzt;
    aktuell = stand(z.stelle, seit, z.zusatzSek);
    return { ok: true, stand: aktuell };
  });
  return { schreiben };
}

describe('wechselSchreiben – ein Wechsel wie ein Klick in der Live-Ansicht', () => {
  it('Schreiben scheitert: der Grund, nichts für den Verlauf', async () => {
    const { schreiben } = ct(T0, 1);
    expect(
      await wechselSchreiben(
        schreiben,
        { stelle: 1, zusatzSek: 0 },
        { verlauf: [], punkte, vorher: null, vorherZusatz: 0 },
      ),
    ).toEqual({
      ok: false,
      grund: 'voruebergehend',
    });
  });

  it('normaler Wechsel: einmal geschrieben, Wechsel für den Verlauf, kein Fehlklick', async () => {
    const { schreiben } = ct(T0 + 200_000);
    const r = await wechselSchreiben(
      schreiben,
      { stelle: 2, zusatzSek: 0 },
      {
        verlauf: [wechselAus(punkte, 1, T0)],
        punkte,
        vorher: stand(1, T0),
        vorherZusatz: 0,
      },
    );
    expect(schreiben).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ ok: true, fehlklick: null, stand: { stelle: 2 } });
    if (!r.ok) throw new Error('erwartet ok');
    expect(r.neue.map((w) => w.stelle)).toEqual([2]);
    expect(r.neue[0].ausgleich).toBeUndefined();
  });

  /** P1 seit T0, nach 100 s auf P2, nach 10 s zurück auf P1: P2 war ein Fehlklick, P1 läuft weiter (110 s gelaufen). */
  const fehlklickLage = () => ({
    verlauf: [wechselAus(punkte, 1, T0), wechselAus(punkte, 2, T0 + 100_000)],
    punkte,
    vorher: stand(2, T0 + 100_000),
    vorherZusatz: 0,
  });

  it('Fehlklick: zweites Schreiben mit dem Ausgleich, der Ausgleich steht am Wechsel', async () => {
    const { schreiben } = ct(T0 + 110_000);
    const r = await wechselSchreiben(schreiben, { stelle: 1, zusatzSek: 0 }, fehlklickLage());
    expect(schreiben.mock.calls.map((c) => c[0])).toEqual([
      { stelle: 1, zusatzSek: 0 },
      { stelle: 1, zusatzSek: -110 },
    ]);
    if (!r.ok) throw new Error('erwartet ok');
    expect(r.stand.zusatzSek).toBe(-110);
    expect(r.fehlklick).toEqual({ zeit: T0 + 110_000, stelle: 1 });
    expect(r.neue.find((w) => w.zeit === T0 + 110_000)?.ausgleich).toBe(-110);
  });

  it('Ausgleich scheitert: Wechsel ohne Ausgleich, Stand vom ersten Schreiben, Fehlklick trotzdem gemeldet', async () => {
    const { schreiben } = ct(T0 + 110_000, 2);
    const r = await wechselSchreiben(schreiben, { stelle: 1, zusatzSek: 0 }, fehlklickLage());
    if (!r.ok) throw new Error('erwartet ok');
    expect(r.stand.zusatzSek).toBe(0);
    expect(r.fehlklick).toEqual({ zeit: T0 + 110_000, stelle: 1 });
    expect(r.neue.find((w) => w.zeit === T0 + 110_000)?.ausgleich).toBeUndefined();
  });

  it('steht der Ausgleich schon so in ChurchTools, wird nicht noch einmal geschrieben', async () => {
    const { schreiben } = ct(T0 + 110_000);
    const r = await wechselSchreiben(schreiben, { stelle: 1, zusatzSek: -110 }, fehlklickLage());
    expect(schreiben).toHaveBeenCalledTimes(1);
    if (!r.ok) throw new Error('erwartet ok');
    expect(r.neue.find((w) => w.zeit === T0 + 110_000)?.ausgleich).toBe(-110);
  });
});

describe('wechselLageAus – die Lage eines Klicks, eine Rechnung für Live-Ansicht und Brücke', () => {
  /** P1 seit T0, nach 100 s P2, nach 10 s zurück auf P1: CT steht auf P1 mit Ausgleich −110, wirksam läuft P1 seit T0 mit 0. */
  const verlauf = [
    wechselAus(punkte, 1, T0),
    wechselAus(punkte, 2, T0 + 100_000),
    { ...wechselAus(punkte, 1, T0 + 110_000, 0), ausgleich: -110 },
  ];
  const termintag = Date.parse('2027-03-06T23:00:00Z');

  it('nimmt die wirksame Zusatzzeit des verlassenen Punkts, nicht den Ausgleich in ChurchTools', () => {
    const l = wechselLageAus({
      verlauf,
      punkte,
      vorher: stand(1, T0 + 110_000, -110),
      termintag,
    });
    expect(l.vorherZusatz).toBe(0);
    expect(l.verlauf).toBe(verlauf);
    expect(l.punkte).toBe(punkte);
  });

  it('ohne Stand: 0', () => {
    expect(wechselLageAus({ verlauf: [], punkte, vorher: null, termintag }).vorherZusatz).toBe(0);
  });
});

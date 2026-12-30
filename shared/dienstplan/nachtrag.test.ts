import { describe, expect, it } from 'vitest';
import { MAX_ZEICHEN } from '../ct/modulDaten';
import { Fehler } from './einteilen.testutil';
import { nachtragSchreiben, zeitNach, type Nachtraege } from './nachtrag';
import {
  alleAntwortenLesen,
  antwortenZusammen,
  eigeneAntwortenLesen,
  eigeneAntwortenSchreiben,
  fertigMarkieren,
  personenWertAus,
  vertretungMarkieren,
  type Antworten,
  type StandAntworten,
} from './verfuegbarkeit';
import { speicher } from './verfuegbarkeit.testutil';

/** Der Nachtrag (CSV-Import) und wie er mit dem zusammenspielt, was die Person selbst speichert. Alles über die echten Wege. */
const MODUL = 16;
const K1 = 40;
const K2 = 41;
const HEUTE = '2026-11-18';
const TAG = '2026-12-06';
const ANNA = 46;
const FRUEH = '2026-11-18T10:00:00.000Z';
const SPAET = '2026-11-18T23:00:00.000Z';

const ja = (id: number, mehr: object = {}): Antworten => ({ [id]: { a: 'ja', tag: TAG, ...mehr } });
const eintrag = (id: number, a: 'ja' | 'vielleicht' | null, zeit = SPAET): Nachtraege => ({
  [id]: { a, tag: TAG, zeit },
});

function aufbau() {
  const sp = speicher();
  const lesen = async (kats: number[]) => {
    const je = new Map<number, Map<number, StandAntworten>>();
    for (const k of kats) {
      const r = await alleAntwortenLesen(sp.port, MODUL, k);
      if (r.ok) je.set(k, r.wert);
    }
    return antwortenZusammen(je).get(ANNA);
  };
  return {
    ...sp,
    trage: (kat: number, neu: Nachtraege, stand = '') =>
      nachtragSchreiben(sp.port, MODUL, kat, ANNA, neu, { stand, heute: HEUTE }),
    selbst: (kats: number[], a: Antworten) =>
      eigeneAntwortenSchreiben(sp.port, MODUL, kats, ANNA, a, HEUTE),
    /** Was gilt – so, wie es die Planer lesen, und geprüft, dass Anna selbst dasselbe liest. */
    async gilt(...kats: number[]) {
      const alle = await lesen(kats);
      const eigene = await eigeneAntwortenLesen(sp.port, MODUL, kats, ANNA);
      expect(eigene.ok && eigene.wert.antworten).toEqual(alle ?? {});
      return alle;
    },
  };
}

describe('Lesen: der Nachtrag legt sich über den neuesten eigenen Stand', () => {
  it('nur, was neuer ist als der Stand; der Rest der Antworten bleibt', async () => {
    const t = aufbau();
    await t.selbst([K1], { ...ja(1), ...ja(2), ...ja(3) });
    await t.trage(K1, { ...eintrag(1, 'vielleicht'), ...eintrag(2, 'vielleicht', FRUEH) });
    await t.trage(K1, eintrag(3, null));
    expect(await t.gilt(K1)).toEqual({ '1': { a: 'vielleicht', tag: TAG }, ...ja(2) });
  });

  it('Notiz und „nur bestimmte Dienste“ bleiben', async () => {
    const t = aufbau();
    const mehr = { notiz: 'bis 12 Uhr', dienste: [9] };
    await t.selbst([K1], ja(1, mehr));
    await t.trage(K1, eintrag(1, 'vielleicht'));
    expect(await t.gilt(K1)).toEqual({ '1': { a: 'vielleicht', tag: TAG, ...mehr } });
  });

  it('ohne eigenen Wert gilt er immer, und die Person hat weiter keinen eigenen Stand', async () => {
    const t = aufbau();
    await t.trage(K1, eintrag(1, 'ja', FRUEH));
    expect(await t.gilt(K1)).toEqual(ja(1));
    const r = await eigeneAntwortenLesen(t.port, MODUL, [K1], ANNA);
    expect(r).toMatchObject({ ok: true, wert: { stand: null, vertretungen: {}, fertig: {} } });
  });

  it('er zählt auch aus einer anderen Ablage als der eigene Stand; je Termin gewinnt der neueste', async () => {
    const t = aufbau();
    await t.selbst([K2], ja(1));
    await t.trage(K1, eintrag(1, 'vielleicht'));
    await t.trage(K1, eintrag(2, 'vielleicht', FRUEH));
    await t.trage(K2, eintrag(2, 'ja', SPAET));
    expect(await t.gilt(K1, K2)).toEqual({ '1': { a: 'vielleicht', tag: TAG }, ...ja(2) });
  });

  it('kaputte Einträge fallen weg, der Rest bleibt lesbar', async () => {
    const t = aufbau();
    const antworten = { ...eintrag(1, 'ja'), 2: { a: 'nein', tag: TAG, zeit: SPAET }, 3: null, 4: { a: 'ja', tag: TAG } }; // prettier-ignore
    const value = JSON.stringify({ art: 'dienstplaner-nachtrag', fassung: 1, person: ANNA, antworten }); // prettier-ignore
    t.s.werte.push({ id: 1, dataCategoryId: K1, value });
    expect(await t.gilt(K1)).toEqual(ja(1));
  });
});

describe('Schreiben', () => {
  it('andere Einträge bleiben, Vergangenes und Überholtes fällt heraus', async () => {
    const t = aufbau();
    await t.trage(K1, {
      ...eintrag(1, 'ja'),
      ...eintrag(2, 'ja', FRUEH),
      '3': { a: 'ja', tag: '2026-11-17', zeit: SPAET },
    });
    expect(Object.keys(t.nachtrag(K1, ANNA)!.eintraege)).toEqual(['1', '2']);
    await t.trage(K1, eintrag(4, 'ja'), '2026-11-18T12:00:00.000Z');
    expect(Object.keys(t.nachtrag(K1, ANNA)!.eintraege)).toEqual(['1', '4']);
  });

  it('zwei Nachträge derselben Person: beide zählen, beim Schreiben wird einer daraus', async () => {
    const t = aufbau();
    await t.trage(K1, eintrag(1, 'ja'));
    const zweiter = JSON.stringify({ art: 'dienstplaner-nachtrag', fassung: 1, person: ANNA, antworten: eintrag(2, 'ja') }); // prettier-ignore
    t.s.werte.push({ id: 900, dataCategoryId: K1, value: zweiter });
    expect(await t.gilt(K1)).toEqual({ ...ja(1), ...ja(2) });
    await t.trage(K1, eintrag(3, 'ja'));
    expect(t.inKat(K1)).toHaveLength(1);
    expect(await t.gilt(K1)).toEqual({ ...ja(1), ...ja(2), ...ja(3) });
  });

  it('zu groß: nichts wird geschrieben', async () => {
    const t = aufbau();
    const viele: Nachtraege = {};
    for (let i = 1; JSON.stringify(viele).length <= MAX_ZEICHEN; i++) Object.assign(viele, eintrag(i, 'ja')); // prettier-ignore
    expect(await t.trage(K1, viele)).toBe('zu-gross');
    expect(t.s.auftraege).toEqual([]);
  });

  it('zeitNach: nie vor einem anderen Zeitpunkt, auch wenn dessen Uhr vorging', () => {
    expect(zeitNach(SPAET, ['', FRUEH])).toBe(SPAET);
    expect(zeitNach(FRUEH, ['', SPAET])).toBe('2026-11-18T23:00:00.001Z');
    expect(zeitNach(FRUEH, [FRUEH]) > FRUEH).toBe(true);
  });
});

describe('Danach speichert die Person selbst', () => {
  it('ihr Stand gewinnt, auch wenn die Uhr des Planers vorging', async () => {
    const t = aufbau();
    await t.trage(K1, eintrag(1, 'ja', SPAET));
    await t.selbst([K1], { '1': { a: 'vielleicht', tag: TAG } });
    expect(await t.gilt(K1)).toEqual({ '1': { a: 'vielleicht', tag: TAG } });
  });

  it('alles zurückgezogen: weder der Nachtrag noch ein alter Stand taucht wieder auf', async () => {
    const t = aufbau();
    // Ein alter eigener Wert liegt noch in einer Ablage, die Anna nicht mehr beschreibt.
    await t.selbst([K2], ja(8));
    await t.selbst([K1], ja(1));
    await t.trage(K1, eintrag(2, 'ja'));
    await t.selbst([K1], {});
    expect(await t.gilt(K1, K2)).toEqual({});
  });

  it('auch, wenn sie bisher nur einen Nachtrag hatte', async () => {
    const t = aufbau();
    await t.trage(K1, eintrag(1, 'ja', FRUEH));
    expect(await t.selbst([K1], {})).toEqual([{ kategorie: K1, ok: true }]);
    expect(await t.gilt(K1)).toEqual({});
  });

  it.each(['Vertretung', 'Fertig'])('%s nimmt den Nachtrag mit', async (was) => {
    const t = aufbau();
    await t.selbst([K1, K2], ja(1));
    await t.trage(K2, { ...eintrag(1, null), ...eintrag(2, 'ja') });
    const vertretung = { dienst: 9, gefragt: [47], seit: FRUEH, tag: TAG, name: 'Anna Test', gefragtNamen: ['Bert Test'] }; // prettier-ignore
    const markiere = () =>
      was === 'Fertig'
        ? fertigMarkieren(t.port, MODUL, [K1, K2], ANNA, 'abfrage-1', HEUTE)
        : vertretungMarkieren(t.port, MODUL, [K1, K2], ANNA, { terminId: 2, vertretung }, HEUTE);
    // Die Ablage mit dem Nachtrag ist gerade nicht lesbar: nichts schreiben, sonst wäre er danach verdrängt.
    t.s.lesenWirft.set(K2, new Fehler(503));
    const vorher = t.s.auftraege.length;
    expect(await markiere()).toEqual({ ok: false, grund: 'voruebergehend' });
    expect(t.s.auftraege).toHaveLength(vorher);
    t.s.lesenWirft.clear();
    expect(await markiere()).toMatchObject({ ok: true });
    expect(await t.gilt(K1, K2)).toEqual(ja(2));
  });
});

it('Fassungen bis v2.11.0: Der Leser der eigenen Werte übergeht ihn, das eigene Speichern lässt ihn stehen', async () => {
  const t = aufbau();
  await t.trage(K1, eintrag(1, 'ja'));
  const [wert] = t.inKat(K1);
  // Dieselbe Prüfung (`art`) steht unverändert in v2.11.0.
  expect(personenWertAus(wert)).toBeNull();
  await t.selbst([K1], ja(2));
  await t.selbst([K1], {});
  expect(t.inKat(K1)).toContainEqual(wert);
});

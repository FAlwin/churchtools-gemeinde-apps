import { describe, expect, it } from 'vitest';
import { liveListe, liveStandAus, type LiveStand } from '../ct/liveAgenda';
import {
  ausgenommen,
  ausnahmeSetzen,
  korrekturSetzen,
  nachgetragen,
  resetWechsel,
  wechselAus,
  zusammenfuehren,
  type Ausnahme,
  type Korrektur,
  type Wechsel,
} from '../ct/liveVerlauf';
import { schnittAus } from '../ct/liveRueckblick';
import type { Wert } from '../ct/modulDaten';
import type { VersionPort } from '../ct/versionierterWert';
import type { CtAgendaItem } from '../ct/typen';
import { Fehler } from './einteilen.testutil';
import { KAT, MODUL, speicher } from './entwuerfe.testutil';
import {
  VERLAUF_KATEGORIE,
  VERLAUF_VERSUCHE,
  verlaufAlleLesen,
  verlaufLesen,
  verlaufSchreiben,
  verlaufText,
  wechselAusWert,
} from './liveVerlaufSpeicher';

const modul = () => Promise.resolve(MODUL);
const T0 = Date.parse('2027-03-07T09:00:00Z');
const TERMIN = 216;

const liste = liveListe(
  ['A', 'B', 'C'].map(
    (titel, i): CtAgendaItem => ({
      id: 100 + i,
      title: titel,
      type: 'text',
      duration: 300,
      startTimes: { '216': new Date(T0 + i * 300_000).toISOString() },
    }),
  ),
  TERMIN,
);
/** Ein Wechsel in der Form des Werts – über den Text des Erzeugers. */
const zuA = (x: Wechsel) =>
  (JSON.parse(verlaufText(TERMIN, [x]) as string) as { wechsel: unknown[] }).wechsel[0];
const w = (stelle: number, sek: number, extra: Partial<Wechsel> = {}): Wechsel => ({
  ...wechselAus(liste, stelle, T0 + sek * 1000),
  ...extra,
});

/** Der Stand „nicht gestartet“ nach dem Zurücksetzen, wie ChurchTools ihn nennt (`zeit` = `switchdate`). */
const standVon0 = (zeit: number): LiveStand =>
  liveStandAus({
    pos_id: '0',
    switchdate: new Date(zeit).toISOString(),
    addseconds: '0',
    currentTime: zeit,
  }) as LiveStand;

/** Der Wert, so wie die App ihn ablegt – über den Erzeuger, nicht von Hand. */
const wertMit = (id: number, wechsel: Wechsel[], termin = TERMIN): Wert => ({
  id,
  dataCategoryId: KAT,
  value: verlaufText(termin, wechsel) as string,
});

/** Speicher samt Kategorien-Liste (`POST …/customdatacategories` legt die Kategorie an, ID `KAT`). */
function aufbau(mitKategorie = true, werte: Wert[] = []) {
  const { s, port } = speicher(werte);
  const k = {
    kategorien: mitKategorie
      ? [{ id: KAT, shorty: VERLAUF_KATEGORIE.kuerzel, name: VERLAUF_KATEGORIE.name }]
      : [],
    lesenWirft: null as Fehler | null,
    anlegenVerschlucken: false,
    angelegt: 0,
  };
  const p: VersionPort = {
    ...port,
    daten: <T>(pfad: string) => {
      if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
        return k.lesenWirft
          ? Promise.reject(k.lesenWirft)
          : Promise.resolve(structuredClone(k.kategorien) as T);
      }
      return port.daten<T>(pfad);
    },
    schreibe: (pfad, a) => {
      if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
        k.angelegt++;
        if (!k.anlegenVerschlucken) {
          k.kategorien.push({
            id: KAT,
            shorty: (a.json as { shorty: string }).shorty,
            name: (a.json as { name: string }).name,
          });
        }
        return Promise.resolve();
      }
      return port.schreibe(pfad, a);
    },
  };
  return { s, k, p };
}

/** Was in den Werten des Termins steht (alle Werte zusammengeführt). */
const gespeichert = (werte: readonly Wert[], termin = TERMIN) =>
  werte.reduce<Wechsel[]>((acc, x) => zusammenfuehren(acc, wechselAusWert(x, termin) ?? []), []);

describe('wechselAusWert', () => {
  it('liest, was die App ablegt (über den Erzeuger)', () => {
    const wechsel = [w(1, 0), w(2, 300, { zusatzDavor: 30, ausgleich: -4, neu: true })];
    expect(wechselAusWert(wertMit(1, wechsel), TERMIN)).toEqual(wechsel);
  });

  it('ein Wert eines anderen Termins oder eines anderen Formats gehört nicht dazu', () => {
    expect(wechselAusWert(wertMit(1, [w(1, 0)], 999), TERMIN)).toBeNull();
    expect(wechselAusWert({ id: 1, dataCategoryId: KAT, value: '{"art":"x"}' }, TERMIN)).toBeNull();
    expect(wechselAusWert({ id: 1, dataCategoryId: KAT, value: 'kein json' }, TERMIN)).toBeNull();
    expect(
      wechselAusWert(
        {
          id: 1,
          dataCategoryId: KAT,
          value: JSON.stringify({
            art: 'dienstplaner-live-verlauf',
            fassung: 2,
            terminId: TERMIN,
            wechsel: [],
          }),
        },
        TERMIN,
      ),
    ).toBeNull();
  });

  it('einzelne beschädigte Wechsel entfallen, die anderen bleiben', () => {
    const wert = {
      id: 1,
      dataCategoryId: KAT,
      value: JSON.stringify({
        art: 'dienstplaner-live-verlauf',
        fassung: 1,
        terminId: TERMIN,
        wechsel: [zuA(w(1, 0)), { s: 'x' }, null, zuA(w(2, 5))],
      }),
    };
    expect(wechselAusWert(wert, TERMIN)).toEqual([w(1, 0), w(2, 5)]);
  });
});

describe('verlaufText', () => {
  it('ohne Titel, wenn es sonst nicht in einen Wert passt – mit Punkt-ID', () => {
    const viele = Array.from({ length: 150 }, (_, i) =>
      w((i % 3) + 1, i * 40, { titel: 'Ein ziemlich langer Titel eines Punkts' }),
    );
    const text = verlaufText(TERMIN, viele) as string;
    expect(text.length).toBeLessThanOrEqual(10_000);
    expect(JSON.parse(text).wechsel[0]).toMatchObject({ t: '', p: liste[0].id });
  });

  it('passt auch das nicht, gibt es keinen Text', () => {
    const riesig = Array.from({ length: 2000 }, (_, i) => w(1, i));
    expect(verlaufText(TERMIN, riesig)).toBeNull();
  });
});

describe('verlaufLesen', () => {
  it('keine Kategorie (oder keine zu sehen) = kein Verlauf, kein Fehler', async () => {
    const { p } = aufbau(false);
    expect(await verlaufLesen(p, modul, TERMIN)).toEqual({
      ok: true,
      wechsel: [],
      ausnahmen: [],
      korrekturen: [],
      vorhanden: false,
    });
  });

  it('Kategorie ohne Wert für den Termin = kein Verlauf', async () => {
    const { p } = aufbau(true, [wertMit(100, [w(1, 0)], 999)]);
    expect(await verlaufLesen(p, modul, TERMIN)).toEqual({
      ok: true,
      wechsel: [],
      ausnahmen: [],
      korrekturen: [],
      vorhanden: false,
    });
  });

  it('liest die Wechsel des Termins', async () => {
    const { p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300)]), wertMit(101, [w(1, 7)], 999)]);
    expect(await verlaufLesen(p, modul, TERMIN)).toEqual({
      ok: true,
      wechsel: [w(1, 0), w(2, 300)],
      ausnahmen: [],
      korrekturen: [],
      vorhanden: true,
    });
  });

  it('zwei Werte desselben Termins (zwei Erst-Anleger) werden vereint', async () => {
    const { p } = aufbau(true, [
      wertMit(100, [w(1, 0), w(2, 300)]),
      wertMit(101, [w(1, 0), w(3, 600)]),
    ]);
    const r = await verlaufLesen(p, modul, TERMIN);
    expect(r.ok && r.wechsel.map((x) => x.stelle)).toEqual([1, 2, 3]);
  });

  it.each([
    [new Fehler(401), 'abgemeldet'],
    [new Fehler(403), 'kein-recht'],
    [new Fehler(504), 'voruebergehend'],
    [new Fehler(null), 'voruebergehend'],
  ] as const)('Lesefehler %j ist ein Fehler und kein „leer“', async (fehler, grund) => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    s.lesenWirft = fehler;
    expect(await verlaufLesen(p, modul, TERMIN)).toEqual({ ok: false, grund });
  });

  it('scheitert schon das Lesen der Kategorien, ist das ein Fehler (nicht „kein Verlauf“)', async () => {
    const { k, p } = aufbau();
    k.lesenWirft = new Fehler(503);
    expect(await verlaufLesen(p, modul, TERMIN)).toEqual({ ok: false, grund: 'voruebergehend' });
  });
});

describe('verlaufSchreiben', () => {
  it('legt Kategorie und Wert an, wenn es beides noch nicht gibt – und liest nach', async () => {
    const { s, k, p } = aufbau(false);
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)]);
    expect(r).toEqual({ ok: true, wechsel: [w(1, 0)], ausnahmen: [], korrekturen: [] });
    expect(k.angelegt).toBe(1);
    expect(gespeichert(s.werte)).toEqual([w(1, 0)]);
  });

  it('anlegen: false – ohne Kategorie wird nichts angelegt, weder Kategorie noch Wert (Brücke, A17-2c-2)', async () => {
    const { s, k, p } = aufbau(false);
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)], [], { anlegen: false });
    expect(r).toEqual({ ok: false, grund: 'keine-kategorie' });
    expect(k.angelegt).toBe(0);
    expect(s.werte).toEqual([]);
  });

  it('anlegen: false – gibt es die Kategorie, wird wie sonst geschrieben und nachgelesen', async () => {
    const { s, p } = aufbau(true);
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)], [], { anlegen: false });
    expect(r).toEqual({ ok: true, wechsel: [w(1, 0)], ausnahmen: [], korrekturen: [] });
    expect(gespeichert(s.werte)).toEqual([w(1, 0)]);
  });

  it('führt mit dem zusammen, was ein anderes Gerät schon geschrieben hat – nichts geht verloren', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300)])]);
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(3, 600)]);
    expect(r.ok && r.wechsel.map((x) => x.stelle)).toEqual([1, 2, 3]);
    expect(gespeichert(s.werte).map((x) => x.stelle)).toEqual([1, 2, 3]);
    expect(s.werte).toHaveLength(1);
  });

  it('derselbe Wechsel zweimal (gleicher switchdate) = kein Doppel und KEIN zweites Schreiben', async () => {
    const { s, p } = aufbau();
    await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)]);
    const vorher = s.schreibvorgaenge.length;
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)]);
    expect(r.ok).toBe(true);
    expect(s.schreibvorgaenge).toHaveLength(vorher);
    expect(gespeichert(s.werte)).toHaveLength(1);
  });

  it('ergänzt einen Wechsel um ein neues Feld (Ausgleich) – der Wechsel bleibt einer', async () => {
    const { s, p } = aufbau();
    await verlaufSchreiben(p, modul, TERMIN, [w(2, 300)]);
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(2, 300, { ausgleich: -40 })]);
    expect(r.ok).toBe(true);
    expect(gespeichert(s.werte)).toEqual([w(2, 300, { ausgleich: -40 })]);
  });

  it('zwei Geräte legen gleichzeitig den ersten Wert an: beide Wechsel sind danach lesbar, nichts wird gelöscht', async () => {
    const { s, p } = aufbau();
    // Das andere Gerät ist zwischen unserem Lesen und unserem Anlegen schneller.
    s.vorher = (a) => {
      if (a.method === 'POST' && s.werte.length === 0) {
        s.werte.push(wertMit(100, [w(1, 0)]));
      }
    };
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(2, 300)]);
    expect(r.ok && r.wechsel.map((x) => x.stelle)).toEqual([1, 2]);
    expect(s.werte).toHaveLength(2);
    expect(s.schreibvorgaenge.every((x) => x.method !== 'DELETE')).toBe(true);
  });

  it('gibt es zwei Werte, wird in den mit der kleinsten ID geschrieben', async () => {
    const { s, p } = aufbau(true, [wertMit(105, [w(1, 0)]), wertMit(101, [w(1, 0)])]);
    await verlaufSchreiben(p, modul, TERMIN, [w(2, 300)]);
    expect(gespeichert([s.werte.find((x) => x.id === 101) as Wert]).map((x) => x.stelle)).toEqual([
      1, 2,
    ]);
    expect(gespeichert([s.werte.find((x) => x.id === 105) as Wert]).map((x) => x.stelle)).toEqual([
      1,
    ]);
  });

  it('ein anderer Termin im selben Speicher bleibt unberührt', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)], 999)]);
    await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)]);
    expect(gespeichert(s.werte, 999)).toEqual([w(1, 0)]);
    expect(gespeichert(s.werte, TERMIN)).toEqual([w(1, 0)]);
    expect(s.werte).toHaveLength(2);
  });

  it('vorübergehender Fehler beim Schreiben: nichts verloren, nichts überschrieben, später wiederholbar', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300)])]);
    s.schreibenWirft = new Fehler(504);
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(3, 600)]);
    expect(r).toEqual({ ok: false, grund: 'voruebergehend' });
    expect(gespeichert(s.werte).map((x) => x.stelle)).toEqual([1, 2]);
    s.schreibenWirft = null;
    expect((await verlaufSchreiben(p, modul, TERMIN, [w(3, 600)])).ok).toBe(true);
    expect(gespeichert(s.werte).map((x) => x.stelle)).toEqual([1, 2, 3]);
  });

  it('der Aufruf kam an, die Antwort ging verloren: Wiederholen verdoppelt nichts', async () => {
    const { s, p } = aufbau();
    s.schreibenWirft = new Fehler(null);
    s.trotzdemSchreiben = true;
    expect((await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)])).ok).toBe(false);
    s.schreibenWirft = null;
    expect((await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)])).ok).toBe(true);
    expect(gespeichert(s.werte)).toEqual([w(1, 0)]);
    expect(s.werte).toHaveLength(1);
  });

  it.each([
    [new Fehler(401), 'abgemeldet'],
    [new Fehler(403), 'kein-recht'],
  ] as const)('Schreibfehler %j → %s', async (fehler, grund) => {
    const { s, p } = aufbau();
    s.schreibenWirft = fehler;
    expect(await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)])).toEqual({ ok: false, grund });
  });

  it('Lesen vor dem Schreiben scheitert → es wird nichts geschrieben', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    s.lesenWirft = new Fehler(504);
    expect(await verlaufSchreiben(p, modul, TERMIN, [w(2, 5)])).toEqual({
      ok: false,
      grund: 'voruebergehend',
    });
    expect(s.schreibvorgaenge).toEqual([]);
  });

  it('ChurchTools verschluckt das Schreiben (201 ohne Folge): nicht angekommen – nach dem Nachlesen, nicht vorher', async () => {
    const { s, p } = aufbau();
    s.verschlucken = true;
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)]);
    expect(r).toEqual({ ok: false, grund: 'nicht-angekommen' });
    expect(s.schreibvorgaenge).toHaveLength(VERLAUF_VERSUCHE);
  });

  it('zwischen Schreiben und Nachlesen überschreibt jemand: noch einmal zusammenführen, dann ist es da', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    let einmal = true;
    s.vorher = (a) => {
      // Ein anderes Gerät ersetzt den Wert unmittelbar NACH unserem Schreiben (wir sehen es erst beim Nachlesen).
      if (a.method === 'PUT' && einmal) {
        einmal = false;
        queueMicrotask(() => {
          s.werte[0] = wertMit(100, [w(1, 0), w(9, 100)]);
        });
      }
    };
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(2, 300)]);
    expect(r.ok && r.wechsel.map((x) => x.stelle).sort()).toEqual([1, 2, 9]);
  });

  it('wird es zu groß, entfallen die Titel; passt es nie, wird NICHT geschrieben', async () => {
    const { s, p } = aufbau();
    const viele = Array.from({ length: 150 }, (_, i) => w((i % 3) + 1, i * 40));
    const lang = viele.map((x) => ({ ...x, titel: 'x'.repeat(50) }));
    expect((await verlaufSchreiben(p, modul, TERMIN, lang)).ok).toBe(true);
    expect(s.werte[0].value.length).toBeLessThanOrEqual(10_000);
    const { s: s2, p: p2 } = aufbau();
    const riesig = Array.from({ length: 2000 }, (_, i) => w(1, i));
    expect(await verlaufSchreiben(p2, modul, TERMIN, riesig)).toEqual({
      ok: false,
      grund: 'zu-gross',
    });
    expect(s2.schreibvorgaenge).toEqual([]);
  });

  it('Kategorie lässt sich nicht anlegen (nicht angekommen) → Fehler, kein Wert', async () => {
    const { s, k, p } = aufbau(false);
    k.anlegenVerschlucken = true;
    const r = await verlaufSchreiben(p, modul, TERMIN, [w(1, 0)]);
    expect(r.ok).toBe(false);
    expect(s.werte).toEqual([]);
  });
});

/** Was in den Werten des Termins an Markierungen steht (alle Werte zusammengeführt) – über den Leser, nicht von Hand. */
async function ausnahmenIm(p: VersionPort, termin = TERMIN): Promise<Ausnahme[]> {
  const r = await verlaufLesen(p, modul, termin);
  if (!r.ok) throw new Error(r.grund);
  return r.ausnahmen;
}

describe('Markierungen „nicht im Schnitt“ im Wert (A9)', () => {
  it('werden mit dem Verlauf abgelegt und wieder gelesen (über den Erzeuger)', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300)])]);
    const aus = ausnahmeSetzen([], liste[1].id, true, T0);
    const r = await verlaufSchreiben(p, modul, TERMIN, [], aus);
    expect(r).toMatchObject({ ok: true, ausnahmen: aus });
    expect(await ausnahmenIm(p)).toEqual(aus);
    // Die Wechsel sind dabei unangetastet
    expect(gespeichert(s.werte)).toEqual([w(1, 0), w(2, 300)]);
  });

  it('ein Wechsel, der danach geschrieben wird, verliert die Markierung nicht', async () => {
    const { p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    const aus = ausnahmeSetzen([], liste[0].id, true, T0);
    await verlaufSchreiben(p, modul, TERMIN, [], aus);
    await verlaufSchreiben(p, modul, TERMIN, [w(2, 300)]);
    expect(await ausnahmenIm(p)).toEqual(aus);
    const r = await verlaufLesen(p, modul, TERMIN);
    expect(r.ok && r.wechsel.map((x) => x.stelle)).toEqual([1, 2]);
  });

  it('zwei Geräte markieren verschiedene Punkte nacheinander: beide Markierungen bleiben', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    const a = ausnahmeSetzen([], liste[0].id, true, T0);
    const b = ausnahmeSetzen([], liste[1].id, true, T0 + 5);
    // Das andere Gerät hat seine Markierung schon abgelegt, unser Gerät weiß davon nichts (frisch gelesen wird beim Schreiben).
    s.werte[0] = { ...s.werte[0], value: verlaufText(TERMIN, [w(1, 0)], b) as string };
    expect((await verlaufSchreiben(p, modul, TERMIN, [], a)).ok).toBe(true);
    expect(ausgenommen(await ausnahmenIm(p)).punkte).toEqual(new Set([liste[0].id, liste[1].id]));
  });

  it('überschreibt ein anderes Gerät den Wert gleich nach unserem Schreiben, führen wir noch einmal zusammen', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    const a = ausnahmeSetzen([], liste[0].id, true, T0);
    const b = ausnahmeSetzen([], liste[1].id, true, T0 + 5);
    let einmal = true;
    s.vorher = (x) => {
      if (x.method === 'PUT' && einmal) {
        einmal = false;
        queueMicrotask(() => {
          s.werte[0] = { ...s.werte[0], value: verlaufText(TERMIN, [w(1, 0)], b) as string };
        });
      }
    };
    const r = await verlaufSchreiben(p, modul, TERMIN, [], a);
    expect(r.ok).toBe(true);
    expect(ausgenommen(await ausnahmenIm(p)).punkte).toEqual(new Set([liste[0].id, liste[1].id]));
  });

  it('die Rücknahme kommt durch – auch gegen ein Gerät, das noch die alte Markierung hat', async () => {
    const aus = ausnahmeSetzen([], liste[0].id, true, T0);
    const { p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    await verlaufSchreiben(p, modul, TERMIN, [], aus);
    const zurueck = ausnahmeSetzen(aus, liste[0].id, false, T0 + 1000);
    expect((await verlaufSchreiben(p, modul, TERMIN, [], zurueck)).ok).toBe(true);
    expect(ausgenommen(await ausnahmenIm(p)).punkte.size).toBe(0);
    // Das alte Gerät schreibt seine veraltete Markierung erneut – die Rücknahme bleibt neuer.
    await verlaufSchreiben(p, modul, TERMIN, [], aus);
    expect(ausgenommen(await ausnahmenIm(p)).punkte.size).toBe(0);
  });

  it('ist die Markierung schon da, wird nichts geschrieben', async () => {
    const aus = ausnahmeSetzen([], liste[0].id, true, T0);
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    await verlaufSchreiben(p, modul, TERMIN, [], aus);
    const n = s.schreibvorgaenge.length;
    expect((await verlaufSchreiben(p, modul, TERMIN, [], aus)).ok).toBe(true);
    expect(s.schreibvorgaenge).toHaveLength(n);
  });

  it('vorübergehender Fehler beim Markieren: nichts geht kaputt, später wiederholbar', async () => {
    const aus = ausnahmeSetzen([], liste[0].id, true, T0);
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300)])]);
    s.schreibenWirft = new Fehler(504);
    expect(await verlaufSchreiben(p, modul, TERMIN, [], aus)).toEqual({
      ok: false,
      grund: 'voruebergehend',
    });
    expect(await ausnahmenIm(p)).toEqual([]);
    expect(gespeichert(s.werte).map((x) => x.stelle)).toEqual([1, 2]);
    s.schreibenWirft = null;
    expect((await verlaufSchreiben(p, modul, TERMIN, [], aus)).ok).toBe(true);
  });

  it('ohne Recht (403) meldet es das – und lässt den Wert, wie er war', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    s.schreibenWirft = new Fehler(403);
    expect(
      await verlaufSchreiben(p, modul, TERMIN, [], ausnahmeSetzen([], liste[0].id, true, T0)),
    ).toEqual({ ok: false, grund: 'kein-recht' });
    expect(gespeichert(s.werte)).toEqual([w(1, 0)]);
  });

  it('Werte von vor L4-4 (ohne Markierungen) bleiben lesbar', async () => {
    const { p } = aufbau(true, [
      {
        id: 100,
        dataCategoryId: KAT,
        value: JSON.stringify({
          art: 'dienstplaner-live-verlauf',
          fassung: 1,
          terminId: TERMIN,
          wechsel: [{ s: 1, p: 100, t: 'A', z: T0 }],
        }),
      },
    ]);
    const r = await verlaufLesen(p, modul, TERMIN);
    expect(r).toMatchObject({ ok: true, ausnahmen: [], vorhanden: true });
  });

  it('eine beschädigte Markierung wird übersprungen, die anderen bleiben', async () => {
    const { p } = aufbau(true, [
      {
        id: 100,
        dataCategoryId: KAT,
        value: JSON.stringify({
          art: 'dienstplaner-live-verlauf',
          fassung: 1,
          terminId: TERMIN,
          wechsel: [],
          x: [{ p: 'x' }, { p: 101, z: 5, a: true }],
        }),
      },
    ]);
    expect(await ausnahmenIm(p)).toEqual([{ punkt: 101, zeit: 5, aus: true }]);
  });
});

describe('Nachgetragene Dauern im Wert (Alwin 21.12.2026)', () => {
  async function korrekturenIm(p: VersionPort, termin = TERMIN): Promise<Korrektur[]> {
    const r = await verlaufLesen(p, modul, termin);
    if (!r.ok) throw new Error('nicht gelesen');
    return r.korrekturen;
  }
  const B = liste[1].id;
  const C = liste[2].id;

  it('werden mit dem Schlüssel `k` abgelegt und wieder gelesen (über den Erzeuger)', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300), w(3, 301)])]);
    const k = korrekturSetzen([], B, 240, T0);
    const r = await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [k] });
    expect(r).toMatchObject({ ok: true, korrekturen: [k] });
    expect(await korrekturenIm(p)).toEqual([k]);
    expect(JSON.parse(s.werte[0].value)).toMatchObject({ k: [{ p: B, z: T0, s: 240 }] });
    // Die Wechsel bleiben, wie geklickt.
    expect(gespeichert(s.werte)).toEqual([w(1, 0), w(2, 300), w(3, 301)]);
  });

  it('ein Wechsel oder eine Markierung, die danach geschrieben werden, nehmen die Korrektur nicht mit', async () => {
    const { p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300)])]);
    const k = korrekturSetzen([], B, 240, T0);
    await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [k] });
    await verlaufSchreiben(p, modul, TERMIN, [w(3, 600)]);
    await verlaufSchreiben(p, modul, TERMIN, [], ausnahmeSetzen([], C, true, T0));
    expect(await korrekturenIm(p)).toEqual([k]);
  });

  it('zwei Geräte tragen verschiedene Punkte nach: beide bleiben', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    const b = korrekturSetzen([], B, 240, T0);
    const c = korrekturSetzen([], C, 120, T0 + 5);
    s.werte[0] = { ...s.werte[0], value: verlaufText(TERMIN, [w(1, 0)], [], [c]) as string };
    expect((await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [b] })).ok).toBe(true);
    expect(nachgetragen(await korrekturenIm(p))).toEqual(
      new Map([
        [B, 240],
        [C, 120],
      ]),
    );
  });

  it('überschreibt ein anderes Gerät den Wert gleich nach unserem Schreiben, führen wir noch einmal zusammen', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    const b = korrekturSetzen([], B, 240, T0);
    const c = korrekturSetzen([], C, 120, T0 + 5);
    let einmal = true;
    s.vorher = (x) => {
      if (x.method === 'PUT' && einmal) {
        einmal = false;
        queueMicrotask(() => {
          s.werte[0] = { ...s.werte[0], value: verlaufText(TERMIN, [w(1, 0)], [], [c]) as string };
        });
      }
    };
    expect((await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [b] })).ok).toBe(true);
    expect([...nachgetragen(await korrekturenIm(p)).keys()]).toEqual([B, C]);
  });

  it('die neuere Korrektur desselben Punkts gilt – die Rücknahme kommt auch gegen ein Gerät mit der alten durch', async () => {
    const { p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    const alt = korrekturSetzen([], B, 240, T0);
    await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [alt] });
    const zurueck = korrekturSetzen([alt], B, null, T0 - 9000); // Uhr dieses Geräts geht nach
    expect(zurueck.zeit).toBeGreaterThan(alt.zeit);
    await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [zurueck] });
    expect(nachgetragen(await korrekturenIm(p)).size).toBe(0);
    // Das alte Gerät schreibt seine veraltete Korrektur erneut – die Rücknahme bleibt.
    await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [alt] });
    expect(nachgetragen(await korrekturenIm(p)).size).toBe(0);
  });

  it('ist die Korrektur schon da, wird nichts geschrieben', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    const k = korrekturSetzen([], B, 240, T0);
    await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [k] });
    const n = s.schreibvorgaenge.length;
    expect((await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [k] })).ok).toBe(true);
    expect(s.schreibvorgaenge).toHaveLength(n);
  });

  it('vorübergehender Fehler: nichts geht kaputt, später wiederholbar', async () => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0), w(2, 300)])]);
    const k = korrekturSetzen([], B, 240, T0);
    s.schreibenWirft = new Fehler(504);
    expect(await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [k] })).toEqual({
      ok: false,
      grund: 'voruebergehend',
    });
    expect(await korrekturenIm(p)).toEqual([]);
    expect(gespeichert(s.werte).map((x) => x.stelle)).toEqual([1, 2]);
    s.schreibenWirft = null;
    expect((await verlaufSchreiben(p, modul, TERMIN, [], [], { korrekturen: [k] })).ok).toBe(true);
    expect(await korrekturenIm(p)).toEqual([k]);
  });

  it('Werte ohne Korrekturen bleiben lesbar; eine beschädigte wird übersprungen', async () => {
    const { p } = aufbau(true, [
      {
        id: 100,
        dataCategoryId: KAT,
        value: JSON.stringify({
          art: 'dienstplaner-live-verlauf',
          fassung: 1,
          terminId: TERMIN,
          wechsel: [],
          k: [{ p: 'x' }, { p: B, z: 5, s: -3 }, { p: C, z: 6, s: 90 }, { p: B, z: 7, s: null }],
        }),
      },
    ]);
    expect(await korrekturenIm(p)).toEqual([
      { punkt: B, zeit: 7, sek: null },
      { punkt: C, zeit: 6, sek: 90 },
    ]);
    const ohne = aufbau(true, [wertMit(100, [w(1, 0)])]);
    expect(await korrekturenIm(ohne.p)).toEqual([]);
  });

  it('verlaufAlleLesen bringt sie mit', async () => {
    const k = korrekturSetzen([], B, 240, T0);
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    s.werte[0] = { ...s.werte[0], value: verlaufText(TERMIN, [w(1, 0)], [], [k]) as string };
    const r = await verlaufAlleLesen(p, modul);
    expect(r.ok && r.termine.get(TERMIN)?.korrekturen).toEqual([k]);
  });
});

describe('Lied-Merkmal im Wert', () => {
  const MIT_LIED = liveListe(
    [
      {
        id: 1,
        title: 'Halleluja',
        type: 'song',
        duration: 300,
        song: { title: 'Halleluja', songId: 7, arrangementId: 8 },
      },
    ] as CtAgendaItem[],
    TERMIN,
  );

  it('wird abgelegt und gelesen (über den Erzeuger)', async () => {
    const wechsel = [wechselAus(MIT_LIED, 1, T0), wechselAus(MIT_LIED, 2, T0 + 300_000)];
    expect(wechselAus(MIT_LIED, 1, T0).lied).toBe(true);
    expect(wechselAusWert(wertMit(1, wechsel), TERMIN)).toEqual(wechsel);
  });

  const vieleLieder = (anzahl: number) =>
    Array.from({ length: anzahl }, (_, i) => ({
      ...wechselAus(MIT_LIED, 1, T0 + i * 1000),
      titel: 'x'.repeat(60),
    }));

  it('übersteht auch das Weglassen der Titel bei Überlänge – Liedname weg, Lied-ID bleibt, solange sie passt', () => {
    const text = verlaufText(TERMIN, vieleLieder(150)) as string;
    const gelesen = wechselAusWert({ id: 1, dataCategoryId: KAT, value: text }, TERMIN)!;
    expect(gelesen.every((x) => x.lied === true && x.titel === '')).toBe(true);
    expect(gelesen.every((x) => x.liedId === 7 && x.liedName === undefined)).toBe(true);
    expect(text).not.toContain('"gn"');
  });

  it('so viele Wechsel wie vor der Lied-ID: notfalls entfällt auch sie', () => {
    const text = verlaufText(TERMIN, vieleLieder(200)) as string;
    const gelesen = wechselAusWert({ id: 1, dataCategoryId: KAT, value: text }, TERMIN)!;
    expect(gelesen).toHaveLength(200);
    expect(gelesen.every((x) => x.lied === true && x.titel === '' && x.liedId === undefined)).toBe(
      true,
    );
    expect(text).not.toContain('"g"');
  });
});

describe('Zurücksetzen (reset) im Speicher', () => {
  it('wird mit dem Schlüssel `r` abgelegt und wieder gelesen (über den Erzeuger)', () => {
    const wechsel = [w(1, 0), resetWechsel([], null, standVon0(T0 + 1000), T0 + 1000)];
    expect(wechsel[1].reset).toBe(true);
    const text = verlaufText(TERMIN, wechsel) as string;
    expect(JSON.parse(text).wechsel[1]).toMatchObject({ s: 0, r: true });
    expect(JSON.parse(text).wechsel[0]).not.toHaveProperty('r');
    expect(wechselAusWert({ id: 1, dataCategoryId: KAT, value: text }, TERMIN)).toEqual(wechsel);
  });

  it('übersteht das Weglassen der Titel bei Überlänge', () => {
    const viele = [
      ...Array.from({ length: 200 }, (_, i) => ({ ...w(1, i), titel: 'x'.repeat(60) })),
      resetWechsel([], null, standVon0(T0 + 999_000), T0 + 999_000),
    ];
    const text = verlaufText(TERMIN, viele) as string;
    const gelesen = wechselAusWert({ id: 1, dataCategoryId: KAT, value: text }, TERMIN)!;
    expect(gelesen.filter((x) => x.reset === true)).toHaveLength(1);
  });

  it('geht beim Schreiben nicht verloren: ein Gerät ohne den Vermerk überschreibt ihn nicht', async () => {
    const reset = resetWechsel([], null, standVon0(T0 + 1000), T0 + 1000);
    const { s, p } = aufbau(true, [wertMit(1, [w(1, 0)])]);
    const r = await verlaufSchreiben(p, modul, TERMIN, [reset]);
    expect(r.ok && r.wechsel.some((x) => x.reset === true)).toBe(true);
    const ohneVermerk: Wechsel = { ...reset };
    delete ohneVermerk.reset;
    const r2 = await verlaufSchreiben(p, modul, TERMIN, [ohneVermerk]);
    expect(r2.ok && r2.wechsel.filter((x) => x.reset === true)).toHaveLength(1);
    expect(gespeichert(s.werte)).toContainEqual(reset);
  });
});

describe('verlaufAlleLesen – für den Schnitt', () => {
  it('liest alle Termine der Kategorie mit einem Lesen und führt je Termin zusammen', async () => {
    const { s, p } = aufbau(true, [
      wertMit(100, [w(1, 0)]),
      wertMit(101, [w(1, 0), w(2, 300)]),
      wertMit(102, [w(1, 5)], 999),
    ]);
    const r = await verlaufAlleLesen(p, modul);
    expect(r.ok && [...r.termine.keys()].sort()).toEqual([TERMIN, 999]);
    expect(r.ok && r.termine.get(TERMIN)?.wechsel.map((x) => x.stelle)).toEqual([1, 2]);
    expect(s.schreibvorgaenge).toEqual([]);
  });

  it('bringt die Markierungen mit', async () => {
    const aus = ausnahmeSetzen([], liste[0].id, true, T0);
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    s.werte[0] = { ...s.werte[0], value: verlaufText(TERMIN, [w(1, 0)], aus) as string };
    const r = await verlaufAlleLesen(p, modul);
    expect(r.ok && r.termine.get(TERMIN)?.ausnahmen).toEqual(aus);
  });

  it('keine Kategorie / kein Recht: leer, kein Fehler', async () => {
    const { p } = aufbau(false);
    expect(await verlaufAlleLesen(p, modul)).toEqual({ ok: true, termine: new Map() });
  });

  it.each([
    [new Fehler(401), 'abgemeldet'],
    [new Fehler(403), 'kein-recht'],
    [new Fehler(504), 'voruebergehend'],
  ] as const)('Lesefehler %j ist ein Fehler und kein „leer“', async (fehler, grund) => {
    const { s, p } = aufbau(true, [wertMit(100, [w(1, 0)])]);
    s.lesenWirft = fehler;
    expect(await verlaufAlleLesen(p, modul)).toEqual({ ok: false, grund });
  });

  it('der Schnitt aus dem Gelesenen entspricht dem aus den Erzeugern', async () => {
    const l = liste;
    const wechsel = [
      wechselAus(l, 1, T0),
      wechselAus(l, 2, T0 + 300_000),
      wechselAus(l, 4, T0 + 900_000),
    ];
    const { p } = aufbau(true, [wertMit(100, wechsel)]);
    const r = await verlaufAlleLesen(p, modul);
    expect(r.ok && schnittAus(r.termine.values())).toEqual(
      schnittAus([{ wechsel, ausnahmen: [] }]),
    );
  });
});

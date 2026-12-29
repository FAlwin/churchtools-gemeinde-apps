import { afterEach, describe, expect, it, vi } from 'vitest';
import { GRUENDE, nachbau, TZ } from '../absences/abwesenheiten.testutil';
import { laufMitWarten, OHNE_WARTEN, type Lauf } from '../ct/lauf';
import { importSchreiben, type ImportAuftrag, type SchreibAnschluss } from './csvImportSchreiben';
import type { CsvWert } from './csvImportWerte';
import { Fehler } from './einteilen.testutil';
import {
  eigeneAntwortenSchreiben,
  personenWertAus,
  type Antworten,
  type Fertig,
  type Vertretungen,
  type Zusage,
} from './verfuegbarkeit';
import { speicher } from './verfuegbarkeit.testutil';

/** CSV-Import, das Schreiben (Z4). Speicher und Abwesenheiten sind nachgebaut, Werte schreibt der echte Schreiber. */
const MODUL = 16;
const MUSIK = 40;
const TECHNIK = 41;
const HEUTE = '2026-11-18';
const ANNA = 46;
const BEN = 47;

const termin = (id: number) => ({
  id,
  tag: `2026-12-0${id}`,
  beginn: `2026-12-0${id}T09:00:00Z`,
  ende: `2026-12-0${id}T10:30:00Z`,
});
const auftrag = (
  personId: number,
  id: number,
  neu: CsvWert,
  gesehen: Zusage | null = null,
): ImportAuftrag => ({ personId, termin: termin(id), neu, gesehen });
const antwort = (id: number, a: Zusage, mehr: object = {}): Antworten => ({
  [id]: { a, tag: termin(id).tag, ...mehr },
});

function aufbau(o: Partial<SchreibAnschluss> = {}) {
  const sp = speicher();
  const ab = nachbau();
  const anschluss: SchreibAnschluss = {
    p: sp.port,
    abwesenheiten: ab.port,
    modul: MODUL,
    lesbar: [MUSIK, TECHNIK],
    bereit: [MUSIK, TECHNIK],
    ziel: MUSIK,
    zeitzone: TZ,
    heute: HEUTE,
    lauf: OHNE_WARTEN,
    ...o,
  };
  return {
    ...sp,
    ab,
    anschluss,
    /** Vorher Gespeichertes – danach zählen die Aufträge von vorn. */
    async vorher(
      kategorie: number,
      person: number,
      antworten: Antworten,
      vertretungen?: Vertretungen,
      fertig?: Fertig,
    ) {
      const k = [kategorie];
      await eigeneAntwortenSchreiben(sp.port, MODUL, k, person, antworten, HEUTE, vertretungen, fertig); // prettier-ignore
      sp.s.auftraege.length = 0;
    },
    los: (...auftraege: ImportAuftrag[]) => importSchreiben(anschluss, auftraege),
    wert: (kategorie: number, person: number) => {
      const w = sp.eigene(kategorie, person);
      return w.length ? personenWertAus(w[0]) : null;
    },
    posts: () => ab.aufrufe.filter((x) => x.startsWith('POST')),
  };
}
const kurz = (r: Awaited<ReturnType<typeof importSchreiben>>) =>
  r.map((e) => (e.ok ? 'ok' : e.grund));

afterEach(() => vi.useRealTimers());

describe('Ja und Vielleicht', () => {
  it('je Person ein Schreibvorgang mit allen Änderungen; andere Antworten bleiben', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    const r = await t.los(auftrag(ANNA, 2, 'ja'), auftrag(BEN, 2, 'ja'), auftrag(ANNA, 3, 'vielleicht')); // prettier-ignore
    expect(kurz(r)).toEqual(['ok', 'ok', 'ok']);
    expect(t.s.auftraege.map((a) => a.method)).toEqual(['PUT', 'POST']);
    expect(t.wert(MUSIK, ANNA)?.antworten).toEqual({
      ...antwort(1, 'ja'),
      ...antwort(2, 'ja'),
      ...antwort(3, 'vielleicht'),
    });
  });

  it('schreibt in die gewählte Ablage und in jede, in der die Person schon einen Wert hat', async () => {
    const t = aufbau();
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'));
    await t.los(auftrag(ANNA, 2, 'ja'), auftrag(BEN, 2, 'ja'));
    const soll = { ...antwort(1, 'ja'), ...antwort(2, 'ja') };
    expect(t.wert(MUSIK, ANNA)?.antworten).toEqual(soll);
    expect(t.wert(TECHNIK, ANNA)?.antworten).toEqual(soll);
    expect(t.wert(TECHNIK, BEN)).toBeNull();
  });

  it('Grundlage ist der neueste Stand – auch aus einer Ablage, die man nur sehen darf', async () => {
    const t = aufbau({ bereit: [MUSIK] });
    await t.vorher(MUSIK, ANNA, antwort(1, 'vielleicht'));
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'));
    await t.los(auftrag(ANNA, 2, 'ja'));
    expect(t.wert(MUSIK, ANNA)?.antworten).toEqual({ ...antwort(1, 'ja'), ...antwort(2, 'ja') });
    expect(new Set(t.s.auftraege.map((a) => a.kat))).toEqual(new Set([MUSIK]));
  });

  it('eine Ablage nicht lesbar: für niemanden etwas, auch keine Abwesenheit', async () => {
    for (const status of [403, 503]) {
      const t = aufbau();
      t.s.lesenWirft.set(TECHNIK, new Fehler(status));
      const r = await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'nein'));
      const grund = status === 403 ? 'kein-recht' : 'voruebergehend';
      expect(kurz(r)).toEqual([grund, grund]);
      expect([t.s.auftraege, t.posts()]).toEqual([[], []]);
    }
  });

  it('die gewählte Ablage ist nicht bereit: nichts wird geschrieben', async () => {
    const t = aufbau({ bereit: [TECHNIK] });
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'nein')))).toEqual([
      'kein-recht',
      'kein-recht',
    ]);
    expect([t.s.auftraege, t.ab.aufrufe]).toEqual([[], []]);
  });

  it('Notiz und „nur bestimmte Dienste“ bleiben, wenn sich die Antwort ändert', async () => {
    const t = aufbau();
    const mehr = { notiz: 'nur bis 12 Uhr', dienste: [9] };
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja', mehr));
    await t.los(auftrag(ANNA, 1, 'vielleicht', 'ja'));
    expect(t.wert(MUSIK, ANNA)?.antworten).toEqual(antwort(1, 'vielleicht', mehr));
  });

  const vertretungen: Vertretungen = {
    '3:9': { dienst: 9, gefragt: [BEN], seit: '2026-11-17T08:00:00Z', tag: '2026-12-03', name: 'Anna Test', gefragtNamen: ['Ben Test'] }, // prettier-ignore
  };
  const FERTIG: Fertig = { abfrage: '2026-11-17T08:00:00Z' };

  it('Vertretungen bleiben, auch wenn nur die andere Ablage sie kennt', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'), vertretungen);
    await t.los(auftrag(ANNA, 2, 'ja'));
    for (const k of [MUSIK, TECHNIK]) expect(t.wert(k, ANNA)?.vertretungen).toEqual(vertretungen);
  });

  it('„Fertig“ bleibt, auch wenn nur die andere Ablage es kennt', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'), undefined, FERTIG);
    await t.los(auftrag(ANNA, 2, 'ja'));
    for (const k of [MUSIK, TECHNIK]) expect(t.wert(k, ANNA)?.fertig).toEqual(FERTIG);
  });

  it('seit der Vorschau geändert: bleibt stehen und wird gemeldet, der Rest geht durch', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, { ...antwort(1, 'vielleicht'), ...antwort(3, 'ja') });
    const r = await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'ja'), auftrag(ANNA, 3, 'nein'));
    expect(kurz(r)).toEqual(['geaendert', 'ok', 'geaendert']);
    expect(t.wert(MUSIK, ANNA)?.antworten).toMatchObject({ '1': { a: 'vielleicht' } });
    expect(t.posts()).toEqual([]);
  });

  it('steht inzwischen schon genau so da: erledigt, ohne zu schreiben', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja')))).toEqual(['ok']);
    expect(t.s.auftraege).toEqual([]);
  });

  it('nur in einer von zwei Ablagen angekommen: kein Erfolg, aber „teilweise“', async () => {
    const t = aufbau();
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'));
    t.s.schreibenWirft.set(TECHNIK, new Fehler(503));
    expect(await t.los(auftrag(ANNA, 2, 'ja'))).toMatchObject([
      { ok: false, grund: 'voruebergehend', teilweise: true },
    ]);
  });

  it('ChurchTools sagt OK und schreibt nichts: kein Erfolg', async () => {
    const t = aufbau();
    t.s.verschlucken.add(MUSIK);
    expect(await t.los(auftrag(ANNA, 1, 'ja'))).toMatchObject([
      { ok: false, grund: 'nicht-angekommen' },
    ]);
  });
});

describe('„Kann nicht“ wird eine Abwesenheit', () => {
  it('mit Zeitfenster und dem vorgewählten Grund, die alte Antwort fällt weg', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, { ...antwort(1, 'ja'), ...antwort(2, 'ja') });
    expect(kurz(await t.los(auftrag(ANNA, 1, 'nein', 'ja')))).toEqual(['ok']);
    const [d] = [...t.ab.daten.values()];
    expect(d.personId).toBe(ANNA);
    expect(d.a).toMatchObject({
      startTime: '2026-12-01T09:00:00Z',
      endTime: '2026-12-01T10:29:00Z',
      absenceReason: GRUENDE[0],
    });
    expect(t.wert(MUSIK, ANNA)?.antworten).toEqual(antwort(2, 'ja'));
  });

  it('ohne bekanntes Ende ganztägig', async () => {
    const t = aufbau();
    const a = auftrag(ANNA, 1, 'nein');
    await t.los({ ...a, termin: { ...a.termin, ende: a.termin.beginn } });
    expect([...t.ab.daten.values()][0].a).toMatchObject({
      startDate: '2026-12-01',
      startTime: null,
    });
  });

  it('kein Recht (403): gemeldet, das Ja bleibt, der Rest läuft weiter', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    t.ab.port.anlegen = () => Promise.reject(new Fehler(403));
    const r = await t.los(auftrag(ANNA, 1, 'nein', 'ja'), auftrag(ANNA, 2, 'ja'), auftrag(BEN, 1, 'ja')); // prettier-ignore
    expect(kurz(r)).toEqual(['kein-recht', 'ok', 'ok']);
    expect(t.wert(MUSIK, ANNA)?.antworten).toEqual({ ...antwort(1, 'ja'), ...antwort(2, 'ja') });
  });

  it('gemeldet, aber nicht da: „unklar“, das Ja bleibt', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    t.ab.port.anlegen = () =>
      Promise.resolve({ data: { id: 999, startDate: '2026-12-01', endDate: '2026-12-01' } });
    expect(kurz(await t.los(auftrag(ANNA, 1, 'nein', 'ja')))).toEqual(['unklar']);
    expect(t.wert(MUSIK, ANNA)?.antworten).toEqual(antwort(1, 'ja'));
  });

  it('Antwort verloren, aber angelegt: nachgelesen, einmal geschickt', async () => {
    const t = aufbau();
    const echt = t.ab.port.anlegen;
    t.ab.port.anlegen = async (p, r) => {
      await echt(p, r);
      throw new Fehler(504);
    };
    expect(kurz(await t.los(auftrag(ANNA, 1, 'nein')))).toEqual(['ok']);
    expect(t.posts()).toHaveLength(1);
  });

  it('„unklar“ wird nicht wiederholt, auch nicht mit Warten', async () => {
    vi.useFakeTimers();
    const t = aufbau({ lauf: wartend() });
    let mal = 0;
    t.ab.port.anlegen = () => {
      mal++;
      return Promise.reject(new Fehler(504));
    };
    const r = t.los(auftrag(ANNA, 1, 'nein'));
    await vi.runAllTimersAsync();
    expect([kurz(await r), mal]).toEqual([['unklar'], 1]);
  });

  it('Gründe der Gemeinde nicht lesbar: nur „Kann nicht“ fällt aus', async () => {
    const t = aufbau();
    t.ab.port.stammdaten = () => Promise.reject(new Fehler(503));
    expect(kurz(await t.los(auftrag(ANNA, 1, 'nein'), auftrag(ANNA, 2, 'ja')))).toEqual([
      'grund-fehlt',
      'ok',
    ]);
    expect(t.posts()).toEqual([]);
  });

  it('die alte Antwort lässt sich nicht entfernen: Die Abwesenheit steht, das wird gesagt', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    t.s.schreibenWirft.set(MUSIK, new Fehler(503));
    expect(await t.los(auftrag(ANNA, 1, 'nein', 'ja'))).toMatchObject([
      { ok: true, alteAntwortBleibt: true },
    ]);
  });
});

const wartend = (signal = new AbortController().signal): Lauf =>
  laufMitWarten({
    signal,
    einordnen: () => ({ art: 'stoerung' }),
    bremsRest: () => 0,
    onPause: () => {},
    onFortschritt: () => {},
  });

describe('Reihenfolge und Abbruch', () => {
  it('vorübergehend bei einer Person: die nächste geht durch', async () => {
    const t = aufbau();
    t.s.schreibenWirft.set(MUSIK, new Fehler(503));
    const jetzt = t.port.jetzt;
    let person = 0;
    t.port.jetzt = () => {
      if (++person === 2) t.s.schreibenWirft.clear();
      return jetzt();
    };
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja'), auftrag(BEN, 1, 'ja')))).toEqual([
      'voruebergehend',
      'ok',
    ]);
  });

  it('abgemeldet beim Schreiben, beim Lesen und beim Eintragen: Der Rest wird nicht mehr versucht', async () => {
    const beimSchreiben = aufbau();
    beimSchreiben.s.schreibenWirft.set(MUSIK, new Fehler(401));
    const beimLesen = aufbau();
    beimLesen.s.lesenWirft.set(MUSIK, new Fehler(401));
    for (const t of [beimSchreiben, beimLesen]) {
      const r = await t.los(auftrag(ANNA, 1, 'ja'), auftrag(BEN, 1, 'ja'), auftrag(BEN, 2, 'ja'));
      expect(kurz(r)).toEqual(['abgemeldet', 'abgebrochen', 'abgebrochen']);
      expect(t.s.auftraege.length).toBeLessThanOrEqual(1);
    }
    const t = aufbau();
    t.ab.port.anlegen = () => Promise.reject(new Fehler(401));
    const r = await t.los(auftrag(ANNA, 1, 'nein'), auftrag(ANNA, 2, 'ja'), auftrag(BEN, 1, 'ja'));
    expect(kurz(r)).toEqual(['abgemeldet', 'abgebrochen', 'abgebrochen']);
    expect(t.s.auftraege).toEqual([]);
  });

  it('kurze Störung beim Lesen: wartet und schreibt dann', async () => {
    vi.useFakeTimers();
    const t = aufbau({ lauf: wartend() });
    t.s.lesenWirft.set(MUSIK, new Fehler(503));
    const r = t.los(auftrag(ANNA, 1, 'ja'));
    await vi.advanceTimersByTimeAsync(100);
    expect(t.s.auftraege).toEqual([]);
    t.s.lesenWirft.clear();
    await vi.runAllTimersAsync();
    expect(kurz(await r)).toEqual(['ok']);
  });

  it('angehalten: Was schon da ist, zählt, der Rest wird nicht mehr versucht', async () => {
    const halt = new AbortController();
    const t = aufbau({ lauf: wartend(halt.signal) });
    t.s.nachSchreiben = () => halt.abort();
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja'), auftrag(BEN, 1, 'ja')))).toEqual([
      'ok',
      'angehalten',
    ]);
  });

  it('angehalten beim Eintragen: Die begonnene Abwesenheit wird nachgelesen, danach kommt nichts mehr', async () => {
    const halt = new AbortController();
    const t = aufbau({ lauf: wartend(halt.signal) });
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    const echt = t.ab.port.anlegen;
    t.ab.port.anlegen = (p, r) => {
      halt.abort();
      return echt(p, r);
    };
    const r = await t.los(auftrag(ANNA, 1, 'nein', 'ja'), auftrag(ANNA, 2, 'nein'), auftrag(ANNA, 3, 'ja')); // prettier-ignore
    expect(kurz(r)).toEqual(['ok', 'angehalten', 'angehalten']);
    expect(r[0]).toMatchObject({ alteAntwortBleibt: true });
    expect([t.posts().length, t.s.auftraege]).toEqual([1, []]);
  });
});

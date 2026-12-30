import { afterEach, describe, expect, it, vi } from 'vitest';
import { GRUENDE, nachbau, TZ } from '../absences/abwesenheiten.testutil';
import { laufMitWarten, OHNE_WARTEN, type Lauf } from '../ct/lauf';
import { importSchreiben, type ImportAuftrag, type SchreibAnschluss } from './csvImportSchreiben';
import type { CsvWert } from './csvImportWerte';
import { Fehler } from './einteilen.testutil';
import {
  eigeneAntwortenLesen,
  eigeneAntwortenSchreiben,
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
    /** Was für die Person gilt, gelesen wie sie selbst es liest. */
    async gilt(person: number, ...kategorien: number[]) {
      const k = kategorien.length ? kategorien : [MUSIK, TECHNIK];
      const r = await eigeneAntwortenLesen(sp.port, MODUL, k, person);
      return r.ok ? r.wert : null;
    },
    /** Sie speichert selbst – mit ihrem ganzen Stand, wie die Seite „Verfügbarkeit“. */
    selbst: (kategorien: number[], person: number, antworten: Antworten) =>
      eigeneAntwortenSchreiben(sp.port, MODUL, kategorien, person, antworten, HEUTE),
    posts: () => ab.aufrufe.filter((x) => x.startsWith('POST')),
  };
}
const kurz = (r: Awaited<ReturnType<typeof importSchreiben>>) =>
  r.map((e) => (e.ok ? 'ok' : e.grund));

afterEach(() => vi.useRealTimers());

describe('Ja und Vielleicht', () => {
  it('je Person ein Schreibaufruf mit allen Änderungen; ihren eigenen Wert fasst er nicht an', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    const eigener = t.eigene(MUSIK, ANNA);
    const r = await t.los(auftrag(ANNA, 2, 'ja'), auftrag(BEN, 2, 'ja'), auftrag(ANNA, 3, 'vielleicht')); // prettier-ignore
    expect(kurz(r)).toEqual(['ok', 'ok', 'ok']);
    expect(t.s.auftraege.map((a) => [a.method, a.kat])).toEqual([
      ['POST', MUSIK],
      ['POST', MUSIK],
    ]);
    expect(t.eigene(MUSIK, ANNA)).toEqual(eigener);
    expect((await t.gilt(ANNA))?.antworten).toEqual({
      ...antwort(1, 'ja'),
      ...antwort(2, 'ja'),
      ...antwort(3, 'vielleicht'),
    });
  });

  it('Grundlage ist der neueste Stand – auch aus einer anderen Ablage als der gewählten', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'vielleicht'));
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'));
    expect(kurz(await t.los(auftrag(ANNA, 1, 'vielleicht', 'ja')))).toEqual(['ok']);
    expect((await t.gilt(ANNA))?.antworten).toEqual(antwort(1, 'vielleicht'));
  });

  it('Abrufe: jede Ablage einmal, danach je Person nur die gewählte und die, in denen sie steht', async () => {
    const t = aufbau();
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'));
    const gelesen: string[] = [];
    const echt = t.port.daten;
    t.port.daten = (pfad) => {
      gelesen.push(/categories\/(\d+)/.exec(pfad)![1]);
      return echt(pfad);
    };
    await t.los(auftrag(BEN, 2, 'ja'));
    expect(gelesen).toEqual(['40', '41', '40', '40', '40']);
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

  it('in die gewählte Ablage darf man nicht schreiben: nichts passiert', async () => {
    const t = aufbau({ ziel: null });
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'nein')))).toEqual([
      'kein-recht',
      'kein-recht',
    ]);
    expect([t.s.auftraege, t.ab.aufrufe]).toEqual([[], []]);
  });

  it('Notiz, „nur bestimmte Dienste“, Vertretungen und „Fertig“ bleiben', async () => {
    const t = aufbau();
    const mehr = { notiz: 'nur bis 12 Uhr', dienste: [9] };
    const vertretungen: Vertretungen = {
      '3:9': { dienst: 9, gefragt: [BEN], seit: '2026-11-17T08:00:00Z', tag: '2026-12-03', name: 'Anna Test', gefragtNamen: ['Ben Test'] }, // prettier-ignore
    };
    const fertig: Fertig = { abfrage: '2026-11-17T08:00:00Z' };
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja', mehr), vertretungen, fertig);
    await t.los({ ...auftrag(ANNA, 1, 'vielleicht', 'ja'), gesehenDienste: [9] });
    expect(await t.gilt(ANNA)).toMatchObject({
      antworten: antwort(1, 'vielleicht', mehr),
      vertretungen,
      fertig,
    });
  });

  it('seit der Vorschau geändert: bleibt stehen und wird gemeldet, der Rest geht durch', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, { ...antwort(1, 'vielleicht'), ...antwort(3, 'ja') });
    const r = await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'ja'), auftrag(ANNA, 3, 'nein'));
    expect(kurz(r)).toEqual(['geaendert', 'ok', 'geaendert']);
    expect((await t.gilt(ANNA))?.antworten).toMatchObject({ '1': { a: 'vielleicht' } });
    expect(t.posts()).toEqual([]);
  });

  it('seit der Vorschau auf bestimmte Dienste beschränkt: gemeldet, nicht „erledigt“', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, { ...antwort(1, 'ja', { dienste: [9] }), ...antwort(2, 'ja') });
    const r = await t.los(auftrag(ANNA, 1, 'ja', 'ja'), auftrag(ANNA, 2, 'vielleicht', 'ja'));
    expect(kurz(r)).toEqual(['geaendert', 'ok']);
  });

  it('steht inzwischen schon genau so da: erledigt, ohne zu schreiben', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja')))).toEqual(['ok']);
    expect(t.s.auftraege).toEqual([]);
  });

  it('zweimal dieselbe Datei: beim zweiten Mal steht schon alles da', async () => {
    const t = aufbau();
    await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'nein'));
    t.s.auftraege.length = 0;
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'nein')))).toEqual([
      'ok',
      'ok',
    ]);
    expect([t.s.auftraege, t.posts().length]).toEqual([[], 1]);
  });

  it('Zeitüberschreitung, aber angekommen: übernommen, einmal geschickt', async () => {
    const t = aufbau();
    t.s.schreibenWirft.set(MUSIK, new Fehler(504));
    t.s.trotzdemSchreiben = true;
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja')))).toEqual(['ok']);
    expect(t.s.auftraege).toHaveLength(1);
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
    expect((await t.gilt(ANNA))?.antworten).toEqual(antwort(2, 'ja'));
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
    expect((await t.gilt(ANNA))?.antworten).toEqual({ ...antwort(1, 'ja'), ...antwort(2, 'ja') });
  });

  it('gemeldet, aber nicht da: „unklar“, das Ja bleibt', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    t.ab.port.anlegen = () =>
      Promise.resolve({ data: { id: 999, startDate: '2026-12-01', endDate: '2026-12-01' } });
    expect(kurz(await t.los(auftrag(ANNA, 1, 'nein', 'ja')))).toEqual(['unklar']);
    expect((await t.gilt(ANNA))?.antworten).toEqual(antwort(1, 'ja'));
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

  it('ist sie entfernt, steht das nicht da', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    expect((await t.los(auftrag(ANNA, 1, 'nein', 'ja')))[0]).not.toHaveProperty(
      'alteAntwortBleibt',
    );
  });
});

describe('Nie eine Antwort verlieren', () => {
  it('die Person hat Antworten in einer Ablage, die der Planer nicht sieht: Sie bleiben', async () => {
    const t = aufbau({ lesbar: [MUSIK] });
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja', { notiz: 'gern' }));
    expect(kurz(await t.los(auftrag(ANNA, 2, 'ja')))).toEqual(['ok']);
    expect((await t.gilt(ANNA))?.antworten).toEqual({
      ...antwort(1, 'ja', { notiz: 'gern' }),
      ...antwort(2, 'ja'),
    });
  });

  it('zwei Planer nacheinander, jeder sieht nur seine Ablage: Beides gilt', async () => {
    const t = aufbau({ lesbar: [MUSIK] });
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    await t.los(auftrag(ANNA, 2, 'ja'));
    await importSchreiben({ ...t.anschluss, lesbar: [TECHNIK], ziel: TECHNIK }, [
      auftrag(ANNA, 3, 'vielleicht'),
    ]);
    expect((await t.gilt(ANNA))?.antworten).toEqual({
      ...antwort(1, 'ja'),
      ...antwort(2, 'ja'),
      ...antwort(3, 'vielleicht'),
    });
  });

  it('die Person speichert zwischen Lesen und Schreiben: Ihr Stand gilt, gemeldet als „geändert“', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    const echt = t.ab.port.liste;
    t.ab.port.liste = async (...x) => {
      t.ab.port.liste = echt;
      await t.selbst([MUSIK], ANNA, { ...antwort(1, 'ja'), ...antwort(3, 'ja') });
      return echt(...x);
    };
    const r = await t.los(auftrag(ANNA, 1, 'vielleicht', 'ja'), auftrag(ANNA, 2, 'ja'));
    expect(kurz(r)).toEqual(['geaendert', 'geaendert']);
    expect((await t.gilt(ANNA))?.antworten).toEqual({ ...antwort(1, 'ja'), ...antwort(3, 'ja') });
  });

  it('… oder zwischen Schreiben und Nachlesen', async () => {
    const t = aufbau();
    t.s.nachSchreiben = () => {
      t.s.nachSchreiben = null;
      const value = JSON.stringify({ art: 'dienstplaner-verfuegbarkeit', fassung: 1, person: ANNA, antworten: {}, stand: '2026-11-18T21:00:00.000Z' }); // prettier-ignore
      t.s.werte.push({ id: 900, dataCategoryId: MUSIK, value });
    };
    expect(kurz(await t.los(auftrag(ANNA, 1, 'ja')))).toEqual(['geaendert']);
  });

  it('ihre Uhr geht vor: Der Import gilt trotzdem, und ihr nächstes Speichern gewinnt wieder', async () => {
    const t = aufbau();
    const jetzt = t.port.jetzt;
    // Ohne Millisekunden: als Text verglichen gälte 23:00:00.001Z als älter.
    t.port.jetzt = () => '2026-11-18T23:00:00Z';
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    t.port.jetzt = jetzt;
    expect(kurz(await t.los(auftrag(ANNA, 1, 'vielleicht', 'ja')))).toEqual(['ok']);
    await t.selbst([MUSIK], ANNA, antwort(1, 'ja'));
    expect((await t.gilt(ANNA))?.antworten).toEqual(antwort(1, 'ja'));
  });

  it('danach zieht sie alles zurück: Nichts taucht wieder auf', async () => {
    const t = aufbau();
    await t.vorher(TECHNIK, ANNA, antwort(1, 'ja'));
    await t.los(auftrag(ANNA, 2, 'ja'));
    await t.selbst([MUSIK, TECHNIK], ANNA, {});
    for (const k of [[MUSIK], [TECHNIK], [MUSIK, TECHNIK]])
      expect((await t.gilt(ANNA, ...k))?.antworten).toEqual({});
  });
});

describe('Abwesenheiten seit der Vorschau', () => {
  const urlaub = { startDate: '2026-12-01', endDate: '2026-12-02', startTime: null, endTime: null, comment: '', absenceReason: GRUENDE[1] }; // prettier-ignore

  it('Ja und Vielleicht werden gemeldet statt geschrieben, andere Termine gehen durch', async () => {
    const t = aufbau();
    t.ab.lege(ANNA, urlaub);
    const r = await t.los(auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'vielleicht'), auftrag(ANNA, 3, 'ja')); // prettier-ignore
    expect(kurz(r)).toEqual(['geaendert', 'geaendert', 'ok']);
    expect((await t.gilt(ANNA))?.antworten).toEqual(antwort(3, 'ja'));
  });

  it('„Kann nicht“ ist schon erledigt: keine zweite, das alte Ja fällt weg', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    t.ab.lege(ANNA, urlaub);
    expect(await t.los(auftrag(ANNA, 1, 'nein', 'ja'))).toEqual([
      { auftrag: auftrag(ANNA, 1, 'nein', 'ja'), ok: true },
    ]);
    expect([t.posts(), (await t.gilt(ANNA))?.antworten]).toEqual([[], {}]);
  });

  it('ein Ja, das erst seit der Vorschau da ist, wird dabei nicht entfernt', async () => {
    const t = aufbau();
    await t.vorher(MUSIK, ANNA, antwort(1, 'ja'));
    t.ab.lege(ANNA, urlaub);
    expect(await t.los(auftrag(ANNA, 1, 'nein'))).toMatchObject([
      { ok: true, alteAntwortBleibt: true },
    ]);
    expect((await t.gilt(ANNA))?.antworten).toEqual(antwort(1, 'ja'));
  });

  it('ein Abruf je Person für alle ihre Termine', async () => {
    const t = aufbau();
    await t.los(auftrag(ANNA, 3, 'ja'), auftrag(ANNA, 1, 'ja'), auftrag(ANNA, 2, 'ja'));
    expect(t.ab.aufrufe).toEqual([`GET ${ANNA} 2026-12-01..2026-12-04`]);
  });

  it('nicht zu sehen (403): weiter ohne diese Prüfung; gerade nicht lesbar: für die Person nichts', async () => {
    for (const [status, soll] of [
      [403, ['ok', 'ok']],
      [503, ['voruebergehend', 'ok']],
      [401, ['abgemeldet', 'abgebrochen']],
    ] as const) {
      const t = aufbau();
      const echt = t.ab.port.liste;
      t.ab.port.liste = (p, von, bis) =>
        p === ANNA ? Promise.reject(new Fehler(status)) : echt(p, von, bis);
      expect(kurz(await t.los(auftrag(ANNA, 1, 'ja'), auftrag(BEN, 1, 'ja')))).toEqual(soll);
    }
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
    for (const [t, erster] of [
      [beimSchreiben, 'abgemeldet'],
      [beimLesen, 'abgebrochen'],
    ] as const) {
      const r = await t.los(auftrag(ANNA, 1, 'ja'), auftrag(BEN, 1, 'ja'), auftrag(BEN, 2, 'ja'));
      expect(kurz(r)).toEqual([erster, 'abgebrochen', 'abgebrochen']);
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
    // Für die nächste Person wird nicht einmal mehr gelesen.
    expect(t.ab.aufrufe.filter((x) => x.includes(String(BEN)))).toEqual([]);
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

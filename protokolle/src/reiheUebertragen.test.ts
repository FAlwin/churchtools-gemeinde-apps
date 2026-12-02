import { describe, expect, it } from 'vitest';
import {
  INFOS_NICHT_ANGEKOMMEN,
  infosSpeichern,
  type TerminInfosPort,
} from '@shared/ct/terminInfos';
import { ablaufAnlegen } from '@shared/ct/ablaufAnlegen';
import { serieSetzen, type CtSchreiber } from '@shared/ct/schreibKern';
import type { CtAgenda } from '@shared/ct/typen';
import {
  abschnitt,
  neueThemenreihe,
  neueZeile,
  serieVorschau,
  vorschau,
  type ReiheZeile,
  type Themenreihe,
} from '@shared/protokolle/themenreihe';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import type { FrischesEvent } from '@ui/ct/terminInfosPort';
import {
  ladeEventLagen,
  uebertragen,
  zusammenfassung,
  type Auftrag,
  type EventErgebnis,
  type UebertragenPort,
} from './reiheUebertragen';

const zeile = (id: string, datum: string, eventId: number | null, thema = id): ReiheZeile => ({
  ...neueZeile(id, datum),
  eventId,
  thema,
});
// Die bisherigen Tests prüfen die Infos: ohne Predigtserie, damit sie keinen Ablauf berühren.
const reihe = neueThemenreihe({
  id: 'r',
  gruppe: 5,
  name: 'Jona',
  predigtserie: false,
  zeilen: [
    zeile('a', '2027-01-13', 10),
    zeile('b', '2027-01-20', 11),
    zeile('c', '2027-01-27', 12),
    zeile('d', '2027-02-03', null),
  ],
  von: 1,
  am: 'x',
});

/** Ein nachgestelltes ChurchTools mit Events – nur `/events/{id}`; protokolliert Lesen und Schreiben der Reihe nach. */
function nachbau(
  events: Record<number, FrischesEvent>,
  /** Die Abläufe in ChurchTools – wer fehlt, hat keinen (404). */
  ablaeufe: Record<number, Partial<CtAgenda>> = {},
) {
  const log: string[] = [];
  const agendas: Record<number, CtAgenda | undefined> = {};
  for (const [id, a] of Object.entries(ablaeufe)) {
    agendas[Number(id)] = { items: [], series: null, isLocked: false, ...a };
  }
  /** Was nach `PUT …/agenda` mit `series` ankam – nie ein `null` (das löschte eine Serie). */
  const serienGeschrieben: { id: number; series: unknown }[] = [];
  const agendaLesefehler = new Map<number, unknown>();
  const anlegenFehler = new Map<number, unknown>();
  const serieFehlerBeiSchreiben = new Map<number, unknown>();
  /** Antwortet 200, übernimmt aber nichts. */
  const stumm = new Set<number>();
  const stummAnlegen = new Set<number>();
  const ct: Record<number, FrischesEvent> = structuredClone(events);
  const fehlerBeiSchreiben = new Map<number, unknown>();
  const fehlerBeiLesen = new Map<number, unknown>();
  const dazwischen = new Map<number, string>();
  const infosPort: TerminInfosPort = {
    termin: async (id) => {
      log.push(`lies ${id}`);
      if (dazwischen.has(id)) ct[id] = { ...ct[id], description: dazwischen.get(id) };
      dazwischen.delete(id);
      return ct[id];
    },
    schreibe: async (pfad, auftrag) => {
      const id = Number(pfad.split('/').pop());
      log.push(`schreibe ${id}`);
      // Veraltetes `PUT` gibt es bei ChurchTools nicht mehr (#1239); `PATCH` ändert nur den Text.
      expect(auftrag.method).toBe('PATCH');
      expect(Object.keys(auftrag.json as object)).toEqual(['description']);
      if (fehlerBeiSchreiben.has(id)) throw fehlerBeiSchreiben.get(id);
      ct[id] = {
        ...ct[id],
        description: (auftrag.json as { description: string | null }).description,
      };
      return null;
    },
    fehler: (status, meldung) =>
      meldung === INFOS_NICHT_ANGEKOMMEN
        ? new NichtUebernommen('die Infos')
        : new ApiError(status, meldung),
  };
  // Wie viele Aufrufe gleichzeitig laufen – ChurchTools bremst (429), darum immer nur einer.
  let laeuft = 0;
  let hoechstens = 0;
  const einzeln = async <T>(f: () => Promise<T>): Promise<T> => {
    hoechstens = Math.max(hoechstens, ++laeuft);
    try {
      await Promise.resolve();
      return await f();
    } finally {
      laeuft--;
    }
  };
  // Ein nachgestelltes ChurchTools für den Ablauf – dahinter laufen die ECHTEN Funktionen `ablaufAnlegen` und `serieSetzen`,
  // damit Nachlesen, 409 und „abgeschlossen“ (403 → 423) nicht nur gegen eigene Attrappen geprüft werden.
  const schreiber: CtSchreiber = {
    agenda: async (id) => {
      log.push(`agenda ${id}`);
      if (agendaLesefehler.has(id)) throw agendaLesefehler.get(id);
      const a = agendas[id];
      if (!a) throw new ApiError(404, 'Ablauf nicht gefunden');
      return structuredClone(a);
    },
    song: () => Promise.reject(new Error('nicht gebraucht')),
    vorlage: () => Promise.reject(new Error('nicht gebraucht')),
    schreibe: async (pfad, auftrag) => {
      const m = /^\/events\/(\d+)\/agenda(?:\?template_id=(\d+))?$/.exec(pfad);
      if (!m || auftrag.method !== 'PUT') throw new Error(`unerwartet: ${auftrag.method} ${pfad}`);
      const id = Number(m[1]);
      const json = auftrag.json as { series?: unknown; calendarId?: number };
      if (m[2]) {
        log.push(`anlegen ${id} vorlage ${m[2]}`);
        if (anlegenFehler.has(id)) throw anlegenFehler.get(id);
        if (!stummAnlegen.has(id)) agendas[id] = { items: [], series: null, isLocked: false };
        return null;
      }
      log.push(`serie ${id}`);
      serienGeschrieben.push({ id, series: json.series });
      if (serieFehlerBeiSchreiben.has(id)) throw serieFehlerBeiSchreiben.get(id);
      const a = agendas[id];
      // Wie ChurchTools: ein abgeschlossener Ablauf lehnt wie ein fehlendes Recht ab (403, gleiche Meldung).
      if (a?.isLocked) throw new ApiError(403, auftrag.verweigert);
      if (a && !stumm.has(id)) a.series = (json.series as string | null) ?? null;
      return null;
    },
    fehler: (status, meldung) => new ApiError(status, meldung),
  };
  const port: UebertragenPort = {
    event: (id) =>
      einzeln(async () => {
        log.push(`event ${id}`);
        if (fehlerBeiLesen.has(id)) throw fehlerBeiLesen.get(id);
        return ct[id];
      }),
    speichern: (id, neu, gesehen) => einzeln(() => infosSpeichern(infosPort, id, neu, gesehen)),
    agenda: (id) => einzeln(() => schreiber.agenda(id)),
    ablaufAnlegen: (id, kalender, vorlage) =>
      einzeln(() => ablaufAnlegen(schreiber, id, kalender, { art: 'vorlage', vorlageId: vorlage })),
    serieSetzen: (id, text) => einzeln(() => serieSetzen(schreiber, id, text)),
    vorlagen: () => Promise.resolve([]),
  };
  return {
    ct,
    agendas,
    serienGeschrieben,
    agendaLesefehler,
    anlegenFehler,
    serieFehlerBeiSchreiben,
    stumm,
    stummAnlegen,
    log,
    port,
    fehlerBeiSchreiben,
    fehlerBeiLesen,
    dazwischen,
    gleichzeitig: () => hoechstens,
  };
}

const EVENT = (
  kalender: number,
  description = '',
  extra: Partial<FrischesEvent> = {},
): FrischesEvent => ({
  name: 'Jugendabend',
  startDate: '2027-01-13T18:30:00Z',
  description,
  calendar: { domainIdentifier: String(kalender) },
  ...extra,
});

const RECHTE = { kalender: [4], ablaufKalender: [4], ich: 1 };

/** Aufträge so, wie das Fenster sie baut: aus `vorschau` und `serieVorschau` über die frisch gelesenen Lagen (die Erzeuger, keine Literale). */
async function auftraegeAus(
  n: ReturnType<typeof nachbau>,
  r: Themenreihe = reihe,
  optionen: { vorlage?: number | null; rechte?: typeof RECHTE } = {},
) {
  const lagen = await ladeEventLagen(n.port, r, optionen.rechte ?? RECHTE);
  const vor = r.zeilen.map((z, i) => {
    const zu = z.eventId === null ? undefined : lagen.get(z.eventId);
    return {
      z,
      v: vorschau(r, i, zu?.lage ?? null),
      sv: serieVorschau(r, i, zu?.serie ?? null),
      zu,
    };
  });
  const auftraege: Auftrag[] = vor.flatMap(({ z, v, sv, zu }) => {
    if (z.eventId === null) return [];
    const infos = v.art === 'neu' || v.art === 'geaendert';
    const vorlage = optionen.vorlage ?? null;
    const serie =
      sv !== null &&
      (sv.art === 'neu' || sv.art === 'ersetzt' || (sv.art === 'ohneAblauf' && vorlage !== null));
    if (!infos && !serie) return [];
    return [
      {
        eventId: z.eventId,
        ...(infos ? { infos: { neuerText: v.neuerText!, gesehen: v.alterText! } } : {}),
        ...(serie && sv
          ? {
              serie: {
                name: sv.name,
                kalenderId: zu?.serie?.kalenderId ?? null,
                vorlageId: sv.art === 'ohneAblauf' ? vorlage : null,
              },
            }
          : {}),
      },
    ];
  });
  return { lagen, vor, auftraege };
}

describe('ladeEventLagen', () => {
  it('liest jedes Event frisch, nacheinander und je Event nur einmal', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) });
    await ladeEventLagen(
      n.port,
      { zeilen: [...reihe.zeilen, zeile('e', '2027-02-10', 10)], predigtserie: false },
      RECHTE,
    );
    expect(n.log).toEqual(['event 10', 'event 11', 'event 12']);
    expect(n.gleichzeitig()).toBe(1);
  });

  it('leitet das Recht aus Kalender und Termin-Admins des frischen Events ab', async () => {
    const n = nachbau({
      10: EVENT(4),
      11: EVENT(9),
      12: EVENT(9, '', { adminIds: [1] }),
    });
    const lagen = await ladeEventLagen(n.port, reihe, RECHTE);
    expect(lagen.get(10)?.lage?.darf).toBe(true);
    expect(lagen.get(11)?.lage?.darf).toBe(false);
    expect(lagen.get(12)?.lage?.darf).toBe(true);
    expect(lagen.get(10)).toMatchObject({ name: 'Jugendabend', startDate: '2027-01-13T18:30:00Z' });
  });

  it('ein Recht ohne Aufzählung (null = alle Kalender) gilt für jedes Event', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(9), 12: EVENT(77) });
    const lagen = await ladeEventLagen(n.port, reihe, {
      kalender: null,
      ablaufKalender: null,
      ich: 1,
    });
    expect([10, 11, 12].map((id) => lagen.get(id)?.lage?.darf)).toEqual([true, true, true]);
    const keins = await ladeEventLagen(n.port, reihe, { kalender: [], ablaufKalender: [], ich: 1 });
    expect([10, 11, 12].map((id) => keins.get(id)?.lage?.darf)).toEqual([false, false, false]);
  });

  it('ein nicht lesbares Event (503) ist „nicht gelesen“ – nicht „aktuell“; die anderen werden gelesen', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) });
    n.fehlerBeiLesen.set(11, new ApiError(503, 'x'));
    const lagen = await ladeEventLagen(n.port, reihe, RECHTE);
    expect(lagen.get(11)).toMatchObject({ lage: null });
    expect(lagen.get(11)?.fehler).toMatch(/antwortet gerade nicht/);
    expect(lagen.get(10)?.lage).not.toBeNull();
    expect(lagen.get(12)?.lage).not.toBeNull();
  });
});

describe('uebertragen', () => {
  it('schreibt nacheinander und liest danach nach; der Handtext im Event bleibt', async () => {
    const n = nachbau({ 10: EVENT(4, 'Treffpunkt 19 Uhr'), 11: EVENT(4), 12: EVENT(4) });
    const { auftraege, vor } = await auftraegeAus(n);
    expect(vor.map((x) => x.v.art)).toEqual(['neu', 'neu', 'neu', 'ohneEvent']);
    n.log.length = 0;
    const r = await uebertragen(n.port, auftraege);
    expect([...r.values()].map((x) => x.infos?.art)).toEqual(['ok', 'ok', 'ok']);
    // je Event: lesen, schreiben, nachlesen – und das nächste erst danach
    expect(n.log).toEqual([
      'lies 10',
      'schreibe 10',
      'lies 10',
      'lies 11',
      'schreibe 11',
      'lies 11',
      'lies 12',
      'schreibe 12',
      'lies 12',
    ]);
    expect(n.gleichzeitig()).toBe(1);
    expect(n.ct[10].description).toBe(`Treffpunkt 19 Uhr\n\n${abschnitt(reihe, 0)}`);
    expect(n.ct[11].description).toBe(abschnitt(reihe, 1));
  });

  it('ein Konflikt bei einem Event bricht die anderen nicht ab und überschreibt nichts', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4, 'alt'), 12: EVENT(4) });
    const { auftraege } = await auftraegeAus(n);
    n.dazwischen.set(11, 'inzwischen von Hand geändert');
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.infos?.art).toBe('ok');
    expect(r.get(11)?.infos?.art).toBe('konflikt');
    expect(r.get(12)?.infos?.art).toBe('ok');
    expect(n.ct[11].description).toBe('inzwischen von Hand geändert');
    expect(n.log.filter((x) => x === 'schreibe 11')).toHaveLength(0);
  });

  it('ein 403 bei einem Event bricht die anderen nicht ab', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) });
    const { auftraege } = await auftraegeAus(n);
    n.fehlerBeiSchreiben.set(10, new ApiError(403, 'verboten'));
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.infos?.art).toBe('verweigert');
    expect(r.get(11)?.infos?.art).toBe('ok');
    expect(r.get(12)?.infos?.art).toBe('ok');
  });

  it('ein vorübergehender Fehler (504, Netz) heißt „nicht übertragen, noch einmal“ – nichts zerstört, die anderen laufen', async () => {
    const n = nachbau({ 10: EVENT(4, 'Hand'), 11: EVENT(4), 12: EVENT(4) });
    const { auftraege } = await auftraegeAus(n);
    n.fehlerBeiSchreiben.set(10, new ApiError(504, 'zu langsam'));
    n.fehlerBeiSchreiben.set(11, new TypeError('Failed to fetch'));
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.infos).toMatchObject({ art: 'fehler' });
    expect((r.get(10)?.infos as { meldung: string }).meldung).toMatch(/antwortet gerade nicht/);
    expect(r.get(11)?.infos?.art).toBe('fehler');
    expect(r.get(12)?.infos?.art).toBe('ok');
    expect(n.ct[10].description).toBe('Hand');
  });

  it('ChurchTools meldet Erfolg, übernimmt den Text aber nicht: nichtUebernommen – die anderen laufen', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) });
    const { auftraege } = await auftraegeAus(n);
    const echt = n.port.speichern;
    n.port.speichern = (id, neu, gesehen) => {
      if (id !== 10) return echt(id, neu, gesehen);
      // 200, aber nichts gespeichert – das Nachlesen deckt es auf
      const stumm: TerminInfosPort = {
        termin: async () => n.ct[10],
        schreibe: async () => null,
        fehler: (s, m) =>
          m === INFOS_NICHT_ANGEKOMMEN ? new NichtUebernommen('die Infos') : new ApiError(s, m),
      };
      return infosSpeichern(stumm, id, neu, gesehen);
    };
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.infos?.art).toBe('nichtUebernommen');
    expect(r.get(12)?.infos?.art).toBe('ok');
  });

  it('meldet den Fortschritt je Event in der Reihenfolge der Aufträge', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) });
    const { auftraege } = await auftraegeAus(n);
    const gesehen: number[] = [];
    await uebertragen(n.port, auftraege, (id) => gesehen.push(id));
    expect(gesehen).toEqual([10, 11, 12]);
  });
});

describe('Vorschau über die frischen Lagen', () => {
  it('ohne Recht kein Auftrag; ein Event ohne Änderung ebenso', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(9), 12: EVENT(4, abschnitt(reihe, 2)) });
    const { vor, auftraege } = await auftraegeAus(n);
    expect(vor.map((x) => x.v.art)).toEqual(['neu', 'keinRecht', 'aktuell', 'ohneEvent']);
    expect(auftraege.map((a) => a.eventId)).toEqual([10]);
  });
});

// ── Predigtserie (Scheibe 4) ────────────────────────────────────────────────────────────────────────────────

/** Dieselbe Reihe, aber mit „Name als Predigtserie setzen“ – Events 10, 11, 12. */
const serienReihe = (extra: Partial<Themenreihe> = {}): Themenreihe => ({
  ...reihe,
  predigtserie: true,
  ...extra,
});

describe('ladeEventLagen: der Ablauf (Scheibe 4)', () => {
  it('Häkchen aus: kein einziger Aufruf am Ablauf – nicht einmal ein Lesen', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) }, { 10: {}, 11: {}, 12: {} });
    const lagen = await ladeEventLagen(n.port, reihe, RECHTE);
    expect(n.log.filter((l) => /agenda|anlegen|serie/.test(l))).toEqual([]);
    expect(lagen.get(10)?.serie).toBeUndefined();
  });

  it('Häkchen an: je Event erst das Event, dann der Ablauf – nacheinander', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) }, { 10: {}, 11: {}, 12: {} });
    await ladeEventLagen(n.port, serienReihe(), RECHTE);
    expect(n.log).toEqual([
      'event 10',
      'agenda 10',
      'event 11',
      'agenda 11',
      'event 12',
      'agenda 12',
    ]);
    expect(n.gleichzeitig()).toBe(1);
  });

  it('liest Serie, Sperre und „kein Ablauf“ (404); ein anderer Fehler ist „nicht gelesen“ – nie „kein Ablauf“', async () => {
    const n = nachbau(
      { 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) },
      { 10: { series: 'Advent 2026' }, 11: { isLocked: true } },
    );
    n.agendaLesefehler.set(12, new ApiError(503, 'gebremst'));
    const lagen = await ladeEventLagen(n.port, serienReihe(), RECHTE);
    expect(lagen.get(10)?.serie?.ablauf).toEqual({
      art: 'da',
      serie: 'Advent 2026',
      gesperrt: false,
    });
    expect(lagen.get(11)?.serie?.ablauf).toEqual({ art: 'da', serie: null, gesperrt: true });
    expect(lagen.get(12)?.serie?.ablauf).toEqual({ art: 'nichtGelesen' });
    n.agendaLesefehler.set(12, new ApiError(404, 'weg'));
    const ohne = await ladeEventLagen(n.port, serienReihe(), RECHTE);
    expect(ohne.get(12)?.serie?.ablauf).toEqual({ art: 'keiner' });
    expect(lagen.get(10)?.serie).toMatchObject({ darf: true, kalenderId: 4 });
  });

  it('„Ablauf bearbeiten“ ist ein eigenes Recht: ohne es wird der Ablauf nicht einmal gelesen – die Infos bleiben davon unberührt', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(9), 12: EVENT(4) }, { 10: {}, 11: {}, 12: {} });
    const lagen = await ladeEventLagen(n.port, serienReihe(), {
      kalender: [4, 9],
      ablaufKalender: [4],
      ich: 1,
    });
    expect(lagen.get(11)?.serie?.darf).toBe(false);
    expect(lagen.get(11)?.lage?.darf).toBe(true);
    expect(n.log).not.toContain('agenda 11');
    // umgekehrt: Infos nicht, Ablauf schon
    const umgekehrt = await ladeEventLagen(n.port, serienReihe(), {
      kalender: [],
      ablaufKalender: [4],
      ich: 1,
    });
    expect(umgekehrt.get(10)?.lage?.darf).toBe(false);
    expect(umgekehrt.get(10)?.serie?.darf).toBe(true);
  });

  it('ein Recht ohne Aufzählung (null) gilt für alle Kalender; ein Termin-Admin darf auch ohne „edit agenda“', async () => {
    const n = nachbau({ 10: EVENT(77), 11: EVENT(9, '', { adminIds: [1] }), 12: EVENT(9) }, {});
    const alle = await ladeEventLagen(n.port, serienReihe(), {
      kalender: [],
      ablaufKalender: null,
      ich: 1,
    });
    expect([10, 11, 12].map((id) => alle.get(id)?.serie?.darf)).toEqual([true, true, true]);
    const nur = await ladeEventLagen(n.port, serienReihe(), {
      kalender: [],
      ablaufKalender: [4],
      ich: 1,
    });
    expect([10, 11, 12].map((id) => nur.get(id)?.serie?.darf)).toEqual([false, true, false]);
  });

  it('ein Event, das sich nicht lesen lässt, bekommt keinen Ablauf-Aufruf', async () => {
    const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) }, { 10: {}, 11: {}, 12: {} });
    n.fehlerBeiLesen.set(11, new ApiError(503, 'x'));
    const lagen = await ladeEventLagen(n.port, serienReihe(), RECHTE);
    expect(lagen.get(11)).toMatchObject({ lage: null });
    expect(lagen.get(11)?.serie).toBeUndefined();
    expect(n.log).not.toContain('agenda 11');
  });
});

describe('uebertragen: die Predigtserie (Scheibe 4)', () => {
  const eventsDreiMal = () => ({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) });
  const ids = (n: ReturnType<typeof nachbau>) => n.serienGeschrieben.map((x) => x.id);
  const nieNull = (n: ReturnType<typeof nachbau>) =>
    expect(n.serienGeschrieben.filter((x) => x.series === null || x.series === '')).toEqual([]);

  it('je Event in dieser Reihenfolge – Infos, Ablauf anlegen, Serie, Nachlesen – und das nächste erst danach, nie parallel', async () => {
    // 10: Ablauf da (neu) · 11: kein Ablauf (aus der Vorlage 5001) · 12: andere Serie (ersetzt)
    const n = nachbau(eventsDreiMal(), { 10: {}, 12: { series: 'Advent 2026' } });
    const r = serienReihe();
    const { vor, auftraege } = await auftraegeAus(n, r, { vorlage: 5001 });
    expect(vor.map((x) => x.sv?.art ?? null)).toEqual(['neu', 'ohneAblauf', 'ersetzt', null]);
    n.log.length = 0;
    const ergebnis = await uebertragen(n.port, auftraege);
    expect(n.log).toEqual([
      // Event 10
      'lies 10',
      'schreibe 10',
      'lies 10',
      'serie 10',
      'agenda 10',
      // Event 11: der Ablauf wird erst angelegt (liest vorher und nachher), dann die Serie
      'lies 11',
      'schreibe 11',
      'lies 11',
      'agenda 11',
      'anlegen 11 vorlage 5001',
      'agenda 11',
      'serie 11',
      'agenda 11',
      // Event 12
      'lies 12',
      'schreibe 12',
      'lies 12',
      'serie 12',
      'agenda 12',
    ]);
    expect(n.gleichzeitig()).toBe(1);
    expect(n.agendas[10]?.series).toBe('Jona');
    expect(n.agendas[11]?.series).toBe('Jona');
    expect(n.agendas[12]?.series).toBe('Jona');
    expect(
      [...ergebnis.values()].map((e) => [e.infos?.art, e.ablaufAngelegt, e.serie?.art]),
    ).toEqual([
      ['ok', false, 'ok'],
      ['ok', true, 'ok'],
      ['ok', false, 'ok'],
    ]);
    expect(zusammenfassung(ergebnis.values())).toBe(
      '1 Ablauf angelegt, 3 Predigtserien gesetzt, 3 Infos übertragen',
    );
    nieNull(n);
  });

  it('Nachlesen ist Pflicht: ChurchTools antwortet 200, die gelesene Serie ist aber anders → nicht „gesetzt“', async () => {
    const n = nachbau(eventsDreiMal(), { 10: {}, 11: {}, 12: {} });
    n.stumm.add(10);
    const { auftraege } = await auftraegeAus(n, serienReihe());
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.serie).toMatchObject({ art: 'nichtUebernommen' });
    expect(r.get(10)?.serie?.art).not.toBe('ok');
    expect(r.get(11)?.serie?.art).toBe('ok');
    expect(zusammenfassung(r.values())).toMatch(/1 Predigtserie nicht gesetzt/);
  });

  it('Nachlesen scheitert (503) → „nicht (sicher) gesetzt“, nicht „ok“ – und es wird nichts wiederholt', async () => {
    const n = nachbau(eventsDreiMal(), { 10: {}, 11: {}, 12: {} });
    const { auftraege } = await auftraegeAus(n, serienReihe());
    // ab jetzt scheitert das Lesen von 10
    n.agendaLesefehler.set(10, new ApiError(503, 'gebremst'));
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.serie?.art).toBe('fehler');
    expect(ids(n).filter((x) => x === 10)).toEqual([10]);
    expect(r.get(11)?.serie?.art).toBe('ok');
  });

  it('ein abgeschlossener Ablauf wird gar nicht erst beauftragt – kein PUT', async () => {
    const n = nachbau(eventsDreiMal(), { 10: { isLocked: true }, 11: {}, 12: {} });
    const { vor, auftraege } = await auftraegeAus(n, serienReihe());
    expect(vor[0].sv?.art).toBe('abgeschlossen');
    // Die Infos von Event 10 gehen trotzdem – nur die Serie nicht.
    expect(auftraege.map((a) => [a.eventId, a.infos !== undefined, a.serie !== undefined])).toEqual(
      [
        [10, true, false],
        [11, true, true],
        [12, true, true],
      ],
    );
    await uebertragen(n.port, auftraege);
    expect(ids(n)).toEqual([11, 12]);
    expect(n.agendas[10]?.series).toBeNull();
  });

  it('wird der Ablauf erst nach dem Lesen abgeschlossen: ChurchTools lehnt ab (403) → „abgeschlossen“, die anderen laufen', async () => {
    const n = nachbau(eventsDreiMal(), { 10: {}, 11: {}, 12: {} });
    const { auftraege } = await auftraegeAus(n, serienReihe());
    n.agendas[10]!.isLocked = true;
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.serie?.art).toBe('abgeschlossen');
    expect(r.get(11)?.serie?.art).toBe('ok');
    expect(r.get(12)?.serie?.art).toBe('ok');
  });

  it('403 beim Schreiben der Serie → „verweigert“ (kein Recht); die Infos des Events sind davon getrennt', async () => {
    const n = nachbau(eventsDreiMal(), { 10: {}, 11: {}, 12: {} });
    const { auftraege } = await auftraegeAus(n, serienReihe());
    n.serieFehlerBeiSchreiben.set(10, new ApiError(403, 'verboten'));
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)).toMatchObject({ infos: { art: 'ok' }, serie: { art: 'verweigert' } });
    expect(r.get(11)?.serie?.art).toBe('ok');
  });

  it('vorübergehende Fehler (504, Netz) zerstören nichts: „nicht gesetzt“, die Serie davor bleibt, die anderen laufen', async () => {
    const n = nachbau(eventsDreiMal(), { 10: { series: 'Advent 2026' }, 11: {}, 12: {} });
    const { auftraege } = await auftraegeAus(n, serienReihe());
    n.serieFehlerBeiSchreiben.set(10, new ApiError(504, 'zu langsam'));
    n.serieFehlerBeiSchreiben.set(11, new TypeError('Failed to fetch'));
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(10)?.serie?.art).toBe('fehler');
    expect(r.get(11)?.serie?.art).toBe('fehler');
    expect(r.get(12)?.serie?.art).toBe('ok');
    expect(n.agendas[10]?.series).toBe('Advent 2026');
    nieNull(n);
  });

  it('ein Konflikt bei den Infos hält die Serie desselben Events nicht auf', async () => {
    const n = nachbau(
      { 10: EVENT(4), 11: EVENT(4, 'alt'), 12: EVENT(4) },
      { 10: {}, 11: {}, 12: {} },
    );
    const { auftraege } = await auftraegeAus(n, serienReihe());
    n.dazwischen.set(11, 'inzwischen von Hand geändert');
    const r = await uebertragen(n.port, auftraege);
    expect(r.get(11)).toMatchObject({ infos: { art: 'konflikt' }, serie: { art: 'ok' } });
    expect(n.agendas[11]?.series).toBe('Jona');
  });

  it('nur die Serie hat zu tun (Infos aktuell): es wird nur sie geschrieben – kein Infos-Aufruf', async () => {
    const n = nachbau(
      {
        10: EVENT(4, abschnitt(reihe, 0)),
        11: EVENT(4, abschnitt(reihe, 1)),
        12: EVENT(4, abschnitt(reihe, 2)),
      },
      { 10: {}, 11: { series: 'Jona' }, 12: {} },
    );
    const { vor, auftraege } = await auftraegeAus(n, serienReihe());
    expect(vor.map((x) => x.v.art)).toEqual(['aktuell', 'aktuell', 'aktuell', 'ohneEvent']);
    expect(auftraege.map((a) => [a.eventId, a.infos === undefined])).toEqual([
      [10, true],
      [12, true],
    ]);
    n.log.length = 0;
    await uebertragen(n.port, auftraege);
    expect(n.log.filter((l) => l.startsWith('schreibe'))).toEqual([]);
    expect(ids(n)).toEqual([10, 12]);
  });

  describe('Ablauf anlegen', () => {
    it('gibt es inzwischen einen (409): nichts angelegt, keine Serie gesetzt – „schonAblauf“', async () => {
      const n = nachbau(eventsDreiMal(), { 12: {} });
      const { auftraege } = await auftraegeAus(n, serienReihe(), { vorlage: 5001 });
      // zwischen Lesen und Anlegen legt jemand in ChurchTools den Ablauf selbst an – mit eigener Serie
      n.agendas[10] = { items: [], series: 'Handarbeit', isLocked: false };
      const r = await uebertragen(n.port, auftraege);
      expect(r.get(10)?.serie).toEqual({ art: 'schonAblauf' });
      expect(r.get(10)?.ablaufAngelegt).toBe(false);
      expect(n.log.filter((l) => l === 'anlegen 10 vorlage 5001')).toEqual([]);
      expect(ids(n)).not.toContain(10);
      expect(n.agendas[10]?.series).toBe('Handarbeit');
    });

    it('403 beim Anlegen → „verweigert“, keine Serie', async () => {
      const n = nachbau(eventsDreiMal(), {});
      const { auftraege } = await auftraegeAus(n, serienReihe(), { vorlage: 5001 });
      n.anlegenFehler.set(10, new ApiError(403, 'verboten'));
      const r = await uebertragen(n.port, auftraege);
      expect(r.get(10)?.serie?.art).toBe('verweigert');
      expect(ids(n)).not.toContain(10);
      expect(r.get(11)?.serie?.art).toBe('ok');
    });

    it('ChurchTools meldet „angelegt“, beim Nachlesen ist keiner da → „nichtUebernommen“, keine Serie, nur EIN Versuch', async () => {
      const n = nachbau(eventsDreiMal(), {});
      const { auftraege } = await auftraegeAus(n, serienReihe(), { vorlage: 5001 });
      n.stummAnlegen.add(10);
      const r = await uebertragen(n.port, auftraege);
      expect(r.get(10)?.serie?.art).toBe('nichtUebernommen');
      expect(r.get(10)?.ablaufAngelegt).toBe(false);
      expect(n.log.filter((l) => l === 'anlegen 10 vorlage 5001')).toHaveLength(1);
      expect(ids(n)).not.toContain(10);
    });

    it('ein vorübergehender Fehler beim Anlegen (504) ist unklar: kein zweiter Anlege-Aufruf, keine Serie, Hinweis zum Prüfen', async () => {
      const n = nachbau(eventsDreiMal(), {});
      const { auftraege } = await auftraegeAus(n, serienReihe(), { vorlage: 5001 });
      n.anlegenFehler.set(10, new ApiError(504, 'zu langsam'));
      const r = await uebertragen(n.port, auftraege);
      expect(r.get(10)?.serie).toMatchObject({ art: 'fehler' });
      expect((r.get(10)?.serie as { meldung: string }).meldung).toMatch(
        /Ob der Ablauf angelegt wurde/,
      );
      expect(n.log.filter((l) => l === 'anlegen 10 vorlage 5001')).toHaveLength(1);
      expect(ids(n)).not.toContain(10);
    });

    it('unbekannter Kalender des Events: es wird kein Ablauf angelegt', async () => {
      const n = nachbau({ 10: EVENT(4), 11: EVENT(4), 12: EVENT(4) }, {});
      const r = await uebertragen(n.port, [
        { eventId: 10, serie: { name: 'Jona', kalenderId: null, vorlageId: 5001 } },
      ]);
      expect(r.get(10)?.serie?.art).toBe('fehler');
      expect(n.log).toEqual([]);
    });

    it('„Keinen Ablauf anlegen“ (keine Vorlage gewählt): kein Auftrag für die Serie – kein Anlegen, kein PUT; Infos gehen trotzdem', async () => {
      const n = nachbau(eventsDreiMal(), {});
      const { vor, auftraege } = await auftraegeAus(n, serienReihe(), { vorlage: null });
      expect(vor.map((x) => x.sv?.art ?? null)).toEqual([
        'ohneAblauf',
        'ohneAblauf',
        'ohneAblauf',
        null,
      ]);
      expect(auftraege.every((a) => a.serie === undefined && a.infos !== undefined)).toBe(true);
      await uebertragen(n.port, auftraege);
      expect(n.log.filter((l) => /^(anlegen|serie)/.test(l))).toEqual([]);
      expect(n.ct[10].description).toBe(abschnitt(reihe, 0));
    });
  });

  describe('Schutz vor dem Löschen der Serie', () => {
    it('ein leerer Name wird nie geschrieben (`serieSetzen` machte daraus „Serie entfernen“)', async () => {
      const n = nachbau(eventsDreiMal(), { 10: { series: 'Advent 2026' } });
      const r = await uebertragen(n.port, [
        { eventId: 10, serie: { name: '   ', kalenderId: 4, vorlageId: null } },
      ]);
      expect(r.get(10)?.serie?.art).toBe('fehler');
      expect(n.serienGeschrieben).toEqual([]);
      expect(n.agendas[10]?.series).toBe('Advent 2026');
    });

    it('ein Name über 100 Zeichen wird nicht geschrieben (ChurchTools lehnte mit 400 ab)', async () => {
      const n = nachbau(eventsDreiMal(), { 10: {} });
      const r = await uebertragen(n.port, [
        { eventId: 10, serie: { name: 'x'.repeat(101), kalenderId: 4, vorlageId: null } },
      ]);
      expect(r.get(10)?.serie?.art).toBe('fehler');
      expect(n.serienGeschrieben).toEqual([]);
    });

    it('über alle Wege: in keinem Lauf kommt ein `series: null` an', async () => {
      const n = nachbau(eventsDreiMal(), { 10: {}, 12: { series: 'Advent 2026' } });
      const { auftraege } = await auftraegeAus(n, serienReihe(), { vorlage: 5001 });
      await uebertragen(n.port, auftraege);
      expect(n.serienGeschrieben.length).toBeGreaterThan(0);
      nieNull(n);
    });
  });

  it('Häkchen aus: nichts an Abläufen – kein Lesen, kein Anlegen, kein PUT; eine bestehende Serie bleibt stehen', async () => {
    const n = nachbau(eventsDreiMal(), { 10: { series: 'Advent 2026' } });
    const { auftraege } = await auftraegeAus(n, reihe, { vorlage: 5001 });
    await uebertragen(n.port, auftraege);
    expect(n.log.filter((l) => /agenda|anlegen|serie/.test(l))).toEqual([]);
    expect(n.agendas[10]?.series).toBe('Advent 2026');
  });

  it('meldet den Fortschritt je Event', async () => {
    const n = nachbau(eventsDreiMal(), { 10: {}, 11: {}, 12: {} });
    const { auftraege } = await auftraegeAus(n, serienReihe());
    const gesehen: [number, boolean][] = [];
    await uebertragen(n.port, auftraege, (id, e) => gesehen.push([id, e.serie?.art === 'ok']));
    expect(gesehen).toEqual([
      [10, true],
      [11, true],
      [12, true],
    ]);
  });
});

describe('zusammenfassung', () => {
  const e = (x: Partial<EventErgebnis>): EventErgebnis => ({
    infos: null,
    ablaufAngelegt: false,
    serie: null,
    ...x,
  });
  it('zählt Abläufe, Serien und Infos – und was nicht ging', () => {
    expect(
      zusammenfassung([
        e({ infos: { art: 'ok' }, serie: { art: 'ok' }, ablaufAngelegt: true }),
        e({ infos: { art: 'konflikt' }, serie: { art: 'verweigert' } }),
        e({ serie: { art: 'ok' } }),
      ]),
    ).toBe(
      '1 Ablauf angelegt, 2 Predigtserien gesetzt, 1 Infos übertragen, 1 Predigtserie nicht gesetzt, 1 Infos nicht übertragen',
    );
  });
  it('einzeln und leer', () => {
    expect(zusammenfassung([e({ serie: { art: 'ok' } })])).toBe('1 Predigtserie gesetzt');
    expect(zusammenfassung([])).toBe('');
  });
});

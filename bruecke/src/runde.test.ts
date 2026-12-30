/**
 * Tests der Abgleichsrunde (A17-2c-1) gegen nachgebaute Gegenstellen: ChurchTools (Termine, Ablauf, Live-Stand), die Ablage
 * mit dem echten `ablageZugang` und ein ProPresenter, das beim `PUT` jedem Eintrag eine neue UUID gibt (§8). Soll-Listen und
 * Werte entstehen über die echten Erzeuger in `shared/propresenter`.
 */
import type { AltAnfragePort } from '@shared/ct/altSchnittstelle';
import type { ModulPort, Wert } from '@shared/ct/modulDaten';
import type { CtAgenda, CtAgendaItem, CtEvent } from '@shared/ct/typen';
import {
  auftragText,
  merkVon,
  rechnerListe,
  type Auftrag,
  type Rechner,
} from '@shared/propresenter/ablage';
import { ARRANGEMENTS, BIBLIOTHEKEN, lied, punkt } from '@shared/propresenter/testdaten.testutil';
import { spiegelAus, spiegelText, type Spiegel } from '@shared/propresenter/spiegel';
import type { PpEintrag } from '@shared/propresenter/typen';
import { describe, expect, it, vi } from 'vitest';
import { ablageZugang } from './ablage';
import { CtFehler } from '@shared/ct/ctVerbindung';
import { PpFehler, type PpVerbindung } from './pp';
import {
  bruecke,
  KATALOG_MS,
  LEBENSZEICHEN_MS,
  SPERRE_NACH_MS,
  SPERRE_VOR_MS,
  TERMINE_MS,
} from './runde';

const KENNUNG = 'a1b2c3d4-0000-4000-8000-000000000001';
const ZONE = 'Europe/Berlin';
const MODUL = 7;
const KATEGORIE = 50;
const WERTE_PFAD = `/custommodules/${MODUL}/customdatacategories/${KATEGORIE}/customdatavalues`;

// ── ChurchTools ────────────────────────────────────────────────────────────────────────────────────────────────────────

class Ct {
  jetzt = Date.parse('2026-12-12T12:00:00Z');
  events: CtEvent[] = [];
  ablaeufe = new Map<number, CtAgenda>();
  /** `pos_id` je Termin – `null` = nie gestartet. */
  stelle = new Map<number, number | null>();
  liveFehler = false;
  termineGelesen = 0;
  /** Termine, deren Ablauf ChurchTools mit „verboten“ (403) beantwortet. */
  verboten = new Set<number>();
  /** Status, mit dem jedes Lesen eines Ablaufs scheitert (`null` = keiner). */
  ablaufFehler: number | null = null;

  daten = <T>(pfad: string): Promise<T> => {
    if (pfad.startsWith('/events?')) {
      this.termineGelesen++;
      return Promise.resolve(this.events as T);
    }
    const m = /^\/events\/(\d+)\/agenda$/.exec(pfad);
    if (m && this.ablaufFehler !== null)
      return Promise.reject(new CtFehler(this.ablaufFehler, 'ChurchTools antwortet gerade nicht'));
    if (m && this.verboten.has(Number(m[1])))
      return Promise.reject(new CtFehler(403, 'Keine Berechtigung in ChurchTools.'));
    const a = m && this.ablaeufe.get(Number(m[1]));
    if (a) return Promise.resolve(structuredClone(a) as T);
    return Promise.reject(new CtFehler(404, 'nicht gefunden'));
  };

  alt: AltAnfragePort = {
    anfrage: (_func, felder) => {
      if (this.liveFehler) return Promise.reject(new CtFehler(503, 'weg'));
      return Promise.resolve({
        pos_id: this.stelle.get(Number(felder.event_id)) ?? null,
        addseconds: 0,
        currentTime: Math.floor(this.jetzt / 1000),
        switchdate: null,
      });
    },
    status: (e) => (e instanceof CtFehler ? e.status : null),
  };

  termin(id: number, start: string, ende: string, items: CtAgendaItem[] | null): void {
    this.events.push({ id, name: `Termin ${id}`, startDate: start, endDate: ende });
    if (items) this.ablaeufe.set(id, { id: id + 10_000, items });
  }
}

// ── Ablage (Modul-Daten) ───────────────────────────────────────────────────────────────────────────────────────────────

class Speicher {
  werte: Wert[] = [];
  kategorie = true;
  /** Wie oft das Lesen der Werte noch vorübergehend scheitert. */
  lesenFehler = 0;
  /** ChurchTools liefert ohne Leserecht eine leere Liste. */
  unsichtbar = false;
  /** Hält das Schreiben eines Werts mit diesem Inhalt an, bis `freigeben` gerufen wird. */
  anhalten: ((value: string) => boolean) | null = null;
  freigeben: () => void = () => undefined;
  /** Scheitert ein Schreiben mit diesem Inhalt? */
  schreibFehler: ((value: string) => boolean) | null = null;
  private naechste = 1;

  port: ModulPort = {
    kuerzel: () => 'dienstplaner',
    daten: <T>(pfad: string): Promise<T> => {
      if (pfad === '/custommodules')
        return Promise.resolve([{ id: MODUL, shorty: 'dienstplaner' }] as T);
      if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
        return Promise.resolve(
          (this.kategorie ? [{ id: KATEGORIE, shorty: 'dienstplaner-propresenter' }] : []) as T,
        );
      }
      if (pfad === WERTE_PFAD) {
        if (this.lesenFehler > 0) {
          this.lesenFehler--;
          return Promise.reject(new CtFehler(503, 'ChurchTools antwortet gerade nicht'));
        }
        return Promise.resolve((this.unsichtbar ? [] : structuredClone(this.werte)) as T);
      }
      return Promise.reject(new CtFehler(404, pfad));
    },
    schreibe: (pfad, a) => {
      const value = (a.json as { value?: string } | undefined)?.value ?? '';
      if (this.schreibFehler?.(value))
        return Promise.reject(new CtFehler(503, 'Schreiben gescheitert'));
      if (a.method === 'POST' && pfad === WERTE_PFAD) {
        const anlegen = () => {
          this.werte.push({ id: this.naechste++, dataCategoryId: KATEGORIE, value });
        };
        if (this.anhalten?.(value)) {
          this.anhalten = null;
          return new Promise<void>((ok) => {
            this.freigeben = () => {
              anlegen();
              ok();
            };
          });
        }
        anlegen();
        return Promise.resolve();
      }
      const id = Number(pfad.split('/').pop());
      const w = this.werte.find((x) => x.id === id);
      if (!w) return Promise.reject(new CtFehler(404, pfad));
      if (a.method === 'PUT' && this.anhalten?.(value)) {
        this.anhalten = null;
        return new Promise<void>(() => undefined); // Absturz: kommt nie an
      }
      if (a.method === 'PUT') w.value = value;
      if (a.method === 'DELETE') this.werte = this.werte.filter((x) => x !== w);
      return Promise.resolve();
    },
    fehler: (s, m) => new CtFehler(s, m),
    istKeinRecht: (e) => e instanceof CtFehler && e.status === 403,
    istNichtGefunden: (e) => e instanceof CtFehler && e.status === 404,
  };

  rechner(): Rechner[] {
    return rechnerListe(this.werte).map((x) => x.rechner);
  }

  auftrag(a: Auftrag): void {
    this.werte.push({ id: this.naechste++, dataCategoryId: KATEGORIE, value: auftragText(a) });
  }
}

// ── ProPresenter ───────────────────────────────────────────────────────────────────────────────────────────────────────

class Pp {
  playlists = new Map<string, { name: string; items: PpEintrag[] }>();
  live: { playlist: string; item: string } | null = null;
  folie: { uuid: string; index: number } | null = null;
  anfragen: string[] = [];
  putFehler = false;
  /** Wird beim `PUT` gerufen – um den Zustand der Brücke während des Schreibens zu sehen. */
  beimPut: (() => void) | null = null;
  /** Nachlesen nach dem `PUT` liefert einen Eintrag zu wenig. */
  nachlesenKuerzen = false;
  /** Absturz nachstellen: das nächste `PUT` kommt nie zurück – `vor` ohne, `nach` mit übernommenen Einträgen. */
  haltBeimPut: 'vor' | 'nach' | null = null;
  /** Das nächste `PUT` übernimmt ProPresenter, die Antwort bleibt aber aus (Zeitüberschreitung, Status `null`). */
  antwortWeg = false;
  private zaehler = 0;

  anfrage = (async (pfad: string, init: RequestInit = {}) => {
    const art = init.method ?? 'GET';
    this.anfragen.push(`${art} ${pfad}`);
    if (pfad === '/version') return { name: 'Mac-mini', host_description: 'ProPresenter 22' };
    if (pfad === '/v1/libraries') return [{ uuid: 'BIB-1' }];
    if (pfad === '/v1/library/BIB-1') return BIBLIOTHEKEN[0];
    if (pfad === '/v1/playlist/active') {
      return {
        presentation: this.live && {
          playlist: { uuid: this.live.playlist },
          item: { uuid: this.live.item },
        },
      };
    }
    if (pfad === '/v1/presentation/slide_index') {
      return (
        this.folie && {
          presentation_index: {
            presentation_id: { uuid: this.folie.uuid },
            index: this.folie.index,
          },
        }
      );
    }
    const praes = /^\/v1\/presentation\/([^/]+)$/.exec(pfad);
    if (praes) return { presentation: { arrangements: ARRANGEMENTS[praes[1]] ?? [] } };
    if (pfad === '/v1/playlists' && art === 'POST') {
      const uuid = `PL-${++this.zaehler}`;
      const { name } = JSON.parse(init.body as string) as { name: string };
      this.playlists.set(uuid, { name, items: [] });
      return { id: { uuid, name } };
    }
    const pl = /^\/v1\/playlist\/([^/]+)(\/.*)?$/.exec(pfad);
    const p = pl && this.playlists.get(pl[1]);
    if (!pl || !p) throw new PpFehler(404, `ProPresenter ${pfad} → 404`);
    if (pl[2]) return null; // focus, trigger
    if (art === 'PUT') {
      this.beimPut?.();
      const halt = this.haltBeimPut;
      this.haltBeimPut = null;
      if (halt === 'vor') return new Promise(() => undefined);
      if (this.putFehler) throw new PpFehler(400, `ProPresenter ${pfad} → 400`);
      p.items = (JSON.parse(init.body as string) as PpEintrag[]).map((e) => ({
        ...e,
        id: { ...e.id, uuid: `E-${++this.zaehler}` },
      }));
      if (this.nachlesenKuerzen) p.items = p.items.slice(1);
      if (halt === 'nach') return new Promise(() => undefined);
      if (this.antwortWeg) {
        this.antwortWeg = false;
        throw new PpFehler(null, 'ProPresenter antwortet nicht');
      }
      return null;
    }
    return { id: { uuid: pl[1], name: p.name }, items: structuredClone(p.items) };
  }) as PpVerbindung['anfrage'];

  zaehle(was: string): number {
    return this.anfragen.filter((a) => a.startsWith(was)).length;
  }

  einzige(): { uuid: string; name: string; items: PpEintrag[] } {
    expect(this.playlists.size).toBe(1);
    const [uuid, p] = [...this.playlists][0];
    return { uuid, ...p };
  }
}

// ── Spiegel der Merkliste (die Datei `merkliste.json`, im Speicher) ───────────────────────────────────────────────────────

class SpiegelDatei {
  text: string | null = null;
  schreibFehler = false;
  geschrieben = 0;
  port = {
    lesen: (): Spiegel | null => (this.text === null ? null : spiegelAus(this.text)),
    schreiben: (s: Spiegel): void => {
      if (this.schreibFehler) throw new Error('Platte voll');
      this.geschrieben++;
      this.text = spiegelText(s);
    },
  };
  inhalt(): Spiegel | null {
    return this.port.lesen();
  }
}

// ── Aufbau ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const ABLAUF = (): CtAgendaItem[] => [
  punkt({ id: 1, title: 'Ankommen', isBeforeEvent: true, duration: 600 }),
  punkt({ id: 2, title: 'Begrüßung', duration: 300 }),
  { ...lied('Du hast Erbarmen'), id: 3 },
  punkt({ id: 4, title: 'Predigt', duration: 1800 }),
];

function aufbau(o: { name?: string } = {}) {
  const ct = new Ct();
  const speicher = new Speicher();
  const pp = new Pp();
  const spiegel = new SpiegelDatei();
  const log: string[] = [];
  ct.termin(397, '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', ABLAUF());
  const neu = () =>
    bruecke({
      ct: { daten: ct.daten, ctJetzt: () => ct.jetzt },
      alt: ct.alt,
      ablage: ablageZugang(speicher.port, 'Der Dienstplaner'),
      spiegel: spiegel.port,
      pp: pp.anfrage,
      kennung: KENNUNG,
      name: o.name ?? null,
      rechner: 'Rechner',
      version: '0.1.0',
      zeitzone: () => ZONE,
      log: (t) => log.push(t),
    });
  return { ct, speicher, pp, spiegel, log, b: neu(), neu };
}

const auftrag = (id: string, zeit: number): Auftrag => ({
  terminId: 397,
  id,
  wer: { personId: 5, name: 'Alwin' },
  zeit,
});

const namen = (items: readonly PpEintrag[]) => items.map((e) => e.id.name);
const SOLL_NAMEN = [
  'Vor Beginn',
  'Ankommen (10 Min)',
  'Beginn',
  'Begrüßung (5 Min)',
  'Du hast Erbarmen',
  'Predigt (30 Min)',
];

// ── Tests ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('erste Runde', () => {
  it('legt die Playlist an (nur Datum), füllt sie und hält Merkliste und Lebenszeichen fest', async () => {
    const { b, pp, speicher } = aufbau();
    await b.runde();
    const pl = pp.einzige();
    expect(pl.name).toBe('13.12.2026');
    expect(namen(pl.items)).toEqual(SOLL_NAMEN);
    const merk = merkVon(speicher.werte, 397, KENNUNG)?.merk;
    expect(merk?.playlist).toBe(pl.uuid);
    expect(merk?.eintraege.map((e) => e.uuid)).toEqual(pl.items.map((e) => e.id.uuid));
    const [r] = speicher.rechner();
    expect(r).toMatchObject({
      kennung: KENNUNG,
      name: 'Mac-mini',
      version: { bruecke: '0.1.0', pp: 'ProPresenter 22' },
      termin: { id: 397, playlist: '13.12.2026' },
      abgleich: { ok: true },
      pause: [],
      offen: [],
      quittung: null,
    });
  });

  it('Rechnername: ohne Eintrag in der Datei der aus ProPresenter – ein Eintrag in der Datei hat Vorrang (Alwin 11.12.2026)', async () => {
    const ohne = aufbau();
    await ohne.b.runde();
    expect(ohne.speicher.rechner()[0]?.name).toBe('Mac-mini');
    const mit = aufbau({ name: 'Bühne links' });
    await mit.b.runde();
    expect(mit.speicher.rechner()[0]?.name).toBe('Bühne links');
  });

  it('schreibt das Lebenszeichen in der Uhr von ChurchTools', async () => {
    const { b, ct, speicher } = aufbau();
    ct.jetzt += 12_345;
    await b.runde();
    expect(speicher.rechner()[0].zeit).toBe(ct.jetzt);
  });

  it('nennt die Uhrzeit, wenn am selben Tag ein zweiter Termin einen Ablauf hat – auch einer, der schon vorbei ist', async () => {
    const { b, ct, pp } = aufbau();
    ct.events = [];
    ct.termin(396, '2026-12-13T07:00:00Z', '2026-12-13T08:00:00Z', ABLAUF());
    ct.termin(397, '2026-12-13T18:00:00Z', '2026-12-13T19:30:00Z', ABLAUF());
    ct.jetzt = Date.parse('2026-12-13T12:00:00Z'); // der Morgen samt Nachlauf ist vorbei
    await b.runde();
    expect(pp.einzige().name).toBe('13.12.2026 19:00');
  });

  it('wartet ohne Kategorie „ProPresenter“ und schreibt nichts nach ProPresenter', async () => {
    const { b, pp, speicher, log } = aufbau();
    speicher.kategorie = false;
    await b.runde();
    expect(pp.zaehle('POST')).toBe(0);
    expect(pp.zaehle('PUT')).toBe(0);
    expect(speicher.werte).toEqual([]);
    expect(log.join('\n')).toMatch(/Ablage „Dienstplaner: ProPresenter“ fehlt/);
  });
  it('Stand für die Einrichtungsseite (A17-5): Name, ProPresenter, Termin, Abgleich – und ob die Ablage fehlt', async () => {
    const { b, speicher } = aufbau();
    expect(b.stand()).toMatchObject({ termin: null, abgleich: null, ablageFehlt: false });
    speicher.kategorie = false;
    await b.runde();
    expect(b.stand().ablageFehlt).toBe(true);
    speicher.kategorie = true;
    await b.runde();
    expect(b.stand()).toEqual({
      name: 'Mac-mini',
      pp: 'ProPresenter 22',
      termin: {
        id: 397,
        name: expect.any(String),
        beginn: '2026-12-13T09:00:00Z',
        playlist: '13.12.2026',
      },
      ohneTermin: null,
      abgleich: { zeit: expect.any(Number), ok: true },
      ablageFehlt: false,
      pause: [],
      offen: 0,
    });
  });
});

describe('Termin', () => {
  it('liest die Termine nur alle 10 Minuten neu', async () => {
    const { b, ct } = aufbau();
    await b.runde();
    ct.jetzt += 60_000;
    await b.runde();
    expect(ct.termineGelesen).toBe(1);
    ct.jetzt += TERMINE_MS;
    await b.runde();
    expect(ct.termineGelesen).toBe(2);
  });

  it('wechselt eine Stunde nach dem Ende zum nächsten Termin mit Ablauf – mit eigener Playlist', async () => {
    const { b, ct, pp, speicher } = aufbau();
    ct.termin(398, '2026-12-20T09:00:00Z', '2026-12-20T10:30:00Z', ABLAUF());
    ct.jetzt = Date.parse('2026-12-13T11:25:00Z'); // noch im Nachlauf
    await b.runde();
    expect(pp.playlists.size).toBe(1);
    ct.jetzt = Date.parse('2026-12-13T11:31:00Z'); // keine 10 Minuten später, aber der Nachlauf ist um
    await b.runde();
    expect(pp.playlists.size).toBe(2);
    expect([...pp.playlists.values()].map((p) => p.name)).toEqual(['13.12.2026', '20.12.2026']);
    expect(speicher.rechner()[0].termin).toEqual({ id: 398, playlist: '20.12.2026' });
  });

  it('übergeht beim Wählen einen Termin, dessen Ablauf das Konto nicht sehen darf – und meldet ihn einmal', async () => {
    const { b, ct, pp, log } = aufbau();
    ct.events = [];
    ct.termin(397, '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', ABLAUF());
    ct.termin(396, '2026-12-14T07:00:00Z', '2026-12-14T08:00:00Z', null); // anderer Kalender, anderer Tag
    ct.verboten.add(396);
    await b.runde();
    expect(pp.einzige().name).toBe('13.12.2026');
    ct.jetzt += TERMINE_MS;
    await b.runde();
    expect(log.filter((z) => /396.*übergangen/.test(z))).toHaveLength(1);
    expect(log.join('\n')).not.toMatch(/Keine Berechtigung/);
  });

  it('übergeht beim Benennen einen Termin desselben Tages, dessen Ablauf das Konto nicht sehen darf', async () => {
    const { b, ct, pp } = aufbau();
    ct.events = [];
    ct.termin(396, '2026-12-13T07:00:00Z', '2026-12-13T08:00:00Z', null); // vorbei, also kein Kandidat
    ct.verboten.add(396);
    ct.termin(397, '2026-12-13T18:00:00Z', '2026-12-13T19:30:00Z', ABLAUF());
    ct.jetzt = Date.parse('2026-12-13T12:00:00Z');
    await b.runde();
    expect(pp.einzige().name).toBe('13.12.2026');
  });

  it('bricht weiter ab, wenn ChurchTools beim Ablauf anders scheitert', async () => {
    const { b, ct, pp, log } = aufbau();
    ct.ablaufFehler = 502;
    await b.runde();
    expect(pp.playlists.size).toBe(0);
    expect(log.join('\n')).toMatch(/antwortet gerade nicht/);
  });

  it('nimmt den Termin, dessen Live-Ansicht schon läuft', async () => {
    const { b, ct, pp } = aufbau();
    ct.termin(398, '2026-12-13T18:00:00Z', '2026-12-13T19:30:00Z', ABLAUF());
    ct.stelle.set(398, 1);
    await b.runde();
    expect(pp.einzige().name).toBe('13.12.2026 19:00');
  });
});

describe('Gleichbleibende Störung – nur einmal im Protokoll (26.12.2026)', () => {
  const zeilen = (log: string[], muster: RegExp) => log.filter((z) => muster.test(z));

  it('schreibt sie einmal, der Stand läuft weiter – und meldet, wenn es wieder geht', async () => {
    const { b, ct, log } = aufbau();
    await b.runde();
    ct.liveFehler = true;
    ct.jetzt += 60_000;
    await b.runde();
    ct.jetzt += 60_000;
    await b.runde();
    expect(zeilen(log, /^Abgleich:/)).toHaveLength(1);
    expect(b.stand().abgleich).toMatchObject({ zeit: ct.jetzt, ok: false });
    ct.liveFehler = false;
    ct.jetzt += 60_000;
    await b.runde();
    ct.jetzt += 60_000;
    await b.runde();
    expect(zeilen(log, /^Abgleich geht wieder$/)).toHaveLength(1);
  });

  it('meldet auch dann, dass es wieder geht, wenn inzwischen kein Termin mehr ansteht', async () => {
    const { b, ct, log } = aufbau();
    ct.ablaufFehler = 502;
    await b.runde();
    ct.ablaufFehler = null;
    ct.events = [];
    ct.jetzt += 60_000;
    await b.runde();
    expect(zeilen(log, /^Abgleich geht wieder$/)).toHaveLength(1);
  });

  it('eine andere Störung kommt sofort', async () => {
    const { b, ct, log } = aufbau();
    ct.liveFehler = true;
    await b.runde();
    ct.liveFehler = false;
    ct.ablaufFehler = 502;
    ct.jetzt += TERMINE_MS;
    await b.runde();
    expect(zeilen(log, /^Abgleich:/)).toHaveLength(2);
  });

  it('die fehlende Ablage steht nur einmal da', async () => {
    const { b, ct, speicher, log } = aufbau();
    speicher.kategorie = false;
    await b.runde();
    ct.jetzt += 60_000;
    await b.runde();
    expect(zeilen(log, /Ablage „Dienstplaner: ProPresenter“ fehlt/)).toHaveLength(1);
    speicher.kategorie = true;
    ct.jetzt += 60_000;
    await b.runde();
    expect(zeilen(log, /^Abgleich geht wieder$/)).toHaveLength(1);
  });

  it('das Lebenszeichen: einmal gemeldet, Entwarnung erst nach einem wirklichen Schreiben', async () => {
    const { b, ct, speicher, log } = aufbau();
    speicher.schreibFehler = (v) => v.includes('"bruecke"');
    await b.runde();
    ct.jetzt += 60_000;
    await b.runde();
    expect(zeilen(log, /^Lebenszeichen:/)).toHaveLength(1);
    expect(zeilen(log, /Lebenszeichen geht wieder/)).toHaveLength(0);
    speicher.schreibFehler = null;
    ct.jetzt += 60_000;
    await b.runde();
    expect(zeilen(log, /Lebenszeichen geht wieder/)).toHaveLength(1);
  });

  it('eine ausgelassene Runde (nichts zu schreiben) ist keine Entwarnung', async () => {
    const { b, ct, speicher, log } = aufbau();
    await b.runde();
    ct.liveFehler = true;
    speicher.schreibFehler = (v) => v.includes('"bruecke"');
    ct.jetzt += 10_000;
    await b.runde();
    expect(zeilen(log, /^Lebenszeichen:/)).toHaveLength(1);
    ct.liveFehler = false; // wieder wie zuletzt geschrieben – die Brücke schreibt noch nicht
    ct.jetzt += 10_000;
    await b.runde();
    expect(zeilen(log, /Lebenszeichen geht wieder/)).toHaveLength(0);
  });

  it('ein Auftrag bekommt auch während einer bekannten Störung sein Ergebnis', async () => {
    const { b, ct, speicher, pp, log } = aufbau();
    await b.runde();
    pp.putFehler = true;
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    speicher.auftrag(auftrag('a-1', ct.jetzt));
    await b.runde();
    expect(zeilen(log, /^Auftrag fehlgeschlagen:/)).toHaveLength(1);
  });
});

describe('Warum es keinen Termin gibt (26.12.2026)', () => {
  const LAGE = () => {
    const w = aufbau();
    w.ct.events = [];
    w.ct.ablaeufe.clear();
    return w;
  };

  it('nennt den nächsten Termin ohne Ablauf – nicht einen, der schon vorbei ist', async () => {
    const { b, ct } = LAGE();
    ct.termin(395, '2026-12-12T10:00:00Z', '2026-12-12T11:30:00Z', null); // 30 min vorbei, noch im Nachlauf
    ct.termin(397, '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', null);
    await b.runde();
    expect(b.stand().ohneTermin).toEqual({
      naechster: { name: 'Termin 397', beginn: '2026-12-13T09:00:00Z', keinRecht: false },
      nurErledigte: false,
      gesperrt: null,
    });
  });

  it('trennt „kein Recht“ von „kein Ablauf“ – und vergisst es, wenn das Recht da ist', async () => {
    const { b, ct } = LAGE();
    ct.termin(397, '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', null);
    ct.termin(398, '2026-12-14T09:00:00Z', '2026-12-14T10:30:00Z', null);
    ct.verboten.add(397);
    await b.runde();
    expect(b.stand().ohneTermin?.naechster?.keinRecht).toBe(true);
    ct.verboten.clear();
    ct.verboten.add(398);
    ct.jetzt += 60_000;
    await b.runde();
    expect(b.stand().ohneTermin).toMatchObject({
      naechster: { name: 'Termin 397', keinRecht: false },
      gesperrt: { name: 'Termin 398' },
    });
  });

  it('nennt keinen abgesagten Termin', async () => {
    const { b, ct } = LAGE();
    ct.termin(397, '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', null);
    ct.termin(398, '2026-12-14T09:00:00Z', '2026-12-14T10:30:00Z', null);
    (ct.events[0] as { isCanceled?: boolean }).isCanceled = true;
    await b.runde();
    expect(b.stand().ohneTermin?.naechster?.name).toBe('Termin 398');
  });

  it.each([
    ['abgesagt', '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', true],
    ['gerade vorbei', '2026-12-12T10:00:00Z', '2026-12-12T11:30:00Z', false],
  ])('nur %s: nicht „kein Termin gefunden“', async (_, start, ende, abgesagt) => {
    const { b, ct } = LAGE();
    ct.termin(397, start, ende, null);
    (ct.events[0] as { isCanceled?: boolean }).isCanceled = abgesagt;
    await b.runde();
    expect(b.stand().ohneTermin).toEqual({ naechster: null, nurErledigte: true, gesperrt: null });
  });

  it('nennt auch als gesperrt keinen abgesagten oder beendeten Termin', async () => {
    const { b, ct } = LAGE();
    ct.termin(395, '2026-12-12T10:00:00Z', '2026-12-12T11:30:00Z', null); // vorbei
    ct.termin(396, '2026-12-13T07:00:00Z', '2026-12-13T08:00:00Z', null); // abgesagt
    ct.termin(397, '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', null);
    (ct.events[1] as { isCanceled?: boolean }).isCanceled = true;
    ct.verboten.add(395);
    ct.verboten.add(396);
    await b.runde();
    expect(b.stand().ohneTermin).toMatchObject({
      naechster: { name: 'Termin 397' },
      gesperrt: null,
    });
  });

  it('gar kein Termin in Sicht', async () => {
    const { b } = LAGE();
    await b.runde();
    expect(b.stand().ohneTermin).toEqual({
      naechster: null,
      nurErledigte: false,
      gesperrt: null,
    });
  });

  it('ein Lesefehler ist kein „kein Ablauf“', async () => {
    const { b, ct } = LAGE();
    ct.termin(397, '2026-12-13T09:00:00Z', '2026-12-13T10:30:00Z', null);
    ct.ablaufFehler = 502;
    await b.runde();
    expect(b.stand()).toMatchObject({ ohneTermin: null, abgleich: { ok: false } });
  });
});

describe('Abgleich', () => {
  it('liest die Bibliotheken von ProPresenter nicht jede Minute', async () => {
    const { b, ct, pp } = aufbau();
    await b.runde();
    ct.jetzt += 60_000;
    await b.runde();
    expect(pp.zaehle('GET /v1/libraries')).toBe(1);
    ct.jetzt += KATALOG_MS;
    await b.runde();
    expect(pp.zaehle('GET /v1/libraries')).toBe(2);
  });

  it('schreibt nicht, wenn sich nichts geändert hat', async () => {
    const { b, pp } = aufbau();
    await b.runde();
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(1);
  });

  it('gleicht eine Änderung im Ablauf ab und hält die neuen UUIDs fest', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    const pl = pp.einzige();
    expect(namen(pl.items)).toEqual([...SOLL_NAMEN, 'Segen (2 Min)']);
    const merk = merkVon(speicher.werte, 397, KENNUNG)?.merk;
    expect(merk?.eintraege.map((e) => e.uuid)).toEqual(pl.items.map((e) => e.id.uuid));
  });

  it('pausiert, solange die Live-Ansicht läuft – nur „offen“ im Lebenszeichen', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    ct.stelle.set(397, 2);
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(1);
    expect(speicher.rechner()[0]).toMatchObject({
      pause: ['live-ansicht'],
      offen: ['neu: Segen (2 Min)'],
    });
  });

  it('pausiert, solange unsere Playlist in ProPresenter live ist', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    const pl = pp.einzige();
    pp.live = { playlist: pl.uuid, item: pl.items[1].id.uuid };
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(1);
    expect(speicher.rechner()[0].pause).toEqual(['playlist-live']);
  });

  it('schreibt nicht, wenn der Live-Stand nicht zu lesen ist – sonst schriebe sie womöglich mitten in den Gottesdienst', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    ct.liveFehler = true;
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(1);
    expect(speicher.rechner()[0].abgleich).toMatchObject({ ok: false });
  });

  it('legt die Playlist neu an, wenn es sie in ProPresenter nicht mehr gibt – mit einer Merkliste je Termin', async () => {
    const { b, pp, speicher } = aufbau();
    await b.runde();
    pp.playlists.clear();
    await b.runde();
    const pl = pp.einzige();
    expect(namen(pl.items)).toEqual(SOLL_NAMEN);
    expect(speicher.werte.filter((w) => merkVon([w], 397, KENNUNG))).toHaveLength(1);
    expect(merkVon(speicher.werte, 397, KENNUNG)?.merk.playlist).toBe(pl.uuid);
  });

  it('schreibt nicht nach ProPresenter, wenn die Merkliste danach nicht in einen Wert passte', async () => {
    const { b, ct, pp, log } = aufbau();
    const viele = Array.from({ length: 200 }, (_, i) =>
      punkt({ id: 100 + i, title: `Punkt ${i}`, duration: 60 }),
    );
    ct.ablaeufe.set(397, { id: 10_397, items: viele });
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(0);
    expect(log.join('\n')).toMatch(/zu lang für die Merkliste/);
  });

  it('repariert nach dem Schreiben, wenn etwas lief: fokussieren und dieselbe Folie neu auslösen', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    const pl = pp.einzige();
    pp.live = { playlist: pl.uuid, item: pl.items[4].id.uuid };
    pp.folie = { uuid: 'PRAES-ERBARMEN', index: 3 };
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    speicher.auftrag(auftrag('k1', ct.jetzt));
    await b.runde();
    expect(pp.anfragen).toContain(`GET /v1/playlist/${pl.uuid}/focus`);
    expect(pp.anfragen).toContain('GET /v1/presentation/PRAES-ERBARMEN/3/trigger');
  });

  it('repariert nicht, wenn nichts lief', async () => {
    const { b, ct, pp } = aufbau();
    await b.runde();
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('GET /v1/playlist/PL-1/')).toBe(0);
  });
});

describe('Merkliste in der Ablage', () => {
  it('schreibt nach einem gescheiterten Festhalten erst die Merkliste – und verdoppelt die Playlist nicht', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    speicher.schreibFehler = (v) => v.includes('dienstplaner-pp-merk');
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(2);
    speicher.schreibFehler = null;
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 6, title: 'Gebet', duration: 120 }));
    await b.runde();
    const pl = pp.einzige();
    expect(namen(pl.items)).toEqual([...SOLL_NAMEN, 'Segen (2 Min)', 'Gebet (2 Min)']);
    expect(merkVon(speicher.werte, 397, KENNUNG)?.merk.eintraege.map((e) => e.uuid)).toEqual(
      pl.items.map((e) => e.id.uuid),
    );
  });

  it('schreibt nicht nach ProPresenter, solange die neue Merkliste nicht festgehalten ist', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    speicher.schreibFehler = (v) => v.includes('dienstplaner-pp-merk');
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 6, title: 'Gebet', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(2);
  });
});

describe('Spiegel der Merkliste – Neustart (A17-6a)', () => {
  const istMerk = (v: string) => v.includes('dienstplaner-pp-merk');
  const MIT_SEGEN = [...SOLL_NAMEN, 'Segen (2 Min)'];

  /** Nach der ersten Runde: „Segen“ dazu, dann stürzt die Brücke an der Stelle `halt` ab und startet neu. */
  async function absturzBeimAktualisieren(halt: (w: ReturnType<typeof aufbau>) => void) {
    const w = aufbau();
    await w.b.runde();
    w.ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    halt(w);
    void w.b.runde(); // kommt nie zurück – wie ein Absturz: kein catch, kein finally
    await new Promise((ok) => setTimeout(ok, 0));
    return { ...w, b: w.neu() };
  }

  /** Genau eine Playlist, jeder Punkt einmal – und die Merkliste in der Ablage passt zu ProPresenter. */
  async function nichtsVerdoppelt(w: Awaited<ReturnType<typeof absturzBeimAktualisieren>>) {
    await w.b.runde();
    await w.b.runde();
    const pl = w.pp.einzige();
    expect(namen(pl.items)).toEqual(MIT_SEGEN);
    expect(merkVon(w.speicher.werte, 397, KENNUNG)?.merk.eintraege.map((e) => e.uuid)).toEqual(
      pl.items.map((e) => e.id.uuid),
    );
    expect(w.spiegel.inhalt()).toMatchObject({ sendung: null });
  }

  it.each([
    [
      'bevor das Schreiben in ProPresenter ankommt',
      (w: ReturnType<typeof aufbau>) => (w.pp.haltBeimPut = 'vor'),
    ],
    [
      'nachdem ProPresenter geschrieben hat, vor dem Nachlesen',
      (w: ReturnType<typeof aufbau>) => (w.pp.haltBeimPut = 'nach'),
    ],
    [
      'nach dem Spiegel, bevor die Ablage die neue Merkliste hat',
      (w: ReturnType<typeof aufbau>) => (w.speicher.anhalten = istMerk),
    ],
  ])('Neustart %s: verdoppelt nichts', async (_stelle, halt) => {
    await nichtsVerdoppelt(await absturzBeimAktualisieren(halt));
  });

  it('Neustart nach dem Anlegen der Playlist, bevor die Ablage sie kennt: keine zweite Playlist', async () => {
    const { speicher, pp, spiegel, neu } = aufbau();
    speicher.anhalten = istMerk;
    void neu().runde(); // legt die Playlist an und hängt beim Festhalten der Merkliste
    await new Promise((ok) => setTimeout(ok, 0));
    expect(pp.playlists.size).toBe(1);
    expect(merkVon(speicher.werte, 397, KENNUNG)).toBeNull();
    expect(spiegel.inhalt()?.merk?.playlist).toBe([...pp.playlists.keys()][0]);
    const b = neu();
    await b.runde();
    expect(namen(pp.einzige().items)).toEqual(SOLL_NAMEN);
  });

  it('Neustart nach dem Spiegel: gilt auch, wenn der Operator inzwischen etwas dazugelegt hat', async () => {
    const w = await absturzBeimAktualisieren((x) => (x.speicher.anhalten = istMerk));
    const pl = w.pp.playlists.get(w.pp.einzige().uuid)!;
    pl.items.push({
      id: { uuid: 'OP-1', name: 'Video', index: 0 },
      type: 'presentation',
    } as PpEintrag);
    await w.b.runde();
    expect(w.log).toContain('Merkliste nach einem Neustart aus merkliste.json übernommen');
    expect(namen(w.pp.einzige().items)).toEqual([...MIT_SEGEN, 'Video']);
  });

  it('ordnet nach einem Absturz mitten im Schreiben der Reihe nach zu – nie nach Namen', async () => {
    const w = await absturzBeimAktualisieren((x) => (x.pp.haltBeimPut = 'nach'));
    await w.b.runde();
    expect(w.log).toContain('Merkliste nach einem Neustart aus der letzten Sendung zugeordnet');
    expect(w.pp.zaehle('PUT')).toBe(2); // das hängende – danach stimmt alles, nichts mehr zu schreiben
  });

  it('füllt eine Playlist, die der Operator leer geräumt hat, nach einem Neustart wieder', async () => {
    const { b, pp, neu } = aufbau();
    await b.runde();
    pp.playlists.get(pp.einzige().uuid)!.items = [];
    await neu().runde();
    expect(namen(pp.einzige().items)).toEqual(SOLL_NAMEN);
  });

  it('bleibt nicht stehen, wenn der Operator einen unserer Einträge gelöscht hat', async () => {
    const { b, pp, neu } = aufbau();
    await b.runde();
    const pl = pp.playlists.get(pp.einzige().uuid)!;
    pl.items = pl.items.filter((e) => e.id.name !== 'Predigt (30 Min)');
    await neu().runde();
    expect(namen(pp.einzige().items)).toEqual(SOLL_NAMEN);
  });

  it('schreibt nicht, wenn keine Liste zur Playlist passt – und sagt im Lebenszeichen, was zu tun ist', async () => {
    const w = await absturzBeimAktualisieren((x) => (x.pp.haltBeimPut = 'nach'));
    // Vor dem Neustart hat der Operator noch etwas dazugelegt – jetzt passt weder eine Liste noch die Zahl der Sendung.
    const pl = w.pp.playlists.get(w.pp.einzige().uuid)!;
    pl.items.push({
      id: { uuid: 'OP-1', name: 'Video', index: 0 },
      type: 'presentation',
    } as PpEintrag);
    const vorher = w.pp.zaehle('PUT');
    await w.b.runde();
    expect(w.pp.zaehle('PUT')).toBe(vorher);
    expect(w.speicher.rechner()[0].abgleich).toMatchObject({
      ok: false,
      text: 'Playlist „13.12.2026“ nicht zuzuordnen – in ProPresenter löschen, dann entsteht sie neu.',
    });
    expect(w.pp.playlists.size).toBe(1);
  });

  it('legt sie neu an, wenn der Operator sie danach löscht', async () => {
    const w = await absturzBeimAktualisieren((x) => (x.pp.haltBeimPut = 'nach'));
    const pl = w.pp.playlists.get(w.pp.einzige().uuid)!;
    pl.items.push({
      id: { uuid: 'OP-1', name: 'Video', index: 0 },
      type: 'presentation',
    } as PpEintrag);
    await w.b.runde();
    w.pp.playlists.clear();
    await w.b.runde();
    expect(namen(w.pp.einzige().items)).toEqual(MIT_SEGEN);
  });

  it('schreibt nicht nach ProPresenter, wenn der Spiegel nicht zu schreiben ist', async () => {
    const { b, ct, pp, spiegel, speicher } = aufbau();
    await b.runde();
    spiegel.schreibFehler = true;
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(1);
    expect(speicher.rechner()[0].abgleich).toMatchObject({ ok: false, text: 'Platte voll' });
  });

  it('nimmt die Sendung zurück, wenn ProPresenter ablehnt – Einträge des Operators bleiben nach einem Neustart', async () => {
    const { pp, neu, spiegel } = aufbau();
    pp.putFehler = true;
    await neu().runde(); // angelegt, das erste Schreiben abgelehnt
    expect(spiegel.inhalt()).toMatchObject({ sendung: null });
    const pl = pp.playlists.get(pp.einzige().uuid)!;
    pl.items.push({
      id: { uuid: 'OP-1', name: 'Video', index: 0 },
      type: 'presentation',
    } as PpEintrag);
    pp.putFehler = false;
    await neu().runde();
    expect(namen(pp.einzige().items)).toEqual(['Video', ...SOLL_NAMEN]);
  });

  it('lässt die Sendung stehen, wenn ProPresenter nicht antwortet – ein Neustart ordnet daraus zu', async () => {
    const w = aufbau();
    await w.b.runde();
    w.ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    w.pp.antwortWeg = true; // geschrieben hat ProPresenter trotzdem
    await w.b.runde();
    expect(w.spiegel.inhalt()?.sendung?.eintraege).toHaveLength(MIT_SEGEN.length);
    const b = w.neu();
    await b.runde();
    expect(w.log).toContain('Merkliste nach einem Neustart aus der letzten Sendung zugeordnet');
    expect(namen(w.pp.einzige().items)).toEqual(MIT_SEGEN);
  });

  it('auch ohne Neustart: nach einem Schreiben ohne Antwort schreibt die nächste Runde nicht doppelt', async () => {
    const w = aufbau();
    await w.b.runde();
    w.ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    w.pp.antwortWeg = true; // geschrieben hat ProPresenter trotzdem
    await w.b.runde();
    await w.b.runde();
    await w.b.runde();
    const pl = w.pp.einzige();
    expect(namen(pl.items)).toEqual(MIT_SEGEN);
    expect(w.pp.zaehle('PUT')).toBe(2);
    expect(merkVon(w.speicher.werte, 397, KENNUNG)?.merk.eintraege.map((e) => e.uuid)).toEqual(
      pl.items.map((e) => e.id.uuid),
    );
    expect(w.speicher.rechner()[0].abgleich).toMatchObject({ ok: true });
  });

  it('auch ohne Neustart: passt das Nachlesen nicht, schreibt die nächste Runde nicht blind weiter', async () => {
    const w = aufbau();
    await w.b.runde();
    w.ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    w.pp.nachlesenKuerzen = true;
    await w.b.runde();
    w.pp.nachlesenKuerzen = false;
    await w.b.runde();
    expect(w.pp.zaehle('PUT')).toBe(2);
    expect(w.speicher.rechner()[0].abgleich).toMatchObject({
      ok: false,
      text: expect.stringMatching(/nicht zuzuordnen/) as string,
    });
  });

  it('übergeht einen Spiegel eines anderen Termins oder in fremder Form – dann gilt die Ablage', async () => {
    const { b, ct, pp, spiegel, neu } = aufbau();
    await b.runde();
    spiegel.text = '{"kaputt":';
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await neu().runde();
    expect(namen(pp.einzige().items)).toEqual(MIT_SEGEN);
  });
});

describe('Lebenszeichen', () => {
  it('meldet sich auch ohne Termin – und wieder nach 2 Minuten', async () => {
    const { b, ct, pp, speicher } = aufbau();
    ct.events = [];
    await b.runde();
    expect(speicher.rechner()).toHaveLength(1);
    expect(speicher.rechner()[0]).toMatchObject({ termin: null, abgleich: { ok: true } });
    const erstes = speicher.rechner()[0].zeit;
    ct.jetzt += LEBENSZEICHEN_MS;
    await b.runde();
    expect(speicher.rechner()[0].zeit).toBeGreaterThan(erstes);
    expect(pp.zaehle('POST')).toBe(0);
  });

  it('nimmt einen alten Fehler zurück, wenn danach schlicht kein Termin da ist', async () => {
    const { b, ct, speicher } = aufbau();
    ct.ablaufFehler = 502;
    await b.runde();
    expect(speicher.rechner()[0].abgleich).toMatchObject({ ok: false });
    ct.ablaufFehler = null;
    ct.events = [];
    ct.jetzt += TERMINE_MS;
    await b.runde();
    expect(speicher.rechner()[0].abgleich).toMatchObject({ ok: true });
  });

  it('schreibt ohne Änderung erst nach 2 Minuten wieder', async () => {
    const { b, ct, speicher } = aufbau();
    await b.runde();
    const erst = speicher.rechner()[0].zeit;
    ct.jetzt += 60_000;
    await b.runde();
    expect(speicher.rechner()[0].zeit).toBe(erst);
    ct.jetzt += LEBENSZEICHEN_MS;
    await b.runde();
    expect(speicher.rechner()[0].zeit).toBe(ct.jetzt);
  });

  it('legt nach einem vorübergehenden Lesefehler kein zweites Lebenszeichen an', async () => {
    const { b, ct, speicher } = aufbau();
    await b.runde();
    speicher.lesenFehler = 1;
    ct.jetzt += LEBENSZEICHEN_MS;
    await b.runde();
    await b.runde();
    expect(speicher.rechner()).toHaveLength(1);
    expect(rechnerListe(speicher.werte)).toHaveLength(1);
    expect(speicher.werte.filter((w) => w.value.includes('dienstplaner-pp-rechner'))).toHaveLength(
      1,
    );
  });

  it('legt kein zweites an, wenn während des ersten Anlegens eine weitere Runde anstößt', async () => {
    const { b, ct, speicher } = aufbau();
    ct.stelle.set(397, 2); // Pause – dann schaut auftragPruefen nach
    speicher.auftrag(auftrag('k1', ct.jetzt));
    speicher.anhalten = (v) => v.includes('dienstplaner-pp-rechner');
    const erste = b.runde();
    await vi.waitFor(() => expect(speicher.anhalten).toBeNull());
    await b.auftragPruefen();
    await b.runde();
    speicher.freigeben();
    await erste;
    expect(speicher.werte.filter((w) => w.value.includes('dienstplaner-pp-rechner'))).toHaveLength(
      1,
    );
  });

  it('legt ohne Leserecht an der Kategorie nicht bei jedem Takt ein neues an', async () => {
    const { b, ct, speicher } = aufbau();
    speicher.unsichtbar = true;
    for (let i = 0; i < 3; i++) {
      await b.runde();
      ct.jetzt += LEBENSZEICHEN_MS;
    }
    expect(speicher.werte.filter((w) => w.value.includes('dienstplaner-pp-rechner'))).toHaveLength(
      1,
    );
  });
});

describe('Auftrag „In ProPresenter aktualisieren“', () => {
  it('schreibt trotz Pause und quittiert erst danach', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    ct.stelle.set(397, 2);
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    speicher.auftrag(auftrag('k1', ct.jetzt));
    await b.runde();
    expect(namen(pp.einzige().items)).toContain('Segen (2 Min)');
    expect(speicher.rechner()[0].quittung).toEqual({
      auftrag: 'k1',
      ergebnis: 'erledigt',
      zeit: ct.jetzt,
    });
  });

  it('führt denselben Auftrag nicht zweimal aus – auch nicht nach einem Neustart', async () => {
    const { b, ct, pp, speicher, neu } = aufbau();
    await b.runde();
    ct.stelle.set(397, 2);
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    speicher.auftrag(auftrag('k1', ct.jetzt));
    await b.runde();
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 6, title: 'Gebet', duration: 120 }));
    await b.runde();
    await neu().runde();
    expect(pp.zaehle('PUT')).toBe(2);
  });

  it('quittiert ohne Änderung als erledigt, ohne zu schreiben', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    speicher.auftrag(auftrag('k1', ct.jetzt));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(1);
    expect(speicher.rechner()[0].quittung).toMatchObject({ auftrag: 'k1', ergebnis: 'erledigt' });
  });

  it('quittiert „fehlgeschlagen“, wenn ProPresenter das Schreiben ablehnt', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    pp.putFehler = true;
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    speicher.auftrag(auftrag('k1', ct.jetzt));
    await b.runde();
    expect(speicher.rechner()[0].quittung).toMatchObject({
      auftrag: 'k1',
      ergebnis: 'fehlgeschlagen',
      text: expect.stringMatching(/400/) as string,
    });
  });

  it('quittiert nicht „erledigt“, wenn das Nachlesen nicht passt – ein 204 ist kein Beleg', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    pp.nachlesenKuerzen = true;
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    speicher.auftrag(auftrag('k1', ct.jetzt));
    await b.runde();
    expect(speicher.rechner()[0].quittung).toMatchObject({
      auftrag: 'k1',
      ergebnis: 'fehlgeschlagen',
    });
  });

  it('wird während der Pause binnen 10 Sekunden ausgeführt (auftragPruefen)', async () => {
    const { b, ct, pp, speicher } = aufbau();
    await b.runde();
    ct.stelle.set(397, 2);
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(pp.zaehle('PUT')).toBe(1);
    await b.auftragPruefen();
    expect(pp.zaehle('PUT')).toBe(1);
    speicher.auftrag(auftrag('k1', ct.jetzt));
    await b.auftragPruefen();
    expect(pp.zaehle('PUT')).toBe(2);
    expect(speicher.rechner()[0].quittung).toMatchObject({ auftrag: 'k1', ergebnis: 'erledigt' });
  });

  it('übergeht den Auftrag eines anderen Termins', async () => {
    const { b, ct, speicher } = aufbau();
    await b.runde();
    speicher.auftrag({ ...auftrag('k9', ct.jetzt), terminId: 999 });
    await b.runde();
    expect(speicher.rechner()[0].quittung).toBeNull();
  });
});

describe('Sperre fürs Mitschalten (A17-2c-2)', () => {
  it('gibt Termin und Merkliste in der Hand heraus', async () => {
    const { b } = aufbau();
    expect(b.mitschaltLage()).toEqual({ termin: null, merk: null, sperreBis: 0 });
    await b.runde();
    const l = b.mitschaltLage();
    expect(l.termin?.id).toBe(397);
    expect(l.merk).toBe(b.merkliste());
  });

  it('sperrt während des Schreibens nach ProPresenter und bis kurz danach', async () => {
    const { b, ct, pp } = aufbau();
    let waehrend = 0;
    pp.beimPut = () => {
      waehrend = b.mitschaltLage().sperreBis;
      ct.jetzt += 2_000;
    };
    const start = ct.jetzt;
    await b.runde();
    expect(waehrend).toBe(start + SPERRE_VOR_MS);
    expect(b.mitschaltLage().sperreBis).toBe(ct.jetzt + SPERRE_NACH_MS);
  });

  it('sperrt auch nach einem gescheiterten Schreiben', async () => {
    const { b, ct, pp } = aufbau();
    await b.runde();
    pp.putFehler = true;
    ct.jetzt += 60_000;
    ct.ablaeufe.get(397)!.items.push(punkt({ id: 5, title: 'Segen', duration: 120 }));
    await b.runde();
    expect(b.mitschaltLage().sperreBis).toBe(ct.jetzt + SPERRE_NACH_MS);
  });

  it('ohne Schreiben keine neue Sperre', async () => {
    const { b, ct } = aufbau();
    await b.runde();
    const nach = b.mitschaltLage().sperreBis;
    ct.jetzt += 60_000;
    await b.runde();
    expect(b.mitschaltLage().sperreBis).toBe(nach);
  });
});

describe('Termin für die Bühne (A17-6g)', () => {
  it('nimmt die gemerkte Liste der Runde – keine eigene Suche', async () => {
    const { b, ct } = aufbau();
    await b.runde();
    expect((await b.buehnenTermin())?.id).toBe(397);
    expect(ct.termineGelesen).toBe(1);
  });

  it('findet den Termin auch, wenn die Runde auf ihre Ablage wartet', async () => {
    const { b, ct, speicher } = aufbau();
    speicher.kategorie = false;
    await b.runde();
    expect(ct.termineGelesen).toBe(0);
    expect((await b.buehnenTermin())?.id).toBe(397);
  });

  it('Runde und Bühne zugleich: eine Suche', async () => {
    const { b, ct } = aufbau();
    await Promise.all([b.buehnenTermin(), b.buehnenTermin(), b.runde()]);
    expect(ct.termineGelesen).toBe(1);
  });

  it('„kein Termin“ aus der Runde gilt bis zur nächsten, nach dem Aufwachen nicht mehr', async () => {
    const { b, ct } = aufbau();
    ct.ablaeufe.clear();
    await b.runde();
    ct.jetzt += 60_000;
    expect(await b.buehnenTermin()).toBeNull();
    expect(ct.termineGelesen).toBe(1);
    b.vergessen();
    expect(await b.buehnenTermin()).toBeNull();
    expect(ct.termineGelesen).toBe(2);
  });
});

/**
 * Tests der Bühnen-Quelle (A17-6g) gegen das nachgebaute ChurchTools der echten Verbindung (`ctVerbindung.testutil`): gezählt
 * werden Anfragen, die wirklich hinausgehen – mit Bremse, Sitzung und Neuanmeldung.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ctVerbindung } from '@shared/ct/ctVerbindung';
import { attrappe, BASIS, TOKEN } from '@shared/ct/ctVerbindung.testutil';
import type { CtAgendaItem, CtEvent } from '@shared/ct/typen';
import { VERLAUF_ART, VERLAUF_KATEGORIE } from '@shared/dienstplan/liveVerlaufSpeicher';
import { EINSTELLUNGEN_ART, EINSTELLUNGEN_KATEGORIE } from '@shared/dienstplan/liveEinstellungen';
import { ABLAUF_VORGABE } from '@shared/propresenter/buehne';
import { buehnenDemo } from '../../ui/buehne/buehnenDemo';
import { buehnenStand, type BuehnenQuelle } from '../../ui/buehne/buehnenStand';
import { ABLAUF_MS, buehnenQuelle, LIVE_MS, RUHE_MS } from './buehne';

const ZONE = 'Europe/Berlin';
const START = Date.parse('2026-12-27T10:00:00Z');

/** Ein Punkt mit allem, was ChurchTools mitschickt – auch dem, was die Bühne nichts angeht. */
const VOLL = {
  id: 1,
  title: 'Lied',
  type: 'song',
  note: 'NOTIZ',
  duration: 300,
  start: '2026-12-27T10:00:00Z',
  startTimes: { '107': '2026-12-27T10:00:00Z', '999': '2026-12-27T17:00:00Z' },
  isBeforeEvent: false,
  position: 1,
  responsible: {
    text: 'Anna Krüger',
    persons: [
      {
        service: '[Ton]',
        id: 4711,
        person: {
          title: 'Anna Krüger',
          initials: 'AK',
          imageUrl: 'https://bild.example/x',
          domainIdentifier: '4711',
        },
      },
    ],
  },
  song: { songId: 7, arrangementId: 8, title: 'Treu', arrangement: 'Std', key: 'G', bpm: 90 },
  serviceGroupNotes: [{ serviceGroupId: 5, note: 'GRUPPENNOTIZ' }],
} as unknown as CtAgendaItem;

const termin = (id: number, name = `Termin ${id}`): CtEvent => ({
  id,
  name,
  startDate: '2026-12-27T10:00:00Z',
  endDate: '2026-12-27T11:30:00Z',
});

function aufbau(o: { items?: CtAgendaItem[]; uhrVor?: number } = {}) {
  const t = attrappe();
  const log: string[] = [];
  const z = {
    termin: termin(107) as CtEvent | null,
    stelle: 1,
    seit: '2026-12-27 10:00:00',
    /** Antwort statt der normalen – `null`: normal. */
    stoerung: null as ((url: string) => Response | null) | null,
    wechsel: [{ s: 1, p: 1, t: 'Lied', z: START }] as unknown[],
    betriebsart: 'klicken',
    alt: 0,
    ablaeufe: 0,
    verlaeufe: 0,
    einstellungen: 0,
  };
  t.setzeAntwort((a, sitzung) => {
    const s = z.stoerung?.(a.url);
    if (s) return s;
    if (!sitzung) return null;
    const pfad = a.url.slice(BASIS.length);
    if (pfad.startsWith('/index.php')) {
      z.alt++;
      return t.json(200, {
        status: 'success',
        data: {
          pos_id: z.stelle,
          addseconds: 0,
          switchdate: z.seit,
          currentTime: Date.now() + (o.uhrVor ?? 0),
        },
      });
    }
    if (/^\/api\/events\/\d+\/agenda$/.test(pfad)) {
      z.ablaeufe++;
      return t.json(200, { data: { id: 900, items: o.items ?? [VOLL] } });
    }
    if (pfad === '/api/custommodules')
      return t.json(200, { data: [{ id: 5, shorty: 'dienstplaner' }] });
    if (pfad.endsWith('/customdatacategories'))
      return t.json(200, {
        data: [
          { id: 50, shorty: VERLAUF_KATEGORIE.kuerzel },
          { id: 51, shorty: EINSTELLUNGEN_KATEGORIE.kuerzel },
        ],
      });
    if (pfad.includes('/customdatacategories/50/')) {
      z.verlaeufe++;
      const value = JSON.stringify({ ...VERLAUF_ART, terminId: 107, wechsel: z.wechsel });
      return t.json(200, { data: [{ id: 1, dataCategoryId: 50, value }] });
    }
    if (pfad.includes('/customdatacategories/51/')) {
      z.einstellungen++;
      const value = JSON.stringify({
        ...EINSTELLUNGEN_ART,
        version: 1,
        geaendertVon: { personId: 4711, name: 'Planer' },
        geaendertAm: '2026-12-01T10:00:00Z',
        inhalt: { betriebsart: z.betriebsart },
      });
      return t.json(200, { data: [{ id: 2, dataCategoryId: 51, value }] });
    }
    return null;
  });
  const ct = ctVerbindung({
    basis: BASIS,
    token: TOKEN,
    fetch: t.holen,
    log: (x) => log.push(x),
  });
  const q = buehnenQuelle({
    ct,
    alt: ct.altPort('nein'),
    speicher: ct.modulPort('dienstplaner'),
    wer: 'Die Erweiterung',
    termin: () => Promise.resolve(z.termin),
    zeitzone: () => ZONE,
    log: (x) => log.push(x),
  });
  offen.push(q);
  return { t, z, q, log };
}

const offen: { stoppen(): void }[] = [];
beforeEach(() => {
  vi.useFakeTimers({ now: START });
});
afterEach(() => {
  offen.splice(0).forEach((q) => q.stoppen());
  vi.useRealTimers();
});

const gleich = () => vi.advanceTimersByTimeAsync(0);
/** `sek` Sekunden mit offenen Seiten: jede fragt einmal je Sekunde. */
async function seiten(q: { stand(): BuehnenQuelle }, sek: number, anzahl = 1): Promise<void> {
  for (let s = 0; s < sek; s++) {
    for (let i = 0; i < anzahl; i++) q.stand();
    await vi.advanceTimersByTimeAsync(1_000);
  }
}

describe('Eine Abfrage für alle Bildschirme', () => {
  it('ohne Seite fragt die Brücke gar nicht', async () => {
    const { t } = aufbau();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.aufrufe).toHaveLength(0);
  });

  it('zwei Bildschirme lösen genau so viele Anfragen aus wie einer: eine je 2,5 s', async () => {
    const eins = aufbau();
    await seiten(eins.q, 25);
    eins.q.stoppen();
    const zwei = aufbau();
    await seiten(zwei.q, 25, 2);
    expect(eins.z.alt).toBe(25_000 / LIVE_MS + 1);
    expect(zwei.t.aufrufe).toHaveLength(eins.t.aufrufe.length);
  });

  it('10 s ohne Frage: Ruhe; die nächste Frage weckt', async () => {
    const { t, z, q } = aufbau();
    await seiten(q, 5);
    await vi.advanceTimersByTimeAsync(RUHE_MS + LIVE_MS);
    const vorher = t.aufrufe.length;
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(t.aufrufe).toHaveLength(vorher);
    const live = z.alt;
    // Der Stand von vor zehn Minuten wird nicht als frisch gezeigt.
    expect(q.stand()).toEqual({ roh: null, verbindung: 'ok' });
    await gleich();
    expect(z.alt).toBe(live + 1);
    expect(q.stand().roh?.stand?.stelle).toBe(1);
  });

  it('Ablauf und Verlauf jede Minute, Betriebsart alle zehn', async () => {
    const { z, q } = aufbau();
    await seiten(q, 59);
    expect([z.ablaeufe, z.verlaeufe, z.einstellungen]).toEqual([1, 1, 1]);
    await seiten(q, ABLAUF_MS / 1000);
    expect([z.ablaeufe, z.verlaeufe, z.einstellungen]).toEqual([2, 2, 1]);
    expect(q.stand().roh?.betriebsart).toBe('klicken');
  });

  it('nach einem Stellenwechsel kommt der Verlauf einen Takt später', async () => {
    const { z, q } = aufbau();
    await seiten(q, 5);
    z.stelle = 2;
    z.wechsel.push({ s: 2, p: 2, t: 'Predigt', z: START + 6_000 });
    await seiten(q, 6);
    expect(z.verlaeufe).toBe(2);
    expect(q.stand().roh?.verlauf).toHaveLength(2);
  });

  it('nach dem Anhalten wird nicht mehr gefragt', async () => {
    const { t, q } = aufbau();
    await seiten(q, 3);
    q.stoppen();
    const vorher = t.aufrufe.length;
    await seiten(q, 20);
    expect(t.aufrufe).toHaveLength(vorher);
  });
});

describe('Vorübergehend ist nicht ungültig', () => {
  it('Netz weg: der letzte Stand bleibt, mit Kennzeichen – danach wieder ok', async () => {
    const { z, q, log } = aufbau();
    await seiten(q, 4);
    const vorher = q.stand().roh;
    z.stoerung = () => {
      throw new TypeError('fetch failed');
    };
    await seiten(q, 20);
    const s = q.stand();
    expect(s.verbindung).toBe('weg');
    expect(s.roh?.stand).toEqual(expect.objectContaining({ stelle: 1 }));
    expect(s.roh?.gelesenUm).toBe(vorher?.gelesenUm);
    // Eine gleichbleibende Störung steht einmal im Protokoll.
    expect(log.filter((x) => x.startsWith('Bühne:'))).toHaveLength(1);
    z.stoerung = null;
    await seiten(q, 4);
    expect(q.stand().verbindung).toBe('ok');
  });

  it('429: bis zum Ende der Pause geht keine Anfrage hinaus, der Stand bleibt', async () => {
    const { t, z, q } = aufbau();
    await seiten(q, 4);
    z.stoerung = () => t.json(429, {}, [['retry-after', '30']]);
    await seiten(q, 4);
    const vorher = t.aufrufe.length;
    z.stoerung = null;
    await seiten(q, 20);
    expect(t.aufrufe).toHaveLength(vorher);
    expect(q.stand()).toMatchObject({ verbindung: 'weg', roh: { stand: { stelle: 1 } } });
    await seiten(q, 15);
    expect(q.stand().verbindung).toBe('ok');
  });

  it('nur der Ablauf ist nicht zu lesen: der Live-Stand läuft weiter, mit Kennzeichen', async () => {
    const { t, z, q } = aufbau();
    await seiten(q, 58);
    z.stoerung = (url) => (url.endsWith('/agenda') ? t.json(500, {}) : null);
    z.stelle = 2;
    await seiten(q, 8);
    expect(q.stand()).toMatchObject({ verbindung: 'weg', roh: { stand: { stelle: 2 } } });
    expect(q.stand().roh?.items).toHaveLength(1);
    z.stoerung = null;
    await seiten(q, 14);
    expect(q.stand().verbindung).toBe('ok');
  });

  it('die Sitzung ist abgelaufen: still neu angemeldet', async () => {
    const { t, q } = aufbau();
    await seiten(q, 61);
    t.alleTot();
    await seiten(q, 4);
    expect(t.anmeldungen()).toBe(2);
    expect(q.stand().verbindung).toBe('ok');
  });

  it('ChurchTools lehnt den Schlüssel ab: „abgelaufen“', async () => {
    const { t, q } = aufbau();
    t.setzeAnmeldung(() => t.json(401, {}));
    q.stand();
    await gleich();
    expect(q.stand().verbindung).toBe('abgelaufen');
  });
});

describe('Termin und Uhr', () => {
  it('Terminwechsel: Stand und Verlauf des alten fallen weg', async () => {
    const { z, q } = aufbau();
    await seiten(q, 4);
    expect(q.stand().roh?.verlauf).toHaveLength(1);
    z.termin = termin(108);
    // Der neue Termin ist gewählt, sein Live-Stand aber noch nicht zu lesen.
    z.stoerung = (url) => {
      if (url.includes('/index.php')) throw new TypeError('fetch failed');
      return null;
    };
    await seiten(q, 60);
    expect(q.stand().roh).toMatchObject({ termin: { id: 108 }, stand: null, verlauf: [] });
  });

  it('kein Termin: das ist ein Stand, kein Fehler', async () => {
    const { z, q } = aufbau();
    z.termin = null;
    await seiten(q, 3);
    expect(q.stand()).toMatchObject({ verbindung: 'ok', roh: { termin: null, items: [] } });
    expect(z.alt).toBe(0);
  });

  it('die Uhr von ChurchTools geht 90 s vor: der Versatz geht mit (Gerät minus ChurchTools)', async () => {
    const { q } = aufbau({ uhrVor: 90_000 });
    await seiten(q, 3);
    expect(q.stand().roh?.versatz).toBe(-90_000);
  });

  it('vor der ersten Messung gilt der Date-Kopf', async () => {
    const { t, z, q } = aufbau();
    z.stoerung = (url) => {
      if (url.includes('/index.php')) return t.json(500, {});
      return url.endsWith('/agenda')
        ? t.json(200, { data: { id: 900, items: [VOLL] } }, [
            ['date', new Date(Date.now() + 90_000).toUTCString()],
          ])
        : null;
    };
    q.stand();
    await gleich();
    expect(q.stand().roh?.versatz).toBe(-90_000);
  });
});

/** Alle Schlüsselpfade eines JSON-Werts, Listen als `[]`. */
function pfade(x: unknown, davor = ''): string[] {
  if (Array.isArray(x)) return x.flatMap((y) => pfade(y, `${davor}[]`));
  if (x === null || typeof x !== 'object') return [davor];
  return Object.entries(x).flatMap(([k, v]) => pfade(v, davor ? `${davor}.${k}` : k));
}

describe('Was hinausgeht', () => {
  it('genau diese Felder – keine Notizen, Bilder, Adressen, Personen-IDs', async () => {
    const { z, q } = aufbau();
    z.wechsel = [
      { s: 1, p: 1, t: 'Lied', z: START, d: 1, a: 2, n: true, l: true, g: 7, gn: 'Treu', r: true },
    ];
    await seiten(q, 3);
    const json = JSON.stringify(q.stand());
    expect([...new Set(pfade(JSON.parse(json)))].sort()).toEqual(
      [
        'verbindung',
        'roh.termin.id',
        'roh.termin.name',
        'roh.termin.startDate',
        'roh.items[].id',
        'roh.items[].title',
        'roh.items[].type',
        'roh.items[].duration',
        'roh.items[].start',
        'roh.items[].startTimes.107',
        'roh.items[].isBeforeEvent',
        'roh.items[].responsible.text',
        'roh.items[].responsible.persons[].service',
        'roh.items[].responsible.persons[].person.title',
        'roh.items[].song.title',
        'roh.stand.stelle',
        'roh.stand.seit',
        'roh.stand.zusatzSek',
        'roh.stand.serverZeit',
        'roh.verlauf[].stelle',
        'roh.verlauf[].punktId',
        'roh.verlauf[].titel',
        'roh.verlauf[].zeit',
        'roh.verlauf[].lied',
        'roh.verlauf[].zusatzDavor',
        'roh.verlauf[].ausgleich',
        'roh.verlauf[].neu',
        'roh.verlauf[].reset',
        'roh.betriebsart',
        'roh.versatz',
        'roh.zeitzone',
        'roh.gelesenUm',
      ].sort(),
    );
    for (const nie of ['NOTIZ', 'bild.example', '4711', TOKEN, BASIS]) {
      expect(json).not.toContain(nie);
    }
  });

  it('die Bühne zeigt daraus dasselbe wie aus den vollen Punkten (ohne Infos)', async () => {
    const demo = buehnenDemo(START, ZONE).laeuft.roh;
    if (!demo) throw new Error('Demo ohne Rohdaten');
    const items: CtAgendaItem[] = [
      ...demo.items,
      { ...VOLL, id: 2, isBeforeEvent: true },
      // Weggelassen (`null`) und ohne Eintrag (dann gilt `start`) sind zweierlei.
      { ...VOLL, id: 3, startTimes: { '107': null } },
      { ...VOLL, id: 4, startTimes: undefined },
    ];
    const { q } = aufbau({ items });
    await seiten(q, 3);
    const roh = JSON.parse(JSON.stringify(q.stand().roh)) as NonNullable<BuehnenQuelle['roh']>;
    const wahl = { ...ABLAUF_VORGABE, infos: 'keine' as const };
    expect(roh.items).toHaveLength(items.length);
    expect(buehnenStand({ roh, verbindung: 'ok' }, Date.now(), wahl)).toEqual(
      buehnenStand({ roh: { ...roh, items }, verbindung: 'ok' }, Date.now(), wahl),
    );
  });
});

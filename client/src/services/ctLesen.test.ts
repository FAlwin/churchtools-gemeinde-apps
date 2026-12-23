/// <reference types="node" />
// Node-Typen fordert diese Datei selbst an (sie liest Dateien bzw. rechnet sha256 wie der Server). Bis #847 kamen sie
// still über `utils/heute.test.ts` ins ganze Client-Projekt – mit dessen Wegfall fehlten sie hier.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { _vergissGemeindeZeitzone, geraeteZeitzone, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import { createHash } from 'node:crypto';
import { fingerprintRohtext } from '@shared/ct/agendaDiff';
import {
  ablauf,
  ablaufStand,
  blatt,
  datei,
  fingerabdruck,
  gemeindeKonfiguration,
  leser,
  liedtextVorschau,
  meinStatus,
  meineRechte,
  termine,
} from './ctLesen';
import { _bremseLoesen, _vergissCsrf, ChurchToolsBremst, ctAnfrage } from './ctRuntime';
import { _zuruecksetzen, merkeGesehen } from './personenAblage';
import { BASIS, FakeCt } from './ctFake.testutil';

/**
 * Der Lese-Weg der Extension (#335): dieselben geteilten Regeln wie der Server, nur über die Sitzung
 * der Seite. Geprüft gegen das nachgebaute ChurchTools aus `ctFake.testutil.ts`.
 */
let ct: FakeCt;

const AGENDA = {
  items: [
    { id: 1, title: 'Begrüßung', type: 'normal' },
    {
      id: 2,
      title: 'Lied',
      type: 'song',
      song: { songId: 7, arrangementId: 70, title: 'Lied', arrangement: 'A', key: 'G', bpm: 72 },
    },
  ],
};

beforeEach(() => {
  _zuruecksetzen();
  _vergissCsrf();
  _bremseLoesen();
  ct = new FakeCt();
  ct.installieren();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Fingerabdruck', () => {
  it('ist derselbe Wert wie im Server (sha256 über denselben Text)', async () => {
    const text = fingerprintRohtext(AGENDA.items);
    const server = createHash('sha256').update(text).digest('hex');
    expect(await fingerabdruck(text)).toBe(server);
  });

  it('leerer Ablauf → leerer Fingerabdruck, wie im Server', async () => {
    expect(await fingerabdruck('')).toBe('');
  });
});

describe('Terminliste', () => {
  beforeEach(() => {
    ct.liefere('/api/events', {
      data: [{ id: 500, name: 'Gottesdienst', startDate: '2026-10-11T08:00:00Z', endDate: '' }],
    });
    ct.liefere('/api/events/500/agenda', { data: AGENDA });
  });

  it('ohne gemerkten Stand ist nichts „geändert" (kein Fehlalarm bei Erstnutzung)', async () => {
    const [t] = await termine();
    expect(t.id).toBe(500);
    expect(t.setlistChanged).toBe(false);
  });

  it('gleicher Stand → nicht geändert, anderer Stand → geändert', async () => {
    const { hash } = await ablaufStand(500);
    await merkeGesehen(500, { hash });
    expect((await termine())[0].setlistChanged).toBe(false);
    await merkeGesehen(500, { hash: 'alt' });
    expect((await termine())[0].setlistChanged).toBe(true);
  });
});

describe('Anmeldung', () => {
  it('unlesbar (Wartungsseite mit 200) heißt NICHT abgemeldet, sondern vorübergehend (#491)', async () => {
    ct.antworten['/api/whoami'] = () =>
      new Response('<html>Wartung</html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    await expect(meinStatus()).rejects.toMatchObject({ status: 503 });
  });

  it('id -1 (#381) heißt: nicht angemeldet', async () => {
    ct.liefere('/api/whoami', { data: { id: -1, lastName: 'Anonymous' } });
    expect(await meinStatus()).toEqual({ authenticated: false });
  });

  it('angemeldet: Person aus ChurchTools, ohne eigene Anmeldung', async () => {
    ct.liefere('/api/whoami', { data: { id: 19, firstName: 'Spike', lastName: 'Musiker' } });
    expect(await meinStatus()).toEqual({
      authenticated: true,
      user: { id: 19, firstName: 'Spike', lastName: 'Musiker' },
    });
  });
});

describe('Rechte', () => {
  it('Ablauf, Tempo, Lieder und SongSelect gelten, wie ChurchTools sie meldet (#335)', async () => {
    ct.liefere('/api/permissions/global', {
      data: {
        churchservice: {
          'view songcategory': [1],
          'view agenda': [1],
          'edit agenda': [1],
          'edit songcategory': [1],
          'use ccli': true,
        },
      },
    });
    const r = await meineRechte();
    expect(r.canViewSongs).toBe(true);
    expect(r.canViewAgendas).toBe(true);
    expect(r.canEditAgendas).toBe(true);
    // Das Tempo hängt am Lied-Recht, ist aber eigens benannt – sonst verschwände der Knopf mit der
    // noch fehlenden Liedverwaltung, oder das Menü behauptete „fehlende Berechtigung" (07.10.2026).
    expect(r.canEditTempo).toBe(true);
    // Seit 3b-2 schreibt die Extension auch Lieder, Arrangements und Notenblätter.
    expect(r.canEditSongs).toBe(true);
    // Seit 3b-5 auch SongSelect – wie ChurchTools es meldet.
    expect(r.canUseCcli).toBe(true);
  });
});

describe('Zeitzone der Gemeinde (#847)', () => {
  afterEach(() => _vergissGemeindeZeitzone());

  it('kommt aus /api/config', async () => {
    ct.liefere('/api/config', { timezone: 'Pacific/Kiritimati' });
    expect((await gemeindeKonfiguration()).zeitzone).toBe('Pacific/Kiritimati');
  });

  it('antwortet /api/config nicht, startet die App trotzdem – ohne Zone', async () => {
    ct.liefere('/api/config', {}, 500);
    expect((await gemeindeKonfiguration()).zeitzone).toBeUndefined();
  });

  it('`leser` entsteht beim Import – seine Zone ist trotzdem die gemerkte (Getter)', () => {
    expect(leser.zeitzone).toBe(geraeteZeitzone());
    merkeGemeindeZeitzone({ timezone: 'Pacific/Kiritimati' });
    expect(leser.zeitzone).toBe('Pacific/Kiritimati');
  });
});

describe('Gemeindename', () => {
  it('kommt aus /api/info', async () => {
    ct.liefere('/api/info', { siteName: 'Evangeliumschristen-Gemeinde' });
    expect((await gemeindeKonfiguration()).orgName).toBe('Evangeliumschristen-Gemeinde');
  });

  it('scheitert die Abfrage, bleibt der Standard – die App startet trotzdem', async () => {
    ct.liefere('/api/info', {}, 500);
    expect((await gemeindeKonfiguration()).orgName).toBe('Meine Gemeinde');
  });
});

describe('Dateien eines Lieds', () => {
  function liedMitDatei(fileId: number): void {
    ct.liefere('/api/songs/7', {
      data: {
        id: 7,
        name: 'Lied',
        arrangements: [
          {
            id: 70,
            name: 'A',
            files: [{ name: 'x.pdf', fileUrl: `${BASIS}/?q=public/filedownload&id=${fileId}` }],
          },
        ],
      },
    });
  }

  it('eine fremde Datei-ID gehört nicht zum Lied → 404, nichts geladen', async () => {
    liedMitDatei(300);
    await expect(datei(7, 999)).rejects.toMatchObject({ status: 404 });
    expect(ct.zaehle('GET /?q=public/filedownload')).toBe(0);
  });

  it('der Typ wird gehärtet wie im Datei-Proxy (#138): HTML wird zum Download', async () => {
    const id = ct.ablegen('boese.html', '<script>alert(1)</script>');
    liedMitDatei(id);
    ct.antworten[`/?q=public/filedownload&id=${id}`] = () =>
      new Response('<script>alert(1)</script>', { headers: { 'Content-Type': 'text/html' } });
    const blob = await datei(7, id);
    expect(blob.type).toBe('application/octet-stream');
  });
});

describe('Bremse (#300)', () => {
  it('nach einem 429 geht KEINE Anfrage mehr raus, bis die Sperrfrist um ist', async () => {
    vi.useFakeTimers();
    ct.liefere('/api/events', { message: 'Too Many Requests' }, 429, { 'Retry-After': '30' });
    await expect(ctAnfrage('/events')).rejects.toBeInstanceOf(ChurchToolsBremst);
    const vorher = ct.aufrufe.length;
    await expect(ctAnfrage('/whoami')).rejects.toBeInstanceOf(ChurchToolsBremst);
    expect(ct.aufrufe.length).toBe(vorher); // gar nicht erst gefragt
    vi.advanceTimersByTime(31_000);
    await expect(ctAnfrage('/whoami')).resolves.toBeTruthy();
  });

  it('eine Datei von einem fremden Host wird nicht geladen (Sitzung bleibt bei ChurchTools)', async () => {
    ct.liefere('/api/songs/7', {
      data: {
        id: 7,
        name: 'Lied',
        arrangements: [
          { id: 70, name: 'A', files: [{ name: 'x.pdf', fileUrl: 'https://fremd.test/?id=5' }] },
        ],
      },
    });
    await expect(datei(7, 5)).rejects.toMatchObject({ status: 502 });
  });
});

describe('Liedtext-Vorschau beim Hinzufügen (#335, 3b-1)', () => {
  function liedMit(dateien: { name: string; inhalt: string }[]): void {
    const files = dateien.map((d) => ({
      name: d.name,
      fileUrl: `${BASIS}/?q=public/filedownload&id=${ct.ablegen(d.name, d.inhalt)}`,
    }));
    ct.liefere('/api/songs/7', {
      data: { id: 7, name: 'Lied', arrangements: [{ id: 70, name: 'A', files }] },
    });
  }

  it('zeigt das Original – nicht eine Version, die in der Antwort davor steht', async () => {
    liedMit([
      { name: 'Lied — Akustik (App).chordpro', inhalt: '[G]Fassung' },
      { name: 'Lied.chordpro', inhalt: '{title: Lied}\n[G]Ich bin ge[Am]liebt' },
    ]);
    expect((await liedtextVorschau(7)).chordpro).toContain('ge[Am]liebt');
    // Nur dieses Lied und seine Datei – keine Liederliste (kein Massenlauf in der Extension).
    expect(ct.zaehle('GET /api/songs?')).toBe(0);
  });

  it('eine Datei aus lauter Direktiven ist kein Liedtext → null', async () => {
    liedMit([{ name: 'Lied.chordpro', inhalt: '{title: Lied}\n{key: G}' }]);
    expect((await liedtextVorschau(7)).chordpro).toBeNull();
  });
});

/**
 * Die Liederliste kommt seitenweise (#480: Blättern jetzt über `ctAlleSeiten`). Ohne diesen Test fiel
 * nicht auf, wenn nur die erste Seite gelesen wurde – die Gegenprobe blieb grün.
 */
describe('leser.alleLieder – über alle Seiten', () => {
  it('liest Seite für Seite bis zur letzten', async () => {
    const seiten = [
      { data: [{ id: 1, name: 'A' }], meta: { pagination: { lastPage: 2 } } },
      { data: [{ id: 2, name: 'B' }], meta: { pagination: { lastPage: 2 } } },
    ];
    let n = 0;
    ct.antworten['/api/songs'] = () =>
      new Response(JSON.stringify(seiten[n++]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    expect((await leser.alleLieder()).map((l) => l.id)).toEqual([1, 2]);
    expect(ct.zaehle('GET /api/songs')).toBe(2);
  });
});

describe('Links am Arrangement – Weg der Erweiterung', () => {
  beforeEach(() => {
    const arrangement = (id: number, name: string) => ({
      id,
      name: 'A',
      isDefault: id === 71,
      files: [],
      links: [{ filename: name, fileUrl: `https://youtu.be/${name}` }],
    });
    ct.liefere('/api/songs/7', {
      data: {
        id: 7,
        name: 'Lied',
        arrangements: [arrangement(70, 'aus-ablauf'), arrangement(71, 'standard')],
      },
    });
    ct.liefere('/api/events/500/agenda', { data: AGENDA });
  });

  it('Ablauf: die Links des Arrangements aus dem Ablaufpunkt', async () => {
    const punkte = await ablauf(500);
    expect(punkte[1].song?.links).toEqual([
      { dienst: 'youtube', name: 'aus-ablauf', url: 'https://youtu.be/aus-ablauf' },
    ]);
  });

  it('Liedblatt aus der Liederliste', async () => {
    expect((await blatt(7)).links?.map((l) => l.name)).toEqual(['standard']);
    expect((await blatt(7, 70)).links?.map((l) => l.name)).toEqual(['aus-ablauf']);
  });
});

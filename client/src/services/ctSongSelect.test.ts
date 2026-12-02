import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf, KeinSpeicherRecht } from './ctRuntime';
import { lied, liedtext, suchen } from './ctSongSelect';
import { akkordblattAusCcli, notenblattAusCcli } from './ctSchreiben';
import { FakeCt } from './ctFake.testutil';

/**
 * CCLI SongSelect in der Erweiterung (#335, 3b-5). Die Regeln (Lizenzfilter, keine Interna, Tonart,
 * „erst holen, dann ersetzen") prüfen die Server-Tests – sie laufen seit dem Umzug durch dieselben
 * Funktionen in `@shared/ct/songselect`. Hier geht es um den Weg des Browsers: Suche und Liedangaben über
 * `GET /api/ccli/songs…` (#1239), der Liedtext noch über die alte Schnittstelle mit CSRF und
 * `X-Requested-With` (doppelt verpackte Antwort), Notenblatt und Akkordblatt über `POST …/files/ccli` und das
 * Schreiben in ChurchTools.
 */
let ct: FakeCt;
const AJAX = 'POST /index.php?q=churchservice/ajax';

/** Die doppelte Verpackung (gemessen): außen ChurchTools, innen als Zeichenkette die Antwort von CCLI. */
function ccli(innen: unknown): () => Response {
  return () =>
    new Response(JSON.stringify({ status: 'success', data: JSON.stringify(innen) }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
}

/** Ein Treffer von `GET /api/ccli/songs` in der GEMESSENEN Form (02.12.2026): Nummer als Text, `keys`. */
const TREFFER = {
  title: 'Wo ich auch stehe',
  songNumber: '4330228',
  keys: ['C'],
  authors: ['Albert Frey'],
  copyrights: [] as string[],
  tempo: null,
  ccliAccountNumber: 999,
  content: {
    lyrics: { exists: true, isAuthorized: true },
    chordPro: { exists: true, isAuthorized: false },
  },
};

/** Die Hülle von ChurchTools um eine Trefferliste. `pagination` ist nur die der einen Seite (gemessen). */
function seite(treffer: unknown[]) {
  return {
    data: treffer,
    meta: {
      count: treffer.length,
      pagination: { total: treffer.length, limit: 100, current: 1, lastPage: 1 },
    },
  };
}

const ORIGINAL = {
  name: 'Treu.chordpro',
  fileUrl: 'https://ct.test/?q=public/filedownload&id=900',
};

function liedMitTonart(key: string | null) {
  ct.liefere('/api/songs/7', {
    data: {
      id: 7,
      name: 'Treu',
      ccli: '4330228',
      category: { id: 1 },
      arrangements: [
        {
          id: 70,
          name: 'Standard',
          isDefault: true,
          key,
          keyOfArrangement: key,
          bpm: null,
          beat: null,
          files: [ORIGINAL],
        },
      ],
    },
  });
}

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  ct = new FakeCt();
  ct.installieren();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Suchen und Abfragen über /api/ccli/songs', () => {
  it('Suche: Titel, limit und page in der Anfrage; Lizenz zählt, Interna bleiben draußen', async () => {
    ct.liefere('/api/ccli/songs', seite([TREFFER]));
    const r = await suchen('  Wo ich auch stehe ');
    expect(ct.aufrufe.filter((a) => a.includes('/api/ccli/'))).toEqual([
      'GET /api/ccli/songs?query=Wo%20ich%20auch%20stehe&limit=100&page=1',
    ]);
    expect(r.vollstaendig).toBe(true);
    expect(r.gesamt).toBe(1);
    expect(r.treffer[0]).toEqual({
      songNumber: 4330228,
      title: 'Wo ich auch stehe',
      authors: ['Albert Frey'],
      defaultKey: 'C',
      hasLyrics: true,
      hasChordPro: false,
      hasChordSheet: false,
    });
    expect(JSON.stringify(r)).not.toContain('999');
  });

  it('ein leerer Titel geht gar nicht erst raus', async () => {
    await expect(suchen('   ')).rejects.toMatchObject({ status: 400 });
    expect(ct.aufrufe.filter((a) => a.includes('/api/ccli/'))).toEqual([]);
  });

  it('Abfrage per Nummer liefert das Copyright; unbekannte Nummer → die bisherige Meldung', async () => {
    ct.liefere('/api/ccli/songs/4330228', {
      data: { ...TREFFER, copyrights: ['2002 Immanuel Lobpreisverlag'] },
    });
    expect(await lied(4330228)).toMatchObject({ copyright: '2002 Immanuel Lobpreisverlag' });
    ct.liefere('/api/ccli/songs/1', { messageKey: 'ccli.songnumber.not.found' }, 404);
    await expect(lied(1)).rejects.toMatchObject({
      status: 404,
      message: 'Zur CCLI-Nummer 1 wurde nichts gefunden.',
    });
  });

  it('Liedtext läuft weiter über die alte Schnittstelle, samt Hinweis von CCLI', async () => {
    ct.schreibAntworten[AJAX] = ccli({
      data: {
        songNumber: 4330228,
        lyricParts: [{ partLabel: 'Vers 1', lyrics: 'Wo ich auch stehe' }],
        disclaimer: 'For use solely with the SongSelect Terms of Use.',
      },
    });
    expect(await liedtext(4330228)).toMatchObject({
      teile: [{ label: 'Vers 1', text: 'Wo ich auch stehe' }],
      disclaimer: 'For use solely with the SongSelect Terms of Use.',
    });
    expect(ct.geschrieben[0].felder).toMatchObject({ func: 'getCCLILyrics' });
  });

  it('kein Recht (401 bei gültiger Sitzung) → die SongSelect-Meldung, kein „Sitzung abgelaufen"', async () => {
    ct.liefere('/api/ccli/songs', { messageKey: 'exception.unauthorized' }, 401);
    const fehler = await suchen('Treu').catch((e: unknown) => e);
    expect(fehler).toBeInstanceOf(KeinSpeicherRecht);
    expect((fehler as Error).message).toBe(
      'Keine Berechtigung für CCLI SongSelect in ChurchTools.',
    );
  });
});

const IMPORT = 'POST /api/songs/7/arrangements/70/files/ccli';
const BOM_TEXT = '\uFEFF{title: Treu}\n{key: D}';

/**
 * `files/ccli` (#1239): ChurchTools legt die Datei selbst am Arrangement an (Datei X) und antwortet 201 mit der Liste.
 * Der Text von X ist über die Adresse abrufbar. `luegt`: 201, aber nichts angelegt.
 */
function importAntwortet(luegt = false): number {
  const id = ct.ablegen('Treu.chordpro', BOM_TEXT);
  ct.schreibAntworten[IMPORT] = () => {
    if (!luegt) ct.arrangementDateien.push({ arrangementId: 70, id, name: 'Treu.chordpro' });
    return new Response(
      JSON.stringify({
        data: [
          {
            id,
            name: 'Treu.chordpro',
            filename: 'Treu.chordpro',
            fileUrl: `https://ct.test/?q=public/filedownload&id=${id}`,
          },
        ],
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } },
    );
  };
  return id;
}

/** Alle schreibenden Aufrufe – das Löschen verbucht das FakeCt nicht unter `geschrieben`. */
const schreibend = () => ct.aufrufe.filter((a) => !a.startsWith('GET'));

describe('Notenblatt aus SongSelect holen', () => {
  it('ChurchTools legt an, die App ersetzt: erst holen, dann hochladen, dann das alte Original UND X löschen', async () => {
    liedMitTonart('D');
    const x = importAntwortet();
    await notenblattAusCcli(7, 70, 4330228);
    expect(schreibend()).toEqual([
      IMPORT,
      'POST /api/files/song_arrangement/70',
      'DELETE /api/files/900',
      `DELETE /api/files/${x}`,
    ]);
    // Die Tonart des Arrangements ging an files/ccli – nicht an die alte Schnittstelle.
    expect(ct.geschrieben[0].json).toEqual({ type: 'chordPro', key: 'D' });
    expect(ct.aufrufe.some((a) => a.includes('churchservice/ajax'))).toBe(false);
    // Seit L4-4 (23.10.2026): Den Titel führt ChurchTools schon („Treu“) – die Kopfzeile verlässt das Notenblatt,
    // {key} bleibt (notierte Tonart). Das BOM vor {title …} ist weg, sonst bliebe die Kopfzeile stehen.
    expect(await ct.geschrieben[1].datei?.text()).toBe('{key: D}');
  });

  it('meldet ChurchTools beim Hochladen Erfolg, legt aber nichts an: das alte Original bleibt, nur X geht (#842)', async () => {
    liedMitTonart('D');
    const x = importAntwortet();
    ct.uploadVerschwindet = true;
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({ status: 502 });
    expect(schreibend()).toEqual([
      IMPORT,
      'POST /api/files/song_arrangement/70',
      `DELETE /api/files/${x}`,
    ]);
  });

  it('legt files/ccli nichts an, obwohl es 201 sagt → 502, nichts weiter geschrieben', async () => {
    liedMitTonart('D');
    importAntwortet(true);
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({ status: 502 });
    expect(schreibend()).toEqual([IMPORT]);
  });

  it('409 „CCLI neu verbinden“ kommt MIT Status und klarer Meldung an – nichts weiter geschrieben', async () => {
    liedMitTonart('D');
    ct.schreibAntworten[IMPORT] = () =>
      new Response(JSON.stringify({ messageKey: 'ccli.token.outdated.login.required' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('CCLI SongSelect neu verbinden'),
    });
    expect(schreibend()).toEqual([IMPORT]);
  });

  it('403 „nicht lizenziert“ und 401 bei gültiger Sitzung: dieselbe Meldung, keine Abmeldung', async () => {
    liedMitTonart('D');
    ct.schreibAntworten[IMPORT] = () =>
      new Response(JSON.stringify({ messageKey: 'ccli.content.unavailable' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({
      status: 403,
      message: expect.stringContaining('Lizenz'),
    });
    ct.schreibAntworten[IMPORT] = () =>
      new Response(JSON.stringify({ message: 'exception.unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    const fehler = await notenblattAusCcli(7, 70, 4330228).catch((e: unknown) => e);
    expect(fehler).toBeInstanceOf(KeinSpeicherRecht);
    expect((fehler as Error).message).toContain('Lizenz');
  });

  it('ohne Tonart am Arrangement und ohne Vorschlag von CCLI: Abbruch statt Raten, nichts geschrieben', async () => {
    liedMitTonart(null);
    ct.liefere('/api/ccli/songs/4330228', { data: { ...TREFFER, keys: [] } });
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({ status: 400 });
    // Die Tonart kam per REST – geschrieben wurde nichts (kein Import, kein Upload).
    expect(ct.geschrieben).toEqual([]);
  });

  it('weicht die CCLI-Nummer von der am Lied ab, gibt es 409 – kein Abruf', async () => {
    liedMitTonart('D');
    await expect(notenblattAusCcli(7, 70, 1)).rejects.toMatchObject({ status: 409 });
    expect(ct.geschrieben).toEqual([]);
  });
});

describe('Akkordblatt aus SongSelect holen (#1223)', () => {
  it('zweispaltig: PATCH auf „… (zweispaltig).pdf“ über die Sitzung der Seite, nichts gelöscht', async () => {
    liedMitTonart('D');
    ct.schreibAntworten[IMPORT] = () => {
      ct.arrangementDateien.push({ arrangementId: 70, id: 950, name: 'Treu - D.pdf' });
      return new Response(
        JSON.stringify({
          data: [
            {
              id: 950,
              name: 'Treu - D.pdf',
              fileUrl: 'https://ct.test/?q=public/filedownload&id=950',
            },
          ],
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    };
    // Das Umbenennen liest nach: Der Name in der Liste muss danach ein anderer sein.
    ct.schreibAntworten['PATCH /api/files/950'] = () => {
      const d = ct.arrangementDateien.find((x) => x.id === 950);
      if (d) d.name = 'Treu - D (zweispaltig).pdf';
      return new Response(null, { status: 204 });
    };
    const liste = await akkordblattAusCcli({
      songId: 7,
      arrangementId: 70,
      songNumber: 4330228,
      key: 'D',
      columns: 2,
    });
    expect(schreibend()).toEqual([IMPORT, 'PATCH /api/files/950']);
    expect(ct.geschrieben[0].json).toEqual({ type: 'chordSheet', key: 'D', columns: 2 });
    expect(ct.geschrieben[1].json).toEqual({ name: 'Treu - D (zweispaltig).pdf' });
    expect(liste.map((f) => f.name)).toContain('Treu - D (zweispaltig).pdf');
  });
});

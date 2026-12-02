import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf, KeinSpeicherRecht } from './ctRuntime';
import { lied, liedtext, suchen } from './ctSongSelect';
import { notenblattAusCcli } from './ctSchreiben';
import { FakeCt } from './ctFake.testutil';

/**
 * CCLI SongSelect in der Erweiterung (#335, 3b-5). Die Regeln (Lizenzfilter, keine Interna, Tonart,
 * „erst holen, dann ersetzen") prüfen die Server-Tests – sie laufen seit dem Umzug durch dieselben
 * Funktionen in `@shared/ct/songselect`. Hier geht es um den Weg des Browsers: Suche und Liedangaben über
 * `GET /api/ccli/songs…` (#1239), Liedtext und ChordPro noch über die alte Schnittstelle mit CSRF und
 * `X-Requested-With` (doppelt verpackte Antwort), das Schreiben in ChurchTools.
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

describe('Notenblatt aus SongSelect holen', () => {
  it('in der Tonart des Arrangements – erst holen, dann hochladen, dann das alte Original löschen', async () => {
    liedMitTonart('D');
    ct.schreibAntworten[AJAX] = ccli({ data: { chordPro: '{title: Treu}\n{key: D}' } });
    await notenblattAusCcli(7, 70, 4330228);
    // Alle schreibenden Aufrufe – das Löschen verbucht das FakeCt nicht unter `geschrieben`.
    const reihe = ct.aufrufe.filter((a) => !a.startsWith('GET'));
    expect(reihe).toEqual([AJAX, 'POST /api/files/song_arrangement/70', 'DELETE /api/files/900']);
    expect(ct.geschrieben[0].felder).toMatchObject({
      func: 'getCCLIChordPro',
      songNumber: '4330228',
      title: 'Treu',
      tonality: 'D',
      arrangementID: '70',
    });
    // Seit L4-4 (23.10.2026): Den Titel führt ChurchTools schon („Treu“) – die Kopfzeile verlässt das Notenblatt,
    // {key} bleibt (notierte Tonart). Geschrieben wurde am Lied nichts (kein PUT in der Reihe oben).
    expect(await ct.geschrieben[1].datei?.text()).toBe('{key: D}');
  });

  it('meldet ChurchTools beim Hochladen Erfolg, legt aber nichts an: das alte Original bleibt (#842)', async () => {
    liedMitTonart('D');
    ct.schreibAntworten[AJAX] = ccli({ data: { chordPro: '{title: Treu}\n{key: D}' } });
    ct.uploadVerschwindet = true;
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({ status: 502 });
    expect(ct.aufrufe.filter((a) => a.startsWith('DELETE'))).toEqual([]);
  });

  it('liefert CCLI nichts, wird auch nichts gelöscht', async () => {
    liedMitTonart('D');
    ct.schreibAntworten[AJAX] = ccli({ data: { type: 'songChordPro' } });
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({ status: 502 });
    expect(ct.aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([AJAX]);
  });

  it('ohne Tonart am Arrangement und ohne Vorschlag von CCLI: Abbruch statt Raten, nichts geschrieben', async () => {
    liedMitTonart(null);
    ct.liefere('/api/ccli/songs/4330228', { data: { ...TREFFER, keys: [] } });
    await expect(notenblattAusCcli(7, 70, 4330228)).rejects.toMatchObject({ status: 400 });
    // Die Tonart kam per REST – geschrieben wurde nichts (kein ChordPro-Abruf, kein Upload).
    expect(ct.geschrieben).toEqual([]);
  });
});

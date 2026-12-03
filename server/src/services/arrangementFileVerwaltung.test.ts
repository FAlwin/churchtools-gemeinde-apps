import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  addArrangementFile,
  holeAkkordblattAusSongSelect,
  holeChordProAusSongSelect,
  listArrangementFiles,
  originalNotenblattSchreiben,
  removeArrangementFile,
  renameArrangementFile,
} from './setlistBuilder.js';
import { __resetSessionMemosForTests } from './ctSessionMemos.js';
import { liedAblage } from './ctLiedAblage.testutil.js';

/**
 * #321: Die drei Wege der Dateiverwaltung – auflisten, hinzufügen, löschen.
 *
 * **Der Kern dieser Datei ist der Löschweg.** `DELETE /api/files/{id}` in ChurchTools löscht anhand
 * der Nummer allein; ChurchTools prüft dabei, ob man Lieder bearbeiten darf, **nicht welche Datei
 * gemeint war**. Ohne die Zugehörigkeitsprüfung wäre unser Endpunkt also ein „lösche irgendeine Datei
 * in ChurchTools" – man müsste nur eine Nummer raten. Dieselbe Sorge wie bei `assertCtFileUrl` (#199),
 * und deshalb steht sie hier als Test, nicht nur als Kommentar.
 *
 * Gemockt wird `fetch`, damit die echten Pfade und Methoden mitgeprüft werden: Ein Test gegen
 * gemockte Service-Funktionen hätte eine falsche URL nie bemerkt.
 */
const COOKIE = 'ChurchTools_sid=abc';

/** Eine Datei, wie ChurchTools sie in einem Arrangement liefert. */
const datei = (name: string, id: number, size?: number | string) => ({
  name,
  fileUrl: `https://x.church.tools/?q=public/filedownload&id=${id}`,
  ...(size === undefined ? {} : { size }),
});

/** Lied 12 mit zwei Arrangements – 500 hat Dateien, 501 gehört zum selben Lied. */
const LIED = {
  id: 12,
  name: 'Treu',
  ccli: '4328979',
  arrangements: [
    {
      id: 500,
      name: 'Standard',
      key: 'D',
      keyOfArrangement: 'D',
      bpm: 75,
      beat: null,
      files: [
        datei('Treu.chordpro', 1, 2048),
        datei('Treu - E.pdf', 2, '4096'),
        datei('Treu — Akustik (App).chordpro', 3, 900),
      ],
    },
    { id: 501, name: 'Test', key: 'D', keyOfArrangement: 'D', bpm: 75, beat: null, files: [] },
  ],
};

function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Beantwortet Lied-Abrufe und Token, protokolliert jeden Schreibvorgang. */
function mockCt() {
  const schreibvorgaenge: { method: string; url: string }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const u = String(url);
    const method = init?.method ?? 'GET';
    if (u.includes('/api/csrftoken')) return Promise.resolve(jsonRes('token'));
    if (method === 'GET' && /\/api\/songs\/12$/.test(u)) return Promise.resolve(jsonRes(LIED));
    schreibvorgaenge.push({ method, url: u });
    return Promise.resolve(jsonRes(null, 200));
  });
  return schreibvorgaenge;
}

afterEach(() => {
  vi.restoreAllMocks();
  __resetSessionMemosForTests();
});

describe('listArrangementFiles', () => {
  it('listet alle Dateien des Arrangements samt Art und Größe', async () => {
    mockCt();
    await expect(listArrangementFiles(COOKIE, 12, 500)).resolves.toEqual([
      {
        fileId: 1,
        name: 'Treu.chordpro',
        // Sprechende Bezeichnung kommt vom SERVER: Der Versionsname steckt im `(App)`-Marker, und
        // diese Grammatik im Client nachzubauen hätte ihre Altlasten verloren (#321).
        label: 'Notenblatt (ChordPro)',
        size: 2048,
        kind: 'chordpro-original',
      },
      { fileId: 2, name: 'Treu - E.pdf', label: 'Treu - E.pdf', size: 4096, kind: 'pdf' },
      {
        fileId: 3,
        name: 'Treu — Akustik (App).chordpro',
        label: 'Version „Akustik"',
        size: 900,
        kind: 'chordpro-version',
      },
    ]);
  });

  it('ein leeres Arrangement ist eine leere Liste, kein Fehler', async () => {
    mockCt();
    await expect(listArrangementFiles(COOKIE, 12, 501)).resolves.toEqual([]);
  });

  it('ein fremdes Arrangement gibt es nicht (404)', async () => {
    mockCt();
    await expect(listArrangementFiles(COOKIE, 12, 999)).rejects.toThrow(
      /Arrangement nicht gefunden/,
    );
  });
});

describe('addArrangementFile', () => {
  it('lädt an das richtige Arrangement hoch und gibt die frische Liste zurück', async () => {
    const w = mockCt();
    const liste = await addArrangementFile(COOKIE, 12, 500, {
      filename: 'neu.pdf',
      mime: 'application/pdf',
      inhalt: new Uint8Array([1, 2, 3]),
    });

    expect(w).toHaveLength(1);
    expect(w[0].method).toBe('POST');
    expect(w[0].url).toContain('/api/files/song_arrangement/500');
    // Die Liste kommt frisch zurück – der Client braucht die neue Datei-ID, ohne selbst noch
    // einmal zu fragen (#300: jede vermeidbare Anfrage zählt).
    expect(liste).toHaveLength(3);
  });

  it('reinigt den Dateinamen – er kommt aus dem Browser und ist nicht zu glauben', async () => {
    mockCt();
    // Der Name landet nur im Multipart, nicht in der URL; geprüft wird, dass es nicht scheitert und
    // der Weg derselbe bleibt. Die Reinigung selbst ist in `safeFileName` einzeln geprüft.
    await expect(
      addArrangementFile(COOKIE, 12, 500, {
        filename: '../../geheim.pdf',
        mime: 'application/pdf',
        inhalt: new Uint8Array([1]),
      }),
    ).resolves.toBeDefined();
  });

  it('lehnt einen Namen ab, von dem nach der Reinigung nichts übrig ist', async () => {
    const w = mockCt();
    await expect(
      addArrangementFile(COOKIE, 12, 500, {
        filename: '///',
        mime: 'application/pdf',
        inhalt: new Uint8Array([1]),
      }),
    ).rejects.toThrow(/Dateinamen/);
    // Und zwar BEVOR irgendetwas geschrieben wurde.
    expect(w).toHaveLength(0);
  });

  it('lädt nicht an ein Arrangement, das nicht zu diesem Lied gehört', async () => {
    const w = mockCt();
    await expect(
      addArrangementFile(COOKIE, 12, 999, {
        filename: 'a.pdf',
        mime: 'application/pdf',
        inhalt: new Uint8Array([1]),
      }),
    ).rejects.toThrow(/Arrangement nicht gefunden/);
    expect(w).toHaveLength(0);
  });
});

describe('removeArrangementFile – die Zugehörigkeit ist die Sicherung', () => {
  it('löscht eine Datei des Lieds', async () => {
    const w = mockCt();
    await removeArrangementFile(COOKIE, 12, 2);

    expect(w).toHaveLength(1);
    expect(w[0].method).toBe('DELETE');
    expect(w[0].url).toContain('/api/files/2');
  });

  it('löscht NICHTS, wenn die Datei nicht zu diesem Lied gehört', async () => {
    // Der eigentliche Grund dieser Datei: Ohne die Prüfung wäre 4711 (z. B. das Foto einer Person)
    // über unseren Endpunkt löschbar, nur weil jemand die Nummer kennt.
    const w = mockCt();
    await expect(removeArrangementFile(COOKIE, 12, 4711)).rejects.toThrow(/Datei nicht gefunden/);
    expect(w).toHaveLength(0);
  });

  it('findet auch eine Datei aus einem anderen Arrangement DESSELBEN Lieds', async () => {
    // Gelöscht wird über das Lied, nicht über das Arrangement – wer im Menü eines Arrangements
    // steht, darf trotzdem keine Datei eines fremden LIEDS treffen, aber eine des eigenen schon.
    const w = mockCt();
    await removeArrangementFile(COOKIE, 12, 1);
    expect(w[0].url).toContain('/api/files/1');
  });
});

/**
 * Umbenennen (31.10.2026). Gemessen an der Test-Instanz: `PATCH /files/<id> {name}` → 204, Name wirklich geändert.
 *
 * **Der Kern ist das Nachlesen:** Ein 204 allein beweist nichts (`PATCH /files/<id> {securityLevelId}` antwortete
 * schon einmal 204 und änderte nichts). Deshalb spielt der Mock hier ChurchTools nach: Ein PATCH ändert den Namen im
 * Lied – außer, er soll lügen.
 */
describe('renameArrangementFile – direkt umbenennen, dann nachlesen', () => {
  function mockUmbenennen(opts: { luegt?: boolean; dazu?: ReturnType<typeof datei>[] } = {}) {
    const lied = structuredClone(LIED);
    lied.arrangements[0].files.push(...(opts.dazu ?? []));
    const w: { method: string; url: string; body: unknown }[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/api/csrftoken')) return Promise.resolve(jsonRes('token'));
      if (method === 'GET' && /\/api\/songs\/12$/.test(u)) return Promise.resolve(jsonRes(lied));
      const body: unknown = init?.body ? JSON.parse(String(init.body)) : null;
      w.push({ method, url: u, body });
      const id = Number(/\/api\/files\/(\d+)$/.exec(u)?.[1]);
      const f = lied.arrangements[0].files.find((x) => x.fileUrl.endsWith(`id=${id}`));
      if (method === 'PATCH' && f && !opts.luegt) f.name = (body as { name: string }).name;
      return Promise.resolve(new Response(null, { status: 204 }));
    });
    return w;
  }

  it('schickt PATCH /files/<id> mit dem neuen Namen – die Endung bleibt', async () => {
    const w = mockUmbenennen();
    const liste = await renameArrangementFile(COOKIE, 12, 500, 2, 'Leadsheet E');
    expect(w).toEqual([
      {
        method: 'PATCH',
        url: expect.stringContaining('/api/files/2') as string,
        body: { name: 'Leadsheet E.pdf' },
      },
    ]);
    expect(liste.find((d) => d.fileId === 2)?.name).toBe('Leadsheet E.pdf');
  });

  it('ein 204 ohne Wirkung ist ein Fehler, kein Erfolg', async () => {
    mockUmbenennen({ luegt: true });
    await expect(renameArrangementFile(COOKIE, 12, 500, 2, 'Leadsheet E')).rejects.toThrow(
      /nicht übernommen/,
    );
  });

  it('eine Version wird NICHT als Datei umbenannt – nichts geschrieben', async () => {
    // Ihr Name steckt im Schlüssel von Tonart und Anmerkungen; sie geht über `versionAendern`.
    const w = mockUmbenennen();
    await expect(renameArrangementFile(COOKIE, 12, 500, 3, 'Neu')).rejects.toThrow(/Version/);
    expect(w).toHaveLength(0);
  });

  it('ein Name, der wie eine Version aussieht, geht nicht – das Original bliebe sonst ohne Notenblatt', async () => {
    const w = mockUmbenennen();
    await expect(renameArrangementFile(COOKIE, 12, 500, 1, 'Treu — Live (App)')).rejects.toThrow(
      /Versionen aus dem Editor/,
    );
    expect(w).toHaveLength(0);
  });

  it('ein gleicher Name daneben → 409, nichts geschrieben', async () => {
    const w = mockUmbenennen({ dazu: [datei('Lead.pdf', 9)] });
    await expect(renameArrangementFile(COOKIE, 12, 500, 2, 'Lead')).rejects.toThrow(
      /schon eine Datei/,
    );
    expect(w).toHaveLength(0);
  });

  it('ein unveränderter Name schreibt nichts', async () => {
    const w = mockUmbenennen();
    await renameArrangementFile(COOKIE, 12, 500, 2, 'Treu - E');
    expect(w).toHaveLength(0);
  });

  it('eine Datei aus einem anderen Arrangement → 404, nichts geschrieben', async () => {
    // Umbenannt wird über das Arrangement: Ohne die Prüfung ließe sich über eine bekannte Nummer jede Datei treffen.
    const w = mockUmbenennen();
    await expect(renameArrangementFile(COOKIE, 12, 501, 2, 'X')).rejects.toThrow(
      /Datei nicht gefunden/,
    );
    await expect(renameArrangementFile(COOKIE, 12, 500, 4711, 'X')).rejects.toThrow(
      /Datei nicht gefunden/,
    );
    expect(w).toHaveLength(0);
  });
});

/**
 * #322, Schritt 9 / #1239: Das Notenblatt aus CCLI SongSelect holen – seit dem 02.12.2026 über
 * `POST /api/songs/{id}/arrangements/{id}/files/ccli`.
 *
 * **ChurchTools legt die Datei dabei selbst an** (Datei X, gemessen: 201 mit der Liste der angelegten Dateien); die App
 * lädt ihren Text, schreibt das Notenblatt über `notenblattSchreiben` (das ALLE Original-ChordPro ersetzt, X
 * eingeschlossen) und räumt bei einem Fehlschlag NUR X auf. Geprüft am protokollierten `fetch`, damit Reihenfolge und
 * Ziel-IDs wirklich stimmen. Die Fehlerzweige im Einzelnen stehen in `shared/ct/songselect.test.ts`; hier geht es um den
 * Anschluss des Servers: Pfade, Rumpf, Status-Übersetzung, kein Abmelden bei 401.
 */
describe('holeChordProAusSongSelect – ChurchTools legt an, die App ersetzt', () => {
  const BOM_TEXT = '\uFEFF{title: Treu}\n{key: D}\n[D]Zeile';

  /** Wie `mockCt`, aber mit CSRF-Token, `files/ccli` und dem Download von X (mit BOM, wie gemessen). */
  function mockSongSelect(
    opts: { importStatus?: number; downloadScheitert?: boolean; leererText?: boolean } = {},
  ) {
    const w: { method: string; url: string; body: unknown }[] = [];
    const ablage = liedAblage(LIED, { basis: 'https://test.church.tools' });
    const angelegt = new Map<string, string>();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/api/csrftoken')) return Promise.resolve(jsonRes('token'));
      if (method === 'GET' && /\/api\/songs\/12$/.test(u)) {
        return Promise.resolve(jsonRes(ablage.lesen()));
      }
      if (method === 'GET' && u.includes('q=public/filedownload')) {
        if (opts.downloadScheitert) return Promise.resolve(jsonRes(null, 502));
        const text = angelegt.get(new URL(u).searchParams.get('id') ?? '');
        return Promise.resolve(new Response(text ?? 'alt', { status: 200 }));
      }
      w.push({ method, url: u, body: init?.body });
      ablage.merke(u, init);
      if (/\/api\/songs\/12\/arrangements\/500\/files\/ccli$/.test(u)) {
        if (opts.importStatus) return Promise.resolve(jsonRes(null, opts.importStatus));
        const auftrag = JSON.parse(String(init?.body)) as { type: string; key: string };
        if (auftrag.type === 'lyrics') {
          // Gemessen (03.12.2026): `.txt` und `.sng`, beide in `data`. Ausgedachte Zeilen.
          const txt = ablage.anlegen(500, 'Treu.txt');
          const sng = ablage.anlegen(500, 'Treu.sng');
          angelegt.set(
            String(txt.id),
            'Treu\nAuthors: Erika Muster\n\nVerse 1\nErste Zeile\n\n\nCCLI Song #4328979\nFor use solely with the SongSelect Terms of Use. Beispiel.\nCCLI License #1\n',
          );
          angelegt.set(String(sng.id), '\uFEFF#Title=Treu\n');
          return Promise.resolve(
            jsonRes(
              [txt, sng].map((d) => ({ ...d, filename: d.name, size: 12 })),
              201,
            ),
          );
        }
        const pdf = auftrag.type === 'chordSheet';
        const datei = ablage.anlegen(500, pdf ? `Treu - ${auftrag.key}.pdf` : 'Treu.chordpro');
        angelegt.set(String(datei.id), opts.leererText ? '\uFEFF ' : BOM_TEXT);
        return Promise.resolve(jsonRes([{ ...datei, filename: datei.name, size: 123 }], 201));
      }
      return Promise.resolve(jsonRes(null, 200));
    });
    return w;
  }

  const loeschen = (w: { method: string; url: string }[]) =>
    w.filter((x) => x.method === 'DELETE').map((x) => x.url.split('/').pop());

  it('holt zuerst, lädt das neue Blatt hoch und löscht ERST danach – X und das alte Original', async () => {
    const w = mockSongSelect();
    await holeChordProAusSongSelect(COOKIE, 12, 500, 4328979);

    const holen = w.findIndex((x) => x.url.endsWith('/arrangements/500/files/ccli'));
    const hochladen = w.findIndex((x) => x.url.includes('/api/files/song_arrangement/'));
    const erstesLoeschen = w.findIndex((x) => x.method === 'DELETE');
    expect(holen).toBeGreaterThanOrEqual(0);
    expect(hochladen).toBeGreaterThan(holen);
    // Die eigentliche Zusage: gelöscht wird ERST, wenn die neue Datei wirklich liegt.
    expect(erstesLoeschen).toBeGreaterThan(hochladen);
    // Das alte Original (ID 1) und X (die von ChurchTools angelegte, ID 9000) – nicht die neue (9001), nicht die Version (3).
    expect(loeschen(w).sort()).toEqual(['1', '9000']);
  });

  it('art „liedtext“ (#1262): holt `lyrics` ohne Tonart, schreibt das Blatt und löscht `.txt`/`.sng` (und das alte Original)', async () => {
    const w = mockSongSelect();
    await holeChordProAusSongSelect(COOKIE, 12, 500, 4328979, 'liedtext');

    const importe = w.filter((x) => x.url.endsWith('/arrangements/500/files/ccli'));
    expect(importe.map((x) => JSON.parse(String(x.body)))).toEqual([{ type: 'lyrics' }]);
    const hochgeladen = w.findIndex((x) => x.url.includes('/api/files/song_arrangement/'));
    expect(hochgeladen).toBeGreaterThan(w.indexOf(importe[0]));
    expect(w.findIndex((x) => x.method === 'DELETE')).toBeGreaterThan(hochgeladen);
    // Altes Original (1), `.txt` (9000), `.sng` (9001) – nicht das neue Blatt (9002), nicht die Version (3).
    expect(loeschen(w).sort()).toEqual(['1', '9000', '9001']);
  });

  it('schickt die Tonart DES ARRANGEMENTS an files/ccli', async () => {
    // CCLI transponiert beim Holen. Die falsche Tonart ergibt ein Blatt, das nicht zum Arrangement passt.
    const w = mockSongSelect();
    await holeChordProAusSongSelect(COOKIE, 12, 500, 4328979);
    const holen = w.find((x) => x.url.endsWith('/files/ccli'));
    expect(holen?.method).toBe('POST');
    expect(JSON.parse(String(holen?.body))).toEqual({ type: 'chordPro', key: 'D' }); // Arrangement 500 steht auf D
  });

  it('entfernt das BOM aus dem hochgeladenen Text (der Server liest Bytes, nicht `Response.text()`)', async () => {
    const w = mockSongSelect();
    await holeChordProAusSongSelect(COOKIE, 12, 500, 4328979);
    const hoch = w.find((x) => x.url.includes('/api/files/song_arrangement/500'));
    const datei = (hoch?.body as FormData).get('files[]') as File;
    expect(datei.name).toBe('Treu.chordpro');
    // Die Bytes prüfen, nicht `datei.text()`: Das dekodiert UTF-8 und verschluckt ein BOM selbst – der Test wäre blind.
    const bytes = new Uint8Array(await datei.arrayBuffer());
    expect([...bytes.slice(0, 3)]).not.toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
    // Die Kopfzeile „{title: Treu}“ verlässt das Blatt (ChurchTools führt den Titel) – das geht nur, wenn sie erkannt wird.
    expect(text).not.toContain('{title');
    expect(text).toContain('{key: D}');
  });

  it('löscht NICHTS, wenn der Abruf bei ChurchTools scheitert', async () => {
    const w = mockSongSelect({ importStatus: 502 });
    await expect(holeChordProAusSongSelect(COOKIE, 12, 500, 4328979)).rejects.toMatchObject({
      status: 502,
      message: 'SongSelect antwortet gerade nicht. Bitte gleich noch einmal versuchen.',
    });
    expect(loeschen(w)).toEqual([]);
    expect(w.filter((x) => x.url.includes('/api/files/song_arrangement/'))).toHaveLength(0);
  });

  it('löscht nur X, wenn sich der Text nicht laden lässt – das alte Blatt bleibt', async () => {
    const w = mockSongSelect({ downloadScheitert: true });
    await expect(holeChordProAusSongSelect(COOKIE, 12, 500, 4328979)).rejects.toThrow();
    expect(loeschen(w)).toEqual(['9000']);
  });

  it('löscht nur X, wenn der Text leer ist („Erfolg“ ohne Inhalt)', async () => {
    const w = mockSongSelect({ leererText: true });
    await expect(holeChordProAusSongSelect(COOKIE, 12, 500, 4328979)).rejects.toThrow(
      /kein Notenblatt/,
    );
    expect(loeschen(w)).toEqual(['9000']);
    expect(w.filter((x) => x.url.includes('/api/files/song_arrangement/'))).toHaveLength(0);
  });

  it('übersetzt die Fehler von files/ccli in klare Meldungen – mit dem Status, nicht als 502', async () => {
    for (const [status, text] of [
      [409, /CCLI SongSelect neu verbinden/],
      [422, /keine CCLI-Nummer/],
      [404, /kennt dieses Lied/],
    ] as const) {
      const w = mockSongSelect({ importStatus: status });
      await expect(holeChordProAusSongSelect(COOKIE, 12, 500, 4328979)).rejects.toMatchObject({
        status,
        message: expect.stringMatching(text),
      });
      expect(loeschen(w)).toEqual([]);
      vi.restoreAllMocks();
    }
  });

  it('403 und 401 heißen „nicht erlaubt“ (403) – bei einer gültigen Sitzung wird NICHT abgemeldet', async () => {
    for (const status of [403, 401]) {
      mockSongSelect({ importStatus: status });
      await expect(holeChordProAusSongSelect(COOKIE, 12, 500, 4328979)).rejects.toMatchObject({
        status: 403,
        message: expect.stringContaining('Lizenz'),
      });
      vi.restoreAllMocks();
    }
  });

  it('weicht die CCLI-Nummer von der am Lied ab, gibt es 409 und KEINEN Abruf', async () => {
    const w = mockSongSelect();
    await expect(holeChordProAusSongSelect(COOKIE, 12, 500, 1234567)).rejects.toMatchObject({
      status: 409,
    });
    expect(w).toHaveLength(0);
  });

  it('lässt die verwalteten Versionen in Ruhe – die gehören nicht CCLI', async () => {
    const w = mockSongSelect();
    await holeChordProAusSongSelect(COOKIE, 12, 500, 4328979);
    // Datei 3 ist „Treu — Akustik (App).chordpro“ und muss bleiben.
    expect(loeschen(w)).not.toContain('3');
  });

  it('holt nicht für ein fremdes Arrangement', async () => {
    const w = mockSongSelect();
    await expect(holeChordProAusSongSelect(COOKIE, 12, 999, 4328979)).rejects.toThrow(
      /Arrangement nicht gefunden/,
    );
    expect(w).toHaveLength(0);
  });
});

describe('holeAkkordblattAusSongSelect (#1223) – kommt dazu, ersetzt nichts', () => {
  function mockAkkord() {
    const w: { method: string; url: string; body: unknown }[] = [];
    const ablage = liedAblage(LIED, { basis: 'https://test.church.tools' });
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/api/csrftoken')) return Promise.resolve(jsonRes('token'));
      if (method === 'GET' && /\/api\/songs\/12$/.test(u)) {
        return Promise.resolve(jsonRes(ablage.lesen()));
      }
      w.push({ method, url: u, body: init?.body });
      ablage.merke(u, init);
      if (u.endsWith('/files/ccli')) {
        const auftrag = JSON.parse(String(init?.body)) as { key: string };
        const d = ablage.anlegen(500, `Treu - ${auftrag.key}.pdf`);
        return Promise.resolve(jsonRes([{ ...d, filename: d.name }], 201));
      }
      if (method === 'PATCH') {
        const id = Number(u.split('/').pop());
        const neuerName = (JSON.parse(String(init?.body)) as { name: string }).name;
        ablage.umbenennen(id, neuerName);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(jsonRes(null, 200));
    });
    return w;
  }
  const auftrag = {
    songId: 12,
    arrangementId: 500,
    songNumber: 4328979,
    key: 'D',
    columns: 1 as const,
  };

  it('einspaltig: ein POST, nichts umbenannt, nichts gelöscht', async () => {
    const w = mockAkkord();
    const liste = await holeAkkordblattAusSongSelect(COOKIE, auftrag);
    expect(w.map((x) => x.method)).toEqual(['POST']);
    expect(JSON.parse(String(w[0].body))).toEqual({ type: 'chordSheet', key: 'D', columns: 1 });
    expect(liste.map((f) => f.name)).toContain('Treu - D.pdf');
  });

  it('zweispaltig: PATCH auf „… (zweispaltig).pdf“ mit der ID der neuen Datei', async () => {
    const w = mockAkkord();
    const liste = await holeAkkordblattAusSongSelect(COOKIE, { ...auftrag, columns: 2 });
    expect(w.map((x) => x.method)).toEqual(['POST', 'PATCH']);
    expect(w[1].url).toMatch(/\/api\/files\/9000$/);
    expect(JSON.parse(String(w[1].body))).toEqual({ name: 'Treu - D (zweispaltig).pdf' });
    expect(liste.map((f) => f.name)).toContain('Treu - D (zweispaltig).pdf');
  });

  it('gibt es das Blatt in dieser Tonart schon (Datei „Treu - E.pdf“), kommt 409 und KEIN Abruf', async () => {
    const w = mockAkkord();
    await expect(
      holeAkkordblattAusSongSelect(COOKIE, { ...auftrag, key: 'E' }),
    ).rejects.toMatchObject({ status: 409 });
    expect(w).toHaveLength(0);
  });
});

/**
 * `originalNotenblattSchreiben` – das Original aus eigenem Text (Editor nach dem Anlegen, 04.09.2026).
 *
 * Dieselbe Regel wie beim SongSelect-Import, jetzt an EINER Stelle: pro Arrangement genau ein Original,
 * erst hochladen, dann das alte löschen, die `(App)`-Versionen bleiben. Geprüft am protokollierten
 * `fetch`, damit Reihenfolge und Ziel-IDs wirklich stimmen – nicht an gemockten Service-Funktionen.
 */
describe('originalNotenblattSchreiben – erst hochladen, dann ersetzen', () => {
  /** Wie `mockCt`, aber der Upload kann scheitern. */
  function mockUpload(opts: { uploadScheitert?: boolean; uploadVerschwindet?: boolean } = {}) {
    const w: { method: string; url: string }[] = [];
    const ablage = liedAblage(LIED, {
      basis: 'https://x.church.tools',
      uploadVerschwindet: opts.uploadVerschwindet,
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/api/csrftoken')) return Promise.resolve(jsonRes('token'));
      if (method === 'GET' && /\/api\/songs\/12$/.test(u)) {
        return Promise.resolve(jsonRes(ablage.lesen()));
      }
      w.push({ method, url: u });
      if (opts.uploadScheitert && u.includes('/api/files/song_arrangement/')) {
        return Promise.resolve(jsonRes(null, 502));
      }
      ablage.merke(u, init);
      return Promise.resolve(jsonRes(null, 200));
    });
    return w;
  }

  it('lädt als `<Titel>.chordpro` hoch und löscht das alte Original ERST danach', async () => {
    const w = mockUpload();
    await originalNotenblattSchreiben(COOKIE, 12, 500, '{title: Treu}\n[D]Neu');

    const hochladen = w.findIndex((x) => x.url.includes('/api/files/song_arrangement/500'));
    const loeschen = w.findIndex((x) => x.method === 'DELETE');
    expect(hochladen).toBeGreaterThanOrEqual(0);
    expect(loeschen).toBeGreaterThan(hochladen);
    expect(w[loeschen].url).toContain('/api/files/1'); // das alte Original …
  });

  it('lässt die verwaltete Version `(App)` und die PDF in Ruhe', async () => {
    const w = mockUpload();
    await originalNotenblattSchreiben(COOKIE, 12, 500, 'x');
    const geloescht = w.filter((x) => x.method === 'DELETE').map((x) => x.url);
    expect(geloescht.some((u) => u.endsWith('/api/files/3'))).toBe(false); // … nicht die Version
    expect(geloescht.some((u) => u.endsWith('/api/files/2'))).toBe(false); // … und nicht die PDF
    expect(geloescht).toHaveLength(1);
  });

  it('löscht NICHTS, wenn ChurchTools Erfolg meldet, aber nichts anlegt (#842)', async () => {
    // Die Lehre vom 11.08.2026: Erst die neu gelesene Liste zählt, nicht das 2xx des Hochladens.
    const w = mockUpload({ uploadVerschwindet: true });
    await expect(originalNotenblattSchreiben(COOKIE, 12, 500, 'x')).rejects.toMatchObject({
      status: 502,
    });
    expect(w.some((x) => x.method === 'DELETE')).toBe(false);
  });

  it('liefert die Liste danach – mit dem neuen Original, ohne das alte', async () => {
    mockUpload();
    const liste = await originalNotenblattSchreiben(COOKIE, 12, 500, 'x');
    const originale = liste.filter((d) => d.name === 'Treu.chordpro');
    expect(originale).toHaveLength(1);
    expect(originale[0].fileId).not.toBe(1);
  });

  it('löscht NICHTS, wenn der Upload scheitert – ein Lied ohne Blatt wäre schlimmer als ein Doppel', async () => {
    const w = mockUpload({ uploadScheitert: true });
    await expect(originalNotenblattSchreiben(COOKIE, 12, 500, 'x')).rejects.toBeTruthy();
    expect(w.some((x) => x.method === 'DELETE')).toBe(false);
  });

  it('schreibt an das Arrangement, das zum Lied gehört – ein fremdes gibt es nicht', async () => {
    mockUpload();
    await expect(originalNotenblattSchreiben(COOKIE, 12, 999, 'x')).rejects.toMatchObject({
      status: 404,
    });
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { CtNotenSchreiber } from './notenblaetter';
import type { CtVerwalter } from './liedVerwaltung';
import type { CtSong } from './typen';
import {
  akkordblattAusSongSelect,
  akkordblattName,
  CCLI_TONARTEN,
  ccliImport,
  ccliTonartenAuswahl,
  istCcliTonart,
  liedtextNotenblattAusSongSelect,
  notenblattAusSongSelect,
  notenblattNachArt,
  type SongSelectPort,
} from './songselect';

/**
 * Notenblatt und Akkordblatt aus SongSelect über `POST …/files/ccli` (#1239, #1223) – **gegen eine Attrappe von
 * ChurchTools, die sich wie gemessen verhält** (02.12.2026, CT 3.139.1): Der Aufruf legt die Datei(en) selbst am
 * Arrangement an und antwortet 201 mit der Liste; ein zweiter Aufruf legt eine zweite, GLEICHNAMIGE Datei an;
 * `chordPro` heißt `<Titel>.chordpro` und beginnt mit einem BOM; `chordSheet` heißt `<Titel> - <Tonart>.pdf`, auch bei
 * zwei Spalten. Hochladen, Löschen und Umbenennen verändern die Liste wirklich – damit nachgelesen werden kann.
 *
 * Jeder Fehlerzweig hat seinen eigenen Test, und jeder prüft **was NICHT passiert** (kein Abruf, nichts gelöscht, nur
 * Datei X gelöscht) – nicht nur, dass ein Fehler kommt.
 */

const url = (id: number) => `https://ct.test/?q=public/filedownload&id=${id}`;

interface Optionen {
  ccli?: string | null;
  key?: string | null;
  /** `keyOfArrangement`, falls er von `key` abweichen soll. */
  alias?: string | null;
  /** Dateien, die schon im Arrangement liegen (Name, ID). */
  dateien?: [string, number][];
  /** ChurchTools antwortet 201, legt aber nichts an – der „lügende Erfolg“ (11.08.2026). */
  importLuegt?: boolean;
  importMitStatus?: number;
  textScheitert?: boolean;
  /** Was `dateiText` für die ChordPro-Datei liefert (Standard: mit BOM, wie gemessen). */
  text?: string;
  hochladenScheitert?: boolean;
  loeschenScheitert?: boolean;
  umbenennenScheitert?: boolean;
  /** Was `dateiText` für die `.txt` des Liedtext-Imports liefert (Standard: Export wie gemessen, ohne BOM). */
  liedtext?: string;
  /** Der Liedtext-Import legt nur die `.sng` an (kein `.txt`). */
  ohneTxt?: boolean;
}

/** Der Liedtext-Export, wie gemessen (03.12.2026) – mit ausgedachten Zeilen. */
function liedtextTxt(): string {
  return [
    'Treu',
    'Authors: Erika Muster',
    '(c) 2001 Beispielverlag',
    '',
    'Verse 1',
    'Erste Zeile',
    'Zweite Zeile',
    '',
    'Chorus 1',
    'Refrain Zeile',
    '',
    '',
    'CCLI Song #4328979',
    '(c) 2001 Beispielverlag',
    'For use solely with the SongSelect Terms of Use. Beispielhinweis.',
    'CCLI License #2395145',
    '',
  ].join('\n');
}

const BOM = '﻿';

function chordProText(key = 'D') {
  return `${BOM}{title: Treu}\n{key: ${key}}\n\n{comment: Vers 1}\n[${key}]Zeile\n`;
}

function ct(o: Optionen = {}) {
  const dateien = new Map<number, { name: string; inhalt: string }>();
  for (const [name, id] of o.dateien ?? [
    ['Treu.chordpro', 1],
    ['Treu — Akustik (App).chordpro', 3],
  ]) {
    dateien.set(id, { name, inhalt: '[D]alt' });
  }
  let naechste = 9000;
  /** Alles, was ChurchTools erreicht – in der Reihenfolge. */
  const aufrufe: string[] = [];
  const geschrieben: { pfad: string; json?: unknown }[] = [];
  const hochgeladen: string[] = [];
  const fehler = (st: number, m: string) => Object.assign(new Error(m), { status: st });

  const song = (): CtSong => ({
    id: 7,
    name: 'Treu',
    author: null,
    ccli: o.ccli === undefined ? '4328979' : o.ccli,
    copyright: null,
    category: { id: 1, name: 'Lobpreis' },
    arrangements: [
      {
        id: 70,
        name: 'Standard',
        key: o.key === undefined ? 'D' : o.key,
        keyOfArrangement: o.alias !== undefined ? o.alias : o.key === undefined ? 'D' : o.key,
        bpm: null,
        beat: null,
        files: [...dateien].map(([id, d]) => ({ name: d.name, fileUrl: url(id) })),
      },
    ],
  });

  const s = {
    song: () => Promise.resolve(song()),
    fehler,
    bearbeitbareKategorien: () => Promise.resolve([{ id: 1, name: 'Lobpreis' }]),
    alleLieder: () => Promise.resolve([]),
    schreibe(pfad: string, a: { method: string; json?: unknown; statusMeldungen?: object }) {
      aufrufe.push(`${a.method} ${pfad}`);
      geschrieben.push({ pfad, json: a.json });
      if (/\/files\/ccli$/.test(pfad)) {
        if (o.importMitStatus) {
          return Promise.reject(fehler(o.importMitStatus, `Meldung ${o.importMitStatus}`));
        }
        const auftrag = a.json as { type: string; key: string };
        if (auftrag.type === 'lyrics') {
          // Gemessen: zwei Dateien, `.txt` ohne BOM und `.sng` mit BOM.
          const neue: { id: number; name: string }[] = [];
          for (const [name, inhalt] of [
            ['Treu.txt', o.liedtext ?? liedtextTxt()],
            ['Treu.sng', BOM + '#Title=Treu\n---\nVerse 1\nErste Zeile\n'],
          ] as const) {
            if (o.ohneTxt && name.endsWith('.txt')) continue;
            const id = naechste++;
            if (!o.importLuegt) dateien.set(id, { name, inhalt });
            neue.push({ id, name });
          }
          return Promise.resolve({
            data: neue.map((d) => ({ ...d, filename: d.name, fileUrl: url(d.id) })),
          });
        }
        const pdf = auftrag.type === 'chordSheet';
        const name = pdf ? `Treu - ${auftrag.key}.pdf` : 'Treu.chordpro';
        const id = naechste++;
        if (!o.importLuegt) {
          dateien.set(id, { name, inhalt: pdf ? '%PDF' : (o.text ?? chordProText(auftrag.key)) });
        }
        return Promise.resolve({ data: [{ id, name, filename: name, fileUrl: url(id) }] });
      }
      const datei = /\/files\/(\d+)$/.exec(pfad);
      if (datei && a.method === 'DELETE') {
        if (o.loeschenScheitert) return Promise.reject(fehler(502, 'Löschen scheitert'));
        dateien.delete(Number(datei[1]));
        return Promise.resolve(null);
      }
      if (datei && a.method === 'PATCH') {
        if (o.umbenennenScheitert) return Promise.reject(fehler(502, 'Umbenennen scheitert'));
        const d = dateien.get(Number(datei[1]));
        if (d) d.name = (a.json as { name: string }).name;
        return Promise.resolve(null);
      }
      return Promise.resolve(null);
    },
    hochladen(_arr: number, datei: { filename: string; inhalt: string | Uint8Array }) {
      aufrufe.push(`UPLOAD ${datei.filename}`);
      if (o.hochladenScheitert) return Promise.reject(fehler(502, 'Hochladen scheitert'));
      const text = typeof datei.inhalt === 'string' ? datei.inhalt : '';
      hochgeladen.push(text);
      dateien.set(naechste++, { name: datei.filename, inhalt: text });
      return Promise.resolve();
    },
    dateiText(fileUrl: string) {
      aufrufe.push('TEXT');
      if (o.textScheitert) return Promise.reject(fehler(504, 'Text scheitert'));
      const id = Number(/id=(\d+)/.exec(fileUrl)?.[1]);
      return Promise.resolve(dateien.get(id)?.inhalt ?? '');
    },
  } as unknown as CtNotenSchreiber & CtVerwalter;

  const p = {
    fehler,
    anfrage: vi.fn(),
    lese: vi.fn(() => Promise.resolve({ songNumber: '4328979', title: 'Treu', keys: ['E'] })),
  } as unknown as SongSelectPort;

  /** Nur die Importe zählen – alles, was bei ChurchTools als `…/files/ccli` ankommt. */
  const importe = () => aufrufe.filter((a) => /\/files\/ccli$/.test(a));
  const geloescht = () =>
    aufrufe.filter((a) => a.startsWith('DELETE')).map((a) => a.split('/').pop());
  const namen = () => [...dateien.values()].map((d) => d.name);
  return { s, p, aufrufe, geschrieben, hochgeladen, importe, geloescht, namen, dateien };
}

const IMPORT_PFAD = '/songs/7/arrangements/70/files/ccli';

describe('Tonarten', () => {
  it('nur die Tonarten, die files/ccli annimmt – „B“ ist H, „H“ gibt es nicht', () => {
    expect(CCLI_TONARTEN).toHaveLength(42);
    for (const k of ['A', 'B', 'Bb', 'F#m', 'Abm', 'Em']) expect(istCcliTonart(k)).toBe(true);
    for (const k of ['H', 'Hm', 'Gm7', '', 'e', null, undefined, 5]) {
      expect(istCcliTonart(k)).toBe(false);
    }
  });

  it('die Auswahl hat die Art der Vorgabe (Dur/Moll) und führt die Vorgabe immer mit', () => {
    expect(ccliTonartenAuswahl('E')).toEqual([
      'C',
      'Db',
      'D',
      'Eb',
      'E',
      'F',
      'F#',
      'G',
      'Ab',
      'A',
      'Bb',
      'B',
    ]);
    expect(ccliTonartenAuswahl('Am')).toContain('Am');
    expect(ccliTonartenAuswahl('Am').every((k) => k.endsWith('m'))).toBe(true);
    // Eine ungewöhnliche Vorgabe fehlt nie – sonst ließe sich das Arrangement nicht in seiner Tonart holen.
    expect(ccliTonartenAuswahl('C#')).toContain('C#');
    expect(ccliTonartenAuswahl('Gb')).toContain('Gb');
    expect(ccliTonartenAuswahl(null).includes('G')).toBe(true);
    // Jede angebotene Tonart nimmt files/ccli an.
    for (const v of [null, 'E', 'Am', 'C#', 'Gb', 'Dbm']) {
      expect(ccliTonartenAuswahl(v).every((k) => istCcliTonart(k))).toBe(true);
    }
  });
});

describe('ccliImport – ein 201 ist kein Beleg', () => {
  it('liest nach und liefert die angelegte Datei samt frischer Liste', async () => {
    const c = ct();
    const r = await ccliImport(c.s, 7, 70, { type: 'chordPro', key: 'D' });
    expect(c.geschrieben[0]).toMatchObject({
      pfad: IMPORT_PFAD,
      json: { type: 'chordPro', key: 'D' },
    });
    expect(r.angelegt.map((f) => f.name)).toEqual(['Treu.chordpro']);
    expect(r.dateien).toHaveLength(3);
  });

  it('meldet ChurchTools Erfolg, legt aber nichts an → 502, und es wird nichts angefasst', async () => {
    const c = ct({ importLuegt: true });
    await expect(ccliImport(c.s, 7, 70, { type: 'chordPro', key: 'D' })).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('nicht angelegt'),
    });
    expect(c.aufrufe).toEqual([`POST ${IMPORT_PFAD}`]);
  });

  it('gibt dem Schreiber die Meldungen je Status mit (403, 404, 409, 422, 502)', async () => {
    const c = ct();
    const schreibe = vi.spyOn(c.s, 'schreibe');
    await ccliImport(c.s, 7, 70, { type: 'chordPro', key: 'D' });
    const a = schreibe.mock.calls[0][1];
    expect(Object.keys(a.statusMeldungen ?? {}).sort()).toEqual([
      '403',
      '404',
      '409',
      '422',
      '502',
    ]);
    expect(a.statusMeldungen?.[409]).toMatch(/CCLI.*neu verbinden/);
    expect(a.statusMeldungen?.[422]).toMatch(/keine CCLI-Nummer/);
    expect(a.verweigert).toBe(a.statusMeldungen?.[403]);
  });
});

describe('notenblattAusSongSelect', () => {
  it('Erfolg: das neue Blatt liegt da, X und das alte Original sind weg, die Version bleibt', async () => {
    const c = ct();
    const liste = await notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979);

    // Alt (ID 1) und X (die frisch angelegte, 9000) sind weg; die neue (9001) ist das einzige Original.
    expect(c.geloescht().sort()).toEqual(['1', '9000']);
    expect(c.namen().sort()).toEqual(['Treu — Akustik (App).chordpro', 'Treu.chordpro']);
    expect([...c.dateien.keys()].sort()).toEqual([3, 9001]);
    expect(liste.map((f) => f.fileId).sort()).toEqual([3, 9001]);
    // Reihenfolge: erst holen und das Neue hochladen, DANN löschen.
    const i = (s: string) => c.aufrufe.findIndex((a) => a.startsWith(s));
    expect(i('POST')).toBeLessThan(i('UPLOAD'));
    expect(i('UPLOAD')).toBeLessThan(i('DELETE'));
    // Die Tonart des Arrangements ging an ChurchTools.
    expect(c.geschrieben[0].json).toEqual({ type: 'chordPro', key: 'D' });
  });

  it('entfernt das BOM – sonst bliebe die erste Kopfzeile im Notenblatt stehen', async () => {
    const c = ct();
    await notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979);
    // ChurchTools führt den Titel „Treu“ schon: Die Kopfzeile verlässt das Blatt – das geht nur, wenn sie erkannt wird.
    expect(c.hochgeladen).toHaveLength(1);
    expect(c.hochgeladen[0].charCodeAt(0)).not.toBe(0xfeff);
    expect(c.hochgeladen[0]).not.toContain('{title');
    expect(c.hochgeladen[0]).toContain('{key: D}');
  });

  it('CCLI-Nummer weicht von der am Lied ab → 409, KEIN Abruf', async () => {
    const c = ct();
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 5555555)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('4328979'),
    });
    expect(c.importe()).toEqual([]);
    expect(c.aufrufe).toEqual([]);
  });

  it('keine CCLI-Nummer am Lied → 409, KEIN Abruf', async () => {
    const c = ct({ ccli: null });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 409,
    });
    expect(c.aufrufe).toEqual([]);
  });

  it('die CCLI-Nummer wird als Zahl verglichen – Leerraum und führende Nullen stören nicht', async () => {
    const c = ct({ ccli: ' 04328979 ' });
    await notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979);
    expect(c.importe()).toHaveLength(1);
  });

  it('Tonart des Arrangements unbekannt (z. B. „H“) → 400, KEIN Abruf', async () => {
    const c = ct({ key: 'H' });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('„H“'),
    });
    expect(c.aufrufe).toEqual([]);
  });

  it('ohne Tonart am Arrangement kommt der Vorschlag von CCLI – und wird ebenso geprüft', async () => {
    const c = ct({ key: null });
    await notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979);
    expect(c.geschrieben[0].json).toEqual({ type: 'chordPro', key: 'E' });

    const d = ct({ key: null });
    vi.mocked(d.p.lese).mockResolvedValue({ songNumber: '4328979', title: 'Treu', keys: ['H'] });
    await expect(notenblattAusSongSelect(d.s, d.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 400,
    });
    expect(d.importe()).toEqual([]);

    const e = ct({ key: null });
    vi.mocked(e.p.lese).mockResolvedValue({ songNumber: '4328979', title: 'Treu', keys: [] });
    await expect(notenblattAusSongSelect(e.s, e.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 400,
    });
    expect(e.importe()).toEqual([]);
  });

  it('die Datei fehlt beim Nachlesen → 502; nichts hochgeladen, nichts gelöscht', async () => {
    const c = ct({ importLuegt: true });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
    });
    expect(c.aufrufe).toEqual([`POST ${IMPORT_PFAD}`]);
  });

  it('der Text lässt sich nicht laden → NUR X wird gelöscht, das alte Blatt bleibt', async () => {
    const c = ct({ textScheitert: true });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 504,
      message: 'Text scheitert',
    });
    expect(c.geloescht()).toEqual(['9000']);
    expect(c.namen().sort()).toEqual(['Treu — Akustik (App).chordpro', 'Treu.chordpro']);
    expect(c.hochgeladen).toEqual([]);
  });

  it('der Text ist leer → 502, NUR X wird gelöscht', async () => {
    const c = ct({ text: BOM + '  \n' });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
      message: 'CCLI hat kein Notenblatt geliefert.',
    });
    expect(c.geloescht()).toEqual(['9000']);
  });

  it('das Schreiben des Notenblatts scheitert → NUR X wird gelöscht, das alte Original bleibt', async () => {
    const c = ct({ hochladenScheitert: true });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
      message: 'Hochladen scheitert',
    });
    expect(c.geloescht()).toEqual(['9000']);
    expect(c.namen().sort()).toEqual(['Treu — Akustik (App).chordpro', 'Treu.chordpro']);
  });

  it('scheitert auch das Aufräumen von X, kommt trotzdem der URSPRÜNGLICHE Fehler', async () => {
    const c = ct({ textScheitert: true, loeschenScheitert: true });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 504,
      message: 'Text scheitert',
    });
    expect(c.geloescht()).toEqual(['9000']);
  });

  it('ein Fehler des Imports (z. B. 409 „CCLI neu verbinden“) geht unverändert durch, nichts wird gelöscht', async () => {
    const c = ct({ importMitStatus: 409 });
    await expect(notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979)).rejects.toMatchObject({
      status: 409,
    });
    expect(c.geloescht()).toEqual([]);
  });
});

describe('liedtextNotenblattAusSongSelect (#1262)', () => {
  /** Ohne vorhandenes Original – so ist der Fall „Lied ohne Notenblatt“. */
  const ohneBlatt = { dateien: [['Treu — Akustik (App).chordpro', 3]] as [string, number][] };
  const alleImporte = (c: ReturnType<typeof ct>) =>
    c.geschrieben.filter((g) => /\/files\/ccli$/.test(g.pfad)).map((g) => g.json);

  it('Erfolg: Blatt liegt da, `.txt` und `.sng` sind weg, die Version bleibt – der Auftrag trägt keine Tonart', async () => {
    const c = ct(ohneBlatt);
    const liste = await liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979);

    expect(alleImporte(c)).toEqual([{ type: 'lyrics' }]);
    expect(c.namen().sort()).toEqual(['Treu — Akustik (App).chordpro', 'Treu.chordpro']);
    expect(c.geloescht().sort()).toEqual(['9000', '9001']);
    expect(liste.map((f) => f.name).sort()).toEqual([
      'Treu — Akustik (App).chordpro',
      'Treu.chordpro',
    ]);
    // Reihenfolge: erst das Blatt schreiben, DANN `.txt`/`.sng` löschen.
    const i = (a: string) => c.aufrufe.findIndex((x) => x.startsWith(a));
    expect(i('POST')).toBeLessThan(i('UPLOAD'));
    expect(i('UPLOAD')).toBeLessThan(i('DELETE'));
  });

  it('das Blatt: Abschnitte ohne Akkorde, Tonart des Arrangements, Lizenzhinweis als {footer}', async () => {
    const c = ct(ohneBlatt);
    await liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979);
    expect(c.hochgeladen).toHaveLength(1);
    const blatt = c.hochgeladen[0];
    expect(blatt).toContain('{key: D}');
    expect(blatt).toContain('{comment: Vers 1}\nErste Zeile\nZweite Zeile');
    expect(blatt).toContain('{comment: Chorus 1}\nRefrain Zeile');
    expect(blatt).toContain('{footer: For use solely with the SongSelect Terms of Use.');
    expect(blatt).toContain('{ccli_license: 2395145}');
    // ChurchTools führt Titel und Nummer schon: Die Kopfzeilen verlassen das Blatt wie beim ChordPro-Weg.
    expect(blatt).not.toContain('{title');
    expect(blatt).not.toContain('{ccli:');
    expect(blatt.charCodeAt(0)).not.toBe(0xfeff);
  });

  it('verlangt keine Tonart: auch „H“ oder keine am Arrangement – kein 400, {key} entfällt dann', async () => {
    for (const key of ['H', null]) {
      const c = ct({ ...ohneBlatt, key });
      await liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979);
      expect(alleImporte(c)).toEqual([{ type: 'lyrics' }]);
      expect(c.hochgeladen[0]).toContain(key ? `{key: ${key}}` : '{comment: Vers 1}');
      if (!key) expect(c.hochgeladen[0]).not.toContain('{key');
    }
  });

  it('CCLI-Nummer weicht von der am Lied ab → 409, KEIN Abruf', async () => {
    const c = ct(ohneBlatt);
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 5555555)).rejects.toMatchObject({
      status: 409,
    });
    expect(c.aufrufe).toEqual([]);
  });

  it('ein Fehler des Imports (409 „CCLI neu verbinden“) geht durch, nichts wird gelöscht', async () => {
    const c = ct({ ...ohneBlatt, importMitStatus: 409 });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 409,
    });
    expect(c.geloescht()).toEqual([]);
  });

  it('ChurchTools meldet 201, legt aber nichts an → 502, nichts wird gelöscht oder hochgeladen', async () => {
    const c = ct({ ...ohneBlatt, importLuegt: true });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
    });
    expect(c.aufrufe).toEqual([`POST ${IMPORT_PFAD}`]);
  });

  it('der Text lässt sich nicht laden → NUR `.txt` und `.sng` werden gelöscht, der Fehler bleibt der ursprüngliche', async () => {
    const c = ct({ ...ohneBlatt, textScheitert: true });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 504,
      message: 'Text scheitert',
    });
    expect(c.geloescht().sort()).toEqual(['9000', '9001']);
    expect(c.namen()).toEqual(['Treu — Akustik (App).chordpro']);
    expect(c.hochgeladen).toEqual([]);
  });

  it('das Schreiben des Blatts scheitert → NUR `.txt` und `.sng` werden gelöscht (ein altes Original bleibt)', async () => {
    const c = ct({ hochladenScheitert: true });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
      message: 'Hochladen scheitert',
    });
    expect(c.geloescht().sort()).toEqual(['9000', '9001']);
    expect(c.namen().sort()).toEqual(['Treu — Akustik (App).chordpro', 'Treu.chordpro']);
  });

  it('scheitert auch das Aufräumen, kommt trotzdem der URSPRÜNGLICHE Fehler', async () => {
    const c = ct({ ...ohneBlatt, textScheitert: true, loeschenScheitert: true });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 504,
      message: 'Text scheitert',
    });
  });

  it('Lizenzhinweis fehlt im Export → 502, KEIN Blatt, `.txt`/`.sng` weg', async () => {
    const ohneHinweis = liedtextTxt().replace(/^For use solely.*\n/m, '');
    const c = ct({ ...ohneBlatt, liedtext: ohneHinweis });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('Lizenzhinweis'),
    });
    expect(c.hochgeladen).toEqual([]);
    expect(c.geloescht().sort()).toEqual(['9000', '9001']);
  });

  it('kein erkennbarer Liedtext → 502, KEIN Blatt, `.txt`/`.sng` weg', async () => {
    const c = ct({ ...ohneBlatt, liedtext: '\n  \n' });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
      message: 'CCLI hat keinen Liedtext geliefert.',
    });
    expect(c.hochgeladen).toEqual([]);
    expect(c.geloescht().sort()).toEqual(['9000', '9001']);
  });

  it('keine `.txt` unter den angelegten Dateien → 502, die angelegte `.sng` wird gelöscht', async () => {
    const c = ct({ ...ohneBlatt, ohneTxt: true });
    await expect(liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979)).rejects.toMatchObject({
      status: 502,
    });
    expect(c.geloescht()).toEqual(['9000']);
    expect(c.hochgeladen).toEqual([]);
  });

  it('scheitert nur das Löschen NACH dem Erfolg, bleibt es ein Erfolg – das Blatt liegt da', async () => {
    const c = ct({ ...ohneBlatt, loeschenScheitert: true });
    const liste = await liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979);
    expect(c.hochgeladen).toHaveLength(1);
    expect(liste.some((f) => f.name === 'Treu.chordpro')).toBe(true);
  });

  it('löscht nur, was der Import eben angelegt hat – eine gleichnamige `.txt` vom Vortag bleibt', async () => {
    const c = ct({ dateien: [['Treu.txt', 5]] });
    await liedtextNotenblattAusSongSelect(c.s, 7, 70, 4328979);
    expect(c.geloescht().sort()).toEqual(['9000', '9001']);
    expect(c.dateien.has(5)).toBe(true);
  });
});

describe('notenblattNachArt – die Weiche (#1262)', () => {
  const ohneBlatt = { dateien: [] as [string, number][] };
  const typen = (c: ReturnType<typeof ct>) =>
    c.geschrieben
      .filter((g) => /\/files\/ccli$/.test(g.pfad))
      .map((g) => (g.json as { type: string }).type);

  it('`liedtext` holt den Liedtext, `chordPro` und ohne Angabe die Akkorde', async () => {
    const a = ct(ohneBlatt);
    await notenblattNachArt(a.s, a.p, 7, 70, 4328979, 'liedtext');
    expect(typen(a)).toEqual(['lyrics']);

    const b = ct(ohneBlatt);
    await notenblattNachArt(b.s, b.p, 7, 70, 4328979, 'chordPro');
    expect(typen(b)).toEqual(['chordPro']);

    const c = ct(ohneBlatt);
    await notenblattNachArt(c.s, c.p, 7, 70, 4328979);
    expect(typen(c)).toEqual(['chordPro']);
  });

  it('ein 502 beim ChordPro-Weg macht KEIN Text-Blatt – es bleibt bei einem Abruf und dem Fehler', async () => {
    const c = ct({ ...ohneBlatt, importMitStatus: 502 });
    await expect(notenblattNachArt(c.s, c.p, 7, 70, 4328979, 'chordPro')).rejects.toMatchObject({
      status: 502,
    });
    expect(typen(c)).toEqual(['chordPro']);
    expect(c.hochgeladen).toEqual([]);
  });
});

describe('akkordblattAusSongSelect (#1223)', () => {
  const auftrag = {
    songId: 7,
    arrangementId: 70,
    songNumber: 4328979,
    key: 'E',
    columns: 1 as const,
  };

  it('einspaltig: ein Abruf, kein Umbenennen, nichts gelöscht – das PDF kommt dazu', async () => {
    const c = ct();
    const liste = await akkordblattAusSongSelect(c.s, auftrag);
    expect(c.geschrieben).toHaveLength(1);
    expect(c.geschrieben[0]).toEqual({
      pfad: IMPORT_PFAD,
      json: { type: 'chordSheet', key: 'E', columns: 1 },
    });
    expect(c.aufrufe.filter((a) => a.startsWith('PATCH') || a.startsWith('DELETE'))).toEqual([]);
    expect(liste.map((f) => f.name).sort()).toEqual([
      'Treu - E.pdf',
      'Treu — Akustik (App).chordpro',
      'Treu.chordpro',
    ]);
  });

  it('zweispaltig: Die neue Datei wird in „… (zweispaltig).pdf“ umbenannt, die einspaltige bleibt', async () => {
    const c = ct({ dateien: [['Treu - E.pdf', 2]] });
    const liste = await akkordblattAusSongSelect(c.s, { ...auftrag, columns: 2 });
    expect(c.geschrieben[0].json).toEqual({ type: 'chordSheet', key: 'E', columns: 2 });
    expect(c.aufrufe.filter((a) => a.startsWith('PATCH'))).toEqual(['PATCH /files/9000']);
    expect(c.geschrieben[1].json).toEqual({ name: 'Treu - E (zweispaltig).pdf' });
    expect(liste.map((f) => f.name).sort()).toEqual(['Treu - E (zweispaltig).pdf', 'Treu - E.pdf']);
    expect(c.geloescht()).toEqual([]);
  });

  it('der Name gibt es schon → 409, KEIN Abruf (einspaltig und zweispaltig je mit eigenem Namen)', async () => {
    const c = ct({ dateien: [['Treu - E.pdf', 2]] });
    await expect(akkordblattAusSongSelect(c.s, auftrag)).rejects.toMatchObject({
      status: 409,
      message:
        'Das Akkordblatt in E gibt es hier schon – zum Neuholen erst die vorhandene Datei löschen.',
    });
    expect(c.aufrufe).toEqual([]);

    const d = ct({ dateien: [['Treu - E (zweispaltig).pdf', 2]] });
    await expect(akkordblattAusSongSelect(d.s, { ...auftrag, columns: 2 })).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('(zweispaltig)'),
    });
    expect(d.aufrufe).toEqual([]);
    // Die einspaltige Fassung ist dagegen frei.
    await akkordblattAusSongSelect(d.s, auftrag);
    expect(d.importe()).toHaveLength(1);
  });

  it('Umbenennen scheitert → die Datei bleibt, nichts wird gelöscht, die Meldung nennt beide Namen', async () => {
    const c = ct({ umbenennenScheitert: true });
    await expect(akkordblattAusSongSelect(c.s, { ...auftrag, columns: 2 })).rejects.toMatchObject({
      status: 502,
      message: expect.stringMatching(/Treu - E \(zweispaltig\)\.pdf.*heißt jetzt „Treu - E\.pdf“/),
    });
    expect(c.geloescht()).toEqual([]);
    expect(c.namen()).toContain('Treu - E.pdf');
  });

  it('CCLI-Nummer weicht ab → 409, KEIN Abruf', async () => {
    const c = ct();
    await expect(
      akkordblattAusSongSelect(c.s, { ...auftrag, songNumber: 1 }),
    ).rejects.toMatchObject({ status: 409 });
    expect(c.aufrufe).toEqual([]);
  });

  it('Tonart ungültig → 400, KEIN Abruf', async () => {
    const c = ct();
    await expect(akkordblattAusSongSelect(c.s, { ...auftrag, key: 'H' })).rejects.toMatchObject({
      status: 400,
    });
    expect(c.aufrufe).toEqual([]);
  });

  it('der Name hat dieselbe Gestalt wie bei ChurchTools: <Titel> - <Tonart>.pdf', () => {
    expect(akkordblattName('Treu', 'E', 1)).toBe('Treu - E.pdf');
    expect(akkordblattName('Treu', 'E', 2)).toBe('Treu - E (zweispaltig).pdf');
    // Wie beim Hochladen: Zeichen, die in Dateinamen Ärger machen, fallen weg.
    expect(akkordblattName('Wo/ich: stehe', 'Am', 1)).toBe('Woich stehe - Am.pdf');
  });

  it('die Antwort-Datei fehlt beim Nachlesen → 502', async () => {
    const c = ct({ importLuegt: true });
    await expect(akkordblattAusSongSelect(c.s, auftrag)).rejects.toMatchObject({ status: 502 });
    expect(c.aufrufe).toEqual([`POST ${IMPORT_PFAD}`]);
  });
});

describe('Tonart am Arrangement: `key` vor `keyOfArrangement`', () => {
  it('Akkordblatt-Import und Text-Blatt nehmen `key`', async () => {
    const c = ct({ key: 'D', alias: 'G' });
    await notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979);
    expect(c.geschrieben[0].json).toEqual({ type: 'chordPro', key: 'D' });

    const d = ct({ dateien: [], key: 'D', alias: 'G' });
    await liedtextNotenblattAusSongSelect(d.s, 7, 70, 4328979);
    expect(d.hochgeladen[0]).toContain('{key: D}');
  });

  it('ein leeres `key` fällt auf den Alias', async () => {
    const c = ct({ key: ' ', alias: 'G' });
    await notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979);
    expect(c.geschrieben[0].json).toEqual({ type: 'chordPro', key: 'G' });
  });

  it('beide leer → der Vorschlag von CCLI', async () => {
    const c = ct({ key: '', alias: '' });
    await notenblattAusSongSelect(c.s, c.p, 7, 70, 4328979);
    expect(c.geschrieben[0].json).toEqual({ type: 'chordPro', key: 'E' });
  });
});

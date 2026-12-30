import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { songPageKey } from '@shared/keys/index';
import { _bremseLoesen, _vergissCsrf, KeinSpeicherRecht } from './ctRuntime';
import { _vergissModul } from './ctModulDaten';
import {
  _vergissAblagen,
  anmerkungenVon,
  einstellungenVon,
  TEILEN_KATEGORIE,
  teilende,
  teilenEinrichten,
  teilenSetzen,
  teiltIch,
} from './ctTeilen';
import {
  _zuruecksetzen,
  holeTeilen,
  schreibeAnmerkung,
  schreibeEinstellungen,
  schreibeTeilen,
} from './personenAblage';
import { FakeCt } from './ctFake.testutil';
import { einstellungenSpeichern } from './ctEinstellungen';
import { meineRechte } from './ctLesen';
import { DEFAULT_SITE_CONFIG } from '@shared/types/index';

/**
 * Team-Notizen in der Erweiterung (#335, 3b-4b): das Verzeichnis „Wer teilt" in den Daten der
 * Erweiterung, die Wahrheit in der eigenen Datei der Person. Die Ablagen der anderen entstehen mit den
 * echten Schreibfunktionen (FakeCt als diese Person) – nicht als handgeschriebenes JSON.
 */
vi.mock('./modus', async (original) => ({
  ...(await original<typeof import('./modus')>()),
  erweiterungsKuerzel: () => 'musik-app',
}));

const ICH = 19;
const ANNA = 20;
const LIED = 7;
const SEITE = songPageKey(LIED, 'original', false, 0);
const PNG = `data:image/png;base64,${btoa('\x89PNG Annas Striche')}`;

let ct: FakeCt;

/** Ab jetzt ist `id` angemeldet – mit frischem Speicher, wie ein anderes Gerät. */
function alsPerson(id: number, vorname: string): void {
  ct.ich = id;
  ct.liefere('/api/whoami', { data: { id, firstName: vorname, lastName: 'Test' } });
  _zuruecksetzen();
  _vergissAblagen();
}

/** Anna teilt und hat Striche, einen Text und eine Tonart zu Lied 7 – über die echten Wege. */
async function annaTeilt(): Promise<void> {
  alsPerson(ANNA, 'Anna');
  await teilenSetzen(true);
  await schreibeAnmerkung(SEITE, {
    strokes: PNG,
    texts: [{ id: 1, text: 'leise', fx: 0.1, fy: 0.2 }] as never,
    zoom: { scale: 2 } as never,
  });
  await schreibeEinstellungen({ worship_key_7: 'A' });
  alsPerson(ICH, 'Alwin');
}

beforeEach(async () => {
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  ct = new FakeCt();
  ct.installieren();
  alsPerson(ICH, 'Alwin');
  await teilenEinrichten(); // wie der Admin beim Speichern der Gruppen
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Einrichten', () => {
  it('legt das Verzeichnis einmal an – ein zweites Mal ändert nichts', async () => {
    await teilenEinrichten();
    expect(ct.kategorien.filter((k) => k.shorty === TEILEN_KATEGORIE.kuerzel)).toHaveLength(1);
  });
});

describe('Eigenes Teilen', () => {
  it('einschalten: Eintrag im Verzeichnis UND in der eigenen Datei', async () => {
    await teilenSetzen(true);
    expect(ct.werte.map((w) => JSON.parse(w.value) as { personId: number })).toMatchObject([
      { personId: ICH },
    ]);
    expect(await holeTeilen()).toBe(true);
    expect(await teiltIch()).toEqual({ enabled: true });
  });

  it('zweimal einschalten → ein Eintrag', async () => {
    await teilenSetzen(true);
    await teilenSetzen(true);
    expect(ct.werte).toHaveLength(1);
  });

  it('ausschalten: eigene Datei aus, Eintrag weg', async () => {
    await teilenSetzen(true);
    await teilenSetzen(false);
    expect(await teiltIch()).toEqual({ enabled: false });
    expect(ct.werte).toEqual([]);
  });

  it('ausschalten gilt, auch wenn der Eintrag im Verzeichnis stehen bleibt', async () => {
    await teilenSetzen(true);
    ct.datenSchreibenVerboten = true;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(teilenSetzen(false)).resolves.toEqual({ enabled: false });
    expect(await holeTeilen()).toBe(false);
    expect(ct.werte).toHaveLength(1);
  });

  it('einschalten ohne Recht am Verzeichnis: Meldung – und die eigene Datei bleibt unberührt', async () => {
    ct.datenSchreibenVerboten = true;
    await expect(teilenSetzen(true)).rejects.toBeInstanceOf(KeinSpeicherRecht);
    expect(ct.namen()).toEqual([]);
  });

  it('einschalten, wenn es das Verzeichnis nicht gibt (oder man es nicht sehen darf) → klare Meldung', async () => {
    ct.kategorienUnsichtbar = true;
    await expect(teilenSetzen(true)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('nicht zu finden') as unknown,
    });
    expect(ct.namen()).toEqual([]);
  });

  it('ein Erfolg, der keinen Eintrag hinterlässt, wird gemeldet – und nichts eingeschaltet', async () => {
    ct.wertSchreibenVerschwindet = true;
    await expect(teilenSetzen(true)).rejects.toMatchObject({ status: 502 });
    expect(await holeTeilen()).toBe(false);
  });
});

describe('Notizen von …', () => {
  it('listet, wer zu diesen Liedern Anmerkungen teilt – mit dem Namen aus der eigenen Datei', async () => {
    await annaTeilt();
    expect(await teilende([LIED, 8])).toEqual([{ id: ANNA, name: 'Anna Test', songs: [LIED] }]);
    expect(await teilende([8])).toEqual([]);
  });

  it.each([500, 503, 429, 504])(
    'ihre Ablage vorübergehend nicht zu lesen (%i): kein „teilt niemand“, sondern ein Eintrag „unlesbar“',
    async (status) => {
      await annaTeilt();
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      ct.liefere(`/api/files/person/${ANNA}`, {}, status);
      // `songs` leer: Ältere App-Stände zeigen den Eintrag nicht an.
      expect(await teilende([LIED])).toEqual([{ id: ANNA, name: '', songs: [], unlesbar: [LIED] }]);
    },
  );

  it.each([401, 403, 404])(
    'auf Dauer nicht zu lesen (%i): wie bisher – niemand, ohne Hinweis',
    async (status) => {
      await annaTeilt();
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      ct.liefere(`/api/files/person/${ANNA}`, {}, status);
      expect(await teilende([LIED])).toEqual([]);
    },
  );

  it('der Name kommt aus ihrer eigenen Datei – nicht aus dem Verzeichnis, das jeder ändern kann', async () => {
    await annaTeilt();
    const w = ct.werte[0];
    w.value = JSON.stringify({ ...(JSON.parse(w.value) as object), name: 'Jemand anderes' });
    expect(await teilende([LIED])).toMatchObject([{ id: ANNA, name: 'Anna Test' }]);
  });

  it('mich selbst nicht', async () => {
    await teilenSetzen(true);
    await schreibeAnmerkung(SEITE, { strokes: PNG });
    expect(await teilende([LIED])).toEqual([]);
  });

  it('ein Eintrag im Verzeichnis, den die Person nicht selbst bestätigt, bewirkt nichts', async () => {
    await annaTeilt();
    alsPerson(ANNA, 'Anna');
    await schreibeTeilen(false, 'Anna Test'); // Anna schaltet ab – ihr Eintrag bleibt stehen
    alsPerson(ICH, 'Alwin');
    expect(ct.werte).toHaveLength(1);
    expect(await teilende([LIED])).toEqual([]);
    await expect(anmerkungenVon(ANNA, [LIED])).rejects.toMatchObject({ status: 403 });
  });

  it('ihre Anmerkungen ohne Zoom, ihre Einstellungen für ihre Ansicht', async () => {
    await annaTeilt();
    const seiten = await anmerkungenVon(ANNA, [LIED]);
    expect(Object.keys(seiten)).toEqual([SEITE]);
    expect(seiten[SEITE].strokes).toBe(PNG);
    expect(seiten[SEITE].texts).toMatchObject([{ text: 'leise' }]);
    expect(seiten[SEITE]).not.toHaveProperty('zoom');
    expect(await einstellungenVon(ANNA, [LIED])).toEqual({ worship_key_7: 'A' });
  });

  it('die Strich-Lage geht mit (OSN N7d-2) – ohne Lage, und ohne Bild, fehlt das Feld', async () => {
    const LAGE = { lage: 'L1', satz: { stuecke: [] }, abdruck: 'x' } as never;
    alsPerson(ANNA, 'Anna');
    await teilenSetzen(true);
    await schreibeAnmerkung(SEITE, { strokes: PNG, strichLage: LAGE });
    await schreibeAnmerkung(songPageKey(LIED, 'original', false, 1), { strokes: PNG });
    await schreibeAnmerkung(songPageKey(LIED, 'original', false, 2), {
      texts: [{ id: 1, text: 'x', fx: 0, fy: 0 }] as never,
      strichLage: LAGE,
    });
    alsPerson(ICH, 'Alwin');
    const seiten = await anmerkungenVon(ANNA, [LIED]);
    expect(Object.keys(seiten)).toHaveLength(3);
    expect(seiten[SEITE].strichLage).toEqual(LAGE);
    expect(seiten[songPageKey(LIED, 'original', false, 1)]).not.toHaveProperty('strichLage');
    expect(seiten[songPageKey(LIED, 'original', false, 2)]).not.toHaveProperty('strichLage');
  });

  it('nur Texte, keine Striche: zählt auch', async () => {
    alsPerson(ANNA, 'Anna');
    await teilenSetzen(true);
    await schreibeAnmerkung(SEITE, { texts: [{ id: 1, text: 'x', fx: 0, fy: 0 }] as never });
    alsPerson(ICH, 'Alwin');
    expect(await teilende([LIED])).toMatchObject([{ id: ANNA, songs: [LIED] }]);
  });

  it('Verzeichnis nicht zu sehen → niemand, kein Fehler', async () => {
    await annaTeilt();
    ct.kategorienUnsichtbar = true;
    expect(await teilende([LIED])).toEqual([]);
  });

  it('ein vorübergehender Fehler beim Verzeichnis WIRFT – „niemand teilt" wäre eine falsche Aussage', async () => {
    await annaTeilt();
    const kat = ct.kategorien[0].id;
    ct.liefere(`/api/custommodules/10/customdatacategories/${kat}/customdatavalues`, {}, 500);
    await expect(teilende([LIED])).rejects.toMatchObject({ status: 500 });
  });

  it('liest Annas Ablage für Liste, Anmerkungen und Einstellungen nur einmal', async () => {
    await annaTeilt();
    const vorher = ct.zaehle(`GET /api/files/person/${ANNA}`);
    await teilende([LIED]);
    await anmerkungenVon(ANNA, [LIED]);
    await einstellungenVon(ANNA, [LIED]);
    expect(ct.zaehle(`GET /api/files/person/${ANNA}`) - vorher).toBe(1);
  });
});

describe('Inhaltsverzeichnis: Lieder im Eintrag (#554)', () => {
  const WERTE = '/api/custommodules/10/customdatacategories/';
  const eintraege = () =>
    ct.werte.map((w) => JSON.parse(w.value) as { personId: number; lieder?: number[] });

  /** Diese Person teilt und hat einen Text zu `lied` – über die echten Wege. */
  async function teiltMit(id: number, vorname: string, lied: number): Promise<void> {
    alsPerson(id, vorname);
    await teilenSetzen(true);
    await schreibeAnmerkung(songPageKey(lied, 'original', false, 0), {
      texts: [{ id: 1, text: 'x', fx: 0, fy: 0 }] as never,
    });
  }

  it('nach dem Speichern steht das Lied im Eintrag – weiter genau ein Eintrag je Person', async () => {
    await annaTeilt();
    expect(eintraege()).toEqual([expect.objectContaining({ personId: ANNA, lieder: [LIED] })]);
    alsPerson(ANNA, 'Anna');
    await schreibeAnmerkung(songPageKey(8, 'original', false, 0), { strokes: PNG });
    expect(eintraege()).toEqual([expect.objectContaining({ personId: ANNA, lieder: [LIED, 8] })]);
  });

  it('wer schon Anmerkungen hat und das Teilen einschaltet, steht gleich mit seinen Liedern drin', async () => {
    alsPerson(ANNA, 'Anna');
    await schreibeAnmerkung(SEITE, { strokes: PNG }); // teilt noch nicht – nichts im Verzeichnis
    expect(ct.werte).toEqual([]);
    await teilenSetzen(true);
    expect(eintraege()).toEqual([expect.objectContaining({ personId: ANNA, lieder: [LIED] })]);
  });

  it('stand man schon drin, bringt erneutes Einschalten die Lieder auf den Stand (Umzug vom Volume)', async () => {
    await annaTeilt();
    const w = ct.werte[0];
    w.value = JSON.stringify({ ...(JSON.parse(w.value) as object), lieder: [] });
    alsPerson(ANNA, 'Anna');
    await teilenSetzen(true);
    expect(eintraege()).toEqual([expect.objectContaining({ personId: ANNA, lieder: [LIED] })]);
  });

  it('gleiche Lieder: Speichern fasst das Verzeichnis nicht an', async () => {
    await annaTeilt();
    alsPerson(ANNA, 'Anna');
    await schreibeAnmerkung(SEITE, { strokes: PNG }); // einmal nachsehen (frisch angemeldet)
    const vorher = ct.zaehle(`GET ${WERTE}`) + ct.zaehle(`POST ${WERTE}`);
    await schreibeAnmerkung(SEITE, { texts: [{ id: 2, text: 'y', fx: 0, fy: 0 }] as never });
    expect(ct.zaehle(`GET ${WERTE}`) + ct.zaehle(`POST ${WERTE}`) - vorher).toBe(0);
  });

  it('„Wer teilt zu diesen Liedern?" liest nur die Ablagen derer, die zu ihnen etwas haben', async () => {
    await annaTeilt();
    for (let i = 0; i < 5; i++) await teiltMit(30 + i, `Person${i}`, 99); // Notizen nur zu Lied 99
    alsPerson(ICH, 'Alwin');
    const vorher = ct.zaehle('GET /api/files/person/');
    expect(await teilende([LIED])).toMatchObject([{ id: ANNA, songs: [LIED] }]);
    // Nur Annas Liste – nicht die der fünf anderen.
    expect(ct.zaehle('GET /api/files/person/') - vorher).toBe(1);
    expect(ct.zaehle(`GET /api/files/person/${ANNA}`)).toBeGreaterThan(0);
  });

  it('ein Eintrag ohne Lieder (ältere Fassung der App) wird gelesen wie bisher', async () => {
    await annaTeilt();
    const w = ct.werte[0];
    const { lieder: _weg, ...alt } = JSON.parse(w.value) as { lieder?: number[] };
    w.value = JSON.stringify(alt);
    expect(await teilende([LIED])).toMatchObject([{ id: ANNA, songs: [LIED] }]);
  });

  it('übernimmt ChurchTools den neuen Eintrag nicht, bleibt der alte stehen', async () => {
    await annaTeilt();
    alsPerson(ANNA, 'Anna');
    ct.wertSchreibenVerschwindet = true;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await schreibeAnmerkung(songPageKey(8, 'original', false, 0), { strokes: PNG });
    expect(eintraege()).toEqual([expect.objectContaining({ personId: ANNA, lieder: [LIED] })]);
    expect(warn).toHaveBeenCalled();
  });

  it('die letzte Anmerkung zu einem Lied gelöscht: das Lied verschwindet aus dem Eintrag', async () => {
    await annaTeilt();
    alsPerson(ANNA, 'Anna');
    await schreibeAnmerkung(SEITE, { strokes: null, texts: [] });
    expect(eintraege()).toEqual([expect.objectContaining({ personId: ANNA, lieder: [] })]);
    alsPerson(ICH, 'Alwin');
    expect(await teilende([LIED])).toEqual([]);
  });
});

describe('Recht auf Team-Notizen (wie im Server) und Abwesenheiten (alle)', () => {
  const MUSIKTEAM = 9;

  beforeEach(async () => {
    ct.liefere('/api/permissions/global', {
      data: { churchservice: { 'view songcategory': [1], 'view agenda': [1] } },
    });
    // Wie der Admin in der Verwaltung: Musikteam, Rolle 15 darf.
    await einstellungenSpeichern({
      ...DEFAULT_SITE_CONFIG,
      musicianGroupIds: [MUSIKTEAM],
      noteRoles: [{ groupId: MUSIKTEAM, roles: [15] }],
    });
  });

  function mitglied(roleId: number, status = 'active'): void {
    ct.liefere(`/api/persons/${ICH}/groups`, {
      data: [
        {
          group: { domainIdentifier: String(MUSIKTEAM) },
          groupTypeRoleId: roleId,
          groupMemberStatus: status,
        },
      ],
    });
  }

  it('aktives Mitglied mit freigegebener Rolle → darf', async () => {
    mitglied(15);
    expect((await meineRechte()).canUseGlobalNotes).toBe(true);
  });

  it('andere Rolle oder nicht aktiv → darf nicht', async () => {
    mitglied(16);
    expect((await meineRechte()).canUseGlobalNotes).toBe(false);
    mitglied(15, 'requested');
    expect((await meineRechte()).canUseGlobalNotes).toBe(false);
  });

  it('Mitgliedschaften nicht lesbar → vorerst aus, die übrigen Rechte bleiben', async () => {
    ct.liefere(`/api/persons/${ICH}/groups`, {}, 500);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await meineRechte();
    expect(r.canUseGlobalNotes).toBe(false);
    expect(r.canViewSongs).toBe(true);
  });

  it('Abwesenheiten (Rechtekonzept E2, 04.11.2026): alle, die die App öffnen – ohne Musikteam, auch wenn die Gruppen nicht lesbar sind', async () => {
    mitglied(16, 'requested');
    expect((await meineRechte()).canUseAvailability).toBe(true);
    ct.liefere(`/api/persons/${ICH}/groups`, {}, 500);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await meineRechte();
    expect(r.canUseAvailability).toBe(true);
    expect(r.canUseGlobalNotes).toBe(false);
  });
});

describe('meineRechte – sieht man alle Dienstgruppen? (#676, Weg der Erweiterung)', () => {
  beforeEach(() => {
    ct.liefere('/api/permissions/global', {
      data: {
        churchservice: { 'view songcategory': [1], 'view agenda': [1], 'view servicegroup': [3] },
      },
    });
    ct.liefere(`/api/persons/${ICH}/groups`, { data: [] });
  });

  it('sieht Musik nicht → false', async () => {
    ct.liefere('/api/servicegroups', {
      data: [
        { id: 1, name: 'Programm', viewAll: true },
        { id: 3, name: 'Technik', viewAll: false },
        { id: 4, name: 'Musik', viewAll: false },
      ],
    });
    const r = await meineRechte();
    expect(r.siehtAlleDienstgruppen).toBe(false);
    // Infos je Gruppe (E6-4): nur, was man sieht – Programm (für alle) und Technik.
    expect(r.infoGruppen).toEqual([
      { id: 1, name: 'Programm' },
      { id: 3, name: 'Technik' },
    ]);
  });

  it('Dienstgruppen nicht lesbar → unbekannt, die übrigen Rechte bleiben', async () => {
    ct.liefere('/api/servicegroups', {}, 500);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await meineRechte();
    expect(r.siehtAlleDienstgruppen).toBeUndefined();
    expect(r.infoGruppen).toBeUndefined();
    expect(r.canViewSongs).toBe(true);
  });
});

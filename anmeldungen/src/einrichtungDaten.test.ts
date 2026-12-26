// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _vergissModul } from '@ui/ct/modulPort';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import type { Punkt } from '@shared/ct/einrichtung';
import type { Auswahl } from '@shared/anmeldung/einrichtungSoll';
import {
  allePunkte,
  auswahlLesen,
  einrichten,
  formularPunkte,
  ladeLage,
  ladePruefung,
  ladeStand,
  pruefen,
} from './einrichtungDaten';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { ansichtenMerken } from './ansichtenAblage';
import { gemeindeWert } from './gemeinde';
import { alsVorlageSpeichern } from './vorlagenAblage';

/**
 * Gegen das nachgespielte ChurchTools der Demo, mit den echten Wegen. Die Demo hält ihren Datenbereich im Modul – jeder
 * Test lädt sie deshalb frisch.
 */
let schreibend: string[];
const echt = window.fetch;
async function demo(fall: string, stoere?: (pfad: string, methode: string) => Response | null) {
  vi.resetModules();
  const { demoStarten } = await import('./demo');
  demoStarten(fall);
  const innen = window.fetch;
  window.fetch = (ziel, init) => {
    const pfad = new URL(typeof ziel === 'string' ? ziel : (ziel as Request).url, 'https://ct.test')
      .pathname;
    const m = init?.method ?? 'GET';
    if (m !== 'GET' && pfad.startsWith('/api/')) schreibend.push(`${m} ${pfad}`);
    // Die Formular-Seite selbst (fremde Adresse) antwortet.
    if (!pfad.startsWith('/api/')) return Promise.resolve(new Response(''));
    const s = stoere?.(pfad, m);
    return s ? Promise.resolve(s) : innen(ziel, init);
  };
}
beforeEach(() => {
  schreibend = [];
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/anmeldungen/');
  vi.stubGlobal('location', new URL('https://ct.test/ccm/anmeldungen/'));
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  window.fetch = echt;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const VORGABEN = { statusId: 2, campusId: 0, departmentId: 1 };
const WAHL: Partial<Auswahl> = { status: [3], gruppen: [{ id: 7, rollen: [71] }] };

/** Ein Lauf wie im Assistenten: laden, Punkte bilden, prüfen, nur Fehlendes einrichten. */
async function lauf(teil: Partial<Auswahl> = {}, a: { merken?: boolean; ohne?: string[] } = {}) {
  const s = await ladeStand();
  const auswahl = { ...s.auswahl, ...teil };
  const alle = allePunkte(s, auswahl, s.vorgaben);
  const befunde = await pruefen(alle, auswahl.weggelassen);
  const offen = befunde.filter((b) => b.stand.art === 'fehlt').map((b) => b.punkt);
  await einrichten({
    auswahl,
    punkte: offen.filter((p) => !a.ohne?.includes(p.id)),
    abgewaehlt: a.ohne ?? [],
    bekannt: alle.map((p) => p.id),
    merken: a.merken ?? true,
    vollstaendig: true,
    onFertig: () => {},
  });
  return offen;
}
const offeneIds = async () =>
  (await ladePruefung()).befunde.filter((b) => b.stand.art !== 'ok').map((b) => b.punkt.id);

describe('Grundeinrichtung gegen das nachgespielte ChurchTools', () => {
  it('ganz neu: Laden und Prüfen schreiben nichts; danach fehlt nur noch die Adresse', async () => {
    await demo('einrichten');
    expect(await ladeLage(() => Promise.resolve(true))).toEqual({
      einstellungen: false,
      alleAblagen: false,
      darfAnlegen: true,
      verwalten: true,
      angefangen: false,
    });
    const vorher = await ladePruefung();
    expect(vorher).toMatchObject({ ohneAuswahl: true, neu: true });
    expect(schreibend).toEqual([]);

    await lauf(WAHL);
    expect(await offeneIds()).toEqual(['formular:adresse']);
    expect((await gemeindeWert())?.neuePersonen).toEqual(VORGABEN);
    expect((await auswahlLesen()).auswahl).toEqual({ ...WAHL, weggelassen: [], fertig: true });
    expect(await ladeLage(() => Promise.resolve(true))).toMatchObject({
      alleAblagen: true,
      angefangen: false,
    });
  });

  it('zweiter Durchlauf mit derselben Auswahl: kein Schreibaufruf', async () => {
    await demo('einrichten');
    await lauf(WAHL);
    schreibend = [];
    expect(await lauf(WAHL)).toEqual([]);
    expect(schreibend).toEqual([]);
  });

  it('Bestand ohne gespeicherte Auswahl: geprüft werden die heutigen Träger, „Beheben“ merkt sich nichts', async () => {
    await demo('');
    const p = await ladePruefung();
    expect(p).toMatchObject({ ohneAuswahl: true, neu: false });
    const leitung = p.befunde.find((b) => b.punkt.id === 'group_type_role:56')!;
    expect(leitung.punkt.titel).toContain('„Nachweis“');
    expect(leitung.stand.art).toBe('fehlt');
    expect(schreibend).toEqual([]);
    await lauf({}, { merken: false });
    expect(schreibend.length).toBeGreaterThan(0);
    // Nur Rechte – kein Wert in „Einstellungen“ (wer dort nicht schreiben darf, kann trotzdem beheben).
    expect(schreibend.filter((x) => !x.includes('/permissions/'))).toEqual([]);
    expect(await offeneIds()).toEqual([]);
  });

  it('Abbruch: Gespeichertes bleibt, die Auswahl steht auf „angefangen“, der nächste Lauf bringt es zu Ende', async () => {
    await demo('stoerung');
    await expect(lauf(WAHL)).rejects.toThrow();
    expect((await ladeLage(() => Promise.resolve(true))).angefangen).toBe(true);
    expect((await ladePruefung()).neu).toBe(true);
    await lauf();
    expect((await auswahlLesen()).auswahl?.fertig).toBe(true);
    expect(await offeneIds()).toEqual(['formular:adresse']);
  });

  it('Träger nicht lesbar: „nicht prüfbar“, nie „Eingerichtet“ und nie „fehlt“', async () => {
    await demo('unlesbar');
    const p = await ladePruefung();
    expect(p.befunde.find((b) => b.punkt.id === 'traeger')?.stand).toEqual({
      art: 'nichtPruefbar',
    });
    expect(schreibend).toEqual([]);
  });

  it('abgewählt: bleibt gemerkt (auch ein heutiger Träger) und zählt nicht als offen', async () => {
    await demo('einrichten');
    const ohne = ['group_type_role:56', 'gruppenart'];
    await lauf(WAHL, { ohne });
    expect((await auswahlLesen()).auswahl?.weggelassen).toEqual(ohne);
    const arten = (await ladePruefung()).befunde
      .filter((b) => ohne.includes(b.punkt.id))
      .map((b) => b.stand.art);
    expect(arten).toEqual(['weggelassen', 'weggelassen']);
  });

  it('ein Aussetzer bei einem Ziel: nur das ist „nicht prüfbar“, geschrieben wird dort nichts', async () => {
    let weg = false;
    await demo('einrichten', (pfad) =>
      weg && pfad.endsWith('/permissions/status/3') ? new Response('{}', { status: 503 }) : null,
    );
    await lauf(WAHL);
    weg = true;
    schreibend = [];
    const p = await ladePruefung();
    expect(p.befunde.find((b) => b.punkt.id === 'status:3')?.stand.art).toBe('nichtPruefbar');
    expect(schreibend).toEqual([]);
  });
});

describe('Kein stilles Setzen: Speichern schreibt nur den Wert', () => {
  const ansicht = { id: 'a1', name: 'Küche', filter: [] };
  const vorlage = () =>
    alsVorlageSpeichern({
      name: 'Freizeit',
      gruppe: 'Team',
      einstellungen: neueEinstellungen('freizeit'),
      plaetze: { max: 30, warteliste: true },
    });
  it('Vorlage und Ansicht mit Ablage (als Admin): kein Recht, keine Ablage', async () => {
    await demo('admin');
    await vorlage();
    await ansichtenMerken(91, [ansicht]);
    expect(schreibend.length).toBeGreaterThan(1);
    expect(schreibend.filter((x) => !x.includes('/customdatavalues'))).toEqual([]);
  });
  it('ohne Ablage (als Admin mit allen Rechten): Meldung mit dem Weg, nichts geschrieben', async () => {
    await demo('einrichten');
    const weg = {
      status: 403,
      message: expect.stringContaining('„Einrichtung“') as string,
    };
    await expect(vorlage()).rejects.toMatchObject(weg);
    await expect(ansichtenMerken(91, [ansicht])).rejects.toMatchObject(weg);
    expect(schreibend).toEqual([]);
  });
});

describe('Formular: nur prüfen', () => {
  const stand = async (p: Punkt[]) =>
    (await pruefen(p, [])).map((b) => [b.punkt.id, b.stand.art] as const);
  it('Seite antwortet, Herkunft erlaubt', async () => {
    await demo('');
    expect(await stand(formularPunkte('https://anmeldung.beispiel.de/'))).toEqual([
      ['formular:adresse', 'ok'],
      ['formular:seite', 'ok'],
      ['formular:herkunft', 'ok'],
    ]);
  });
  it('Herkunft fehlt = „fehlt“; `/config` nicht lesbar = „nicht prüfbar“', async () => {
    await demo('');
    expect((await stand(formularPunkte('https://andere.de/')))[2][1]).toBe('fehlt');
    await demo('', (pfad) =>
      pfad.endsWith('/config') ? new Response('{}', { status: 403 }) : null,
    );
    expect((await stand(formularPunkte('https://anmeldung.beispiel.de/')))[2][1]).toBe(
      'nichtPruefbar',
    );
  });
});

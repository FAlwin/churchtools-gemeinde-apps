// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { gesamtStand } from '@shared/ct/einrichtung';
import { rechteVerwaltung } from '@shared/musik/einrichtungSoll';
import {
  ABLAGEN_ANLEGEN,
  demoCt,
  EINSTELLUNGEN,
  ICH,
  LEITER,
  LINKS,
  MITGLIED,
  MUSIKER,
  MUSIKTEAM,
  NUMMERN,
  TEILEN,
  type DemoCt,
  type DemoFall,
} from '../dev/demoEinrichtungCt';
import { _vergissModul } from './ctModulDaten';
import {
  einrichten,
  kurzStand,
  ladeAssistent,
  ladePruefung,
  ladeRollen,
  pruefen,
  punkteFuer,
  teamPunkt,
  zugangGeben,
  type TeamWahl,
} from './ctEinrichtung';

vi.mock('./modus', () => ({
  istExtension: true,
  ctBasis: () => 'https://ct.test',
  erweiterungsKuerzel: () => 'musik-app',
}));

const echt = window.fetch;
beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  window.fetch = echt;
});

const TEAM: TeamWahl[] = [{ gruppe: MUSIKTEAM, rollen: [MUSIKER.typRolle] }];

/** Der Weg der Oberfläche: laden, antworten, Vorschau, alles Fehlende einrichten. */
async function durchlauf(team: TeamWahl[] = TEAM, abgewaehlt: string[] = []) {
  const s = await ladeAssistent();
  const rollen = new Map([...s.rollen]);
  for (const t of team) rollen.set(t.gruppe, await ladeRollen(t.gruppe));
  const alle = punkteFuer(s, s.auswahl.status, team, rollen);
  const befunde = await pruefen(alle, s.auswahl.weggelassen);
  const punkte = befunde
    .filter((b) => b.stand.art === 'fehlt' && !abgewaehlt.includes(b.punkt.id))
    .map((b) => b.punkt);
  await einrichten(s.auswahl, alle, punkte, abgewaehlt, () => {});
  return punkte.map((p) => p.id);
}

const config = (ct: DemoCt) =>
  ct.werte
    .get(EINSTELLUNGEN)!
    .map((w) => JSON.parse(w.value) as { art: string; config: Record<string, unknown> })
    .find((w) => w.art === 'musikapp-einstellungen')?.config;

const befunde = async () => {
  const p = await ladePruefung();
  if (p.art !== 'liste') throw new Error(`keine Liste: ${p.art}`);
  return p.befunde;
};

describe('kurzStand – die Zeile in den Einstellungen', () => {
  it.each<[DemoFall, string]>([
    ['neu', 'offen'],
    ['bestand', 'ohneAuswahl'],
    ['fertig', 'fertig'],
    ['luecke', 'fertig'],
    ['zugang', 'offen'],
  ])('%s → %s', async (fall, stand) => {
    const ct = demoCt(fall);
    expect(await kurzStand()).toBe(stand);
    expect(ct.geschrieben).toEqual([]);
  });

  it('Aussetzer: wirft, nie „offen“', async () => {
    const ct = demoCt('fertig');
    ct.stoerung.set('GET /custommodules/', 503);
    await expect(kurzStand()).rejects.toThrow();
  });
});

describe('neu einrichten', () => {
  it('ein ganzer Lauf: Ablagen, Auswahl, Team-Gruppe, Rechte – danach alles in Ordnung', async () => {
    const ct = demoCt('neu');
    expect(await ladePruefung()).toEqual({ art: 'neu', darfAnlegen: true });
    await durchlauf();
    expect(ct.kategorien).toHaveLength(2);
    expect(config(ct)).toMatchObject({
      musicianGroupIds: [MUSIKTEAM],
      noteRoles: [{ groupId: MUSIKTEAM, roles: [MUSIKER.typRolle] }],
    });
    expect(ct.zeilen.get(`group_role:${MUSIKER.rolle}`)).toHaveLength(7);
    // Die Nummer der Musiker-Rolle am Gruppentyp ist in der Gruppe die der Leiter – die bekommen nichts.
    expect(ct.zeilen.get(`group_role:${LEITER.rolle}`)).toBeUndefined();
    expect(gesamtStand(await befunde())).toEqual({ art: 'ok' });
    expect(await kurzStand()).toBe('fertig');
  });

  it('der zweite Durchlauf schreibt nichts und legt nichts doppelt an', async () => {
    const ct = demoCt('neu');
    await durchlauf();
    const bisher = ct.geschrieben.length;
    expect(await durchlauf()).toEqual([]);
    expect(ct.geschrieben).toHaveLength(bisher);
    expect(ct.kategorien).toHaveLength(2);
  });

  it('Abbruch bei den Rechten: Antworten samt Team-Gruppe sind gemerkt, „Weiter“ bringt es zu Ende', async () => {
    const ct = demoCt('neu');
    ct.stoerung.set('PUT /permissions/group_role', 502);
    await expect(durchlauf()).rejects.toThrow();
    expect(await kurzStand()).toBe('angefangen');
    expect(await ladePruefung()).toEqual({ art: 'angefangen' });
    ct.stoerung.clear();
    const s = await ladeAssistent();
    expect(s.team).toEqual(TEAM);
    await durchlauf(s.team);
    expect(gesamtStand(await befunde())).toEqual({ art: 'ok' });
  });

  it('ohne „Kategorien erstellen“ sagt die Prüfung genau das', async () => {
    demoCt('halb');
    expect(await ladePruefung()).toEqual({ art: 'neu', darfAnlegen: false });
  });

  it('ohne Team-Gruppe: keine Rechte an Rollen, Team-Notizen bleiben aus', async () => {
    const ct = demoCt('neu');
    await durchlauf([]);
    expect([...ct.zeilen.keys()].filter((k) => k.startsWith('group_role'))).toEqual([]);
    expect(await kurzStand()).toBe('fertig');
  });

  it('bewusst Abgewähltes bleibt gemerkt und zählt nicht als offen', async () => {
    demoCt('neu');
    const id = `nutzer:status:${MITGLIED}`;
    await durchlauf(TEAM, [id]);
    const b = await befunde();
    expect(b.find((x) => x.punkt.id === id)?.stand.art).toBe('weggelassen');
    expect(gesamtStand(b)).toEqual({ art: 'ok' });
  });
});

describe('läuft schon', () => {
  it('von Hand eingerichtet: die Auswahl speichern genügt, sonst ändert sich nichts', async () => {
    const ct = demoCt('bestand');
    expect(await ladePruefung()).toEqual({ art: 'ohneAuswahl' });
    const vorher = config(ct);
    expect(await durchlauf()).toEqual([]);
    expect(config(ct)).toEqual(vorher);
    expect(ct.geschrieben.filter((x) => x.includes('/permissions/'))).toEqual([]);
    expect(await kurzStand()).toBe('fertig');
  });

  it('andere Team-Rollen: nur Gruppen und Rollen ändern sich, Links und Standard-Ansicht bleiben', async () => {
    const ct = demoCt('fertig');
    await durchlauf([{ gruppe: MUSIKTEAM, rollen: [MUSIKER.typRolle, LEITER.typRolle] }]);
    expect(config(ct)).toMatchObject({
      links: LINKS,
      standardAnsicht: 'dokument',
      noteRoles: [{ groupId: MUSIKTEAM, roles: [MUSIKER.typRolle, LEITER.typRolle] }],
    });
  });

  it('eine Lücke wird genau benannt; „Beheben“ schreibt genau dieses eine Recht', async () => {
    const ct = demoCt('luecke');
    const offen = (await befunde()).filter((b) => b.stand.art !== 'ok');
    expect(offen.map((b) => [b.punkt.id, b.stand])).toEqual([
      [
        `nutzer:status:${MITGLIED}`,
        { art: 'fehlt', rechte: [{ recht: 'datenSehen', kategorie: 'musikapp-einstellungen' }] },
      ],
    ]);
    expect(await durchlauf()).toEqual([`nutzer:status:${MITGLIED}`]);
    expect(ct.geschrieben).toEqual([`PUT /permissions/status/${MITGLIED}`]);
  });

  it('Rollen der Team-Gruppe nicht sichtbar (403): „nicht prüfbar“, nie „Rolle fehlt“; gelöscht (404): offen', async () => {
    const ct = demoCt('fertig');
    ct.stoerung.set(`GET /groups/${MUSIKTEAM}/roles`, 403);
    expect(gesamtStand(await befunde())).toEqual({ art: 'nichtPruefbar' });
    ct.stoerung.set(`GET /groups/${MUSIKTEAM}/roles`, 404);
    expect(gesamtStand(await befunde())).toEqual({ art: 'offen', zahl: 1 });
    expect(ct.geschrieben).toEqual([]);
  });

  it('ein Ziel lässt sich nicht lesen: „nicht prüfbar“, nie „fehlt“', async () => {
    const ct = demoCt('luecke');
    ct.stoerung.set(`GET /permissions/status/${MITGLIED}`, 503);
    expect(gesamtStand(await befunde())).toEqual({ art: 'nichtPruefbar' });
    expect(ct.geschrieben).toEqual([]);
  });

  it('die Rechte-Definitionen lassen sich nicht lesen: nichts ist prüfbar, der Assistent geht nicht auf', async () => {
    const ct = demoCt('bestand');
    ct.stoerung.set('GET /permissions/definitions', 503);
    await expect(ladePruefung()).rejects.toThrow();
    await expect(ladeAssistent()).rejects.toThrow();
    expect(ct.geschrieben).toEqual([]);
  });
});

describe('weitere Admins', () => {
  it.each<DemoFall>(['neu', 'fertig', 'zugang'])(
    'ohne „Berechtigungen verwalten“ (%s): nicht prüfbar mit Grund, nie „fehlt“, nichts geschrieben',
    async (fall) => {
      const ct = demoCt(fall);
      ct.verwalten = false;
      await expect(ladePruefung()).rejects.toThrow(/Berechtigungen verwalten/);
      await expect(ladeAssistent()).rejects.toThrow(/Berechtigungen verwalten/);
      expect(ct.geschrieben).toEqual([]);
    },
  );

  it('sieht die Ablagen nicht: „Rechte geben“ schreibt nur an der eigenen Person, danach steht die Liste da', async () => {
    const ct = demoCt('zugang');
    const p = await ladePruefung();
    if (p.art !== 'zugang') throw new Error(p.art);
    expect(ct.geschrieben).toEqual([]);
    await zugangGeben([p.punkt], () => {});
    expect(new Set(ct.geschrieben)).toEqual(new Set([`PUT /permissions/person/${ICH}`]));
    // Genau das Soll der Verwaltung, nie „-- Alle --“, nie Kategorien bearbeiten oder löschen.
    const text = (z: { authId: number; dataId: number | null }) => `${z.authId}:${z.dataId}`;
    const idVon = (k: string | null) =>
      k === null ? null : k === 'musikapp-einstellungen' ? EINSTELLUNGEN : TEILEN;
    const soll = rechteVerwaltung('musik-app').map((r) =>
      'modul' in r
        ? text({ authId: ABLAGEN_ANLEGEN, dataId: null })
        : text({ authId: NUMMERN[r.recht], dataId: idVon(r.kategorie) }),
    );
    expect(ct.zeilen.get(`person:${ICH}`)!.map(text).sort()).toEqual([...soll].sort());
    expect(gesamtStand(await befunde())).toEqual({ art: 'ok' });
  });

  /** Nimmt der angemeldeten Person ein Recht. */
  const ohne = (ct: DemoCt, authId: number) =>
    ct.zeilen.set(
      `person:${ICH}`,
      ct.zeilen.get(`person:${ICH}`)!.filter((z) => z.authId !== authId),
    );

  it('sieht die Ablage, aber nicht ihre Daten: „offen“ und „Rechte geben“, kein stiller Rückfall', async () => {
    const ct = demoCt('fertig');
    ohne(ct, NUMMERN.datenSehen);
    expect(await kurzStand()).toBe('offen');
    expect((await ladePruefung()).art).toBe('zugang');
  });

  it('nur „Kategorien erstellen“ fehlt: ein offener Punkt in der Liste, „Beheben“ gibt genau das', async () => {
    const ct = demoCt('fertig');
    ohne(ct, ABLAGEN_ANLEGEN);
    const offen = (await befunde()).filter((b) => b.stand.art !== 'ok');
    expect(offen.map((b) => b.punkt.id)).toEqual([`verwaltung:person:${ICH}`]);
    await durchlauf();
    expect(ct.geschrieben).toEqual([`PUT /permissions/person/${ICH}`]);
    expect(gesamtStand(await befunde())).toEqual({ art: 'ok' });
  });

  it('solange die Ablage verborgen ist, schreibt der Team-Punkt nichts und legt keine zweite an', async () => {
    const ct = demoCt('zugang');
    const punkt = teamPunkt(TEAM, ['Musikteam']);
    await expect(punkt.stimmt()).rejects.toThrow();
    await expect(punkt.tun()).rejects.toThrow(/nicht zu finden/);
    expect(ct.geschrieben).toEqual([]);
  });
});

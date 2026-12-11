import { beforeEach, describe, expect, it } from 'vitest';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import { einstellungenLeserechtSichern } from './einstellungenLeserecht';

/**
 * Leserecht auf die Einstellungen der Gemeinde gegen ein nachgestelltes ChurchTools (`FalschesCt`). Die Nummern der Rechte
 * kommen aus den Definitionen der Attrappe, nicht abgeschrieben; Kürzel und Kategorie legt der Test selbst fest.
 */
const recht = (key: string) => ANMELDUNGEN_RECHTE.find((r) => r.key === key)!.authId;
const SEHEN = recht('view');
const NUR_LESEN = [recht('view custom category'), recht('view custom data')].sort();
const KUERZEL = 'anmeldungen-einstellungen';

let ct: FalschesCt;
beforeEach(() => {
  ct = new FalschesCt();
});

const an = (z: string) => ct.rechteAn.get(z) ?? [];
const nur = (l: { authId: number; dataId: number | null }[], k: number) =>
  l
    .filter((r) => r.dataId === k)
    .map((r) => r.authId)
    .sort();
const sichern = () => einstellungenLeserechtSichern(ct.port, ct.modulPort, KUERZEL);
/** Die Kategorie gibt es (ein Admin hat gespeichert). */
const einstellungenDa = (id = 36) =>
  ct.kategorien.push({ id, shorty: KUERZEL, name: 'Einstellungen' });

describe('einstellungenLeserechtSichern', () => {
  it('jeder Träger von „Anmeldungen sehen“ bekommt genau „Kategorie sehen“ + „Daten sehen“ an dieser Kategorie', async () => {
    einstellungenDa(36);
    for (const z of ['status:2', 'group_role:91', 'person:1'])
      ct.rechteAn.set(z, [{ authId: SEHEN, dataId: null }]);
    ct.rollen = [{ id: 70, groupTypeId: 11, isLeader: true }];
    ct.rechte.set(70, [{ authId: SEHEN, dataId: null }]);
    expect(await sichern()).toBe(36);
    for (const z of ['status:2', 'group_role:91', 'person:1'])
      expect(nur(an(z), 36), z).toEqual(NUR_LESEN);
    expect(nur(ct.rechte.get(70) ?? [], 36)).toEqual(NUR_LESEN);
    // Weder Anlegen noch Ändern noch Löschen.
    for (const k of ['create custom data', 'edit custom data', 'delete custom data'])
      expect(NUR_LESEN).not.toContain(recht(k));
  });

  it('nur ergänzen: Vorhandenes bleibt, zweiter Lauf schreibt nichts, neuer Träger wird nachgezogen', async () => {
    einstellungenDa(36);
    ct.rechteAn.set('person:1', [
      { authId: SEHEN, dataId: null },
      { authId: 99, dataId: 5 },
      { authId: recht('edit custom data'), dataId: 36 },
    ]);
    await sichern();
    expect(an('person:1')).toContainEqual({ authId: 99, dataId: 5 });
    // Das schon vorhandene „ändern“ wird nicht entzogen.
    expect(an('person:1')).toContainEqual({ authId: recht('edit custom data'), dataId: 36 });
    ct.aufrufe = [];
    await sichern();
    expect(ct.aufrufe).toEqual([]);
    ct.rechteAn.set('person:2', [{ authId: SEHEN, dataId: null }]);
    await sichern();
    expect(nur(an('person:2'), 36)).toEqual(NUR_LESEN);
  });

  it('Kategorie fehlt: nichts anlegen, nichts schreiben', async () => {
    ct.rechteAn.set('person:1', [{ authId: SEHEN, dataId: null }]);
    expect(await sichern()).toBeNull();
    expect(ct.schreibende('POST')).toEqual([]);
    expect(ct.schreibende('PUT')).toEqual([]);
    expect(ct.kategorien.filter((k) => k.shorty === KUERZEL)).toHaveLength(0);
  });

  it('ein Recht wird geschluckt: nichtUebernommen (nachgelesen)', async () => {
    einstellungenDa();
    ct.rechteAn.set('person:1', [{ authId: SEHEN, dataId: null }]);
    ct.ignoriere = ['PUT /permissions/person/1'];
    await expect(sichern()).rejects.toMatchObject({ art: 'nichtUebernommen' });
  });

  it('Träger nicht lesbar: „unlesbar“, kein Recht geschrieben', async () => {
    einstellungenDa();
    ct.summaryKaputt = true;
    await expect(sichern()).rejects.toMatchObject({ art: 'unlesbar' });
    expect(ct.schreibende('PUT').filter((a) => a.pfad.startsWith('/permissions'))).toEqual([]);
  });
});

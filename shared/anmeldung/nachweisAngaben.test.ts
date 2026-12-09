import { beforeEach, describe, expect, it } from 'vitest';
import { GruppenartFehler, type CtPort } from '../ct/gruppenart';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import {
  angabenAusWert,
  angabenJePerson,
  angabenWert,
  leiterGruppenRolle,
  nachweisAngabenKategorie,
  nachweisAngabenAendern,
  nachweisAngabenKuerzel,
  nachweisAngabenLesen,
  nachweisAngabenLoeschen,
  nachweisAngabenRechte,
  nachweisAngabenSchreiben,
  type NachweisAngaben,
} from './nachweisAngaben';

/**
 * Die Angaben je Person im Datenspeicher (N5a) gegen das nachgestellte ChurchTools (`FalschesCt`). Soll-Werte kommen aus den
 * Erzeugern (`angabenWert`, `nachweisAngabenKuerzel`, `ANMELDUNGEN_RECHTE`), nicht aus abgeschriebenen Texten.
 */
const MODUL = 13;
const GRUPPE = 341;
const V = 'kein Recht';
const recht = (key: string) => ANMELDUNGEN_RECHTE.find((r) => r.key === key)!.authId;

const A: NachweisAngaben = {
  person: 10,
  eingesehen: '2026-11-03',
  ausgestellt: '2026-10-20',
  ergebnis: 'ohne',
  zuletzt: null,
  behalten: null,
};

let ct: FalschesCt;
let kat: number;
beforeEach(() => {
  ct = new FalschesCt();
  kat = 100;
  ct.kategorien = [{ id: kat, shorty: nachweisAngabenKuerzel(GRUPPE), name: 'x' }];
});
const wert = (id: number, a: NachweisAngaben) => ({
  id,
  dataCategoryId: kat,
  value: angabenWert(a),
});
const schreiben = (a: NachweisAngaben) =>
  nachweisAngabenSchreiben(ct.modulPort, MODUL, GRUPPE, a.person, () => a, V);

describe('Kategorie und Wert', () => {
  it('Kürzel je Art, Name mit der Art, Beschreibung bittet, nicht zu löschen', () => {
    const k = nachweisAngabenKategorie(GRUPPE, ' Führungszeugnis ');
    expect(k.kuerzel).toBe(`nachweis-angaben-${GRUPPE}`);
    expect(k.name).toBe('Nachweis-Angaben: Führungszeugnis');
    expect(k.beschreibung).toContain('bitte nicht löschen');
    expect(k.kuerzel.length).toBeLessThanOrEqual(50);
  });

  it('der Wert hat genau die vereinbarte Form (seit N5b mit „zuletzt“ und „behalten“, Fassung bleibt 1)', () => {
    expect(JSON.parse(angabenWert(A))).toEqual({
      v: 1,
      person: 10,
      eingesehen: '2026-11-03',
      ausgestellt: '2026-10-20',
      ergebnis: 'ohne',
      zuletzt: null,
      behalten: null,
    });
    expect(Object.keys(JSON.parse(angabenWert(A)) as object)).toEqual([
      'v',
      'person',
      'eingesehen',
      'ausgestellt',
      'ergebnis',
      'zuletzt',
      'behalten',
    ]);
  });

  it('hin und zurück, auch mit leeren Angaben', () => {
    const leer: NachweisAngaben = {
      person: 4,
      eingesehen: null,
      ausgestellt: null,
      ergebnis: null,
      zuletzt: null,
      behalten: null,
    };
    for (const a of [A, leer, { ...A, ergebnis: 'eintrag' as const }])
      expect(angabenAusWert(wert(1, a))).toEqual(a);
  });

  it('nachsichtig: fremder oder kaputter Wert zählt nicht, einzelne schlechte Angaben werden leer – nie eine Ausnahme', () => {
    const w = (value: string) => ({ id: 1, dataCategoryId: kat, value });
    expect(angabenAusWert(w('kein json'))).toBeNull();
    expect(angabenAusWert(w('null'))).toBeNull();
    expect(angabenAusWert(w('7'))).toBeNull();
    expect(angabenAusWert(w(JSON.stringify({ v: 2, person: 1 })))).toBeNull();
    expect(angabenAusWert(w(JSON.stringify({ v: 1, person: 'x' })))).toBeNull();
    expect(angabenAusWert(w(JSON.stringify({ v: 1 })))).toBeNull();
    expect(
      angabenAusWert(
        w(
          JSON.stringify({ v: 1, person: 5, eingesehen: 'gestern', ausgestellt: 7, ergebnis: 'x' }),
        ),
      ),
    ).toEqual({
      person: 5,
      eingesehen: null,
      ausgestellt: null,
      ergebnis: null,
      zuletzt: null,
      behalten: null,
    });
  });
});

describe('doppelte Werte derselben Person', () => {
  it('es gilt die höchste Nummer, die übrigen sind überzählig – andere Personen unberührt', () => {
    const r = angabenJePerson([
      wert(5, { ...A, eingesehen: '2020-01-01' }),
      wert(9, { ...A, eingesehen: '2026-05-05' }),
      wert(7, { ...A, person: 11 }),
      { id: 8, dataCategoryId: kat, value: 'fremd' },
    ]);
    expect(r.angaben.get(10)?.angaben.eingesehen).toBe('2026-05-05');
    expect(r.angaben.get(10)?.wert.id).toBe(9);
    expect(r.angaben.get(11)?.wert.id).toBe(7);
    expect(r.ueberzaehlig.map((x) => [x.person, x.wert.id])).toEqual([[10, 5]]);
  });
});

describe('nachweisAngabenLesen', () => {
  it('gelesen: die Angaben je Person (nur dieser Art)', async () => {
    ct.kategorien.push({ id: 101, shorty: nachweisAngabenKuerzel(999), name: 'y' });
    ct.werte = [
      wert(1, A),
      { id: 2, dataCategoryId: 101, value: angabenWert({ ...A, person: 99 }) },
    ];
    expect(await nachweisAngabenLesen(ct.modulPort, MODUL, GRUPPE)).toEqual({
      art: 'gelesen',
      angaben: new Map([[10, A]]),
    });
  });

  it('noch nichts festgehalten: gelesen und leer – nicht „nicht lesbar“', async () => {
    expect(await nachweisAngabenLesen(ct.modulPort, MODUL, GRUPPE)).toEqual({
      art: 'gelesen',
      angaben: new Map(),
    });
  });

  it('Kategorie fehlt oder nicht zu sehen: nichtLesbar', async () => {
    ct.kategorien = [];
    expect(await nachweisAngabenLesen(ct.modulPort, MODUL, GRUPPE)).toEqual({ art: 'nichtLesbar' });
  });

  it('403 an den Werten: nichtLesbar; vorübergehend (429, 500, 503) wirft – nie „keine Angaben“', async () => {
    ct.werteLesenScheitert = 403;
    expect(await nachweisAngabenLesen(ct.modulPort, MODUL, GRUPPE)).toEqual({ art: 'nichtLesbar' });
    for (const status of [429, 500, 503]) {
      ct.werteLesenScheitert = status;
      await expect(
        nachweisAngabenLesen(ct.modulPort, MODUL, GRUPPE),
        String(status),
      ).rejects.toMatchObject({ status });
    }
  });
});

describe('nachweisAngabenSchreiben', () => {
  it('neu: ein Wert, nachgelesen', async () => {
    await schreiben(A);
    expect(ct.werte).toHaveLength(1);
    expect(ct.werte[0].value).toBe(angabenWert(A));
    expect(ct.schreibende('POST')).toHaveLength(1);
  });

  it('Berichtigung: derselbe Wert wird geändert (PUT), kein zweiter', async () => {
    await schreiben(A);
    const id = ct.werte[0].id;
    await schreiben({ ...A, ergebnis: 'eintrag' });
    expect(ct.werte).toHaveLength(1);
    expect(ct.schreibende('PUT').map((a) => a.pfad.split('/').pop())).toEqual([String(id)]);
    expect(angabenAusWert(ct.werte[0])?.ergebnis).toBe('eintrag');
  });

  it('unverändert: nichts geschrieben', async () => {
    await schreiben(A);
    ct.aufrufe = [];
    await schreiben(A);
    expect(ct.schreibende('POST')).toEqual([]);
    expect(ct.schreibende('PUT')).toEqual([]);
  });

  it('ein 201, das nichts übernimmt: Fehler 502 (nachgelesen)', async () => {
    ct.ignoriere = ['/customdatavalues'];
    await expect(schreiben(A)).rejects.toMatchObject({ status: 502 });
  });

  it('nachgelesen steht etwas anderes da (zweiter Schreiber, höhere Nummer): Fehler 502', async () => {
    const echt = ct.modulPort;
    ct.ignoriere = ['/customdatavalues'];
    ct.werte = [wert(5, { ...A, ergebnis: 'eintrag' })];
    await expect(
      nachweisAngabenSchreiben(
        echt,
        MODUL,
        GRUPPE,
        A.person,
        () => ({ ...A, ergebnis: 'ohne' }),
        V,
      ),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('doppelte Werte: geschrieben wird in den mit der höchsten Nummer, erst danach fallen die übrigen derselben Person weg', async () => {
    ct.werte = [
      wert(5, { ...A, eingesehen: '2020-01-01' }),
      wert(6, { ...A, eingesehen: '2021-01-01' }),
      wert(7, { ...A, person: 11 }),
    ];
    await schreiben(A);
    expect(ct.schreibende('PUT').map((a) => a.pfad.split('/').pop())).toEqual(['6']);
    expect(ct.schreibende('DELETE').map((a) => a.pfad.split('/').pop())).toEqual(['5']);
    expect(ct.werte.map((w) => w.id)).toEqual([6, 7]);
  });

  it('Werte gerade nicht lesbar (503): wirft, nichts geschrieben, nichts gelöscht', async () => {
    ct.werteLesenScheitert = 503;
    await expect(schreiben(A)).rejects.toMatchObject({ status: 503 });
    expect(ct.schreibende('POST')).toEqual([]);
    expect(ct.schreibende('PUT')).toEqual([]);
    expect(ct.schreibende('DELETE')).toEqual([]);
  });

  it('Kategorie fehlt: Fehler 409, nichts geschrieben', async () => {
    ct.kategorien = [];
    await expect(schreiben(A)).rejects.toMatchObject({ status: 409 });
    expect(ct.schreibende('POST')).toEqual([]);
  });
});

describe('Format alt/neu (N5b) – „zuletzt“ und „behalten“ im selben Wert, Fassung 1', () => {
  const Z = { tag: '2026-08-14', veranstaltung: 'Kinderfreizeit' };

  it('alter Wert ohne die neuen Felder: gelesen, beide null', () => {
    const alt = {
      id: 1,
      dataCategoryId: kat,
      value: JSON.stringify({
        v: 1,
        person: 10,
        eingesehen: '2026-11-03',
        ausgestellt: null,
        ergebnis: 'ohne',
      }),
    };
    expect(angabenAusWert(alt)).toEqual({ ...A, ausgestellt: null });
  });

  it('neuer Wert hin und zurück; kaputtes „zuletzt“ wird null, die übrigen Angaben bleiben', () => {
    const neu = { ...A, zuletzt: Z, behalten: '2026-01-02' };
    expect(angabenAusWert(wert(1, neu))).toEqual(neu);
    const kaputt = (z: unknown) => ({
      id: 1,
      dataCategoryId: kat,
      value: JSON.stringify({ ...JSON.parse(angabenWert(A)), zuletzt: z, behalten: 'gestern' }),
    });
    for (const z of [{ tag: 'x', veranstaltung: 'V' }, { tag: '2026-01-01' }, 'irgendwas', 7])
      expect(angabenAusWert(kaputt(z))).toEqual(A);
  });

  it('ein Schreiber ändert nur sein Feld – Einsicht-Felder überleben „zuletzt“, „zuletzt“ überlebt eine Einsicht', async () => {
    ct.werte = [wert(5, { ...A, behalten: '2026-01-02' })];
    await nachweisAngabenAendern(
      ct.modulPort,
      MODUL,
      GRUPPE,
      new Map([[10, (alt: NachweisAngaben) => ({ ...alt, zuletzt: Z })]]),
      V,
    );
    expect(angabenAusWert(ct.werte[0])).toEqual({ ...A, behalten: '2026-01-02', zuletzt: Z });
    await schreiben({ ...A, ergebnis: 'eintrag' });
    // `schreiben` ersetzt alles – darum schreibt die Einsicht mit `{...alt, …}` (anmeldungen/nachweisEinsicht).
    await nachweisAngabenSchreiben(
      ct.modulPort,
      MODUL,
      GRUPPE,
      10,
      (alt) => ({ ...alt, zuletzt: Z, eingesehen: '2026-12-01' }),
      V,
    );
    expect(angabenAusWert(ct.werte[0])).toMatchObject({
      ergebnis: 'eintrag',
      zuletzt: Z,
      eingesehen: '2026-12-01',
    });
  });

  it('mehrere Personen: nur Geänderte schreiben (mit Pause dazwischen)', async () => {
    ct.werte = [wert(5, { ...A, zuletzt: Z }), wert(6, { ...A, person: 11 })];
    ct.aufrufe = [];
    let pausen = 0;
    const r = await nachweisAngabenAendern(
      ct.modulPort,
      MODUL,
      GRUPPE,
      new Map([
        [10, (alt: NachweisAngaben) => ({ ...alt, zuletzt: Z })], // unverändert
        [11, (alt: NachweisAngaben) => ({ ...alt, zuletzt: Z })],
        [12, (alt: NachweisAngaben) => ({ ...alt, zuletzt: Z })], // neu
      ]),
      V,
      () => {
        pausen++;
        return Promise.resolve();
      },
    );
    expect(r).toEqual([11, 12]);
    expect(ct.schreibende('PUT').map((a) => a.pfad.split('/').pop())).toEqual(['6']);
    expect(ct.schreibende('POST')).toHaveLength(1);
    expect(pausen).toBe(1);
  });
});

describe('nachweisAngabenLoeschen (N5b)', () => {
  it('alle Werte der Person (auch doppelte) – andere Personen bleiben', async () => {
    ct.werte = [wert(5, A), wert(6, A), wert(7, { ...A, person: 11 })];
    expect(await nachweisAngabenLoeschen(ct.modulPort, MODUL, GRUPPE, 10, V)).toBe(2);
    expect(ct.werte.map((w) => w.id)).toEqual([7]);
  });

  it('nichts da: nichts gelöscht, kein Fehler', async () => {
    expect(await nachweisAngabenLoeschen(ct.modulPort, MODUL, GRUPPE, 10, V)).toBe(0);
    expect(ct.schreibende('DELETE')).toEqual([]);
  });

  it('DELETE meldet Erfolg, der Wert steht noch: Fehler 502 (nachgelesen)', async () => {
    ct.werte = [wert(5, A)];
    ct.ignoriere = ['DELETE'];
    await expect(nachweisAngabenLoeschen(ct.modulPort, MODUL, GRUPPE, 10, V)).rejects.toMatchObject(
      {
        status: 502,
      },
    );
  });

  it('Kategorie fehlt: 409; Werte nicht lesbar (503): wirft, nichts gelöscht', async () => {
    ct.werte = [wert(5, A)];
    ct.werteLesenScheitert = 503;
    await expect(nachweisAngabenLoeschen(ct.modulPort, MODUL, GRUPPE, 10, V)).rejects.toMatchObject(
      {
        status: 503,
      },
    );
    expect(ct.schreibende('DELETE')).toEqual([]);
    ct.kategorien = [];
    await expect(nachweisAngabenLoeschen(ct.modulPort, MODUL, GRUPPE, 10, V)).rejects.toMatchObject(
      {
        status: 409,
      },
    );
  });
});

describe('Rechte', () => {
  it('fünf Rechte, alle nur an dieser Kategorie', () => {
    const n = {
      modulSehen: recht('view'),
      kategorieSehen: recht('view custom category'),
      datenSehen: recht('view custom data'),
      datenAnlegen: recht('create custom data'),
      datenAendern: recht('edit custom data'),
      datenLoeschen: recht('delete custom data'),
    };
    const r = nachweisAngabenRechte(n, kat, 'Führungszeugnis');
    // Das Modulrecht gehört nicht dazu: Es hängt an keiner Kategorie (Vertrauenspersonen haben es über ihre Rolle).
    const { modulSehen: _m, ...kategorieRechte } = n;
    expect(r.map((x) => x.authId).sort()).toEqual(Object.values(kategorieRechte).sort());
    expect(r.every((x) => x.dataId === kat)).toBe(true);
  });
});

describe('leiterGruppenRolle', () => {
  const LEITER_ART = 56;
  const mit = (rollen: unknown): CtPort => ({
    holen: <T>() => Promise.resolve(rollen as T),
    schicken: () => Promise.reject(new Error('schreibt nie')),
  });

  it('die Gruppenrolle, deren Gruppenart-Rolle die Leiter-Rolle ist – nicht die der Gruppenart', async () => {
    const ct2 = mit([
      { id: 3341, groupTypeRoleId: 53 },
      { id: 4341, groupTypeRoleId: LEITER_ART },
    ]);
    expect(await leiterGruppenRolle(ct2, GRUPPE, LEITER_ART)).toBe(4341);
  });

  it('keine oder mehrere Treffer: Fehler, nie geraten', async () => {
    for (const rollen of [
      [{ id: 1, groupTypeRoleId: 53 }],
      [
        { id: 1, groupTypeRoleId: LEITER_ART },
        { id: 2, groupTypeRoleId: LEITER_ART },
      ],
    ])
      await expect(leiterGruppenRolle(mit(rollen), GRUPPE, LEITER_ART)).rejects.toBeInstanceOf(
        GruppenartFehler,
      );
  });

  it('keine Liste: Fehler', async () => {
    await expect(leiterGruppenRolle(mit({}), GRUPPE, LEITER_ART)).rejects.toBeInstanceOf(
      GruppenartFehler,
    );
  });
});

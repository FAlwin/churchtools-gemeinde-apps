import { beforeEach, describe, expect, it } from 'vitest';
import { FalschesCt } from '../ct/gruppenart.testutil';
import { neueEinstellungen } from './vorlagen';
import {
  FARBEN_VOLL,
  MAX_FAVORITEN,
  farbeSauber,
  farbeUmschalten,
  farbenAusWert,
  farbenLesen,
  farbenWert,
} from './farbFavoriten';
import {
  VORLAGEN_KATEGORIE,
  VORLAGEN_NICHT_EINGERICHTET,
  vorlageWert,
  vorlagenAus,
  vorlagenLesen,
} from './vorlagenAblage';

/**
 * Die Lieblingsfarben des Teams (B3) gegen ein nachgestelltes ChurchTools (`FalschesCt`, wie die Ablage der Vorlagen).
 * Die Werte entstehen mit den Erzeugern (`farbenWert`, `vorlageWert`), nicht aus abgeschriebenen Texten.
 */
const MODUL = 13;
const KAT = 100;
const V = VORLAGEN_NICHT_EINGERICHTET;
const ROT = '#e4003a';
const BLAU = '#1d3557';
const ORANGE = '#f4a261';

let ct: FalschesCt;
beforeEach(() => {
  ct = new FalschesCt();
});
const einrichten = () => {
  ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
};
const wert = (id: number, farben: string[]) => ({
  id,
  dataCategoryId: KAT,
  value: farbenWert(farben),
});
const umschalten = (hex: string, merken: boolean) =>
  farbeUmschalten(ct.modulPort, MODUL, hex, merken, V);

describe('farbenLesen', () => {
  it('gelesen: die Farben aus dem Wert', async () => {
    einrichten();
    ct.werte = [wert(1, [ROT, BLAU])];
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', farben: [ROT, BLAU] });
  });

  it('gelesen und leer: Kategorie da, noch nichts gemerkt', async () => {
    einrichten();
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', farben: [] });
  });

  it('nichtLesbar: Kategorie fehlt (oder ist nicht zu sehen)', async () => {
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'nichtLesbar' });
  });

  it('nichtLesbar: kein Recht an den Werten (403)', async () => {
    einrichten();
    ct.werteLesenScheitert = 403;
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'nichtLesbar' });
  });

  it('Modul nicht gefunden (404) ist kein „nicht lesbar“ – das entscheidet der Aufrufer', async () => {
    einrichten();
    ct.werteLesenScheitert = 404;
    await expect(farbenLesen(ct.modulPort, MODUL)).rejects.toMatchObject({ status: 404 });
  });

  it.each([500, 503, 429])(
    'vorübergehend (%i): wirft – ist nicht „keine Favoriten“',
    async (status) => {
      einrichten();
      ct.werte = [wert(1, [ROT])];
      ct.werteLesenScheitert = status;
      await expect(farbenLesen(ct.modulPort, MODUL)).rejects.toMatchObject({ status });
    },
  );

  it('Netzfehler (ohne Status): wirft', async () => {
    einrichten();
    const port = { ...ct.modulPort, daten: () => Promise.reject(new TypeError('Failed to fetch')) };
    await expect(farbenLesen(port as typeof ct.modulPort, MODUL)).rejects.toBeInstanceOf(TypeError);
  });

  it('Kaputtes und Fremdes wird übersprungen, der nächste gültige Wert zählt', async () => {
    einrichten();
    ct.werte = [
      { id: 1, dataCategoryId: KAT, value: 'kaputt' },
      { id: 2, dataCategoryId: KAT, value: JSON.stringify({ art: 'fremd', fassung: 1 }) },
      {
        id: 3,
        dataCategoryId: KAT,
        value: JSON.stringify({ art: 'anmeldungen-farben', fassung: 1, farben: 'rot' }),
      },
      {
        id: 4,
        dataCategoryId: KAT,
        value: JSON.stringify({ art: 'anmeldungen-farben', fassung: 1, farben: ['rot'] }),
      },
      {
        id: 5,
        dataCategoryId: KAT,
        value: JSON.stringify({ art: 'anmeldungen-farben', fassung: 2, farben: [ROT] }),
      },
      wert(6, [BLAU]),
    ];
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', farben: [BLAU] });
  });

  it('bei zwei gültigen Werten (gleichzeitig angelegt) gilt der älteste', async () => {
    einrichten();
    ct.werte = [wert(900, [ROT]), wert(800, [BLAU])];
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', farben: [BLAU] });
  });
});

describe('Werte und Farben', () => {
  it('farbeSauber: #rrggbb klein; Großes wird klein, Unsinn ist keine Farbe', () => {
    expect(farbeSauber('#E4003A')).toBe(ROT);
    expect(farbeSauber('red')).toBeNull();
    expect(farbeSauber('#fff')).toBeNull();
    expect(farbeSauber('')).toBeNull();
  });

  it('farbenAusWert: mehr als 16, Großschreibung oder Nicht-Farben machen den Wert ungültig', () => {
    const roh = (farben: unknown) => ({
      id: 1,
      dataCategoryId: KAT,
      value: JSON.stringify({ art: 'anmeldungen-farben', fassung: 1, farben }),
    });
    const viele = Array.from(
      { length: MAX_FAVORITEN + 1 },
      (_, i) => `#0000${(i + 16).toString(16)}`,
    );
    expect(farbenAusWert(roh(viele))).toBeNull();
    expect(farbenAusWert(roh(viele.slice(0, MAX_FAVORITEN)))).toHaveLength(MAX_FAVORITEN);
    expect(farbenAusWert(roh([ROT.toUpperCase()]))).toBeNull();
    expect(farbenAusWert(roh([ROT, 5]))).toBeNull();
    expect(farbenAusWert(roh([ROT, ROT]))).toEqual([ROT]);
  });
});

describe('farbeUmschalten', () => {
  beforeEach(einrichten);

  it('merken, noch nichts da: ein Wert wird angelegt (POST), nachgelesen', async () => {
    expect(await umschalten(ROT, true)).toEqual([ROT]);
    expect(ct.werte).toHaveLength(1);
    expect(ct.schreibende('POST')).toHaveLength(1);
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', farben: [ROT] });
  });

  it('merken: neu gemerkte Farbe steht vorn; derselbe Wert wird geändert (PUT), kein zweiter', async () => {
    ct.werte = [wert(7, [BLAU])];
    expect(await umschalten(ROT, true)).toEqual([ROT, BLAU]);
    expect(ct.werte).toHaveLength(1);
    expect(ct.schreibende('PUT').map((a) => a.pfad.split('/').pop())).toEqual(['7']);
  });

  it('Großgeschriebene Farbe wird klein gespeichert', async () => {
    expect(await umschalten('#E4003A', true)).toEqual([ROT]);
  });

  it('entmerken: die Farbe fällt weg, die anderen bleiben', async () => {
    ct.werte = [wert(7, [ROT, BLAU, ORANGE])];
    expect(await umschalten(BLAU, false)).toEqual([ROT, ORANGE]);
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({
      art: 'gelesen',
      farben: [ROT, ORANGE],
    });
  });

  it('schon so, wie gewollt: nichts wird geschrieben (merken einer gemerkten, entmerken einer ungemerkten)', async () => {
    ct.werte = [wert(7, [ROT])];
    expect(await umschalten(ROT, true)).toEqual([ROT]);
    expect(await umschalten(BLAU, false)).toEqual([ROT]);
    expect(ct.schreibende('PUT')).toEqual([]);
    expect(ct.schreibende('POST')).toEqual([]);
  });

  it('FRISCH gelesen: hat eine zweite Person inzwischen etwas gemerkt, bleibt es erhalten', async () => {
    ct.werte = [wert(7, [BLAU])];
    // Die Tafel hat „[BLAU]“ gelesen; danach merkt jemand anderes ORANGE.
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', farben: [BLAU] });
    ct.werte = [wert(7, [ORANGE, BLAU])];
    expect(await umschalten(ROT, true)).toEqual([ROT, ORANGE, BLAU]);
    // … und beim Entmerken genauso: die fremde Farbe wird nicht mit zurückgeschrieben.
    ct.werte = [wert(7, [ROT, ORANGE, BLAU])];
    expect(await umschalten(ROT, false)).toEqual([ORANGE, BLAU]);
  });

  it('NACHGELESEN: „Erfolg“, der nichts übernimmt, wirft 502 (merken wie entmerken)', async () => {
    ct.ignoriere = ['/customdatavalues'];
    await expect(umschalten(ROT, true)).rejects.toMatchObject({ status: 502 });
    expect(ct.werte).toEqual([]);
    ct.werte = [wert(7, [ROT])];
    await expect(umschalten(ROT, false)).rejects.toMatchObject({ status: 502 });
    expect(ct.werte[0].value).toBe(farbenWert([ROT]));
  });

  it('Lesen scheitert (503/429/Netz): wirft, bevor geschrieben wird – nie eine leere Liste', async () => {
    ct.werte = [wert(7, [ROT, BLAU])];
    for (const status of [503, 429, 500]) {
      ct.werteLesenScheitert = status;
      await expect(umschalten(ORANGE, true)).rejects.toMatchObject({ status });
    }
    expect(ct.schreibende('PUT')).toEqual([]);
    expect(ct.schreibende('POST')).toEqual([]);
    expect(ct.werte[0].value).toBe(farbenWert([ROT, BLAU]));
  });

  it('Lesen verweigert (403): wirft, schreibt nicht', async () => {
    ct.werteLesenScheitert = 403;
    await expect(umschalten(ROT, true)).rejects.toMatchObject({ status: 403 });
    expect(ct.schreibende('POST')).toEqual([]);
  });

  it('Schreiben scheitert: der gespeicherte Stand bleibt unverändert', async () => {
    ct.werte = [wert(7, [BLAU])];
    const port = {
      ...ct.modulPort,
      schreibe: () => Promise.reject(Object.assign(new Error('Server'), { status: 503 })),
    };
    await expect(farbeUmschalten(port, MODUL, ROT, true, V)).rejects.toMatchObject({ status: 503 });
    expect(ct.werte[0].value).toBe(farbenWert([BLAU]));
  });

  it('voll (16): Hinweis statt Schreiben – nichts wird still verworfen', async () => {
    const voll = Array.from({ length: MAX_FAVORITEN }, (_, i) => `#0000${(i + 16).toString(16)}`);
    ct.werte = [wert(7, voll)];
    await expect(umschalten(ROT, true)).rejects.toMatchObject({
      status: 422,
      message: FARBEN_VOLL,
    });
    expect(ct.schreibende('PUT')).toEqual([]);
    // Entmerken geht auch bei voller Liste, danach ist wieder Platz.
    expect(await umschalten(voll[0], false)).toHaveLength(MAX_FAVORITEN - 1);
    expect(await umschalten(ROT, true)).toHaveLength(MAX_FAVORITEN);
  });

  it('Kategorie fehlt: 403 mit der Einrichten-Meldung, kein Versuch, sie anzulegen', async () => {
    ct.kategorien = [];
    await expect(umschalten(ROT, true)).rejects.toMatchObject({ status: 403, message: V });
    expect(ct.aufrufe).toEqual([]);
  });

  it('keine Farbe: 422, ohne etwas anzufassen', async () => {
    await expect(umschalten('rot', true)).rejects.toMatchObject({ status: 422 });
    expect(ct.aufrufe).toEqual([]);
  });
});

describe('derselbe Speicher wie die Vorlagen: jeder überspringt den Wert des anderen', () => {
  const vorlage = (id: number) => ({
    id,
    dataCategoryId: KAT,
    value: vorlageWert({
      name: 'Freizeit',
      gruppe: 'G',
      heute: '2026-12-11',
      einstellungen: neueEinstellungen('freizeit'),
    }),
  });

  it('vorlagenAus: ein Farben-Wert und eine Vorlage → genau eine Vorlage', () => {
    expect(vorlagenAus([wert(1, [ROT]), vorlage(2)]).map((v) => v.wertId)).toEqual([2]);
  });

  it('vorlagenLesen: der Farben-Wert in der Kategorie stört die Vorlagen nicht', async () => {
    einrichten();
    ct.werte = [wert(1, [ROT]), vorlage(2)];
    const r = await vorlagenLesen(ct.modulPort, MODUL);
    expect(r.art === 'gelesen' && r.vorlagen.map((v) => v.name)).toEqual(['Freizeit']);
  });

  it('farbenLesen: eine Vorlage in der Kategorie stört die Farben nicht, auch nicht vor dem Farben-Wert', async () => {
    einrichten();
    ct.werte = [vorlage(1), wert(2, [ROT])];
    expect(await farbenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', farben: [ROT] });
  });

  it('Merken legt neben den Vorlagen einen eigenen Wert an und lässt die Vorlagen unberührt', async () => {
    einrichten();
    ct.werte = [vorlage(1)];
    const vorher = ct.werte[0].value;
    await umschalten(ROT, true);
    expect(ct.werte).toHaveLength(2);
    expect(ct.werte[0].value).toBe(vorher);
  });
});

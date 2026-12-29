import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import * as E from './einrichten';
import {
  formularAdresse,
  gemeindeEinstellungen,
  gemeindeVorgaben,
  pruefeFormularSeite,
  gespeicherteVorgaben,
  speichereGemeindeEinstellungen,
  einladungGruppeMerken,
  gemeindeWert,
  vorgabenSpeichern,
} from './gemeinde';

/**
 * Die Gemeinde-Einstellung der Anmeldungen (A6-2, #548) gegen einen nachgestellten Datenbereich – so, wie ihn die
 * Musik-App gemessen hat: Ohne Recht kommt eine leere Liste, ein „201“ ist kein Beleg.
 */
let kategorien: { id: number; shorty: string }[];
let werte: { id: number; dataCategoryId: number; value: string }[];
let stoerung: Error | null;
let schluckeWert: boolean;

vi.mock('@ui/ct/modulPort', async () => {
  const { ApiError: Fehler } = await import('@ui/ct/fehler');
  const { KeinSpeicherRecht: KeinRecht } = await import('@ui/ct/verbindung');
  return {
    modulId: () => Promise.resolve(7),
    modulPort: {
      kuerzel: () => 'anmeldungen',
      daten: (pfad: string) => {
        if (stoerung) return Promise.reject(stoerung);
        if (pfad.endsWith('/customdatacategories')) return Promise.resolve(kategorien);
        if (pfad.endsWith('/customdatavalues')) return Promise.resolve(werte);
        return Promise.reject(new Fehler(404, pfad));
      },
      schreibe: (pfad: string, a: { method: string; json?: Record<string, unknown> }) => {
        if (pfad.endsWith('/customdatacategories')) {
          kategorien.push({ id: 50, shorty: String(a.json!.shorty) });
        } else if (a.method === 'POST' && !schluckeWert) {
          werte.push({ id: werte.length + 100, dataCategoryId: 50, value: String(a.json!.value) });
        } else if (a.method === 'PUT' && !schluckeWert) {
          const w = werte.find((x) => pfad.endsWith(`/${x.id}`))!;
          w.value = String(a.json!.value);
        }
        return Promise.resolve();
      },
      fehler: (s: number, m: string) => new Fehler(s, m),
      istKeinRecht: (e: unknown) => e instanceof KeinRecht,
      istNichtGefunden: (e: unknown) => e instanceof Fehler && e.status === 404,
    },
  };
});
let config: unknown;
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDaten: (pfad: string) =>
    pfad === '/config'
      ? config instanceof Error
        ? Promise.reject(config)
        : Promise.resolve(config)
      : Promise.reject(new Error(pfad)),
}));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  stammdaten: vi.fn(),
}));
const ei = vi.mocked(E);

const STAMM = {
  status: [
    { id: 1, name: 'status.friend', nameTranslated: 'Freund', isMember: false },
    { id: 2, name: 'status.potential', nameTranslated: 'Interessent', isMember: false },
  ],
  standorte: [{ id: 0, name: 'Zentrale' }],
  bereiche: [{ id: 1, name: 'Gemeindeliste' }],
};
const VORSCHLAG = { statusId: 2, campusId: 0, departmentId: 1 };
const ADRESSE = 'https://anmeldung.beispiel.de/';
const Z = ['Überweisung', 'Bar'];

beforeEach(() => {
  // Die Ablage legt nur die Einrichtung an (ER-6a) – hier gibt es sie schon.
  kategorien = [{ id: 50, shorty: 'anmeldungen-einstellungen' }];
  werte = [];
  stoerung = null;
  schluckeWert = false;
  ei.stammdaten.mockResolvedValue(STAMM);
});

describe('Gemeinde-Einstellung: Impressum und Datenschutzerklärung', () => {
  const g = { neuePersonen: VORSCHLAG, formularAdresse: ADRESSE, zahlarten: Z };
  const links = { impressum: 'https://beispiel.de/impressum' };

  it('nie gespeichert: nicht bekannt. Gespeichert: gilt. Leer gespeichert: bekannt und leer', async () => {
    await speichereGemeindeEinstellungen(g);
    expect((await gemeindeEinstellungen()).links).toBeUndefined();
    await speichereGemeindeEinstellungen({ ...g, links });
    expect((await gemeindeEinstellungen()).links).toEqual(links);
    // Ohne Angabe (und bei der Einladung) bleibt der gespeicherte Stand.
    await speichereGemeindeEinstellungen(g);
    await einladungGruppeMerken(77);
    expect((await gemeindeEinstellungen()).links).toEqual(links);
    await speichereGemeindeEinstellungen({ ...g, links: {} });
    expect((await gemeindeEinstellungen()).links).toEqual({});
  });

  it('kein Recht: nicht bekannt, nicht „leer“', async () => {
    stoerung = new KeinSpeicherRecht('nein');
    expect((await gemeindeEinstellungen()).links).toBeUndefined();
  });
});

describe('Gemeinde-Einstellung: Vorgaben für neue Personen', () => {
  it('nichts gespeichert → der Vorschlag', async () => {
    expect(await gespeicherteVorgaben()).toBeNull();
    expect(await gemeindeVorgaben()).toEqual(VORSCHLAG);
  });

  it('gespeichert → gilt (auch „Freund“ statt „Interessent“), nachgelesen; zweites Speichern ändert denselben Wert', async () => {
    await speichereGemeindeEinstellungen({
      neuePersonen: { statusId: 1, campusId: 0, departmentId: 1 },
      formularAdresse: ADRESSE,
      zahlarten: Z,
    });
    expect(kategorien.map((k) => k.shorty)).toEqual(['anmeldungen-einstellungen']);
    expect(await gemeindeVorgaben()).toEqual({ statusId: 1, campusId: 0, departmentId: 1 });
    await speichereGemeindeEinstellungen({
      neuePersonen: VORSCHLAG,
      formularAdresse: ADRESSE,
      zahlarten: Z,
    });
    expect(werte).toHaveLength(1);
    expect(await gespeicherteVorgaben()).toEqual(VORSCHLAG);
  });

  it('Gespeichertes, das es in ChurchTools nicht mehr gibt (Standort gelöscht) → Vorschlag', async () => {
    await speichereGemeindeEinstellungen({
      neuePersonen: { statusId: 1, campusId: 9, departmentId: 1 },
      formularAdresse: ADRESSE,
      zahlarten: Z,
    });
    expect(await gemeindeVorgaben()).toEqual(VORSCHLAG);
  });

  it('kein Recht (leere Liste oder KeinSpeicherRecht) → Vorschlag', async () => {
    stoerung = new KeinSpeicherRecht('nein');
    expect(await gemeindeVorgaben()).toEqual(VORSCHLAG);
  });

  it('vorübergehend (503) → Fehler, NICHT still der Vorschlag', async () => {
    await speichereGemeindeEinstellungen({
      neuePersonen: { statusId: 1, campusId: 0, departmentId: 1 },
      formularAdresse: ADRESSE,
      zahlarten: Z,
    });
    stoerung = new ApiError(503, 'kurz weg');
    await expect(gemeindeVorgaben()).rejects.toMatchObject({ status: 503 });
  });

  it('ohne Ablage: nichts angelegt, nichts geschrieben – die Meldung sagt den Weg zur Einrichtung', async () => {
    kategorien = [];
    await expect(
      speichereGemeindeEinstellungen({
        neuePersonen: VORSCHLAG,
        formularAdresse: ADRESSE,
        zahlarten: Z,
      }),
    ).rejects.toMatchObject({
      status: 403,
      message: expect.stringContaining('„Einrichtung“') as string,
    });
    expect(kategorien).toEqual([]);
    expect(werte).toEqual([]);
  });

  it('Einrichtung speichert nur die Vorgaben: Adresse, Zahlarten und Einladung bleiben', async () => {
    await vorgabenSpeichern(VORSCHLAG);
    // Ein Wert ohne Adresse ist lesbar – Vorgaben gelten, die Adresse fehlt noch.
    expect(await gemeindeWert()).toMatchObject({ neuePersonen: VORSCHLAG, formularAdresse: null });
    await speichereGemeindeEinstellungen({
      neuePersonen: VORSCHLAG,
      formularAdresse: ADRESSE,
      zahlarten: Z,
    });
    await einladungGruppeMerken(77);
    const neu = { statusId: 1, campusId: 0, departmentId: 1 };
    await vorgabenSpeichern(neu);
    expect(await gemeindeWert()).toEqual({
      neuePersonen: neu,
      formularAdresse: ADRESSE,
      zahlarten: Z,
      einladungGruppe: 77,
    });
    expect(werte).toHaveLength(1);
  });

  it('ein anderer Wert in derselben Ablage (die Auswahl der Einrichtung) stört nicht', async () => {
    werte = [
      {
        id: 1,
        dataCategoryId: 50,
        value: JSON.stringify({ art: 'anmeldungen-einrichtung', fassung: 1, inhalt: {} }),
      },
    ];
    expect(await gemeindeWert()).toBeNull();
    await vorgabenSpeichern(VORSCHLAG);
    expect(werte).toHaveLength(2);
    expect(await gespeicherteVorgaben()).toEqual(VORSCHLAG);
  });

  it('streng gelesen: ohne Leserecht wirft `gemeindeWert` – nie „nichts gespeichert“', async () => {
    stoerung = new KeinSpeicherRecht('nein');
    await expect(gemeindeWert()).rejects.toBeInstanceOf(KeinSpeicherRecht);
  });

  it('übernimmt ChurchTools den Wert nicht → Fehler statt „gespeichert“', async () => {
    schluckeWert = true;
    await expect(
      speichereGemeindeEinstellungen({
        neuePersonen: VORSCHLAG,
        formularAdresse: ADRESSE,
        zahlarten: Z,
      }),
    ).rejects.toThrow(/nicht übernommen/);
  });

  it('fremder oder kaputter Wert in der Kategorie zählt nicht', async () => {
    kategorien = [{ id: 50, shorty: 'anmeldungen-einstellungen' }];
    werte = [
      { id: 1, dataCategoryId: 50, value: 'kein json' },
      { id: 2, dataCategoryId: 50, value: JSON.stringify({ art: 'andere', fassung: 1 }) },
    ];
    expect(await gespeicherteVorgaben()).toBeNull();
  });

  it('Adresse der Formular-Seite: ohne Einstellung null, gespeichert normalisiert, Unsinn abgelehnt', async () => {
    expect(await formularAdresse()).toBeNull();
    await speichereGemeindeEinstellungen({
      neuePersonen: VORSCHLAG,
      formularAdresse: 'anmeldung.beispiel.de',
      zahlarten: Z,
    });
    expect(await formularAdresse()).toBe(ADRESSE);
    await expect(
      speichereGemeindeEinstellungen({
        neuePersonen: VORSCHLAG,
        formularAdresse: 'http://x.de',
        zahlarten: Z,
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('ältere Einstellung ohne Adresse: Vorgaben gelten, Adresse fehlt', async () => {
    kategorien = [{ id: 50, shorty: 'anmeldungen-einstellungen' }];
    werte = [
      {
        id: 1,
        dataCategoryId: 50,
        value: JSON.stringify({
          art: 'anmeldungen-einstellungen',
          fassung: 1,
          neuePersonen: VORSCHLAG,
        }),
      },
    ];
    expect(await gespeicherteVorgaben()).toEqual(VORSCHLAG);
    expect(await formularAdresse()).toBeNull();
    // A7-2: ohne Zahlarten die Standardliste.
    expect((await gemeindeEinstellungen()).zahlarten).toEqual(['Überweisung', 'Bar', 'PayPal']);
  });

  it('Zahlarten (A7-2): ohne Einstellung die Standardliste; gespeichert bereinigt; leer abgelehnt', async () => {
    expect((await gemeindeEinstellungen()).zahlarten).toEqual(['Überweisung', 'Bar', 'PayPal']);
    await speichereGemeindeEinstellungen({
      neuePersonen: VORSCHLAG,
      formularAdresse: ADRESSE,
      zahlarten: [' Bar ', 'bar', 'Kartenzahlung', ''],
    });
    expect((await gemeindeEinstellungen()).zahlarten).toEqual(['Bar', 'Kartenzahlung']);
    await expect(
      speichereGemeindeEinstellungen({
        neuePersonen: VORSCHLAG,
        formularAdresse: ADRESSE,
        zahlarten: [' '],
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('Seiten-Prüfung: antwortet die Seite, steht die Herkunft in ChurchTools – jeder Zweig einzeln', async () => {
    const holen = vi.spyOn(globalThis, 'fetch');
    holen.mockResolvedValue(new Response(null, { status: 200 }));
    config = { access_control_allow_origins: '["https://anmeldung.beispiel.de"]' };
    expect(await pruefeFormularSeite(ADRESSE)).toEqual({
      erreichbar: true,
      erlaubt: true,
      herkunft: 'https://anmeldung.beispiel.de',
    });
    expect(holen.mock.calls[0][1]).toMatchObject({ mode: 'no-cors' });
    config = { access_control_allow_origins: '["https://andere.de"]' };
    expect((await pruefeFormularSeite(ADRESSE)).erlaubt).toBe(false);
    // Ohne Admin-Rechte antwortet `/config` mit 200, nur ohne dieses Feld (gemessen 26.12.2026) – das ist kein „fehlt“.
    config = { site_name: 'Gemeinde' };
    expect((await pruefeFormularSeite(ADRESSE)).erlaubt).toBeNull();
    config = new Error('kein Recht');
    expect((await pruefeFormularSeite(ADRESSE)).erlaubt).toBeNull();
    holen.mockRejectedValue(new TypeError('Failed to fetch'));
    expect((await pruefeFormularSeite(ADRESSE)).erreichbar).toBe(false);
  });
});

describe('Einladungsgruppe festhalten (L4)', () => {
  const speichern = () =>
    speichereGemeindeEinstellungen({
      neuePersonen: VORSCHLAG,
      formularAdresse: ADRESSE,
      zahlarten: Z,
    });

  it('festhalten ändert nur die Nummer; ein späteres Speichern im Fenster lässt sie stehen', async () => {
    await speichern();
    await einladungGruppeMerken(77);
    expect(await gemeindeEinstellungen()).toMatchObject({
      einladungGruppe: 77,
      formularAdresse: ADRESSE,
      neuePersonen: VORSCHLAG,
    });
    await speichern();
    expect((await gemeindeEinstellungen()).einladungGruppe).toBe(77);
    expect(werte).toHaveLength(1);
  });

  it('ohne Einladung: `null`', async () => {
    await speichern();
    expect((await gemeindeEinstellungen()).einladungGruppe).toBeNull();
  });

  it('ChurchTools übernimmt nicht → Fehler (kein „festgehalten“)', async () => {
    await speichern();
    schluckeWert = true;
    await expect(einladungGruppeMerken(77)).rejects.toMatchObject({ status: 502 });
  });
});

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BetriebStand } from '../betrieb';
import type { Anmeldedaten, EinrichtenErgebnis } from '../einrichten';
import type { Antwort, SeitenServer } from './server';
import { SICHERHEITS_KOPF } from './server';
import { BUEHNEN_DATEIEN, wege, type WegeUmgebung } from './wege';

const TEST_INSTANZ = 'https://test-ecg-donrath.church.tools';

let ordner: string;
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'bruecke-wege-'));
});
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

const GRUND = {
  churchtools: TEST_INSTANZ,
  propresenter: 'http://127.0.0.1:64375',
  kennung: 'b-0123456789abcdef',
};
const FORMULAR = {
  churchtools: TEST_INSTANZ,
  benutzer: 'pbrucke',
  passwort: 'geheim',
  propresenter: 'http://127.0.0.1:64375',
};

function server(port: number) {
  const s = {
    offen: true,
    port: () => port,
    adresse: () => `http://127.0.0.1:${port}`,
    schliessen: () => {
      s.offen = false;
      return Promise.resolve();
    },
  };
  return s;
}

function stand(abgelehnt = false): BetriebStand {
  return {
    ct: { adresse: TEST_INSTANZ, person: 421, abgelehnt },
    pp: { adresse: 'http://127.0.0.1:64375', verbunden: true },
    runde: {
      name: 'Mac',
      pp: null,
      termin: null,
      abgleich: null,
      ablageFehlt: false,
      ohneTermin: null,
      pause: [],
      offen: 0,
    },
  };
}

function aufbau(o: { ergebnis?: EinrichtenErgebnis; belegt?: number[] } = {}) {
  const log: string[] = [];
  const angemeldet: Anmeldedaten[] = [];
  const geprueft: string[] = [];
  const geoeffnet: ReturnType<typeof server>[] = [];
  const getauscht: number[] = [];
  let aktuell = server(47817);
  let laufend: BetriebStand | null = null;
  let warten: Promise<void> | null = null;
  const z = {
    log,
    angemeldet,
    geprueft,
    geoeffnet,
    getauscht,
    gestartet: 0,
    angehalten: 0,
    wartetAufCode: false,
    setzeBetrieb: (s: BetriebStand | null) => (laufend = s),
    /** Die nächste Anmeldung bleibt hängen, bis das Versprechen erfüllt ist. */
    haengen: (p: Promise<void>): void => {
      warten = p;
    },
  };
  const u: WegeUmgebung = {
    ordner,
    version: '0.1.0',
    log: (t) => log.push(t),
    protokoll: () => log,
    zone: () => 'Europe/Berlin',
    hinweis: () => null,
    anmeldung: {
      pruefen(churchtools) {
        geprueft.push(churchtools);
        return Promise.resolve({
          art: 'frage',
          name: 'Gemeinde Musterstadt',
          adresse: churchtools,
          bestaetigung: 'k1',
        });
      },
      async anmelden(d) {
        angemeldet.push(d);
        if (warten) await warten;
        return o.ergebnis ?? { art: 'fertig', person: 421 };
      },
      code: () => Promise.resolve(o.ergebnis ?? { art: 'fertig', person: 421 }),
      wartetAufCode: () => z.wartetAufCode,
      abbrechen: () => undefined,
    },
    betrieb: {
      stand: () => laufend,
      buehne: () => laufend && { roh: null, verbindung: 'ok' },
      starten: () => {
        z.gestartet++;
        laufend = stand();
      },
      anhalten: () => {
        z.angehalten++;
        laufend = null;
        return Promise.resolve();
      },
    },
    seite: {
      aktuell: () => aktuell,
      oeffnen: (port) => {
        if (o.belegt?.includes(port)) return Promise.reject(new Error(`Port ${port} ist belegt`));
        const s = server(port);
        geoeffnet.push(s);
        return Promise.resolve(s as unknown as SeitenServer);
      },
      tauschen: (neu) => {
        getauscht.push(neu.port());
        aktuell = neu as unknown as ReturnType<typeof server>;
      },
    },
    ppSuchen: () => Promise.resolve(null),
    buehneDateien: () =>
      Promise.resolve(Object.fromEntries(BUEHNEN_DATEIEN.map((n) => [n, btoa(n)]))),
  };
  const routen = wege(u);
  const rufe = async (pfad: string, rumpf: unknown = {}): Promise<Antwort> => {
    const r = routen.find((x) => x.pfad === pfad);
    if (!r) throw new Error(pfad);
    return r.tu(rumpf);
  };
  const json = async (pfad: string, rumpf: unknown = {}) =>
    (await rufe(pfad, rumpf)) as { status?: number; json: Record<string, unknown> };
  return { z, rufe, json };
}

describe('Rückfrage vor dem Passwort', () => {
  it('/pruefen nennt Gemeinde, Adresse und Kennung; /einrichten reicht die Kennung weiter', async () => {
    const { z, json } = aufbau();
    expect((await json('/pruefen', { churchtools: TEST_INSTANZ })).json).toEqual({
      art: 'frage',
      name: 'Gemeinde Musterstadt',
      adresse: TEST_INSTANZ,
      bestaetigung: 'k1',
    });
    expect(z.angemeldet).toEqual([]);
    await json('/einrichten', { ...FORMULAR, bestaetigung: 'k1' });
    expect(z.angemeldet[0].bestaetigung).toBe('k1');
  });

  it('ohne Adresse oder bei laufendem Betrieb → 400, nichts gefragt', async () => {
    const { z, json } = aufbau();
    expect((await json('/pruefen', {})).status).toBe(400);
    z.setzeBetrieb(stand(false));
    expect((await json('/pruefen', { churchtools: TEST_INSTANZ })).status).toBe(400);
    expect(z.geprueft).toEqual([]);
  });
});

describe('Bühne', () => {
  it('die Seite darf zusätzlich nur eigene Schriften laden, die Einrichtungsseite nicht', async () => {
    const { rufe } = aufbau();
    expect(await rufe('/buehne')).toMatchObject({
      typ: 'html',
      csp: `${SICHERHEITS_KOPF['Content-Security-Policy']}; font-src 'self'`,
    });
    expect(await rufe('/')).not.toHaveProperty('csp');
  });

  it('liefert jede Datei mit ihrem Typ', async () => {
    const { rufe } = aufbau();
    const typen = [];
    for (const n of BUEHNEN_DATEIEN) {
      const a = (await rufe(`/buehne/${n}`)) as { text: Buffer; typ: string };
      expect(a.text.toString()).toBe(n);
      typen.push(a.typ);
    }
    expect(typen).toEqual(['js', 'css', 'woff2', 'woff2', 'woff2', 'woff2']);
  });

  it('/buehne/stand: der Stand des Betriebs; ohne Betrieb „abgelaufen“ statt eines alten Stands', async () => {
    const { z, json } = aufbau();
    expect((await json('/buehne/stand')).json).toEqual({ roh: null, verbindung: 'abgelaufen' });
    z.setzeBetrieb(stand());
    expect((await json('/buehne/stand')).json).toEqual({ roh: null, verbindung: 'ok' });
  });
});

describe('Anmelden über die Seite', () => {
  it('gelungen → Betrieb (neu) starten; der unveränderte Port wird NICHT festgeschrieben', async () => {
    const { z, json } = aufbau();
    expect((await json('/einrichten', { ...FORMULAR, port: 47817 })).json).toMatchObject({
      art: 'fertig',
      adresse: 'http://127.0.0.1:47817',
    });
    expect(z.angemeldet[0].port).toBeUndefined();
    expect(z.gestartet).toBe(1);
    expect(z.geoeffnet).toEqual([]);
  });

  it('ein anderer Port: vor dem Passwort öffnen, nach Erfolg übernehmen und festschreiben', async () => {
    const { z, json } = aufbau();
    const a = await json('/einrichten', { ...FORMULAR, port: 47900 });
    expect(z.angemeldet[0].port).toBe(47900);
    expect(z.getauscht).toEqual([47900]);
    expect(a.json.adresse).toBe('http://127.0.0.1:47900');
  });

  it('anderer Port belegt → Meldung, das Passwort geht nirgends hin', async () => {
    const { z, json } = aufbau({ belegt: [47900] });
    expect((await json('/einrichten', { ...FORMULAR, port: 47900 })).json).toMatchObject({
      art: 'fehler',
      text: expect.stringContaining('belegt') as string,
    });
    expect(z.angemeldet).toEqual([]);
  });

  it('anderer Port, aber Anmeldung scheitert → der neue Server wird wieder geschlossen, kein Start', async () => {
    const { z, json } = aufbau({ ergebnis: { art: 'fehler', text: 'falsch', feld: 'passwort' } });
    await json('/einrichten', { ...FORMULAR, port: 47900 });
    expect(z.geoeffnet[0].offen).toBe(false);
    expect(z.getauscht).toEqual([]);
    expect(z.gestartet).toBe(0);
  });

  it('läuft der Betrieb, wird nicht neu angemeldet – außer ChurchTools hat den Schlüssel abgelehnt', async () => {
    const { z, json } = aufbau();
    z.setzeBetrieb(stand(false));
    const r = await json('/einrichten', FORMULAR);
    expect(r.status).toBe(400);
    expect(z.angemeldet).toEqual([]);
    z.setzeBetrieb(stand(true));
    expect((await json('/einrichten', FORMULAR)).json.art).toBe('fertig');
    // der abgelehnte alte Betrieb wird vorher angehalten
    expect(z.angehalten).toBe(1);
    expect(z.gestartet).toBe(1);
  });

  it('nie zwei Anmeldungen gleichzeitig', async () => {
    const { z, json } = aufbau();
    let los = (): void => undefined;
    z.haengen(new Promise<void>((ok) => (los = ok)));
    const erste = json('/einrichten', FORMULAR);
    const zweite = await json('/einrichten', FORMULAR);
    expect(zweite.status).toBe(400);
    los();
    expect((await erste).json.art).toBe('fertig');
    expect(z.angemeldet).toHaveLength(1);
  });

  it('unvollständiges Formular oder Code ohne 6 Ziffern → 400, nichts gerufen', async () => {
    const { z, json } = aufbau();
    expect((await json('/einrichten', { ...FORMULAR, passwort: '' })).status).toBe(400);
    expect((await json('/code', { code: '12a456' })).status).toBe(400);
    expect(z.angemeldet).toEqual([]);
  });
});

describe('Zustand', () => {
  it('Phase: neu, code, läuft, abgelehnt; Vorschlag aus einstellungen.json', async () => {
    const { z, json } = aufbau();
    expect((await json('/zustand')).json).toMatchObject({
      phase: 'neu',
      port: 47817,
      vorschlag: { churchtools: '', propresenter: null },
    });
    writeFileSync(join(ordner, 'einstellungen.json'), JSON.stringify(GRUND));
    expect((await json('/zustand')).json.vorschlag).toEqual({
      churchtools: TEST_INSTANZ,
      propresenter: GRUND.propresenter,
    });
    z.wartetAufCode = true;
    expect((await json('/zustand')).json.phase).toBe('code');
    z.wartetAufCode = false;
    z.setzeBetrieb(stand(false));
    expect((await json('/zustand')).json.phase).toBe('laeuft');
    z.setzeBetrieb(stand(true));
    expect((await json('/zustand')).json.phase).toBe('abgelehnt');
  });
});

describe('Port ändern', () => {
  it('öffnen → speichern → tauschen', async () => {
    writeFileSync(join(ordner, 'einstellungen.json'), JSON.stringify(GRUND));
    const { z, json } = aufbau();
    expect((await json('/port', { port: 47900 })).json).toEqual({
      art: 'ok',
      adresse: 'http://127.0.0.1:47900',
    });
    expect(z.getauscht).toEqual([47900]);
    expect(
      (JSON.parse(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')) as { port: number })
        .port,
    ).toBe(47900);
  });

  it('Speichern scheitert (nicht eingerichtet) → neuer Server zu, nichts getauscht', async () => {
    const { z, json } = aufbau();
    expect((await json('/port', { port: 47900 })).json.art).toBe('fehler');
    expect(z.geoeffnet[0].offen).toBe(false);
    expect(z.getauscht).toEqual([]);
  });

  it('belegt oder außerhalb 1024–65535 → Meldung, Datei unverändert', async () => {
    writeFileSync(join(ordner, 'einstellungen.json'), JSON.stringify(GRUND));
    const { json } = aufbau({ belegt: [47900] });
    expect((await json('/port', { port: 47900 })).json.art).toBe('fehler');
    expect((await json('/port', { port: 80 })).status).toBe(400);
    expect(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')).toBe(JSON.stringify(GRUND));
  });
});

describe('Abmelden', () => {
  it('hält den Betrieb an, löscht nur den Schlüssel, einstellungen.json bleibt', async () => {
    writeFileSync(join(ordner, 'einstellungen.json'), JSON.stringify(GRUND));
    writeFileSync(join(ordner, 'token'), 'x'.repeat(40), { mode: 0o600 });
    const { z, json } = aufbau();
    z.setzeBetrieb(stand());
    expect((await json('/abmelden')).json).toEqual({ art: 'ok' });
    expect(z.angehalten).toBe(1);
    expect(existsSync(join(ordner, 'token'))).toBe(false);
    expect(existsSync(join(ordner, 'einstellungen.json'))).toBe(true);
    expect(z.log.join('\n')).toContain('Abgemeldet');
  });
});

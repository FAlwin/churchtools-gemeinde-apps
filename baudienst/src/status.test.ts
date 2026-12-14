import { describe, expect, it } from 'vitest';
import type { ModulPort, Wert } from '@shared/ct/modulDaten';
import { wertePfad } from '@shared/ct/modulDaten';
import { bauStatusAusWerten, bauStatusSchema, type BauStatus } from '@shared/website/bauStatus';
import { BAUWUNSCH_ART, bauWunschAusWerten, wunschNeu } from '@shared/website/bauWunsch';
import { kuerzelBaudienst } from '@shared/website/einrichten';
import {
  SPAR_MS,
  meldungSaubern,
  statusEntscheiden,
  statusMelden,
  statusPort,
  wunschLesen,
  type StatusMeldung,
} from './status';

const MODUL = 7;
const GRUPPE = 344;
const BAU = 50;
const FREMD = 51;
const T0 = Date.parse('2026-12-14T10:00:00Z');
const STD = 3_600_000;

/** Ein nachgestelltes ChurchTools mit mehreren Kategorien; jeder Schreibzugriff steht im `log`, Fehler lassen sich einstellen. */
function fakeCt(
  kategorien: { id: number; shorty: string }[] = [
    { id: 1, shorty: 'entwuerfe-g344' },
    { id: FREMD, shorty: 'veroeffentlicht-g344' },
    { id: BAU, shorty: kuerzelBaudienst(GRUPPE) },
  ],
) {
  const werte = new Map<number, Wert[]>();
  let naechste = 1;
  const log: string[] = [];
  const steuerung: { schreibFehler: Error | null; leseFehler: Error | null } = {
    schreibFehler: null,
    leseFehler: null,
  };
  const status = (e: unknown): number | undefined => (e as { status?: number }).status;
  const port: ModulPort = {
    kuerzel: () => 'website',
    daten: ((pfad: string) => {
      if (steuerung.leseFehler) return Promise.reject(steuerung.leseFehler);
      if (pfad === '/custommodules') return Promise.resolve([{ id: MODUL, shorty: 'website' }]);
      if (pfad === `/custommodules/${MODUL}/customdatacategories`)
        return Promise.resolve(kategorien);
      const m = /customdatacategories\/(\d+)\/customdatavalues$/.exec(pfad);
      return Promise.resolve((werte.get(Number(m?.[1])) ?? []).map((w) => ({ ...w })));
    }) as ModulPort['daten'],
    schreibe: (pfad, a) => {
      log.push(`${a.method} ${pfad}`);
      if (steuerung.schreibFehler) return Promise.reject(steuerung.schreibFehler);
      const k = Number(/customdatacategories\/(\d+)\//.exec(pfad)?.[1]);
      const liste = werte.get(k) ?? [];
      const j = a.json as { value: string };
      if (a.method === 'POST') liste.push({ id: naechste++, dataCategoryId: k, value: j.value });
      else if (a.method === 'PUT') {
        const id = Number(/(\d+)$/.exec(pfad)?.[1]);
        const w = liste.find((x) => x.id === id);
        if (w) w.value = j.value;
      }
      werte.set(k, liste);
      return Promise.resolve();
    },
    fehler: (s, m) => Object.assign(new Error(m), { status: s }),
    istKeinRecht: (e) => status(e) === 403,
    istNichtGefunden: (e) => status(e) === 404,
  };
  return {
    port,
    log,
    steuerung,
    werte,
    gespeichert: (): BauStatus | null => bauStatusAusWerten(werte.get(BAU) ?? []),
    schreibzugriffe: () => log,
  };
}
const fehler = (status: number, text: string) => Object.assign(new Error(text), { status });

const umgebung = (c: ReturnType<typeof fakeCt>, jetzt = () => T0 + 5_000) => {
  const hinweise: string[] = [];
  return {
    hinweise,
    u: {
      port: c.port,
      gruppe: GRUPPE,
      geheim: ['SCHLUESSEL-123', 'Passwort!9'],
      kennungen: ['sftp.example.de', 'webuser'],
      jetzt,
      log: (t: string) => hinweise.push(t),
    },
  };
};
const hochgeladen: StatusMeldung = { ergebnis: 'hochgeladen', version: 4, fingerabdruck: 'abc' };
const unveraendert: StatusMeldung = { ergebnis: 'online-unveraendert', version: 4 };

describe('meldungSaubern', () => {
  const geheim = ['Passwort!9', 'SCHLUESSEL-123'];
  const kennungen = ['sftp.example.de', 'webuser'];

  it('ersetzt Passwort, Schlüssel, Host und Benutzer – auch mehrfach und im Text einer Fehlermeldung', () => {
    const t = meldungSaubern(
      'Permission denied (publickey,password) für webuser@sftp.example.de: Passwort!9 abgelehnt; Schlüssel SCHLUESSEL-123, Host sftp.example.de, Benutzer webuser.',
      geheim,
      kennungen,
    );
    for (const nie of ['Passwort!9', 'SCHLUESSEL-123', 'sftp.example.de', 'webuser'])
      expect(t).not.toContain(nie);
    expect(t).toContain('***');
  });

  it('entfernt Anmeldedaten in Adressen, user@host, Cookies und Tokens – ohne dass sie in der Liste stehen', () => {
    const t = meldungSaubern(
      'GET https://nutzer:geheimes@example.org/x schlug fehl; fremd@host.de; Cookie: ccsession=abc123; token=xyz789',
      [],
    );
    for (const nie of ['geheimes', 'fremd@host', 'abc123', 'xyz789']) expect(t).not.toContain(nie);
  });

  it('Kennungen nur als eigenes Wort: ein Benutzer „bau“ trifft nicht „Baudienst“ oder „gebaut“', () => {
    expect(meldungSaubern('Der Baudienst hat gebaut, Benutzer bau.', [], ['bau'])).toBe(
      'Der Baudienst hat gebaut, Benutzer ***.',
    );
  });

  it('kürzt auf 300 Zeichen – ERST nach dem Ersetzen: ein Geheimnis an der Schnittkante bleibt nicht halb stehen', () => {
    const text = `${'a'.repeat(296)} Passwort!9 und noch mehr Text`;
    const t = meldungSaubern(text, geheim);
    expect(t.length).toBeLessThanOrEqual(300);
    expect(t).not.toMatch(/Pass|wort|!9/);
    expect(meldungSaubern('x'.repeat(1000), []).length).toBe(300);
  });

  it('glättet Zeilenumbrüche; ein leeres Geheimnis zerlegt nichts', () => {
    expect(meldungSaubern('eins\n\nzwei   drei', ['', 'x-nie'])).toBe('eins zwei drei');
  });
});

describe('statusPort – die EINE Ausnahme vom „nur lesend“', () => {
  const statusWert = JSON.stringify({ art: 'website-baustatus', fassung: 1 });
  /** Der Wunsch der Leitung liegt in derselben Kategorie (W5-4b-2) – der Dienst schreibt ihn nie. */
  const wunschWert = JSON.stringify({
    art: 'website-bauwunsch',
    fassung: 1,
    aktion: 'zurueckschalten',
    zeit: '2026-12-14T10:00:00.000Z',
  });
  const anfrage = { json: { value: statusWert }, verweigert: 'v' };
  const bau = () => {
    const c = fakeCt();
    c.werte.set(BAU, [
      { id: 12, dataCategoryId: BAU, value: statusWert },
      { id: 13, dataCategoryId: BAU, value: wunschWert },
    ]);
    return { c, p: statusPort(c.port, MODUL, BAU) };
  };

  it('erlaubt: Status in der Status-Kategorie anlegen (POST) und einen vorhandenen Status ändern (PUT)', async () => {
    const { c, p } = bau();
    await p.schreibe(wertePfad(MODUL, BAU), { method: 'POST', ...anfrage });
    await p.schreibe(`${wertePfad(MODUL, BAU)}/12`, { method: 'PUT', ...anfrage });
    expect(c.schreibzugriffe()).toHaveLength(2);
  });

  const wunschVerboten: [string, 'POST' | 'PUT', string, string][] = [
    ['den Wunsch als neuen Wert anlegen', 'POST', '', wunschWert],
    ['den Wunsch über seine ID überschreiben (mit Wunsch-Inhalt)', 'PUT', '/13', wunschWert],
    ['den Wunsch über seine ID mit Status-Inhalt überschreiben', 'PUT', '/13', statusWert],
    ['einen Status-Wert mit Wunsch-Inhalt füllen', 'PUT', '/12', wunschWert],
    ['einen Wert, den es nicht gibt (PUT)', 'PUT', '/99', statusWert],
    ['einen Inhalt ohne JSON', 'POST', '', 'kein JSON'],
  ];
  it.each(wunschVerboten)(
    'verboten (wirft, sendet nichts): %s',
    async (_n, methode, anhang, wert) => {
      const { c, p } = bau();
      await expect(
        p.schreibe(`${wertePfad(MODUL, BAU)}${anhang}`, {
          method: methode,
          json: { value: wert },
          verweigert: 'v',
        }),
      ).rejects.toThrow(/nur seinen Status/);
      expect(c.log).toEqual([]);
    },
  );

  const verboten: [string, 'POST' | 'PUT' | 'DELETE', () => string][] = [
    ['eine andere Kategorie (POST)', 'POST', () => wertePfad(MODUL, FREMD)],
    ['eine andere Kategorie (PUT)', 'PUT', () => `${wertePfad(MODUL, FREMD)}/1`],
    ['die Entwürfe', 'POST', () => wertePfad(MODUL, 1)],
    ['ein anderes Modul', 'POST', () => wertePfad(8, BAU)],
    ['Löschen in der eigenen Kategorie', 'DELETE', () => `${wertePfad(MODUL, BAU)}/1`],
    ['eine Kategorie anlegen', 'POST', () => `/custommodules/${MODUL}/customdatacategories`],
    ['Kategorie 5 gegen 50 (Präfix)', 'POST', () => wertePfad(MODUL, 5)],
    ['Kategorie 500 gegen 50 (Präfix)', 'PUT', () => `${wertePfad(MODUL, 500)}/1`],
    ['einen Umweg über „..“', 'PUT', () => `${wertePfad(MODUL, BAU)}/../x/1`],
    ['einen Pfad mit Anhang', 'PUT', () => `${wertePfad(MODUL, BAU)}/1/../../x`],
    ['PUT auf die Sammelstelle', 'PUT', () => wertePfad(MODUL, BAU)],
    ['POST auf einen einzelnen Wert', 'POST', () => `${wertePfad(MODUL, BAU)}/1`],
  ];
  it.each(verboten)('verboten (wirft, sendet nichts): %s', async (_n, methode, pfad) => {
    const { c, p } = bau();
    await expect(p.schreibe(pfad(), { method: methode, ...anfrage })).rejects.toThrow(
      /nur seinen Status/,
    );
    expect(c.log).toEqual([]);
  });
});

describe('statusEntscheiden – zweiter Schreiber (W5-4d-1)', () => {
  const MAC = { kennung: 'mac', zeit: '2026-12-14T09:58:00.000Z' };
  const alt = (extra: Partial<BauStatus> = {}): BauStatus => ({
    art: 'website-baustatus',
    fassung: 1,
    zeit: new Date(T0).toISOString(),
    ergebnis: 'online-unveraendert',
    version: 4,
    ...extra,
  });

  it('erscheint → schreibt (trotz Sparregel) und trägt das Feld', () => {
    const n = statusEntscheiden(
      alt(),
      { ...unveraendert, zweiterSchreiber: MAC },
      T0 + 1000,
      T0 + 1000,
    );
    expect(n?.zweiterSchreiber).toEqual(MAC);
  });

  it('verschwindet → schreibt ohne das Feld (es wird nie aus dem alten Status übernommen)', () => {
    const n = statusEntscheiden(alt({ zweiterSchreiber: MAC }), unveraendert, T0 + 1000, T0 + 1000);
    expect(n).not.toBeNull();
    expect(n?.zweiterSchreiber).toBeUndefined();
  });

  it('andere Kennung → schreibt; nur eine neue Zeit derselben Kennung → schreibt NICHT (sonst jeder Lauf)', () => {
    const a = alt({ zweiterSchreiber: MAC });
    expect(
      statusEntscheiden(
        a,
        { ...unveraendert, zweiterSchreiber: { ...MAC, kennung: 'pi' } },
        T0 + 1000,
        T0 + 1000,
      ),
    ).not.toBeNull();
    expect(
      statusEntscheiden(
        a,
        { ...unveraendert, zweiterSchreiber: { ...MAC, zeit: '2026-12-14T10:01:00.000Z' } },
        T0 + 1000,
        T0 + 1000,
      ),
    ).toBeNull();
  });

  it('das Feld besteht das Schema des Werts (Kennung mit Grenzen)', () => {
    const n = statusEntscheiden(null, { ...hochgeladen, zweiterSchreiber: MAC }, T0, T0);
    expect(bauStatusSchema.safeParse(n).success).toBe(true);
    expect(
      bauStatusSchema.safeParse({ ...n, zweiterSchreiber: { kennung: 'a b', zeit: MAC.zeit } })
        .success,
    ).toBe(false);
    expect(
      bauStatusSchema.safeParse({
        ...n,
        zweiterSchreiber: { kennung: 'a'.repeat(64), zeit: MAC.zeit },
      }).success,
    ).toBe(false);
  });
});

describe('statusEntscheiden – sparsam schreiben', () => {
  const alt = (extra: Partial<BauStatus> = {}): BauStatus => ({
    art: 'website-baustatus',
    fassung: 1,
    zeit: new Date(T0).toISOString(),
    ergebnis: 'online-unveraendert',
    version: 4,
    onlineSeit: '2026-12-14T08:00:00.000Z',
    ...extra,
  });

  it('hochgeladen: schreibt immer; `onlineSeit` ist jetzt, `zeit` der Laufbeginn', () => {
    const n = statusEntscheiden(
      alt({ ergebnis: 'hochgeladen' }),
      hochgeladen,
      T0 + 60_000,
      T0 + 90_000,
    );
    expect(n).toMatchObject({
      ergebnis: 'hochgeladen',
      version: 4,
      fingerabdruck: 'abc',
      zeit: new Date(T0 + 60_000).toISOString(),
      onlineSeit: new Date(T0 + 90_000).toISOString(),
    });
    expect(statusEntscheiden(null, hochgeladen, T0, T0)).not.toBeNull();
  });

  it('unverändert innerhalb von 6 Stunden und sonst gleich: schreibt NICHT', () => {
    expect(statusEntscheiden(alt(), unveraendert, T0 + SPAR_MS - 1, T0 + SPAR_MS)).toBeNull();
  });

  it('unverändert nach 6 Stunden: schreibt, nur `zeit` ist neu – `onlineSeit` bleibt', () => {
    const n = statusEntscheiden(alt(), unveraendert, T0 + SPAR_MS, T0 + SPAR_MS);
    expect(n).toEqual({ ...alt(), zeit: new Date(T0 + SPAR_MS).toISOString() });
  });

  it('wechselt das Ergebnis (hochgeladen → unverändert, abgebrochen → unverändert), wird sofort geschrieben', () => {
    expect(
      statusEntscheiden(alt({ ergebnis: 'hochgeladen' }), unveraendert, T0 + 1000, T0 + 1000),
    ).not.toBeNull();
    expect(
      statusEntscheiden(
        alt({ ergebnis: 'abgebrochen', meldung: 'kaputt' }),
        unveraendert,
        T0 + 1000,
        T0 + 1000,
      ),
    ).not.toBeNull();
    expect(statusEntscheiden(null, unveraendert, T0, T0)).not.toBeNull();
  });

  it('eine neue Freigabe im Lauf (andere `freigabeZeit`) wird sofort gemeldet, auch wenn sonst nichts anders ist', () => {
    const a = alt({ freigabeZeit: '2026-12-14T09:00:00.000Z' });
    const m = { ...unveraendert, freigabeZeit: '2026-12-14T09:30:00.000Z' };
    expect(statusEntscheiden(a, m, T0 + 1000, T0 + 1000)?.freigabeZeit).toBe(m.freigabeZeit);
    expect(
      statusEntscheiden(a, { ...unveraendert, freigabeZeit: a.freigabeZeit }, T0 + 1000, T0 + 1000),
    ).toBeNull();
  });

  it('abgebrochen: `onlineSeit` bleibt erhalten; derselbe Fehler wird nicht dauernd neu geschrieben, ein neuer sofort', () => {
    // Ein abgebrochener Lauf trägt keine Version – so schreibt `ablauf` ihn.
    const fehlerAlt = alt({ ergebnis: 'abgebrochen', meldung: 'kaputt' });
    delete fehlerAlt.version;
    const m: StatusMeldung = { ergebnis: 'abgebrochen', meldung: 'kaputt' };
    expect(statusEntscheiden(fehlerAlt, m, T0 + 1000, T0 + 1000)).toBeNull();
    expect(statusEntscheiden(fehlerAlt, m, T0 + SPAR_MS, T0 + SPAR_MS)?.onlineSeit).toBe(
      '2026-12-14T08:00:00.000Z',
    );
    expect(
      statusEntscheiden(fehlerAlt, { ...m, meldung: 'anders kaputt' }, T0 + 1000, T0 + 1000),
    ).toMatchObject({ meldung: 'anders kaputt', onlineSeit: '2026-12-14T08:00:00.000Z' });
    expect(statusEntscheiden(alt(), m, T0 + 1000, T0 + 1000)).toMatchObject({
      ergebnis: 'abgebrochen',
      onlineSeit: '2026-12-14T08:00:00.000Z',
    });
  });

  it('angehalten: trägt die Zeit aus der Marke, behält `onlineSeit`, schreibt nicht dauernd (6 Stunden), aber sofort bei Änderung', () => {
    const m: StatusMeldung = { ergebnis: 'angehalten', angehaltenSeit: '2026-12-14T14:10:00.000Z' };
    const erster = statusEntscheiden(alt(), m, T0 + 1000, T0 + 1000);
    expect(erster).toMatchObject({
      ergebnis: 'angehalten',
      angehaltenSeit: '2026-12-14T14:10:00.000Z',
      onlineSeit: '2026-12-14T08:00:00.000Z',
    });
    const a = erster as BauStatus;
    expect(statusEntscheiden(a, m, T0 + 2000, T0 + 2000)).toBeNull();
    expect(statusEntscheiden(a, m, T0 + 1000 + SPAR_MS, T0 + 1000 + SPAR_MS)).not.toBeNull();
    // neue Marke (z. B. weiter, dann wieder angehalten) → sofort
    expect(
      statusEntscheiden(
        a,
        { ...m, angehaltenSeit: '2026-12-14T16:00:00.000Z' },
        T0 + 2000,
        T0 + 2000,
      ),
    ).toMatchObject({ angehaltenSeit: '2026-12-14T16:00:00.000Z' });
    // danach „weiter“: Ergebnis wechselt → sofort, und `angehaltenSeit` bleibt NICHT stehen
    const danach = statusEntscheiden(a, unveraendert, T0 + 3000, T0 + 3000);
    expect(danach).not.toBeNull();
    expect(danach).not.toHaveProperty('angehaltenSeit');
  });

  it('ein Fehler vor dem Lesen (keine `freigabeZeit`) behält die bisherige', () => {
    const a = alt({ freigabeZeit: '2026-12-14T09:00:00.000Z' });
    expect(
      statusEntscheiden(a, { ergebnis: 'abgebrochen', meldung: 'x' }, T0 + 1000, T0 + 1000)
        ?.freigabeZeit,
    ).toBe('2026-12-14T09:00:00.000Z');
  });
});

describe('statusMelden', () => {
  it('hochgeladen: legt den Wert in der Status-Kategorie an – und schreibt sonst nirgends', async () => {
    const c = fakeCt();
    const { u, hinweise } = umgebung(c);
    await statusMelden(u, hochgeladen, T0);
    expect(c.schreibzugriffe()).toEqual([`POST ${wertePfad(MODUL, BAU)}`]);
    expect(c.gespeichert()).toMatchObject({
      ergebnis: 'hochgeladen',
      version: 4,
      zeit: new Date(T0).toISOString(),
      onlineSeit: new Date(T0 + 5_000).toISOString(),
    });
    expect(hinweise).toEqual([]);
  });

  it('meldet `true`, wenn alles geklappt hat – auch wenn bewusst nichts geschrieben wird (Sparregel); `false` nur bei einer Hinweiszeile', async () => {
    const c = fakeCt();
    const { u, hinweise } = umgebung(c);
    await expect(statusMelden(u, hochgeladen, T0)).resolves.toBe(true);
    await expect(statusMelden(u, unveraendert, T0 + 180_000)).resolves.toBe(true);
    await expect(statusMelden(u, unveraendert, T0 + 360_000)).resolves.toBe(true); // Sparregel: nichts geschrieben
    expect(hinweise).toEqual([]);
  });

  it('der 3-Minuten-Takt: unverändert wird innerhalb von 6 Stunden nicht erneut geschrieben, danach nur `zeit`', async () => {
    const c = fakeCt();
    const { u } = umgebung(c);
    await statusMelden(u, hochgeladen, T0);
    await statusMelden(u, unveraendert, T0 + 180_000); // Ergebnis wechselt → einmal schreiben
    const nachWechsel = c.schreibzugriffe().length;
    for (let i = 2; i < 100; i++) await statusMelden(u, unveraendert, T0 + i * 180_000);
    expect(c.schreibzugriffe()).toHaveLength(nachWechsel); // 100 Läufe = 5 Stunden: nichts mehr
    const onlineSeit = c.gespeichert()?.onlineSeit;
    await statusMelden(u, unveraendert, T0 + 7 * STD);
    expect(c.schreibzugriffe()).toHaveLength(nachWechsel + 1);
    expect(c.gespeichert()?.zeit).toBe(new Date(T0 + 7 * STD).toISOString());
    expect(c.gespeichert()?.onlineSeit).toBe(onlineSeit);
  });

  it('abgebrochen: schreibt die gesäuberte Meldung – ohne Passwort, Schlüssel, Host, Benutzer', async () => {
    const c = fakeCt();
    const { u } = umgebung(c);
    await statusMelden(
      u,
      {
        ergebnis: 'abgebrochen',
        meldung:
          'ssh: webuser@sftp.example.de: Permission denied, Passwort!9 – Cookie: ccsession=abc und SCHLUESSEL-123',
      },
      T0,
    );
    expect(c.gespeichert()?.ergebnis).toBe('abgebrochen');
    for (const nie of [
      'Passwort!9',
      'SCHLUESSEL-123',
      'sftp.example.de',
      'webuser',
      'ccsession=abc',
    ])
      expect(JSON.stringify(c.werte.get(BAU))).not.toContain(nie);
  });

  it.each([403, 503, 502, 429])(
    'Schreibfehler %i: wirft nicht, nichts wird gelöscht – nur eine Hinweiszeile ohne Geheimnis',
    async (code) => {
      const c = fakeCt();
      const { u, hinweise } = umgebung(c);
      c.steuerung.schreibFehler = fehler(
        code,
        `HTTP ${code} bei Passwort!9 für webuser@sftp.example.de`,
      );
      await expect(statusMelden(u, hochgeladen, T0)).resolves.toBe(false);
      expect(c.schreibzugriffe().every((l) => !l.startsWith('DELETE'))).toBe(true);
      expect(hinweise).toHaveLength(1);
      expect(hinweise[0]).toMatch(/Status des Bau-Dienstes nicht gemeldet/);
      expect(hinweise[0]).not.toMatch(/Passwort!9|webuser|sftp\.example/);
    },
  );

  it('Lesefehler (503) und fehlende Kategorie: wirft nicht, schreibt nichts, Hinweis', async () => {
    const c = fakeCt();
    const { u, hinweise } = umgebung(c);
    c.steuerung.leseFehler = fehler(503, 'weg');
    await expect(statusMelden(u, hochgeladen, T0)).resolves.toBe(false);
    expect(c.schreibzugriffe()).toEqual([]);
    expect(hinweise).toHaveLength(1);

    const ohne = fakeCt([{ id: 1, shorty: 'entwuerfe-g344' }]);
    const x = umgebung(ohne);
    await expect(statusMelden(x.u, hochgeladen, T0)).resolves.toBe(false);
    expect(ohne.schreibzugriffe()).toEqual([]);
    expect(x.hinweise[0]).toMatch(/baudienst-g344 fehlt/);
  });

  it('nur die Kategorie der EIGENEN Website-Gruppe, auch wenn es mehrere gibt; bei doppeltem Kürzel die kleinste ID', async () => {
    const c = fakeCt([
      { id: 90, shorty: 'baudienst-g999' },
      { id: 60, shorty: kuerzelBaudienst(GRUPPE) },
      { id: BAU - 20, shorty: kuerzelBaudienst(GRUPPE) },
    ]);
    const { u } = umgebung(c);
    await statusMelden(u, hochgeladen, T0);
    expect(c.schreibzugriffe()).toEqual([`POST ${wertePfad(MODUL, BAU - 20)}`]);
  });

  it('ein Fehler schreibt den alten Wert nicht kaputt: er steht nach dem Fehlversuch unverändert da', async () => {
    const c = fakeCt();
    const { u } = umgebung(c);
    await statusMelden(u, hochgeladen, T0);
    const vorher = JSON.stringify(c.werte.get(BAU));
    c.steuerung.schreibFehler = fehler(503, 'weg');
    await statusMelden(u, { ergebnis: 'abgebrochen', meldung: 'x' }, T0 + 1000);
    expect(JSON.stringify(c.werte.get(BAU))).toBe(vorher);
  });
});

describe('Quittung für den Wunsch der Leitung (W5-4b-2)', () => {
  const W1 = '2026-12-14T10:00:00.000Z';
  const W2 = '2026-12-14T10:30:00.000Z';
  const alt = (extra: Partial<BauStatus> = {}): BauStatus => ({
    art: 'website-baustatus',
    fassung: 1,
    zeit: new Date(T0).toISOString(),
    ergebnis: 'online-unveraendert',
    version: 4,
    onlineSeit: '2026-12-14T08:00:00.000Z',
    ...extra,
  });
  const unv: StatusMeldung = { ergebnis: 'online-unveraendert', version: 4 };

  it('eine neue Quittung geht in den Status – auch wenn sonst NICHTS anders ist: die Sparregel verschluckt sie nie', () => {
    const n = statusEntscheiden(alt(), { ...unv, wunschZeit: W1 }, T0 + 1000, T0 + 1000);
    expect(n).toMatchObject({ wunschZeit: W1 });
    // Dieselbe Quittung ein zweites Mal: nichts zu schreiben.
    expect(
      statusEntscheiden(alt({ wunschZeit: W1 }), { ...unv, wunschZeit: W1 }, T0 + 1000, T0 + 1000),
    ).toBeNull();
    // Eine NEUERE Quittung (zweiter Wunsch) ist wieder eine Änderung.
    expect(
      statusEntscheiden(alt({ wunschZeit: W1 }), { ...unv, wunschZeit: W2 }, T0 + 1000, T0 + 1000),
    ).toMatchObject({ wunschZeit: W2 });
  });

  it('eine neue Meldung zur selben Quittungszeit ändert den Status, und eine neue Quittung ersetzt die alte Meldung', () => {
    const a = alt({ wunschZeit: W1, wunschMeldung: 'alt' });
    expect(
      statusEntscheiden(a, { ...unv, wunschZeit: W1, wunschMeldung: 'neu' }, T0 + 1000, T0 + 1000),
    ).toMatchObject({ wunschMeldung: 'neu' });
    const ersetzt = statusEntscheiden(a, { ...unv, wunschZeit: W2 }, T0 + 1000, T0 + 1000);
    expect(ersetzt).toMatchObject({ wunschZeit: W2 });
    expect(ersetzt).not.toHaveProperty('wunschMeldung');
  });

  it('die Quittung BLEIBT von Status zu Status erhalten (auch bei Fehlern und `angehalten`) – sonst führte der nächste Lauf denselben Wunsch noch einmal aus', () => {
    const a = alt({ wunschZeit: W1, wunschMeldung: 'keine ältere Version' });
    for (const m of [
      unv,
      hochgeladen,
      { ergebnis: 'abgebrochen', meldung: 'kaputt' } as StatusMeldung,
      { ergebnis: 'angehalten', angehaltenSeit: '2026-12-14T14:10:00.000Z' } as StatusMeldung,
    ])
      expect(statusEntscheiden(a, m, T0 + SPAR_MS, T0 + SPAR_MS)).toMatchObject({
        wunschZeit: W1,
        wunschMeldung: 'keine ältere Version',
      });
    // Und die Sparregel schreibt wegen der übernommenen Quittung nichts zusätzlich.
    expect(statusEntscheiden(a, unv, T0 + 1000, T0 + 1000)).toBeNull();
  });

  describe('mit ChurchTools', () => {
    const wunschText = JSON.stringify({
      art: BAUWUNSCH_ART,
      fassung: 1,
      aktion: 'zurueckschalten',
      zeit: W1,
    });
    const mitWunsch = () => {
      const c = fakeCt();
      c.werte.set(BAU, [{ id: 40, dataCategoryId: BAU, value: wunschText }]);
      return c;
    };

    it('`wunschLesen`: Wunsch und bisherige Quittung aus EINEM Lesen; nach dem Quittieren ist der Wunsch nicht mehr neu', async () => {
      const c = mitWunsch();
      const { u } = umgebung(c);
      const vorher = await wunschLesen(u);
      expect(vorher.wunsch?.aktion).toBe('zurueckschalten');
      expect(vorher.quittiert).toBeUndefined();
      expect(wunschNeu(vorher.wunsch, vorher.quittiert)).toBe(true);
      await statusMelden(u, { ...unv, wunschZeit: W1 }, T0);
      const nachher = await wunschLesen(u);
      expect(nachher.quittiert).toBe(W1);
      expect(wunschNeu(nachher.wunsch, nachher.quittiert)).toBe(false);
    });

    it('der Dienst schreibt den Wunsch NIE: nach Quittungen und Statuswechseln steht er unverändert da, geschrieben wird nur der Status', async () => {
      const c = mitWunsch();
      const { u } = umgebung(c);
      await statusMelden(u, { ...unv, wunschZeit: W1 }, T0);
      await statusMelden(u, hochgeladen, T0 + 60_000);
      await statusMelden(u, { ergebnis: 'abgebrochen', meldung: 'kaputt' }, T0 + 120_000);
      expect(c.werte.get(BAU)?.find((w) => w.id === 40)?.value).toBe(wunschText);
      expect(bauWunschAusWerten(c.werte.get(BAU) ?? [])?.zeit).toBe(W1);
      expect(c.log.some((z) => z.endsWith('/40'))).toBe(false);
      expect(c.gespeichert()).toMatchObject({ ergebnis: 'abgebrochen', wunschZeit: W1 });
    });

    it('die Meldung zur Quittung wird gesäubert wie jede Meldung – kein Passwort, kein Host', async () => {
      const c = mitWunsch();
      const { u } = umgebung(c);
      await statusMelden(
        u,
        { ...unv, wunschZeit: W1, wunschMeldung: 'Fehler bei webuser@sftp.example.de: Passwort!9' },
        T0,
      );
      const m = c.gespeichert()?.wunschMeldung ?? '';
      expect(m).not.toMatch(/webuser|sftp\.example|Passwort!9/);
      expect(m).toContain('***');
    });

    it('keine Kategorie / kein Leserecht an den Werten: kein Wunsch, kein Fehler (dauerhaft, blockiert keine Läufe)', async () => {
      const ohne = fakeCt([{ id: 1, shorty: 'entwuerfe-g344' }]);
      expect(await wunschLesen(umgebung(ohne).u)).toEqual({ wunsch: null, quittiert: undefined });
      const c = mitWunsch();
      const port = {
        ...c.port,
        daten: ((pfad: string) =>
          /customdatavalues/.test(pfad)
            ? Promise.reject(fehler(403, 'kein Recht'))
            : c.port.daten(pfad)) as typeof c.port.daten,
      };
      expect(await wunschLesen({ ...umgebung(c).u, port })).toEqual({
        wunsch: null,
        quittiert: undefined,
      });
    });

    it('vorübergehende Lesefehler (503, Netz) werden GEWORFEN – nie „kein Wunsch“', async () => {
      for (const status of [503, 429, 500]) {
        const c = mitWunsch();
        c.steuerung.leseFehler = fehler(status, 'weg');
        await expect(wunschLesen(umgebung(c).u)).rejects.toMatchObject({ status });
      }
    });
  });
});

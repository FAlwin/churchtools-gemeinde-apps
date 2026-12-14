import { describe, expect, it } from 'vitest';
import { ablauf, ablaufErgebnis } from './ablauf';
import type { StatusMeldung } from './status';
import type { HochladenErgebnis } from './hochladen';
import type { LaufErgebnis } from './lauf';
import type { WunschAusgang } from './wunsch';
import type { GehalteneSperre, NehmenErgebnis } from './sperre';
import { zweiterSchreiberText } from '@shared/website/bauStatus';

const lauf = (
  ergebnis: LaufErgebnis['ergebnis'],
  extra: Partial<LaufErgebnis> = {},
): LaufErgebnis => ({
  ergebnis,
  meldung: 'm',
  hinweise: [],
  seiten: 3,
  bilder: 1,
  dauerMs: 1500,
  fingerabdruck: 'cafe0123',
  ...extra,
});
const hoch = (ergebnis: HochladenErgebnis['ergebnis']): HochladenErgebnis => ({
  ergebnis,
  version: 2,
  meldung: 'h',
  hinweise: ['Hinweis A'],
  dauerMs: 2000,
});

function umgebung(l: LaufErgebnis, h: HochladenErgebnis | null) {
  const aufrufe: string[] = [];
  const zeilen: { text: string; fehler: boolean }[] = [];
  return {
    aufrufe,
    zeilen,
    u: {
      lauf: () => Promise.resolve(l),
      hochladen:
        h === null
          ? null
          : (fp: string) => {
              aufrufe.push(fp);
              return Promise.resolve(h);
            },
      ausgabe: (text: string, fehler = false) => zeilen.push({ text, fehler }),
    },
  };
}

describe('ablauf', () => {
  it('lokal gebaut → hochladen mit dem Fingerabdruck des Baus; Exit 0', async () => {
    const x = umgebung(lauf('gebaut'), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(0);
    expect(x.aufrufe).toEqual(['cafe0123']);
    expect(x.zeilen.map((z) => z.text).join('\n')).toMatch(/Hochladen – HOCHGELADEN: h/);
    expect(x.zeilen.some((z) => z.fehler)).toBe(false);
  });

  it('lokal unverändert → trotzdem hochladen (so holt ein abgebrochener Upload beim nächsten Lauf nach)', async () => {
    const x = umgebung(lauf('unveraendert'), hoch('online-unveraendert'));
    expect(await ablauf(x.u)).toBe(0);
    expect(x.aufrufe).toEqual(['cafe0123']);
  });

  it('lokal abgebrochen → NICHTS hochladen; Exit 1', async () => {
    const x = umgebung(lauf('abgebrochen', { fingerabdruck: undefined }), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(1);
    expect(x.aufrufe).toEqual([]);
  });

  it('ohne SFTP-Einstellungen: nur lokal, Exit 0, mit Hinweis in der Konsole', async () => {
    const x = umgebung(lauf('gebaut'), null);
    expect(await ablauf(x.u)).toBe(0);
    expect(x.zeilen.map((z) => z.text).join('\n')).toMatch(/nur lokal gebaut/);
  });

  it('Hochladen abgebrochen → Exit 1 und die Meldung geht auf den Fehlerkanal', async () => {
    const x = umgebung(lauf('gebaut'), hoch('abgebrochen'));
    expect(await ablauf(x.u)).toBe(1);
    expect(x.zeilen.filter((z) => z.fehler).map((z) => z.text)).toEqual([
      'Hochladen – ABGEBROCHEN: h',
    ]);
  });

  it('Hinweise beider Schritte erscheinen, je eine Zeile', async () => {
    const x = umgebung(lauf('gebaut', { hinweise: ['Hinweis Bau'] }), hoch('hochgeladen'));
    await ablauf(x.u);
    const t = x.zeilen.map((z) => z.text);
    expect(t).toContain('  Hinweis: Hinweis Bau');
    expect(t).toContain('  Hinweis: Hinweis A');
  });

  it('ohne Fingerabdruck im Ergebnis (sollte nie vorkommen) wird nicht hochgeladen', async () => {
    const x = umgebung(lauf('gebaut', { fingerabdruck: undefined }), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(1);
    expect(x.aufrufe).toEqual([]);
  });
});

describe('ablauf – Status (W5-4a)', () => {
  const FREI = '2026-12-14T09:00:00.000Z';
  function mitStatus(l: LaufErgebnis, h: HochladenErgebnis | null, wirft = false) {
    const x = umgebung(l, h);
    const gemeldet: { m: StatusMeldung; start: number }[] = [];
    return {
      ...x,
      gemeldet,
      u: {
        ...x.u,
        jetzt: () => 1234,
        status: (m: StatusMeldung, start: number) => {
          gemeldet.push({ m, start });
          return wirft ? Promise.reject(new Error('geheim')) : Promise.resolve();
        },
      },
    };
  }

  it('hochgeladen: Ergebnis, Version, Fingerabdruck und jüngste Freigabe gehen hinaus; `start` ist der Laufbeginn', async () => {
    const x = mitStatus(lauf('gebaut', { freigabeZeit: FREI }), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(0);
    expect(x.gemeldet).toEqual([
      {
        m: {
          ergebnis: 'hochgeladen',
          version: 2,
          fingerabdruck: 'cafe0123',
          freigabeZeit: FREI,
        },
        start: 1234,
      },
    ]);
  });

  it('online unverändert wird gemeldet (sparsam ist erst `status.ts`)', async () => {
    const x = mitStatus(lauf('unveraendert'), hoch('online-unveraendert'));
    await ablauf(x.u);
    expect(x.gemeldet.map((g) => g.m.ergebnis)).toEqual(['online-unveraendert']);
  });

  it('Hochladen abgebrochen: `abgebrochen` mit der Meldung, Exit 1', async () => {
    const x = mitStatus(lauf('gebaut'), hoch('abgebrochen'));
    expect(await ablauf(x.u)).toBe(1);
    expect(x.gemeldet[0].m).toMatchObject({ ergebnis: 'abgebrochen', meldung: 'h' });
  });

  it('lokal abgebrochen (z. B. Seite unlesbar): `abgebrochen` mit der Meldung des Baus – es wird nichts hochgeladen', async () => {
    const x = mitStatus(
      lauf('abgebrochen', { meldung: 'Etwas ist gerade nicht lesbar.', fingerabdruck: undefined }),
      hoch('hochgeladen'),
    );
    expect(await ablauf(x.u)).toBe(1);
    expect(x.aufrufe).toEqual([]);
    expect(x.gemeldet.map((g) => g.m)).toEqual([
      { ergebnis: 'abgebrochen', meldung: 'Etwas ist gerade nicht lesbar.' },
    ]);
  });

  it('ohne SFTP: kein Status – „online“ ließe sich nicht behaupten', async () => {
    const x = mitStatus(lauf('gebaut'), null);
    expect(await ablauf(x.u)).toBe(0);
    expect(x.gemeldet).toEqual([]);
    const y = mitStatus(lauf('abgebrochen'), null);
    expect(await ablauf(y.u)).toBe(1);
    expect(y.gemeldet).toEqual([]);
  });

  it('ein Fehler beim Melden ändert das Ergebnis nicht: Exit-Code gleich, nur eine Hinweiszeile – ohne den Text des Fehlers', async () => {
    const gut = mitStatus(lauf('gebaut'), hoch('hochgeladen'), true);
    expect(await ablauf(gut.u)).toBe(0);
    const schlecht = mitStatus(lauf('gebaut'), hoch('abgebrochen'), true);
    expect(await ablauf(schlecht.u)).toBe(1);
    const t = gut.zeilen.map((z) => z.text).join('\n');
    expect(t).toMatch(/Status des Bau-Dienstes konnte nicht gemeldet werden/);
    expect(t).not.toMatch(/geheim/);
    expect(gut.zeilen.some((z) => z.fehler)).toBe(false);
  });

  it('ohne `status` in der Umgebung läuft alles wie bisher', async () => {
    const x = umgebung(lauf('gebaut'), hoch('hochgeladen'));
    expect(await ablauf(x.u)).toBe(0);
  });
});

describe('ablauf – Takt-Ausgang (W5-4b-1)', () => {
  const ohneHinweis = (ergebnis: HochladenErgebnis['ergebnis'], extra = {}): HochladenErgebnis => ({
    ...hoch(ergebnis),
    hinweise: [],
    ...extra,
  });
  const ausgang = (l: LaufErgebnis, h: HochladenErgebnis | null) =>
    ablaufErgebnis(umgebung(l, h).u, false);

  it('lokal und online unverändert ohne Hinweise: ruhig „unveraendert“', async () => {
    expect(await ausgang(lauf('unveraendert'), ohneHinweis('online-unveraendert'))).toEqual({
      code: 0,
      ruhig: 'unveraendert',
      lokal: 'unveraendert',
    });
  });

  it('jede Abweichung macht den Lauf laut: gebaut, hochgeladen, Abbruch, ohne SFTP', async () => {
    const laut = async (l: LaufErgebnis, h: HochladenErgebnis | null) =>
      (await ausgang(l, h)).ruhig;
    expect(await laut(lauf('gebaut'), ohneHinweis('online-unveraendert'))).toBeNull();
    expect(await laut(lauf('unveraendert'), ohneHinweis('hochgeladen'))).toBeNull();
    expect(await laut(lauf('unveraendert'), ohneHinweis('abgebrochen'))).toBeNull();
    expect(await laut(lauf('abgebrochen'), null)).toBeNull();
    expect(await laut(lauf('unveraendert'), null)).toBeNull();
  });

  it('Hinweise machen den Lauf nicht von selbst laut – sie gehen als `hinweise` an den Takt (Bau zuerst, dann Hochladen)', async () => {
    expect(
      await ausgang(lauf('unveraendert', { hinweise: ['x'] }), {
        ...ohneHinweis('online-unveraendert'),
        hinweise: ['y'],
      }),
    ).toMatchObject({ ruhig: 'unveraendert', hinweise: ['x', 'y'] });
    expect(
      await ausgang(lauf('unveraendert'), ohneHinweis('online-unveraendert')),
    ).not.toHaveProperty('hinweise');
  });

  it('angehalten: Exit 0, ruhig „angehalten“, der Status geht mit der Zeit aus der Marke hinaus', async () => {
    const x = umgebung(
      lauf('unveraendert'),
      ohneHinweis('angehalten', { version: null, angehaltenSeit: '2026-12-14T14:10:00.000Z' }),
    );
    const gemeldet: StatusMeldung[] = [];
    const a = await ablaufErgebnis(
      { ...x.u, status: (m) => (gemeldet.push(m), Promise.resolve()) },
      false,
    );
    expect(a).toEqual({
      code: 0,
      ruhig: 'angehalten',
      lokal: 'unveraendert',
      angehaltenSeit: '2026-12-14T14:10:00.000Z',
    });
    expect(gemeldet).toEqual([
      {
        ergebnis: 'angehalten',
        angehaltenSeit: '2026-12-14T14:10:00.000Z',
        fingerabdruck: 'cafe0123',
      },
    ]);
    expect(x.zeilen.some((z) => z.fehler)).toBe(false);
  });

  it('angehalten, lokal aber neu gebaut: nicht ruhig (der Bau steht in der Konsole), Exit 0', async () => {
    const a = await ausgang(lauf('gebaut'), ohneHinweis('angehalten'));
    expect(a).toMatchObject({ code: 0, ruhig: null });
  });

  it('eine Hinweiszeile der Rückmeldung (Status nicht gemeldet – Rückgabe false oder Ausnahme) macht den Lauf laut, ein erfolgreiches Melden nicht', async () => {
    const mitStatus = async (status: () => Promise<boolean | void>) =>
      ablaufErgebnis(
        { ...umgebung(lauf('unveraendert'), ohneHinweis('online-unveraendert')).u, status },
        false,
      );
    expect((await mitStatus(() => Promise.resolve(true))).ruhig).toBe('unveraendert');
    expect((await mitStatus(() => Promise.resolve())).ruhig).toBe('unveraendert');
    expect((await mitStatus(() => Promise.resolve(false))).ruhig).toBeNull();
    expect((await mitStatus(() => Promise.reject(new Error('x')))).ruhig).toBeNull();
  });

  it('`lokal` nennt das Ergebnis des lokalen Baus – in jedem Ausgang (der Takt trägt den erzwungenen Tag danach ein)', async () => {
    expect((await ausgang(lauf('gebaut'), ohneHinweis('abgebrochen'))).lokal).toBe('gebaut');
    expect((await ausgang(lauf('abgebrochen'), null)).lokal).toBe('abgebrochen');
    expect((await ausgang(lauf('gebaut'), null)).lokal).toBe('gebaut');
    expect(
      (await ausgang(lauf('gebaut', { fingerabdruck: undefined }), ohneHinweis('hochgeladen')))
        .lokal,
    ).toBe('gebaut');
    expect((await ausgang(lauf('unveraendert'), ohneHinweis('online-unveraendert'))).lokal).toBe(
      'unveraendert',
    );
  });

  it('der Wunsch „erzwingen“ geht an den Lauf; ablauf (Einzellauf) erzwingt nie', async () => {
    const gesehen: boolean[] = [];
    const u = {
      ...umgebung(lauf('gebaut'), null).u,
      lauf: (erzwingen: boolean) => (gesehen.push(erzwingen), Promise.resolve(lauf('gebaut'))),
    };
    await ablaufErgebnis(u, true);
    await ablauf(u);
    expect(gesehen).toEqual([true, false]);
  });

  it('die Zeitzone aus dem Lauf wird weitergereicht – auch beim Abbruch des Hochladens, nicht bei Abbruch des Baus ohne Angabe', async () => {
    expect(
      (await ausgang(lauf('gebaut', { zeitzone: 'Europe/Berlin' }), ohneHinweis('abgebrochen')))
        .zeitzone,
    ).toBe('Europe/Berlin');
    expect((await ausgang(lauf('abgebrochen'), null)).zeitzone).toBeUndefined();
  });
});

describe('ablauf – Wunsch der Leitung (W5-4b-2)', () => {
  const QUITTUNG = { wunschZeit: '2026-12-14T10:00:00.000Z' };
  const erledigt: WunschAusgang = { art: 'erledigt', quittung: QUITTUNG, text: 'ok' };

  function mitWunsch(
    l: LaufErgebnis,
    h: HochladenErgebnis | null,
    w: () => Promise<WunschAusgang>,
  ) {
    const reihenfolge: string[] = [];
    const gemeldet: StatusMeldung[] = [];
    const x = umgebung(l, h);
    return {
      ...x,
      reihenfolge,
      gemeldet,
      u: {
        ...x.u,
        lauf: () => {
          reihenfolge.push('lauf');
          return Promise.resolve(l);
        },
        hochladen:
          h === null
            ? null
            : (fp: string) => {
                reihenfolge.push('hochladen');
                x.aufrufe.push(fp);
                return Promise.resolve(h);
              },
        wunsch: () => {
          reihenfolge.push('wunsch');
          return w();
        },
        status: (m: StatusMeldung) => {
          gemeldet.push(m);
          return Promise.resolve();
        },
      },
    };
  }

  it('der Wunsch kommt VOR dem Bauen und dem Hochladen', async () => {
    const x = mitWunsch(lauf('gebaut'), hoch('hochgeladen'), () =>
      Promise.resolve({ art: 'keiner' }),
    );
    await ablaufErgebnis(x.u, false);
    expect(x.reihenfolge).toEqual(['wunsch', 'lauf', 'hochladen']);
  });

  it('ohne SFTP (nur lokal bauen) wird kein Wunsch gelesen', async () => {
    const x = mitWunsch(lauf('gebaut'), null, () => Promise.reject(new Error('nie')));
    expect((await ablaufErgebnis(x.u, false)).code).toBe(0);
    expect(x.reihenfolge).toEqual(['lauf']);
  });

  it('kein Wunsch: der Status trägt keine Quittung, ein ruhiger Lauf bleibt ruhig', async () => {
    const x = mitWunsch(lauf('unveraendert'), hoch('online-unveraendert'), () =>
      Promise.resolve({ art: 'keiner' }),
    );
    const a = await ablaufErgebnis(x.u, false);
    expect(a.ruhig).toBe('unveraendert');
    expect(x.gemeldet[0]).not.toHaveProperty('wunschZeit');
  });

  it('erledigt: die Quittung geht mit dem Status hinaus – und der Lauf ist NIE ruhig (auch wenn sonst nichts geschah)', async () => {
    const x = mitWunsch(lauf('unveraendert'), hoch('angehalten'), () => Promise.resolve(erledigt));
    const a = await ablaufErgebnis(x.u, false);
    expect(x.gemeldet).toEqual([expect.objectContaining({ ergebnis: 'angehalten', ...QUITTUNG })]);
    expect(a.ruhig).toBeNull();
    expect(a.code).toBe(0);
    expect(x.zeilen.map((z) => z.text)).toContain('Wunsch – ok');
  });

  it('erledigt + endgültige Meldung: wunschMeldung geht mit hinaus', async () => {
    const x = mitWunsch(lauf('gebaut'), hoch('hochgeladen'), () =>
      Promise.resolve({
        art: 'erledigt',
        quittung: { ...QUITTUNG, wunschMeldung: 'keine ältere Version' },
        text: 'nicht möglich',
      }),
    );
    await ablaufErgebnis(x.u, false);
    expect(x.gemeldet[0]).toMatchObject({ ...QUITTUNG, wunschMeldung: 'keine ältere Version' });
  });

  it('die Quittung steht auf JEDER Statusmeldung des Laufs: Hochladen, abgebrochener Bau, fehlender Fingerabdruck', async () => {
    const a = mitWunsch(lauf('abgebrochen'), hoch('hochgeladen'), () => Promise.resolve(erledigt));
    expect((await ablaufErgebnis(a.u, false)).code).toBe(1);
    expect(a.gemeldet).toEqual([expect.objectContaining({ ergebnis: 'abgebrochen', ...QUITTUNG })]);
    expect(a.aufrufe).toEqual([]);
    const b = mitWunsch(lauf('gebaut', { fingerabdruck: undefined }), hoch('hochgeladen'), () =>
      Promise.resolve(erledigt),
    );
    await ablaufErgebnis(b.u, false);
    expect(b.gemeldet).toEqual([expect.objectContaining({ ergebnis: 'abgebrochen', ...QUITTUNG })]);
  });

  it('nach „Fortsetzen“ wird in DEMSELBEN Lauf normal hochgeladen', async () => {
    const x = mitWunsch(lauf('gebaut'), hoch('hochgeladen'), () => Promise.resolve(erledigt));
    await ablaufErgebnis(x.u, false);
    expect(x.aufrufe).toEqual(['cafe0123']);
    expect(x.gemeldet[0]).toMatchObject({ ergebnis: 'hochgeladen', ...QUITTUNG });
  });

  it('vorübergehend gescheitert: NICHT quittiert, nichts gebaut, nichts hochgeladen, Exit 1 – der Status sagt abgebrochen mit dem Grund', async () => {
    const x = mitWunsch(lauf('gebaut'), hoch('hochgeladen'), () =>
      Promise.resolve({ art: 'spaeter', meldung: 'SFTP war nicht erreichbar' }),
    );
    const a = await ablaufErgebnis(x.u, false);
    expect(a).toMatchObject({ code: 1, ruhig: null, lokal: 'abgebrochen' });
    expect(x.reihenfolge).toEqual(['wunsch']);
    expect(x.gemeldet).toEqual([{ ergebnis: 'abgebrochen', meldung: 'SFTP war nicht erreichbar' }]);
    expect(x.gemeldet[0]).not.toHaveProperty('wunschZeit');
    expect(x.zeilen.some((z) => z.fehler && /VERSCHOBEN/.test(z.text))).toBe(true);
  });

  it('wirft die Ausführung (sollte nie vorkommen), gilt es genauso als „später“ – der Takt läuft weiter', async () => {
    const x = mitWunsch(lauf('gebaut'), hoch('hochgeladen'), () =>
      Promise.reject(new Error('boom')),
    );
    const a = await ablaufErgebnis(x.u, false);
    expect(a.code).toBe(1);
    expect(x.reihenfolge).toEqual(['wunsch']);
    expect(x.gemeldet[0]).not.toHaveProperty('wunschZeit');
  });
});

describe('ablauf – Lauf-Sperre (W5-4d-1)', () => {
  const ZWEITER = { kennung: 'mac', zeit: '2026-12-14T09:58:00.000Z' };
  const WUNSCH_ERLEDIGT: WunschAusgang = {
    art: 'erledigt',
    quittung: { wunschZeit: '2026-12-14T10:00:00.000Z' },
    text: 'ok',
  };

  function mitSperre(
    l: LaufErgebnis | (() => Promise<LaufErgebnis>),
    h: HochladenErgebnis | null,
    o: {
      nehmen?: () => Promise<NehmenErgebnis>;
      wunsch?: WunschAusgang;
      freiHinweise?: string[];
    } = {},
  ) {
    const reihenfolge: string[] = [];
    const gemeldet: StatusMeldung[] = [];
    const vorUmschaltenBeim: { hochladen?: unknown; wunsch?: unknown } = {};
    const erneuern = () => Promise.resolve();
    const sperre: GehalteneSperre = {
      erneuern,
      freigeben: () => {
        reihenfolge.push('freigeben');
        return Promise.resolve(o.freiHinweise ?? []);
      },
    };
    const x = umgebung(typeof l === 'function' ? lauf('gebaut') : l, h);
    return {
      ...x,
      reihenfolge,
      gemeldet,
      vorUmschaltenBeim,
      erneuern,
      u: {
        ...x.u,
        lauf: () => {
          reihenfolge.push('lauf');
          return typeof l === 'function' ? l() : Promise.resolve(l);
        },
        hochladen:
          h === null
            ? null
            : (fp: string, vorUmschalten?: () => Promise<void>) => {
                reihenfolge.push('hochladen');
                vorUmschaltenBeim.hochladen = vorUmschalten;
                x.aufrufe.push(fp);
                return Promise.resolve(h);
              },
        wunsch: (vorUmschalten?: () => Promise<void>) => {
          reihenfolge.push('wunsch');
          vorUmschaltenBeim.wunsch = vorUmschalten;
          return Promise.resolve<WunschAusgang>(o.wunsch ?? { art: 'keiner' });
        },
        sperre: () => {
          reihenfolge.push('sperre');
          return o.nehmen
            ? o.nehmen()
            : Promise.resolve<NehmenErgebnis>({ art: 'gehalten', sperre, hinweise: [] });
        },
        status: (m: StatusMeldung) => {
          gemeldet.push(m);
          return Promise.resolve();
        },
      },
    };
  }

  it('Reihenfolge: Sperre → Wunsch → Bau → Hochladen → Freigabe; Erneuern geht an Hochladen und Wunsch', async () => {
    const x = mitSperre(lauf('gebaut'), hoch('hochgeladen'));
    expect((await ablaufErgebnis(x.u, false)).code).toBe(0);
    expect(x.reihenfolge).toEqual(['sperre', 'wunsch', 'lauf', 'hochladen', 'freigeben']);
    expect(x.vorUmschaltenBeim.hochladen).toBe(x.erneuern);
    expect(x.vorUmschaltenBeim.wunsch).toBe(x.erneuern);
  });

  it('ohne SFTP keine Sperre', async () => {
    const x = mitSperre(lauf('gebaut'), null);
    await ablaufErgebnis(x.u, false);
    expect(x.reihenfolge).toEqual(['lauf']);
  });

  it('belegt: Exit 0, kein Status, nichts gebaut, eine Zeile „BELEGT“ – der erzwungene Neubau gilt nicht als erledigt', async () => {
    const x = mitSperre(lauf('gebaut'), hoch('hochgeladen'), {
      nehmen: () => Promise.resolve({ art: 'belegt', kennung: 'nas' }),
    });
    const a = await ablaufErgebnis(x.u, true);
    expect(a).toEqual({ code: 0, ruhig: null, lokal: 'abgebrochen', belegt: 'nas' });
    expect(x.reihenfolge).toEqual(['sperre']);
    expect(x.gemeldet).toEqual([]);
    expect(x.zeilen).toEqual([
      {
        text: 'Lauf – BELEGT: Ein Bau-Dienst (nas) arbeitet gerade – nächster Versuch im normalen Takt.',
        fehler: false,
      },
    ]);
  });

  it('Fehler beim Nehmen (Fremdes, Netz) → Abbruch: Exit 1, Status abgebrochen mit dem Grund, nichts gebaut', async () => {
    const x = mitSperre(lauf('gebaut'), hoch('hochgeladen'), {
      nehmen: () => Promise.reject(new Error('Die Lauf-Sperre ließ sich nicht nehmen (Netz)')),
    });
    const a = await ablaufErgebnis(x.u, false);
    expect(a.code).toBe(1);
    expect(x.reihenfolge).toEqual(['sperre']);
    expect(x.gemeldet).toEqual([
      { ergebnis: 'abgebrochen', meldung: 'Die Lauf-Sperre ließ sich nicht nehmen (Netz)' },
    ]);
  });

  it.each<[string, Parameters<typeof mitSperre>]>([
    ['Hochladen abgebrochen', [lauf('gebaut'), hoch('abgebrochen')]],
    ['lokaler Bau abgebrochen', [lauf('abgebrochen'), hoch('hochgeladen')]],
    [
      'Wunsch später',
      [lauf('gebaut'), hoch('hochgeladen'), { wunsch: { art: 'spaeter', meldung: 'Netz' } }],
    ],
    ['ohne Fingerabdruck', [lauf('gebaut', { fingerabdruck: undefined }), hoch('hochgeladen')]],
  ])('freigegeben wird immer – auch bei: %s', async (_n, args) => {
    const x = mitSperre(...args);
    await ablaufErgebnis(x.u, false);
    expect(x.reihenfolge.at(-1)).toBe('freigeben');
    expect(x.reihenfolge.filter((r) => r === 'freigeben')).toHaveLength(1);
  });

  it('auch eine Ausnahme im Lauf gibt die Sperre frei (und wird weitergereicht)', async () => {
    const x = mitSperre(() => Promise.reject(new Error('boom')), hoch('hochgeladen'));
    await expect(ablaufErgebnis(x.u, false)).rejects.toThrow('boom');
    expect(x.reihenfolge.at(-1)).toBe('freigeben');
  });

  it('Hinweise der Sperre (Nehmen und Freigeben) stehen in der Konsole und in `hinweise`', async () => {
    const sperre: GehalteneSperre = {
      erneuern: () => Promise.resolve(),
      freigeben: () => Promise.resolve(['Freigabe-Hinweis']),
    };
    const x = mitSperre(lauf('unveraendert'), hoch('online-unveraendert'), {
      nehmen: () =>
        Promise.resolve({ art: 'gehalten', sperre, hinweise: ['Verwaiste Sperre übernommen.'] }),
    });
    const a = await ablaufErgebnis(x.u, false);
    expect(a.hinweise).toEqual(['Verwaiste Sperre übernommen.', 'Hinweis A', 'Freigabe-Hinweis']);
    const texte = x.zeilen.map((z) => z.text);
    expect(texte).toContain('  Hinweis: Verwaiste Sperre übernommen.');
    expect(texte).toContain('  Hinweis: Freigabe-Hinweis');
  });

  it('ein zweiter Schreiber geht mit JEDER Statusmeldung des Laufs hinaus (Hochladen, abgebrochener Bau, Wunsch später)', async () => {
    const sperre: GehalteneSperre = {
      erneuern: () => Promise.resolve(),
      freigeben: () => Promise.resolve([]),
    };
    const nehmen = () =>
      Promise.resolve<NehmenErgebnis>({
        art: 'gehalten',
        sperre,
        hinweise: [zweiterSchreiberText('mac')],
        zweiterSchreiber: ZWEITER,
      });
    for (const args of [
      [lauf('gebaut'), hoch('hochgeladen'), { nehmen, wunsch: WUNSCH_ERLEDIGT }],
      [lauf('abgebrochen'), hoch('hochgeladen'), { nehmen }],
      [lauf('gebaut'), hoch('hochgeladen'), { nehmen, wunsch: { art: 'spaeter', meldung: 'x' } }],
    ] as Parameters<typeof mitSperre>[]) {
      const x = mitSperre(...args);
      const a = await ablaufErgebnis(x.u, false);
      expect(x.gemeldet.length).toBeGreaterThan(0);
      for (const m of x.gemeldet) expect(m.zweiterSchreiber).toEqual(ZWEITER);
      expect(a.hinweise?.[0]).toBe(zweiterSchreiberText('mac'));
    }
  });
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  einrichtungPruefen,
  istFremd,
  type Befund,
  type FremdesRecht,
  type JedesRecht,
} from '../ct/einrichtung';
import { kachelLagen, kachelUebersicht } from '../ct/einrichtungKacheln';
import type { CtPort } from '../ct/gruppenart';
import type { ModulPort } from '../ct/modulDaten';
import { DATEN_RECHT_SCHLUESSEL, type Recht } from '../ct/rollenRechte';
import { sollRechte, STUFEN, type GruppenEinstellung, type Stufe } from './einrichten';
import { gruppenAblagen, punkteAus, restRechte, type PruefGruppe } from './einrichtungSoll';

const MODUL = 24;
const N = {
  modulSehen: 2060,
  kategorieSehen: 2061,
  datenSehen: 2065,
  datenAnlegen: 2066,
  datenAendern: 2067,
  datenLoeschen: 2068,
  kalenderSehen: 403,
  kalenderBearbeiten: 404,
};
const KAT = { protokolle: 51, mitarbeit: 52, vorlagen: 53 };
const ROLLE = 2126;
const TYP_ROLLE = 16;
const INTERN: Record<string, number> = {
  '+see hidden group': 10119,
  '+do group meeting': 10111,
  '+admin meetings': 10124,
};

interface Welt {
  rechte: Recht[];
  entzogen: Recht[];
  kategorien: { id: number; shorty: string }[];
  /** Ablagen, die ChurchTools zur Auswahl nennt. */
  auswahl: number[];
  intern: boolean;
}

function welt(a: Partial<Welt> = {}): Welt {
  const ablagen = gruppenAblagen({ id: 194, name: 'Technik' });
  return {
    rechte: [],
    entzogen: [],
    kategorien: [
      { id: KAT.protokolle, shorty: ablagen.protokolle.kuerzel },
      { id: KAT.mitarbeit, shorty: ablagen.mitarbeit.kuerzel },
      { id: KAT.vorlagen, shorty: 'vorlagen' },
    ],
    auswahl: Object.values(KAT),
    intern: true,
    ...a,
  };
}

function anschluss(w: Welt): { ct: CtPort; port: ModulPort } {
  const definitionen = (intern: boolean) => ({
    modules: [
      {
        key: 'protokolle',
        permissions: Object.entries(DATEN_RECHT_SCHLUESSEL).map(([name, key]) => ({
          key,
          authId: N[name as keyof typeof N],
          ...(name === 'kategorieSehen'
            ? { selections: w.auswahl.map((dataId) => ({ dataId })) }
            : {}),
        })),
      },
      {
        key: 'churchcal',
        permissions: [
          { key: 'view category', authId: N.kalenderSehen },
          { key: 'edit category', authId: N.kalenderBearbeiten },
        ],
      },
      ...(intern && w.intern
        ? [
            {
              key: 'churchdb',
              permissions: Object.entries(INTERN).map(([key, authId]) => ({ key, authId })),
            },
          ]
        : []),
    ],
  });
  const zeilen = [
    ...w.rechte.map((r) => ({ authId: r.authId, dataId: r.dataId, type: 'grant' })),
    ...w.entzogen.map((r) => ({ authId: r.authId, dataId: r.dataId, type: 'revoke' })),
  ];
  const holen = async (pfad: string): Promise<unknown> => {
    if (pfad === '/permissions/definitions') return definitionen(false);
    if (pfad === '/permissions/definitions?scope=internal') return definitionen(true);
    if (pfad === `/permissions/group_role/${ROLLE}`) return zeilen;
    if (pfad === '/groups/194/roles') return [{ id: ROLLE, groupTypeRoleId: TYP_ROLLE }];
    if (pfad === `/permissions/group_type_role/${TYP_ROLLE}`) return [];
    if (pfad === `/custommodules/${MODUL}/customdatacategories`) return w.kategorien;
    throw new Error(`nicht nachgestellt: ${pfad}`);
  };
  const nie = async (): Promise<never> => {
    throw new Error('Die Prüfung liest nur.');
  };
  const ct: CtPort = { holen: holen as CtPort['holen'], schicken: nie };
  const port: ModulPort = {
    kuerzel: () => 'protokolle',
    daten: holen as ModulPort['daten'],
    schreibe: nie,
    fehler: (_s, m) => new Error(m),
    istKeinRecht: () => false,
    istNichtGefunden: () => false,
  };
  return { ct, port };
}

const einstellung = (stufe: Stufe, kalender: number | null): GruppenEinstellung => ({
  art: 'einstellung',
  fassung: 1,
  gruppe: 194,
  rollen: [{ rolle: ROLLE, stufe }],
  punkte: 'vorschlagen',
  kalender,
});

const gruppe = (
  stufe: Stufe,
  a: {
    kalender?: number | null;
    versteckt?: boolean;
    einstellung?: GruppenEinstellung | null;
    rollen?: { id: number; name: string; leitung: boolean }[];
  } = {},
): PruefGruppe => ({
  id: 194,
  name: 'Technik',
  lage: {
    lesbar: true,
    versteckt: a.versteckt ?? false,
    rollen: a.rollen ?? [{ id: ROLLE, name: 'Leiter', leitung: true }],
    einstellung:
      a.einstellung !== undefined
        ? a.einstellung
        : einstellung(stufe, a.kalender === undefined ? 4 : a.kalender),
  },
});

/** Was „Gruppe einrichten“ an dieser Rolle setzen würde – der Erzeuger, keine abgeschriebene Liste. */
const erzeugt = (stufe: Stufe, kalender: number | null, versteckt: boolean): Recht[] =>
  sollRechte({ rollen: [{ rolle: ROLLE, stufe }], kategorien: KAT, kalender, versteckt }, N);

async function pruefen(w: Welt, g: PruefGruppe, kalenderName: string | null = 'Leitung') {
  const { punkte, kacheln } = punkteAus([g], { kalenderName: () => kalenderName });
  const { ct, port } = anschluss(w);
  return { befunde: await einrichtungPruefen(ct, port, MODUL, punkte), kacheln, punkte };
}

/** Ein gemeldetes Recht zurück in `authId:dataId`. */
const nummer = (r: JedesRecht): string => {
  if (istFremd(r)) {
    const authId =
      r.modul === 'churchcal'
        ? r.schluessel === 'view category'
          ? N.kalenderSehen
          : N.kalenderBearbeiten
        : INTERN[r.schluessel];
    return `${authId}:${r.dataId ?? ''}`;
  }
  const ablagen = welt().kategorien;
  const data = r.kategorie === null ? '' : ablagen.find((k) => k.shorty === r.kategorie)!.id;
  return `${N[r.recht]}:${data}`;
};
const fehlend = (befunde: readonly Befund[]): string[] =>
  befunde.flatMap((b) => (b.stand.art === 'fehlt' ? b.stand.rechte.map(nummer) : []));

const FAELLE = STUFEN.flatMap((s) =>
  [4, null].flatMap((kalender) =>
    [true, false].map((versteckt) => ({ stufe: s.wert, kalender, versteckt })),
  ),
);

describe('Soll und „Gruppe einrichten“ sind dasselbe', () => {
  it.each(FAELLE)(
    '$stufe, Kalender $kalender, versteckt $versteckt: genau die Rechte aus sollRechte',
    async ({ stufe, kalender, versteckt }) => {
      const rechte = erzeugt(stufe, kalender, versteckt);
      const g = gruppe(stufe, { kalender, versteckt });
      // Mit genau diesen Rechten stimmt alles …
      const { befunde } = await pruefen(welt({ rechte }), g);
      expect(befunde.filter((b) => b.stand.art !== 'ok')).toEqual([]);
      // … und ohne jedes Recht fehlt genau das, was `sollRechte` setzen würde (kein Punkt mehr, keiner weniger).
      const leer = await pruefen(welt(), g);
      expect(fehlend(leer.befunde).sort()).toEqual(
        rechte.map((r) => `${r.authId}:${r.dataId ?? ''}`).sort(),
      );
    },
  );

  it('jedes einzelne fehlende Recht wird genau als dieses gemeldet', async () => {
    const rechte = erzeugt('leitung', 4, true);
    for (const weg of rechte) {
      const { befunde, kacheln } = await pruefen(
        welt({ rechte: rechte.filter((r) => r !== weg) }),
        gruppe('leitung', { versteckt: true }),
      );
      expect(fehlend(befunde)).toEqual([`${weg.authId}:${weg.dataId ?? ''}`]);
      expect(kachelLagen(kacheln, befunde)[0].stand).toBe('fehlt');
    }
  });
});

describe('„nicht prüfbar“ ist nie „fehlt“', () => {
  const staende = (befunde: readonly Befund[]) =>
    Object.fromEntries(befunde.map((b) => [b.punkt.id, b.stand.art]));

  it('nennen die Definitionen die Gruppenrechte nicht, sind nur deren Punkte nicht prüfbar', async () => {
    const rechte = erzeugt('leitung', 4, true).filter((r) => r.authId !== N.datenSehen);
    const { befunde } = await pruefen(
      welt({ rechte, intern: false }),
      gruppe('leitung', { versteckt: true }),
    );
    const s = staende(befunde);
    for (const authId of Object.values(INTERN))
      expect(s[`g194:rolle:${ROLLE}:gruppe${authId}`]).toBe('nichtPruefbar');
    // Die anderen Rechte derselben Rolle werden trotzdem geprüft.
    expect(s[`g194:rolle:${ROLLE}:daten`]).toBe('fehlt');
    expect(s[`g194:rolle:${ROLLE}:kalender`]).toBe('ok');
  });

  it('Kalender nicht in der Liste: nicht prüfbar', async () => {
    const { befunde } = await pruefen(
      welt({ rechte: erzeugt('leitung', 4, false) }),
      gruppe('leitung'),
      null,
    );
    expect(staende(befunde)['g194:kalender']).toBe('nichtPruefbar');
    expect(befunde.filter((b) => b.stand.art === 'fehlt')).toEqual([]);
  });

  it('Ablage nicht in der Liste, es gibt unsichtbare: nicht prüfbar – sieht man alle: fehlt', async () => {
    const ohne = welt().kategorien.filter((k) => k.id !== KAT.mitarbeit);
    const versteckt = await pruefen(welt({ kategorien: ohne }), gruppe('leitung'));
    expect(staende(versteckt.befunde)['g194:ablage:mitarbeit']).toBe('nichtPruefbar');
    const alle = await pruefen(
      welt({ kategorien: ohne, auswahl: [KAT.protokolle, KAT.vorlagen] }),
      gruppe('leitung'),
    );
    expect(staende(alle.befunde)['g194:ablage:mitarbeit']).toBe('fehlt');
    expect(kachelLagen(alle.kacheln, alle.befunde)[0].luecken).toContain(
      'Die Ablage „Mitarbeit · Technik“ fehlt.',
    );
  });

  it('Gruppe nicht lesbar oder Einstellung unklar', async () => {
    const zu = await pruefen(welt(), { id: 194, name: 'Technik', lage: { lesbar: false } });
    expect(staende(zu.befunde)['g194:lesen']).toBe('nichtPruefbar');
    const unklar = await pruefen(welt(), {
      ...gruppe('leitung'),
      lage: { lesbar: true, versteckt: false, rollen: [], einstellung: 'unklar' },
    });
    expect(staende(unklar.befunde)['g194:einstellung']).toBe('nichtPruefbar');
    expect(unklar.befunde.filter((b) => b.stand.art === 'fehlt')).toEqual([]);
  });
});

describe('Sätze je Kachel', () => {
  it('neue Rolle ohne Stufe und fehlende Einstellung werden gesagt', async () => {
    const neu = await pruefen(
      welt({ rechte: erzeugt('leitung', 4, false) }),
      gruppe('leitung', {
        rollen: [
          { id: ROLLE, name: 'Leiter', leitung: true },
          { id: 7, name: 'Gast', leitung: false },
        ],
      }),
    );
    expect(kachelLagen(neu.kacheln, neu.befunde)[0]).toMatchObject({
      // Keine Stufe kann die Prüfung nicht wählen – das bleibt Handarbeit („Gruppe einrichten“).
      stand: 'vonHand',
      luecken: ['In „Technik“ hat die Rolle „Gast“ noch keine Stufe.'],
    });
    const ohne = await pruefen(welt(), gruppe('leitung', { einstellung: null }));
    expect(kachelLagen(ohne.kacheln, ohne.befunde)[0].luecken).toEqual([
      'Die Einstellung von „Technik“ ist nicht gespeichert oder nicht lesbar.',
    ]);
  });

  it('nur Entzogenes: die Kachel bleibt trotzdem „fehlt“, mit Satz', async () => {
    const rechte = erzeugt('mitglied', 4, false);
    const weg = rechte.find((r) => r.authId === N.datenSehen)!;
    const { befunde, kacheln } = await pruefen(
      welt({ rechte: rechte.filter((r) => r !== weg), entzogen: [weg] }),
      gruppe('mitglied'),
    );
    const k = kachelLagen(kacheln, befunde)[0];
    expect(k.stand).toBe('fehlt');
    expect(k.luecken[0]).toContain('als entzogen');
  });

  it('fehlt dasselbe an allen Rollen, heißt es „bei allen Rollen“', async () => {
    const rechte = erzeugt('mitglied', null, false).filter((r) => r.authId !== N.modulSehen);
    const { befunde, kacheln } = await pruefen(
      welt({ rechte }),
      gruppe('mitglied', { kalender: null }),
    );
    expect(kachelUebersicht(kacheln, befunde).kacheln[0].luecken).toEqual([
      'Erweiterung sehen fehlt, bei allen Rollen.',
    ]);
  });
});

describe('Hinweis „Kein Zugriff, hat aber noch Rechte“', () => {
  const zeile = (authId: number, dataId: number | null) => ({ authId, dataId, type: 'grant' });
  it('nur Rechte an unseren Ablagen – nicht „Modul sehen“, Kalender, fremde Ablagen oder „-- Alle --“', () => {
    const zeilen = [
      zeile(N.datenSehen, KAT.protokolle),
      zeile(N.datenSehen, 999),
      zeile(N.datenSehen, -1),
      zeile(N.modulSehen, null),
      zeile(N.kalenderSehen, 4),
      zeile(10119, null),
    ];
    expect(restRechte(ROLLE, zeilen, KAT, N)).toEqual([
      { rolle: ROLLE, authId: N.datenSehen, dataId: KAT.protokolle },
    ]);
    expect(
      restRechte(ROLLE, zeilen, { protokolle: null, mitarbeit: null, vorlagen: null }, N),
    ).toEqual([]);
  });
});

describe('Rechte-Tabelle der Anleitung', () => {
  const SPALTEN: Stufe[] = ['leitung', 'schreibtMit', 'mitglied'];
  const text = readFileSync(
    fileURLToPath(new URL('../../docs/betrieb/PROTOKOLLE.md', import.meta.url)),
    'utf8',
  );

  /** `Schlüssel | Wo` je Stufe, aus der Tabelle „Die Rechte je Stufe“. */
  function tabelle(): Record<string, string[]> {
    const abschnitt = text.split('### Die Rechte je Stufe')[1].split('\n**Vorlagen**')[0];
    const out: Record<string, string[]> = { leitung: [], schreibtMit: [], mitglied: [] };
    for (const zeile of abschnitt.split('\n')) {
      const z = zeile.split('|').map((x) => x.trim());
      const key = /^`(.+)`$/.exec(z[1] ?? '')?.[1];
      if (!key) continue;
      SPALTEN.forEach((s, i) => {
        if (z[3 + i] === '✓') out[s].push(`${key} | ${z[2]}`);
      });
    }
    return out;
  }

  it.each(SPALTEN)('%s: die Tabelle nennt genau, was die Prüfung verlangt', (stufe) => {
    const { punkte } = punkteAus([gruppe(stufe, { versteckt: true })], {
      kalenderName: () => 'Leitung',
    });
    const ablagen = gruppenAblagen({ id: 194, name: 'Technik' });
    const wo = (kuerzel: string | null) =>
      kuerzel === null
        ? 'Erweiterung'
        : kuerzel === ablagen.protokolle.kuerzel
          ? 'Protokolle'
          : kuerzel === ablagen.mitarbeit.kuerzel
            ? 'Mitarbeit'
            : 'Vorlagen';
    const fremdWo = (r: FremdesRecht) => (r.modul === 'churchcal' ? 'Kalender' : 'Gruppe');
    const soll = punkte.flatMap((p) =>
      p.art === 'rechte'
        ? p.rechte.map((r) =>
            istFremd(r)
              ? `${r.schluessel} | ${fremdWo(r)}`
              : `${DATEN_RECHT_SCHLUESSEL[r.recht]} | ${wo(r.kategorie)}`,
          )
        : [],
    );
    expect(tabelle()[stufe].sort()).toEqual(soll.sort());
  });
});

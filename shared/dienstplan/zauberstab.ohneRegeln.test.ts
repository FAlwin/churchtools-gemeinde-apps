import { describe, expect, it } from 'vitest';
import ERWARTET from './zauberstab.ohneRegeln.erwartet.json';
import { liste } from './personenliste.testutil';
import { antwortenFuerPlatz, type PersonenAntworten } from './personenAntworten';
import { leereListe, pauseSetzen } from './personenliste';
import { antwortBereinigt } from './verfuegbarkeit';
import { FRUEHER_ABGESAGT, type RohKandidat } from './werKann';
import {
  bewerte,
  vorschlagen,
  type Eingeplant,
  type FolgeLage,
  type ZauberPlatz,
  type ZielLage,
} from './zauberstab';
import { standardRegeln, type VorrangRegel, type VorrangStufe } from './zauberRegeln';
import { vorrangStufe } from './vorrang';

/**
 * **Der Zauberstab ohne Regeln rechnet wie vor Z1-1** (Alwin 15.12.2026: „ohne Einstellung exakt wie heute“). Die
 * Ergebnisse (`…erwartet.json`) wurden am 15.12.2026 gegen den **unveränderten** Code gerechnet und als Literale
 * festgehalten – ganze Objekte, nicht nur die Wahl. Sie dürfen sich nur ändern, wenn der Zauberstab selbst sich ändern
 * soll, nie durch eine neue Option.
 */
const roh = (id: number, vorname: string, o: Partial<RohKandidat> = {}): RohKandidat => ({
  person: {
    title: `${vorname} Test`,
    domainIdentifier: String(id),
    domainAttributes: { firstName: vorname, lastName: 'Test' },
  },
  score: 0,
  scoreHints: [],
  monthlyUtilization: {},
  absences: [],
  servicesOnSameDay: [],
  serviceGroupPreferences: null,
  ...o,
});
const ANNA = 1;
const BEN = 2;
const CLARA = 3;
const DORA = 4;
const MUSIK = 4;

const platz = (
  schluessel: string,
  tag: string,
  roh: RohKandidat[],
  o: Partial<ZauberPlatz> = {},
): ZauberPlatz => ({
  schluessel,
  terminId: Number(tag.replaceAll('-', '')),
  serviceId: 6,
  tag,
  schonDa: [],
  roh,
  ...o,
});

function antworten(terminId: number, tag: string) {
  const daten: PersonenAntworten = {
    jePerson: new Map([
      [ANNA, { [terminId]: antwortBereinigt({ a: 'vielleicht', tag }) }],
      [BEN, { [terminId]: antwortBereinigt({ a: 'ja', tag }) }],
      [CLARA, { [terminId]: antwortBereinigt({ a: 'ja', dienste: [9], tag }) }],
    ]),
    sichtbar: new Set([MUSIK]),
  };
  return (
    antwortenFuerPlatz(daten, {
      gruppeId: MUSIK,
      terminId,
      dienstId: 6,
      dienstName: (id) => (id === 9 ? 'Gesang' : undefined),
    }) ?? undefined
  );
}

interface Szenario {
  plaetze: ZauberPlatz[];
  eingeplant?: Eingeplant[];
  fest?: Map<string, number | null>;
}

/** Realistische Läufe – jeder mit mehreren Besonderheiten zugleich. */
const SZENARIEN: Record<string, () => Szenario> = {
  gleichstandUndMehrereTermine: () => ({
    plaetze: ['2026-11-01', '2026-11-08', '2026-11-15', '2026-12-06'].map((t, i) =>
      platz(`p${i}`, t, [
        roh(ANNA, 'Anna'),
        roh(BEN, 'Ben'),
        roh(CLARA, 'Clara'),
        roh(DORA, 'Dora'),
      ]),
    ),
  }),
  antwortenAn: () => {
    const tag = '2026-12-06';
    const k = [
      roh(ANNA, 'Anna', { score: 0 }),
      roh(BEN, 'Ben', { score: -40 }),
      roh(CLARA, 'Clara', { score: -5 }),
      roh(DORA, 'Dora', { score: -2 }),
    ];
    return {
      plaetze: [
        platz('a', tag, k, { terminId: 20, antworten: antworten(20, tag) }),
        platz('b', '2026-12-13', k, { terminId: 21, antworten: antworten(21, '2026-12-13') }),
      ],
    };
  },
  antwortenAus: () => {
    const k = [roh(ANNA, 'Anna', { score: 0 }), roh(BEN, 'Ben', { score: -40 })];
    return { plaetze: [platz('a', '2026-12-06', k), platz('b', '2026-12-13', k)] };
  },
  pauseUndAbwesend: () => {
    const k = [
      roh(ANNA, 'Anna', { score: 0 }),
      roh(BEN, 'Ben', {
        score: -1000,
        scoreHints: [{ score: -1000, reason: 'absence', nameTranslated: 'Abwesend' }],
        absences: [{ absenceReason: { nameTranslated: 'Urlaub' } }],
      }),
      roh(CLARA, 'Clara', { score: -20 }),
    ];
    const pause = liste(pauseSetzen(leereListe(), ANNA, { bis: '2026-12-10' }));
    return {
      plaetze: [
        platz('a', '2026-12-06', k, { personenliste: pause }),
        platz('b', '2026-12-13', k, { personenliste: pause }),
      ],
    };
  },
  entwuerfeFestUndMonat: () => {
    const hoechstens2 = (id: number, name: string, n: number) =>
      roh(id, name, {
        serviceGroupPreferences: { maxPerMonth: 2 },
        monthlyUtilization: { '2026-11': n },
        score: -2,
      });
    const k = [hoechstens2(ANNA, 'Anna', 1), hoechstens2(BEN, 'Ben', 0), roh(CLARA, 'Clara')];
    return {
      plaetze: [
        platz('n1', '2026-11-01', k),
        platz('n2', '2026-11-08', k),
        platz('n3', '2026-11-15', k),
        platz('n4', '2026-11-22', k),
        platz('n5', '2026-11-22', k, { terminId: 99, schonDa: [CLARA] }),
      ],
      eingeplant: [
        { personId: ANNA, tag: '2026-11-15' },
        { personId: CLARA, tag: '2026-10-25' },
      ],
      fest: new Map<string, number | null>([
        ['n2', BEN],
        ['n4', null],
      ]),
    };
  },
  frueherAbgesagtUndAmTag: () => {
    const k = [
      roh(ANNA, 'Anna', {
        score: -500,
        scoreHints: [{ score: -500, reason: FRUEHER_ABGESAGT }],
      }),
      roh(BEN, 'Ben', {
        score: -250,
        scoreHints: [{ score: -250, reason: 'service.same-day', nameTranslated: 'Heute schon' }],
      }),
      roh(CLARA, 'Clara', {
        score: -10,
        scoreHints: [{ score: -10, reason: 'last.service.near', nameTranslated: 'Zuletzt' }],
      }),
    ];
    return {
      plaetze: [
        platz('a', '2026-10-25', k, { terminId: 9 }),
        platz('b', '2026-10-25', k, { terminId: 11 }),
      ],
      eingeplant: [{ personId: CLARA, tag: '2026-10-18' }],
    };
  },
};

/** Der ganze Lauf eines Szenarios als reine Daten: Wahl je Platz und die volle Bewertung je Platz. */
export function ergebnisVon(
  name: string,
  ziel?: ZielLage,
  folge?: FolgeLage,
  vorrang?: (platz: ZauberPlatz) => VorrangStufe,
) {
  const s = SZENARIEN[name]();
  const opt = { ...(ziel ? { ziel } : {}), ...(folge ? { folge } : {}) };
  const vor = vorschlagen(s.plaetze, {
    eingeplant: s.eingeplant,
    fest: s.fest,
    ...opt,
    ...(vorrang ? { vorrang } : {}),
  });
  return {
    vorschlag: [...vor.entries()],
    bewertet: Object.fromEntries(
      s.plaetze.map((p) => [p.schluessel, bewerte(p, s.eingeplant ?? [], opt)]),
    ),
  };
}

describe('Zauberstab ohne Regeln – unverändert (Z1-1)', () => {
  /** (b) Standard-Regel (`an: false`) mit einer Zählgrundlage. */
  const standardLage: ZielLage = {
    regel: standardRegeln().ziel,
    basis: [],
    vollstaendig: () => true,
  };
  /** (c) Gespeicherte Werte (Gruppe 2/5, Abweichungen, Basis-Einsätze), aber `an: false`. */
  const gespeichertAus: ZielLage = {
    regel: {
      an: false,
      monate: 1,
      zaehlen: 'dienst',
      min: 2,
      max: 5,
      personen: { [ANNA]: [3, 3], [BEN]: [null, 0] },
    },
    basis: [
      { personId: ANNA, tag: '2026-11-01', ort: 'x|1|-' },
      { personId: ANNA, tag: '2026-11-02', ort: 'x|2|-' },
      { personId: ANNA, tag: '2026-11-03', ort: 'x|3|-' },
      { personId: BEN, tag: '2026-12-01', ort: 'y|1|-' },
      { personId: CLARA, tag: '2026-12-02', ort: 'y|2|-' },
    ],
    vollstaendig: () => true,
  };
  /** (d) Wie (c), aber die Zählung ist unvollständig – auch dann hat nichts Wirkung. */
  const unvollstaendig: ZielLage = { ...gespeichertAus, vollstaendig: () => false };

  for (const name of Object.keys(SZENARIEN)) {
    it(`${name}: ohne ziel-Option`, () => {
      expect(ergebnisVon(name)).toEqual((ERWARTET as Record<string, unknown>)[name]);
    });
    it(`${name}: Standard-Regel (an: false)`, () => {
      expect(ergebnisVon(name, standardLage)).toEqual((ERWARTET as Record<string, unknown>)[name]);
    });
    it(`${name}: gespeicherte Werte, aber an: false`, () => {
      expect(ergebnisVon(name, gespeichertAus)).toEqual(
        (ERWARTET as Record<string, unknown>)[name],
      );
    });
    it(`${name}: an: true, aber Zählung unvollständig – ebenfalls ohne Wirkung (nur die Anzeige-Zahl fehlt)`, () => {
      const r = ergebnisVon(name, {
        ...unvollstaendig,
        regel: { ...unvollstaendig.regel, an: true },
      });
      const ohneZiel = JSON.parse(
        JSON.stringify(r, (k, v) => (k === 'ziel' ? undefined : v)),
      ) as unknown;
      expect(ohneZiel).toEqual((ERWARTET as Record<string, unknown>)[name]);
    });
  }

  describe('Nicht zu oft hintereinander (Z1-2): aus oder unvollständig = wie ohne Regel', () => {
    /** Viele Einsätze für alle vier Personen an allen Tagen der Szenarien – wäre die Regel an, schlösse sie fast alle aus. */
    const tage = [
      '2026-10-25',
      '2026-11-01',
      '2026-11-08',
      '2026-11-15',
      '2026-11-22',
      '2026-12-06',
      '2026-12-13',
    ];
    const basis = [ANNA, BEN, CLARA, DORA].flatMap((personId) =>
      tage.map((tag) => ({ personId, tag, ort: `${tag}|6|${personId}` })),
    );
    const folge = (o: Partial<FolgeLage['regel']>, vollstaendig = true): FolgeLage => ({
      regel: { an: false, max: 1, ...o },
      basis,
      sicht: () => ({ vollstaendig, diensttage: tage, davorEnde: true, danachEnde: true }),
    });
    for (const name of Object.keys(SZENARIEN)) {
      it(`${name}: Folge aus (mit Einsätzen und max 1)`, () => {
        expect(ergebnisVon(name, undefined, folge({ an: false }))).toEqual(
          (ERWARTET as Record<string, unknown>)[name],
        );
      });
      it(`${name}: Folge an, aber nicht vollständig bekannt – ohne Wirkung (nur die Anzeige-Angabe fehlt)`, () => {
        const r = ergebnisVon(name, undefined, folge({ an: true }, false));
        const ohneFolge = JSON.parse(
          JSON.stringify(r, (k, v) => (k === 'folge' ? undefined : v)),
        ) as unknown;
        expect(ohneFolge).toEqual((ERWARTET as Record<string, unknown>)[name]);
      });
    }
    it('Gegenprobe-Schutz: Folge an und vollständig ändert das Ergebnis (der Test kann fehlschlagen)', () => {
      const viele = Object.keys(SZENARIEN).filter(
        (n) =>
          JSON.stringify(ergebnisVon(n, undefined, folge({ an: true }))) !==
          JSON.stringify(ergebnisVon(n)),
      );
      expect(viele.length).toBeGreaterThan(0);
    });
  });

  it('Gegenprobe-Schutz: an: true mit Zählung ändert das Ergebnis (der Test kann fehlschlagen)', () => {
    const an: ZielLage = { ...gespeichertAus, regel: { ...gespeichertAus.regel, an: true } };
    const viele = Object.keys(SZENARIEN).filter(
      (n) => JSON.stringify(ergebnisVon(n, an)) !== JSON.stringify(ergebnisVon(n)),
    );
    expect(viele.length).toBeGreaterThan(0);
  });
});

describe('Wichtige Termine zuerst (Z1-3): aus = wie bisher', () => {
  /** Eine ausgeschaltete Regel mit Wörtern und Wahlen für ALLE Termine der Szenarien – sie darf nichts bewirken. */
  const aus: VorrangRegel = {
    an: false,
    woerter: ['Gottesdienst', 'Weihnachten'],
    termine: {},
  };
  const stufeVon = (regel: VorrangRegel) => (p: ZauberPlatz) =>
    vorrangStufe(regel, { id: p.terminId, name: 'Gottesdienst Weihnachten' });
  const mitWahlen = (an: boolean): VorrangRegel => ({
    an,
    woerter: aus.woerter,
    termine: Object.fromEntries(
      Object.keys(SZENARIEN).flatMap((n) =>
        SZENARIEN[n]().plaetze.map((p) => [String(p.terminId), [p.tag, 'spaeter']] as const),
      ),
    ),
  });

  for (const name of Object.keys(SZENARIEN)) {
    it(`${name}: Regel aus (Wörter und Wahlen vorhanden) rechnet wie ohne die Option`, () => {
      expect(ergebnisVon(name, undefined, undefined, stufeVon(mitWahlen(false)))).toEqual(
        (ERWARTET as Record<string, unknown>)[name],
      );
    });
    it(`${name}: alle Termine „normal“ ändert nichts (stabile Reihenfolge)`, () => {
      expect(ergebnisVon(name, undefined, undefined, () => 'normal')).toEqual(
        (ERWARTET as Record<string, unknown>)[name],
      );
    });
  }

  it('Gegenprobe-Schutz: dieselben Wahlen bei eingeschalteter Regel ändern etwas (der Test kann fehlschlagen)', () => {
    // Alle „später“ ändert die Reihenfolge nicht (alle gleich) – darum: der erste Termin „zuerst“, alle anderen normal.
    const ersterZuerst = (p: ZauberPlatz) =>
      p.tag >= '2026-11-15' ? ('zuerst' as const) : ('normal' as const);
    const geaendert = Object.keys(SZENARIEN).filter(
      (n) =>
        JSON.stringify(ergebnisVon(n, undefined, undefined, ersterZuerst)) !==
        JSON.stringify(ergebnisVon(n)),
    );
    expect(geaendert.length).toBeGreaterThan(0);
  });
});

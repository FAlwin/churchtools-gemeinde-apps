/**
 * **Was eine eingerichtete Gruppe haben muss** (Bauplan ER-7, „Soll je Gruppe“) – als Punkte für den gemeinsamen Kern
 * `@shared/ct/einrichtung` und als eine Kachel je Gruppe. Hier stehen nur Daten und Regeln; gelesen wird in
 * `protokolle/src/einrichtungPruefen.ts`.
 *
 * **Die Rechte stehen nur in `sollRechte`** (`./einrichten`) und werden hier daraus abgeleitet (`rechteDerRolle`). Die
 * Tabelle der Anleitung (`docs/betrieb/PROTOKOLLE.md`) prüft `einrichtungSoll.test.ts` dagegen.
 *
 * **Nur prüfen:** Behoben wird in „Gruppe einrichten“ – das entzieht auch, der gemeinsame Kern verspricht „entzieht nie“.
 * Die eigenen Punkte sind darum `vonHand`.
 */
import type { Befund, FremdesRecht, JedesRecht, Punkt, RechtSoll } from '../ct/einrichtung';
import { entzogenSatz, rechtText } from '../ct/einrichtung';
import type { KachelAngabe } from '../ct/einrichtungKacheln';
import { GruppenartFehler } from '../ct/gruppenart';
import type { KategorieAngabe } from '../ct/modulDaten';
import {
  rechteAus,
  type DatenRechteNummern,
  type GruppenRolle,
  type Recht,
} from '../ct/rollenRechte';
import {
  GRUPPENTREFFEN_DURCHFUEHREN,
  GRUPPENTREFFEN_PFLEGEN,
  sollRechte,
  verwaltetVon,
  VERSTECKTE_GRUPPE_SEHEN,
  type GruppenEinstellung,
  type RechteNummern,
  type Stufe,
} from './einrichten';
import { kategorieName } from './gruppen';
import { KUERZEL_VORLAGEN, kuerzelMitarbeit, kuerzelProtokolle } from './speicher';

// ── Die Ablagen ────────────────────────────────────────────────────────────────────────────────────────────────

const BESCHREIBUNG = 'Angelegt von der Erweiterung „Protokolle“.';

/** Die zwei Ablagen einer Gruppe, wie „Gruppe einrichten“ sie anlegt. */
export const gruppenAblagen = (g: {
  id: number;
  name: string;
}): { protokolle: KategorieAngabe; mitarbeit: KategorieAngabe } => ({
  protokolle: {
    kuerzel: kuerzelProtokolle(g.id),
    name: kategorieName('Protokolle', g.name),
    beschreibung: BESCHREIBUNG,
  },
  mitarbeit: {
    kuerzel: kuerzelMitarbeit(g.id),
    name: kategorieName('Mitarbeit', g.name),
    beschreibung: BESCHREIBUNG,
  },
});

export const VORLAGEN_ABLAGE: KategorieAngabe = {
  kuerzel: KUERZEL_VORLAGEN,
  name: 'Vorlagen',
  beschreibung: BESCHREIBUNG,
};

// ── Die Rechte, abgeleitet aus `sollRechte` ────────────────────────────────────────────────────────────────────

/** Platzhalter, mit denen `sollRechte` gefragt wird – negativ, damit nichts mit festen Nummern zusammenfällt. */
const PLATZHALTER: RechteNummern = {
  modulSehen: -1,
  kategorieSehen: -2,
  datenSehen: -3,
  datenAnlegen: -4,
  datenAendern: -5,
  datenLoeschen: -6,
  kalenderSehen: -7,
  kalenderBearbeiten: -8,
};
const KATEGORIEN = { protokolle: -11, mitarbeit: -12, vorlagen: -13 };

const KALENDER = {
  [PLATZHALTER.kalenderSehen]: { schluessel: 'view category', text: 'ansehen' },
  [PLATZHALTER.kalenderBearbeiten]: { schluessel: 'edit category', text: 'bearbeiten' },
};

/** Die gruppeninternen Rechte. Ob `scope=internal` sie nennt, ist ungemessen – dann ist der Punkt „nicht prüfbar“. */
const GRUPPENRECHTE: Record<number, { schluessel: string; text: string }> = {
  [VERSTECKTE_GRUPPE_SEHEN]: { schluessel: '+see hidden group', text: 'Versteckte Gruppe sehen' },
  [GRUPPENTREFFEN_DURCHFUEHREN]: {
    schluessel: '+do group meeting',
    text: 'Gruppentreffen durchführen',
  },
  [GRUPPENTREFFEN_PFLEGEN]: { schluessel: '+admin meetings', text: 'Gruppentreffen pflegen' },
};

export interface RollenRechteSoll {
  /** Am eigenen Modul und seinen Ablagen. */
  daten: RechtSoll[];
  kalender: FremdesRecht[];
  /** In der Gruppe der Rolle – je Recht ein eigener Punkt, damit ein unbekanntes die anderen nicht verdeckt. */
  gruppe: { authId: number; recht: FremdesRecht }[];
}

/** **Was eine Rolle mit dieser Stufe haben muss** – `sollRechte`, in Punkte-Sprache übersetzt. */
export function rechteDerRolle(
  stufe: Stufe,
  g: {
    id: number;
    name: string;
    versteckt: boolean;
    kalender: number | null;
    kalenderName: string;
  },
): RollenRechteSoll {
  const ablagen = gruppenAblagen(g);
  const kuerzel = new Map<number, string>([
    [KATEGORIEN.protokolle, ablagen.protokolle.kuerzel],
    [KATEGORIEN.mitarbeit, ablagen.mitarbeit.kuerzel],
    [KATEGORIEN.vorlagen, VORLAGEN_ABLAGE.kuerzel],
  ]);
  const datenRecht = new Map(
    (Object.keys(PLATZHALTER) as (keyof RechteNummern)[])
      .filter((k) => !k.startsWith('kalender'))
      .map((k) => [PLATZHALTER[k], k as keyof DatenRechteNummern]),
  );
  const soll: RollenRechteSoll = { daten: [], kalender: [], gruppe: [] };
  const einrichtung = {
    rollen: [{ rolle: 1, stufe }],
    kategorien: KATEGORIEN,
    kalender: g.kalender,
    versteckt: g.versteckt,
  };
  for (const { authId, dataId } of sollRechte(einrichtung, PLATZHALTER)) {
    const daten = datenRecht.get(authId);
    const kal = KALENDER[authId];
    const intern = GRUPPENRECHTE[authId];
    if (daten)
      soll.daten.push({
        recht: daten,
        kategorie: dataId === null ? null : (kuerzel.get(dataId) ?? null),
      });
    else if (kal)
      soll.kalender.push({
        modul: 'churchcal',
        schluessel: kal.schluessel,
        text: `Kalender „${g.kalenderName}“ ${kal.text}`,
        dataId,
      });
    else if (intern)
      soll.gruppe.push({
        authId,
        recht: { modul: 'churchdb', ...intern, dataId: null, gruppenrecht: true },
      });
    // Ein neues Recht in `sollRechte` darf hier nicht still wegfallen.
    else throw new Error(`Recht ${authId} aus „sollRechte“ ist der Prüfung unbekannt.`);
  }
  return soll;
}

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

export type GruppenLage =
  /** Die Gruppe ließ sich nicht lesen. */
  | { lesbar: false }
  | {
      lesbar: true;
      versteckt: boolean;
      /** Die aktiven Rollen, wie ChurchTools sie jetzt nennt. */
      rollen: readonly GruppenRolle[];
      /** `null`: keine lesbare gespeichert · `'unklar'`: die Ablage dazu ist vielleicht nur unsichtbar. */
      einstellung: GruppenEinstellung | null | 'unklar';
    };

export interface PruefGruppe {
  id: number;
  name: string;
  lage: GruppenLage;
}

/** Was nur der Leser holen kann. */
export interface PruefUmfeld {
  kalenderName(id: number): string | null;
}

interface Zusatz {
  /** Der Satz zu einem eigenen oder Ablage-Punkt, der fehlt. */
  satz?: string;
  wer?: { kreis: string; alle: string; einer: string };
}

export interface GruppenPunkte {
  punkte: Punkt[];
  kacheln: KachelAngabe;
}

const nichtPruefbar = (was: string): GruppenartFehler =>
  new GruppenartFehler('unlesbar', `${was} ließ sich nicht prüfen.`, was);

export const kachelId = (gruppe: number): string => `g${gruppe}`;

export function punkteAus(gruppen: readonly PruefGruppe[], umfeld: PruefUmfeld): GruppenPunkte {
  const punkte: Punkt[] = [];
  const zusatz = new Map<string, Zusatz>();
  const ablagen: KategorieAngabe[] = [VORLAGEN_ABLAGE];

  const ablage = (id: string, k: KategorieAngabe): void => {
    punkte.push({ art: 'ablage', id, titel: `Ablage „${k.name}“`, kategorie: k });
    zusatz.set(id, { satz: `Die Ablage „${k.name}“ fehlt` });
  };
  /** Nur prüfen. `stimmt` wirft, wenn es sich nicht sagen lässt. */
  const nurPruefen = (id: string, titel: string, satz: string, stimmt: () => boolean): void => {
    punkte.push({
      art: 'eigen',
      id,
      titel,
      zeilen: [titel],
      vonHand: true,
      // Über `then`, damit ein Wurf als abgelehntes Versprechen ankommt.
      stimmt: () => Promise.resolve().then(stimmt),
      tun: async () => {},
    });
    zusatz.set(id, { satz });
  };

  for (const g of gruppen) {
    const pre = kachelId(g.id);
    const eigene = gruppenAblagen(g);
    ablagen.push(eigene.protokolle, eigene.mitarbeit);
    ablage(`${pre}:ablage:protokolle`, eigene.protokolle);
    ablage(`${pre}:ablage:mitarbeit`, eigene.mitarbeit);
    const lage = g.lage;
    if (!lage.lesbar) {
      nurPruefen(`${pre}:lesen`, `Gruppe „${g.name}“`, `„${g.name}“ ließ sich nicht lesen`, () => {
        throw nichtPruefbar(`Die Gruppe „${g.name}“`);
      });
      continue;
    }
    const e = lage.einstellung;
    nurPruefen(
      `${pre}:einstellung`,
      `Einstellung von „${g.name}“`,
      `Die Einstellung von „${g.name}“ ist nicht gespeichert oder nicht lesbar`,
      () => {
        if (e === 'unklar') throw nichtPruefbar(`Die Einstellung von „${g.name}“`);
        return e !== null;
      },
    );
    if (e === null || e === 'unklar') continue;

    const kalenderName = e.kalender === null ? null : umfeld.kalenderName(e.kalender);
    if (e.kalender !== null)
      nurPruefen(
        `${pre}:kalender`,
        `Kalender von „${g.name}“`,
        `Der Kalender von „${g.name}“ fehlt`,
        () => {
          // Nicht in der Liste heißt nicht „gelöscht“ – er kann auch nur unsichtbar sein.
          if (kalenderName === null) throw nichtPruefbar(`Der Kalender von „${g.name}“`);
          return true;
        },
      );

    const ohne = lage.rollen.filter((r) => !e.rollen.some((x) => x.rolle === r.id));
    const namen = ohne.map((r) => `„${r.name}“`).join(', ');
    nurPruefen(
      `${pre}:rollen`,
      `Rollen in „${g.name}“`,
      `In „${g.name}“ ${ohne.length === 1 ? 'hat die Rolle' : 'haben die Rollen'} ${namen} noch keine Stufe`,
      () => ohne.length === 0,
    );

    for (const { rolle, stufe } of e.rollen) {
      const r = lage.rollen.find((x) => x.id === rolle);
      if (!r) continue;
      const soll = rechteDerRolle(stufe, {
        id: g.id,
        name: g.name,
        versteckt: lage.versteckt,
        kalender: e.kalender,
        kalenderName: kalenderName ?? `Kalender ${e.kalender}`,
      });
      const rechte = (art: string, liste: readonly JedesRecht[]): void => {
        if (!liste.length) return;
        const id = `${pre}:rolle:${rolle}:${art}`;
        punkte.push({
          art: 'rechte',
          id,
          titel: `Rechte für „${r.name}“ in „${g.name}“`,
          ziel: { art: 'group_role', id: rolle },
          gruppe: g.id,
          rechte: liste,
        });
        zusatz.set(id, {
          wer: {
            kreis: `${pre}:${art}`,
            alle: 'bei allen Rollen',
            einer: `„${r.name}“ (${g.name})`,
          },
        });
      };
      rechte('daten', soll.daten);
      rechte('kalender', soll.kalender);
      for (const x of soll.gruppe) rechte(`gruppe${x.authId}`, [x.recht]);
    }
  }
  if (gruppen.length) ablage('vorlagen', VORLAGEN_ABLAGE);

  const luecken = (b: Befund): string[] => {
    if (b.stand.art !== 'fehlt') return [];
    const satz = zusatz.get(b.punkt.id)?.satz;
    if (satz) return [satz];
    const fehlt = b.stand.rechte.map((r) => `${rechtText(r, ablagen)} fehlt`);
    return b.stand.entzogen?.length
      ? [...fehlt, entzogenSatz(b, ablagen).replace(/\.$/, '')]
      : fehlt;
  };

  return {
    punkte,
    kacheln: {
      einheit: { eine: 'Gruppe', viele: 'Gruppen' },
      liste: gruppen.map((g) => ({ id: kachelId(g.id), titel: g.name })),
      zu: (punktId) => {
        const m = /^(g\d+):/.exec(punktId);
        return m ? [m[1]] : [];
      },
      luecken,
      wer: (p) => zusatz.get(p.id)?.wer ?? null,
      danach: 'Die Gruppen können mit den Protokollen arbeiten.',
    },
  };
}

// ── Hinweis ohne Urteil ────────────────────────────────────────────────────────────────────────────────────────

/** Platzhalter für eine Ablage, die es nicht gibt – nicht `-1`, das heißt in ChurchTools „-- Alle --“. */
const KEINE_ABLAGE = -99;

/**
 * **„Kein Zugriff, hat aber noch Rechte“** an unseren Ablagen (`verwaltetVon`, ohne die Merkliste `vergeben` – die
 * darf die Leitung beschreiben, und es geht nur um die Ablagen). `zeilen` = `GET /permissions/group_role/{rolle}`.
 */
export function restRechte(
  rolle: number,
  zeilen: readonly unknown[],
  kategorien: { protokolle: number | null; mitarbeit: number | null; vorlagen: number | null },
  nummern: DatenRechteNummern,
): Recht[] {
  return rechteAus(rolle, zeilen).filter(
    verwaltetVon(
      {
        kategorien: {
          protokolle: kategorien.protokolle ?? KEINE_ABLAGE,
          mitarbeit: kategorien.mitarbeit ?? KEINE_ABLAGE,
          vorlagen: kategorien.vorlagen ?? KEINE_ABLAGE,
        },
      },
      { ...nummern, kalenderSehen: KEINE_ABLAGE, kalenderBearbeiten: KEINE_ABLAGE },
    ),
  );
}

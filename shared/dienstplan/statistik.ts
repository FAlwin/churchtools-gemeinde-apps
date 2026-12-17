/**
 * **Die Statistik unter der „Auswertung“** (Z6-2b, Entwurf `z6-2-statistik.html`, Alwin 16.12.2026): Plätze je Monat, offene bzw.
 * leer gebliebene Plätze je Dienst oder Gruppe und die Verteilung der Einsätze auf die Personen. Nur Rechnen – nichts davon ist
 * eine neue Regel und nichts wird neu geladen:
 *
 * - **Plätze** kommen aus `plaetzeStand` (also `platzGiltFrei`) – dieselbe Zahl wie „N frei“ in Matrix und „Personen“. Entwürfe
 *   zählen über `entwurfSucheAbHeute`: An einem vergangenen Termin gilt nur ChurchTools, genau wie bei den Einsätzen je Person.
 *   Ein Platz mit „Namen verbergen“ ist besetzt, hat aber keine Person – „besetzt“ kann also größer sein als die Einsätze der Liste.
 * - **Personen** kommen aus dem Ergebnis von `auswertung()` (`anzahl`, `ruht`) – keine zweite Zählung. „Je Tag nur einmal zählen“
 *   wirkt deshalb nur hier; ein Platz bleibt ein Platz.
 * - **Abgesagte Termine** zählen nicht (wie in `auswertung`); Gruppen- und Dienstfilter gelten über `gruppen`/`spalten`.
 * - **Rückblick** (`kommende === 0`): jeder Termin zählt, „frei“ heißt dort „leer geblieben“. Sonst zählen die offenen Plätze je
 *   Dienst nur kommende Termine (heute mit) – ein Platz in der Vergangenheit lässt sich nicht mehr besetzen. Die Monatssäulen zeigen
 *   immer alles.
 */
import { letzterTag } from '../ct/datum';
import type { Auswertung } from './auswertung';
import { gruppenName, gruppenSchluessel, type Plan, type PlanGruppe } from './plan';
import {
  entwurfSucheAbHeute,
  platzGiltFrei,
  plaetzeStand,
  type EntwurfSuche,
} from './platzNachEntwurf';
import {
  engeTermine,
  rueckmeldungen,
  type EngeTermine,
  type Koennen,
  type Rueckmeldungen,
} from './statistikTermine';

/** Besetzte und freie Plätze eines Monats – nur, was im Zeitraum liegt. */
export interface MonatPlaetze {
  /** `YYYY-MM` */
  monat: string;
  besetzt: number;
  frei: number;
  /** Davon besetzt erst durch einen gültigen Entwurf. */
  entwuerfeBesetzt: number;
  /** Davon frei erst durch einen gültigen Entwurf („Zurückziehen“). */
  entwuerfeFrei: number;
  /** Der Zeitraum beginnt erst an diesem Tag des Monats („Dezember ab 16.“) – sonst fehlt das Feld. */
  abTag?: number;
  /** Der Zeitraum endet schon an diesem Tag des Monats („März bis 16.“) – sonst fehlt das Feld. */
  bisTag?: number;
}

export interface DienstPlaetze {
  schluessel: string;
  name: string;
  besetzt: number;
  frei: number;
}

/** Eine Stufe der Verteilung: so viele Personen sind `von` bis `bis` Mal dran (`von === bis`: genau so oft). */
export interface VerteilungStufe {
  von: number;
  bis: number;
  personen: { schluessel: string; name: string }[];
}

export interface Verteilung {
  /** 0× steht immer für sich und immer zuerst. */
  stufen: VerteilungStufe[];
  /** Ohne Ruhende („Pausierte“), die nicht eingeteilt sind. */
  personen: number;
  /** Die Summe der Einsätze (bzw. Diensttage) über diese Personen. */
  summe: number;
  /** Wie viel das am meisten eingeteilte Drittel trägt – `null` ohne Einsätze. */
  drittel: { personen: number; prozent: number } | null;
}

export interface Statistik {
  /** Wie `auswertung`: kein kommender Termin im Zeitraum. */
  rueckblick: boolean;
  /** Vergangenes und Kommendes im selben Zeitraum (laufender Monat) – nur dann stehen „frei“ und „leer geblieben“ zusammen. */
  gemischt: boolean;
  /** Je Monat mit mindestens einem Termin, aufsteigend. */
  monate: MonatPlaetze[];
  /** Über alle Monate. */
  plaetze: { besetzt: number; frei: number };
  dienste: {
    /** Je Dienst – bei „Alle Gruppen zusammen“ je Gruppe. */
    je: 'dienst' | 'gruppe';
    /** Nach freien Plätzen absteigend, bei Gleichstand in der Reihenfolge der Matrix. */
    zeilen: DienstPlaetze[];
    besetzt: number;
    frei: number;
    /** Nur kommende Termine – im Rückblick alle. */
    nurKommende: boolean;
  };
  /** `null`, wo die Personenzahlen nicht stimmen können (Mitglieder nicht geladen). */
  verteilung: Verteilung | null;
  /** Nur bei kommenden Terminen (im Rückblick `null`: ChurchTools behält alte Antworten nicht). */
  enge: EngeTermine | null;
  /** Nur bei kommenden Terminen mit verlässlichen Antworten bzw. Abwesenheiten, sonst `null`. */
  rueckmeldungen: Rueckmeldungen | null;
}

/** Die Stufen ab 9 Einsätzen: so breit ist eine Stufe, damit es höchstens sechs Säulen neben der 0× werden. */
const BREITEN = [2, 3, 5, 10, 20, 50, 100, 200, 500];

/** Wie breit eine Stufe ist: bis 8 Einsätze je eine Säule, darüber in Stufen (2, 3, 5, 10 …). */
export function stufenBreite(meiste: number): number {
  if (meiste <= 8) return 1;
  return BREITEN.find((b) => meiste / b <= 6) ?? 1000;
}

/** Die Stufen der Verteilung für Personen mit diesen Einsatzzahlen – 0× zuerst, dann `1…b`, `b+1…2b` … bis zur größten Zahl. */
export function stufenFuer(meiste: number): { von: number; bis: number }[] {
  const b = stufenBreite(meiste);
  const stufen = [{ von: 0, bis: 0 }];
  for (let von = 1; von <= meiste; von += b)
    stufen.push({ von, bis: Math.min(meiste, von + b - 1) });
  return stufen;
}

function verteilungAus(a: Auswertung): Verteilung {
  const personen = a.personen.filter((p) => !p.ruht);
  const meiste = Math.max(0, ...personen.map((p) => p.anzahl));
  const summe = personen.reduce((n, p) => n + p.anzahl, 0);
  const stufen = stufenFuer(meiste).map(({ von, bis }) => ({
    von,
    bis,
    personen: personen
      .filter((p) => p.anzahl >= von && p.anzahl <= bis)
      .map((p) => ({ schluessel: p.schluessel, name: p.name })),
  }));
  // Das am meisten eingeteilte Drittel (gerundet, mindestens eine Person). Bei Gleichstand an der Grenze entscheidet die
  // Reihenfolge der Liste (alphabetisch) – die Summe ändert das nicht.
  // Dran sind aber nie mehr, als wirklich eingeteilt sind: Bei einem Einsatz unter acht Personen gehen 100 % an EINE Person, nicht an 3.
  const eingeteilt = personen.filter((p) => p.anzahl > 0).length;
  const anzahlDrittel = Math.min(Math.max(1, Math.round(personen.length / 3)), eingeteilt);
  const oben = [...personen].sort((x, y) => y.anzahl - x.anzahl).slice(0, anzahlDrittel);
  const obenSumme = oben.reduce((n, p) => n + p.anzahl, 0);
  return {
    stufen,
    personen: personen.length,
    summe,
    drittel:
      summe > 0 && personen.length > 0
        ? { personen: anzahlDrittel, prozent: Math.round((obenSumme / summe) * 100) }
        : null,
  };
}

/** `abTag`/`bisTag` je Monat – nur, wenn der Zeitraum selbst den Monat anschneidet (und alle Termine in ihm liegen). */
function raender(
  monat: string,
  grenzen: { von: string; bis: string } | null | undefined,
): Pick<MonatPlaetze, 'abTag' | 'bisTag'> {
  if (!grenzen) return {};
  const ab = grenzen.von.slice(0, 7) === monat && grenzen.von.slice(8) !== '01';
  const bis = grenzen.bis.slice(0, 7) === monat && grenzen.bis !== letzterTag(monat);
  return {
    ...(ab ? { abTag: Number(grenzen.von.slice(8)) } : {}),
    ...(bis ? { bisTag: Number(grenzen.bis.slice(8)) } : {}),
  };
}

export function statistik(o: {
  plan: Plan;
  /** Indizes der gezeigten Spalten in `plan.spalten` – dieselben wie bei `auswertung`. */
  spalten: readonly number[];
  /** Die ausgewertete Gruppe (nur ihre gezeigten Dienste) – oder alle gezeigten, dann mit `alle`. */
  gruppen: readonly PlanGruppe[];
  alle: boolean;
  heute: string;
  /** Das Ergebnis von `auswertung()` für genau diese Auswahl. */
  auswertung: Auswertung;
  /** Entwürfe mitzählen (wie bei `auswertung`); ohne zählt nur ChurchTools. */
  entwurf?: EntwurfSuche;
  /** Erster und letzter Tag des gewählten Zeitraums – für „Dezember ab 16.“; ohne keine Randhinweise. */
  grenzen?: { von: string; bis: string } | null;
  /** Sind alle Mitglieder der gezeigten Gruppen geladen? Sonst fehlen in der Verteilung die, die nie dran sind. */
  personenVollstaendig: boolean;
  /**
   * Stimmen die Antworten bzw. Abwesenheiten, die `auswertung` zeigt (Z6-1b: geladen, sichtbar, kein Fehler)? Nur dann gibt es
   * die Karte „Rückmeldungen“.
   */
  rueckmeldungenOk?: boolean;
  /**
   * Alles, was „könnte noch“ braucht – **nur übergeben**, wenn Mitglieder, Abwesenheiten und (bei Ja/Vielleicht) Antworten
   * vollständig und sichtbar sind. Ohne entfallen „könnten“ und „Zu wenig Leute“.
   */
  koennen?: Koennen | null;
}): Statistik {
  const { plan, gruppen, auswertung: a } = o;
  const spalten = o.spalten.filter((i) => !plan.spalten[i].abgesagt);
  const suche = entwurfSucheAbHeute(o.entwurf, plan.spalten, o.heute);
  const rueckblick = a.kommende === 0;

  // Liegt ein Termin außerhalb des gewählten Zeitraums (＋ nimmt Veranstaltungen dazu), sagen die Ränder nichts Wahres.
  const grenzen =
    o.grenzen &&
    spalten.every(
      (i) => plan.spalten[i].tag >= o.grenzen!.von && plan.spalten[i].tag <= o.grenzen!.bis,
    )
      ? o.grenzen
      : null;

  const monate = new Map<string, MonatPlaetze>();
  for (const i of spalten) {
    const monat = plan.spalten[i].tag.slice(0, 7);
    if (!monate.has(monat))
      monate.set(monat, {
        monat,
        besetzt: 0,
        frei: 0,
        entwuerfeBesetzt: 0,
        entwuerfeFrei: 0,
        ...raender(monat, grenzen),
      });
  }

  const dienste = new Map<string, DienstPlaetze>();
  const jeGruppe = o.alle;
  const nurKommende = !rueckblick;
  for (const g of gruppen) {
    for (const z of g.zeilen) {
      const schluessel = jeGruppe ? gruppenSchluessel(g) : `d${z.dienst.id}`;
      for (const i of spalten) {
        const zelle = z.zellen[i];
        if (zelle === null || zelle === undefined) continue;
        const tag = plan.spalten[i].tag;
        const eintrag = monate.get(tag.slice(0, 7))!;
        // Besetzt/frei: dieselbe Zahl wie „N frei“ in Matrix und „Personen“ (`plaetzeStand`, keine zweite Rechnung).
        const stand = plaetzeStand(zelle, (p) => suche?.(i, z, p) ?? null);
        // „Davon Entwürfe“: Plätze, die erst der Entwurf besetzt bzw. frei macht – gegen die Lage in ChurchTools gehalten.
        for (const p of zelle) {
          const mit = platzGiltFrei(p, suche?.(i, z, p) ?? null);
          if (mit === platzGiltFrei(p, null)) continue;
          if (mit) eintrag.entwuerfeFrei++;
          else eintrag.entwuerfeBesetzt++;
        }
        eintrag.frei += stand.frei;
        eintrag.besetzt += stand.belegt;
        if (nurKommende && tag < o.heute) continue;
        const d = dienste.get(schluessel) ?? {
          schluessel,
          name: jeGruppe ? gruppenName(g) : z.dienst.name,
          besetzt: 0,
          frei: 0,
        };
        d.frei += stand.frei;
        d.besetzt += stand.belegt;
        dienste.set(schluessel, d);
      }
    }
  }

  const zeilen = [...dienste.values()]
    .filter((d) => d.besetzt + d.frei > 0)
    .map((d, nr) => ({ d, nr }))
    .sort((x, y) => y.d.frei - x.d.frei || x.nr - y.nr)
    .map(({ d }) => d);
  const liste = [...monate.values()].sort((x, y) => x.monat.localeCompare(y.monat));
  return {
    rueckblick,
    gemischt: !rueckblick && a.kommende < a.termine,
    monate: liste,
    plaetze: {
      besetzt: liste.reduce((n, m) => n + m.besetzt, 0),
      frei: liste.reduce((n, m) => n + m.frei, 0),
    },
    dienste: {
      je: jeGruppe ? 'gruppe' : 'dienst',
      zeilen,
      besetzt: zeilen.reduce((n, d) => n + d.besetzt, 0),
      frei: zeilen.reduce((n, d) => n + d.frei, 0),
      nurKommende,
    },
    verteilung: o.personenVollstaendig ? verteilungAus(a) : null,
    enge: rueckblick
      ? null
      : engeTermine({
          plan,
          spalten,
          gruppen,
          heute: o.heute,
          suche,
          auswertung: a,
          koennen: o.koennen ?? null,
        }),
    rueckmeldungen: o.rueckmeldungenOk ? rueckmeldungen(a) : null,
  };
}

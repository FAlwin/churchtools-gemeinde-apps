/**
 * **Die „Auswertung“ in Planen** (Z6, Entwurf `z6-auswertung-v2.html` Variante A, Alwin 16.12.2026): je Person, wie oft sie dran
 * ist und wie oft sie könnte – für eine Dienstgruppe oder alle gezeigten zusammen. Nur Rechnen, nichts davon ist eine neue Regel:
 *
 * - **Einsätze** zählt `werWieOft` (auf Wunsch mit Entwürfen); abgesagte Termine zählen nicht (wie Fokus und Plan-Blatt).
 * - **Verfügbarkeit** über `antwortFuer`/`antwortStufe` und `abwesenheitAm` – dieselben Regeln wie „Personen“ und „Wer kann?“.
 *   Sie zählt **nur kommende Termine** (`tag >= heute`): Vergangene Antworten verschwinden beim nächsten Speichern
 *   (`eigeneAntwortenSchreiben`), „keine Antwort“ wäre dort also gelogen. Endet der Zeitraum heute oder früher, ist er ein
 *   Rückblick: gar keine Verfügbarkeit, auch nicht für heute (gilt ebenso für einen Monat, der heute endet).
 * - Ein Termin zählt für eine Person nur, wenn dort einer **ihrer** gezeigten Dienste vorgesehen ist und sie nicht pausiert.
 *   In mehreren Diensten gilt die beste Antwort („nur für Gesang“ ist für Gitarre + Gesang ein Ja).
 * - **Alle zusammen:** nur Abwesenheiten – nicht jede Gruppe fragt Ja/Vielleicht.
 */
import type { Dienst } from '../ct/dienste';
import {
  antwortenSichtbar,
  antwortFuer,
  antwortStufe,
  fragtNurAbwesend,
  STUFEN,
  type AntwortStufe,
  type PersonenAntworten,
} from './personenAntworten';
import {
  abwesenheitAm,
  abwesenheitenJePerson,
  mitgliederDesDienstes,
  type PersonenDaten,
} from './personenDaten';
import {
  istPausiert,
  pauseAm,
  pausiertAnAllen,
  type Pause,
  type Personenliste,
} from './personenliste';
import type { Plan, PlanGruppe, PlanSpalte, PlanZeile } from './plan';
import { entwurfZaehltNoch, type EntwurfSuche } from './platzNachEntwurf';
import { personSchluessel, werWieOft, type Einsatz } from './werWieOft';

/**
 * Was „Verfügbarkeit“ hier zeigt: Ja/Vielleicht/Nein, nur Abwesenheiten (Gruppe fragt nicht mehr, oder alle zusammen) – oder die
 * Antworten sind nicht sichtbar (dann auch nur Abwesenheiten, und die Ansicht sagt es).
 */
export type VerfuegbarkeitArt = 'zusagen' | 'nurAbwesend' | 'nichtSichtbar';

export interface Zahlen {
  ja: number;
  vielleicht: number;
  nein: number;
  offen: number;
}

/** Ein Termin im Fenster einer Person. `stufe` nur bei kommenden Terminen, an denen sie gefragt ist. */
export interface PersonTermin {
  spalte: PlanSpalte;
  einsaetze: Einsatz[];
  stufe: AntwortStufe | null;
  /** Bei einer Abwesenheit der Grund. */
  grund: string | null;
}

export interface GruppenZahl {
  gruppe: string;
  anzahl: number;
}

export interface AuswertungPerson {
  schluessel: string;
  personId: number | null;
  name: string;
  gast: boolean;
  einsaetze: Einsatz[];
  /** Einsätze – oder Diensttage, wenn mehrere Dienste am selben Tag als einer zählen. */
  anzahl: number;
  /** Wie viele der Einsätze nur Entwürfe sind. */
  entwuerfe: number;
  jeGruppe: GruppenZahl[];
  /** Einsätze in Diensten, die hier nicht gezeigt werden („+ 2 Technik“). */
  woanders: GruppenZahl[];
  /** Über die kommenden Termine – `null` ohne einen, an dem sie gefragt ist. */
  zahlen: Zahlen | null;
  termine: PersonTermin[];
  /** Pause am ersten gezeigten Termin – nur, wenn sie in **allen** gezeigten Dienstgruppen der Person gilt; dann die kürzeste. */
  pause: Pause | null;
  /** Pausiert an allen gezeigten Terminen und nicht eingeteilt – steht nur mit „Pausierte zeigen“ da und zählt nie mit. */
  ruht: boolean;
  seltenDran: boolean;
}

export interface Auswertung {
  /** Alphabetisch. */
  personen: AuswertungPerson[];
  summe: number;
  /** Je Person, auch ohne Einsatz – ohne Pausierte. */
  schnitt: number;
  /** Die gezeigten Termine, ohne abgesagte. */
  termine: number;
  /** Wie viele davon noch kommen (heute mit; in einem Rückblick keiner) – 0: keine Verfügbarkeit. */
  kommende: number;
  art: VerfuegbarkeitArt;
  /** Wer alle kommenden Termine beantwortet hat – nur bei `zusagen`. */
  beantwortet: { voll: number; von: number } | null;
}

/** „Selten dran“ gibt es erst ab so vielen Terminen, an denen jemand kann. */
export const SELTEN_AB = 3;

const jeGruppeZaehlen = (einsaetze: readonly Einsatz[], alsTage: boolean): GruppenZahl[] => {
  const je = new Map<string, Einsatz[]>();
  for (const e of einsaetze) je.set(e.gruppe, [...(je.get(e.gruppe) ?? []), e]);
  return [...je].map(([gruppe, es]) => ({ gruppe, anzahl: zaehle(es, alsTage) }));
};
const zaehle = (einsaetze: readonly Einsatz[], alsTage: boolean) =>
  alsTage ? new Set(einsaetze.map((e) => e.spalte.tag)).size : einsaetze.length;

/** Die Pause, die zuerst endet (ohne „bis“: nie). */
const frueheste = (pausen: readonly (Pause | null)[]): Pause | undefined =>
  pausen
    .filter((p) => p !== null)
    .sort((a, b) => (a.bis ?? '9999').localeCompare(b.bis ?? '9999'))[0];

export function auswertung(o: {
  /** Der ganze geladene Plan – auch ausgeblendete Gruppen (für „+ 2 Technik“). */
  plan: Plan;
  /** Indizes der gezeigten Spalten in `plan.spalten`. */
  spalten: readonly number[];
  /** Die ausgewertete Gruppe (nur ihre gezeigten Dienste) – oder alle gezeigten, dann mit `alle`. */
  gruppen: readonly PlanGruppe[];
  alle: boolean;
  /** Heute (`YYYY-MM-DD`). */
  heute: string;
  daten: PersonenDaten;
  antworten?: PersonenAntworten;
  personenlisten?: ReadonlyMap<number, Personenliste>;
  /** Entwürfe mitzählen. */
  entwurf?: EntwurfSuche;
  /** Mehrere Dienste am selben Tag als einen zählen. */
  alsTage?: boolean;
}): Auswertung {
  const { plan, gruppen, daten, antworten, alsTage = false } = o;
  const spalten = o.spalten.filter((i) => !plan.spalten[i].abgesagt);
  const tage = spalten.map((i) => plan.spalten[i].tag);
  // Endet der Zeitraum heute, ist es ein Rückblick – auch wenn heute selbst noch ein Termin ist („Letzte 3 Monate“ am Sonntag).
  const rueckblick = !tage.some((t) => t > o.heute);
  const zeilen = gruppen.flatMap((g) => g.zeilen);
  const gezeigt = new Set(zeilen.map((z) => z.dienst.id));
  const gruppeId = gruppen[0]?.gruppe?.id ?? null;
  const art: VerfuegbarkeitArt =
    o.alle || gruppeId === null || fragtNurAbwesend(antworten, gruppeId)
      ? 'nurAbwesend'
      : antwortenSichtbar(antworten, gruppeId)
        ? 'zusagen'
        : 'nichtSichtbar';

  // ── Wer: Mitglieder der gezeigten Dienste und alle, die dort eingeteilt sind. ──
  const wer = new Map<string, { personId: number | null; name: string; gast: boolean }>();
  const dienste = new Map<string, Set<PlanZeile>>();
  const merke = (
    p: { personId: number | null; name: string; gast: boolean },
    z: PlanZeile | undefined,
  ) => {
    const k = personSchluessel(p);
    if (!wer.has(k)) wer.set(k, { personId: p.personId, name: p.name, gast: p.gast });
    const d = dienste.get(k) ?? new Set();
    if (z) d.add(z);
    dienste.set(k, d);
  };
  for (const z of zeilen)
    for (const [personId, m] of mitgliederDesDienstes(daten, z.dienst))
      merke({ personId, name: m.name, gast: false }, z);
  const einsaetzeJe = new Map<string, Einsatz[]>();
  const suche = o.entwurf;
  const ueberall = werWieOft(plan, {
    spalten,
    gruppen: plan.gruppen,
    entwurf:
      suche &&
      ((i, z, p) => (entwurfZaehltNoch(plan.spalten[i].tag, o.heute) ? suche(i, z, p) : null)),
  });
  for (const p of ueberall.personen) {
    einsaetzeJe.set(personSchluessel(p), p.einsaetze);
    for (const e of p.einsaetze)
      if (gezeigt.has(e.dienstId))
        merke(
          p,
          zeilen.find((z) => z.dienst.id === e.dienstId),
        );
  }

  const abwesenheiten = abwesenheitenJePerson(daten);
  const listeVon = (d: Dienst) =>
    d.dienstgruppeId === null ? undefined : o.personenlisten?.get(d.dienstgruppeId);

  const personen = [...wer].map(([schluessel, p]): AuswertungPerson => {
    const alleEinsaetze = einsaetzeJe.get(schluessel) ?? [];
    const einsaetze = alleEinsaetze.filter((e) => gezeigt.has(e.dienstId));
    const meine = [...(dienste.get(schluessel) ?? [])];
    const { personId } = p;

    const termine = spalten.map((i): PersonTermin => {
      const spalte = plan.spalten[i];
      const hier = einsaetze.filter((e) => e.spalte === spalte);
      const gefragt = meine.filter(
        (z) =>
          z.zellen[i] !== null &&
          personId !== null &&
          !istPausiert(listeVon(z.dienst), personId, spalte.tag),
      );
      if (personId === null || rueckblick || spalte.tag < o.heute || gefragt.length === 0)
        return { spalte, einsaetze: hier, stufe: null, grund: null };
      const abwesend = abwesenheitAm(abwesenheiten, personId, spalte);
      const stufen = gefragt.map((z) =>
        antwortStufe(
          abwesend !== null,
          art === 'zusagen'
            ? antwortFuer(antworten, {
                gruppeId: z.dienst.dienstgruppeId,
                personId,
                terminId: spalte.id,
                dienstId: z.dienst.id,
                dienstName: () => undefined,
              })
            : null,
        ),
      );
      return {
        spalte,
        einsaetze: hier,
        stufe: STUFEN.find((s) => stufen.includes(s)) ?? null,
        grund: abwesend?.grund ?? null,
      };
    });

    const gefragt = termine.filter((t) => t.stufe !== null);
    const anzahlVon = (s: AntwortStufe) => gefragt.filter((t) => t.stufe === s).length;
    const listen = [...new Set(meine.map((z) => listeVon(z.dienst)))];
    const pausen = personId === null ? [] : listen.map((l) => pauseAm(l, personId, tage[0]));
    return {
      schluessel,
      ...p,
      einsaetze,
      anzahl: zaehle(einsaetze, alsTage),
      entwuerfe: einsaetze.filter((e) => e.entwurf).length,
      jeGruppe: jeGruppeZaehlen(einsaetze, alsTage),
      woanders: jeGruppeZaehlen(
        alleEinsaetze.filter((e) => !gezeigt.has(e.dienstId)),
        alsTage,
      ),
      zahlen:
        gefragt.length === 0
          ? null
          : {
              ja: anzahlVon('ja'),
              vielleicht: anzahlVon('vielleicht'),
              nein: anzahlVon('kannNicht'),
              offen: anzahlVon('keine'),
            },
      termine,
      pause: pausen.includes(null) ? null : (frueheste(pausen) ?? null),
      ruht:
        personId !== null &&
        einsaetze.length === 0 &&
        listen.length > 0 &&
        listen.every((l) => pausiertAnAllen(l, personId, tage)),
      seltenDran: false,
    };
  });
  personen.sort(
    (a, b) => a.name.localeCompare(b.name, 'de') || (a.personId ?? 0) - (b.personId ?? 0),
  );

  const aktiv = personen.filter((p) => !p.ruht);
  if (art === 'zusagen') seltenMarkieren(aktiv);
  const summe = aktiv.reduce((n, p) => n + p.anzahl, 0);
  const gefragte = aktiv.filter((p) => p.zahlen !== null);
  return {
    personen,
    summe,
    schnitt: aktiv.length ? summe / aktiv.length : 0,
    termine: tage.length,
    kommende: rueckblick ? 0 : tage.filter((t) => t >= o.heute).length,
    art,
    beantwortet:
      art === 'zusagen'
        ? { voll: gefragte.filter((p) => p.zahlen?.offen === 0).length, von: gefragte.length }
        : null,
  };
}

/**
 * **„Selten dran“:** kann an mindestens `SELTEN_AB` kommenden Terminen (Ja oder Vielleicht), ist an diesen aber weniger als halb so
 * oft eingeteilt wie die Gruppe im Schnitt. Erst, wenn man bei so viel Zusagen überhaupt einen Einsatz erwarten würde – sonst
 * trüge am Anfang der Planung fast jeder das Schild.
 */
function seltenMarkieren(personen: AuswertungPerson[]): void {
  const je = personen.map((p) => {
    const kann = p.termine.filter((t) => t.stufe === 'ja' || t.stufe === 'vielleicht');
    return { p, kann: kann.length, dran: kann.filter((t) => t.einsaetze.length > 0).length };
  });
  const kann = je.reduce((n, x) => n + x.kann, 0);
  if (kann === 0) return;
  const schnitt = je.reduce((n, x) => n + x.dran, 0) / kann;
  for (const x of je) {
    const erwartet = x.kann * schnitt;
    x.p.seltenDran = x.kann >= SELTEN_AB && erwartet >= 1 && x.dran < erwartet / 2;
  }
}

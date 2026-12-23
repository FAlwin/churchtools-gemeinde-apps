/**
 * **Die Ansicht „Personen“ auf Papier** (Bauplan E8-5, Entwurf `pdf-personen.html`, Variante B „wie am Bildschirm“): was
 * auf welche Seite kommt. Gezeichnet wird in `ui/teilen/planPersonenPdf.ts`.
 *
 * - **Seite = Kalendermonat.** Hat er mehr Termine, als lesbar in die Breite passen (`PERSONEN_TERMINE_JE_SEITE`), folgen
 *   weitere Seiten mit **denselben Personen** – darum wird je Monat gerechnet, nicht je Teilseite.
 * - **Zeilen kommen aus `personenRaster`** (ohne Entwürfe und ohne Antworten – aufs Blatt kommt nur Gesendetes): alle
 *   Mitglieder des Dienstes und alle Eingeteilten; weg fällt, wer `ruhend` ist (an allen Terminen des Monats pausiert oder
 *   abwesend und nicht eingeteilt). Gäste stehen als eigene Zeilen dahinter.
 * - Zwei Listen (`zusammen`): **je Dienst ein Block** oder **alle zusammen** – eine Zeile je Person über alle gezeigten
 *   Dienste, ohne Blockköpfe. Zusammengeführt werden die Zeilen von `personenRaster`: Weg fällt nur, wer in ALLEN seinen
 *   Zeilen ruht. Gäste (ohne Personen-ID) werden nie mit Mitgliedern zusammengelegt.
 * - Blöcke nur für Dienste, die im Monat vorgesehen sind; Spalten nur für Termine, an denen eine gezeigte Gruppe etwas
 *   vorgesehen hat. Abgesagte Termine fehlen (das filtert der Aufrufer).
 * - **Nie der Grund einer Abwesenheit:** Er wird hier zu Ja/Nein und verlässt diese Datei nicht.
 */
import { MONATE, tagKurz } from '../ct/datum';
import type { PersonenDaten } from './personenDaten';
import { sortiereNachListe, type PersonenTag, type Personenliste } from './personenliste';
import {
  istVorgesehen,
  personenRaster,
  type RasterBlock,
  type RasterZeile,
} from './personenRaster';
import type { Plan, PlanGruppe } from './plan';

/** So viele Termine passen lesbar nebeneinander auf A4 quer (je gut 17 mm). */
export const PERSONEN_TERMINE_JE_SEITE = 12;

export interface PersonenTermin {
  /** „So, 03.01.“ */
  datum: string;
  uhrzeit: string;
  titel: string;
}

/** Ein farbiges Schild in einer Zelle: der Dienst, zugesagt (Haken) oder angefragt („?“). */
export interface PersonenSchild {
  dienst: string;
  /** Stelle in der Farbliste (`dienstplaner/src/personenFarben.ts`). */
  farbe: number;
  zustand: 'zugesagt' | 'angefragt';
}

export interface PersonenBelegung {
  /** Je Dienst-Block höchstens eines; „alle zusammen“ mehrere untereinander. */
  schilder: PersonenSchild[];
  abwesend: boolean;
}

export interface PersonenZeile {
  name: string;
  /**
   * Die Tags der Person („Begleitung, Leitung“; gilt einer nur in einem Teil ihrer Dienste: „Einweisung (Ton)“), bei Gästen
   * „Gast“; sonst leer.
   */
  tags: string;
  gast: boolean;
  zellen: PersonenBelegung[];
  /** Einsätze in diesem Dienst (zusammen: in allen gezeigten Diensten) im ganzen Monat – auch wenn der Monat auf zwei Seiten steht. */
  einsaetze: number;
}

export interface PersonenBlock {
  /** `null`: „alle zusammen“ – kein Blockkopf. */
  dienst: string | null;
  /** Stelle in der Farbliste (`dienstplaner/src/personenFarben.ts`). */
  farbe: number;
  /** Zeilen ohne Gäste. */
  personen: number;
  /** Was man nicht sehen darf – sonst sähe eine Lücke wie „niemand“ aus. */
  hinweis: string | null;
  zeilen: PersonenZeile[];
}

export interface PersonenSeite {
  /** „Januar 2027“ */
  monat: string;
  /** „1 von 2“, wenn der Monat auf mehrere Seiten verteilt ist. */
  teil: string | null;
  termine: PersonenTermin[];
  bloecke: PersonenBlock[];
}

export interface PersonenSeitenQuelle {
  plan: Plan;
  /** Die gezeigten, nicht abgesagten Termine – Stellen in `plan.spalten`, nach Zeit. */
  spalten: readonly number[];
  gruppen: readonly PlanGruppe[];
  daten: PersonenDaten;
  personenlisten?: ReadonlyMap<number, Personenliste>;
  farbe: (dienstId: number) => number;
  abwesenheiten: boolean;
  /** „Alle zusammen“ statt je Dienst ein Block. */
  zusammen: boolean;
  /** „Alle zusammen“: die Reihenfolge (Personenliste, nur „Eine Gruppe“) – ohne: alphabetisch. */
  ordnung?: Personenliste;
}

/** In gleich große Stücke von höchstens `max` teilen (13 → 7 + 6, nicht 12 + 1). */
export function gleichTeilen<T>(liste: readonly T[], max: number): T[][] {
  const anzahl = Math.ceil(liste.length / max);
  const aus: T[][] = [];
  let k = 0;
  for (let i = 0; i < anzahl; i++) {
    const laenge = Math.ceil((liste.length - k) / (anzahl - i));
    aus.push(liste.slice(k, k + laenge));
    k += laenge;
  }
  return aus;
}

function blockHinweis(b: RasterBlock, mitAbwesenheiten: boolean): string | null {
  const teile: string[] = [];
  if (b.mitgliederVerborgen) teile.push('Mitglieder nicht sichtbar');
  if (mitAbwesenheiten && b.abwesenheit !== 'ok')
    teile.push(
      b.abwesenheit === 'teilweise'
        ? 'Abwesenheiten teilweise nicht sichtbar'
        : 'Abwesenheiten nicht sichtbar',
    );
  return teile.length > 0 ? teile.join(' · ') : null;
}

/** Was ein Dienst in einem Monat beiträgt – noch mit den ruhenden Zeilen. */
interface Teil {
  dienst: string;
  farbe: number;
  hinweis: string | null;
  zeilen: { r: RasterZeile; zellen: PersonenBelegung[] }[];
  gaeste: PersonenZeile[];
}

const gastZeile = (name: string, termine: number): PersonenZeile => ({
  name,
  tags: 'Gast',
  gast: true,
  einsaetze: 0,
  zellen: Array.from({ length: termine }, () => ({ schilder: [], abwesend: false })),
});

function dienstBlock(t: Teil): PersonenBlock {
  const personen = t.zeilen
    .filter(({ r }) => r.ruhend === null)
    .map(
      ({ r, zellen }): PersonenZeile => ({
        name: r.name,
        tags: r.tags.map((x) => x.name).join(', '),
        gast: false,
        einsaetze: r.einsaetze,
        zellen,
      }),
    );
  return {
    dienst: t.dienst,
    farbe: t.farbe,
    personen: personen.length,
    hinweis: t.hinweis,
    zeilen: [...personen, ...t.gaeste],
  };
}

/**
 * Die Tags über mehrere Dienste: gilt eines nicht in allen Diensten der Person, steht dahinter, wo („Einweisung (Ton)“).
 * Gleiche Namen aus verschiedenen Dienstgruppen zählen als eines.
 */
function tagsText(dienste: readonly { dienst: string; tags: readonly PersonenTag[] }[]): string {
  const gelten = new Map<string, string[]>();
  for (const d of dienste)
    for (const t of d.tags) gelten.set(t.name, [...(gelten.get(t.name) ?? []), d.dienst]);
  return [...gelten]
    .map(([name, in_]) => (in_.length === dienste.length ? name : `${name} (${in_.join(', ')})`))
    .join(', ');
}

/** Zwei Zellen desselben Termins zusammen: Schilder hintereinander, abwesend, sobald es eine Gruppe zeigt. */
const vereint = (a: PersonenBelegung, b: PersonenBelegung): PersonenBelegung => ({
  schilder: [...a.schilder, ...b.schilder],
  abwesend: a.abwesend || b.abwesend,
});

/** „Alle zusammen“: eine Zeile je Person (nach Personen-ID), Gäste (je Name) dahinter. */
function eineListe(teile: readonly Teil[], ordnung: Personenliste | undefined): PersonenBlock {
  const jePerson = new Map<number, (Teil['zeilen'][number] & { dienst: string })[]>();
  for (const t of teile)
    for (const z of t.zeilen)
      jePerson.set(z.r.personId, [
        ...(jePerson.get(z.r.personId) ?? []),
        { ...z, dienst: t.dienst },
      ]);
  const personen = [...jePerson]
    // Weg nur, wer überall ruht – wer irgendwo eingeteilt ist, ruht dort nicht.
    .filter(([, eigene]) => eigene.some(({ r }) => r.ruhend === null))
    .map(([personId, eigene]) => ({
      personId,
      name: eigene[0].r.name,
      tags: tagsText(eigene.map((e) => ({ dienst: e.dienst, tags: e.r.tags }))),
      gast: false,
      einsaetze: eigene.reduce((n, e) => n + e.r.einsaetze, 0),
      zellen: eigene.map((e) => e.zellen).reduce((a, b) => a.map((z, i) => vereint(z, b[i]))),
    }));
  const gaeste = new Map<string, PersonenZeile>();
  for (const g of teile.flatMap((t) => t.gaeste)) {
    const da = gaeste.get(g.name);
    gaeste.set(
      g.name,
      da
        ? {
            ...da,
            einsaetze: da.einsaetze + g.einsaetze,
            zellen: da.zellen.map((z, i) => vereint(z, g.zellen[i])),
          }
        : g,
    );
  }
  // Gleicher Hinweis bei mehreren Diensten steht einmal, die Aussage zuerst: „… nicht sichtbar: Predigt, Moderation“.
  const hinweise = new Map<string, string[]>();
  for (const t of teile)
    if (t.hinweis) hinweise.set(t.hinweis, [...(hinweise.get(t.hinweis) ?? []), t.dienst]);
  return {
    dienst: null,
    farbe: 0,
    personen: personen.length,
    hinweis:
      [...hinweise].map(([text, dienste]) => `${text}: ${dienste.join(', ')}`).join(' · ') || null,
    zeilen: [
      ...sortiereNachListe(ordnung, personen).map(({ personId: _, ...z }) => z),
      ...gaeste.values(),
    ],
  };
}

export function personenSeiten(q: PersonenSeitenQuelle): PersonenSeite[] {
  const { plan } = q;
  const vorgesehen = q.spalten.filter((i) =>
    q.gruppen.some((g) => g.zeilen.some((z) => istVorgesehen(plan, [i], z))),
  );
  const monate = new Map<string, number[]>();
  for (const i of vorgesehen) {
    const m = plan.spalten[i].tag.slice(0, 7);
    monate.set(m, [...(monate.get(m) ?? []), i]);
  }

  return [...monate].flatMap(([schluessel, spalten]) => {
    const monat = `${MONATE[Number(schluessel.slice(5, 7)) - 1]} ${schluessel.slice(0, 4)}`;
    const raster = personenRaster({
      plan,
      spalten,
      gruppen: [...q.gruppen],
      daten: q.daten,
      personenlisten: q.personenlisten,
    });
    const zeileJe = new Map(
      q.gruppen.flatMap((g) => g.zeilen.map((z) => [z.dienst.id, z] as const)),
    );
    const teile = raster.blocks.flatMap((b): Teil[] => {
      const planZeile = zeileJe.get(b.dienst.id);
      if (!planZeile || !istVorgesehen(plan, spalten, planZeile)) return [];
      const dienst = b.dienst.name;
      const farbe = q.farbe(b.dienst.id);
      const zeilen = b.zeilen.map((r) => ({
        r,
        zellen: r.zellen.map(
          (z): PersonenBelegung => ({
            schilder:
              z.zustand === 'zugesagt' || z.zustand === 'angefragt'
                ? [{ dienst, farbe, zustand: z.zustand }]
                : [],
            abwesend: q.abwesenheiten && z.abwesend !== null,
          }),
        ),
      }));
      // Gäste haben keine Person – je Name eine Zeile; der Zustand steht am Platz.
      const gaeste = new Map<string, PersonenZeile>();
      b.gaeste.forEach((je, pos) => {
        for (const g of je) {
          let zeile = gaeste.get(g.name);
          if (!zeile) {
            zeile = gastZeile(g.name, spalten.length);
            gaeste.set(g.name, zeile);
          }
          const platz = planZeile.zellen[spalten[pos]]?.[g.nr - 1];
          zeile.zellen[pos].schilder.push({
            dienst,
            farbe,
            zustand: platz?.art === 'angefragt' ? 'angefragt' : 'zugesagt',
          });
          zeile.einsaetze += 1;
        }
      });
      return [
        {
          dienst,
          farbe,
          hinweis: blockHinweis(b, q.abwesenheiten),
          zeilen,
          gaeste: [...gaeste.values()],
        },
      ];
    });
    const bloecke =
      teile.length === 0 ? [] : q.zusammen ? [eineListe(teile, q.ordnung)] : teile.map(dienstBlock);
    if (bloecke.length === 0) return [];
    const stuecke = gleichTeilen(
      spalten.map((spalte, pos) => ({ spalte, pos })),
      PERSONEN_TERMINE_JE_SEITE,
    );
    return stuecke.map(
      (stueck, k): PersonenSeite => ({
        monat,
        teil: stuecke.length > 1 ? `${k + 1} von ${stuecke.length}` : null,
        termine: stueck.map(({ spalte }) => {
          const s = plan.spalten[spalte];
          return { datum: tagKurz(s.tag), uhrzeit: s.uhrzeit, titel: s.name };
        }),
        bloecke: bloecke.map((b) => ({
          ...b,
          zeilen: b.zeilen.map((z) => ({ ...z, zellen: stueck.map(({ pos }) => z.zellen[pos]) })),
        })),
      }),
    );
  });
}

/**
 * **Die Ansicht „Personen“ auf Papier** (Bauplan E8-5, Entwurf `pdf-personen.html`, Variante B „wie am Bildschirm“): was
 * auf welche Seite kommt. Gezeichnet wird in `ui/teilen/planPersonenPdf.ts`.
 *
 * - **Seite = Kalendermonat.** Hat er mehr Termine, als lesbar in die Breite passen (`PERSONEN_TERMINE_JE_SEITE`), folgen
 *   weitere Seiten mit **denselben Personen** – darum wird je Monat gerechnet, nicht je Teilseite.
 * - **Zeilen kommen aus `personenRaster`** (ohne Entwürfe und ohne Antworten – aufs Blatt kommt nur Gesendetes): alle
 *   Mitglieder des Dienstes und alle Eingeteilten; weg fällt, wer `ruhend` ist (an allen Terminen des Monats pausiert oder
 *   abwesend und nicht eingeteilt). Gäste stehen als eigene Zeilen dahinter.
 * - Blöcke nur für Dienste, die im Monat vorgesehen sind; Spalten nur für Termine, an denen eine gezeigte Gruppe etwas
 *   vorgesehen hat. Abgesagte Termine fehlen (das filtert der Aufrufer).
 * - **Nie der Grund einer Abwesenheit:** Er wird hier zu Ja/Nein und verlässt diese Datei nicht.
 */
import { MONATE, tagKurz } from '../ct/datum';
import type { PersonenDaten } from './personenDaten';
import type { Personenliste } from './personenliste';
import { istVorgesehen, personenRaster, type RasterBlock } from './personenRaster';
import type { Plan, PlanGruppe } from './plan';

/** So viele Termine passen lesbar nebeneinander auf A4 quer (je gut 17 mm). */
export const PERSONEN_TERMINE_JE_SEITE = 12;

export interface PersonenTermin {
  /** „So, 03.01.“ */
  datum: string;
  uhrzeit: string;
  titel: string;
}

export interface PersonenBelegung {
  zustand: 'zugesagt' | 'angefragt' | null;
  abwesend: boolean;
}

export interface PersonenZeile {
  name: string;
  /** Die Tags der Person in diesem Dienst („Begleitung, Leitung“), bei Gästen „Gast“; sonst leer. */
  tags: string;
  gast: boolean;
  zellen: PersonenBelegung[];
  /** Einsätze in diesem Dienst im ganzen Monat – auch wenn der Monat auf zwei Seiten steht. */
  einsaetze: number;
}

export interface PersonenBlock {
  dienst: string;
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
    const bloecke = raster.blocks.flatMap((b): PersonenBlock[] => {
      const planZeile = zeileJe.get(b.dienst.id);
      if (!planZeile || !istVorgesehen(plan, spalten, planZeile)) return [];
      const personen: PersonenZeile[] = b.zeilen
        .filter((r) => r.ruhend === null)
        .map((r) => ({
          name: r.name,
          tags: r.tags.map((t) => t.name).join(', '),
          gast: false,
          einsaetze: r.einsaetze,
          zellen: r.zellen.map((z) => ({
            zustand: z.zustand === 'zugesagt' || z.zustand === 'angefragt' ? z.zustand : null,
            abwesend: q.abwesenheiten && z.abwesend !== null,
          })),
        }));
      // Gäste haben keine Person – je Name eine Zeile; der Zustand steht am Platz.
      const gaeste = new Map<string, PersonenZeile>();
      b.gaeste.forEach((je, pos) => {
        for (const g of je) {
          let zeile = gaeste.get(g.name);
          if (!zeile) {
            zeile = {
              name: g.name,
              tags: 'Gast',
              gast: true,
              einsaetze: 0,
              zellen: spalten.map(() => ({ zustand: null, abwesend: false })),
            };
            gaeste.set(g.name, zeile);
          }
          const platz = planZeile.zellen[spalten[pos]]?.[g.nr - 1];
          zeile.zellen[pos].zustand = platz?.art === 'angefragt' ? 'angefragt' : 'zugesagt';
          zeile.einsaetze += 1;
        }
      });
      return [
        {
          dienst: b.dienst.name,
          farbe: q.farbe(b.dienst.id),
          personen: personen.length,
          hinweis: blockHinweis(b, q.abwesenheiten),
          zeilen: [...personen, ...gaeste.values()],
        },
      ];
    });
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

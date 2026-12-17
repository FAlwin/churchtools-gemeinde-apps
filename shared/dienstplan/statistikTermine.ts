/**
 * **Enge Termine und Rückmeldungen** (Z6-2c, Entwurf `z6-2-statistik.html`): die zwei Karten der Statistik, die nur für kommende
 * Termine etwas sagen – ChurchTools behält alte Antworten nicht. Nur Rechnen, nichts wird neu geladen:
 *
 * - **Enge Termine:** kommende Termine (heute mit) mit freien Plätzen – höchstens fünf, zuerst die, an denen es für einen Dienst
 *   zu wenig Leute gibt, dann nach freien Plätzen, dann nach Datum. Die Plätze kommen aus `plaetzeStand` (wie „N frei“ überall).
 * - **Könnte** = Mitglied eines Dienstes mit freiem Platz, nicht pausiert, an dem Termin noch nicht eingeteilt, nicht abwesend
 *   und – wo die Gruppe Ja/Vielleicht fragt – mit Ja oder Vielleicht. Das rechnet **je Dienst** mit `antwortFuer`,
 *   `abwesenheitAm` und `istPausiert`, denselben Bausteinen wie `auswertung()`, aber ohne deren „beste Antwort über alle
 *   Dienste“: Sonst zählte „nur für Gesang“ auch bei der Gitarre. Wer zwei freie Dienste könnte, zählt bei beiden – „Zu wenig
 *   Leute“ meldet also eher zu wenig als zu viel. Die Zahl ist bewusst nicht die aus „Wer kann?“ (ChurchTools-Kandidaten mit
 *   Monatsgrenzen).
 * - **Ohne verlässliche Antworten, Abwesenheiten oder Mitglieder** (`koennen` fehlt) entfallen „könnten“ und „Zu wenig Leute“ –
 *   nie eine falsche 0.
 * - **Rückmeldungen** kommen aus dem Ergebnis von `auswertung()` (`zahlen`), keine zweite Zählung.
 */
import {
  antwortenGelten,
  antwortFuer,
  antwortStufe,
  type PersonenAntworten,
} from './personenAntworten';
import {
  abwesenheitAm,
  abwesenheitenJePerson,
  mitgliederDesDienstes,
  type PersonenDaten,
} from './personenDaten';
import { istPausiert, type Personenliste } from './personenliste';
import type { Plan, PlanGruppe } from './plan';
import { plaetzeStand, type EntwurfSuche } from './platzNachEntwurf';
import type { Auswertung, Zahlen } from './auswertung';

/** Was zum „Könnte“ gebraucht wird – nur dann übergeben, wenn es vollständig und sichtbar ist. */
export interface Koennen {
  daten: PersonenDaten;
  antworten?: PersonenAntworten;
  personenlisten?: ReadonlyMap<number, Personenliste>;
}

export interface EngerTermin {
  /** Index in `plan.spalten`. */
  spalte: number;
  tag: string;
  frei: number;
  /** Die Dienste mit freien Plätzen, in der Reihenfolge der Matrix – ein Dienst einmal. */
  dienste: { name: string; frei: number }[];
  /** Wie viele Personen noch könnten – `null`, wenn es sich nicht verlässlich sagen lässt. */
  koennten: number | null;
  /** Dienste, für die es weniger Leute als freie Plätze gibt – leer, wenn `koennten` fehlt. */
  zuWenig: string[];
}

export interface EngeTermine {
  /** Fragt die Gruppe Ja/Vielleicht? Sonst heißt „könnte“: nicht abwesend. */
  zusagen: boolean;
  /** Höchstens `ENGE_MAX`. */
  zeilen: EngerTermin[];
  /** Weitere Termine mit freien Plätzen, die nicht mehr in der Liste stehen. */
  weitere: number;
}

export const ENGE_MAX = 5;

export interface Rueckmeldungen {
  /** `zusagen`: Ja/Vielleicht/Nein/Keine Antwort – `abwesend`: nur abwesend oder nicht (Gruppe fragt keine Zusagen). */
  art: 'zusagen' | 'abwesend';
  zahlen: Zahlen;
  /** Personen, die an mindestens einem kommenden Termin gefragt sind (ohne Ruhende). */
  personen: number;
  /** Davon alles beantwortet – nur bei `zusagen` sinnvoll. */
  voll: number;
  /** Noch nichts beantwortet. */
  keine: string[];
  /** Teilweise beantwortet, mit der Zahl der offenen Termine. */
  teilweise: { name: string; offen: number }[];
}

export function engeTermine(o: {
  plan: Plan;
  /** Die gezeigten Spalten ohne abgesagte. */
  spalten: readonly number[];
  gruppen: readonly PlanGruppe[];
  heute: string;
  /** Schon mit `entwurfSucheAbHeute` zugeschnitten (wie bei den Plätzen je Monat). */
  suche: EntwurfSuche | undefined;
  auswertung: Auswertung;
  koennen: Koennen | null;
}): EngeTermine {
  const { plan, auswertung: a, koennen } = o;
  const zusagen = a.art === 'zusagen';
  const abwesenheiten = koennen ? abwesenheitenJePerson(koennen.daten) : null;
  const zeilen: (EngerTermin & { fehlen: number })[] = [];

  for (const i of o.spalten) {
    const spalte = plan.spalten[i];
    if (spalte.tag < o.heute) continue;
    const eingeteilt = new Set(
      a.personen.flatMap((p) =>
        p.personId !== null && p.einsaetze.some((e) => e.spalte === spalte) ? [p.personId] : [],
      ),
    );
    const dienste: EngerTermin['dienste'] = [];
    const koennten = new Set<number>();
    const zuWenig: string[] = [];
    let frei = 0;
    for (const g of o.gruppen) {
      for (const z of g.zeilen) {
        const zelle = z.zellen[i];
        if (zelle === null || zelle === undefined) continue;
        const n = plaetzeStand(zelle, (p) => o.suche?.(i, z, p) ?? null).frei;
        if (n === 0) continue;
        frei += n;
        const vorhanden = dienste.find((d) => d.name === z.dienst.name);
        if (vorhanden) vorhanden.frei += n;
        else dienste.push({ name: z.dienst.name, frei: n });
        if (!koennen || !abwesenheiten) continue;

        const liste =
          z.dienst.dienstgruppeId === null
            ? undefined
            : koennen.personenlisten?.get(z.dienst.dienstgruppeId);
        const hier = new Set<number>();
        for (const personId of mitgliederDesDienstes(koennen.daten, z.dienst).keys()) {
          if (eingeteilt.has(personId) || istPausiert(liste, personId, spalte.tag)) continue;
          const stufe = antwortStufe(
            abwesenheitAm(abwesenheiten, personId, spalte) !== null,
            zusagen && antwortenGelten(koennen.antworten, z.dienst.dienstgruppeId)
              ? antwortFuer(koennen.antworten, {
                  gruppeId: z.dienst.dienstgruppeId,
                  personId,
                  terminId: spalte.id,
                  dienstId: z.dienst.id,
                  dienstName: () => undefined,
                })
              : null,
          );
          // Wer Ja oder Vielleicht sagte, könnte. Wo die Gruppe keine Zusagen fragt, genügt „nicht abwesend“.
          if (zusagen ? stufe === 'ja' || stufe === 'vielleicht' : stufe === 'keine')
            hier.add(personId);
        }
        for (const id of hier) koennten.add(id);
        if (n > hier.size && !zuWenig.includes(z.dienst.name)) zuWenig.push(z.dienst.name);
      }
    }
    if (frei === 0) continue;
    zeilen.push({
      spalte: i,
      tag: spalte.tag,
      frei,
      dienste,
      koennten: koennen ? koennten.size : null,
      zuWenig,
      fehlen: zuWenig.length,
    });
  }

  zeilen.sort((x, y) => y.fehlen - x.fehlen || y.frei - x.frei || x.tag.localeCompare(y.tag));
  return {
    zusagen,
    zeilen: zeilen.slice(0, ENGE_MAX).map(({ fehlen: _fehlen, ...rest }) => rest),
    weitere: Math.max(0, zeilen.length - ENGE_MAX),
  };
}

/**
 * Die Rückmeldungen aus dem Ergebnis von `auswertung()` – `null`, wo niemand an einem kommenden Termin gefragt ist (im Rückblick
 * hat dort keine Person `zahlen`).
 */
export function rueckmeldungen(a: Auswertung): Rueckmeldungen | null {
  const gefragt = a.personen.filter((p) => !p.ruht && p.zahlen !== null);
  if (gefragt.length === 0) return null;
  const art = a.art === 'zusagen' ? 'zusagen' : 'abwesend';
  const zahlen: Zahlen = { ja: 0, vielleicht: 0, nein: 0, offen: 0 };
  const keine: string[] = [];
  const teilweise: Rueckmeldungen['teilweise'] = [];
  let voll = 0;
  for (const p of gefragt) {
    const z = p.zahlen!;
    zahlen.ja += z.ja;
    zahlen.vielleicht += z.vielleicht;
    zahlen.nein += z.nein;
    zahlen.offen += z.offen;
    const alle = z.ja + z.vielleicht + z.nein + z.offen;
    if (z.offen === 0) voll++;
    // „Noch nichts“ und „Teilweise“ gibt es nur, wo Antworten gefragt werden: Bei „Nur abwesend“ heißt „offen“ schlicht „nicht abwesend“.
    else if (art === 'zusagen')
      if (z.offen === alle) keine.push(p.name);
      else teilweise.push({ name: p.name, offen: z.offen });
  }
  return {
    art,
    zahlen,
    personen: gefragt.length,
    voll,
    keine,
    teilweise,
  };
}

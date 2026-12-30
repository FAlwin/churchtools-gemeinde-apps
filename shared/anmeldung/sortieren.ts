import type { Feld, Formular, OeffentlicheEinstellungen } from './formular';
import {
  BEREICH_FEST,
  bereichVon,
  darf,
  einordnen,
  naechsteId,
  standardStelle,
  type Bereich,
  type Lage,
} from './baukasten';
import {
  davorSatz,
  feldName,
  gemeinsameQuellen,
  kannBedingungTragen,
  kannQuelle,
  regelSetzen,
  verschiebenSperre,
  zielKandidaten,
  type AntwortBedingung,
  type Bedingung,
  type RegelZiel,
} from './bedingungen';
import { personNameVersteckt } from './einzelnName';
import { davorSetzen, folge, mischVerschieben, mitFolge, neuVorQuelle, regelnVon } from './mischen';
import { nieUebersprungen } from './reihe';
import { kastenVon } from './teilnehmende';

/**
 * **Sortieren im Baukasten: frei oder in Blöcken** (G2). Meldet sich jede Person selbst an, lassen sich alle Felder
 * mischen (`mischen.ts`); mit „Weitere Personen“ oder „Kinder anmelden“ gelten die Block-Regeln aus `baukasten.ts`. Jede
 * Funktion hier entscheidet das an EINER Stelle über `wer` – Baukasten und Speichern (`formularFelder.ts`, mit dem frisch
 * gelesenen `wer`) rufen nur sie.
 *
 * **Verschieben ändert bei der freien Reihenfolge nie, ob eine Frage je Person oder je Anmeldung gilt.** Das ändert
 * nur `zuordnen` (Umschalter der Adresse) und eine Bedingung auf eine Personenfrage (`zuPersonenfragen`).
 */
type Aufbau = Pick<OeffentlicheEinstellungen, 'wer' | 'formular'>;

/** Lassen sich die Felder frei mischen? Nur ohne Baustein: Mit ihm wird der Personen-Block je Person wiederholt. */
export const freiSortierbar = (wer: OeffentlicheEinstellungen['wer'] | undefined) =>
  wer !== undefined && kastenVon(wer) === null;

/** Wohin ein Feld soll: vor `vorId` (`null` = ganz unten). Ohne `vorId` wechselt es nur den Bereich, wo es steht. */
export interface Wohin {
  bereich: Bereich;
  vorId?: string | null;
}

/**
 * **Darf das Feld dorthin?** `null` = ja, sonst der Grund. Frei sortiert geht jede Stelle; nur ein Wechsel des Bereichs
 * hat Regeln (`darf`: feste Bereiche, schon beantwortet).
 */
export function darfVerlegen(lage: Lage, was: Feld, { bereich, vorId }: Wohin): string | null {
  const { formular, wer } = lage;
  if (freiSortierbar(wer))
    return vorId !== undefined && bereichVon(formular, was.id)
      ? null
      : darf(lage, was, { bereich, vorId: null });
  // Zwischen Öffnen und Speichern kam „Weitere Personen“ oder „Kinder“ dazu: Die Stelle liegt jetzt im anderen Block.
  const ziel = vorId ? bereichVon(formular, vorId) : null;
  if (ziel && ziel !== bereich)
    return 'Das Formular wurde inzwischen umgestellt – bitte noch einmal versuchen.';
  return darf(lage, was, { bereich, vorId: vorId ?? null });
}

/**
 * **Ein Feld verlegen oder (`neu`) einfügen.** Prüft nichts – vorher `darfVerlegen`, danach `verlegenSperre`. Frei
 * sortiert zählt bei einem vorhandenen Feld nur die Stelle, der Bereich bleibt.
 */
export function verlegen(
  e: Aufbau,
  feldId: string,
  { bereich, vorId }: Wohin,
  neu?: Feld,
): Formular {
  const fo = e.formular;
  if (!freiSortierbar(e.wer)) return einordnen(fo, feldId, bereich, vorId ?? null, neu);
  if (bereichVon(fo, feldId))
    return vorId === undefined
      ? zuordnen(fo, feldId, bereich)
      : mischVerschieben(fo, feldId, vorId);
  if (!neu) return fo;
  const ids = folge(fo).map((f) => f.id);
  return mitFolge(
    { ...fo, [bereich]: [...fo[bereich], neu] },
    davorSetzen(ids, feldId, vorId ?? null),
  );
}

/** **Je Person oder je Anmeldung** – ohne dass sich die Stelle ändert. */
export function zuordnen(fo: Formular, feldId: string, bereich: Bereich): Formular {
  const da = bereichVon(fo, feldId);
  if (!da || da === bereich) return fo;
  const { nurErste: _e, unterKasten: _u, ...feld } = fo[da].find((f) => f.id === feldId)!;
  return mitFolge(
    { ...fo, [da]: fo[da].filter((f) => f.id !== feldId), [bereich]: [...fo[bereich], feld] },
    folge(fo).map((f) => f.id),
  );
}

/**
 * **Was macht die Änderung an den Bedingungen kaputt?** `null` = nichts, sonst der Satz (`verschiebenSperre`). Frei
 * sortiert zählt die Reihenfolge über beide Listen: Die Frage, von der etwas abhängt, steht immer davor.
 */
export function verlegenSperre(e: Aufbau, neu: Formular): string | null {
  const gesperrt = verschiebenSperre(e.formular, neu);
  if (gesperrt || !freiSortierbar(e.wer)) return gesperrt;
  const p = neuVorQuelle(e.formular, neu);
  return p && davorSatz(p.quelle, p.ziel);
}

/**
 * **Die Stelle ohne Zielangabe** (Antippen, neu gespeichert). Frei sortiert: ans Ende der Fragen – vor Bemerkungen, Preis
 * und Datenschutz, wenn sie das Formular abschließen.
 */
export function standardStelleIn(e: Aufbau, bereich: Bereich, feldId?: string): string | null {
  if (!freiSortierbar(e.wer)) return standardStelle(e.formular, bereich, feldId);
  let vorId: string | null = null;
  for (const f of folge(e.formular).reverse()) {
    if (f.id === feldId || f.zustand === 'aus' || personNameVersteckt(e, f, 0)) continue;
    if (f.id !== 'note' && !nieUebersprungen(f)) break;
    vorId = f.id;
  }
  return vorId;
}

/** Das Feld direkt darunter (für „gleich darunter einfügen“); `null` = keins. */
export function naechsteIn(e: Aufbau, feldId: string): string | null {
  if (!freiSortierbar(e.wer)) return naechsteId(e.formular, feldId);
  const alle = folge(e.formular);
  const i = alle.findIndex((f) => f.id === feldId);
  return i < 0 ? null : (alle[i + 1]?.id ?? null);
}

// ── Bedingungen bei freier Reihenfolge ──

/**
 * **Eine Frage, die auf eine Personenfrage schaut, wird selbst zur Personenfrage** – die Stelle bleibt, ebenso alle, die
 * von ihr abhängen. Früher ging das nur, indem man sie in den Personen-Block zog; frei sortiert ändert Ziehen die
 * Zuordnung nicht mehr. Feste Anmeldungsfragen (`BEREICH_FEST`) bleiben, was sie sind.
 */
export function zuPersonenfragen(e: Aufbau): Formular {
  let fo = e.formular;
  if (!freiSortierbar(e.wer)) return fo;
  for (;;) {
    const f = fo.anmeldung.find((x) => !BEREICH_FEST[x.id] && schautAufPerson(fo, x));
    if (!f) return fo;
    fo = zuordnen(fo, f.id, 'person');
  }
}

const schautAufPerson = (fo: Formular, f: Feld) =>
  regelnVon(f).some((r) => bereichVon(fo, r.feld) === 'person');

/** Warum die Anmeldungsfrage `f` (oder eine, die von ihr abhängt) keine Personenfrage werden kann; `null` = geht. */
function personGrund(lage: Lage, f: Feld): string | null {
  const dabei = [f];
  for (const x of dabei) {
    if (BEREICH_FEST[x.id])
      return `${feldName(x)} gilt für die ganze Anmeldung, nicht für eine Person.`;
    if (lage.beantwortet?.has(x.id)) return `Zu ${feldName(x)} gibt es schon Antworten.`;
    for (const y of lage.formular.anmeldung)
      if (!dabei.includes(y) && regelnVon(y).some((r) => r.feld === x.id)) dabei.push(y);
  }
  return null;
}

/** Darf `ziel` auf `quelle` schauen? Frei sortiert: jede Frage davor – was schon gewählt ist, bleibt wählbar. */
function quelleGeht(lage: Lage, alle: Feld[], ziel: Feld, quelle: Feld): boolean {
  if (!kannQuelle(quelle) || quelle.id === ziel.id) return false;
  if (regelnVon(ziel).some((r) => r.feld === quelle.id)) return true;
  const stelle = (id: string) => alle.findIndex((f) => f.id === id);
  if (stelle(quelle.id) >= stelle(ziel.id)) return false;
  const { formular } = lage;
  return (
    bereichVon(formular, quelle.id) === 'anmeldung' ||
    bereichVon(formular, ziel.id) === 'person' ||
    personGrund(lage, ziel) === null
  );
}

/** **Die Fragen, auf die eine Regel schauen darf** – für alle Ziele zugleich; ohne Ziel jede, die für eines taugt. */
export function quellenFuer(lage: Lage, ziele: Feld[]): Feld[] {
  if (!freiSortierbar(lage.wer)) return gemeinsameQuellen(lage.formular, ziele);
  const alle = folge(lage.formular);
  return alle.filter((q) =>
    ziele.length
      ? ziele.every((z) => quelleGeht(lage, alle, z, q))
      : alle.some((z) => kannBedingungTragen(z) && quelleGeht(lage, alle, z, q)),
  );
}

/** **Die Felder, die eine Regel zeigen kann** – Gegenstück zu `quellenFuer`. */
export function zieleFuer(lage: Lage, bed: Bedingung): Feld[] {
  if (!freiSortierbar(lage.wer)) return zielKandidaten(lage.formular, bed);
  const alle = folge(lage.formular);
  return alle.filter(
    (z) =>
      kannBedingungTragen(z) &&
      bed.regeln.every((r) => {
        const q = alle.find((x) => x.id === r.feld);
        return !!q && quelleGeht(lage, alle, z, q);
      }),
  );
}

/** Der Satz im Fenster, wenn Fragen zur Person davor stehen, aber für dieses Ziel nicht zur Wahl sind; sonst `null`. */
export function quellenHinweis(lage: Lage, ziel: Feld): string | null {
  if (!freiSortierbar(lage.wer) || bereichVon(lage.formular, ziel.id) !== 'anmeldung') return null;
  const grund = personGrund(lage, ziel);
  if (!grund) return null;
  const alle = folge(lage.formular);
  const davor = alle.slice(
    0,
    alle.findIndex((f) => f.id === ziel.id),
  );
  const q = davor.find((f) => bereichVon(lage.formular, f.id) === 'person' && kannQuelle(f));
  return q ? `Fragen zur Person wie ${feldName(q)} gehen hier nicht als Bedingung: ${grund}` : null;
}

/** **Eine Regel anwenden** (Reiter „Bedingungen“) – `regelSetzen`, danach ziehen die Zuordnungen nach. */
export function regelAnwenden(
  e: Aufbau,
  alt: RegelZiel[],
  ziele: RegelZiel[],
  bed: Bedingung | AntwortBedingung | null,
): Formular {
  return zuPersonenfragen({ wer: e.wer, formular: regelSetzen(e.formular, alt, ziele, bed) });
}

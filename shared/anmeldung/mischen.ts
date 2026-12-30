import type { Feld, Formular } from './formular';
import type { Regel } from './bedingungen';
import { kastenMarkenKnapp, nieUebersprungen, reihe } from './reihe';

/**
 * **Felder frei mischen** (G2, nur wenn sich jede Person selbst anmeldet: `wer: 'einzeln'`). Das Formular speichert weiter
 * zwei Listen – einmal je Anmeldung, je Person –, daran hängen ChurchTools-Felder und Absenden. Die gemischte Stelle
 * steht als freiwillige Zahl `rang` am Feld. `folge` ist der einzige Leser, `mitFolge` der einzige Schreiber.
 *
 * **Die Zusage:** Lässt man alle `rang` weg, bleibt immer eine gültige Blockform (Anmeldungsfragen, Personenfragen, darunter
 * Preis und alles danach). Darauf stützen sich ein älteres Formular, das `rang` nicht kennt, und der Wechsel auf
 * „Weitere Personen“ oder „Kinder anmelden“ (`ohneRang`).
 *
 * Wie `reihe.ts` ohne Abhängigkeiten zur Laufzeit außer `reihe.ts` selbst: `bedingungen.ts` braucht `folge`.
 */

const alle = (fo: Formular): Feld[] => {
  const r = reihe(fo);
  return [...r.oben, ...r.person, ...r.unten];
};

/** Ist wirklich gemischt? Sonst gilt die Blockform. */
export function istGemischt(fo: Formular): boolean {
  return alle(fo).some((f) => f.rang !== undefined);
}

/**
 * **Die eine Reihenfolge aller Felder.** Ohne `rang` genau die von `reihe`. Ein Feld ohne `rang` in einem gemischten
 * Formular (gerade dazugekommen) steht hinter seinem Vorgänger aus der eigenen Liste.
 */
export function folge(fo: Formular): Feld[] {
  const block = alle(fo);
  if (!block.some((f) => f.rang !== undefined)) return block;
  const stelle = new Map<Feld, number>();
  const r = reihe(fo);
  for (const liste of [[...r.oben, ...r.unten], r.person] as Feld[][]) {
    let davor = -1;
    for (const f of liste) stelle.set(f, (davor = f.rang ?? davor));
  }
  // `sort` ist stabil: Bei gleicher Stelle bleibt der Vorgänger vorn, er steht schon in seiner Liste davor.
  return [...block].sort((a, b) => stelle.get(a)! - stelle.get(b)!);
}

const ohne = (f: Feld): Feld => {
  const { rang: _r, ...rest } = f;
  return rest;
};

/** **Ohne Mischung** – die Blockform. Nichts zu entfernen: dieselbe Angabe zurück. */
export function ohneRang(fo: Formular): Formular {
  if (!istGemischt(fo)) return fo;
  return { anmeldung: fo.anmeldung.map(ohne), person: fo.person.map(ohne) };
}

/**
 * Das zweite Namensfeld: Füllt die Person selbst aus, wird es nicht gezeichnet (`personNameVersteckt`) – seine Stelle sieht
 * niemand. Sichtbar wird es erst nach einem Wechsel auf „Kinder anmelden“ und in „Von Hand“, dort gehört es nach vorn.
 */
const istPersonName = (fo: Formular, f: Feld) =>
  f.typ === 'name' && fo.person.some((x) => x.id === f.id);

/**
 * **Die Reihenfolge schreiben.** `ids`: alle Kennungen in der gewünschten Folge (fehlt eine, kommt sie ans Ende). Ob eine
 * Frage je Person oder je Anmeldung gilt, ändert sich nie.
 *
 * 1. Beide Listen stehen in der Folge der Mischung, das Namensfeld der Person zuerst.
 * 2. `unterKasten` wird abgeleitet: ab der ersten Anmeldungsfrage hinter der letzten Personenfrage, spätestens ab dem Preis
 *    (er rechnet aus den Personen); gibt es beides nicht, ab dem Datenschutz.
 * 3. Sieht das genauso aus wie gewünscht, wird kein `rang` gespeichert – dann bleibt alles zeichengleich wie bisher.
 */
export function mitFolge(fo: Formular, ids: readonly string[]): Formular {
  // Doppelt genannt: Die erste Stelle zählt.
  const platz = new Map([...ids.entries()].reverse().map(([i, id]) => [id, i]));
  const gewuenscht = folge(fo)
    .map(ohne)
    .sort((a, b) => (platz.get(a.id) ?? Infinity) - (platz.get(b.id) ?? Infinity) || 0);
  const personIds = new Set(fo.person.map((f) => f.id));
  const zuSehen = (f: Feld) => f.zustand !== 'aus' && !istPersonName(fo, f);

  const name = gewuenscht.filter((f) => istPersonName(fo, f));
  const rest = gewuenscht.filter((f) => !istPersonName(fo, f));
  const person = rest.filter((f) => personIds.has(f.id));
  const anmeldung = rest.filter((f) => !personIds.has(f.id));

  const letztePerson = rest.map((f) => personIds.has(f.id) && zuSehen(f)).lastIndexOf(true);
  const nachPerson =
    letztePerson < 0 ? -1 : anmeldung.findIndex((f) => rest.indexOf(f) > letztePerson);
  const preis = anmeldung.findIndex((f) => f.typ === 'price');
  const kandidaten = [nachPerson, preis].filter((i) => i >= 0);
  const ab = kandidaten.length
    ? Math.min(...kandidaten)
    : anmeldung.findIndex((f) => nieUebersprungen(f));
  const block = kastenMarkenKnapp({
    anmeldung: anmeldung.map(({ unterKasten: _u, ...f }, i) =>
      ab >= 0 && i >= ab ? { ...f, unterKasten: true as const } : f,
    ),
    person: [...name, ...person],
  });

  const gleich = (a: Feld[], b: Feld[]) =>
    a.length === b.length && a.every((f, i) => f.id === b[i].id);
  if (gleich(alle(block).filter(zuSehen), rest.filter(zuSehen))) return block;

  // Das Namensfeld steht direkt vor der ersten anderen Personenfrage.
  const erste = rest.findIndex((f) => personIds.has(f.id));
  const mitName = [...rest.slice(0, erste), ...name, ...rest.slice(erste)];
  const rang = new Map(mitName.map((f, i) => [f.id, i]));
  const setzen = (f: Feld): Feld => ({ ...f, rang: rang.get(f.id)! });
  return { anmeldung: block.anmeldung.map(setzen), person: block.person.map(setzen) };
}

/** Die Kennungen mit `id` vor `vorId` – bei `null` oder unbekanntem `vorId` am Ende. */
export function davorSetzen(ids: readonly string[], id: string, vorId: string | null): string[] {
  const i = vorId === null ? -1 : ids.indexOf(vorId);
  return i < 0 ? [...ids, id] : [...ids.slice(0, i), id, ...ids.slice(i)];
}

/** **Ein Feld verschieben**: vor `vorId`, bei `null` ganz ans Ende, ebenso, wenn es `vorId` nicht mehr gibt. */
export function mischVerschieben(fo: Formular, feldId: string, vorId: string | null): Formular {
  const ids = folge(fo).map((f) => f.id);
  if (feldId === vorId || !ids.includes(feldId)) return fo;
  const rest = ids.filter((id) => id !== feldId);
  return mitFolge(fo, davorSetzen(rest, feldId, vorId));
}

/** **Alle Regeln an einem Feld** – die der Frage und die ihrer einzelnen Antworten. */
export function regelnVon(f: Feld): Regel[] {
  return [f.bed, ...Object.values(f.antwortBed ?? {})].flatMap((b) => b?.regeln ?? []);
}

/** Steht die Quelle vor der Frage, die von ihr abhängt – über beide Listen hinweg? */
export function stehtDavor(fo: Formular, quelleId: string, zielId: string): boolean {
  const ids = folge(fo).map((f) => f.id);
  const q = ids.indexOf(quelleId);
  return q >= 0 && q < ids.indexOf(zielId);
}

/**
 * **Was steht durch die Änderung neu vor seiner Quelle?** `null` = nichts. Sonst könnte eine Pflichtfrage erst erscheinen,
 * wenn ihre Seite schon vorbei ist. Nur was neu dazukommt – eine schon bestehende Lage sperrt nichts. Den Satz dazu
 * baut `bedingungen.ts`. Nur für den Baukasten: Im Formular liefe die Regel auch über bestehende Veranstaltungen und
 * blendete dort Fragen aus.
 */
export function neuVorQuelle(alt: Formular, neu: Formular): { ziel: Feld; quelle: Feld } | null {
  const paare = (fo: Formular) => {
    const f = folge(fo);
    const stelle = new Map(f.map((x, i) => [x.id, i]));
    return f.flatMap((ziel, i) =>
      regelnVon(ziel)
        .filter((r) => (stelle.get(r.feld) ?? -1) > i)
        .map((r) => ({ ziel, quelle: f[stelle.get(r.feld)!] })),
    );
  };
  const schluessel = (p: { ziel: Feld; quelle: Feld }) => `${p.ziel.id}|${p.quelle.id}`;
  const vorher = new Set(paare(alt).map(schluessel));
  return paare(neu).find((p) => !vorher.has(schluessel(p))) ?? null;
}

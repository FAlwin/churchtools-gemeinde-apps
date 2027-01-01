/**
 * **Wer in der Einteilung als Mitarbeiter zählt** (H4, PR 5a): immer die Leitung der Veranstaltung, dazu wer auf die
 * gewählte Frage mit einer der angehakten Antworten geantwortet hat. Keine Frage oder keine Antwort heißt Teilnehmer.
 *
 * Gemerkt wird die **Nummer** der Antwort, nie ihr Wortlaut: Umbenennen ändert nichts, und im Speicher der Erweiterung
 * (lesbar für alle, die sie nutzen) steht nichts über den Inhalt der Frage.
 */
import { eigeneFelderAus, eigeneNummer } from './eigeneFelder';
import type { PersonenWahl } from './einteilung';
import { rohWert } from './feldwert';
import type { Feld, OeffentlicheEinstellungen } from './formular';
import type { CtGruppenfeld, MitgliedRoh } from './mitgliederstand';

export interface MitarbeiterFrage {
  /** Nummer des Felds in ChurchTools. */
  feld: number;
  frage: string;
  antworten: { id: string; name: string }[];
}

/** Ein Kästchen hat in ChurchTools keine Antworten, nur an oder aus. */
const ANGEKREUZT = '1';

const FESTE_ANTWORTEN = new Set(['select', 'radioselect', 'multiselect', 'checkbox']);
export const hatFesteAntworten = (f: Pick<CtGruppenfeld, 'fieldTypeCode'>): boolean =>
  FESTE_ANTWORTEN.has(f.fieldTypeCode ?? '');

/**
 * **Die Fragen mit festen Antworten,** an denen sich Mitarbeiter erkennen lassen, dazu die Auswahlfelder der Gemeinde.
 * Fragen „einmal je Anmeldung“ oder „nur für die erste Person“ nur, wenn sich jede Person selbst anmeldet: Sonst steht
 * die Antwort allein bei der ersten Person, und alle übrigen zählten still als Teilnehmer.
 *
 * `benutzt` = Felder, in denen bei jemandem etwas steht; `ohne` = Felder, an denen eine Einteilung hängt; `gewaehlt` ist
 * immer dabei, solange es das Feld gibt (auch wenn die Frage inzwischen ausgeblendet ist).
 */
export function mitarbeiterFragen(
  e: OeffentlicheEinstellungen,
  felder: ReadonlyMap<number, CtGruppenfeld>,
  benutzt: ReadonlySet<number>,
  ohne: readonly number[],
  gewaehlt: number | null = null,
): MitarbeiterFrage[] {
  const { formular } = e;
  const eine = (ct: CtGruppenfeld | undefined, frage: string): MitarbeiterFrage[] => {
    if (!ct || ohne.includes(ct.id) || !hatFesteAntworten(ct)) return [];
    const antworten =
      ct.fieldTypeCode === 'checkbox'
        ? [{ id: ANGEKREUZT, name: 'angekreuzt' }]
        : (ct.options ?? []).map((o) => ({ id: String(o.id), name: o.name }));
    return antworten.length ? [{ feld: ct.id, frage: frage || ct.name, antworten }] : [];
  };
  const fragen: [Feld, number | null | undefined][] = [
    ...(e.wer === 'einzeln' ? formular.anmeldung : []),
    ...formular.person,
  ]
    .filter((f) => f.zustand !== 'aus' && !(f.nurErste && e.wer !== 'einzeln'))
    .map((f) => [f, e.ctFelder[f.id]]);
  for (const f of eigeneFelderAus(e, felder, benutzt)) fragen.push([f, eigeneNummer(f)]);
  const alle = fragen.flatMap(([f, nr]) => eine(nr ? felder.get(nr) : undefined, f.frage));
  return gewaehlt === null || alle.some((f) => f.feld === gewaehlt)
    ? alle
    : [...alle, ...eine(felder.get(gewaehlt), '')];
}

/** „Mitarbeiter“ als eigenes Wort, auch „Mitarbeiterin“ und „Mitarbeiter:in“ – nicht „Mitarbeiterkind“. */
const MITARBEITER = /(?<!\p{L})mitarbeiter(innen|in|[:*_/]-?in(nen)?)?(?![\p{L}-])/iu;
const VERNEINT = /(?<!\p{L})(kein\p{L}*|nicht)(?!\p{L})/iu;
const passt = (text: string) => MITARBEITER.test(text) && !VERNEINT.test(text);

/** Die Antworten dieser Frage, in denen „Mitarbeiter“ steht – beim Kästchen zählt der Text daneben. */
export function vorgeschlagen(f: MitarbeiterFrage): string[] {
  return f.antworten
    .filter((a) => passt(a.id === ANGEKREUZT && f.antworten.length === 1 ? f.frage : a.name))
    .map((a) => a.id);
}

/**
 * Womit eine neue Einteilung beginnt, und was die Einstellungen einer bestehenden vorschlagen. Nur wenn **genau eine**
 * Frage eine passende Antwort hat: Bei mehreren wäre jede Wahl geraten, dann zählt nur die Leitung.
 */
export function mitarbeiterVorgabe(
  fragen: readonly MitarbeiterFrage[],
): PersonenWahl['mitarbeiter'] {
  const passend = fragen
    .map((f) => ({ feld: f.feld, antworten: vorgeschlagen(f) }))
    .filter((f) => f.antworten.length > 0);
  return passend.length === 1 ? passend[0] : null;
}

/** Was jemand in einem Feld mit festen Antworten gewählt hat – Nummern, leer ohne Antwort. */
export function antwortNummern(m: MitgliedRoh, feld: number): string[] {
  const w = rohWert(m.fields?.find((f) => Number(f.id) === feld)?.value);
  if (w === null) return [];
  return (Array.isArray(w) ? w : [w]).map((x) => (x === 'true' ? ANGEKREUZT : x.trim()));
}

export function istMitarbeiter(
  p: { inLeitung: boolean; antworten: Readonly<Record<number, readonly string[]>> },
  wahl: PersonenWahl['mitarbeiter'],
): boolean {
  return (
    p.inLeitung || (!!wahl && !!p.antworten[wahl.feld]?.some((id) => wahl.antworten.includes(id)))
  );
}

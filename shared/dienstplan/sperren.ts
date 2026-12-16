/**
 * **Gesperrte Plätze** (Bauplan Zauberstab, Scheibe Z2): Ein Planer kann einen Platz (Termin + Dienst + Platznummer) für den
 * Zauberstab sperren. Der Zauberstab lässt ihn frei; von Hand eintragen geht weiter. Nur Regeln, keine Netzwerk-Technik –
 * **die eine Stelle** für „ist dieser Platz gesperrt?“ (`istGesperrt`); der Zauberstab-Filter, „Personen“ und „Wer kann?“
 * rufen sie auf. Das Schreiben steht in `sperrenSpeichern.ts`, das Lesen in `entwuerfe.ts` (`Schubladeninhalt.sperren`).
 *
 * Gespeichert: **ein Dokument je Dienstgruppe in der Entwurfs-Schublade** (`schublade()` in `entwuerfe.ts`), erkennbar an
 * `art: 'dienstplaner-sperren'` – neben den Entwürfen und der Personenliste. Kompakt: je Termin `[Tag, { Dienst → Nummern }]`,
 * damit es in einen Wert passt (`MAX_ZEICHEN`). Der Tag dient nur zum Aufräumen (Termine werden verschoben, alte Einträge
 * fallen nach `VORRANG_AUFBEWAHREN_TAGE` Tagen weg).
 *
 * **Die Platznummer** (`platzNr`): ChurchTools gibt einem einzigen Platz `index: null`, bei zweien heißt er `1` – so bleibt die
 * Sperre beim Wechsel 1 ↔ 2 am selben Platz, ohne Umzug. Beim Verkleinern nimmt ChurchTools **freie** Plätze von hinten weg;
 * ein übrig bleibender freier Platz behält seine Nummer. Darum zieht die Sperre nicht um (anders als die Entwürfe, die
 * `umnummerieren.ts` mitnimmt – denn dort liegt der Entwurf auch an einem BELEGTEN Platz, der beim Aufrücken eine neue Nummer
 * bekommen kann).
 *
 * **Nie still „keine Sperren“:** Ein Dokument dieser Art, das wir nicht lesen (andere Fassung, kaputte Form), heißt
 * `'unlesbar'` – es wird weder angenommen noch überschrieben (`sperrenAus`).
 */
import { z } from 'zod';
import { tageBis } from '../ct/datum';
import type { Wert } from '../ct/modulDaten';
import { VORRANG_AUFBEWAHREN_TAGE } from './aufbewahren';
import type { PlatzOrt } from './einteilen';

/** Die Art des Werts in der Schublade – daran erkennen die Leser, was von ihnen ist. */
export const SPERREN_ART = 'dienstplaner-sperren';
export const SPERREN_FASSUNG = 1;

/** `eventId` (als Text) → `[Tag, { serviceId (als Text) → Platznummern }]`. */
export type SperrTermine = Record<string, [string, Record<string, number[]>]>;

export interface Sperren {
  /** Zählt bei jedem Speichern hoch – wie bei den Entwürfen. */
  version: number;
  /** ISO-Zeitpunkt des letzten Speicherns. */
  zeit: string;
  termine: SperrTermine;
}

/** Die Nummer des Platzes, wie die Sperre sie merkt: `index ?? 1` (ein einziger Platz hat `index: null`). */
export const platzNr = (index: number | null): number => index ?? 1;

// ── Lesen ────────────────────────────────────────────────────────────────────

const id = z.string().regex(/^[1-9]\d{0,9}$/);

const sperrenSchema = z.strictObject({
  art: z.literal(SPERREN_ART),
  fassung: z.literal(SPERREN_FASSUNG),
  version: z.number().int().min(0),
  zeit: z.string().min(1),
  termine: z.record(
    id,
    z.tuple([
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      z.record(id, z.array(z.number().int().min(1))),
    ]),
  ),
});

/**
 * Ein Wert → Sperren.
 *  - `null`: der Wert ist **nicht von dieser Art** (fremd, kein JSON) – er geht uns nichts an.
 *  - `'unlesbar'`: er trägt unsere Art, ist aber in einer anderen Fassung oder nicht in der erwarteten Form. **Nie als „keine
 *    Sperren“ behandeln** und nie überschreiben – er stammt womöglich aus einer neueren Fassung.
 * (Die Art wird hier selbst geprüft: `inhaltAus` unterscheidet „fremd“ und „kaputt“ nicht.)
 */
export function sperrenAus(wert: Wert): Sperren | 'unlesbar' | null {
  let roh: unknown;
  try {
    roh = JSON.parse(wert.value);
  } catch {
    return null;
  }
  if ((roh as { art?: unknown } | null)?.art !== SPERREN_ART) return null;
  const r = sperrenSchema.safeParse(roh);
  if (!r.success) return 'unlesbar';
  return { version: r.data.version, zeit: r.data.zeit, termine: r.data.termine };
}

/** **Die eine Regel:** Ist dieser Platz gesperrt? Ohne Sperren (`null`) nie. */
export function istGesperrt(sperren: Sperren | null, ort: PlatzOrt): boolean {
  const dienste = sperren?.termine[String(ort.eventId)]?.[1];
  return !!dienste?.[String(ort.serviceId)]?.includes(platzNr(ort.index));
}

// ── Ändern ───────────────────────────────────────────────────────────────────

/**
 * Eine Änderung – **absolut**, nicht „umschalten“: `sperren` sollen danach gesperrt, `oeffnen` danach offen sein. Auf den
 * frischen Stand gelegt und bei einem zweiten Versuch (ein früherer kam doch an) ohne Wirkung.
 * `tage`: die Tage der geladenen Termine (`eventId` → `JJJJ-MM-TT`) – damit wird der Tag schon vorhandener Einträge
 * aufgefrischt (Termine werden verschoben) und der Tag neuer Einträge bekannt.
 * Steht ein Ort in beiden Listen, gilt `sperren`.
 */
export interface SperrAenderung {
  sperren: PlatzOrt[];
  oeffnen: PlatzOrt[];
  tage: ReadonlyMap<number, string>;
}

const schluessel = (o: PlatzOrt): string => `${o.eventId}|${o.serviceId}|${platzNr(o.index)}`;

/**
 * **Was die Änderung wirklich bewirkt** – nur die Orte, die sich ändern (schon Gesperrtes nicht noch einmal sperren, schon
 * Offenes nicht öffnen), je einmal. Dafür „Rückgängig“ und die Zählung („3 Plätze gesperrt“).
 */
export function bewirkt(
  alt: Sperren | null,
  a: SperrAenderung,
): { sperren: PlatzOrt[]; oeffnen: PlatzOrt[] } {
  const gesehen = new Set<string>();
  const nimm = (liste: PlatzOrt[], gilt: (o: PlatzOrt) => boolean): PlatzOrt[] =>
    liste.filter((o) => {
      const k = schluessel(o);
      if (gesehen.has(k) || !gilt(o)) return false;
      gesehen.add(k);
      return true;
    });
  const sperren = nimm(a.sperren, (o) => !istGesperrt(alt, o));
  const sperrKeys = new Set(a.sperren.map(schluessel));
  const oeffnen = nimm(a.oeffnen, (o) => !sperrKeys.has(schluessel(o)) && istGesperrt(alt, o));
  return { sperren, oeffnen };
}

/**
 * **Die neuen `termine`** aus dem frischen Stand und der Änderung: Tage vorhandener Einträge auffrischen, öffnen, sperren,
 * dann aufräumen (Termine, die länger als `VORRANG_AUFBEWAHREN_TAGE` Tage vor `heute` liegen, fallen weg; leere Dienste und
 * Termine ebenso). Nummern je Dienst sortiert und ohne Doppelte. Ändert nichts am übergebenen `alt`.
 *
 * **Wirft** (Programmierfehler), wenn ein Ort gesperrt werden soll, dessen Tag weder in `tage` noch im vorhandenen Eintrag
 * steht: Ihn einfach wegzulassen wäre ein stiller Verlust.
 */
export function aendereSperren(
  alt: Sperren | null,
  a: SperrAenderung,
  heute: string,
): SperrTermine {
  const neu: Record<string, [string, Map<string, Set<number>>]> = {};
  for (const [eid, [tag, dienste]] of Object.entries(alt?.termine ?? {})) {
    neu[eid] = [
      a.tage.get(Number(eid)) ?? tag,
      new Map(Object.entries(dienste).map(([sid, nrn]) => [sid, new Set(nrn)])),
    ];
  }
  for (const o of a.oeffnen) {
    neu[String(o.eventId)]?.[1].get(String(o.serviceId))?.delete(platzNr(o.index));
  }
  for (const o of a.sperren) {
    const eid = String(o.eventId);
    let e = neu[eid];
    if (!e) {
      const tag = a.tage.get(o.eventId);
      if (tag === undefined)
        throw new RangeError(`Termin ${o.eventId}: Tag unbekannt – die Sperre ginge verloren`);
      const leer: [string, Map<string, Set<number>>] = [tag, new Map<string, Set<number>>()];
      e = neu[eid] = leer;
    }
    const sid = String(o.serviceId);
    let nrn = e[1].get(sid);
    if (!nrn) e[1].set(sid, (nrn = new Set()));
    nrn.add(platzNr(o.index));
  }
  const aus: SperrTermine = {};
  for (const [eid, [tag, dienste]] of Object.entries(neu)) {
    if (tageBis(tag, heute) > VORRANG_AUFBEWAHREN_TAGE) continue;
    const je: Record<string, number[]> = {};
    for (const [sid, nrn] of dienste) if (nrn.size > 0) je[sid] = [...nrn].sort((x, y) => x - y);
    if (Object.keys(je).length > 0) aus[eid] = [tag, je];
  }
  return aus;
}

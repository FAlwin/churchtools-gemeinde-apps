/**
 * **Bedingungen im Formular** (Etappe F1a, Entwurf `f1-bedingungen-nachweise-v1`, Alwin 11.11.2026) – eine Frage nur
 * zeigen, wenn …; eine einzelne Antwort nur wählbar, wenn …. Die EINE Stelle für diese Regeln: das öffentliche
 * Formular, die Pflichtprüfung (`pruefeAntworten`), die Anmeldung von Hand, die Vorschau (über
 * `ui/anmeldeformular/useBedingungen.ts`) und das Absenden (`anmeldungAufbauen`, `buchungAus`) lesen hier.
 *
 * - Wie bei Tally: beliebig viele Bedingungen je Frage, „eine reicht“ oder „alle müssen“.
 * - Als Quelle gehen nur Fragen **davor** – so entstehen keine Kreise. Eine Frage je Person darf zusätzlich auf jede
 *   Kontakt-Frage schauen, eine Kontakt-Frage nie auf eine Frage je Person (Klick-Runde 4).
 * - Ist die Quelle selbst ausgeblendet, gilt ihre Bedingung als nicht erfüllt.
 * - Pflicht gilt nur, solange die Frage zu sehen ist. Beim Absenden wird Ausgeblendetes geleert (`leeren`), sonst
 *   stünde in ChurchTools eine Antwort, die die Person zuletzt nicht mehr gesehen hat.
 * - Eine Antwort mit Bedingung wird ausgegraut (mit Hinweis) oder ausgeblendet. Wird eine schon gewählte Antwort
 *   ungültig, löst das Formular die Wahl und sagt warum (`ungueltigeAntworten`).
 *
 * Nur `import type` aus `formular.ts` – `formular.ts` braucht diese Datei zur Laufzeit (Pflichtprüfung, Schema).
 */
import { z } from 'zod';
import type { Antwort, Antworten, Feld, Formular } from './formular';
import { freiGewaehlt, freiName, freiSchluessel } from './freieAntwort';
import { folge, regelnVon } from './mischen';
import { nieUebersprungen } from './reihe';

/**
 * Höchstlänge einer Antwort – dieselbe für die Antworten selbst, ausgeblendete, die freie Antwort und Bedingungen
 * (`formular.ts`). 255 seit F5a: ChurchTools speichert Optionen mit 255 Zeichen vollständig, auch die anonyme Wahl
 * klappt (gemessen F0, 08.11.2026); die AC-Anmeldung braucht 84 und 88.
 */
export const ANTWORT_MAX = 255;
/** Höchstlänge des freiwilligen Kurznamens einer Frage (Klick-Runde 4). */
export const KURZ_MAX = 40;

export type Vergleich = 'ist' | 'istNicht' | 'enthaelt' | 'enthaeltNicht' | 'ausgefuellt' | 'leer';

export interface Regel {
  /** `id` der Quell-Frage. */
  feld: string;
  op: Vergleich;
  /** Die Antwort bei `ist`, `istNicht`, `enthaelt`, `enthaeltNicht`. */
  wert?: string;
}

export interface Bedingung {
  /** `eine` = eine Regel reicht, `alle` = alle müssen zutreffen. */
  modus: 'eine' | 'alle';
  regeln: Regel[];
}

/** Bedingung an einer einzelnen Antwort: sonst ausgrauen (mit Hinweis) oder ausblenden (Alwin, 11.11.2026). */
export interface AntwortBedingung extends Bedingung {
  art: 'grau' | 'weg';
  /** Hinweis neben der ausgegrauten Antwort, z. B. „nur für Getaufte“. */
  grund?: string;
}

const VERGLEICHE = ['ist', 'istNicht', 'enthaelt', 'enthaeltNicht', 'ausgefuellt', 'leer'] as const;
const regelSchema = z.object({
  feld: z.string().min(1).max(20),
  op: z.enum(VERGLEICHE),
  wert: z.string().max(ANTWORT_MAX).optional(),
});
export const bedingungSchema = z.object({
  modus: z.enum(['eine', 'alle']),
  regeln: z.array(regelSchema).min(1).max(10),
});
export const antwortBedingungSchema = bedingungSchema.extend({
  art: z.enum(['grau', 'weg']),
  grund: z.string().max(KURZ_MAX).optional(),
});

/** Die festen Antworten einer Auswahlfrage – bei „Ja / Nein“ fest, ohne die freie Antwort. */
export const JA_NEIN = ['Ja', 'Nein'];
export function festeAntworten(x: Feld): string[] {
  return x.typ === 'janein' ? JA_NEIN : x.antworten;
}

/**
 * **Antwortmöglichkeiten einer Auswahlfrage** – die festen und am Ende die freie (F3). Die EINE Stelle dafür: Optionen
 * in ChurchTools (`ctAblage`), Quellen und Werte der Bedingungen, Auswahlliste im Formular.
 */
export function wahlAntworten(x: Feld): string[] {
  const frei = freiName(x);
  return frei === null ? festeAntworten(x) : [...festeAntworten(x), frei];
}

/** Fragen mit Antwortmöglichkeiten – nur sie können einzelne Antworten an Bedingungen knüpfen. */
const MIT_WAHL = new Set<Feld['typ']>(['janein', 'radio', 'select', 'multi']);
/** Was als Quelle einer Bedingung taugt (nicht: Text-Bausteine, Name, Unterschrift …). */
const QUELLE = new Set<Feld['typ']>([
  'janein',
  'radio',
  'select',
  'multi',
  'check',
  'text',
  'textarea',
  'number',
  'date',
  'tel',
  'email',
]);

/** Welche Vergleiche eine Quelle kennt – auch für das Fenster im Baukasten (F1c). */
export function vergleicheFuer(q: Feld): Vergleich[] {
  if (q.typ === 'multi') return ['enthaelt', 'enthaeltNicht', 'ausgefuellt', 'leer'];
  if (MIT_WAHL.has(q.typ)) return ['ist', 'istNicht', 'ausgefuellt', 'leer'];
  return ['ausgefuellt', 'leer'];
}
const mitWert = (op: Vergleich) => op !== 'ausgefuellt' && op !== 'leer';

/** **Kurzname** einer Frage – der eigene, sonst die Frage gekürzt (Regel-Liste, Bedingungs-Fenster). */
export function kurzname(x: Feld, max = 45): string {
  const k = x.kurz?.trim();
  if (k) return k;
  const t = x.frage.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/**
 * **Die Überschrift einer Frage** (Paket D, Fund 23) – überall, wo eine Frage als Spalte, Auswahl oder Kopf steht
 * (Tabelle, Spalten-Fenster, Druckliste): der eigene Kurzname, sonst die ganze Frage (die Oberfläche kürzt lange per
 * CSS, mit `title`). Der Feldname in ChurchTools bleibt, wie er ist. Die EINE Stelle dafür.
 */
export const ueberschrift = (x: Feld): string => kurzname(x, Infinity);

const PRAEPOSITION = '(?:in|für|mit|auf|von|an|bei|zu|aus|nach|um|über|durch|gegen|ohne)';
/** „Welche/r/m/n …“ – danach folgt das Hauptwort. */
const WELCH = new RegExp(`^(?:${PRAEPOSITION}\\s+)?(?:welch\\p{L}*|wie\\s+viele)\\s+(.+)$`, 'iu');
/** „Bist du …?“, „Hast du …?“ – danach folgt, worum es geht („getauft“). */
const VERB_DU =
  /^(?:bist|hast|warst|hattest|kannst|darfst|willst|möchtest|brauchst|nimmst)\s+(?:du|ihr)\s+(.+)$/iu;
const ARTIKEL = /^(?:ein|eine|einen|einem|einer|der|die|das|den|dem)\s+/iu;
const WORT = /^[\p{L}\d][\p{L}\d-]*/u;

const gross = (t: string) => t.charAt(0).toLocaleUpperCase('de') + t.slice(1);

/**
 * **Ein Vorschlag für den Kurznamen** (Paket D, Fund 23) – aus festen Regeln, ohne KI: Fragewort samt Präposition und
 * Verb fallen weg, das Hauptwort bleibt; ein Klammerzusatz am Ende bleibt stehen. „In welcher Gemeinde bist du
 * Mitglied?“ → „Gemeinde“, „Bist du getauft?“ → „Getauft“. `null`, wenn die Regeln nichts Sinnvolles finden (kurzer
 * Name wie „Mobilfunknummer“, langer Aussagesatz) oder der Vorschlag zu lang für ein Kurzname-Feld wäre.
 */
export function kurznameVorschlag(frage: string): string | null {
  const t = frage.trim();
  const klammer = /^(.*?)\s*(\([^()]*\))\s*$/u.exec(t);
  const kern = (klammer ? klammer[1] : t).replace(/[?.!:\s]+$/u, '');
  const welch = WELCH.exec(kern)?.[1];
  const verb = VERB_DU.exec(kern)?.[1];
  if (welch === undefined && verb === undefined) return null;
  let name: string | undefined;
  if (welch !== undefined) {
    // Nach „welche“ das erste Hauptwort (groß geschrieben) unter den ersten beiden Wörtern – „welche weiteren Allergien“.
    const hauptwort = welch
      .replace(ARTIKEL, '')
      .split(/\s+/u)
      .slice(0, 2)
      .find((w) => /^\p{Lu}/u.test(w));
    name = hauptwort && WORT.exec(hauptwort)?.[0];
  } else {
    // „Bist du getauft?“ – ein bis zwei Wörter; mehr ist ein Satz, kein Name.
    const worte = verb!.replace(ARTIKEL, '').split(/\s+/u);
    name = worte.length <= 2 ? worte.join(' ') : undefined;
  }
  if (!name) return null;
  const voll = gross(klammer ? `${name} ${klammer[2]}` : name);
  return voll.length > KURZ_MAX ? null : voll;
}

/**
 * **Wie ein Feld in Sätzen heißt** – „Kurzname“, ein Schritt als Schritt „Name“ (F2c: Sonst stünde in Regel-Liste und
 * Meldungen „Team“, und niemand wüsste, dass eine ganze Seite gemeint ist). Die EINE Stelle für Meldungen und Listen.
 */
export function feldName(x: Feld): string {
  const n = `„${kurzname(x)}“`;
  return x.typ === 'schritt' ? `Schritt ${n}` : n;
}

/**
 * **Zu welchem Schritt ein Feld gehört** (F2a): der letzte eingeschaltete Baustein „Neuer Schritt“ davor – in der
 * Reihenfolge, in der das Formular sie zeigt (`folge`: Anmeldungsfragen oben, Personen, Anmeldungsfragen unten – oder gemischt).
 * `null` = Schritt 1 (oder ein Formular ohne Schritte). Ein Schritt gehört zu keinem anderen; Preis und Datenschutz
 * gehören zu keinem (`nieUebersprungen`) – so blendet sie kein übersprungener Schritt aus.
 */
export function schrittVon(f: Formular, x: Feld): Feld | null {
  if (x.typ === 'schritt' || nieUebersprungen(x)) return null;
  const istSchritt = (y: Feld) => y.typ === 'schritt' && y.zustand !== 'aus';
  const alle = folge(f);
  const i = alle.findIndex((y) => y.id === x.id);
  if (i < 0) return null;
  return alle.slice(0, i).filter(istSchritt).at(-1) ?? null;
}

/** Wo ein Feld steht: Teil und Stelle. */
function ortVon(f: Formular, id: string): { teil: 'anmeldung' | 'person'; i: number } | null {
  const a = f.anmeldung.findIndex((x) => x.id === id);
  if (a >= 0) return { teil: 'anmeldung', i: a };
  const p = f.person.findIndex((x) => x.id === id);
  return p >= 0 ? { teil: 'person', i: p } : null;
}

/** Taugt die Frage als Quelle? Ausgeschaltete werden nicht gefragt – eine Bedingung darauf könnte nie zutreffen. */
export const kannQuelle = (x: Feld) => QUELLE.has(x.typ) && x.zustand !== 'aus';

/** Darf `ziel` auf `quelle` schauen? Davor im selben Teil – oder jede Kontakt-Frage für eine Frage je Person. */
export function quelleErlaubt(f: Formular, ziel: Feld, quelle: Feld): boolean {
  const z = ortVon(f, ziel.id);
  const q = ortVon(f, quelle.id);
  if (!z || !q || !kannQuelle(quelle)) return false;
  if (q.teil === z.teil) return q.i < z.i;
  return z.teil === 'person' && q.teil === 'anmeldung';
}

/** Die Fragen, die `ziel` als Quelle nehmen darf – für das Fenster im Baukasten. */
export function moeglicheQuellen(f: Formular, ziel: Feld): Feld[] {
  return [...f.anmeldung, ...f.person].filter((q) => quelleErlaubt(f, ziel, q));
}

const gefuellt = (w: Antwort) =>
  Array.isArray(w)
    ? w.length > 0
    : typeof w === 'boolean'
      ? w
      : typeof w === 'string'
        ? w.trim() !== ''
        : w !== undefined && w !== null;

/**
 * Die Antworten, in denen eine Frage nachschlägt: die der Person (Frage je Person) und die der Anmeldung. Ohne
 * Person (`person` = undefined) gelten nur Kontakt-Fragen.
 */
interface Blick {
  f: Formular;
  a: Antworten;
  person?: number;
}

function antwortVon(b: Blick, q: Feld): Antwort {
  const ort = ortVon(b.f, q.id);
  if (!ort) return undefined;
  if (ort.teil === 'anmeldung') return b.a.anmeldung[q.id];
  return b.person === undefined ? undefined : b.a.personen[b.person]?.[q.id];
}

/** Der Weg der Prüfung bis hierher – welche Fragen (und für wen) gerade geprüft werden. Erkennt einen Kreis. */
type Weg = readonly string[];

function regelErfuellt(b: Blick, ziel: Feld, r: Regel, weg: Weg): boolean {
  const q = [...b.f.anmeldung, ...b.f.person].find((x) => x.id === r.feld);
  // Kaputte Regel (Quelle weg oder an falscher Stelle) gilt als nicht erfüllt – `bedingungFehler` meldet sie.
  if (!q || !quelleErlaubt(b.f, ziel, q)) return false;
  if (!sichtbarIntern(b, q, weg)) return false;
  const w = antwortVon(b, q);
  switch (r.op) {
    case 'ist':
      return w === r.wert;
    case 'istNicht':
      return gefuellt(w) && w !== r.wert;
    case 'enthaelt':
      return Array.isArray(w) && r.wert !== undefined && w.includes(r.wert);
    case 'enthaeltNicht':
      return !Array.isArray(w) || r.wert === undefined || !w.includes(r.wert);
    case 'ausgefuellt':
      return gefuellt(w);
    case 'leer':
      return !gefuellt(w);
  }
}

function erfuellt(b: Blick, ziel: Feld, bed: Bedingung, weg: Weg): boolean {
  if (bed.regeln.length === 0) return true;
  return bed.modus === 'alle'
    ? bed.regeln.every((r) => regelErfuellt(b, ziel, r, weg))
    : bed.regeln.some((r) => regelErfuellt(b, ziel, r, weg));
}

function sichtbarIntern(blick: Blick, x: Feld, bisher: Weg): boolean {
  // Eine Anmeldungsfrage gibt es nur einmal, egal für welche Person gerade geprüft wird – sonst zählte derselbe Kreis
  // (unten) je Person als neuer Weg, und bei vielen Personen liefe die Prüfung wieder sehr lange.
  const einmal = ortVon(blick.f, x.id)?.teil === 'anmeldung';
  const b = einmal ? { ...blick, person: undefined } : blick;
  // Ein Kreis (z. B. ein Schritt, der an einer Frage aus ihm selbst hängt) ist nie erfüllt. Ohne diese Bremse liefe die
  // Prüfung endlos: Mit mehreren Regeln oder Personen verdoppelt sie sich in jeder Runde.
  const hier = `${x.id}/${b.person ?? ''}`;
  if (bisher.includes(hier)) return false;
  const weg = [...bisher, hier];
  if (x.bed && !erfuellt(b, x, x.bed, weg)) return false;
  // F2a: Wird der Schritt übersprungen (Bedingung am Schritt), ist auch jedes Feld darin nicht zu sehen – dieselbe
  // Stelle für Pflicht, Leeren beim Absenden, Nachprüfung und Anzeige.
  const s = schrittVon(b.f, x);
  if (!s) return true;
  return einmal ? schrittIntern(b, s, weg) : sichtbarIntern(b, s, weg);
}

/** Wird der Schritt gezeigt? Bei den Fragen je Person genügt es, wenn er für irgendeine Person gilt. */
function schrittIntern(b: Blick, s: Feld, weg: Weg): boolean {
  return ortVon(b.f, s.id)?.teil === 'person' && b.a.personen.length > 0
    ? b.a.personen.some((_, person) => sichtbarIntern({ ...b, person }, s, weg))
    : sichtbarIntern(b, s, weg);
}

/**
 * **Wird der Schritt gezeigt?** Die EINE Regel für seine Seite (`seiteSichtbar`) und für die Anmeldungsfragen darin,
 * die unter dem Kasten stehen. Vorher hatte jede ihre eigene: Die Seite erschien, die Pflichtfrage darauf nicht.
 */
export function schrittGezeigt(f: Formular, s: Feld, a: Antworten): boolean {
  return schrittIntern({ f, a }, s, []);
}

/** **Ist die Frage gerade zu sehen?** `person` = Index der Person bei Fragen je Person. */
export function feldSichtbar(f: Formular, x: Feld, a: Antworten, person?: number): boolean {
  return sichtbarIntern({ f, a, person }, x, []);
}

/** **Ist diese Antwort gerade wählbar?** Ohne Bedingung immer. */
export function antwortFrei(
  f: Formular,
  x: Feld,
  antwort: string,
  a: Antworten,
  person?: number,
): boolean {
  const bed = x.antwortBed?.[antwort];
  return !bed || erfuellt({ f, a, person }, x, bed, []);
}

export interface UngueltigeAntwort {
  /** Pfad wie bei `pruefeAntworten`: `anmeldung.<id>` oder `personen.<i>.<id>`. */
  pfad: string;
  feld: Feld;
  antwort: string;
}

/** Gewählte Antworten, die gerade nicht wählbar sind – in sichtbaren Fragen (ausgeblendete leert `leeren` ganz). */
export function ungueltigeAntworten(f: Formular, a: Antworten): UngueltigeAntwort[] {
  const aus: UngueltigeAntwort[] = [];
  const pruefe = (x: Feld, w: Antwort, pfad: string, person?: number) => {
    if (!x.antwortBed || !feldSichtbar(f, x, a, person)) return;
    const gewaehlt = Array.isArray(w) ? w : typeof w === 'string' && w ? [w] : [];
    for (const antwort of gewaehlt)
      if (!antwortFrei(f, x, antwort, a, person)) aus.push({ pfad, feld: x, antwort });
  };
  for (const x of f.anmeldung) pruefe(x, a.anmeldung[x.id], `anmeldung.${x.id}`);
  a.personen.forEach((p, i) => {
    for (const x of f.person) pruefe(x, p[x.id], `personen.${i}.${x.id}`, i);
  });
  return aus;
}

/** Der Satz für eine gelöste Wahl: „„Gruppenleiter“ ist nur für Getaufte möglich – bitte neu wählen.“ */
export function geloestHinweis(u: UngueltigeAntwort): string {
  const grund = u.feld.antwortBed?.[u.antwort]?.grund?.trim();
  return `„${u.antwort}“ ist ${grund ? `${grund} möglich` : 'jetzt nicht mehr möglich'} – bitte neu wählen.`;
}

/** Tiefe Kopie der Antworten (eine Ebene je Teil) – die Bereiniger ändern nie die übergebenen Antworten. */
function kopie(a: Antworten): Antworten {
  return { anmeldung: { ...a.anmeldung }, personen: a.personen.map((p) => ({ ...p })) };
}

/** Höchstzahl der Runden: Jede Runde, die etwas ändert, braucht eine Stufe – mehr Stufen als Felder gibt es nicht. */
const runden = (f: Formular) => f.anmeldung.length + f.person.length + 1;

/**
 * **Ungültige Wahl lösen** – nur gewählte Antworten, die gerade nicht wählbar sind; ausgeblendete Fragen bleiben
 * stehen (im Formular kommt ihr Wert zurück, wenn die Frage wieder auftaucht). So lange, bis nichts mehr ungültig
 * ist – eine gelöste Wahl kann eine weitere Antwort sperren. `geloest`: was gelöst wurde, für den Hinweis
 * (`geloestHinweis`).
 */
export function loesen(
  f: Formular,
  a: Antworten,
): { antworten: Antworten; geloest: UngueltigeAntwort[] } {
  const jetzt = kopie(a);
  const geloest: UngueltigeAntwort[] = [];
  for (let runde = 0; runde < runden(f); runde++) {
    const weg = ungueltigeAntworten(f, jetzt);
    if (weg.length === 0) break;
    for (const u of weg) {
      const ziel = u.pfad.startsWith('anmeldung.')
        ? jetzt.anmeldung
        : jetzt.personen[Number(u.pfad.split('.')[1])];
      const w = ziel[u.feld.id];
      ziel[u.feld.id] = Array.isArray(w) ? w.filter((x) => x !== u.antwort) : undefined;
      geloest.push(u);
    }
  }
  return { antworten: jetzt, geloest };
}

/**
 * **Antworten bereinigen** (vor dem Absenden) – ungültige Wahl lösen (`loesen`) und ausgeblendete Fragen leeren, so
 * lange, bis sich nichts mehr ändert (eine geleerte Frage kann weitere ausblenden). Gibt neue Antworten zurück; die
 * alten bleiben unberührt.
 */
export function leeren(f: Formular, a: Antworten): Antworten {
  let jetzt = kopie(a);
  for (let runde = 0; runde < runden(f); runde++) {
    const l = loesen(f, jetzt);
    jetzt = l.antworten;
    let geaendert = l.geloest.length > 0;
    for (const x of f.anmeldung)
      if (jetzt.anmeldung[x.id] !== undefined && !feldSichtbar(f, x, jetzt)) {
        delete jetzt.anmeldung[x.id];
        geaendert = true;
      }
    jetzt.personen.forEach((p, i) => {
      for (const x of f.person)
        if (p[x.id] !== undefined && !feldSichtbar(f, x, jetzt, i)) {
          delete p[x.id];
          geaendert = true;
        }
    });
    if (!geaendert) break;
  }
  // F3: Der Text der freien Antwort geht nur mit, solange sie gewählt ist – sonst stünde in ChurchTools ein Text zu
  // einer Antwort, die die Person wieder abgewählt hat (oder zu einer Frage, die sie nicht mehr sah).
  const freiWeg = (teil: Record<string, Antwort>, felder: Feld[]) => {
    for (const x of felder) if (!freiGewaehlt(x, teil[x.id])) delete teil[freiSchluessel(x.id)];
  };
  freiWeg(jetzt.anmeldung, f.anmeldung);
  for (const p of jetzt.personen) freiWeg(p, f.person);
  return jetzt;
}

/** Wie eine Antwort gerade erscheint: wählbar, ausgegraut (mit Grund) oder gar nicht. */
export type AntwortZustand = { art: 'frei' } | { art: 'grau'; grund?: string } | { art: 'weg' };

/** **Wie erscheint diese Antwort?** – für die Eingabe (`FeldEingabe`); dieselbe Regel wie `antwortFrei`. */
export function antwortZustand(
  f: Formular,
  x: Feld,
  antwort: string,
  a: Antworten,
  person?: number,
): AntwortZustand {
  if (antwortFrei(f, x, antwort, a, person)) return { art: 'frei' };
  const bed = x.antwortBed![antwort];
  return bed.art === 'weg'
    ? { art: 'weg' }
    : { art: 'grau', grund: bed.grund?.trim() || undefined };
}

/**
 * Warum eine Bedingung nicht stimmt. `stelle` = die Quelle steht nicht davor (oder im falschen Teil) – das entsteht
 * nur durch Verschieben und wird dort gesperrt (`verschiebenSperre`). Alles andere entsteht durch Entfernen,
 * Ausschalten, Umbenennen oder einen neuen Fragetyp und wird beim Speichern aufgeräumt (`bedingungenAufraeumen`).
 */
export type KaputtGrund =
  | 'leer'
  | 'fehlt'
  | 'aus'
  | 'stelle'
  | 'vergleich'
  | 'antwort'
  | 'fest'
  | 'zielAntwort';

/** Name, E-Mail, Datenschutz und Preis sind immer dabei – sie können keine Bedingung tragen. Die EINE Stelle dafür. */
const immerDabei = (x: Feld) => x.art === 'fest' || x.art === 'preis';

/** Eine kaputte Stelle an einer Bedingung – die EINE Prüfung hinter `bedingungFehler`, Aufräumen und Sperre. */
export interface KaputteStelle {
  /** Die Frage, die die Bedingung trägt. */
  ziel: Feld;
  /** Bei einer Bedingung an einer Antwort: diese Antwort. */
  antwort?: string;
  /** Welche Regel (Index) – fehlt, wenn die ganze Bedingung betroffen ist (`leer`, `fest`, `zielAntwort`). */
  regel?: number;
  /** Die Frage, auf die die Regel schaut (wenn es sie gibt). */
  quelle?: Feld;
  grund: KaputtGrund;
  /** Der Satz für Fehlermeldung und Warnung im Baukasten. */
  text: string;
}

/** **Kaputte Stellen an den Bedingungen** – in der Reihenfolge der Felder, je Feld erst die Frage, dann die Antworten. */
export function kaputteStellen(f: Formular): KaputteStelle[] {
  const aus: KaputteStelle[] = [];
  const alle = [...f.anmeldung, ...f.person];
  const name = feldName;
  const pruefeRegeln = (ziel: Feld, bed: Bedingung, wo: string, antwort?: string) => {
    const dazu = (s: Omit<KaputteStelle, 'ziel' | 'antwort'>) =>
      aus.push({ ziel, ...(antwort === undefined ? {} : { antwort }), ...s });
    if (bed.regeln.length === 0) dazu({ grund: 'leer', text: `${wo}: Die Bedingung ist leer.` });
    bed.regeln.forEach((r, regel) => {
      const q = alle.find((x) => x.id === r.feld);
      if (!q)
        return dazu({
          regel,
          grund: 'fehlt',
          text: `${wo}: Die Frage, auf die die Bedingung schaut, gibt es nicht mehr.`,
        });
      if (q.zustand === 'aus')
        return dazu({
          regel,
          quelle: q,
          grund: 'aus',
          text: `${wo}: Die Bedingung schaut auf ${name(q)} – die ist ausgeschaltet.`,
        });
      if (!quelleErlaubt(f, ziel, q))
        return dazu({
          regel,
          quelle: q,
          grund: 'stelle',
          text: `${wo}: Die Bedingung schaut auf ${name(q)} – die muss davor stehen.`,
        });
      if (!vergleicheFuer(q).includes(r.op))
        return dazu({
          regel,
          quelle: q,
          grund: 'vergleich',
          text: `${wo}: Dieser Vergleich passt nicht zu ${name(q)}.`,
        });
      if (mitWert(r.op) && (r.wert === undefined || !wahlAntworten(q).includes(r.wert)))
        dazu({
          regel,
          quelle: q,
          grund: 'antwort',
          text: `${wo}: Die Antwort „${r.wert ?? ''}“ gibt es bei ${name(q)} nicht mehr.`,
        });
    });
  };
  for (const x of alle) {
    if (x.bed) {
      if (immerDabei(x))
        aus.push({
          ziel: x,
          grund: 'fest',
          text: `${name(x)} ist immer dabei und kann keine Bedingung haben.`,
        });
      else pruefeRegeln(x, x.bed, name(x));
    }
    for (const [antwort, bed] of Object.entries(x.antwortBed ?? {})) {
      if (!MIT_WAHL.has(x.typ) || !wahlAntworten(x).includes(antwort)) {
        aus.push({
          ziel: x,
          antwort,
          grund: 'zielAntwort',
          text: `${name(x)}: Die Antwort „${antwort}“ mit Bedingung gibt es nicht mehr.`,
        });
        continue;
      }
      pruefeRegeln(x, bed, `${name(x)}, Antwort „${antwort}“`, antwort);
    }
  }
  return aus;
}

/**
 * **Was an den Bedingungen nicht stimmt** – für `pruefeFormular` (Speichern im Baukasten). Eine kaputte Bedingung
 * würde eine Frage für immer ausblenden; darum wird sie nicht gespeichert.
 */
export function bedingungFehler(f: Formular): string[] {
  return kaputteStellen(f).map((s) => s.text);
}

// ── Bedingungen nachziehen (F1c) ─────────────────────────────────────────────────────────────

/**
 * **Antworten umbenannt** – die Bedingungen, die auf diese Antworten schauen, und die Bedingungen AN diesen Antworten
 * ziehen mit. `umbenannt`: alter Text → neuer Text (beides zugleich, ein Tausch geht also auch).
 */
export function bedingungenUmbenennen(
  f: Formular,
  feldId: string,
  umbenannt: Record<string, string>,
): Formular {
  const neuerName = (w: string) => (Object.hasOwn(umbenannt, w) ? umbenannt[w] : w);
  if (!Object.keys(umbenannt).length) return f;
  const regeln = <B extends Bedingung>(b: B): B => ({
    ...b,
    regeln: b.regeln.map((r) =>
      r.feld === feldId && r.wert !== undefined ? { ...r, wert: neuerName(r.wert) } : r,
    ),
  });
  const feld = (x: Feld): Feld => {
    const neu: Feld = { ...x };
    if (x.bed) neu.bed = regeln(x.bed);
    if (x.antwortBed) {
      const ab: Record<string, AntwortBedingung> = {};
      for (const [antwort, b] of Object.entries(x.antwortBed)) {
        const schluessel = x.id === feldId ? neuerName(antwort) : antwort;
        // Kollision (zwei Antworten heißen jetzt gleich): die erste bleibt.
        if (!Object.hasOwn(ab, schluessel)) ab[schluessel] = regeln(b);
      }
      neu.antwortBed = ab;
    }
    return neu;
  };
  return { anmeldung: f.anmeldung.map(feld), person: f.person.map(feld) };
}

/**
 * **Umbenannte Antworten** aus dem Baukasten: alter Text → neuer Text (`von` = der Name beim letzten Speichern). Daran
 * ziehen die Bedingungen mit (`bedingungenUmbenennen`). Mit `gespeichert` und `neu` (dasselbe Feld vorher und jetzt)
 * zählt auch die umbenannte freie Antwort (F3c) – die EINE Stelle für das Speichern und den Zwischenstand im Baukasten.
 */
export function umbenannteAntworten(
  antworten: { text: string; von?: string }[] | undefined,
  gespeichert?: Feld,
  neu?: Feld,
): Record<string, string> {
  const m: Record<string, string> = {};
  for (const a of antworten ?? [])
    if (a.von !== undefined && a.von !== a.text.trim()) m[a.von] = a.text.trim();
  const vorher = gespeichert ? freiName(gespeichert) : null;
  const jetzt = neu ? freiName(neu)?.trim() : undefined;
  if (vorher !== null && jetzt && vorher !== jetzt) m[vorher] = jetzt;
  return m;
}

/** Was durch das Aufräumen wegfiel: die Bedingung an einer Frage oder an einer ihrer Antworten. */
export interface Weggefallen {
  ziel: Feld;
  antwort?: string;
  /** `true`: die ganze Bedingung fiel weg (die Frage ist jetzt immer zu sehen); sonst nur ein Teil. */
  ganz: boolean;
}

/** Was beim Speichern aufgeräumt wird – alles außer `stelle` (die Sperre beim Verschieben verhindert es). */
const AUFRAEUMEN = new Set<KaputtGrund>([
  'leer',
  'fehlt',
  'aus',
  'vergleich',
  'antwort',
  'zielAntwort',
]);

/**
 * **Bedingungen aufräumen** (Alwin, 12.11.2026: „Bedingung fällt mit weg“) – wird eine Antwort oder eine Frage
 * entfernt oder ausgeschaltet, auf die eine Bedingung schaut, fällt diese Regel weg. Bleibt keine Regel übrig, fällt
 * die ganze Bedingung weg: Die Frage ist dann immer zu sehen. `weggefallen` nennt, wo – für die Meldung
 * (`weggefallenText`). Ohne Änderung kommt dasselbe Formular zurück.
 */
export function bedingungenAufraeumen(f: Formular): {
  formular: Formular;
  weggefallen: Weggefallen[];
} {
  const stellen = kaputteStellen(f).filter((s) => AUFRAEUMEN.has(s.grund));
  if (!stellen.length) return { formular: f, weggefallen: [] };
  const weggefallen: Weggefallen[] = [];
  const ohne = <B extends Bedingung>(x: Feld, b: B, antwort?: string): B | null => {
    const hier = stellen.filter((s) => s.ziel.id === x.id && s.antwort === antwort);
    if (!hier.length) return b;
    const weg = new Set(hier.map((s) => s.regel));
    const regeln = hier.some((s) => s.regel === undefined)
      ? []
      : b.regeln.filter((_, i) => !weg.has(i));
    if (hier.every((s) => s.regel !== undefined) && regeln.length === b.regeln.length) return b;
    weggefallen.push({
      ziel: x,
      ...(antwort === undefined ? {} : { antwort }),
      ganz: !regeln.length,
    });
    return regeln.length ? { ...b, regeln } : null;
  };
  const feld = (x: Feld): Feld => {
    if (!x.bed && !x.antwortBed) return x;
    const neu: Feld = { ...x };
    if (x.bed) {
      const b = ohne(x, x.bed);
      if (b) neu.bed = b;
      else delete neu.bed;
    }
    if (x.antwortBed) {
      const ab: Record<string, AntwortBedingung> = {};
      for (const [antwort, b] of Object.entries(x.antwortBed)) {
        const rest = ohne(x, b, antwort);
        if (rest) ab[antwort] = rest;
      }
      if (Object.keys(ab).length) neu.antwortBed = ab;
      else delete neu.antwortBed;
    }
    return neu;
  };
  return {
    formular: { anmeldung: f.anmeldung.map(feld), person: f.person.map(feld) },
    weggefallen,
  };
}

/**
 * **Bedingungen nachziehen** – die EINE Stelle für Baukasten (Zwischenstand) und Speichern (`formularFelder.ts`):
 * erst umbenannte Antworten mitziehen, dann aufräumen, was weggefallen ist.
 */
export function bedingungenNachziehen(
  f: Formular,
  umbenannt?: { feldId: string; antworten: Record<string, string> },
): { formular: Formular; weggefallen: Weggefallen[] } {
  return bedingungenAufraeumen(
    umbenannt ? bedingungenUmbenennen(f, umbenannt.feldId, umbenannt.antworten) : f,
  );
}

/**
 * Der Satz zur Meldung: „Die Bedingung bei „Bereich“ fällt mit weg.“ / „Bei „Bereich“ fällt ein Teil der Bedingung
 * weg.“ – leer, wenn nichts wegfiel.
 */
export function weggefallenText(w: Weggefallen[]): string {
  const namen = (ganz: boolean) => [
    ...new Set(
      w
        .filter((x) => x.ganz === ganz)
        .map((x) => `${feldName(x.ziel)}${x.antwort ? ` (Antwort „${x.antwort}“)` : ''}`),
    ),
  ];
  const liste = (n: string[]) =>
    n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} und ${n.at(-1)}`;
  const ganz = namen(true);
  const teil = namen(false);
  const saetze: string[] = [];
  if (ganz.length)
    saetze.push(
      ganz.length === 1
        ? `Die Bedingung bei ${liste(ganz)} fällt mit weg.`
        : `Die Bedingungen bei ${liste(ganz)} fallen mit weg.`,
    );
  if (teil.length) saetze.push(`Bei ${liste(teil)} fällt ein Teil der Bedingung weg.`);
  return saetze.join(' ');
}

/**
 * **Darf so verschoben werden?** (Alwin, 12.11.2026: „Verschieben sperren“) – `null`, wenn ja; sonst der Satz, warum
 * nicht. Gesperrt wird nur, was das Verschieben NEU kaputt macht (eine Quelle stünde hinter ihrem Ziel oder im falschen
 * Teil).
 */
export function verschiebenSperre(alt: Formular, neu: Formular): string | null {
  const schluessel = (s: KaputteStelle) =>
    `${s.ziel.id}|${s.antwort ?? ''}|${s.regel ?? ''}|${s.quelle?.id ?? ''}`;
  const vorher = new Set(
    kaputteStellen(alt)
      .filter((s) => s.grund === 'stelle')
      .map(schluessel),
  );
  const s = kaputteStellen(neu).find((x) => x.grund === 'stelle' && !vorher.has(schluessel(x)));
  if (!s?.quelle) return null;
  const q = feldName(s.quelle);
  const z = feldName(s.ziel);
  const teilQ = ortVon(neu, s.quelle.id)?.teil;
  const teilZ = ortVon(neu, s.ziel.id)?.teil;
  return teilQ === teilZ || teilZ === 'person'
    ? davorSatz(s.quelle, s.ziel)
    : `${z} schaut auf ${q} – beide müssen bei den Kontakt-Fragen stehen, ${q} davor.`;
}

export const davorSatz = (quelle: Feld, ziel: Feld) =>
  `${feldName(quelle)} muss vor ${feldName(ziel)} bleiben – dort ist sie Bedingung.`;

/** **Schaut eine Bedingung auf diese Frage?** – dann bietet der Baukasten den Kurznamen an (Alwin, 12.11.2026). */
export function istQuelle(f: Formular, feldId: string): boolean {
  return [...f.anmeldung, ...f.person].some((x) => regelnVon(x).some((r) => r.feld === feldId));
}

/** Der Satz zu einer Bedingung: „„Zeitraum“ enthält KidsWoche oder „Taufe“ ist Ja“ – für Chips und das Fenster. */
export function bedingungSatz(f: Formular, bed: Bedingung): string {
  const alle = [...f.anmeldung, ...f.person];
  return bed.regeln
    .map((r) => {
      const q = alle.find((x) => x.id === r.feld);
      const name = q ? `„${kurzname(q)}“` : '(Frage fehlt)';
      return mitWert(r.op)
        ? `${name} ${VERGLEICH_TEXT[r.op]} ${r.wert ?? ''}`
        : `${name} ${VERGLEICH_TEXT[r.op]}`;
    })
    .join(bed.modus === 'alle' ? ' und ' : ' oder ');
}

/** Wie ein Vergleich heißt (Fenster, Chips, Regel-Liste). */
export const VERGLEICH_TEXT: Record<Vergleich, string> = {
  ist: 'ist',
  istNicht: 'ist nicht',
  enthaelt: 'enthält',
  enthaeltNicht: 'enthält nicht',
  ausgefuellt: 'ist ausgefüllt',
  leer: 'ist leer',
};

/** Braucht der Vergleich eine Antwort? */
export const vergleichMitWert = mitWert;

// ── Regel-Liste (F1d) ────────────────────────────────────────────────────────────────────────

/**
 * **Was ein Fenster speichert** – die EINE Stelle für das Fenster an Frage oder Antwort (F1c) und die Regel-Liste
 * (F1d): ohne Regel `null` (= entfernen), Regeln ohne Antwort-Vergleich ohne `wert`, an einer Frage ohne `art`/`grund`,
 * an einer Antwort den Hinweis nur beim Ausgrauen.
 */
export function bedingungAufbereiten(
  bed: AntwortBedingung,
  anAntwort: boolean,
): Bedingung | AntwortBedingung | null {
  if (!bed.regeln.length) return null;
  const regeln = bed.regeln.map((r) => (mitWert(r.op) ? r : { feld: r.feld, op: r.op }));
  if (!anAntwort) return { modus: bed.modus, regeln };
  const grund = bed.grund?.trim();
  return {
    modus: bed.modus,
    regeln,
    art: bed.art,
    ...(bed.art === 'grau' && grund ? { grund } : {}),
  };
}

/** Ein Ziel einer Regel: eine Frage – oder eine Antwort darin. */
export interface RegelZiel {
  id: string;
  antwort?: string;
}

/** Eine Regel der Liste: dieselbe Bedingung an einem oder mehreren Zielen („Wenn … dann zeige A, B“). */
export interface RegelGruppe {
  bed: Bedingung | AntwortBedingung;
  /** Bei Antworten: ihr Text – alle Ziele sind dann diese Antwort, in verschiedenen Fragen. */
  antwort?: string;
  ziele: RegelZiel[];
}

/**
 * Woran zwei Bedingungen als gleich gelten: dieselben Regeln in derselben Reihenfolge, derselbe Umschalter (bei nur
 * einer Regel egal), an Antworten dieselbe Darstellung.
 */
function bedSchluessel(bed: Bedingung | AntwortBedingung, antwort?: string): string {
  const a = 'art' in bed ? bed : null;
  return JSON.stringify([
    antwort ?? null,
    bed.regeln.length > 1 ? bed.modus : 'eine',
    bed.regeln.map((r) => [r.feld, r.op, mitWert(r.op) ? (r.wert ?? '') : null]),
    a ? a.art : null,
    a?.art === 'grau' ? (a.grund?.trim() ?? '') : null,
  ]);
}

/**
 * **Die Regel-Liste** (Reiter „Bedingungen“, Alwin 11.11.2026): alle Bedingungen des Formulars, gleiche zu einer Regel
 * zusammengefasst – gespeichert wird weiter je Feld und Antwort, die Liste ist nur eine Sicht darauf. In der
 * Reihenfolge des ersten Ziels; Antwort-Regeln fassen nur dieselbe Antwort in mehreren Fragen zusammen.
 */
export function regelGruppen(f: Formular): RegelGruppe[] {
  const gruppen = new Map<string, RegelGruppe>();
  const dazu = (bed: Bedingung | AntwortBedingung, ziel: RegelZiel) => {
    const s = bedSchluessel(bed, ziel.antwort);
    const g = gruppen.get(s);
    if (g) g.ziele.push(ziel);
    else
      gruppen.set(s, {
        bed,
        ...(ziel.antwort === undefined ? {} : { antwort: ziel.antwort }),
        ziele: [ziel],
      });
  };
  for (const x of [...f.anmeldung, ...f.person]) {
    if (x.bed) dazu(x.bed, { id: x.id });
    for (const [antwort, b] of Object.entries(x.antwortBed ?? {})) dazu(b, { id: x.id, antwort });
  }
  return [...gruppen.values()];
}

/** Teilen sich andere Ziele dieselbe Bedingung wie `ziel`? – für den Hinweis im Fenster an Frage oder Antwort. */
export function gleicheBedingung(f: Formular, ziel: RegelZiel): RegelZiel[] {
  const g = regelGruppen(f).find((x) =>
    x.ziele.some((z) => z.id === ziel.id && z.antwort === ziel.antwort),
  );
  return g ? g.ziele.filter((z) => !(z.id === ziel.id && z.antwort === ziel.antwort)) : [];
}

/** Darf ein Feld überhaupt eine Bedingung tragen? Nicht, was immer dabei ist (`immerDabei`); nicht ausgeschaltet. */
export function kannBedingungTragen(x: Feld): boolean {
  return !immerDabei(x) && x.zustand !== 'aus';
}

/**
 * **Die Fragen, auf die eine Regel schauen darf** – für ALLE gewählten Ziele zugleich. Ohne Ziel (neue Regel): jede
 * Frage, die für irgendein Feld Quelle sein könnte.
 */
export function gemeinsameQuellen(f: Formular, ziele: Feld[]): Feld[] {
  const alle = [...f.anmeldung, ...f.person];
  if (ziele.length) return alle.filter((q) => ziele.every((z) => quelleErlaubt(f, z, q)));
  return alle.filter((q) => alle.some((z) => kannBedingungTragen(z) && quelleErlaubt(f, z, q)));
}

/** **Die Felder, die eine Regel zeigen kann** – die auf jede ihrer Quellen schauen dürfen (keine Kreise). */
export function zielKandidaten(f: Formular, bed: Bedingung): Feld[] {
  const alle = [...f.anmeldung, ...f.person];
  return alle.filter(
    (z) =>
      kannBedingungTragen(z) &&
      bed.regeln.every((r) => {
        const q = alle.find((x) => x.id === r.feld);
        return !!q && quelleErlaubt(f, z, q);
      }),
  );
}

/**
 * **Eine Regel speichern** – an allen Zielen zugleich (Reiter „Bedingungen“): erst die Bedingung an den bisherigen
 * Zielen (`alt`) lösen, dann an die neuen setzen. `bed = null` entfernt die Regel. Andere Bedingungen an den neuen
 * Zielen werden ersetzt – das Fenster sagt das vorher.
 */
export function regelSetzen(
  f: Formular,
  alt: RegelZiel[],
  ziele: RegelZiel[],
  bed: Bedingung | AntwortBedingung | null,
): Formular {
  const feld = (x: Feld): Feld => {
    const weg = alt.filter((z) => z.id === x.id);
    const neu = bed ? ziele.filter((z) => z.id === x.id) : [];
    if (!weg.length && !neu.length) return x;
    const y: Feld = { ...x };
    const ab: Record<string, AntwortBedingung> = { ...(x.antwortBed ?? {}) };
    for (const z of weg) {
      if (z.antwort === undefined) delete y.bed;
      else delete ab[z.antwort];
    }
    for (const z of neu) {
      if (z.antwort === undefined) y.bed = { modus: bed!.modus, regeln: bed!.regeln };
      else if ('art' in bed!) ab[z.antwort] = bed;
    }
    if (Object.keys(ab).length) y.antwortBed = ab;
    else delete y.antwortBed;
    return y;
  };
  return { anmeldung: f.anmeldung.map(feld), person: f.person.map(feld) };
}

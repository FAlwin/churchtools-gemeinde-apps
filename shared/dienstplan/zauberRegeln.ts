/**
 * **Regeln des Zauberstabs je Dienstgruppe – Format und Zählung** (Scheibe Z1-1, Alwin 15.12.2026, Entwurf
 * `z1-zauberstab-regeln.html`). Hier steht nur, was gespeichert wird (`zauberRegelnSpeicher.ts`) und wie gezählt wird;
 * gerechnet wird im Zauberstab (`zauberstab.ts`).
 *
 * **Ziel je Person und Zeitraum:** Eine Dienstgruppe kann sagen, wie oft jemand in einem Zeitraum (Block) mindestens oder
 * höchstens eingeteilt sein soll – als Standard der Gruppe, dazu Abweichungen je Person. **Ausgeschaltet (`an: false`, der
 * Standard) hat die Regel keine Wirkung** – der Zauberstab rechnet dann Zeichen für Zeichen wie vorher.
 *
 * Entscheidungen (Alwin, 15.12.2026):
 *  - **Blöcke nach dem Kalender ab Januar**, Länge 1, 2, 3 oder 6 Monate (3 → Jan–Mär, Apr–Jun, Jul–Sep, Okt–Dez).
 *  - **Frei einstellbar seit EO-2b (Alwin, 17.12.2026): „je N Monate ab Startmonat“**, N = 1 bis 12, Startmonat frei. Teilt N
 *    die 12 nicht, wandern die Blöcke über die Jahre – dann gehört ein Startjahr dazu (`jahr`). **Kanonische Form:** `start`
 *    fehlt, wenn es Januar ist; `jahr` steht genau dann da, wenn `12 % monate !== 0`. „3 Monate ab Januar“ ist damit
 *    unverändert das alte JSON (ältere Fassungen lesen es weiter).
 *  - **Gezählt wird „je Tag einmal“** (Standard: zwei Dienste am selben Tag sind ein Einsatz) **oder „je Dienst“.**
 *  - **Entwürfe zählen mit** (gültige an kommenden Terminen – dieselbe Regel wie „Noch offen“: `platzPerson` mit dem Entwurf am Platz).
 *  - Der Höchstwert **schließt aus**, der Mindestwert **rückt vor** (innerhalb der Antwort-Stufe) – beides im Zauberstab.
 *  - „Höchstens N× im Monat“ (ChurchTools) und diese Grenze gelten **beide**; was zuerst greift, schließt aus.
 *
 * **Eine Zählung für alles:** Raster, „Wer kann?“ und Zauberstab sollen dieselbe Zahl zeigen – deshalb stehen
 * `zielEinsaetzeAus`, `zielZahl`, `zielFuer` und `zielStand` hier **einmal**; keine Stelle rechnet sie nach.
 *
 * **Unvollständige Zählung:** Konnte ein Block nicht ganz geladen werden, kennt man die Zahl nicht – die Regel hat dann für
 * diesen Block **keine** Wirkung (niemand ausgeschlossen, niemand vorgerückt) und die Anzeige sagt „?“ (`zielText`).
 *
 * **Format:** `personen` enthält nur Abweichungen, kompakt (`personId → [min, max]`, `null` = Standard der Gruppe), damit auch
 * Gruppen mit vielen Abweichungen in einen Wert passen (`zauberRegelnSpeicher.ts`). Spätere Scheiben ergänzen weitere Teile
 * im selben Objekt; ein fehlender Teil gilt beim Lesen als Standard.
 */
import { z } from 'zod';
import { letzterTag, MONATE, MONATE_KURZ } from '../ct/datum';
import { suchText } from '../organigramm/ansichten';
import { ortSchluessel, type EntwurfZiel } from './entwuerfe';
import { platzPerson } from './fokus';
import { entwurfZaehltNoch } from './platzNachEntwurf';
import {
  nimmtEintraegeAn,
  type Plan,
  type PlanPlatz,
  type PlanSpalte,
  type PlanZeile,
} from './plan';

export type Zaehlart = 'tag' | 'dienst';

export interface ZielRegel {
  an: boolean;
  /** Länge eines Blocks in Monaten, 1 bis 12. */
  monate: number;
  /** Erster Monat eines Blocks im Startjahr (1 = Januar, 12 = Dezember); fehlt = Januar (kanonisch, nie 1 gespeichert). */
  start?: number;
  /** Startjahr der Blöcke – nur, wenn `monate` die 12 nicht teilt (sonst wiederholen sich die Blöcke jedes Jahr). */
  jahr?: number;
  zaehlen: Zaehlart;
  /** Standard der Gruppe: mindestens so oft (0 = kein Mindestwert). */
  min: number;
  /** Standard der Gruppe: höchstens so oft; `null` = keine Obergrenze, 0 = nie. */
  max: number | null;
  /** Nur Abweichungen: `personId` (als Text) → `[min, max]`, `null` = Standard der Gruppe. */
  personen: Record<string, [number | null, number | null]>;
}

/**
 * **„Nicht zu oft hintereinander“** (Z1-2): höchstens `max` Termine in Folge. Gezählt wird über die **Diensttage der
 * Dienstgruppe** (`folge.ts`). Ausgeschaltet (`an: false`, der Standard) hat die Regel keine Wirkung.
 */
export interface FolgeRegel {
  an: boolean;
  max: number;
}

/** Wie früh ein Termin im Zauberstab gefüllt wird (Z1-3): zuerst – normal – später. */
export type VorrangStufe = 'zuerst' | 'normal' | 'spaeter';

/**
 * **„Wichtige Termine zuerst planen“** (Z1-3): Ändert nur die **Reihenfolge**, in der der Zauberstab die Termine füllt
 * (`vorrang.ts`). Ausgeschaltet (`an: false`, der Standard) hat die Regel keine Wirkung.
 *  - `woerter`: ein Termin, dessen Name eines davon enthält, kommt zuerst (Groß/Klein egal).
 *  - `termine`: ausdrückliche Wahl je Termin – `eventId` (als Text) → `[Tag, Stufe]`. Der Tag dient nur zum Aufräumen
 *    (Termine werden verschoben, alte Einträge fallen nach 60 Tagen weg).
 */
export interface VorrangRegel {
  an: boolean;
  woerter: string[];
  termine: Record<string, [string, VorrangStufe]>;
}

/**
 * **„Gesperrte Plätze“** (Z2, `sperren.ts`): Was mit einer Sperre geschieht, wenn jemand an dem Platz eingetragen wird.
 *  - `bleibt: true` (Standard): Die Sperre bleibt, auch wenn jemand eingetragen wird – nach einer Absage ist der Platz wieder
 *    gesperrt, der Zauberstab füllt ihn nicht.
 *  - `bleibt: false`: Die Sperre endet, sobald der Eintrag gesendet ist.
 * Anders als die übrigen Teile hat sie **keinen Schalter `an`**: Ob Plätze gesperrt sind, steht in den Sperren selbst; die
 * Regel sagt nur, wie lange.
 */
export interface SperrenRegel {
  bleibt: boolean;
}

export interface ZauberRegeln {
  ziel: ZielRegel;
  folge: FolgeRegel;
  vorrang: VorrangRegel;
  sperren: SperrenRegel;
}

export const GRENZE_ZAHL = 99;
/** Höchstens so viele Termine in Folge lassen sich einstellen (1 bis hier). */
export const GRENZE_FOLGE = 12;
/** Ein Stichwort für „zuerst“: so lang (getrimmt) und so viele. */
export const WORT_MIN = 2;
export const WORT_MAX = 40;
export const MAX_WOERTER = 20;

export const standardRegeln = (): ZauberRegeln => ({
  ziel: { an: false, monate: 3, zaehlen: 'tag', min: 0, max: null, personen: {} },
  folge: { an: false, max: 2 },
  vorrang: { an: false, woerter: [], termine: {} },
  sperren: { bleibt: true },
});

// ── Lesen ───────────────────────────────────────────────────────────────────

const zahl = z.number().int().min(0).max(GRENZE_ZAHL);

/** Grenzen des Startjahrs (nur bei Blocklängen, die die 12 nicht teilen). */
export const JAHR_MIN = 2000;
export const JAHR_MAX = 2100;

/** Wiederholen sich die Blöcke jedes Jahr? Dann spielt das Startjahr keine Rolle. */
export const teiltJahr = (monate: number): boolean => 12 % monate === 0;

/** Die kanonische Form von Startmonat und Startjahr (siehe Kopf): nur, was etwas aussagt. */
export function zeitraumKanonisch(
  monate: number,
  start: number | undefined,
  jahr: number | undefined,
): Pick<ZielRegel, 'start' | 'jahr'> {
  return {
    ...(start !== undefined && start > 1 ? { start } : {}),
    ...(!teiltJahr(monate) && jahr !== undefined ? { jahr } : {}),
  };
}

const zielSchema = z
  .strictObject({
    an: z.boolean(),
    monate: z.number().int().min(1).max(12),
    start: z.number().int().min(1).max(12).optional(),
    jahr: z.number().int().min(JAHR_MIN).max(JAHR_MAX).optional(),
    zaehlen: z.enum(['tag', 'dienst']),
    min: zahl,
    max: zahl.nullable(),
    personen: z.record(
      z.string().regex(/^[1-9]\d{0,9}$/),
      z.tuple([zahl.nullable(), zahl.nullable()]),
    ),
  })
  // Ein Mindestwert über dem Höchstwert (auch bei einer Abweichung) ginge nie auf.
  .refine((r) => r.max === null || r.min <= r.max)
  .refine((r) => Object.values(r.personen).every(([a, b]) => a === null || b === null || a <= b))
  // Wandernde Blöcke brauchen ihr Startjahr – ohne es ließe sich der Block nicht bestimmen (nie halb gelesen).
  .refine((r) => teiltJahr(r.monate) || r.jahr !== undefined)
  // Beim Lesen auf die kanonische Form bringen: „start 1“ und ein überflüssiges Jahr fallen weg.
  .transform(
    ({ an, monate, start, jahr, zaehlen, min, max, personen }): ZielRegel => ({
      an,
      monate,
      ...zeitraumKanonisch(monate, start, jahr),
      zaehlen,
      min,
      max,
      personen,
    }),
  );

const folgeSchema = z.strictObject({
  an: z.boolean(),
  max: z.number().int().min(1).max(GRENZE_FOLGE),
});

const vorrangSchema = z
  .strictObject({
    an: z.boolean(),
    woerter: z
      .array(
        z.string().refine((w) => w === w.trim() && w.length >= WORT_MIN && w.length <= WORT_MAX),
      )
      .max(MAX_WOERTER),
    termine: z.record(
      z.string().regex(/^[1-9]\d{0,9}$/),
      z.tuple([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.enum(['zuerst', 'normal', 'spaeter'])]),
    ),
  })
  // Keine Doppelten (Groß/Klein egal) – das schreiben wir nie.
  .refine((v) => new Set(v.woerter.map((w) => suchText(w))).size === v.woerter.length);

const sperrenSchema = z.strictObject({ bleibt: z.boolean() });

const regelnSchema = z.strictObject({
  ziel: zielSchema.default(() => standardRegeln().ziel),
  folge: folgeSchema.default(() => standardRegeln().folge),
  vorrang: vorrangSchema.default(() => standardRegeln().vorrang),
  sperren: sperrenSchema.default(() => standardRegeln().sperren),
});

/**
 * Gespeicherte Regeln – `null`, wenn sie nicht diese Form haben (Zahlen außerhalb 0..99, unbekanntes Feld, Mindestwert über
 * dem Höchstwert …). **Nie halb gelesen** (wie `abfragenAus`). **Fehlt ein ganzer Teil** (`ziel`, `folge`, `vorrang`, `sperren` – ein
 * Wert aus Z1-1 kennt nur `ziel`), gilt dessen Standard.
 */
export function zauberRegelnAus(roh: unknown): ZauberRegeln | null {
  const r = regelnSchema.safeParse(roh);
  return r.success ? r.data : null;
}

// ── Zeitraum (Block) ────────────────────────────────────────────────────────

export interface ZielBlock {
  /** Erster und letzter Tag des Blocks (`JJJJ-MM-TT`, beide einschließlich). */
  von: string;
  bis: string;
  /** Kurz: „Okt–Dez“, bei einem Monat „Okt“. */
  name: string;
  /** Mit Jahr: „Oktober bis Dezember 2026“, bei einem Monat „Oktober 2026“. */
  titel: string;
}

/** Das Jahr, ab dem die Blöcke gezählt werden, wenn sie sich jedes Jahr wiederholen (beliebig, nur fest). */
const FESTER_ANKER = 2000;

/**
 * Der Block, in dem `tag` liegt: „je `monate` Monate ab `start`“ (Januar, wenn er fehlt). Teilt die Länge die 12 nicht, zählt
 * der Anker im `jahr` – **echtes Abrunden** auch für Tage vor dem Anker (die Blöcke laufen nach hinten genauso weiter).
 */
export function zielBlock(
  tag: string,
  regel: Pick<ZielRegel, 'monate' | 'start' | 'jahr'>,
): ZielBlock {
  const { monate } = regel;
  const anker =
    (teiltJahr(monate) ? FESTER_ANKER : (regel.jahr ?? FESTER_ANKER)) * 12 +
    ((regel.start ?? 1) - 1);
  const m = Number(tag.slice(0, 4)) * 12 + (Number(tag.slice(5, 7)) - 1);
  const erster = anker + Math.floor((m - anker) / monate) * monate;
  const letzter = erster + monate - 1;
  const teile = (i: number) => {
    const j = Math.floor(i / 12);
    return { j, mon: i - j * 12 };
  };
  const a = teile(erster);
  const b = teile(letzter);
  const jahrText = (j: number) => String(j).padStart(4, '0');
  const mm = (mon: number) => String(mon + 1).padStart(2, '0');
  return {
    von: `${jahrText(a.j)}-${mm(a.mon)}-01`,
    bis: letzterTag(`${jahrText(b.j)}-${mm(b.mon)}`),
    name: monate === 1 ? MONATE_KURZ[a.mon] : `${MONATE_KURZ[a.mon]}–${MONATE_KURZ[b.mon]}`,
    titel:
      monate === 1
        ? `${MONATE[a.mon]} ${a.j}`
        : a.j === b.j
          ? `${MONATE[a.mon]} bis ${MONATE[b.mon]} ${a.j}`
          : `${MONATE[a.mon]} ${a.j} bis ${MONATE[b.mon]} ${b.j}`,
  };
}

// ── Zählung ─────────────────────────────────────────────────────────────────

/** Ein Einsatz einer Person: an welchem Tag, an welchem Platz (`ortSchluessel`). */
export interface ZielEinsatz {
  personId: number;
  tag: string;
  ort: string;
}

/** Der Entwurf an einem Platz – nur, was die Zählung braucht (wie `Sicht.entwurf`, mit „veraltet“). */
export type ZielEntwurf = { entwurf: { ziel: EntwurfZiel }; veraltet: boolean } | null;

/**
 * **Alle Einsätze der Dienstgruppe im Plan** – zugesagt, angefragt und gültige Entwürfe (`platzPerson`, dieselbe Frage wie
 * „Noch offen“). Abgesagte Termine zählen nicht (`nimmtEintraegeAn`), Gäste und „Namen verbergen“ haben keine Person.
 *
 * **An vergangenen Terminen (vor `heute`) gilt nur, was in ChurchTools steht** (`entwurfZaehltNoch`).
 */
export function zielEinsaetzeAus(
  plan: Plan,
  dienstgruppeId: number,
  entwurf: (s: PlanSpalte, zl: PlanZeile, p: PlanPlatz) => ZielEntwurf,
  heute: string,
): ZielEinsatz[] {
  const out: ZielEinsatz[] = [];
  for (const g of plan.gruppen) {
    for (const zl of g.zeilen) {
      if (zl.dienst.dienstgruppeId !== dienstgruppeId) continue;
      plan.spalten.forEach((s, i) => {
        if (!nimmtEintraegeAn(s)) return;
        for (const p of zl.zellen[i] ?? []) {
          const f = platzPerson(p, entwurfZaehltNoch(s.tag, heute) ? entwurf(s, zl, p) : null);
          if (!f) continue;
          out.push({
            personId: f.personId,
            tag: s.tag,
            ort: ortSchluessel({ eventId: s.id, serviceId: zl.dienst.id, index: p.index }),
          });
        }
      });
    }
  }
  return out;
}

/**
 * **Wie oft die Person im Block dran ist.** „Je Tag“ zählt verschiedene Tage, „je Dienst“ verschiedene Plätze (`ort`). Ein
 * Platz zählt **einmal**, auch wenn er doppelt in der Liste steht (ein vorhandener Entwurf steht im Plan und im Lauf).
 */
export function zielZahl(
  einsaetze: readonly ZielEinsatz[],
  personId: number,
  block: Pick<ZielBlock, 'von' | 'bis'>,
  zaehlen: Zaehlart,
): number {
  const menge = new Set<string>();
  for (const e of einsaetze) {
    if (e.personId !== personId || e.tag < block.von || e.tag > block.bis) continue;
    menge.add(zaehlen === 'tag' ? e.tag : e.ort);
  }
  return menge.size;
}

// ── Ziel einer Person ───────────────────────────────────────────────────────

export interface ZielGrenzen {
  min: number;
  max: number | null;
}

/** Was für die Person gilt: ihre Abweichung, sonst der Standard der Gruppe – je Wert einzeln. */
export function zielFuer(regel: ZielRegel, personId: number): ZielGrenzen {
  const a = regel.personen[String(personId)];
  return { min: a?.[0] ?? regel.min, max: a ? (a[1] ?? regel.max) : regel.max };
}

export type ZielStand = 'unter' | 'ok' | 'ueber';

/** Unter dem Mindestwert, im Ziel – oder über dem Höchstwert (genau der Höchstwert ist noch `ok`). */
export function zielStand(anzahl: number, z: ZielGrenzen): ZielStand {
  if (anzahl < z.min) return 'unter';
  if (z.max !== null && anzahl > z.max) return 'ueber';
  return 'ok';
}

/** „1/2“: unter dem Mindestwert gegen den Mindestwert, sonst gegen den Höchstwert (falls es einen gibt); `null` = „?“. */
export function zielText(anzahl: number | null, z: ZielGrenzen): string {
  if (anzahl === null) return '?';
  const nenner = anzahl < z.min ? z.min : (z.max ?? z.min);
  return `${anzahl}/${nenner}`;
}

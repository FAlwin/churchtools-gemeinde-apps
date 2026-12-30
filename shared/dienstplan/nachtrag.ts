/**
 * **Der „Nachtrag“: Antworten, die jemand anderes für eine Person einträgt** (CSV-Import, Z4). Ein eigener Wert je Person in der
 * Ablage „Antworten“ der gewählten Dienstgruppe, neben dem Wert, den sie selbst schreibt. Der Import fasst ihren Wert nie an: Beim
 * Lesen gilt der neueste Wert einer Person als Ganzes, ein fremder Schreiber mit neuem `stand` verdrängte also, was er nicht sieht.
 *
 * **Die Regel (`mitNachtraegen`):** Grundlage ist der neueste eigene Wert. Darüber legen sich je Termin die Nachträge aus allen
 * gelesenen Ablagen, deren `zeit` neuer ist als der `stand` der Grundlage; je Termin der neueste. Notiz und „nur bestimmte Dienste“
 * der Grundlage bleiben. Was die Person danach selbst speichert, hat einen neueren `stand` und gewinnt.
 *
 * Fassungen vor Z4 (bis v2.11.0) überspringen den Wert: Sie kennen seine `art` nicht (`inhaltAus`).
 */
import {
  inhaltAus,
  MAX_ZEICHEN,
  werteLesen,
  wertAendern,
  wertAnlegen,
  wertLoeschen,
} from '../ct/modulDaten';
import type { Wert } from '../ct/modulDaten';
import { grundAus, type EntwurfPort } from './entwuerfe';
import type { Antworten, VerfuegbarkeitGrund, Zusage } from './verfuegbarkeit';

const ART = 'dienstplaner-nachtrag';
const FASSUNG = 1;

export interface NachtragEintrag {
  /** `null` = die alte Antwort gilt nicht mehr (die Person ist an dem Termin als abwesend eingetragen). */
  a: Zusage | null;
  /** Tag des Termins (`YYYY-MM-DD`). */
  tag: string;
  /** ISO-Zeitpunkt, zu dem der Stand der Person gelesen wurde. */
  zeit: string;
}
/** Je Termin (ID als Text) der Eintrag. */
export type Nachtraege = Record<string, NachtragEintrag>;

interface Ablage {
  art: typeof ART;
  fassung: typeof FASSUNG;
  person: number;
  antworten: Nachtraege;
}

function eintraegeAus(roh: unknown): Nachtraege {
  const aus: Nachtraege = {};
  for (const [termin, e] of Object.entries((roh ?? {}) as Record<string, unknown>)) {
    const { a, tag, zeit } = (e ?? {}) as Partial<Record<keyof NachtragEintrag, unknown>>;
    if (
      (a === 'ja' || a === 'vielleicht' || a === null) &&
      typeof tag === 'string' &&
      typeof zeit === 'string' &&
      zeit !== ''
    )
      aus[termin] = { a, tag, zeit };
  }
  return aus;
}

/** Als Zeitpunkte verglichen, nicht als Text: `…00.001Z` steht im Text **vor** `…00Z`. Leer = nie. */
export const istNeuer = (a: string, b: string): boolean =>
  (Date.parse(a) || 0) > (Date.parse(b) || 0);

/** Je Termin der neueste Eintrag; bei Gleichstand gilt die frühere Liste. */
export function neuesteNachtraege(listen: readonly Nachtraege[]): Nachtraege {
  const aus: Nachtraege = {};
  for (const liste of listen)
    for (const [termin, e] of Object.entries(liste))
      if (!aus[termin] || istNeuer(e.zeit, aus[termin].zeit)) aus[termin] = e;
  return aus;
}

/** Die Nachträge einer Ablage je Person. Liegen zwei Werte derselben Person da, zählen beide (je Termin der neueste). */
export function nachtraegeJePerson(
  werte: readonly Wert[],
): Map<number, { ids: number[]; eintraege: Nachtraege }> {
  const je = new Map<number, { ids: number[]; eintraege: Nachtraege }>();
  for (const w of [...werte].sort((a, b) => b.id - a.id)) {
    const a = inhaltAus<Partial<Ablage>>(w, ART, FASSUNG);
    if (typeof a?.person !== 'number') continue;
    const da = je.get(a.person);
    je.set(a.person, {
      ids: [...(da?.ids ?? []), w.id],
      eintraege: neuesteNachtraege([da?.eintraege ?? {}, eintraegeAus(a.antworten)]),
    });
  }
  return je;
}

/** **Die eine Regel** (siehe oben): die Antworten der Grundlage mit den Nachträgen darüber. */
export function mitNachtraegen(
  grundlage: { antworten: Antworten; stand: string },
  nachtraege: Nachtraege,
): Antworten {
  const aus = { ...grundlage.antworten };
  for (const [termin, { a, tag, zeit }] of Object.entries(nachtraege)) {
    if (!istNeuer(zeit, grundlage.stand)) continue;
    if (a === null) delete aus[termin];
    else aus[termin] = { ...aus[termin], a, tag };
  }
  return aus;
}

/** `jetzt` – oder knapp nach dem spätesten der anderen Zeitpunkte: Die Uhr eines anderen Geräts kann vorgehen. */
export function zeitNach(jetzt: string, andere: readonly string[]): string {
  const letzter = andere.reduce((a, b) => (istNeuer(b, a) ? b : a), '');
  return istNeuer(jetzt, letzter) ? jetzt : new Date(Date.parse(letzter) + 1).toISOString();
}

const VERWEIGERT = 'ChurchTools erlaubt dir nicht, die Antworten dieser Dienstgruppe zu ändern.';

/**
 * Den Nachtrag einer Person schreiben: frisch lesen, dann **ein** Aufruf, nie wiederholt. Andere Einträge bleiben; vergangene und
 * überholte (nicht neuer als `stand`) fallen heraus, ein zweiter Wert derselben Person wird zusammengeführt. Liefert den Grund eines
 * Fehlers oder `null`. Ob es ankam, muss der Aufrufer nachlesen.
 */
export async function nachtragSchreiben(
  p: EntwurfPort,
  modul: number,
  kategorie: number,
  person: number,
  neu: Nachtraege,
  o: { stand: string; heute: string },
): Promise<VerfuegbarkeitGrund | null> {
  try {
    const da = nachtraegeJePerson(await werteLesen(p, modul, kategorie)).get(person);
    const antworten = Object.fromEntries(
      Object.entries(neuesteNachtraege([neu, da?.eintraege ?? {}])).filter(
        ([, e]) => e.tag >= o.heute && istNeuer(e.zeit, o.stand),
      ),
    );
    const text = JSON.stringify({ art: ART, fassung: FASSUNG, person, antworten } satisfies Ablage);
    if (text.length > MAX_ZEICHEN) return 'zu-gross';
    if (!da) await wertAnlegen(p, modul, kategorie, text, VERWEIGERT);
    else {
      await wertAendern(p, modul, kategorie, da.ids[0], text, VERWEIGERT);
      for (const id of da.ids.slice(1)) await wertLoeschen(p, modul, kategorie, id, VERWEIGERT);
    }
    return null;
  } catch (e) {
    return grundAus(p, e);
  }
}

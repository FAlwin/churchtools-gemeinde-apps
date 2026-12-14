/**
 * **Wer darf was – die Rechte der Website an den Gruppenrollen** (Bauplan Website W3b-1, E-W19, E-W21). Die Mechanik
 * (Rechte lesen, Soll gegen Ist, Entziehen, Nachschieben, Nachlesen) steht in `shared/ct/rollenRechte.ts` – wie bei den
 * Protokollen; hier nur, was die Website ausmacht: **die Stufen und was sie in ChurchTools bedeuten**.
 *
 * **Stufen je Rolle der Gruppe „Website“:** Kein Zugriff · Redakteur · Leitung.
 *
 * | Stufe     | Modul | Entwürfe (`entwuerfe-g<ID>`)            | Veröffentlicht (`veroeffentlicht-g<ID>`) |
 * |-----------|-------|------------------------------------------|-------------------------------------------|
 * | Redakteur | sehen | Kategorie sehen · Daten sehen/anlegen/ändern/löschen | **nur** Kategorie sehen + Daten sehen |
 * | Leitung   | sehen | wie Redakteur                            | dazu anlegen/ändern/löschen               |
 *
 * **Online geht technisch nur, was eine Leitung in „Veröffentlicht“ schreibt** (der Bau-Dienst liest nur diese Kategorie);
 * Redakteure lesen „Veröffentlicht“, damit die Oberfläche später „online / geändert seit der Freigabe“ zeigen kann
 * (gemessen W3b-0, 20.11.2026: lesen `200`, schreiben `401`).
 *
 * **Die Stufe wird nicht zusätzlich gespeichert.** ChurchTools-Rechte sind die einzige Quelle: `stufeAus` leitet die Stufe
 * aus den gelesenen Rechten ab. Ein Mischzustand (von Hand verändert) zeigt sich als „weicht ab“ – nie still als eine der
 * drei Stufen.
 *
 * **Entzogen wird nur, was auf UNSERE Kategorien zeigt** (`verwaltetVon`); alles andere an der Rolle bleibt.
 *
 * **Untergruppen (W3b-4a, E-W28):** Jede eingerichtete Untergruppe hat ihre eigene `veroeffentlicht-g<Untergruppe>`
 * (`kat.untergruppen`); Entwürfe teilen sich alle (E-W19).
 *
 * | Rollen der …      | Stufe     | Entwürfe | Veröffentlicht der Website | Veröffentlicht der Untergruppe (je eigene) |
 * |-------------------|-----------|----------|-----------------------------|---------------------------------------------|
 * | Website           | Redakteur | schreiben| lesen                       | **alle** lesen                              |
 * | Website           | Leitung   | schreiben| schreiben                   | **alle** schreiben                          |
 * | Untergruppe       | Redakteur | schreiben| lesen (Messung W3b-4-0: neu)| nur die eigene lesen                        |
 * | Untergruppe       | Leitung   | schreiben| lesen                       | nur die eigene schreiben                    |
 *
 * **Bau-Dienst (`baudienst-g<ID>`, W5-4a/W5-4b-2):** alle Rollen mit Zugriff – Website wie Untergruppe, Redakteur wie Leitung – lesen;
 * **anlegen + ändern (nie löschen) nur die Leitung der Website** (Notbremse-Knopf, Entscheidung 14.12.). Untergruppen-Rollen nie.
 *
 * Eine Rolle einer Untergruppe schreibt **nie** in „Veröffentlicht“ der Website oder einer anderen Untergruppe. Das Soll aller
 * Rollen der Website kommt aus EINER Funktion (`sollRechte`, mit `unter` für eine Untergruppe) – nicht aus zwei Nachbauten.
 */
import {
  istDatenRechtAn,
  rechteVergleichen,
  type DatenRechteNummern,
  type GruppenRolle,
  type Recht,
} from '../ct/rollenRechte';
import { modulRechtAus } from '../ct/gruppenart';
import type { UntergruppenKategorie } from './einrichten';

export type { UntergruppenKategorie };

/** Kürzel des Moduls – danach heißen die Rechte in `/permissions/definitions` und der Block in `/permissions/global`. */
export const MODUL_KUERZEL = 'website';

export type Stufe = 'keine' | 'redakteur' | 'leitung';

export const STUFEN: { wert: Stufe; text: string }[] = [
  { wert: 'keine', text: 'Kein Zugriff' },
  { wert: 'redakteur', text: 'Redakteur' },
  { wert: 'leitung', text: 'Leitung' },
];

/** Die Stufe als Wort („Redakteur“) – für Meldungen. */
export const stufenText = (s: Stufe): string => STUFEN.find((x) => x.wert === s)?.text ?? s;

/** Kürzel des Wiki-Moduls in ChurchTools – dort liegen die Rechte an der Bildablage (E-W33, gemessen auf der Test-Instanz). */
export const WIKI_KUERZEL = 'churchwiki';

/** Die zwei Wiki-Rechte je Kategorie, die die Bildablage braucht („Einzelne Wiki-Kategorien sehen / bearbeiten“). */
export interface WikiNummern {
  /** `view category` – die Liste der Bilder lesen (der Bau-Dienst braucht nur das). */
  wikiSehen: number;
  /** `edit category` – mit beiden können Redakteure Bilder hochladen und löschen. */
  wikiBearbeiten: number;
}

/**
 * Die Nummern, mit denen das Soll gerechnet wird: die Daten-Rechte der Erweiterung, dazu **wenn bekannt** die Wiki-Rechte.
 * Ohne die Wiki-Nummern kann `sollRechte` keine Bildablage rechnen – es wirft dann, statt sie still wegzulassen.
 */
export type WebsiteNummern = DatenRechteNummern & Partial<WikiNummern>;

/**
 * Die Nummern der Wiki-Rechte aus `GET /permissions/definitions` – **nie fest im Code** (je Instanz verschieden; Test-Instanz:
 * 502/503). `view` (501, „alle Wiki-Kategorien sehen“) wird nicht gebraucht und nie gesetzt. `null`, wenn eines fehlt.
 */
export function wikiNummernAus(definitionen: unknown): WikiNummern | null {
  const wikiSehen = modulRechtAus(definitionen, WIKI_KUERZEL, 'view category');
  const wikiBearbeiten = modulRechtAus(definitionen, WIKI_KUERZEL, 'edit category');
  return wikiSehen === null || wikiBearbeiten === null ? null : { wikiSehen, wikiBearbeiten };
}

/** Die Kategorien der Website (IDs aus ChurchTools). */
export interface Kategorien {
  entwuerfe: number;
  veroeffentlicht: number;
  /**
   * Die Veröffentlicht-Kategorien aller **eingerichteten** Untergruppen (W3b-4a). Gehören zum Soll der Website-Rollen und zu
   * dem, was entzogen werden darf. Fehlt das Feld, gibt es keine.
   */
  untergruppen?: readonly UntergruppenKategorie[];
  /**
   * Die **Wiki-Kategorie der Bildablage** (W4-1, E-W33) – fehlt, solange sie nicht eingerichtet ist. Sie kommt aus dem Wert
   * `website-bilder`, nicht aus dem Kürzel einer Kategorie der Erweiterung. Gehört zum Soll **jeder Rolle mit Stufe
   * Redakteur oder Leitung** (der Website und jeder Untergruppe) und zu dem, was entzogen werden darf. **Wer `Kategorien` neu
   * zusammenbaut, muss das Feld mitnehmen** (`{ ...kat, … }`), sonst entzieht „Rechte setzen“ die Wiki-Rechte wieder.
   */
  bilder?: number;
  /**
   * Die **Status-Kategorie des Bau-Dienstes** `baudienst-g<ID>` (W5-4a, E-W39) – fehlt, solange sie nicht eingerichtet ist. Gehört
   * zum Soll **jeder Rolle mit Stufe Redakteur oder Leitung** (der Website UND jeder Untergruppe: alle sehen den Reiter „Freigaben“)
   * – LESEN (Kategorie + Daten sehen); **dazu anlegen + ändern (nie löschen) nur für die Rollen der Website mit Stufe Leitung** – ihr
   * Wunsch an den Bau-Dienst (W5-4b-2, `bauWunsch.ts`) – und zu dem, was entzogen werden darf. Das Bau-Konto ist keine Rolle; seine
   * Schreibrechte setzt der Admin von Hand. **Wer `Kategorien` neu zusammenbaut, muss das Feld mitnehmen** (wie `bilder`).
   */
  baudienst?: number;
}

/** Die Wahl des Admins: Stufe je Rolle (`group_role`-ID). */
export interface RollenStufe {
  rolle: number;
  stufe: Stufe;
}

/**
 * **Vorschlag** für eine Gruppe, in der noch nichts gesetzt ist (E-W21): Rollen mit Leiter-Kennzeichen = Leitung, alle
 * anderen = Redakteur. (Der Gruppentyp „Dienst“ hat Leiter, Co-Leiter, Mitarbeiter, Coach, Organisator – gemessen.)
 */
export function vorschlag(rollen: readonly GruppenRolle[]): RollenStufe[] {
  return rollen.map((r) => ({ rolle: r.id, stufe: r.leitung ? 'leitung' : 'redakteur' }));
}

/**
 * **Das Soll** – welche Rechte die Rollen nach dem Einrichten haben müssen. `unter` fehlt: die Rollen gehören zur Gruppe
 * „Website“ (sie lesen bzw. schreiben auch in **allen** `kat.untergruppen`). `unter` gesetzt: die Rollen gehören zu dieser
 * Untergruppe (Entwürfe schreiben, Veröffentlicht der Website lesen, die eigene Kategorie lesen bzw. als Leitung schreiben).
 */
export function sollRechte(
  rollen: readonly RollenStufe[],
  kat: Kategorien,
  n: WebsiteNummern,
  unter?: UntergruppenKategorie,
): Recht[] {
  if (kat.bilder !== undefined && (n.wikiSehen === undefined || n.wikiBearbeiten === undefined))
    throw new Error(
      'Die Wiki-Rechte fehlen in den Nummern – die Bildablage lässt sich nicht berechnen.',
    );
  const out: Recht[] = [];
  for (const { rolle, stufe } of rollen) {
    if (stufe === 'keine') continue;
    const add = (authId: number, dataId: number | null): void => {
      out.push({ rolle, authId, dataId });
    };
    const lesen = (k: number): void => {
      add(n.kategorieSehen, k);
      add(n.datenSehen, k);
    };
    const schreiben = (k: number): void => {
      add(n.datenAnlegen, k);
      add(n.datenAendern, k);
      add(n.datenLoeschen, k);
    };
    add(n.modulSehen, null);
    // Bildablage (W4-1): jede Rolle mit Zugriff – Redakteur wie Leitung, Website wie Untergruppe – sieht und bearbeitet sie
    // (nur beides zusammen erlaubt Hochladen und Löschen). Das Wiki-Recht „alle Kategorien sehen“ wird nie gesetzt.
    if (kat.bilder !== undefined) {
      add(n.wikiSehen as number, kat.bilder);
      add(n.wikiBearbeiten as number, kat.bilder);
    }
    // Entwürfe: lesen und schreiben (Teile neu anlegen, alte löschen – darum auch „löschen“).
    lesen(kat.entwuerfe);
    schreiben(kat.entwuerfe);
    // Status des Bau-Dienstes (W5-4a): jede Rolle mit Zugriff liest ihn – auch die einer Untergruppe, darum VOR dem `continue` unten.
    if (kat.baudienst !== undefined) lesen(kat.baudienst);
    // Der Notbremse-Knopf (W5-4b-2): NUR die Leitung der Website schreibt dort ihren Wunsch – anlegen und ändern, NIE löschen (darum
    // nicht `schreiben()`). Nicht die Untergruppen (der Knopf wirkt auf die ganze Website), nicht die Redakteure.
    if (kat.baudienst !== undefined && !unter && stufe === 'leitung') {
      add(n.datenAnlegen, kat.baudienst);
      add(n.datenAendern, kat.baudienst);
    }
    // Veröffentlicht der Website: alle lesen (auch Untergruppen – Messung W3b-4-0), nur die Leitung der Website schreibt.
    lesen(kat.veroeffentlicht);
    if (unter) {
      // Untergruppe: nur die eigene Kategorie, nie die einer anderen.
      lesen(unter.kategorie);
      if (stufe === 'leitung') schreiben(unter.kategorie);
      continue;
    }
    if (stufe === 'leitung') schreiben(kat.veroeffentlicht);
    // Website: alle Untergruppen lesen, die Leitung schreibt in alle.
    for (const u of kat.untergruppen ?? []) {
      lesen(u.kategorie);
      if (stufe === 'leitung') schreiben(u.kategorie);
    }
  }
  return out;
}

/**
 * **Was der Website gehört (und darum entzogen werden darf):** Daten-Rechte an UNSEREN Kategorien – Entwürfe, Veröffentlicht
 * der Website und die Veröffentlicht-Kategorien **aller** eingerichteten Untergruppen – dazu die zwei Wiki-Rechte an der
 * Bildablage (W4-1).
 */
export function verwaltetVon(kat: Kategorien, n: WebsiteNummern): (r: Recht) => boolean {
  const unsere = new Set([
    kat.entwuerfe,
    kat.veroeffentlicht,
    ...(kat.untergruppen ?? []).map((u) => u.kategorie),
    ...(kat.baudienst === undefined ? [] : [kat.baudienst]),
  ]);
  return (r) =>
    istDatenRechtAn(r, n, unsere) ||
    // Die Bildablage: genau die zwei Wiki-Rechte an GENAU dieser Wiki-Kategorie – nie Wiki-Rechte an anderen (die gehören
    // nicht uns).
    (kat.bilder !== undefined &&
      r.dataId === kat.bilder &&
      (r.authId === n.wikiSehen || r.authId === n.wikiBearbeiten));
}

/**
 * **Die Stufe einer Rolle, abgeleitet aus ihren Rechten** (`ist` = alle Rechte dieser einen Rolle):
 * - keine Daten-Rechte an unseren Kategorien → `keine`;
 * - sonst: schreibt sie in „Veröffentlicht“ → `leitung`, sonst `redakteur` – **aber nur, wenn die Rechte genau dem Soll dieser
 *   Stufe entsprechen** (nichts fehlt, nichts Überzähliges an unseren Kategorien, „Modul sehen“ ist da); sonst `abweicht`.
 *
 * `abweicht` heißt: Die Oberfläche zeigt „weicht ab“, bis ein Admin „Rechte setzen“ drückt. Bewusst nicht „die nächste
 * Stufe“ geraten – eine Rolle, die in „Veröffentlicht“ schreiben darf, aber in „Entwürfe“ nicht, ist keine Leitung.
 */
export function stufeAus(
  rolle: number,
  ist: readonly Recht[],
  kat: Kategorien,
  n: WebsiteNummern,
  /** Die Rolle gehört zu dieser Untergruppe (W3b-4a) – dann zählt das Schreiben in IHRE Kategorie als Leitung. */
  unter?: UntergruppenKategorie,
): Stufe | 'abweicht' {
  const verwaltet = verwaltetVon(kat, n);
  const eigene = ist.filter((r) => r.rolle === rolle);
  if (!eigene.some(verwaltet)) return 'keine';
  const leitungsKategorie = unter ? unter.kategorie : kat.veroeffentlicht;
  const schreibtVeroeffentlicht = eigene.some(
    (r) =>
      r.dataId === leitungsKategorie &&
      (r.authId === n.datenAnlegen || r.authId === n.datenAendern || r.authId === n.datenLoeschen),
  );
  const stufe: Stufe = schreibtVeroeffentlicht ? 'leitung' : 'redakteur';
  const soll = sollRechte([{ rolle, stufe }], kat, n, unter);
  const p = rechteVergleichen(soll, eigene, verwaltet, n.modulSehen);
  return p.setzen.length === 0 && p.entziehen.length === 0 ? stufe : 'abweicht';
}

/** Eine Rolle mit der Stufe, die ChurchTools heute zeigt. */
export interface RolleIst {
  rolle: number;
  stufe: Stufe | 'abweicht';
}

/** Die Stufen aller Rollen, abgeleitet aus den Rechten (`ist` = Rechte aller dieser Rollen). */
export function stufenAus(
  rollen: readonly number[],
  ist: readonly Recht[],
  kat: Kategorien,
  n: WebsiteNummern,
  unter?: UntergruppenKategorie,
): RolleIst[] {
  return rollen.map((rolle) => ({ rolle, stufe: stufeAus(rolle, ist, kat, n, unter) }));
}

/**
 * **Die heutigen Stufen der Website-Rollen – zum Nachziehen** (W3b-4a): Wird eine Untergruppe eingerichtet, müssen die Rollen
 * der Website ihre neue Kategorie lesen bzw. schreiben, **mit den Stufen, die sie heute haben** (nicht neu vorbelegt). Die Stufe
 * kommt dabei nur aus Entwürfe und Veröffentlicht der Website – fehlende Rechte an den Untergruppen machen sie nicht zu
 * „weicht ab“ (die sollen ja gerade nachgezogen werden). Eine Rolle, die schon dort abweicht (von Hand verändert), wird **nicht**
 * angefasst: Raten wäre falsch, der Hinweis „Rechte weichen ab“ bleibt stehen.
 */
export function stufenZumNachziehen(
  rollen: readonly number[],
  ist: readonly Recht[],
  kat: Kategorien,
  n: WebsiteNummern,
): RollenStufe[] {
  // Bewusst ohne `untergruppen` UND ohne `bilder`: Fehlt einer Rolle das Recht an der neuen Untergruppe oder an der Bildablage,
  // soll sie gerade nachgezogen werden – nicht als „weicht ab“ übersprungen. Das Ausrichten danach rechnet gegen die ganze
  // `kat` (mit beidem).
  const kern: Kategorien = { entwuerfe: kat.entwuerfe, veroeffentlicht: kat.veroeffentlicht };
  return stufenAus(rollen, ist, kern, n).flatMap((r) =>
    r.stufe === 'abweicht' ? [] : [{ rolle: r.rolle, stufe: r.stufe }],
  );
}

/** Was „Wer darf was“ als Wahl vorbelegt: die Stufe aus den Rechten; bei „weicht ab“ der Vorschlag der Rolle. */
export function wahlAus(rollen: readonly GruppenRolle[], ist: readonly RolleIst[]): RollenStufe[] {
  const v = vorschlag(rollen);
  return v.map((r) => {
    const heute = ist.find((x) => x.rolle === r.rolle)?.stufe;
    return heute && heute !== 'abweicht' ? { rolle: r.rolle, stufe: heute } : r;
  });
}

/**
 * **Was beim Start dem Admin auffällt** (Muster der Protokolle, die Rechte beim Start prüfen):
 * - `nichts`: keine Rolle hat Rechte an der Website – noch nicht eingerichtet;
 * - `abweicht`: mindestens eine Rolle weicht vom Soll ihrer Stufe ab (von Hand verändert, oder ein früherer Versuch ist
 *   mittendrin gescheitert) – die Namen der Rollen stehen dabei;
 * - `null`: alles in Ordnung.
 */
export function rechteHinweis(
  rollen: readonly GruppenRolle[],
  ist: readonly RolleIst[],
): { art: 'nichts' } | { art: 'abweicht'; rollen: string[] } | null {
  const stufen = rollen.map((r) => ({ r, s: ist.find((x) => x.rolle === r.id)?.stufe ?? 'keine' }));
  const abweichend = stufen.filter((x) => x.s === 'abweicht').map((x) => x.r.name);
  if (abweichend.length > 0) return { art: 'abweicht', rollen: abweichend };
  if (stufen.every((x) => x.s === 'keine')) return { art: 'nichts' };
  return null;
}

/** Eine Untergruppe, wie „Wer darf was“ und die Prüfung beim Start sie sehen (W3b-4a). */
export interface UntergruppeStand {
  gruppe: number;
  name: string;
  /** Ihre Veröffentlicht-Kategorie – `null`: noch nicht eingerichtet. */
  kategorie: number | null;
  rollen: GruppenRolle[];
  /** Die Stufen aus den Rechten (leer, solange nicht eingerichtet). */
  ist: RolleIst[];
}

/** Was an einer Untergruppe auffällt: noch nicht eingerichtet, oder Rollen, deren Rechte abweichen. */
export type UntergruppenHinweis =
  | { name: string; art: 'nicht-eingerichtet' }
  | { name: string; art: 'abweicht'; rollen: string[] };

/**
 * **Die Untergruppen beim Start** (W3b-4a): nicht eingerichtet → Hinweis; eingerichtet, aber eine Rolle weicht ab → Hinweis mit
 * den Rollen. Eine eingerichtete Untergruppe, in der alle Rollen „Kein Zugriff“ haben, ist eine Entscheidung des Admins, kein
 * Hinweis.
 */
export function untergruppenHinweise(
  untergruppen: readonly UntergruppeStand[],
): UntergruppenHinweis[] {
  return untergruppen.flatMap((u): UntergruppenHinweis[] => {
    if (u.kategorie === null) return [{ name: u.name, art: 'nicht-eingerichtet' }];
    const h = rechteHinweis(u.rollen, u.ist);
    return h?.art === 'abweicht' ? [{ name: u.name, art: 'abweicht', rollen: h.rollen }] : [];
  });
}

/**
 * Der Hinweis beim Start für die ganze Website: der der Gruppe „Website“, die der Untergruppen und – seit W4-1 – dass die
 * Bildablage noch nicht eingerichtet ist (`bildablage`; ohne sonstigen Hinweis allein als `art: 'bildablage'`). Weichen die
 * Wiki-Rechte nur ab, ist das ein ganz gewöhnliches „Rechte weichen ab“ (`stufeAus`).
 */
export type WebsiteHinweis =
  | (NonNullable<ReturnType<typeof rechteHinweis>> & {
      untergruppen?: UntergruppenHinweis[];
      bildablage?: true;
      baudienst?: true;
    })
  | {
      art: 'untergruppen';
      untergruppen: UntergruppenHinweis[];
      bildablage?: true;
      baudienst?: true;
    }
  | { art: 'bildablage'; baudienst?: true }
  | { art: 'baudienst' };

/**
 * Fügt alles zusammen – `null`, wenn nichts auffällt. Die Untergruppen stehen nur dabei, wenn es zu ihnen etwas gibt;
 * `bildablageFehlt`: der Wert `website-bilder` ist nicht da (noch nie eingerichtet); `baudienstFehlt` (W5-4a): die Status-Kategorie
 * `baudienst-g<ID>` ist nicht da.
 */
export function websiteHinweis(
  website: ReturnType<typeof rechteHinweis>,
  untergruppen: readonly UntergruppenHinweis[],
  bildablageFehlt = false,
  baudienstFehlt = false,
): WebsiteHinweis | null {
  const rest: WebsiteHinweis | null =
    untergruppen.length === 0
      ? website
      : website
        ? { ...website, untergruppen: [...untergruppen] }
        : { art: 'untergruppen', untergruppen: [...untergruppen] };
  if (!bildablageFehlt && !baudienstFehlt) return rest;
  const fehlt = {
    ...(bildablageFehlt ? { bildablage: true as const } : {}),
    ...(baudienstFehlt ? { baudienst: true as const } : {}),
  };
  if (rest) return { ...rest, ...fehlt };
  return bildablageFehlt
    ? { art: 'bildablage', ...(baudienstFehlt ? { baudienst: true } : {}) }
    : { art: 'baudienst' };
}

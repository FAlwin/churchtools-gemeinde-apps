/**
 * Zentrale Grammatik der Anmerkungs-Schlüssel im localStorage.
 *
 * Ein Ebenen-/Seiten-Schlüssel hat die Form `song<id>_v<versionKey>(_lyr)?_<seite>`, ggf. mit
 * `_text`-Suffix (Textobjekte) und einem Namensraum-Präfix davor: `worship_docdraw_` (eigene
 * Anmerkungen) oder dem Team-Ansichts-Spiegel (`VIEW_NS`). Diese Grammatik ist zusätzlich in
 * `services/annotations.ts` (`KEY_RE`) und serverseitig (Zod) kodiert – hier gebündelt, damit die
 * localStorage-Scans (Stift-Marker im Lied-Menü, Team-Import) nicht jeweils eigene Regexe pflegen.
 */

import { ANNO_DRAW_NS, docPageKey, levelPrefix } from '@shared/keys/index';

/** Präfix der EIGENEN (privaten) Anmerkungen – aus der geteilten Grammatik (#250). */
export const OWN_DRAW_PREFIX = ANNO_DRAW_NS;

/**
 * Das Suffix der Textobjekte einer Seite – **nur hier** (#490). Striche liegen unter dem
 * Seiten-Schlüssel selbst, Texte unter `<Seiten-Schlüssel>_text`. Vorher hängten über zehn Stellen in
 * fünf Dateien das Suffix von Hand an oder schnitten es mit eigenen Regexen ab.
 */
const TEXT_SUFFIX = '_text';

/** Speicherschlüssel der Textobjekte zu einem Seiten-Schlüssel (mit oder ohne Namensraum davor). */
export function textSchluessel(pageKey: string): string {
  return pageKey + TEXT_SUFFIX;
}

/** Der Seiten-Schlüssel zu einem Schlüssel, der Striche ODER Texte meint. */
export function ohneTextSuffix(key: string): string {
  return key.endsWith(TEXT_SUFFIX) ? key.slice(0, -TEXT_SUFFIX.length) : key;
}

/**
 * Basis-Schlüssel einer Ebenen-Seite (ohne Namensraum-Präfix, ohne `_text`).
 *
 * Das Arrangement-Segment (#320) ist erlaubt, wird aber NICHT ausgewertet: Diese Auflistung
 * beantwortet „auf welchen Ebenen hat jemand Notizen", und eine Ebene ist hier Version +
 * Darstellungsart. Wichtig ist, dass arrangement-genaue Schlüssel überhaupt **gesehen** werden –
 * ohne das Segment im Muster fielen sie stillschweigend heraus und die Notizen eines Kollegen
 * wären in der Auswahl unsichtbar.
 *
 * Dass zwei Arrangements dabei zu einer Ebene verschmelzen, ist die offene Frage von Schritt 3.
 * Solange die Migration nur KOPIERT, sind es dieselben Seiten, und die Vereinigung ändert nichts.
 *
 * Das Arrangement wird jetzt AUSGEWERTET (#320, Schritt 3c): Zwei Arrangements können je eine
 * Version „Akustik" haben – gleicher Versions-Schlüssel, anderes Notenblatt. Verschmolzen sie hier
 * zu einer Ebene, fände man die Striche eines Kollegen nicht, sobald er ein anderes Arrangement
 * gewählt hat: Der Schlüssel, unter dem gesucht wird, gäbe es bei ihm nicht.
 *
 * **Beim Erweitern des Schlüssels sind FÜNF Stellen zu prüfen** – und das war die Lehre dieses
 * Umbaus: Ich hatte drei gezählt, weil ich nur nach MUSTERN gesucht hatte (`song\d+`). Erzeuger
 * fallen bei einer Regex-Suche nicht auf, und genau dort saßen die beiden übersehenen Fälle.
 *
 *  1. `ANNO_KEY_RE` in `@shared/keys` – was der Server beim Konto-Sync durchlässt
 *  2. `LEVEL_PAGE_RE` hier – welche Ebenen überhaupt gefunden werden
 *  3. das Suchmuster in `arrangementMigration` – findet absichtlich Schlüssel OHNE Segment
 *  4. `useTeamNotesImport` – setzte den Schlüssel von Hand zusammen, nutzt jetzt `songPageKey`
 *  5. `levelPagePrefix` hier – reichte das Arrangement nicht durch; der Stift-Marker im Lied-Menü
 *     verschwand dadurch still
 *
 * Wer etwas ändert: `grep -rn 'song\${'` für die Erzeuger, nicht nur nach den Mustern suchen.
 */
const LEVEL_PAGE_RE = /^song\d+(?:_a(\d+))?_v([a-z0-9-]+)(_lyr)?_(\d+)$/i;

/**
 * Präfix aller Seiten EINER Ebene (Arrangement + Version + Darstellungsart) – ohne Namensraum.
 *
 * `arrangementId` ist NICHT optional-mit-Default, sondern muss übergeben werden: Genau hier fehlte
 * sie nach #320 und der Stift-Marker im Lied-Menü verschwand still, weil er unter dem alten
 * Schlüssel suchte, während die Notizen längst mit Arrangement gespeichert werden. Ein Pflichtwert
 * lässt den Übersetzer nachfragen, statt lautlos das Falsche zu tun.
 */
export function levelPagePrefix(
  songId: number,
  versionKey: string,
  lyr: boolean,
  arrangementId: number | null,
): string {
  return levelPrefix(songId, versionKey, lyr, arrangementId);
}

/** Hat das Konto eigene, nicht-leere Anmerkungen (Striche ODER Texte) auf dieser Ebene? */
export function hasStoredNotesForLevel(
  songId: number,
  versionKey: string,
  lyr: boolean,
  arrangementId: number | null,
): boolean {
  const prefix = OWN_DRAW_PREFIX + levelPagePrefix(songId, versionKey, lyr, arrangementId);
  return seitenMitNotizen(prefix).length > 0;
}

/**
 * Hat das Konto auf dieser Ebene gezeichnete STRICHE (nicht nur Texte)? Texte mit Anker ziehen bei einem neuen Umbruch
 * mit ihrem Teil mit, Striche nicht – der Hinweis in „Größen und Farben“ (OS4) gilt nur ihnen.
 */
export function hatStricheAufEbene(
  songId: number,
  versionKey: string,
  lyr: boolean,
  arrangementId: number | null,
): boolean {
  const prefix = OWN_DRAW_PREFIX + levelPagePrefix(songId, versionKey, lyr, arrangementId);
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(prefix) || !/^\d+$/.test(k.slice(prefix.length))) continue;
    const v = localStorage.getItem(k);
    if (v && v !== '[]') return true;
  }
  return false;
}

/**
 * Hat diese Anmerkungs-Seite etwas gespeichert (Striche ODER Texte)? `pageKey` mit Namensraum, ohne `_text`.
 *
 * **Die eine Regel** für „hier liegt etwas“ – vorher stand `v && v !== '[]'` nur im Stift-Marker; das Übernehmen
 * (Anmerkungen aus einer anderen Version oder Datei, 21.12.2026) braucht dieselbe, sonst böte es Quellen an, die der
 * Stift-Marker als leer zeigt.
 */
export function seiteHatNotizen(pageKey: string): boolean {
  for (const k of [pageKey, textSchluessel(pageKey)]) {
    const v = localStorage.getItem(k);
    if (v && v !== '[]') return true;
  }
  return false;
}

/**
 * Die Seiten unter einem Präfix (mit Namensraum, endet vor der Seitenzahl), auf denen etwas gespeichert ist –
 * aufsteigend. Nur reine Seiten-Schlüssel (Striche) bzw. deren `_text` zählen, keine Fremd-/Zoom-Suffixe.
 */
function seitenMitNotizen(prefix: string): number[] {
  const seiten = new Set<number>();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(prefix)) continue;
    const rest = ohneTextSuffix(k.slice(prefix.length));
    if (!/^\d+$/.test(rest)) continue;
    if (seiteHatNotizen(prefix + rest)) seiten.add(Number(rest));
  }
  return [...seiten].sort((a, b) => a - b);
}

/**
 * Die Seiten eines hochgeladenen Dokuments (PDF/Bild), auf denen das Konto EIGENE Anmerkungen hat – aufsteigend.
 *
 * Dokument-Anmerkungen liegen nur auf dem Gerät (sie passen absichtlich nicht auf `ANNO_KEY_RE`); gezählt wird also,
 * was DIESES Gerät hat. Das Präfix kommt aus `docPageKey`, nicht von Hand – mit Seite 0 gebildet und die Zahl
 * abgeschnitten, damit eine geänderte Grammatik hier mitwandert.
 */
export function dokumentSeitenMitNotizen(fileId: number): number[] {
  const muster = docPageKey(fileId, 0);
  return seitenMitNotizen(OWN_DRAW_PREFIX + muster.slice(0, -1));
}

/** Eine Anmerkungs-Ebene mit den Seiten, auf denen etwas gespeichert ist. */
export interface AnnotationLevel {
  versionKey: string;
  lyr: boolean;
  /** Arrangement der Ebene, `null` bei Bestandsnotizen ohne Segment. */
  arrangementId: number | null;
  pages: number[];
}

/**
 * Stabiler Gruppen-Schlüssel einer Ebene (Arrangement + Version + Darstellungsart).
 *
 * Das Arrangement gehört dazu, weil zwei Arrangements dieselben Versionsnamen haben können. Ohne es
 * lägen die Seiten zweier verschiedener Notenblätter in einer Gruppe.
 */
export const levelKeyOf = (g: {
  versionKey: string;
  lyr: boolean;
  arrangementId: number | null;
}): string => `${g.arrangementId ?? ''}|${g.versionKey}|${g.lyr ? '1' : '0'}`;

/**
 * Alle Ebenen (Version + Darstellungsart) mit ihren Seiten unter einem Namensraum-Präfix
 * (z. B. dem Team-Ansichts-Spiegel `VIEW_NS`), Seiten aufsteigend sortiert.
 */
export function levelsUnderNamespace(nsPrefix: string): AnnotationLevel[] {
  const map = new Map<string, Set<number>>();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(nsPrefix)) continue;
    const base = ohneTextSuffix(k.slice(nsPrefix.length));
    const m = LEVEL_PAGE_RE.exec(base);
    if (!m) continue;
    const gk = levelKeyOf({
      arrangementId: m[1] ? Number(m[1]) : null,
      versionKey: m[2],
      lyr: !!m[3],
    });
    if (!map.has(gk)) map.set(gk, new Set());
    map.get(gk)!.add(Number(m[4]));
  }
  return [...map.entries()].map(([gk, pages]) => {
    const [arr, versionKey, lyr] = gk.split('|');
    return {
      arrangementId: arr === '' ? null : Number(arr),
      versionKey,
      lyr: lyr === '1',
      pages: [...pages].sort((a, b) => a - b),
    };
  });
}

/**
 * Die Textobjekte EINER Anmerkungs-Seite aus dem lokalen Speicher (#198).
 *
 * Warum hier: Das `_text`-Suffix gehört zur Schlüssel-Grammatik dieses Moduls (`textSchluessel`).
 *
 * Kaputtes JSON ergibt eine leere Liste: Eine unlesbare Anmerkung darf die Seite nicht mitreißen.
 */
export function readPageTexts<T>(pageKey: string | null): T[] {
  if (!pageKey) return [];
  try {
    const raw = localStorage.getItem(textSchluessel(pageKey));
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

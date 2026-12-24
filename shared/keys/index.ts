/**
 * Die Grammatik der Anmerkungs- und Einstellungs-Schlüssel – **einzige Quelle für Client UND
 * Server** (#250).
 *
 * Warum hier und nicht je Seite: Die Schlüssel wurden an fünf Stellen von Hand zusammengesetzt, und
 * die prüfenden Regexe standen zweimal wortgleich über die Prozessgrenze (Client `services/` vs.
 * Server-Controller). Genau diese Art Dopplung hat dieses Projekt mehrfach getroffen – zuletzt hat
 * ein abweichendes Segment den Querformat-Zoom still nicht mehr synchronisiert. Wer eine Regel hier
 * ändert, ändert sie überall.
 *
 * **Aufbau eines Anmerkungs-Schlüssels** (localStorage):
 * ```
 * worship_docdraw_ song12_voriginal_lyr_3 _text
 * └── Namensraum ─┘ └──── Ebene+Seite ──┘ └ optional (Textobjekte)
 * ```
 * Der **Server** kennt nur den mittleren Teil (`song12_voriginal_lyr_3`); die Namensräume und das
 * `_text`-Suffix sind reine Client-Sache.
 *
 * Beim **Zoom** kommt hinten ein Layout-Segment dazu (`_dlarge2` = große Geräteklasse, 2 Spalten
 * sichtbar), weil derselbe Ausschnitt im Hoch- und Querformat unterschiedlich liegt.
 */

// ── Namensräume (nur Client/localStorage) ────────────────────────────────────
/** Eigene (private) Anmerkungen. */
export const ANNO_DRAW_NS = 'worship_docdraw_';
/** Zoom-Ausschnitte. */
export const ANNO_ZOOM_NS = 'worship_doczoom_';
/** In welchem Satz die Striche einer Seite gemalt wurden (OSN N7, `StrichLage` als JSON). */
export const ANNO_LAGE_NS = 'worship_doclage_';
/** Gerade ANGESEHENE fremde Ebene (Team-Notizen, flüchtiger Spiegel) – Striche und Texte. */
export const TEAM_VIEW_NS = 'worship_teamview_';
/** Die Strich-Lage im Spiegel der fremden Ebene (OSN N7d-2) – daneben wie `ANNO_LAGE_NS` neben `ANNO_DRAW_NS`. */
export const TEAM_VIEW_LAGE_NS = 'worship_teamviewlage_';

// ── Ebene + Seite (das, was auch der Server sieht) ───────────────────────────
/**
 * Ebenen-Präfix eines Lieds: alle Seiten EINER Version + Darstellungsart – und seit #320 auch EINES
 * Arrangements.
 *
 * **Warum das Arrangement dazugehört:** Die ChordPro-Versionen liegen als Dateien IM Arrangement.
 * Zwei Arrangements können also je eine Version „Akustik" haben – gleicher Versions-Schlüssel,
 * anderes Notenblatt. Ohne das Segment lägen die Striche aus der Band-Fassung auf den Seiten der
 * Akustik-Fassung, sobald man umschaltet.
 *
 * **`arrangementId` ist optional, und das ist Absicht:** Ohne Angabe entsteht der ALTE Schlüssel.
 * So bleibt jeder Bestand gültig, und der Aufrufer entscheidet, ob er schon arrangement-genau
 * arbeitet. Das Segment steht direkt hinter dem Lied (`song12_a45_voriginal_…`) und nicht am Ende –
 * hinten hängt beim Zoom bereits das Layout-Segment (`_dlarge2`), zwei wandernde Enden wären eine
 * Fehlerquelle mehr.
 *
 * `_lyr` ist die eigene Notiz-Ebene der Darstellung „Nur Text"; ohne Segment = „Akkorde & Text"
 * (so bleiben Bestandsnotizen von vor dieser Unterscheidung gültig).
 */
export function levelPrefix(
  songId: number,
  versionKey: string,
  lyricsOnly: boolean,
  arrangementId?: number | null,
): string {
  const arr = arrangementId != null ? `_a${arrangementId}` : '';
  return `song${songId}${arr}_v${versionKey}${lyricsOnly ? '_lyr' : ''}_`;
}

/** Schlüssel einer konkreten Lied-Seite (ohne Namensraum). */
export function songPageKey(
  songId: number,
  versionKey: string,
  lyricsOnly: boolean,
  page: number,
  arrangementId?: number | null,
): string {
  return `${levelPrefix(songId, versionKey, lyricsOnly, arrangementId)}${page}`;
}

/**
 * Schlüssel einer Seite eines hochgeladenen Dokuments (ohne Namensraum).
 * Hängt an der ChurchTools-Datei-ID, nicht an Lied + Version – deshalb bleibt er **lokal** und wird
 * nie zum Konto synchronisiert (er passt absichtlich nicht auf {@link ANNO_KEY_RE}).
 */
export function docPageKey(fileId: number, page: number): string {
  return `${fileId}_${page}`;
}

/** Layout-Segment des Zoom-Schlüssels: gleiche Seite, anderes Layout = anderer Ausschnitt. */
export function zoomLayoutSuffix(deviceClass: 'phone' | 'large', perView: number): string {
  return `_d${deviceClass}${perView}`;
}

// ── Prüfmuster ───────────────────────────────────────────────────────────────
/**
 * Gültige Anmerkungs-Schlüssel **auf dem Server** (Konto-Sync).
 *
 * Das abschließende Layout-Segment MUSS erlaubt sein, sonst wird der Querformat-Zoom nie
 * synchronisiert. Dokument-Schlüssel passen absichtlich nicht – sie bleiben lokal.
 */
export const ANNO_KEY_RE = /^song\d+(?:_a\d+)?_v[a-z0-9-]+(?:_lyr)?_\d+(?:_d(?:phone|large)\d?)?$/i;

/**
 * Die Namen aller Einstellungen, die zum Konto synchronisiert werden – **die einzige Liste**.
 *
 * Sie stand zweimal: hier im Prüfmuster und ein zweites Mal inline in `songIdOf` des Servers, direkt
 * unter dem Kommentar „liegt in @shared/keys … hier nur re-exportiert". Genau daran ist es dann
 * aufgefallen: Beim Hinzufügen der Zählweise (`zaehl`, #145) wurde **keine** der beiden Listen
 * erweitert – die Einstellung blieb still auf einem Gerät liegen, während Tonart und Spalten
 * mitwandern. Wer hier etwas ergänzt, ergänzt es überall.
 *
 * Eine Einstellung, die NICHT hier steht, funktioniert lokal weiter und wird nur nicht
 * synchronisiert. Das ist der gefährliche Fall: Es fällt niemandem auf, bis jemand das Gerät
 * wechselt.
 */
export const SETTINGS_BASES = [
  'key',
  'capo',
  'cols',
  'fs',
  'lyrics',
  'secshift',
  'ver',
  'view',
  'zaehl',
  // K2: Unterteilung des Klicks je Lied-Version; Vorzähler in Takten fürs Konto (`worship_vorz_0`).
  'unter',
  // K3: Betonung je Schlag, je Lied-Version („2110“).
  'beton',
  'vorz',
  'arr',
  'start',
  // #1216: „Eigener Ablauf“ (Wie im Text / Mit Ablaufhinweis / Wie gesungen) – Konto-Einstellung `worship_ablauf_0`.
  'ablauf',
  // #1221: Ablauf im Kopf als Kürzel (`worship_kuerzel_0`, Konto-Einstellung).
  'kuerzel',
  // „Eigene Einträge auch im Blatt“ („Zwischenspiel“ als schmale Zeile) – Konto-Einstellung `worship_eigenimblatt_0`.
  'eigenimblatt',
  // OS5: „Akkord ohne Kapo“ – Stelle, Klammern, Größe, Farbe (Konto-Einstellungen `worship_kapo…_0`).
  'kapostelle',
  'kapoklammer',
  'kapoklein',
  'kapofarbe',
  // Bühne/OnSong Kasten Punkt 4: die eigenen Farben des Kontos (JSON, `ui/lied/blattFarben.ts`), für alle Farben des Blatts.
  'eigenefarben',
  // OS4: „Größen und Farben“ je Textart (JSON, `ui/lied/blattStil.ts`) – je Lied-Version und fürs Konto (`worship_stil_0`).
  'stil',
] as const;

/**
 * **Die „Lied-ID“ der Einstellungen, die für das ganze Konto gelten** (30.10.2026, „Lieder öffnen mit: Nur Text“).
 *
 * Der Konto-Abgleich kennt nur Einstellungen je Lied (`worship_<art>_<Lied>_…`) und holt sie je Lied ab. Statt eines
 * zweiten Wegs mit eigenen Härtungen steht eine Konto-Einstellung unter dieser Pseudo-ID: `worship_start_0`. Kein
 * Lied in ChurchTools hat die ID 0. Wer abholt, fragt sie immer mit (`pullSettings`, der Server ergänzt sie in
 * `GET /api/settings`); was man mit anderen teilt (Team-Notizen), fragt nur echte Lieder ab und nimmt sie nie mit.
 */
export const KONTO_ID = 0;

/**
 * Gültige Einstellungs-Schlüssel (Konto-Sync).
 *
 * Bewusst **nicht** `…_\d+$`: Das hätte die versionsbezogenen Schlüssel
 * (`worship_key_12_akustik`) still verworfen und Einstellungen geräteübergreifend gelöscht (#215).
 * Der End-Anker ist trotzdem nötig, sonst kommt `worship_key_1<Müll>` durch.
 */
export const SETTINGS_KEY_RE = new RegExp(
  `^worship_(?:${SETTINGS_BASES.join('|')})_\\d+(?:_[a-z0-9-]+){0,2}$`,
);

/** Längster gespeicherter Einstellungswert – Server und Extension kappen gleich (#334). */
export const SETTINGS_MAX_WERT = 4000;

/** Nur der Anfang eines Einstellungs-Schlüssels bis zur Lied-ID – für `songIdOf` auf dem Server. */
export const SETTINGS_SONGID_RE = new RegExp(`^worship_(?:${SETTINGS_BASES.join('|')})_(\\d+)`);

/**
 * Lied-ID eines Anmerkungs-Schlüssels (`song12_…` → 12), sonst `null`.
 *
 * Stand vorher inline im Server (`/^song(\d+)_/`); die Extension filtert ihre Personen-Dateien nach
 * derselben Regel (#334) – deshalb hier, nicht ein zweites Mal von Hand.
 */
export function songIdOfAnnoKey(key: string): number | null {
  const m = key.match(/^song(\d+)_/);
  return m ? Number(m[1]) : null;
}

/** Lied-ID eines Einstellungs-Schlüssels (`worship_key_12_…` → 12), sonst `null`. */
export function songIdOfSettingsKey(key: string): number | null {
  const m = key.match(SETTINGS_SONGID_RE);
  return m ? Number(m[1]) : null;
}

/** Alte (versionslose) Schlüssel auf das aktuelle Schema heben: `song12_3` → `song12_voriginal_3`. */
export function normalizeAnnoKey(key: string): string {
  if (ANNO_KEY_RE.test(key)) return key;
  const m = key.match(/^song(\d+)_(\d+)$/);
  return m ? `song${m[1]}_voriginal_${m[2]}` : key;
}

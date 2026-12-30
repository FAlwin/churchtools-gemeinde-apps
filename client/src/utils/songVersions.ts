import type { SetlistSong } from '@shared/types/index';
import { tonartFuersBlatt } from '@shared/lieder/transpose';
import { pushSetting } from '../services/userSettings';
import { lokalSchreiben } from './lokalSpeicher';

// Alle Anzeige-Einstellungen (auch Spalten & Textgröße) werden geräteübergreifend über das Konto
// synchronisiert – ein Schlüssel ohne Geräte-Suffix. NUR der Zoom bleibt pro Geräteklasse getrennt;
// das steuert PageDeck separat (eigener Schlüssel mit `_d<klasse><spalten>`).
function fullKey(base: string, songId: number, versionKey: string): string {
  return `worship_${base}_${songId}_${versionKey}`;
}

/**
 * Schlüssel einer Einstellung, die für das GANZE Lied gilt – nicht je Version (#198).
 * Betrifft die gewählte Version selbst (`ver`) und die Anzeigequelle (`view`, Dokument vs.
 * Akkorde – die hängt am Arrangement, nicht an der ChordPro-Fassung).
 */
function songKey(base: string, songId: number): string {
  return `worship_${base}_${songId}`;
}

/** Liest eine lied-weite Einstellung. */
export function lsSong(base: string, songId: number): string | null {
  return localStorage.getItem(songKey(base, songId));
}

/**
 * Schreibt/entfernt eine lied-weite Einstellung (lokal + Konto-Sync).
 *
 * Warum als Funktion und nicht inline: Die Schlüssel `worship_view_<id>` und `worship_ver_<id>`
 * wurden vorher an je zwei Stellen zusammengesetzt – einmal beim Lesen (`chartSettings`/
 * `selectedVersionKey`), einmal beim Schreiben (`ChordChart`). Ein Tippfehler auf einer Seite
 * hätte die Einstellung still ins Leere laufen lassen.
 */
export function setLsSong(base: string, songId: number, value: string | null): void {
  const k = songKey(base, songId);
  lokalSchreiben(k, value); // wirft nie – sonst entfiele das Hochladen (#457)
  pushSetting(k, value);
}

/** Eine auswählbare Version inkl. Original (immer erste Auswahl). */
export interface ResolvedVersion {
  key: string;
  name: string;
  text: string;
}

/** Alle auswählbaren Versionen eines Lieds: Original + benannte Versionen aus ChurchTools. */
export function availableVersions(song: SetlistSong): ResolvedVersion[] {
  return [{ key: 'original', name: 'Original', text: song.chordpro }, ...song.versions];
}

/**
 * Aktuell gewählte Version eines Lieds (aus localStorage, pro Lied).
 * Standard: Original, falls vorhanden; sonst die erste Version (Legacy-Lieder ohne Original).
 */
export function selectedVersionKey(song: SetlistSong): string {
  const saved = lsSong('ver', song.id);
  const keys = availableVersions(song).map((v) => v.key);
  if (saved && keys.includes(saved)) return saved;
  return song.chordpro ? 'original' : (song.versions[0]?.key ?? 'original');
}

/** ChordPro-Text einer Version (fällt auf das Original zurück). */
export function versionText(song: SetlistSong, key: string): string {
  return availableVersions(song).find((v) => v.key === key)?.text ?? song.chordpro;
}

/**
 * Die Tonart, in der der Text dieser Version **notiert** ist (#398) – die eine Stelle dafür.
 *
 * Eine benannte Version mit eigener `{key: …}`-Zeile steht in DIESER Tonart; ohne eigene Zeile
 * (und das Original immer) in `originalKey`. Von hier aus rechnet die Anzeige den Versatz zur
 * gewählten Tonart. Vorher stand überall `song.originalKey` – für jede Version, ob sie passte oder
 * nicht. Wer den Versatz an einer zweiten Stelle rechnet, muss DIESE Funktion nehmen; sonst ist es
 * wieder die halbe Regel.
 */
export function notierteTonart(song: SetlistSong, versionKey: string): string {
  const version = song.versions.find((v) => v.key === versionKey);
  return version?.writtenKey || song.originalKey;
}

/**
 * **Die klingende Tonart, wie das Blatt sie nennt:** die eigene Wahl (`key`), sonst die Ziel-Tonart – D# heißt Eb
 * (`tonartFuersBlatt`). EINE Stelle für Blatt, Kopf und Menüs; leer, wenn beide fehlen.
 */
export function klingendeTonart(
  song: SetlistSong,
  versionKey: string,
  key: string | null = null,
): string {
  return tonartFuersBlatt(key || song.targetKey || '', notierteTonart(song, versionKey));
}

/**
 * Woher ein Roh-Einstellungswert kommt: aus dem Gerät (`localStorage`) oder aus einer gelieferten
 * Schlüssel-Tabelle (die Roh-Einstellungen einer anderen Person beim Ansehen ihrer Notizen).
 */
export type SettingSource = (key: string) => string | null;

/** Die Gerätequelle – der Normalfall. */
export const fromLocalStorage: SettingSource = (key) => localStorage.getItem(key);

/**
 * Schlüssel-Kandidaten eines pro-Version gespeicherten Werts, in Vorrang-Reihenfolge.
 *
 * Die Rückfälle sind Migrationen und **müssen für jede Quelle gleich gelten** (#247): Vorher las
 * `settingsForLevel` seine Tabelle mit nur dem ersten Kandidaten – wer seine Einstellungen noch unter
 * einem älteren Schlüssel hatte, wurde beim Ansehen seiner Notizen mit Standardwerten dargestellt.
 */
function versionKeyCandidates(base: string, songId: number, versionKey: string): string[] {
  const keys = [
    fullKey(base, songId, versionKey),
    // Migration: Spalten/Textgröße waren früher pro Geräteklasse gespeichert (_dlarge/_dphone).
    // Vorhandenen Wert übernehmen (iPad/PC bevorzugt), damit die Einstellung nicht verloren geht;
    // beim nächsten Ändern wird sie unter dem geräteübergreifenden Schlüssel gespeichert.
    `worship_${base}_${songId}_${versionKey}_dlarge`,
    `worship_${base}_${songId}_${versionKey}_dphone`,
  ];
  // Fallback: alte song-only-Schlüssel (Migration) für 'original'.
  if (versionKey === 'original') keys.push(`worship_${base}_${songId}`);
  return keys;
}

/** Liest einen pro-Version gespeicherten Einstellungswert aus einer beliebigen Quelle. */
export function readVersioned(
  src: SettingSource,
  base: string,
  songId: number,
  versionKey: string,
): string | null {
  for (const key of versionKeyCandidates(base, songId, versionKey)) {
    const v = src(key);
    if (v !== null) return v;
  }
  return null;
}

/**
 * Liest einen pro-Version gespeicherten Einstellungswert vom Gerät. Für 'original' wird auf die alten
 * song-only-Schlüssel zurückgegriffen (Migration bestehender Einstellungen).
 */
export function lsVersion(base: string, songId: number, versionKey: string): string | null {
  return readVersioned(fromLocalStorage, base, songId, versionKey);
}

/** Schreibt/entfernt einen pro-Version gespeicherten Einstellungswert (lokal + Konto-Sync). */
export function setLsVersion(
  base: string,
  songId: number,
  versionKey: string,
  value: string | null,
): void {
  const k = fullKey(base, songId, versionKey);
  lokalSchreiben(k, value); // wirft nie – sonst entfiele das Hochladen (#457)
  pushSetting(k, value);
}

/**
 * Einen pro-Version gespeicherten Wert ganz entfernen – auch unter den alten Schlüsseln (Rückfälle in
 * `versionKeyCandidates`), sonst läse `lsVersion` danach den alten Wert. „Eigene Werte dieses Lieds entfernen“ (OS4).
 */
export function entferneVersioned(base: string, songId: number, versionKey: string): void {
  setLsVersion(base, songId, versionKey, null);
  // Auch im Konto entfernen – die alten Schlüssel passen auf `SETTINGS_KEY_RE`, der Abgleich holte sie sonst zurück.
  for (const k of versionKeyCandidates(base, songId, versionKey).slice(1))
    if (localStorage.getItem(k) !== null) {
      lokalSchreiben(k, null);
      pushSetting(k, null);
    }
}

/**
 * Was eine Version von der mitbekommt, aus der sie entstand (Alwin, 30.10.2026: „Wenn ich etwas einstelle zb im Editor
 * … soll bitte genau die Ansicht, mit dem gleichen Aussehen von vorher erscheinen“). Die Einstellungen gelten je
 * Version; eine im Editor neu gespeicherte Version stand deshalb in Schrift 20, einer Spalte, mit Akkorden da.
 *
 *  - **neu** (aus dem Original oder einer anderen Version angelegt): das Aussehen und die Spielhilfen – Schrift, Spalten,
 *    Nur Text, Kapo, Zählweise, Unterteilung, Größen und Farben (OS4). Die Tonart regelt `uebernimmTonart` selbst (der Text steht schon in ihr); die
 *    Abschnitts-Transponierung nicht, denn die Abschnitte der neuen Version können andere sein.
 *  - **umbenannt** (dieselbe Version unter neuem Namen, also neuem Schlüssel): alles, auch Tonart und Abschnitte.
 *  - **gleicherText** (#1216: am Original den Ablauf geändert → neue Version mit demselben, untransponierten Text, nur
 *    die `{flow}`-Zeile ist anders): alles wie beim Umbenennen – die Tonart steht NICHT im Text, und die Abschnitte
 *    sind dieselben. Sonst öffnete die neue Version in der ChurchTools-Tonart statt der gewählten.
 */
const MITNEHMEN = {
  neu: ['fs', 'cols', 'lyrics', 'capo', 'zaehl', 'unter', 'beton', 'stil'],
  umbenannt: ['fs', 'cols', 'lyrics', 'capo', 'zaehl', 'unter', 'beton', 'key', 'secshift', 'stil'],
  gleicherText: [
    'fs',
    'cols',
    'lyrics',
    'capo',
    'zaehl',
    'unter',
    'beton',
    'key',
    'secshift',
    'stil',
  ],
} as const;

/**
 * Überträgt die Einstellungen der Version `von` auf `nach` – nur was an `von` gesetzt ist und an `nach` noch nicht
 * (nichts überschreiben, wie bei den Umzügen in `versionMigration`). Geschrieben über `setLsVersion`, damit sie auch
 * auf die anderen Geräte gehen. Gibt die Zahl der übertragenen Werte zurück.
 *
 * **Muss vor `selectVersion` laufen** – die liest die Einstellungen der neuen Version sofort.
 */
export function einstellungenMitnehmen(
  songId: number,
  von: string,
  nach: string,
  art: keyof typeof MITNEHMEN,
): number {
  if (von === nach) return 0;
  let anzahl = 0;
  for (const base of MITNEHMEN[art]) {
    const wert = lsVersion(base, songId, von);
    if (wert === null || lsVersion(base, songId, nach) !== null) continue;
    setLsVersion(base, songId, nach, wert);
    anzahl++;
  }
  return anzahl;
}

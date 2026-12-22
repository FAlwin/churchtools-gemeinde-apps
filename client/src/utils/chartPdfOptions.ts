import type { SetlistSong } from '@shared/types/index';
import type { ChordPdfOptions } from '@ui/lied/chordPdf';
import type { SongSettings } from './chartSettings';
import { notierteTonart } from './songVersions';
import { getSemitoneOffset } from '@shared/lieder/transpose';
import { ablaufAnzeige, ablaufSchrift } from './eigenerAblauf';
import { ohneKapo } from './ohneKapo';
import { stilFarbenFuer } from './blattStil';

/**
 * Übersetzt die Anzeige-Einstellungen eines Lieds in die PDF-Optionen (#197).
 *
 * Lag bisher inline in `ChordChart.tsx` mitten im Render-Pfad. Als reine Funktion ist vor allem die
 * **Tonart-Rechnung** prüfbar: Der Versatz ist `Ziel − Original`, und der **Kapo wird abgezogen** –
 * ein Kapo im 2. Bund heißt, dass 2 Halbtöne TIEFER notiert wird, weil der Kapo sie wieder anhebt.
 * Ein Vorzeichenfehler hier transponiert das ganze Liederheft falsch.
 */
export function pdfOptionsForSong(
  song: SetlistSong,
  st: SongSettings,
  logo: HTMLImageElement | string | null = null,
): ChordPdfOptions {
  // Rückfall bis zur Original-Tonart: Hat ein Lied in ChurchTools keine Ziel-Tonart, stand hier
  // vorher ein leerer Wert und der Versatz war nicht mehr berechenbar. Die frühere zweite Fassung
  // in `songPdfOpts.ts` fiel korrekt auf `originalKey` zurück – diese Regel gilt jetzt hier (#239).
  const targetKey = st.key || song.targetKey || song.originalKey || '';
  // Von der Tonart aus, in der DIESE Version notiert ist – nicht immer von der des Originals (#398).
  // Eine in D geschriebene Fassung eines G-Liedes wurde vorher von G aus verschoben.
  const notiert = notierteTonart(song, st.versionKey);
  return {
    semitones: getSemitoneOffset(notiert, targetKey) - st.capo,
    cols: st.cols,
    // Die Anzeige rechnet in Bildschirm-Pixeln, die PDF in Punkt – 0,6 ist der eingespielte Faktor.
    // Nie unter 8 pt, sonst wird das Chart auf dem Notenständer unlesbar.
    fontPt: Math.max(8, Math.round(st.fontSize * 0.6)),
    lyricsOnly: st.lyricsOnly,
    sectionSemitones: st.secShift,
    displayKey: targetKey,
    logo,
    // Persönliche Auswahl „Eigener Ablauf“ (#1216) – hier und nur hier: Bildschirm, „Als PDF teilen“ und Ablauf-PDF laufen alle
    // durch diese Funktion. Wer ein Blatt baut, ohne hier vorbeizukommen, zeigt den eigenen Ablauf nicht. Je Lied
    // (18.12.2026): die Wahl für dieses Lied, sonst die Vorgabe aus Einstellungen.
    eigenerAblauf: ablaufAnzeige(song.id),
    // Ebenso persönlich (#1221): wie der Ablauf im Kopf geschrieben wird (Dezent / Kürzel / Groß).
    ablaufSchrift: ablaufSchrift(),
    // OS5: Kapo für den Kopf („Kapo 2 (F)“) und den klingenden Akkord; wie er aussieht, ist persönlich (Konto).
    // Hier und nur hier – Teilen und Drucken zeigen damit dasselbe wie der Bildschirm.
    kapo: st.capo,
    ohneKapo: ohneKapo(),
    // OS4 „Größen und Farben“: Farben je Textart, „Dieses Lied“ vor „Alle Lieder“. Auch fürs Teilen (immer hell).
    farben: stilFarbenFuer(song.id, st.versionKey),
  };
}

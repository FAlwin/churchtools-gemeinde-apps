import type { SetlistSong } from '@shared/types/index';
import type { ChordPdfOptions } from '@ui/lied/chordPdf';
import type { SongSettings } from './chartSettings';
import { klingendeTonart, notierteTonart } from './songVersions';
import { getSemitoneOffset } from '@shared/lieder/transpose';
import { ablaufAnzeige, ablaufSchrift, eigeneImBlatt } from './eigenerAblauf';
import { ohneKapo } from './ohneKapo';
import { schreibweiseFuer } from '@ui/lied/schreibweise';
import { textPt, wirksameFarben, wirksameGroessen, wirksamesAusblenden } from '@ui/lied/blattStil';
import { eigeneFarben } from './eigeneFarben';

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
  const targetKey = klingendeTonart(song, st.versionKey, st.key) || song.originalKey || '';
  // Von der Tonart aus, in der DIESE Version notiert ist – nicht immer von der des Originals (#398).
  // Eine in D geschriebene Fassung eines G-Liedes wurde vorher von G aus verschoben.
  const notiert = notierteTonart(song, st.versionKey);
  const anzeige = ablaufAnzeige(song.id);
  const semitones = getSemitoneOffset(notiert, targetKey) - st.capo;
  const kling = ohneKapo();
  return {
    semitones,
    // Schreibweise der Akkorde (Eb statt D#). `undefined`, wo nichts mit b steht, und bei „Nur Text“ – der Lage-Stempel
    // zählt jeden gesetzten Wert.
    mitB: st.lyricsOnly
      ? undefined
      : schreibweiseFuer(targetKey, {
          semitones,
          kapo: st.capo,
          teile: st.secShift,
          klingt: st.capo > 0 && kling.stelle !== 'aus',
        }),
    cols: st.cols,
    // Die Anzeige rechnet in Bildschirm-Pixeln, die PDF in Punkt – 0,6 ist der eingespielte Faktor (`textPt`, EINE
    // Stelle mit dem Fenster „Größen und Farben“). Nie unter 8 pt, sonst wird das Chart auf dem Notenständer unlesbar.
    fontPt: textPt(st.fontSize),
    lyricsOnly: st.lyricsOnly,
    sectionSemitones: st.secShift,
    displayKey: targetKey,
    logo,
    // Persönliche Auswahl „Eigener Ablauf“ (#1216) – hier und nur hier: Bildschirm, „Als PDF teilen“ und Ablauf-PDF laufen alle
    // durch diese Funktion. Wer ein Blatt baut, ohne hier vorbeizukommen, zeigt den eigenen Ablauf nicht. Je Lied
    // (18.12.2026): die Wahl für dieses Lied, sonst die Vorgabe aus Einstellungen.
    eigenerAblauf: anzeige,
    // Ebenso persönlich (#1221): wie der Ablauf im Kopf geschrieben wird (Dezent / Kürzel / Groß).
    ablaufSchrift: ablaufSchrift(),
    // „Eigene Einträge auch im Blatt“ – nur bei „Wie gesungen“, sonst gibt es keine Stelle dafür. Aus = `undefined`, nicht
    // `false`: Der Lage-Stempel zählt jeden gesetzten Wert, und bestehende Notizen sollen ihren behalten.
    eigeneImBlatt: anzeige === 'gesungen' && eigeneImBlatt() ? true : undefined,
    // OS5: Kapo für den Kopf („Kapo 2 (F)“) und den klingenden Akkord; wie er aussieht, ist persönlich (Konto).
    // Hier und nur hier – Teilen und Drucken zeigen damit dasselbe wie der Bildschirm.
    kapo: st.capo,
    ohneKapo: kling,
    // OS4 „Größen und Farben“: je Textart Farbe, Größe und an/aus – „Dieses Lied“ vor „Alle Lieder“ (`st.stil`, in
    // `buildSettings` zusammengeführt). Auch fürs Teilen (immer hell). Ohne eigene Werte `undefined` = Blatt wie heute.
    farben: wirksameFarben(st.stil, eigeneFarben()),
    groessen: wirksameGroessen(st.fontSize, st.stil),
    ausblenden: wirksamesAusblenden(st.stil),
  };
}

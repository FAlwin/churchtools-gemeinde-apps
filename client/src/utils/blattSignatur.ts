import type { SetlistSong } from '@shared/types/index';

/**
 * **Wann das Blatt neu gezeichnet werden muss** – alles, was aus dem Lied aufs Blatt kommt (#1240).
 *
 * Bis zum 02.12.2026 bestand die Signatur nur aus der **Länge** der Texte (`chordpro.length`, je Version
 * `text.length`). Alwin in der Test-Instanz: Leiste „D“, Blatt in C – oder umgekehrt –, erst „Transponieren“ zeichnete
 * neu. Zwei Lücken: Von D nach C umgeschrieben bleibt die Länge gleich, und eine neue Tonart des Arrangements
 * (`targetKey`) ändert den Text gar nicht. Die Leiste rechnet die Tonart jedes Mal frisch (`deriveActiveSongView`), das
 * Blatt nur bei neuer Signatur – also liefen beide auseinander.
 *
 * Darum hier der volle Inhalt plus jedes Feld, das `pdfOptionsForSong`/`chordPdf` liest. Kommt dort ein Feld dazu,
 * gehört es auch hierher (Test `blattSignatur.test.ts`).
 */
export function blattSignatur(songs: readonly SetlistSong[]): string {
  return JSON.stringify(
    songs.map((s) => [
      s.id,
      s.arrangementId,
      s.title,
      s.author,
      s.originalKey,
      s.targetKey,
      s.timeSig,
      s.bpm,
      s.ccli,
      s.chordpro ?? '',
      s.versions.map((v) => [v.key, v.name, v.writtenKey ?? null, v.text]),
    ]),
  );
}

import type { AnnotationText } from '@shared/types/index';
import { readPageTexts, textSchluessel } from './annotationKeys';
import type { Seitenlage, TextQuelle } from './teilNotizen';

/**
 * **Wo die Texte eines Lieds liegen** (OSN N3): die Seiten-Schlüssel einer Ebene im Gerät – gefunden über ihren
 * Präfix, nicht über die jetzige Seitenzahl. Ist ein Lied geschrumpft (größere Spalten, kleinere Schrift), liegen
 * Notizen womöglich unter einer Seite, die es gerade nicht gibt; ihr Teil steht aber noch da (Vorschlag Abschnitt 2).
 */

/** Was eine Seite zum Verteilen braucht: ihre Lage und die Präfixe beider Darstellungen ihres Lieds. */
export interface NotizLage {
  /** Das Lied der Seite – zum Festmachen aller Notizen eines Lieds. */
  songId: number;
  ziel: Seitenlage;
  praefixe: { praefix: string; eigeneEbene: boolean }[];
}

/** Die Seiten einer Ebene, unter denen Texte liegen (`<praefix><seite>_text`). */
export function seitenMitTexten(praefix: string): number[] {
  const ende = textSchluessel('');
  const out: number[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(praefix) || !k.endsWith(ende)) continue;
    const mitte = k.slice(praefix.length, k.length - ende.length);
    if (/^\d+$/.test(mitte)) out.push(Number(mitte));
  }
  return out.sort((a, b) => a - b);
}

/**
 * Alle Textquellen eines Lieds: jede Seite beider Darstellungen. `live` geht vor dem Gerätespeicher – die Seiten,
 * die gerade offen sind, halten ihren Stand im Zustand (`usePageDraw`), und der ist womöglich noch nicht geschrieben.
 */
export function textQuellen(
  nl: NotizLage,
  live: ReadonlyMap<string, AnnotationText[]>,
  // Die Suche im Gerätespeicher – hereingereicht, damit der Aufrufer sie zwischenspeichern kann (sie läuft je Render).
  seitenVon: (praefix: string) => number[] = seitenMitTexten,
): TextQuelle[] {
  const out: TextQuelle[] = [];
  for (const { praefix, eigeneEbene } of nl.praefixe) {
    const seiten = new Set(seitenVon(praefix));
    for (const k of live.keys()) {
      const m = k.startsWith(praefix) ? /^(\d+)$/.exec(k.slice(praefix.length)) : null;
      if (m) seiten.add(Number(m[1]));
    }
    for (const seite of [...seiten].sort((a, b) => a - b)) {
      const key = praefix + seite;
      out.push({
        key,
        seite,
        eigeneEbene,
        texte: live.get(key) ?? readPageTexts<AnnotationText>(key),
      });
    }
  }
  return out;
}

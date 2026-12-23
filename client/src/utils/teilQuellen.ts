import type { AnnotationText } from '@shared/types/index';
import { readPageTexts, textSchluessel } from './annotationKeys';
import { stricheFestmachen } from '../services/annotations';
import {
  festmachen,
  verteilen,
  type ListenAenderung,
  type Seitenlage,
  type TextQuelle,
} from './teilNotizen';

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

/**
 * **Festmachen vor dem Umstellen** (Rest von N5) für EINE Seite eines Lieds: die eigenen Notizen ohne Anker bekommen einen –
 * mit der Lage, die gerade zu sehen ist. Blättern (je offene Seite) und Rolle (je A4-Seite) gehen darüber.
 */
export function festmachenAuf(
  nl: NotizLage,
  seite: number,
  schreiben: (key: string, f: ListenAenderung) => void,
): void {
  const eigen = nl.praefixe.find((x) => x.eigeneEbene);
  if (!eigen) return;
  const ziel = { ...nl.ziel, seite };
  schreiben(eigen.praefix + seite, (liste) => festmachen(liste, ziel) ?? liste);
}

/**
 * **Striche festmachen vor dem Umstellen** (OSN N7): Jede A4-Seite des Lieds in der gezeigten Ebene, deren Striche noch
 * keine (passende) Lage haben, bekommt die Lage, in der sie gerade zu sehen ist – nur das Feld, nie das Bild. Gilt für
 * Blättern und Rolle gleich: Der Satz ist immer der A4-Satz des Lieds. Gibt zurück, ob geschrieben wurde.
 */
export function stricheFestmachenAuf(nl: NotizLage): boolean {
  const eigen = nl.praefixe.find((x) => x.eigeneEbene);
  if (!eigen) return false;
  let geschrieben = false;
  for (let i = 0; i < nl.ziel.satz.seiten; i++)
    geschrieben = stricheFestmachen(eigen.praefix + i, nl.ziel) || geschrieben;
  return geschrieben;
}

/**
 * **Fremde Notizen (Team-Notizen) auf einer Seite** (OSN N6): dieselbe Verteilung wie bei den eigenen – verankerte
 * Notizen der anderen Person stehen an ihrem Teil, „bei jedem Chorus“ an jedem, auch wenn sie auf einer anderen Seite
 * gespeichert sind. Ohne Lage (Dokument, kein Satzplan) oder ohne Seitenzahl im Schlüssel die Texte unter `fremdKey`,
 * wie bisher. Angesehen wird nur die gewählte Ebene der anderen Person (dieselbe, die „Übernehmen“ kopiert) – nie die
 * andere Darstellung. Liest nur.
 *
 * Im Layout der anderen Person (`effSettings` – solange sich nicht alles an den Teil hängen lässt, OSN N7d-2) stimmt ihr
 * Stempel, und jede Notiz bleibt bitgleich an ihrem `fx`/`fy`. Im eigenen Layout tragen alle Texte einen Anker.
 */
export function fremdeTexte(
  fremdKey: string | null,
  ziel: Seitenlage | null,
  seitenVon: (praefix: string) => number[] = seitenMitTexten,
): (AnnotationText & { herkunft?: string })[] {
  if (!fremdKey) return [];
  const m = ziel ? /^(.*\D)\d+$/.exec(fremdKey) : null;
  if (!ziel || !m) return readPageTexts<AnnotationText>(fremdKey);
  const nl: NotizLage = { songId: 0, ziel, praefixe: [{ praefix: m[1], eigeneEbene: true }] };
  return verteilen(textQuellen(nl, new Map(), seitenVon), ziel, null);
}

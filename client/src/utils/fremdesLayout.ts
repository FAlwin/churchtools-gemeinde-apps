import type { AnnotationText } from '@shared/types/index';
import { strichLageLesen } from '../services/annotations';
import { ohneTextSuffix, readPageTexts, textSchluessel } from './annotationKeys';
import { strichSeitenDer } from './stricheImSatz';

/**
 * **Fremde Notizen im eigenen Layout?** (OSN N7d-2, Entscheidung 4, Alwin 23.12.2026)
 *
 * Nur wenn sich ALLES der angesehenen Ebene an den Teil hängen lässt:
 * - jede Seite mit Strichen hat eine gültige Lage (`strichLageLesen` – passt sie nicht zum Bild, ist es Altbestand);
 * - jede Text-Notiz hat einen Anker. Ein Text ohne Anker steht an `fx`/`fy` ihres Satzes und rutschte im eigenen;
 * - die Ebene gehört zum Arrangement, das auf dem eigenen Blatt steht (`arrangementPasst`) – sonst zählen Teil und
 *   Zeile in einem anderen Text.
 *
 * Sonst bleibt es beim Layout der anderen Person (`effSettings`), wie bisher. Eine Ebene ohne jede Notiz braucht
 * nichts umzurechnen; sie darf im eigenen Layout erscheinen. Liest nur.
 *
 * `praefix` = Präfix der angesehenen Ebene im Spiegel (`VIEW_NS` + `levelPrefix`).
 */
export function eigenesLayoutMoeglich(praefix: string, arrangementPasst: boolean): boolean {
  if (!arrangementPasst) return false;
  const schluessel: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(praefix)) schluessel.push(k);
  }
  const striche = strichSeitenDer(praefix, schluessel);
  if (striche.some((s) => localStorage.getItem(s.key) && !strichLageLesen(s.key))) return false;
  const textSeiten = strichSeitenDer(
    praefix,
    schluessel.filter((k) => k === textSchluessel(ohneTextSuffix(k))).map(ohneTextSuffix),
  );
  return textSeiten.every((s) => readPageTexts<AnnotationText>(s.key).every((t) => !!t.anker));
}

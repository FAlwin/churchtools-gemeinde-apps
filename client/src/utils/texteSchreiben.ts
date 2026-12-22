import type { AnnotationText } from '@shared/types/index';
import { pushField } from '../services/annotations';
import { readPageTexts, textSchluessel } from './annotationKeys';
import { lokalSchreiben } from './lokalSpeicher';
import type { ListenAenderung } from './teilNotizen';

/**
 * **Die gespeicherten Texte einer Seite ändern, die gerade nicht offen ist** (OSN N3/N4b): dasselbe wie der
 * Speicher-Effekt von `usePageDraw` – Gerät (wirft nie) und Konto. Blättern (`PageDeck`, für Seiten außerhalb der offenen)
 * und Rolle (`RollenMalen`, alle Seiten) schreiben darüber. `true`, wenn sich etwas geändert hat.
 */
export function texteAendern(key: string, f: ListenAenderung): boolean {
  const alt = readPageTexts<AnnotationText>(key);
  const neu = f(alt);
  if (JSON.stringify(neu) === JSON.stringify(alt)) return false;
  lokalSchreiben(textSchluessel(key), neu.length ? JSON.stringify(neu) : null);
  pushField(key, 'texts', neu);
  return true;
}

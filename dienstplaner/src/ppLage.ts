import { ctJetzt } from '@ui/ct/verbindung';
import { rechnerAnzeige, type RechnerAnzeige } from '@shared/propresenter/anzeige';
import type { PpAblage } from './ladePropresenter';
import { abschnittEtikett } from './propresenterTexte';

/**
 * **Was die Ablage „ProPresenter“ gerade hergibt** – EINE Regel für die Zeile der Übersicht, den Bereich und sein Etikett (EO-1;
 * vorher steckte sie im Abschnitt selbst: „nichts da → kein Abschnitt“).
 *  - `laedt`: noch nicht gelesen (kein Stand, kein Fehler).
 *  - `fehlt`: gelesen, aber **nicht eingerichtet** – die Ablage gibt es nicht, oder noch keine Brücke hat sich gemeldet
 *    (Entscheidung Alwin 11.12.2026: dann zeigt die Übersicht keine Zeile).
 *  - `fehler`: **Lesefehler** ohne je einen Stand – er ist kein „nicht eingerichtet“, die Zeile steht da.
 *  - `rechner`: mindestens ein Rechner (ein späterer Lesefehler lässt den letzten Stand stehen und steht daneben).
 */
export type PpLage =
  | { art: 'laedt' }
  | { art: 'fehlt' }
  | { art: 'fehler'; fehler: string }
  | { art: 'rechner'; rechner: RechnerAnzeige[]; jetzt: number; fehler: string | null };

export function ppLage(ablage: PpAblage | null, fehler: string | null): PpLage {
  if (!ablage) return fehler ? { art: 'fehler', fehler } : { art: 'laedt' };
  const jetzt = Math.max(ablage.jetzt, ctJetzt());
  const rechner = rechnerAnzeige(ablage.werte, jetzt);
  return rechner.length === 0 ? { art: 'fehlt' } : { art: 'rechner', rechner, jetzt, fehler };
}

/** Die Zeile „ProPresenter“ gibt es in der Übersicht nur, wenn sich Rechner melden – oder das Lesen scheitert. */
export const ppZeigen = (l: PpLage): boolean => l.art === 'rechner' || l.art === 'fehler';

/** Das Etikett an der Überschrift: der schlechteste Zustand aller Rechner – ohne Rechner keins. */
export const ppEtikett = (l: PpLage) =>
  l.art === 'rechner' ? abschnittEtikett(l.rechner.map((x) => x.zustand)) : undefined;

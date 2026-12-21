import type { EtikettTon } from '@ui/bedienung/Etikett';
import { ctJetzt } from '@ui/ct/verbindung';
import { rechnerAnzeige, type RechnerAnzeige } from '@shared/propresenter/anzeige';
import type { PpAblage } from './ladePropresenter';
import { abschnittEtikett } from './propresenterTexte';

/**
 * **Was die Ablage „ProPresenter“ gerade hergibt** – EINE Regel für die Zeile der Übersicht, den Bereich und sein Etikett (EO-1;
 * vorher steckte sie im Abschnitt selbst: „nichts da → kein Abschnitt“).
 *  - `laedt`: noch nicht gelesen (kein Stand, kein Fehler).
 *  - `fehlt`: gelesen, aber **nicht eingerichtet** – die Ablage gibt es nicht (`ablage: false`; oder man sieht sie nicht, das
 *    lässt sich nicht unterscheiden), oder noch keine Brücke hat sich gemeldet (`ablage: true`). Die Übersicht zeigt dann
 *    keine Zeile (Entscheidung Alwin 11.12.2026) – außer für wen einrichten darf (17.12.2026, A17-6d).
 *  - `fehler`: **Lesefehler** ohne je einen Stand – er ist kein „nicht eingerichtet“, die Zeile steht da.
 *  - `rechner`: mindestens ein Rechner (ein späterer Lesefehler lässt den letzten Stand stehen und steht daneben).
 */
export type PpLage =
  | { art: 'laedt' }
  | { art: 'fehlt'; ablage: boolean }
  | { art: 'fehler'; fehler: string }
  | { art: 'rechner'; rechner: RechnerAnzeige[]; jetzt: number; fehler: string | null };

export function ppLage(ablage: PpAblage | null, fehler: string | null): PpLage {
  if (!ablage) return fehler ? { art: 'fehler', fehler } : { art: 'laedt' };
  const jetzt = Math.max(ablage.jetzt, ctJetzt());
  const rechner = rechnerAnzeige(ablage.werte, jetzt);
  return rechner.length === 0
    ? { art: 'fehlt', ablage: ablage.kategorie !== null }
    : { art: 'rechner', rechner, jetzt, fehler };
}

/**
 * Die Zeile „ProPresenter“ gibt es in der Übersicht, wenn sich Rechner melden oder das Lesen scheitert – und für wen die Brücke
 * einrichten darf (`darfEinrichten`, Kategorien anlegen im Dienstplaner) auch ohne Brücke (Entscheidung Alwin 17.12.2026).
 */
export const ppZeigen = (l: PpLage, darfEinrichten = false): boolean =>
  l.art === 'rechner' || l.art === 'fehler' || (darfEinrichten && l.art === 'fehlt');

/**
 * Das Etikett an der Überschrift: der schlechteste Zustand aller Rechner; ohne Rechner für wen einrichten darf „Nicht
 * eingerichtet“, sonst keins. Ist keine Ablage zu sehen und fehlt „Berechtigungen verwalten“ (`pruefbar`), ist das kein
 * „fehlt“, sondern „Nicht prüfbar“ (Einrichtungs-Bauplan, Regel 3).
 */
export const ppEtikett = (
  l: PpLage,
  darfEinrichten = false,
  pruefbar = false,
): { ton: EtikettTon; text: string } | undefined => {
  if (l.art === 'rechner') return abschnittEtikett(l.rechner.map((x) => x.zustand));
  if (l.art === 'fehlt' && darfEinrichten)
    return { ton: 'neutral', text: pruefbar || l.ablage ? 'Nicht eingerichtet' : 'Nicht prüfbar' };
  return undefined;
};

import type { Formular, OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { kastenVon } from '@shared/anmeldung/teilnehmende';
import {
  GEBURTSDATUM_KINDER_TEXT,
  geburtsdatumNoetigText,
  geburtsdatumWeitereText,
} from './anzeige';

/**
 * **Fehlt das Geburtsdatum, wo das Formular es braucht?** (A1, Fund 11) – ersetzt den Schalter „Geburtsdatum abfragen
 * (Pflicht)“ in der Leiste. Das Geburtsdatum ist jetzt ein Baustein wie jeder andere; der Baukasten weist nur noch
 * dort darauf hin, wo es gebraucht wird, und bietet den Knopf dazu an. Er ändert nichts von selbst.
 *
 * - `preis`: Es gibt Preise nach Alter oder einen Geschwister-Rabatt (`wozuGeburtsdatum`), der Text ist derselbe
 *   wie an der Preise-Karte und am Feld (`geburtsdatumNoetigText`).
 * - `weitere` (A2-4): Bei „Weitere Personen“ rechnen die Preise nach Alter für jede Person – das Geburtsdatum muss also
 *   auch für die weiteren Personen angehakt sein (`nurErste` fehlt). Sonst derselbe Hinweis mit demselben Knopf.
 * - `kinder`: „Kinder anmelden“ gehört mit dem Geburtsdatum der Kinder zusammen. Es ist derselbe fehlende Baustein – gibt es
 *   schon den Hinweis am Preis, steht dieser nicht noch einmal da (eine Meldung, ein Knopf).
 *
 * `knopf`: „hinzufuegen“, wenn der Baustein fehlt oder ausgeschaltet ist; „pflicht“, wenn er da, aber nicht Pflicht
 * ist (ältere Formulare); „haken“, wenn er Pflicht ist, aber bei „Weitere Personen“ nur Person 1 gefragt wird. Pflicht
 * für jede Person ist die einzige Art, in der die Preise nach Alter rechnen können.
 */
export interface GeburtsHinweis {
  text: string;
  knopf: 'hinzufuegen' | 'pflicht' | 'haken';
}

export function geburtsdatumHinweis(
  formular: Formular,
  wozu: 'alter' | 'geschwister' | null,
  wer: OeffentlicheEinstellungen['wer'],
): { preis: GeburtsHinweis | null; kinder: GeburtsHinweis | null } {
  const birth = [...formular.anmeldung, ...formular.person].find((f) => f.id === 'birth');
  // Bei „Weitere Personen“ zählt auch der Haken: Das Geburtsdatum nur für Person 1 reicht den Preisen nicht.
  const nurErste = kastenVon(wer) === 'weitere' && !!birth?.nurErste;
  if (birth?.zustand === 'pflicht' && !nurErste) return { preis: null, kinder: null };
  const knopf =
    birth && birth.zustand !== 'aus'
      ? birth.zustand === 'pflicht'
        ? 'haken'
        : 'pflicht'
      : 'hinzufuegen';
  return {
    preis: wozu
      ? {
          text: knopf === 'haken' ? geburtsdatumWeitereText(wozu) : geburtsdatumNoetigText(wozu),
          knopf,
        }
      : null,
    kinder: wer === 'kinder' && !wozu ? { text: GEBURTSDATUM_KINDER_TEXT, knopf } : null,
  };
}

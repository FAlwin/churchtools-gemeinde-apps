import type { Formular, OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { GEBURTSDATUM_KINDER_TEXT, geburtsdatumNoetigText } from './anzeige';

/**
 * **Fehlt das Geburtsdatum, wo das Formular es braucht?** (A1, Fund 11) – ersetzt den Schalter „Geburtsdatum abfragen
 * (Pflicht)“ in der Leiste. Das Geburtsdatum ist jetzt ein Baustein wie jeder andere; der Baukasten weist nur noch
 * dort darauf hin, wo es gebraucht wird, und bietet den Knopf dazu an. Er ändert nichts von selbst.
 *
 * - `preis`: Es gibt Preise nach Alter oder einen Geschwister-Rabatt (`wozuGeburtsdatum`), der Text ist derselbe
 *   wie an der Preise-Karte und am Feld (`geburtsdatumNoetigText`).
 * - `kinder`: „Nur Kinder“ gehört mit dem Geburtsdatum der Kinder zusammen. Es ist derselbe fehlende Baustein – gibt es
 *   schon den Hinweis am Preis, steht dieser nicht noch einmal da (eine Meldung, ein Knopf).
 *
 * `knopf`: „hinzufuegen“, wenn der Baustein fehlt oder ausgeschaltet ist; „pflicht“, wenn er da, aber nicht Pflicht
 * ist (ältere Formulare). Pflicht ist die einzige Art, in der die Preise nach Alter rechnen können.
 */
export interface GeburtsHinweis {
  text: string;
  knopf: 'hinzufuegen' | 'pflicht';
}

export function geburtsdatumHinweis(
  formular: Formular,
  wozu: 'alter' | 'geschwister' | null,
  wer: OeffentlicheEinstellungen['wer'],
): { preis: GeburtsHinweis | null; kinder: GeburtsHinweis | null } {
  const birth = [...formular.anmeldung, ...formular.person].find((f) => f.id === 'birth');
  if (birth?.zustand === 'pflicht') return { preis: null, kinder: null };
  const knopf = birth && birth.zustand !== 'aus' ? 'pflicht' : 'hinzufuegen';
  return {
    preis: wozu ? { text: geburtsdatumNoetigText(wozu), knopf } : null,
    kinder: wer === 'kinder' && !wozu ? { text: GEBURTSDATUM_KINDER_TEXT, knopf } : null,
  };
}

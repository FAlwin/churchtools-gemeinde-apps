import { useLaden } from '@ui/ct/useLaden';
import { mailVorlagenLaden, type MailVorlage } from './mailVorlage';

/** Die Vorlagen fürs Fenster – einmal je Öffnen, `null`, solange sie laden oder nicht lesbar sind. */
export function useMailVorlagen() {
  const { stand } = useLaden(mailVorlagenLaden, []);
  return {
    vorlagen: stand.art === 'fertig' ? stand.daten : null,
    fehler: stand.art === 'fehler' ? stand.fehler.text : null,
  };
}

/** Lässt sich mit dieser Vorlage eine Vorschau zeigen? Ohne das Recht verweigert ChurchTools sie. */
export const vorschauVorlage = (
  vorlagen: readonly MailVorlage[] | null,
  wert: number | null,
): number | null => (vorlagen?.some((v) => v.id === wert && v.lage === 'da') ? wert : null);

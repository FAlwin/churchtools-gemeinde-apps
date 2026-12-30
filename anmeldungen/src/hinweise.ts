import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { kastenVon } from '@shared/anmeldung/teilnehmende';
import { KASTEN_TEXT } from './anzeige';

/**
 * **„Woher kommt das?“** – die Texte hinter dem kleinen ⓘ im Formular-Baukasten (Alwin, 14.10.2026: „nicht ganz
 * klar, was woher kommt und was warum Pflicht ist“; Entwurf v5). Schlüssel sind Feld-IDs oder die Bereiche
 * „teil“, „kontakt“ und „preis“. `null`, wo es nichts zu erklären gibt – dort steht auch kein ⓘ. Seit A2-3a stehen
 * Preis und Datenschutz an der Stelle, an die man sie gezogen hat (nicht mehr fest am Ende) – die Texte sagen es nicht
 * mehr.
 */
export function hinweisZu(wo: string, wer: OeffentlicheEinstellungen['wer']): string | null {
  switch (wo) {
    case 'name':
      return 'Pflicht: ChurchTools braucht den Namen, um die Anmeldung anzulegen – es sucht die Person oder legt sie neu an.';
    case 'mail':
      return 'Pflicht: An diese Adresse schickt ChurchTools die Bestätigung. Wer schon bekannt ist, bestätigt einmal.';
    case 'pname':
      return 'Pflicht: Jede Person wird in ChurchTools einzeln als Teilnehmer eingetragen – dafür braucht es ihren Namen.';
    case 'birth':
      return 'Der Baustein „Geburtsdatum“ aus der Leiste rechts. Preise nach Alter und der Geschwister-Rabatt brauchen es – dann ist er Pflicht.';
    case 'priv':
      return 'Pflicht: Ohne Einwilligung dürfen die Angaben nicht gespeichert werden (Datenschutz). Du kannst die Einwilligung an jede Stelle im Formular ziehen.';
    case 'kontakt':
      if (kastenVon(wer) === null)
        return 'Hier stehen die Fragen in der Reihenfolge, in der Gäste sie sehen. Es meldet sich genau eine Person an, deshalb kannst du alle Fragen beliebig sortieren.';
      return 'Hier stehen die Fragen, die es einmal je Anmeldung gibt: wer anmeldet und wie das Team diese Person erreicht – bei „Weitere Personen“ auch die eigenen Angaben der ersten Person. Eine neue eigene Frage gehört hierher, wenn sie nur einmal gestellt werden soll.';
    case 'preis': {
      const woher =
        'Kommt aus den Preisen der Veranstaltung (Bereich „Vorbereiten“ → Preise) und erscheint nur, wenn es eine Auswahl oder Extras gibt.';
      return kastenVon(wer) === null
        ? `${woher} Du kannst ihn an jede Stelle im Formular ziehen.`
        : `${woher} Er rechnet aus den Personen darüber und steht darum unter dem Kasten „Weitere Personen“ bzw. „Kinder“.`;
    }
    case 'teil': {
      const kasten = kastenVon(wer);
      if (kasten === null)
        return 'Es meldet sich genau eine Person an. Für mehrere Personen ziehst du „Weitere Personen“ oder „Kinder anmelden“ aus der Leiste ins Formular.';
      const woher = `Dieser Kasten ist der Baustein „${KASTEN_TEXT[kasten][0]}“ aus der Leiste rechts – mit ✕ nimmst du ihn wieder heraus.`;
      return kasten === 'kinder'
        ? `${woher} Elternteil und Kontakt stehen oben; für jedes Kind kommen die Fragen im Kasten. Sie bleiben zusammen, weil sie für jedes Kind wiederholt werden. „+ Weiteres Kind“ gehört dazu.`
        : `${woher} Die erste Person ist, wer das Formular ausfüllt – ihre Angaben stehen oben. Für jede weitere kommen die angehakten Fragen noch einmal. Deshalb bleiben die Fragen je Person zusammen. „+ Weitere Person“ gehört dazu.`;
    }
    default:
      return null;
  }
}

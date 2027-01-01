import type { SpeicherGrund } from '@shared/ct/versionierterWert';
import { PLANER_GRUPPENRECHTE } from '@shared/dienstplan/abfrageAutomatik';
import type { VerfuegbarkeitArt } from '@shared/dienstplan/abfragen';
import { kategorieName } from '@shared/dienstplan/kategorieNamen';
import type { ErklaerungPunkt } from './Erklaerung';

/** Hinweis, wenn der gespeicherte Wert nicht lesbar ist – er stammt dann womöglich aus einer neueren Fassung: nie überschreiben. */
export const ABFRAGE_UNLESBAR =
  'Die Abfrage wurde mit einer neueren Version des Dienstplaners gespeichert – bitte neu laden.';

/** Was im Fenster „Abfrage“ steht, wenn Lesen oder Speichern scheitert. */
export function abfragenFehlerText(grund: SpeicherGrund, lesen: boolean): string {
  switch (grund) {
    case 'konflikt':
      return 'Ein anderer hat die Abfrage gerade geändert – nichts überschrieben.';
    case 'abgemeldet':
      return 'Nicht mehr bei ChurchTools angemeldet – Seite neu laden.';
    case 'kein-recht':
      return 'ChurchTools erlaubt dir das nicht. Dafür braucht es in ChurchTools die Rechte für die Kategorie „Dienstplaner: Einstellungen“.';
    case 'voruebergehend':
      return lesen
        ? 'ChurchTools antwortet gerade nicht – die Abfrage konnte nicht gelesen werden.'
        : 'ChurchTools antwortet gerade nicht – nicht gespeichert. Bitte gleich noch einmal.';
    case 'nicht-angekommen':
      return 'ChurchTools hat es angenommen, nachgelesen steht aber der alte Stand da. Bitte neu lesen und prüfen.';
    case 'zu-gross':
      return 'Das ist zu groß für einen Wert in ChurchTools.';
  }
}

/**
 * Der leise Hinweis zu den automatischen Erinnerungen – **die eine Stelle dafür** (Start-Dialog, Stand, Einstellungen). Eingerichtet
 * verschickt ChurchTools die Erinnerungen selbst (Routine, R-5b); sonst bleibt „Erinnern“ per Hand.
 */
export const automatikHinweis = (gruppe: string, eingerichtet: boolean, mails = true) =>
  !mails
    ? 'Erinnerungs-Mails sind in den Einstellungen aus – erinnert wird per Hand („Erinnern“).'
    : eingerichtet
      ? 'Erinnerungen verschickt ChurchTools gegen 0:15 Uhr an alle, die dann noch offen sind.'
      : `Automatische Erinnerungen sind für ${gruppe} noch nicht eingerichtet – bis dahin per „Erinnern“.`;

/** Im Stand: wer noch in der Hilfsgruppe steht, bekommt noch Erinnerungen. */
export const bekommenErinnerungenText = (n: number): string =>
  n === 0
    ? 'Niemand bekommt noch Erinnerungen.'
    : n === 1
      ? '1 Person bekommt noch Erinnerungen.'
      : `${n} Personen bekommen noch Erinnerungen.`;

/** Der Abgleich beim Öffnen des Stands: wer ausgetragen wurde, weil er inzwischen nicht mehr offen ist. */
export const abgleichText = (n: number): string =>
  n === 1
    ? '1 Person ausgetragen, die inzwischen geantwortet hat.'
    : `${n} Personen ausgetragen, die inzwischen geantwortet haben.`;

/**
 * Die zwei Arten, die Verfügbarkeit zu fragen (V-2) – Wortlaut aus dem abgenommenen Entwurf
 * `verfuegbarkeit-einstellungen-v4.html`; seit EO-3 mit kurzer Unterzeile, die langen Sätze stehen in
 * `VERFUEGBARKEIT_ERKLAERUNG`. Anders als der Plan gilt die Art sofort.
 */
export const VERFUEGBARKEIT_WAHL: { wert: VerfuegbarkeitArt; label: string; kurz: string }[] = [
  { wert: 'zusagen', label: 'Ja · Vielleicht · Nein', kurz: 'Jede Person antwortet je Termin.' },
  {
    wert: 'abwesend',
    label: 'Nur abwesend',
    kurz: 'Jede Person hakt nur an, wann sie nicht kann.',
  },
];

/** „Wie funktioniert das?“ zu „Verfügbarkeit fragen“ (EO-3): was die zwei Arten für die Planer bedeuten. */
export const VERFUEGBARKEIT_ERKLAERUNG: readonly ErklaerungPunkt[] = [
  {
    wort: 'Ja · Vielleicht · Nein',
    text: 'Jede Person sagt je Termin zu, vielleicht oder ab. Die Planer sehen „Ja“ und „Vielleicht“ beim Einteilen.',
  },
  {
    wort: 'Nur abwesend',
    text: 'Jede Person hakt nur an, wann sie nicht kann. Alle anderen Termine gelten als „kann“.',
  },
  { wort: 'Wann es gilt', text: 'Die Art gilt sofort, nicht erst ab der nächsten Abfrage.' },
];

/** Der Schalter „Erinnerungen per Mail“ (R-6) – Wortlaut aus dem abgenommenen Entwurf `erinnerungen-schalter.html`. */
export const MAILS_SCHALTER = 'Erinnerungen per Mail';
export const MAILS_AUS = 'Aus – per Hand erinnern geht trotzdem: Planen → „Mehr“ → „Erinnern“.';
/** Zur Erklärung (EO-3): wann die Mails kommen und wer keine bekommt. */
export const MAILS_WANN =
  'ChurchTools erinnert alle, die noch nicht geantwortet haben, gegen 0:15 Uhr am jeweiligen Tag. Wer alles beantwortet hat oder pausiert, bekommt keine.';
export const MAILS_FRIST =
  'Die Frist legst du beim Start der Abfrage fest: Planen → „Mehr“ → „Abfrage …“. Eine laufende Abfrage behält ihren bisherigen Plan.';
/** Der Schalter wird im Entwurf auf „aus“ gelegt, während eine Abfrage läuft (sie erinnert weiter nach dem bisherigen Plan). */
export const mailsAusLaufend = (frist: string): string =>
  `Die laufende Abfrage (Frist ${frist}) erinnert noch nach dem bisherigen Plan. Sofort stoppen: Planen → „Mehr“ → „Abfrage …“ → „Abfrage beenden“.`;

/** Im Einstellungen-Abschnitt, solange für die Gruppe eine Abfrage läuft. */
export const PLAN_GILT_AB_NAECHSTER =
  'Eine Abfrage läuft gerade – Änderungen am Plan gelten erst für die nächste.';

/** Was die Einrichtung in ChurchTools anlegt und warum – für „Was ist das?“ (Kasten) und das Einrichten-Fenster. */
export const EINRICHTEN_WARUM =
  'Damit Erinnerungen auch dann rausgehen, wenn niemand den Dienstplaner öffnet, legt der Dienstplaner in ChurchTools eine Hilfsgruppe mit einer Routine an.';

/** Der Gruppentyp – nur zu lesen, wenn er fehlt oder seinen Teilnehmern etwas fehlt. */
export const EINRICHTEN_TYP =
  'Einmal für alle Dienstgruppen, nur für die Hilfsgruppen der Erinnerungen. Wer darin steht, darf seine Gruppe sehen und selbst austreten.';

/** Die Hilfsgruppe in einem Satz: was drinsteht und was Mitarbeitende davon sehen. */
export const EINRICHTEN_GRUPPE =
  'Darin steht nur, wem in einer laufenden Abfrage noch Antworten fehlen. Der Dienstplaner trägt Personen ein und wieder aus. Mitarbeitende sehen die Gruppe in ChurchTools unter „Meine Gruppen“ und können dort austreten – dann bekommen sie keine Erinnerungen mehr.';

/** Die Routine in einem Satz. */
export const EINRICHTEN_ROUTINE =
  'ChurchTools führt sie selbst aus, auch wenn niemand den Dienstplaner öffnet. Wer aus der Gruppe ausgetragen wird, bekommt ab sofort nichts mehr.';

/**
 * Was die Planer in ChurchTools bekommen – **die zwei Rechte, genau so benannt wie dort**, nur für diese Gruppe. Kein Leiter:
 * Sie sind normale Teilnehmer und werden erinnert wie alle.
 */
export const EINRICHTEN_RECHTE = `Damit Planer die Mitglieder und die Routine der Gruppe ändern dürfen, bekommen sie in ChurchTools zwei Rechte – nur für diese Gruppe: „${PLANER_GRUPPENRECHTE[0].name}“ und „${PLANER_GRUPPENRECHTE[1].name}“. Sie werden dadurch nicht Leiter, sondern bleiben normale Teilnehmer und werden erinnert wie alle.`;

/** Erklärzeile zur Ablage „Antworten <Gruppe>“ (V-4). */
export const EINRICHTEN_ABLAGE =
  'Dort speichert der Dienstplaner die Antworten der Mitarbeitenden – bei „Nur abwesend“ nur, dass jemand auf „Fertig“ getippt hat. Ohne sie geht „Fertig“ nicht, und die Planer sehen nicht, wer fertig ist.';

/** Der Hinweis, wenn die Ablage da ist, das Einrichten sie aber nicht ändern kann (nicht zu sehen oder nicht zu ändern). */
export const EINRICHTEN_ABLAGE_RECHTE =
  'Die Rechte darauf lassen sich hier nicht setzen – bitte in ChurchTools freigeben (sehen, ändern, löschen für die Mitarbeitenden der Gruppe).';

/** Der Start einer Abfrage „Nur abwesend“ ohne bereite Ablage (V-4). */
export const abfrageOhneAblage = (gruppe: string): string =>
  `Für ${gruppe} fehlt die Ablage „${kategorieName('Antworten', gruppe)}“ – erst „Einrichten …“ unter Einstellungen › Erinnerungen per Mail.`;

/** Der Schlusssatz: alles ist ansehbar, und was passiert, wenn man es entfernt. */
export const EINRICHTEN_ANSEHEN =
  'Alles lässt sich in ChurchTools ansehen. Entfernt man die Gruppe dort, gibt es keine automatischen Erinnerungen mehr – Abfragen und „Erinnern“ per Hand gehen trotzdem.';

/**
 * „Wie funktioniert das?“ zu „Erinnerungen per Mail“ (EO-3) – die Sätze, die vorher unter den Feldern standen. Die Texte zur
 * Einrichtung sind dieselben Konstanten wie im Fenster „Einrichten …“ (`EinrichtenFenster`), nicht abgetippt.
 */
export const ERINNERUNGEN_ERKLAERUNG: readonly ErklaerungPunkt[] = [
  { wort: 'Wann', text: MAILS_WANN },
  { wort: 'Frist', text: MAILS_FRIST },
  {
    wort: 'In ChurchTools',
    text: `${EINRICHTEN_WARUM} ${EINRICHTEN_GRUPPE} ${EINRICHTEN_ROUTINE} ${EINRICHTEN_RECHTE}`,
  },
];

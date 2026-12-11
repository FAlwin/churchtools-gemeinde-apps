import { useState } from 'react';
import {
  nurPersonenPfade,
  type Antworten,
  type Feld,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import {
  gezeigteSeiten,
  mitSchritten,
  schrittName,
  seiteFehlt,
  seiteVon,
  seiten,
  type Seite,
} from '@shared/anmeldung/formularSchritte';

/** Woran eine Seite zu erkennen ist – an ihrem Baustein; Schritt 1 hat keinen. */
const kennung = (s: Seite) => s.schritt?.id ?? null;

/**
 * **Das Formular in Schritten** (Etappe F2b, Entwurf `f2-schritte-v1`): welche Seite gerade offen ist, „Weiter“ und
 * „Zurück“. Was auf welcher Seite steht, welche gezeigt werden und was fehlt, kommt aus
 * `@shared/anmeldung/formularSchritte` (F2a) – hier nur das Blättern.
 *
 * Die offene Seite merkt sich ihren Baustein, nicht ihre Nummer: Wird davor ein Schritt übersprungen oder wieder
 * gezeigt, bleibt man auf derselben Seite. Fällt die offene Seite selbst weg, gilt die gezeigte davor.
 * Ohne Schritte (oder `aktiv` = false, z. B. im Baukasten) gibt es genau eine Seite mit allem.
 *
 * `nurPerson` (F2d, „Person dazu“ von Hand): Gefragt wird nur nach der Person – Seiten ohne Fragen je Person fallen
 * weg, und „Weiter“ verlangt nur deren Pflichtfragen (die Kontakt-Antworten stehen schon bei der Anmeldung).
 */
export function useSchritte({
  e,
  antworten,
  aktiv,
  nurPerson = false,
}: {
  e: OeffentlicheEinstellungen;
  antworten: Antworten;
  aktiv: boolean;
  nurPerson?: boolean;
}) {
  const mit = aktiv && mitSchritten(e.formular);
  const [offen, setOffen] = useState<string | null>(null);
  const alle = seiten(e.formular);
  // Aus denselben Seiten wie `alle` – sonst findet `includes` die offene Seite nicht (F2b, Durchlauf 16.11.2026).
  const sichtbar = mit ? gezeigteSeiten(e.formular, antworten, alle) : [];
  const mitPerson = sichtbar.filter((s) => s.person.length > 0);
  const gezeigt = nurPerson && mitPerson.length ? mitPerson : sichtbar;
  let seite: Seite | null = null;
  if (mit) {
    // Die offene Seite – fällt sie weg, die gezeigte davor (in der Reihenfolge aller Seiten).
    const bis = alle.findIndex((s) => kennung(s) === offen);
    for (let i = Math.max(0, bis); i >= 0 && !seite; i--)
      if (gezeigt.includes(alle[i])) seite = alle[i];
    seite ??= gezeigt[0];
  }
  const nr = seite ? gezeigt.indexOf(seite) : 0;
  const letzte = !mit || nr === gezeigt.length - 1;
  const erstePersonen = mit ? gezeigt.find((s) => s.person.length > 0) : undefined;

  return {
    /** Hat das Formular Schritte (und blättert es)? */
    mit,
    /** Alle Seiten (für den Balken: übersprungene gestrichelt) und die gezeigten. */
    alle,
    gezeigt,
    /** Die offene Seite (`null` ohne Schritte). */
    seite,
    /** Nummer der offenen Seite unter den gezeigten (ab 0). */
    nr,
    erste: nr === 0,
    letzte,
    /** Wie der offene Schritt heißt. */
    name: seite ? schrittName(e, seite) : '',
    /**
     * Steht diese Anmeldungsfrage (über oder unter dem Kasten) auf der offenen Seite? Ohne Schritte: alle. Preis und
     * Datenschutz einer übersprungenen Seite rücken nach (`seiteVon`, A2-3a).
     */
    zeigtKontakt: (f: Feld) => !seite || seiteVon(alle, sichtbar, f) === seite,
    /** Steht diese Frage je Person auf der offenen Seite? Ohne Schritte: alle. */
    zeigtPerson: (f: Feld) => !seite || seite.person.includes(f),
    /** Hat die offene Seite Fragen je Person? */
    mitPersonen: !seite || seite.person.length > 0,
    /** „+ Weitere Person“ und „Entfernen“ – nur auf der ersten Seite mit Fragen je Person (Klick-Runde 8). */
    personenAnlegen: !mit || seite === erstePersonen,
    /**
     * **Weiter:** Was auf der offenen Seite fehlt (dieselbe Pflichtprüfung wie beim Absenden, `seiteFehlt`). Fehlt
     * nichts, geht es zur nächsten gezeigten Seite.
     */
    weiter(): string[] {
      if (!seite || letzte) return [];
      const alleFehlt = seiteFehlt(e.formular, antworten, seite, alle);
      const fehlt = nurPerson ? nurPersonenPfade(alleFehlt) : alleFehlt;
      if (!fehlt.length) setOffen(kennung(gezeigt[nr + 1]));
      return fehlt;
    },
    /** Zurück zur gezeigten Seite davor – ohne Prüfung, die Antworten bleiben. */
    zurueck() {
      if (seite && nr > 0) setOffen(kennung(gezeigt[nr - 1]));
    },
  };
}

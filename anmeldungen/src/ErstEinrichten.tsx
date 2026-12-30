import type { ReactNode } from 'react';
import { StandZeichen } from '@ui/einrichtung/StandZeichen';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import {
  ANMELDUNGEN_ANLEITUNG,
  einrichtenStand,
  type EinrichtungsLage,
} from '@shared/anmeldung/einrichtungSoll';
import { WEG_ZUR_ERLAUBTEN_HERKUNFT } from '@shared/anmeldung/erlaubteHerkunft';
import { WEG_ZUR_EINRICHTUNG } from '@shared/anmeldung/einstellungenKategorie';
import s from './Startseite.module.scss';

/**
 * **Erst einrichten** – solange keine Formular-Adresse gespeichert (oder für einen selbst nicht lesbar) ist.
 *
 * Zwei Teile (ER-6a): erst die Grundeinrichtung in ChurchTools (Assistent, Vorschau), dann die Adresse des Formulars. Nutzbar
 * ist die Erweiterung erst mit eigener Adresse der Gemeinde (Alwin 14.10.2026: „Voraussetzung für diese Extension, auf
 * keinen Fall soll unsere Domain da sichtbar werden“).
 *
 * Wem ein Recht zum Einrichten fehlt, erfährt welches. Allen anderen sagt die Seite beides, was es sein kann: nicht
 * eingerichtet oder kein Leserecht – ChurchTools antwortet in beiden Fällen gleich.
 */
export function ErstEinrichten({
  admin,
  lage,
  onEinrichten,
  onEinstellungen,
}: {
  /** Gruppen-Admin – darf die Einstellungen der Gemeinde öffnen. */
  admin: boolean;
  lage: EinrichtungsLage;
  onEinrichten: () => void;
  onEinstellungen: () => void;
}) {
  const stand = einrichtenStand(lage);
  const grundFertig = lage.alleAblagen && !lage.angefangen;
  if (stand === 'einrichten' && !grundFertig)
    return (
      <Karte titel="Erst einrichten">
        <p>
          Du beantwortest vier Fragen: Wer arbeitet mit den Anmeldungen, welche Teams bieten
          Veranstaltungen an, welche Angaben bekommen neue Personen, und wer darf sich mit eigenem
          Zugang anmelden? Danach siehst du jede Änderung, bevor etwas in ChurchTools gespeichert
          wird.
        </p>
        <p>Als Zweites braucht das Anmeldeformular eine eigene Adresse eurer Gemeinde.</p>
        <FensterKnopf onClick={onEinrichten}>
          {lage.angefangen ? 'Weiter einrichten' : 'Einrichten'}
        </FensterKnopf>
      </Karte>
    );
  if (stand === 'rechtFehlt')
    return (
      <Karte titel="Dir fehlt noch ein Recht">
        <p>Zum Einrichten brauchst du in ChurchTools zwei Rechte:</p>
        <ul className={s.rechte}>
          <li>
            <StandZeichen stand={lage.darfAnlegen ? 'ok' : 'warn'} />
            Kategorien erstellen (bei der Erweiterung „Anmeldungen“)
          </li>
          <li>
            <StandZeichen stand={lage.verwalten ? 'ok' : 'warn'} />
            Berechtigungen verwalten
          </li>
        </ul>
        <p>
          {lage.verwalten
            ? '„Kategorien erstellen“ kannst du dir in der Rechteverwaltung von ChurchTools selbst geben. Öffne danach diese Seite neu.'
            : 'Bitte jemanden, der Berechtigungen verwalten darf, die Anmeldungen einmal zu öffnen und einzurichten.'}
        </p>
      </Karte>
    );
  if (lage.einstellungen && (admin || lage.verwalten))
    return (
      <Karte titel="Jetzt noch die Adresse">
        <p>
          Das Anmeldeformular braucht eine eigene Adresse eurer Gemeinde, z. B.
          <b> anmeldung.eure-gemeinde.de</b>. Einmalig:
        </p>
        <ol>
          <li>
            Beim Anbieter eurer Website eine Subdomain anlegen und das Formular-Paket (
            <code>anmeldungen-formular-….zip</code> vom Release) entpackt dorthin hochladen.
          </li>
          <li>
            In ChurchTools die Adresse als <b>erlaubte Herkunft</b> eintragen – sonst darf das
            Formular nicht mit ChurchTools sprechen: {WEG_ZUR_ERLAUBTEN_HERKUNFT}.
          </li>
          <li>Hier unter „Einstellungen“ die Adresse eintragen.</li>
        </ol>
        <p>
          <a href={ANMELDUNGEN_ANLEITUNG} target="_blank" rel="noopener noreferrer">
            Ausführlich in der Anleitung
          </a>
        </p>
        <FensterKnopf onClick={onEinstellungen}>Einstellungen öffnen</FensterKnopf>
      </Karte>
    );
  return (
    <Karte titel="Noch nicht bereit">
      <p>
        {lage.einstellungen
          ? 'Die Adresse des Anmeldeformulars fehlt noch. Ein Gruppen-Admin trägt sie in den Anmeldungen unter „Einstellungen“ ein.'
          : `Die Anmeldungen sind noch nicht eingerichtet, oder dir fehlt in ChurchTools das Recht, die Einstellungen zu lesen. ${WEG_ZUR_EINRICHTUNG}`}
      </p>
    </Karte>
  );
}

function Karte({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className={s.karte} aria-labelledby="einrichten">
      <div className={s.kopf}>
        <h2 id="einrichten">{titel}</h2>
      </div>
      <div className={s.einrichten}>{children}</div>
    </section>
  );
}

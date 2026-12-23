/**
 * **Leserecht auf die Einstellungen der Gemeinde** – die Erweiterungs-Seite (Regeln und Rechte in
 * `@shared/anmeldung/einstellungenLeserecht`): mit den echten Anschlüssen (`modulPort`, `ctPortMit`). Nur für Admins
 * („Berechtigungen verwalten“); alle anderen können keine Rechte vergeben und tun nichts.
 *
 * Zwei Auslöser, beide still: nach dem Speichern der Einstellungen (`gemeinde.ts`) und einmal je Seitenaufruf, wenn ein
 * Admin die Erweiterung öffnet (`App.tsx`) – so bekommt, wer später „Anmeldungen sehen“ erhält, das Leserecht beim
 * nächsten Öffnen durch einen Admin. Beide werfen nie: Die Einstellungen und die Seite funktionieren auch ohne.
 */
import { ctPortMit } from '@ui/ct/ctPort';
import { modulPort } from '@ui/ct/modulPort';
import { KATEGORIE_KUERZEL } from '@ui/anmeldeformular/gemeindeAblage';
import { einstellungenLeserechtSichern } from '@shared/anmeldung/einstellungenLeserecht';
import { uebersetzt } from '@ui/einrichtung/meldung';
import { darfBerechtigungenVerwalten } from './nachweise';

/** Rechte ergänzen (nur Admin). Wirft bei jedem Fehler – in den Fehlerarten des Projekts (`uebersetzt`). */
export async function einstellungenLeserechtEinrichten(): Promise<void> {
  try {
    await einstellungenLeserechtSichern(
      ctPortMit('Dir fehlt in ChurchTools das Recht dafür (Berechtigungen verwalten).'),
      modulPort,
      KATEGORIE_KUERZEL,
    );
  } catch (e) {
    throw uebersetzt(e);
  }
}

/** Wie `einstellungenLeserechtEinrichten`, aber nur für Admins und ohne je zu werfen (Fehler nur in der Konsole). */
export async function einstellungenLeserechtWennAdmin(): Promise<void> {
  try {
    if (await darfBerechtigungenVerwalten()) await einstellungenLeserechtEinrichten();
  } catch (e) {
    console.warn('Einstellungen: Leserecht ergänzen hat nicht geklappt.', e);
  }
}

let beimOeffnen: Promise<void> | null = null;

/** **Beim Öffnen der Erweiterung** (einmal je Seite): ein Admin ergänzt im Hintergrund das Leserecht. Wirft nie. */
export function einstellungenLeserechtBeimOeffnen(): Promise<void> {
  beimOeffnen ??= einstellungenLeserechtWennAdmin();
  return beimOeffnen;
}

/** Nur für Tests. */
export function _vergissOeffnen(): void {
  beimOeffnen = null;
}

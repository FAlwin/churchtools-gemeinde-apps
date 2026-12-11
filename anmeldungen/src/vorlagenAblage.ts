/**
 * **Eigene Vorlagen für neue Veranstaltungen** (A5) – die Erweiterungs-Seite der Ablage (Regeln, Format und Rechte in
 * `@shared/anmeldung/vorlagenAblage`): mit den echten Anschlüssen (`modulPort` für den Speicher, `ctPortMit` für die
 * Rechte). Fehler kommen in den Fehlerarten des Projekts heraus (`fehlerMeldung`).
 */
import { ApiError } from '@ui/ct/fehler';
import { ctPortMit } from '@ui/ct/ctPort';
import { modulId, modulPort } from '@ui/ct/modulPort';
import { heuteImKalender } from '@shared/ct/zeit';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  VORLAGEN_NICHT_EINGERICHTET,
  VorlageZuGross,
  vorlageSpeichern,
  vorlagenAblageSichern,
  vorlagenLesen,
  type GespeicherteVorlage,
} from '@shared/anmeldung/vorlagenAblage';
import { darfBerechtigungenVerwalten, uebersetzt } from './nachweise';

const WER = 'Die Erweiterung „Anmeldungen“';

/**
 * Die eigenen Vorlagen. Kein Recht, Kategorie nicht zu sehen oder Modul nicht zu finden heißt „keine“ (ohne Meldung);
 * Netz, Drosselung und 5xx **werfen** – dann zeigt das Fenster einen Hinweis statt still „keine Vorlagen“.
 */
export async function eigeneVorlagen(): Promise<GespeicherteVorlage[]> {
  let modul: number;
  try {
    modul = await modulId(WER);
  } catch (e) {
    if (modulPort.istNichtGefunden(e) || modulPort.istKeinRecht(e)) return [];
    throw e;
  }
  const r = await vorlagenLesen(modulPort, modul);
  return r.art === 'gelesen' ? r.vorlagen : [];
}

/** Kategorie anlegen und Rechte ergänzen (nur mit „Berechtigungen verwalten“). Wirft bei jedem Fehler. */
export async function vorlagenEinrichten(): Promise<void> {
  try {
    await vorlagenAblageSichern(
      ctPortMit('Dir fehlt in ChurchTools das Recht dafür (Berechtigungen verwalten).'),
      modulPort,
      VORLAGEN_NICHT_EINGERICHTET,
    );
  } catch (e) {
    throw uebersetzt(e);
  }
}

/**
 * **Im Hintergrund einrichten, wenn ein Admin das Fenster „Neue Veranstaltung“ öffnet.** Das Fenster funktioniert
 * auch, wenn das scheitert – dann nur ein Hinweis in der Konsole.
 */
export async function vorlagenEinrichtenWennAdmin(): Promise<void> {
  try {
    if (await darfBerechtigungenVerwalten()) await vorlagenEinrichten();
  } catch (e) {
    console.warn('Vorlagen: Einrichten im Hintergrund hat nicht geklappt.', e);
  }
}

/**
 * **„Als Vorlage speichern“** (⋯-Menü der Veranstaltung): unter dem Namen der Veranstaltung, mit den Startwerten
 * daraus (`alsVorlage`). Ein Admin richtet vorher die Ablage ein (so klappt es beim ersten Mal ohne Umweg), alle anderen
 * brauchen sie schon eingerichtet. Liefert `neu` oder `ersetzt`.
 */
export async function alsVorlageSpeichern(v: {
  name: string;
  gruppe: string;
  einstellungen: OeffentlicheEinstellungen;
}): Promise<'neu' | 'ersetzt'> {
  try {
    if (await darfBerechtigungenVerwalten()) await vorlagenEinrichten();
    return await vorlageSpeichern(
      modulPort,
      await modulId(WER),
      { ...v, heute: heuteImKalender() },
      VORLAGEN_NICHT_EINGERICHTET,
    );
  } catch (e) {
    // Zu groß ist keine Störung von ChurchTools: Die Meldung sagt, was zu tun ist.
    throw e instanceof VorlageZuGross ? new ApiError(422, e.message) : e;
  }
}

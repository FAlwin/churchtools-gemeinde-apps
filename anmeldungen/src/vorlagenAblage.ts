/**
 * **Eigene Vorlagen für neue Veranstaltungen** (A5) – die Erweiterungs-Seite der Ablage (Regeln, Format und Rechte in
 * `@shared/anmeldung/vorlagenAblage`): mit den echten Anschlüssen (`modulPort` für den Speicher, `ctPortMit` für die
 * Rechte). Fehler kommen in den Fehlerarten des Projekts heraus (`fehlerMeldung`).
 */
import { ApiError } from '@ui/ct/fehler';
import { angemeldeteId } from '@ui/ct/ich';
import { ctDaten } from '@ui/ct/verbindung';
import { ctPortMit } from '@ui/ct/ctPort';
import { modulId, modulPort } from '@ui/ct/modulPort';
import { heuteImKalender } from '@shared/ct/zeit';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  VORLAGEN_KATEGORIE,
  VORLAGEN_NICHT_EINGERICHTET,
  VorlageZuGross,
  loeschKategorienAus,
  vorlageEntfernen,
  vorlageSpeichern,
  vorlagenAblageSichern,
  vorlagenLesen,
  type GespeicherteVorlage,
  type VorlagenPlaetze,
} from '@shared/anmeldung/vorlagenAblage';
import { kategorieSuchen } from '@shared/ct/modulDaten';
import { uebersetzt } from '@ui/einrichtung/meldung';
import { darfBerechtigungenVerwalten } from './nachweise';
import { gemerkt } from './gemerkt';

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

/** Die Nummer der angemeldeten Person – `null`, wenn sie sich nicht klären lässt (dann zählt niemand als Ersteller). */
export async function meineNummer(): Promise<number | null> {
  try {
    return angemeldeteId(await ctDaten<unknown>('/whoami'));
  } catch {
    return null;
  }
}

/**
 * **Wer darf hier Vorlagen entfernen?** (A5b) – `ich` (Ersteller-Prüfung) und `admin`: „Daten löschen“ an der Kategorie
 * der Vorlagen. Lässt sich etwas davon nicht klären (Netz, kein Recht), gilt es als „nein“: Das Fenster zeigt dann kein ⋯
 * – Entfernen ist Beiwerk, nichts bricht.
 */
export async function entfernenRechte(): Promise<{ ich: number | null; admin: boolean }> {
  const ich = await meineNummer();
  try {
    const modul = await modulId(WER);
    const kategorie = await kategorieSuchen(modulPort, modul, VORLAGEN_KATEGORIE.kuerzel);
    if (kategorie === null) return { ich, admin: false };
    const global = await gemerkt<unknown>('/permissions/global');
    return { ich, admin: loeschKategorienAus(global).includes(kategorie) };
  } catch {
    return { ich, admin: false };
  }
}

/**
 * **Eine Vorlage entfernen** (für alle Teams). „Schon weg“ ist kein Fehler; sonst wirft es (Netz, 5xx, 403) – die Vorlage
 * steht dann noch. Danach liest das Fenster die Vorlagen neu (`eigeneVorlagen`).
 */
export async function entferneVorlage(wertId: number): Promise<void> {
  await vorlageEntfernen(modulPort, await modulId(WER), wertId);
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
 * daraus (`alsVorlage`) und den Plätzen samt Warteliste. Ein Admin richtet vorher die Ablage ein (so klappt es beim ersten Mal ohne Umweg), alle anderen
 * brauchen sie schon eingerichtet. Liefert `neu` oder `ersetzt`.
 */
export async function alsVorlageSpeichern(v: {
  name: string;
  gruppe: string;
  einstellungen: OeffentlicheEinstellungen;
  /** Plätze und Warteliste der Veranstaltung (stehen an der ChurchTools-Gruppe, nicht in den Einstellungen; A5c). */
  plaetze: VorlagenPlaetze;
}): Promise<'neu' | 'ersetzt'> {
  try {
    if (await darfBerechtigungenVerwalten()) await vorlagenEinrichten();
    return await vorlageSpeichern(
      modulPort,
      await modulId(WER),
      { ...v, heute: heuteImKalender(), von: await meineNummer() },
      VORLAGEN_NICHT_EINGERICHTET,
    );
  } catch (e) {
    // Zu groß ist keine Störung von ChurchTools: Die Meldung sagt, was zu tun ist.
    throw e instanceof VorlageZuGross ? new ApiError(422, e.message) : e;
  }
}

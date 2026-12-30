/**
 * **Die Angaben je Person einer Nachweis-Art** (N5a) – die Erweiterungs-Seite der Ablage im Datenspeicher (Regeln, Format und
 * Rechte in `@shared/anmeldung/nachweisAngaben`): mit den echten Anschlüssen (`modulPort` für Kategorie und Werte, `ctPortMit`
 * für die Rechte). Lesen und Schreiben der Vertrauenspersonen, Einrichten durch Admins.
 */
import { ApiError } from '@ui/ct/fehler';
import { ctPortMit } from '@ui/ct/ctPort';
import { modulId, modulPort } from '@ui/ct/modulPort';
import {
  nachweisAngabenLesen as lesen,
  nachweisAngabenLoeschen,
  nachweisAngabenSchreiben as schreiben,
  nachweisAngabenKuerzel,
  nachweisAngabenSichern,
  type AngabenAenderung,
  type NachweisAngaben,
} from '@shared/anmeldung/nachweisAngaben';
import { kategorieAusListe, kategorienLesen, kategorieSuchen } from '@shared/ct/modulDaten';
import { uebersetzt } from '@ui/einrichtung/meldung';

const WER = 'Die Erweiterung „Anmeldungen“';
const VERWEIGERT =
  'Dir fehlt in ChurchTools das Recht, die Angaben zu diesem Nachweis zu speichern.';
const VERWEIGERT_LOESCHEN =
  'Dir fehlt in ChurchTools das Recht, die Angaben zu diesem Nachweis zu löschen.';

/** Kein Recht (403) oder Modul nicht zu finden (404, ohne „Anmeldungen sehen“): für dich nicht sichtbar, nicht „keine Angaben“. */
const nichtSichtbar = (e: unknown): boolean =>
  modulPort.istKeinRecht(e) ||
  modulPort.istNichtGefunden(e) ||
  (e instanceof ApiError && e.status === 403);

/**
 * **Die Angaben aller Personen einer Art** – `null`, wenn sie für dich nicht lesbar sind (Kategorie fehlt oder nicht zu sehen,
 * kein Recht). Netz, Drosselung und 5xx werfen: vorübergehend ist nie „keine Angaben“.
 */
export async function nachweisAngabenDerArt(
  gruppe: number,
): Promise<Map<number, NachweisAngaben> | null> {
  try {
    const r = await lesen(modulPort, await modulId(WER), gruppe);
    return r.art === 'gelesen' ? r.angaben : null;
  } catch (e) {
    if (nichtSichtbar(e)) return null;
    throw e;
  }
}

/**
 * **Die Angaben einer Person ändern und nachlesen** – lesen, `aendern`, schreiben (nur Geändertes, die übrigen Felder bleiben
 * wie gelesen); wirft, wenn sie danach nicht genau so dastehen.
 */
export async function nachweisAngabenFesthalten(
  gruppe: number,
  person: number,
  aendern: AngabenAenderung,
): Promise<void> {
  await schreiben(modulPort, await modulId(WER), gruppe, person, aendern, VERWEIGERT);
}

/** **„Behalten“** (N5b): Die Person bleibt, die Erweiterung fragt in 12 Monaten wieder – nur „behalten“ wird geändert. */
export async function nachweisBehalten(
  gruppe: number,
  person: number,
  heute: string,
): Promise<void> {
  await nachweisAngabenFesthalten(gruppe, person, (alt) => ({ ...alt, behalten: heute }));
}

/** **Alle Angaben einer Person löschen** (N5b, Austragen) und nachlesen – wirft, wenn noch etwas dasteht. */
export async function nachweisAngabenEntfernen(gruppe: number, person: number): Promise<void> {
  await nachweisAngabenLoeschen(modulPort, await modulId(WER), gruppe, person, VERWEIGERT_LOESCHEN);
}

/** Gibt es die Kategorie der Art (und ist sie sichtbar)? Für die Zusammenfassung nach dem Speichern der Art. */
export async function nachweisAngabenKategorieDa(gruppe: number): Promise<boolean> {
  return (
    (await kategorieSuchen(modulPort, await modulId(WER), nachweisAngabenKuerzel(gruppe))) !== null
  );
}

/** Sind alle diese Ablagen zu sehen? Eine Anfrage für alle. */
export async function nachweisKategorienDa(kuerzel: readonly string[]): Promise<boolean> {
  const liste = await kategorienLesen(modulPort, await modulId(WER));
  return kuerzel.every((k) => kategorieAusListe(liste, k) !== null);
}

/**
 * **Kategorie anlegen und Rechte an die Leitung der Art ergänzen** (Admin) – für die angegebenen Arten, nur Fehlendes, nachgelesen.
 * Wirft bei jedem Fehler in den Fehlerarten des Projekts (`uebersetzt`).
 */
export async function nachweisAngabenEinrichten(
  arten: readonly { id: number; name: string }[],
  leiterRolle: number,
): Promise<void> {
  try {
    await nachweisAngabenSichern(
      ctPortMit('Dir fehlt in ChurchTools das Recht dafür (Berechtigungen verwalten).'),
      modulPort,
      arten.map((a) => ({ gruppe: a.id, name: a.name })),
      leiterRolle,
      VERWEIGERT,
    );
  } catch (e) {
    throw uebersetzt(e);
  }
}

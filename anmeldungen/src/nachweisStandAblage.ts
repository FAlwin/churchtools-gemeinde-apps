/**
 * **Der Nachweis-Stand für die Leitungen** (N3a) – die Erweiterungs-Seite der Ablage (Regeln, Format und Rechte in
 * `@shared/anmeldung/nachweisStandAblage`): mit den echten Anschlüssen (`modulPort` für den Datenspeicher, `ctPortMit` für
 * die Rechte) und dem Stand aus der einen Regel `personStand` → `standFuerLeitung`. Gelesen wird für die Ampel (N3d) mit
 * `nachweisStandLesen` aus dem gemeinsamen Baustein.
 */
import { ctPortMit } from '@ui/ct/ctPort';
import { modulId, modulPort } from '@ui/ct/modulPort';
import { kategorieSuchen } from '@shared/ct/modulDaten';
import { NACHWEIS_STAND_KATEGORIE } from '@shared/anmeldung/nachweise';
import { personStand, standFuerLeitung } from '@shared/anmeldung/nachweisStand';
import {
  artNamenLesen,
  nachweisAblageLesen,
  nachweisStandSchreiben,
  standAblageSichern,
  type NachweisAblage,
  type StandEintraege,
} from '@shared/anmeldung/nachweisStandAblage';
import { uebersetzt } from '@ui/einrichtung/meldung';
import type { NachweisArtMitPersonen } from './nachweisPersonen';

const WER = 'Die Erweiterung „Anmeldungen“';
const VERWEIGERT = 'Dir fehlt in ChurchTools das Recht, den Nachweis-Stand zu speichern.';

/** Kategorie anlegen und Rechte ergänzen (Admin). Wirft bei jedem Fehler – in den Fehlerarten des Projekts (`uebersetzt`). */
export async function nachweisStandEinrichten(leiterRolle: number): Promise<void> {
  try {
    await standAblageSichern(
      ctPortMit('Dir fehlt in ChurchTools das Recht dafür (Berechtigungen verwalten).'),
      modulPort,
      leiterRolle,
      VERWEIGERT,
    );
  } catch (e) {
    throw uebersetzt(e);
  }
}

/** Was der Stand einer Art braucht: ihre Nummer, Einstellungen und die gelesenen Personen. */
type ArtFuerStand = Pick<NachweisArtMitPersonen, 'id' | 'einstellungen' | 'personen'>;

/** Der Stand je Person einer Art für `heute` – `null`, wenn die Personen nicht gelesen wurden oder die Art nicht fertig ist. */
export function standDerArt(a: ArtFuerStand, heute: string): StandEintraege | null {
  if (a.personen === null || a.einstellungen === null) return null;
  return new Map(
    a.personen.map((p) => [
      p.personId,
      standFuerLeitung(personStand(p, a.einstellungen, heute).stand),
    ]),
  );
}

/**
 * **Den Stand der Arten schreiben, die man sieht** (Vertrauensperson oder Admin; beim Öffnen der Seite „Nachweise“ – und
 * damit auch nach „Einsicht festhalten“, denn danach lädt die Seite neu). Arten, deren Personen nicht gelesen wurden,
 * bleiben unberührt. Ohne sichtbare Kategorie (noch nicht eingerichtet, kein Recht) geschieht nichts: Anlegen darf nur ein
 * Admin. Fehler wirft sie – der Aufrufer entscheidet, dass die Seite daran nicht scheitert.
 */
export async function nachweisStandAktualisieren(
  arten: readonly ArtFuerStand[],
  heute: string,
): Promise<number[]> {
  const liste = arten.flatMap((a) => {
    const eintraege = standDerArt(a, heute);
    return eintraege ? [{ gruppe: a.id, eintraege }] : [];
  });
  if (liste.length === 0) return [];
  const modul = await modulId(WER);
  const kategorie = await kategorieSuchen(modulPort, modul, NACHWEIS_STAND_KATEGORIE.kuerzel);
  if (kategorie === null) return [];
  return await nachweisStandSchreiben(modulPort, modul, kategorie, liste, VERWEIGERT);
}

/**
 * **Personen aus dem Stand einer Art nehmen** (N5b, Austragen): den Stand der Art frisch lesen, die Personen weglassen,
 * schreiben und nachlesen (`nachweisStandSchreiben`, wirft `fehler(502)`, wenn es nicht so dasteht). Stehen sie nicht darin,
 * geschieht nichts. Ohne sichtbare Ablage (noch nicht eingerichtet, kein Recht) gibt es dort auch keinen Stand von ihnen,
 * den diese Person ändern könnte – dann nichts; beim Öffnen der Seite schreibt eine Vertrauensperson den Stand ohnehin aus
 * den gelesenen Mitgliedern neu. Lesefehler werfen.
 */
export async function nachweisStandOhne(
  gruppe: number,
  personen: readonly number[],
): Promise<void> {
  const modul = await modulId(WER);
  const kategorie = await kategorieSuchen(modulPort, modul, NACHWEIS_STAND_KATEGORIE.kuerzel);
  if (kategorie === null) return;
  const r = await nachweisAblageLesen(modulPort, modul, [gruppe]);
  if (r.art !== 'gelesen') return;
  const stand = new Map(r.staende.get(gruppe));
  // Jede Person einzeln löschen (nicht `some` – das hörte nach der ersten auf).
  const weg = personen.filter((p) => stand.delete(p));
  if (weg.length === 0) return;
  await nachweisStandSchreiben(
    modulPort,
    modul,
    kategorie,
    [{ gruppe, eintraege: stand }],
    VERWEIGERT,
  );
}

/**
 * **Die Namen der Nachweis-Arten aus der Ablage** (E35) – für Leitungen, die die eingeschränkten Gruppen nicht sehen (M11).
 * `null`: nicht lesbar (kein Recht, Ablage fehlt); eine leere Liste heißt, dass noch keine Vertrauensperson und kein Admin
 * die Erweiterung geöffnet hat. Wirft bei vorübergehenden Fehlern.
 */
export async function nachweisArtNamenLesen(): Promise<Map<number, string> | null> {
  const r = await artNamenLesen(modulPort, await modulId(WER));
  return r.art === 'gelesen' ? r.namen : null;
}

/**
 * **Alles für die Ampel der Leitung in einer Lesung** (N3d): der Stand der Arten `gruppen` und die Namen der Arten. Ohne
 * „Anmeldungen sehen“ findet man das Modul gar nicht (`modulSuchen` → 404, gemessen N3a) – das ist „nicht lesbar“, nicht ein
 * Fehler. Netz, Drosselung und 5xx werfen (vorübergehend ist nicht leer).
 */
export async function nachweisAblageFuerLeitung(
  gruppen: readonly number[],
): Promise<NachweisAblage> {
  let modul: number;
  try {
    modul = await modulId(WER);
  } catch (e) {
    if (modulPort.istNichtGefunden(e) || modulPort.istKeinRecht(e)) return { art: 'nichtLesbar' };
    throw e;
  }
  return await nachweisAblageLesen(modulPort, modul, gruppen);
}

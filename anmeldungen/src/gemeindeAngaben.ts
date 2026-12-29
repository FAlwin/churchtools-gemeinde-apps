import { modulId, modulPort } from '@ui/ct/modulPort';
import {
  gemeindeEinstellungenLesen,
  type GemeindeEinstellungen,
} from '@ui/anmeldeformular/gemeindeAblage';
import { platzBelegt, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { mitGemeindeLinks } from '@shared/anmeldung/rechtsLinks';

/**
 * **Was die Gemeinde dem Formular mitgibt, in die Einstellungen der Veranstaltung** – die EINE Stelle: Jeder Weg, der
 * Einstellungen in die Beschreibung schreibt, geht durch `einstellungenSchreiben` (Speichern, Anlegen, Freigeben,
 * Kopieren, Vorlagen, Wiederherstellen, Reparieren). Ein Mitglied ohne Rechte und das anonyme Formular können die
 * Einstellungen der Gemeinde nicht lesen, die Beschreibung der Veranstaltung schon.
 * - die **Adresse des öffentlichen Formulars** (Paket L, L2b, E113) – „Anmelden“ liest sie dort;
 * - die **Einladungsgruppe** „Zugang zu ChurchTools“ (L4, E115) – das Formular zeigt damit den freiwilligen Haken;
 * - die **Links** zu Impressum und Datenschutzerklärung (`rechtsLinks.ts`) – für die Fußzeile;
 * - die **Leitung dieser Veranstaltung** (R2-1, nur Nummern, `leitungVon`) – „Deine Anmeldung“ und „Anmelden“ zeigen sie
 *   nicht als Teilnehmer; anonym liefert ChurchTools keine Rolle.
 * Gilt die Gemeinde-Einstellung, steht sie drin. Kennt man sie gerade nicht (ChurchTools antwortet nicht, kein Recht,
 * noch nicht eingerichtet), bleibt die bisherige Angabe stehen – ein Aussetzer löscht sie nicht. Ohne beides: kein Feld.
 * Bei der Leitung heißt „ohne“ erst, wenn ChurchTools die Mitglieder geliefert hat und keiner Leitung ist – ein Fehler beim
 * Lesen ist KEIN „keine Leitung“.
 *
 * `sichtbar`: der sichtbare Text der Beschreibung. Passen neue Links der Gemeinde nicht mehr mit hinein, bleiben die
 * bisherigen: Sonst ließe sich eine fast volle Veranstaltung wegen einer Einstellung der Gemeinde gar nicht mehr speichern.
 * Die Karte „Links in der Fußzeile“ zeigt dann weiter, dass die Übernahme fehlt.
 */
export async function mitGemeindeAngaben(
  e: OeffentlicheEinstellungen,
  leitungLesen: () => Promise<number[]>,
  sichtbar: string,
): Promise<OeffentlicheEinstellungen> {
  let gemeinde: GemeindeEinstellungen | null = null;
  try {
    gemeinde = await gemeindeEinstellungenLesen(modulPort, () =>
      modulId('Die Erweiterung „Anmeldungen“'),
    );
  } catch {
    // vorübergehend nicht lesbar: die bisherigen Angaben behalten
  }
  let leitung: number[] | null = null;
  try {
    leitung = await leitungLesen();
  } catch {
    // vorübergehend nicht lesbar (oder kein Recht an den Mitgliedern): die bisherige Angabe behalten
  }
  const { formularAdresse: _alt, einladungGruppe: _altGruppe, leitung: _altLeitung, ...ohne } = e;
  const adresse = gemeinde?.formularAdresse ?? _alt;
  const einladung = gemeinde?.einladungGruppe ?? _altGruppe;
  const neueLeitung = leitung ?? _altLeitung;
  const bisherigeLinks: OeffentlicheEinstellungen = {
    ...ohne,
    ...(adresse ? { formularAdresse: adresse } : {}),
    ...(einladung ? { einladungGruppe: einladung } : {}),
    ...(neueLeitung?.length ? { leitung: neueLeitung } : {}),
  };
  const neu = mitGemeindeLinks(bisherigeLinks, gemeinde?.links);
  return passt(neu, sichtbar) ? neu : bisherigeLinks;
}

/** Passt es in die Beschreibung? Ungültige Einstellungen meldet erst das Schreiben (`alsText`), nicht diese Frage. */
function passt(e: OeffentlicheEinstellungen, sichtbar: string): boolean {
  try {
    return platzBelegt(e, sichtbar) <= 1;
  } catch {
    return true;
  }
}

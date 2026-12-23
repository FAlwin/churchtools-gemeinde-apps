/**
 * **Was die Seite des Gebetsabends beim Öffnen braucht** (Bauplan Gebetsabend G1): wer angemeldet ist, die Gemeinde,
 * welche Kategorien man sieht und was man darf. Die Regeln stehen in `@shared/gebetsabend/einrichten`; hier wird nur
 * gelesen.
 *
 * Ein Fehler beim Lesen wird **geworfen**, nicht zu „nicht eingerichtet“ gemacht – vorübergehend ist nicht leer
 * (die Seite zeigt dann „Erneut versuchen“).
 */
import { ApiError } from '@ui/ct/fehler';
import { ladeIch } from '@ui/ct/ich';
import { modulId, modulPort } from '@ui/ct/modulPort';
import { ctDaten } from '@ui/ct/verbindung';
import { kategorienLesen } from '@shared/ct/modulDaten';
import { modulRechteAus } from '@shared/ct/modulRechte';
import { rechteAntwortPruefen } from '@shared/ct/rechte';
import { darfVerwalten } from '@shared/ct/rollenRechte';
import type { Gelesen } from '@shared/ct/einrichtung';
import { dokumentLesen } from '@shared/ct/versionierterWert';
import { einrichtungAus, type Einrichtung } from '@shared/gebetsabend/einrichten';
import { AUSWAHL_DOKUMENT, auswahlAus, type Auswahl } from '@shared/gebetsabend/einrichtungSoll';
import { zuhoererName } from '@shared/gebetsabend/zuhoeren';
import { port } from './speicher';

export interface Start {
  /** Die eigene Personen-ID – steht beim Speichern im Dokument (`von`). */
  ichId: number;
  vorname: string;
  /** Vor- und Nachname – der Name, mit dem man beim Sender ankommt („Wer hört zu?“). */
  name: string;
  gemeinde: string | null;
  modul: number;
  einrichtung: Einrichtung;
  /** Darf Kategorien anlegen (ChurchTools „Kategorien erstellen“) → sieht „Einrichten“. */
  darfAnlegen: boolean;
  /** Darf die Zugangsdaten schreiben (anlegen, ändern UND löschen in „Zugang“) → gehört zur Technik. */
  technik: boolean;
  /** Darf die Einstellungen ändern (Kategorie „Einstellungen“) → sieht den Knopf „Einstellungen“ (G3). */
  einstellungenAendern: boolean;
  /** Darf „Berechtigungen verwalten“ (global) → darf einrichten und sieht die Prüfliste (ER-2). */
  verwalten: boolean;
  /**
   * Die gespeicherte Auswahl der Einrichtung – nur für `verwalten` und nur, wenn die Ablage „Einstellungen“ sichtbar ist
   * (sonst `null` = nicht gefragt). `ok: false`: ließ sich nicht lesen; die Seite läuft trotzdem.
   */
  auswahl: Gelesen<{ version: number | null; auswahl: Auswahl | null }> | null;
}

export async function ladeStart(): Promise<Start> {
  const [ich, modul, rechte] = await Promise.all([
    ladeIch(),
    modulId('Die Erweiterung „Gemeinde-Stream“'),
    ctDaten<Record<string, Record<string, unknown>> | null>('/permissions/global'),
  ]);
  // Eine leere Antwort ist ein Aussetzer, nicht „darf nichts“.
  rechteAntwortPruefen(rechte, (status, meldung) => new ApiError(status, meldung));
  const verwalten = darfVerwalten(rechte);
  const einrichtung = einrichtungAus(await kategorienLesen(modulPort, modul));
  let auswahl: Start['auswahl'] = null;
  if (verwalten && einrichtung.einstellungen !== null) {
    const l = await dokumentLesen<unknown>(
      port,
      modul,
      einrichtung.einstellungen,
      AUSWAHL_DOKUMENT,
    );
    auswahl = l.ok
      ? {
          ok: true,
          wert: { version: l.daten?.version ?? null, auswahl: auswahlAus(l.daten?.inhalt) },
        }
      : { ok: false };
  }
  const eigene = modulRechteAus(rechte[modulPort.kuerzel() ?? 'gebetsabend']);
  return {
    ichId: ich.id,
    vorname: ich.vorname,
    name: zuhoererName(ich.vorname, ich.nachname),
    gemeinde: ich.gemeinde,
    modul,
    einrichtung,
    darfAnlegen: eigene.anlegen,
    technik: einrichtung.zugang !== null && eigene.aendern.includes(einrichtung.zugang),
    einstellungenAendern:
      einrichtung.einstellungen !== null && eigene.aendern.includes(einrichtung.einstellungen),
    verwalten,
    auswahl,
  };
}

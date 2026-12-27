/**
 * **Was der Dienstplaner beim Start braucht** (Bauplan E2/E3): wer angemeldet ist, Gemeinde und Gruppen
 * (`ladeIch`, gemeinsam mit den anderen Erweiterungen), die Dienstgruppen und Dienste der Gemeinde und
 * die globalen Rechte – daraus, was man planen darf (`darfDienstPlanen`).
 *
 * Erst die Person, dann der Rest: Ist niemand angemeldet, soll genau das dastehen – nicht ein „kein
 * Recht“ von einer Abfrage, die zufällig schneller zurückkam.
 */
import { ctDaten } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { ladeIch } from '@ui/ct/ich';
import { meineGruppen, type MeineGruppe } from '@shared/ct/gruppen';
import {
  darfDienstPlanen,
  dienstRechteAus,
  siehtDienstGanz,
  type DienstRechte,
} from '@shared/ct/dienstRechte';
import { dienstgruppenAus, type Dienstgruppe } from '@shared/ct/dienstgruppen';
import { diensteAus, type Dienst } from '@shared/ct/dienste';
import { kuerzelAusBasis } from '@ui/erweiterung/kuerzel';
import {
  darfAblaufBearbeiten,
  darfVorlageBearbeiten,
  type AblaufTermin,
} from '@shared/ct/ablaufRecht';
import { darfTerminAendern } from '@shared/ct/terminInfos';
import { rechteAus, STANDARD_ADMIN_RECHT } from '@shared/ct/rechte';
import { darfVerwalten } from '@shared/ct/rollenRechte';
import { kategorienBearbeitenIn, modulRechteAus } from '@shared/ct/modulRechte';
import { schreibbareKalender } from '@shared/ct/kalenderRechte';
import { darfStammdaten } from '@shared/dienstplan/verantwortliche';
import { liedRechteAus, type LiedRechte } from '@ui/lied/liedZugriff';

/** Das Kürzel des Dienstplaners in ChurchTools – aus der Bau-Adresse (`/ccm/dienstplaner/`). */
export const MODUL_KUERZEL = kuerzelAusBasis(import.meta.env.BASE_URL) ?? 'dienstplaner';

export interface Start {
  /** Die eigene Person – daran erkennt die Termine-Liste die eigenen Dienste. */
  ichId: number;
  vorname: string;
  /** Fürs Blatt „Meine Dienste“ (E8-3). */
  nachname?: string;
  gemeinde: string | null;
  gruppen: MeineGruppe[];
  dienstgruppen: Dienstgruppe[];
  /** Die Dienste der Gemeinde nach ID (`/services`), mit Dienstgruppe und ChurchTools-Gruppen. */
  dienste: Map<number, Dienst>;
  rechte: DienstRechte;
  /**
   * Was man mit Liedern darf (LW2b, 06.11.2026) – aus denselben Rechten, mit derselben Regel wie die Musik-App
   * (`rechteAus`). Fehlt es, bleibt im Punkt-Fenster die Lied-Ansicht statt der Liedauswahl (so auch in Tests, die
   * ihren `Start` selbst bauen).
   */
  lieder?: StartLieder;
  /**
   * Darf die Person in ChurchTools Rechte vergeben („Berechtigungen verwalten“, `churchcore: administer persons`)? Nur dann
   * richtet sie die Erinnerungen ein (R-5a: Planer-Liste und Gruppenrechte brauchen es). Dieselbe Regel wie in den Rechten der
   * Erweiterungen (`darfVerwalten`); fehlt es (Tests), gilt „nein“.
   */
  verwalten?: boolean;
  /**
   * Kalender, in denen man Termine bearbeiten darf (`churchcal` „edit category“, `schreibbareKalender`) – nur dort lassen
   * sich Titel, Zeit und Kalender eines Termins ändern (T3a, gemessen 02.12.2026). Fehlt es (Tests), gilt „keiner“.
   */
  kalenderBearbeiten?: readonly number[];
  /**
   * „Stammdaten bearbeiten“ (`churchservice` „edit masterdata“, `darfStammdaten`) – nur damit lassen sich die Verantwortlichen
   * eines Termins ändern (T3c, gemessen 02.12.2026). Fehlt es (Tests), gilt „nein“.
   */
  stammdaten?: boolean;
  /**
   * Die Kategorien des eigenen Moduls, die man umbenennen darf (`edit custom category`, `kategorienBearbeitenIn`) – nur damit zieht
   * der Start die Namen „Dienstplaner: …“ nach (Z-K, `kategorienNachziehen.ts`). Fehlt es (Tests), gilt „keine“.
   */
  kategorienUmbenennen?: readonly number[];
  /**
   * Darf im Dienstplaner-Modul Kategorien anlegen (`create custom category`, `modulRechteAus(…).anlegen`) – nur damit gibt es
   * unter Einstellungen › ProPresenter den Knopf „Ablage anlegen“ und die Zeile der Brücke (A17-6d). Fehlt es (Tests), gilt „nein“.
   */
  kategorienAnlegen?: boolean;
}

export interface StartLieder {
  /** Lieder überhaupt sehen (`view songcategory`) – ohne das gibt es keine Liedauswahl. */
  sehen: boolean;
  rechte: LiedRechte;
}

/** **Wirft**, wenn etwas davon nicht lesbar ist – eine halbe Startseite wäre eine falsche. */
export async function ladeStart(): Promise<Start> {
  const ich = await ladeIch();
  const [rechteRoh, dienstgruppenRoh, diensteRoh] = await Promise.all([
    ctDaten<Record<string, Record<string, unknown>> | null>('/permissions/global'),
    ctDaten<unknown>('/servicegroups'),
    ctDaten<unknown>('/services'),
  ]);
  if (!Array.isArray(dienstgruppenRoh)) {
    throw new ApiError(502, 'ChurchTools hat die Dienstgruppen nicht geliefert.');
  }
  if (!Array.isArray(diensteRoh)) {
    throw new ApiError(502, 'ChurchTools hat die Dienste nicht geliefert.');
  }
  return {
    ichId: ich.id,
    vorname: ich.vorname,
    nachname: ich.nachname,
    gemeinde: ich.gemeinde,
    gruppen: meineGruppen(ich.mitgliedschaften, ich.rollen),
    dienstgruppen: dienstgruppenAus(dienstgruppenRoh),
    dienste: diensteAus(diensteRoh as Parameters<typeof diensteAus>[0]),
    rechte: dienstRechteAus(rechteRoh, (status, meldung) => new ApiError(status, meldung)),
    lieder: startLiederAus(rechteRoh),
    verwalten: darfVerwalten(rechteRoh),
    kalenderBearbeiten: [...schreibbareKalender(rechteRoh)],
    stammdaten: darfStammdaten(rechteRoh),
    kategorienUmbenennen: kategorienBearbeitenIn(rechteRoh?.[MODUL_KUERZEL]),
    kategorienAnlegen: modulRechteAus(rechteRoh?.[MODUL_KUERZEL]).anlegen,
  };
}

/** Die ChurchTools-Gruppen, die man leitet – deren Dienste darf man planen. */
export function geleiteteGruppen(start: Start): Set<number> {
  return new Set(start.gruppen.filter((g) => g.leitung).map((g) => g.id));
}

/** Darf man diesen Dienst planen (global, als Leitung oder als Admin des Termins)? */
export function planbar(start: Start, dienst: Dienst, terminAdmin = false): boolean {
  return darfDienstPlanen(start.rechte, dienst, geleiteteGruppen(start), terminAdmin);
}

/**
 * Darf man den Ablauf dieses Termins bearbeiten (E6-3a)? Dieselbe Regel wie in der Musik-App (`darfAblaufBearbeiten`):
 * `edit agenda` für den Kalender des Termins oder Admin des Termins. Ein eigenes Admin-Recht wertet der Dienstplaner
 * nicht aus – auch nicht beim Planen.
 */
export function ablaufBearbeitbar(start: Start, termin: AblaufTermin): boolean {
  return darfAblaufBearbeiten(
    { isAdmin: false, ablaufKalender: start.rechte.ablaufKalender },
    termin,
    start.ichId,
  );
}

/**
 * Darf man Ablaufvorlagen **dieses Kalenders** bearbeiten (E10-V3a)? Dieselbe Regel wie in der Musik-App
 * (`darfVorlageBearbeiten`): `edit agenda templates` für den Kalender. Wie beim Ablauf wertet der Dienstplaner kein eigenes
 * Admin-Recht aus – ein Admin hat das Recht für alle Kalender (`vorlagenKalender: null`). Fehlt das Recht ganz (ältere
 * Antwort), gilt es als „keins“: Die Vorlage lässt sich dann nur ansehen.
 */
export function vorlageBearbeitbar(start: Start, kalenderId: number | null): boolean {
  return darfVorlageBearbeiten(
    {
      isAdmin: false,
      // Nicht `??`: `null` heißt „alle Kalender“ und darf nicht zu „keiner“ werden (wie `vorlagenRechteAus`).
      vorlagenKalender:
        start.rechte.vorlagenKalender !== undefined ? start.rechte.vorlagenKalender : [],
    },
    kalenderId,
  );
}

/**
 * Darf ich die Infos (und Dateien) dieses Termins ändern? Admin, `edit events` für den Kalender des Termins oder Admin
 * des Termins (`darfTerminAendern`, gemessen 02.11.2026). Wie beim Ablauf wertet der Dienstplaner kein eigenes
 * Admin-Recht aus – ein Admin hat `edit events` für alle Kalender.
 */
export function terminAenderbar(start: Start, termin: AblaufTermin): boolean {
  return darfTerminAendern(
    { isAdmin: false, terminKalender: start.rechte.terminKalender },
    termin,
    start.ichId,
  );
}

/** Liefert ChurchTools alle Plätze dieses Dienstes – oder nur die eigenen? (Matrix, „Auswertung“) */
export function ganzSichtbar(start: Start, dienst: Dienst): boolean {
  const gruppe = start.dienstgruppen.find((g) => g.id === dienst.dienstgruppeId);
  return siehtDienstGanz(start.rechte, dienst, gruppe?.fuerAlle === true, geleiteteGruppen(start));
}

/**
 * Die Dienstgruppen, in denen man ohne Termin-Admin etwas planen darf, in der Reihenfolge der Gemeinde.
 * Daran hängen der Reiter „Planen“ und die Karte auf der Startseite. Wer nur als Admin einzelner Termine
 * plant, sieht das in der Matrix; einen eigenen Reiter bekommt er dafür nicht (bei der ECG nicht genutzt,
 * gemessen 13.10.2026).
 */
export function planbareDienstgruppen(start: Start): Dienstgruppe[] {
  const dienste = [...start.dienste.values()];
  return start.dienstgruppen.filter((g) =>
    dienste.some((d) => d.dienstgruppeId === g.id && planbar(start, d)),
  );
}

/** Gibt es (für einen selbst) keine Dienstgruppen oder keine Dienste? Dann hat der Dienstplaner nichts zu zeigen. */
export const ohneDienste = (start: Pick<Start, 'dienstgruppen' | 'dienste'>): boolean =>
  start.dienstgruppen.length === 0 || start.dienste.size === 0;

/**
 * **Die eigenen Dienste** (E5c-2, „nur bestimmte Dienste“): die Dienste, an denen eine ChurchTools-Gruppe hängt, in der man
 * Mitglied ist (`Dienst.gruppenIds`, `Start.gruppen` – aktive Mitgliedschaften, Leitung zählt mit). Dieselbe Verbindung
 * Person → Gruppe → Dienst, über die auch „Personen“ die Mitglieder eines Dienstes findet. In der Reihenfolge der Gemeinde.
 */
export function eigeneDienste(start: Pick<Start, 'gruppen' | 'dienste'>): Dienst[] {
  const meine = new Set(start.gruppen.map((g) => g.id));
  return [...start.dienste.values()].filter((d) => d.gruppenIds.some((id) => meine.has(id)));
}

/**
 * **Die eigenen Dienstgruppen** (E5c-1c, „Verfügbarkeit“): die, an deren eigenen Diensten (`eigeneDienste`) man teilnimmt.
 * In der Reihenfolge der Gemeinde. Dorthin schreibt „Verfügbarkeit“ die Ja/Vielleicht-Antworten.
 */
export function eigeneDienstgruppen(
  start: Pick<Start, 'gruppen' | 'dienste' | 'dienstgruppen'>,
): Dienstgruppe[] {
  const dienste = eigeneDienste(start);
  return start.dienstgruppen.filter((g) => dienste.some((d) => d.dienstgruppeId === g.id));
}

/** Die Lied-Rechte aus der Rechte-Antwort – `rechteAus` wie in der Musik-App, übersetzt mit `liedRechteAus`. */
export function startLiederAus(
  rechteRoh: Record<string, Record<string, unknown>> | null,
): StartLieder {
  const c = rechteAus(
    rechteRoh,
    STANDARD_ADMIN_RECHT,
    (status, meldung) => new ApiError(status, meldung),
  );
  return { sehen: c.canViewSongs, rechte: liedRechteAus(c) };
}

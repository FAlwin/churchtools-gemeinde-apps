/**
 * **Abschicken im Fenster „Anmelden“** (Paket L, L2) – dieselbe Sende-Schleife wie das öffentliche Formular
 * (`@shared/anmeldung/sendeSchleife`, E112), nur mit dem Zugang „Login“ und dem Netz der Seite: Die Anfragen gehen an die
 * Instanz, in der die Seite läuft (Sitzung/Cookie, CSRF-Token, Bremse – `ctAnfrage`).
 *
 * **Fehler wie im Formular:** Was `ctAnfrage` wirft, wird hier in dieselben Sätze übersetzt (`problemAusStatus`) –
 * vorübergehend (Netz, Zeitüberschreitung, 429/Bremse, 5xx) heißt „Deine Angaben sind noch da – bitte noch einmal
 * versuchen“, die Eingaben bleiben, und es steht nie still „angemeldet“.
 */
import { ApiError } from '@ui/ct/fehler';
import { ChurchToolsBremst, ctAnfrage } from '@ui/ct/verbindung';
import type { Antworten, OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { Abgeschickt, PreisWahl } from '@shared/anmeldung/senden';
import {
  ANMELDEN,
  KEIN_NETZ,
  SendeProblem,
  VORUEBERGEHEND,
  abschickenMit,
  problemAusStatus,
  type Netz,
} from '@shared/anmeldung/sendeSchleife';

/** Das Netz der Seite: `ctAnfrage`, Fehler in Sätze für die Person übersetzt. */
export const netz: Netz = async (pfad, init = {}, texte = ANMELDEN) => {
  try {
    return await ctAnfrage(pfad, { method: init.method, body: init.body });
  } catch (e) {
    if (e instanceof SendeProblem) throw e;
    // Die Bremse (429 gemerkt, 503 ohne Anfrage) hat nichts geschickt: wie 429, nicht „unklar“ (L6, F4).
    if (e instanceof ChurchToolsBremst) throw new SendeProblem(VORUEBERGEHEND);
    // Alles von ChurchTools (auch Bremse = 503, Zeitgrenze = 504, fehlendes Recht = 403) hat einen Status.
    if (e instanceof ApiError)
      throw await problemAusStatus(e.status, texte, () => Promise.resolve(e.message));
    // F4 (L6): Netz weg – ChurchTools kann die Anfrage schon haben (`unklar`, sagt es beim `signup`).
    throw new SendeProblem(KEIN_NETZ, true);
  }
};

/** Alles, was zum Abschicken gehört – die Oberfläche reicht es herein, der Sender (echt oder Demo) schickt es. */
export interface Auftrag {
  gruppeId: number;
  /** Die Instanz (Rechnername) – für die Abmelde-Links in der Mail. */
  instanz: string;
  /** Wer angemeldet ist und anmeldet. */
  ich: number;
  /** Die Nummern der gewählten Personen in der Reihenfolge der Antworten. */
  personIds: number[];
  e: OeffentlicheEinstellungen;
  antworten: Antworten;
  wahl: PreisWahl;
  heute: string;
  /** Adresse der Formular-Seite, falls bekannt (sonst gilt die Abmelde-Seite von ChurchTools). */
  formularBasis: string | null;
  nur?: number[];
  nr?: string;
}

export type Sender = (a: Auftrag) => Promise<Abgeschickt>;

/** Der echte Sender: die gemeinsame Schleife mit Zugang „Login“. */
export const echterSender: Sender = (a) =>
  abschickenMit(
    netz,
    { art: 'login', ich: a.ich, personIds: a.personIds },
    { gruppeId: a.gruppeId, instanz: a.instanz },
    a.e,
    a.antworten,
    a.wahl,
    a.heute,
    a.formularBasis,
    { nur: a.nur, nr: a.nr },
  );

let sender: Sender = echterSender;

/** Der Sender, den das Fenster benutzt. */
export const aktuellerSender: Sender = (a) => sender(a);

/** Nur für die Demo (`demo.ts`) und Tests: einen anderen Sender einsetzen; ohne Angabe wieder den echten. */
export function senderSetzen(neu: Sender = echterSender): void {
  sender = neu;
}

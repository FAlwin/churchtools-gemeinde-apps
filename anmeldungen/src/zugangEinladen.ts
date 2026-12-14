/**
 * **Eine Person zu ChurchTools einladen** (Paket L, L5, E103/E117/E118) – ein Klick, eine Person, eine Mail von
 * ChurchTools an die dort gespeicherte Adresse. Die Regeln (wen, nie ein Kind) stehen ohne Netz in
 * `@shared/anmeldung/zugang`; hier wird gelesen und geschickt.
 *
 * Der Ablauf – jeder Schritt mit seiner eigenen Fehlerart, denn **vor dem Schicken** heißt ein Fehler „nichts passiert“,
 * **danach** „unklar“ (die Mail kann schon unterwegs sein) und darf nie als „nicht eingeladen“ oder „eingeladen“ erscheinen:
 *
 * 1. **frisch lesen** (`GET /persons?ids[]=…` – der gemessene Weg, `invitationStatus` steht dort): schon angenommen,
 *    archiviert oder ohne E-Mail → verständlicher Hinweis, nichts wird geschickt. Fehler hier: normal weiterreichen.
 * 2. **`POST /persons/{id}/invite`**: 403 = Klartext „Recht fehlt“; gebremst (429) und andere 4xx = nichts geschickt;
 *    5xx, Zeitüberschreitung und Netzfehler = `Unklar`.
 * 3. **Nachlesen:** `invitationStatus` muss `pending` (oder `accepted`) sein – ein 200 beweist nichts. War die Person vorher
 *    `not_invited` und ist es danach noch → `NichtUebernommen`. War sie vorher schon `pending`, ist das Ergebnis „noch
 *    einmal geschickt“; das Nachlesen beweist dann nur, dass sie weiter eingeladen ist, nicht, dass die zweite Mail
 *    rausging – darum sagt die Oberfläche es nur so („noch einmal geschickt“, ohne Gewähr auf Zustellung). Schlägt das
 *    Nachlesen selbst fehl, ist es `Unklar`.
 */
import { ChurchToolsBremst, ctAnfrage } from '@ui/ct/verbindung';
import { ApiError, NichtUebernommen, Unklar } from '@ui/ct/fehler';
import { personenRoh, type PersonRoh } from '@ui/ct/personen';
import { ohneEmail } from '@shared/ct/personEmail';
import { EINLADEN_KEIN_RECHT, EINLADEN_UNKLAR } from '@shared/anmeldung/zugang';
import { einladungStatusAus, type EinladungStatus } from '@shared/anmeldung/zugangStatus';

export interface Eingeladen {
  /** Der Stand nach dem Nachlesen. */
  status: 'pending' | 'accepted';
  /** Die Person war schon eingeladen – die Einladung ging noch einmal raus. */
  nochmal: boolean;
  /** Die Adresse, an die ChurchTools geschickt hat (so, wie sie dort steht). */
  email: string;
}

async function personLesen(personId: number): Promise<PersonRoh> {
  const p = (await personenRoh([personId])).find((x) => x.id === personId);
  if (!p)
    throw new ApiError(
      404,
      'ChurchTools kennt diese Person nicht (mehr) oder sie ist nicht sichtbar.',
    );
  return p;
}

/** Fehler beim Schicken: Was sicher nichts bewirkt hat, geht unverändert weiter – alles andere ist „unklar“. */
function beimSchicken(e: unknown): never {
  if (e instanceof ChurchToolsBremst) throw e;
  if (e instanceof ApiError && e.status < 500) throw e;
  throw new Unklar(EINLADEN_UNKLAR);
}

/**
 * **Einladen** – wirft bei jedem Fehler in den Fehlerarten des Projekts (`ApiError`, `NichtUebernommen`, `Unklar`).
 * `name`: wie die Person in Meldungen heißt.
 */
export async function zugangEinladen(personId: number, name: string): Promise<Eingeladen> {
  const vorher = await personLesen(personId);
  const vorherStatus: EinladungStatus | null = einladungStatusAus(vorher.invitationStatus);
  if (vorherStatus === 'accepted')
    throw new ApiError(409, `${name} hat inzwischen einen Zugang zu ChurchTools.`);
  if (vorher.isArchived === true)
    throw new ApiError(409, `${name} ist in ChurchTools archiviert und lässt sich nicht einladen.`);
  if (ohneEmail(vorher))
    throw new ApiError(
      422,
      `${name} hat in ChurchTools keine E-Mail-Adresse – ohne sie lässt sich keine Einladung schicken. Die Adresse lässt sich im Profil in ChurchTools eintragen.`,
    );

  try {
    await ctAnfrage(`/persons/${personId}/invite`, {
      method: 'POST',
      verweigert: EINLADEN_KEIN_RECHT,
    });
  } catch (e) {
    beimSchicken(e);
  }

  let nachher: PersonRoh;
  try {
    nachher = await personLesen(personId);
  } catch {
    throw new Unklar(EINLADEN_UNKLAR);
  }
  const jetzt = einladungStatusAus(nachher.invitationStatus);
  if (jetzt !== 'pending' && jetzt !== 'accepted')
    throw new NichtUebernommen(`die Einladung an ${name}`);
  return {
    status: jetzt,
    nochmal: vorherStatus === 'pending',
    email: (vorher.email ?? '').trim(),
  };
}

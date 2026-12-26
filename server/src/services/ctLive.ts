/**
 * **Live weiterklicken auf dem Server** (LK1) – der Anschluss an `@shared/live/mitschalten` mit der Sitzung der Anfrage. Die Regeln
 * stehen dort und gelten genauso für die Erweiterung.
 */
import {
  DIENSTPLANER_KUERZEL,
  liveStandLaden,
  liveTerminLaden,
  mitschalten,
  type LiveTermin,
  type MitschaltAuftrag,
  type MitschaltErgebnis,
  type MitschaltPort,
} from '@shared/live/mitschalten';
import { config } from '../config.js';
import { HttpError } from '../middleware/errorHandler.js';
import { ctAjax } from './ctAjax.js';
import { modulPortFuer } from './ctTeilenServer.js';

const VERWEIGERT =
  'ChurchTools erlaubt dir nicht, die Live-Agenda dieses Termins zu lesen oder zu steuern.';

function portFuer(cookie: string, ichId: number): MitschaltPort {
  return {
    speicher: {
      ...modulPortFuer(cookie, {
        kuerzel: DIENSTPLANER_KUERZEL,
        fehler: 'ChurchTools hat den Live-Verlauf nicht gespeichert',
      }),
      // Am Speicher eines Moduls heißt ein 401 „kein Recht“ (gemessen) – ob jemand abgemeldet ist, sagen die übrigen Aufrufe.
      istAbgemeldet: () => false,
      jetzt: () => new Date().toISOString(),
    },
    alt: {
      anfrage: (func, felder) => ctAjax(cookie, func, felder, { verweigert: VERWEIGERT }),
      status: (e) => (e instanceof HttpError ? e.status : null),
    },
    ichId: () => Promise.resolve(ichId),
    zeitzone: config.zeitzone,
  };
}

export const getLiveTermin = (
  cookie: string,
  ichId: number,
  eventId: number,
): Promise<LiveTermin> => liveTerminLaden(portFuer(cookie, ichId), eventId);

export const getLiveStand = (cookie: string, ichId: number, eventId: number, agendaId: number) =>
  liveStandLaden(portFuer(cookie, ichId), eventId, agendaId);

export const liveSchalten = (
  cookie: string,
  ichId: number,
  eventId: number,
  auftrag: MitschaltAuftrag,
): Promise<MitschaltErgebnis> => mitschalten(portFuer(cookie, ichId), eventId, auftrag);

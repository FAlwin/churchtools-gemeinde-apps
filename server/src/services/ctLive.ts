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
import { whoami } from './ctAuth.js';
import { modulPortFuer } from './ctTeilenServer.js';

const VERWEIGERT =
  'ChurchTools erlaubt dir nicht, die Live-Agenda dieses Termins zu lesen oder zu steuern.';

function portFuer(cookie: string): MitschaltPort {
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
      async anfrage(func, felder) {
        try {
          return await ctAjax(cookie, func, felder, { verweigert: VERWEIGERT });
        } catch (e) {
          // 403 (auch aus einem 401) und 502 (auch eine Anmeldeseite) können eine tote Sitzung sein – `whoami` wirft dann 401.
          if (e instanceof HttpError && (e.status === 403 || e.status === 502))
            await whoami(cookie);
          throw e;
        }
      },
      status: (e) => (e instanceof HttpError ? e.status : null),
    },
    // Nicht die gemerkte ID (`getUserId`, `req.ctUserId`): Sie sagt nichts darüber, ob die Sitzung noch lebt.
    ichId: async () => (await whoami(cookie)).id,
    zeitzone: config.zeitzone,
  };
}

export const getLiveTermin = (cookie: string, eventId: number): Promise<LiveTermin> =>
  liveTerminLaden(portFuer(cookie), eventId);

export const getLiveStand = (cookie: string, eventId: number, agendaId: number) =>
  liveStandLaden(portFuer(cookie), eventId, agendaId);

export const liveSchalten = (
  cookie: string,
  eventId: number,
  auftrag: MitschaltAuftrag,
): Promise<MitschaltErgebnis> => mitschalten(portFuer(cookie), eventId, auftrag);

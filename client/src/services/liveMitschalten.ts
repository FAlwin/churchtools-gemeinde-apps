/**
 * **Live weiterklicken im Liedblatt – der Zugang der App** (LK1). In der Erweiterung läuft der Kern (`@shared/live/mitschalten`)
 * direkt im Browser, sonst auf unserem Server. Beide liefern dasselbe.
 */
import type { LiveGrund, LiveStand } from '@shared/ct/liveAgenda';
import { gemeindeZeitzone } from '@shared/ct/zeit';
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
import { altPort } from '@ui/ct/altPort';
import { angemeldeteId } from '@ui/ct/ich';
import { versionPortFuer } from '@ui/ct/modulPort';
import { ApiError, apiFetch } from './api';
import { ctDaten, istExtension } from './ctRuntime';

const ichId = async () => angemeldeteId(await ctDaten<unknown>('/whoami'));

const alt = altPort(
  'ChurchTools erlaubt dir nicht, die Live-Agenda dieses Termins zu lesen oder zu steuern.',
);

const port = (): MitschaltPort => ({
  speicher: versionPortFuer(() => DIENSTPLANER_KUERZEL),
  alt: {
    ...alt,
    async anfrage(func, felder) {
      try {
        return await alt.anfrage(func, felder);
      } catch (e) {
        // 502 kann eine Anmeldeseite statt einer Antwort sein – `ichId` wirft dann 401 (wie `ctLive.ts` auf dem Server).
        if (e instanceof ApiError && e.status === 502) await ichId();
        throw e;
      }
    },
  },
  ichId,
  zeitzone: gemeindeZeitzone(),
});

/** Ein Fehler auf dem Weg zu unserem Server, in den Worten des Kerns. */
function grundAus(e: unknown): LiveGrund {
  if (e instanceof ApiError && e.status === 401) return 'abgemeldet';
  if (e instanceof ApiError && e.status === 403) return 'kein-recht';
  return 'voruebergehend';
}

/** Darf ich hier schalten, und welche Punkte hat der Ablauf? **Wirft** bei einem Aussetzer – das ist kein „darf nicht“. */
export function liveTermin(eventId: number): Promise<LiveTermin> {
  if (istExtension) return liveTerminLaden(port(), eventId);
  return apiFetch<LiveTermin>(`/api/services/${eventId}/live`);
}

/** Der Live-Stand. Wirft nie. */
export async function liveStand(
  eventId: number,
  agendaId: number,
): Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: LiveGrund }> {
  if (istExtension) return liveStandLaden(port(), eventId, agendaId);
  try {
    return await apiFetch(`/api/services/${eventId}/live/stand?agenda=${agendaId}`);
  } catch (e) {
    return { ok: false, grund: grundAus(e) };
  }
}

/** Schalten. Wirft nie und wiederholt nichts. */
export async function liveSchalten(
  eventId: number,
  auftrag: MitschaltAuftrag,
): Promise<MitschaltErgebnis> {
  if (istExtension) return mitschalten(port(), eventId, auftrag);
  try {
    return await apiFetch<MitschaltErgebnis>(`/api/services/${eventId}/live`, {
      method: 'POST',
      body: JSON.stringify(auftrag),
    });
  } catch (e) {
    return { art: 'fehler', grund: grundAus(e) };
  }
}

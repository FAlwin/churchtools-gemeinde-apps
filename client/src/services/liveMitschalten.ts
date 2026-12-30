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

/**
 * **Zeitgrenzen auf dem Weg zu unserem Server** (die Erweiterung hat ihre eigenen, `ui/ct/verbindung`). Ohne sie blieb „Live“
 * bei hängendem WLAN stehen: keine Abfrage, keine Meldung, Aus- und Einschalten half nicht.
 *
 * - **Stand:** eine, höchstens zwei Anfragen an ChurchTools, alle 5 s neu. Nach 8 s ist die nächste Frage besser.
 * - **Schalten, Termin:** bis zu 14 bzw. 8 Anfragen nacheinander (Recht, Ablauf, Stand, schreiben, nachlesen, Verlauf) –
 *   normal wenige Sekunden. 20 s reichen auch, wenn eine davon in die Grenze des Servers läuft (15 s): Dann antwortet er
 *   selbst. Die alte Schnittstelle (Stand lesen und schreiben) darf dort 60 s brauchen; so lange wartet am Blatt niemand.
 *
 * Abgelaufen heißt **nicht** „nicht geschaltet“: Der Server arbeitet weiter. Die Steuerung sieht deshalb gleich nach und danach
 * im Takt; wiederholt wird nichts von selbst.
 */
export const LIVE_STAND_GRENZE_MS = 8_000;
export const LIVE_SCHALTEN_GRENZE_MS = 20_000;

/** Wie `apiFetch`, aber nach `ms` ist Schluss – auch wenn erst die Antwort oder das Erneuern der Sitzung hängt. */
async function mitGrenze<T>(ms: number, pfad: string, init: RequestInit = {}): Promise<T> {
  const abbruch = new AbortController();
  let uhr: ReturnType<typeof setTimeout> | undefined;
  const grenze = new Promise<never>((_, nein) => {
    uhr = setTimeout(() => {
      nein(new ApiError(504, 'Der Server antwortet nicht (Zeitüberschreitung).'));
      abbruch.abort();
    }, ms);
  });
  try {
    return await Promise.race([apiFetch<T>(pfad, { ...init, signal: abbruch.signal }), grenze]);
  } finally {
    clearTimeout(uhr);
  }
}

/** Darf ich hier schalten, und welche Punkte hat der Ablauf? **Wirft** bei einem Aussetzer – das ist kein „darf nicht“. */
export function liveTermin(eventId: number): Promise<LiveTermin> {
  if (istExtension) return liveTerminLaden(port(), eventId);
  return mitGrenze(LIVE_SCHALTEN_GRENZE_MS, `/api/services/${eventId}/live`);
}

/** Der Live-Stand. Wirft nie. */
export async function liveStand(
  eventId: number,
  agendaId: number,
): Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: LiveGrund }> {
  if (istExtension) return liveStandLaden(port(), eventId, agendaId);
  try {
    return await mitGrenze(
      LIVE_STAND_GRENZE_MS,
      `/api/services/${eventId}/live/stand?agenda=${agendaId}`,
    );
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
    return await mitGrenze(LIVE_SCHALTEN_GRENZE_MS, `/api/services/${eventId}/live`, {
      method: 'POST',
      body: JSON.stringify(auftrag),
    });
  } catch (e) {
    return { art: 'fehler', grund: grundAus(e) };
  }
}

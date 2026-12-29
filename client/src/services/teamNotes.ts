/**
 * Team-Notizen nach dem PCO-Modell: eigene Anmerkungen wahlweise TEILEN; geteilte Ebenen
 * anderer ANSEHEN (schreibgeschützt – im eigenen Layout, wenn sich alles an den Teil hängen lässt, sonst in deren Ansicht,
 * OSN N7d-2) und optional übernehmen (Import).
 * Anmerkungen selbst bleiben strikt pro Konto (services/annotations.ts). In der Erweiterung über die
 * Personen-Dateien und das Verzeichnis „Wer teilt" (`ctTeilen.ts`, #335 3b-4b).
 */
import { apiFetch } from './api';
import { istExtension } from './ctRuntime';
import { anmerkungenVon, einstellungenVon, teilende, teilenSetzen, teiltIch } from './ctTeilen';
// SharedPage (fremde Anmerkungsebene) kommt aus @shared/types – re-exportiert für Bestandsimporte.
import type { SharedPage } from '@shared/types/index';
import { TEAM_VIEW_LAGE_NS, TEAM_VIEW_NS } from '@shared/keys/index';
import { lokalSchreiben } from '../utils/lokalSpeicher';
import { textSchluessel } from '../utils/annotationKeys';

export type { SharedPage };

/** localStorage-Namensraum für die gerade ANGESEHENE fremde Ebene (flüchtiger Spiegel). */
export const VIEW_NS = TEAM_VIEW_NS;

export interface Sharer {
  id: number;
  name: string;
  /** Lieder (aus der Anfrage), zu denen diese Person Anmerkungen hat. */
  songs: number[];
}

/** Teilt mein Konto seine Anmerkungen gerade? */
export function getSharing(): Promise<{ enabled: boolean }> {
  if (istExtension) return teiltIch();
  return apiFetch<{ enabled: boolean }>('/api/annotations/sharing');
}

/** Eigenes Teilen ein-/ausschalten. */
export function setSharing(enabled: boolean): Promise<{ enabled: boolean }> {
  if (istExtension) return teilenSetzen(enabled);
  return apiFetch<{ enabled: boolean }>('/api/annotations/sharing', {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  });
}

/** Wer teilt Anmerkungen zu diesen Liedern? (eigenes Konto ist ausgenommen) */
export function getSharers(songIds: number[]): Promise<Sharer[]> {
  if (istExtension) return teilende(songIds);
  return apiFetch<Sharer[]>(`/api/annotations/sharers?songs=${songIds.join(',')}`);
}

/** Geteilte Anmerkungen einer Person (Schlüssel `song<id>_v<version>_<seite>`, ohne Zoom). */
export function getAnnotationsOf(
  personId: number,
  songIds: number[],
): Promise<Record<string, SharedPage>> {
  if (istExtension) return anmerkungenVon(personId, songIds);
  return apiFetch<Record<string, SharedPage>>(
    `/api/annotations/of/${personId}?songs=${songIds.join(',')}`,
  );
}

/** Lied-Einstellungen einer teilenden Person (worship_*-Schlüssel) – für deren Ansicht. */
export function getSettingsOf(
  personId: number,
  songIds: number[],
): Promise<Record<string, string>> {
  if (istExtension) return einstellungenVon(personId, songIds);
  return apiFetch<Record<string, string>>(
    `/api/settings/of/${personId}?songs=${songIds.join(',')}`,
  );
}

/** Räumt den flüchtigen Ansichts-Spiegel (beim Beenden des Ansehens/Personenwechsel). */
export function clearViewMirror(): void {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && (k.startsWith(VIEW_NS) || k.startsWith(TEAM_VIEW_LAGE_NS))) localStorage.removeItem(k);
  }
}

/**
 * Spiegelt die geteilte Ebene einer Person in den Ansichts-Namensraum (für PageDeck). `nochGewollt` wird nach dem
 * Laden gefragt: Bei `false` (überholte Anfrage) bleibt der Spiegel, wie er ist.
 */
export async function loadViewMirror(
  personId: number,
  songIds: number[],
  nochGewollt: () => Promise<boolean> = () => Promise.resolve(true),
): Promise<void> {
  const data = await getAnnotationsOf(personId, songIds);
  if (!(await nochGewollt())) return;
  clearViewMirror();
  for (const [key, page] of Object.entries(data)) {
    // `lokalSchreiben` wirft nie (#457) – sonst bräche ein voller Speicher das Ansehen ganz ab.
    if (page.strokes) lokalSchreiben(VIEW_NS + key, page.strokes);
    // Die Lage nur mit Bild (OSN N7d-2); ob sie zu ihm passt, prüft erst das Lesen (`strichLageLesen`).
    if (page.strokes && page.strichLage) {
      lokalSchreiben(TEAM_VIEW_LAGE_NS + key, JSON.stringify(page.strichLage));
    }
    if (page.texts && page.texts.length) {
      lokalSchreiben(textSchluessel(VIEW_NS + key), JSON.stringify(page.texts));
    }
  }
}

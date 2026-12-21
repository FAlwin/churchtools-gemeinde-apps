/**
 * **Was mitgeht, wenn eine Version einen neuen Namen bekommt** – an EINER Stelle (31.10.2026).
 *
 * Eine umbenannte Version ist dieselbe Version unter neuem Schlüssel: Aussehen (Schrift, Spalten, Tonart …) und die
 * eigenen Anmerkungen gehören zu ihr. Umbenannt wird an zwei Stellen – beim Speichern im Editor und in „Dateien
 * verwalten“. Stünde die Regel in beiden, fehlte beim nächsten Mitnehmen eine Hälfte (so geschehen mit den
 * Anmerkungen, #814). Deshalb rufen beide das hier.
 *
 * Muss **vor** `selectVersion` laufen – die liest die Einstellungen der neuen Version sofort.
 */
import type { SongVersion } from '@shared/types/index';
import { einstellungenMitnehmen } from '../utils/songVersions';
import { anmerkungenMitnehmen } from './annotations';
import { updateVersion } from './churchtoolsApi';

export function umbenannteVersionMitnehmen(songId: number, alt: string, neu: string): void {
  einstellungenMitnehmen(songId, alt, neu, 'umbenannt');
  anmerkungenMitnehmen(songId, alt, neu);
}

/**
 * **Eine Version ändern (Text und/oder Name) samt allem, was dazugehört** – EINE Folge für den Editor, „Dateien
 * verwalten“ und das „⋯“ der Versionsliste (21.12.2026; vorher stand sie in den ersten beiden je für sich):
 * schreiben → Aussehen und Anmerkungen unter den neuen Schlüssel → zeigt das Blatt gerade diese Version, auf den neuen
 * Schlüssel umschalten (sonst fiele es aufs Original zurück). Eine andere gezeigte Version bleibt gewählt.
 */
export async function versionAendernUndMitnehmen(
  songId: number,
  arrangementId: number,
  alt: string,
  changes: { text?: string; name?: string },
  gezeigt: { versionKey?: string; selectVersion?: (songId: number, versionKey: string) => void },
): Promise<SongVersion> {
  const v = await updateVersion(songId, arrangementId, alt, changes);
  umbenannteVersionMitnehmen(songId, alt, v.key);
  if (gezeigt.versionKey === alt) gezeigt.selectVersion?.(songId, v.key);
  return v;
}

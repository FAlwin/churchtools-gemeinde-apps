import type { Versioniert } from '@shared/ct/versionierterWert';
import type { Sichtbarkeit } from '@shared/organigramm/sichtbarkeit';
import { ladeSichtbarkeit, type SichtbarkeitStand } from './sichtbarkeitSpeicher';

/** Was für alle ausgeblendet ist – bis es geladen ist, und wenn es sich gerade nicht lesen lässt. */
export type ZentralStand =
  | { art: 'laedt' }
  | { art: 'da'; stand: Versioniert<Sichtbarkeit> | null }
  /** `unlesbar` = es steht etwas da, aber diese Fassung erkennt es nicht (30.12.2026); mit `version` lässt es sich ersetzen. */
  | { art: 'fehler'; unlesbar: boolean; version: number | null };

/** Frisch lesen; wirft nie. */
export async function ladeZentral(): Promise<ZentralStand> {
  const r = await ladeSichtbarkeit().catch(
    (): SichtbarkeitStand => ({ ok: false, grund: 'voruebergehend' }),
  );
  if (r.ok) return { art: 'da', stand: r.daten };
  // Ohne Leserecht gilt für diese Person nichts davon – kein Hinweis, der bei allen ohne Recht leuchtet.
  if (r.grund === 'kein-recht') return { art: 'da', stand: null };
  return { art: 'fehler', unlesbar: r.grund === 'unlesbar', version: r.version ?? null };
}

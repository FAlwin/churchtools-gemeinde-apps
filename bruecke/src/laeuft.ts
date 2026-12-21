/**
 * **Nur eine Brücke je Ordner** (A17-6b): `laeuft.json` im Ordner nennt die Brücke, die ihn gerade benutzt – Prozess,
 * Port der Seite, eine zufällige **Lauf-Kennung** und die Version. Zwei Brücken auf einem Ordner teilten sich Kennung und
 * Merkliste und schrieben doppelt nach ProPresenter – genau das, wovor der Spiegel (A17-6a) schützt.
 *
 * Ob ein Eintrag noch gilt, entscheidet **zweierlei**: Der Prozess lebt, **und** die Seite unter seinem Port antwortet
 * mit derselben Lauf-Kennung (`GET /programm`). Nur der Prozess reichte nicht – Prozessnummern werden wiederverwendet –,
 * nur der Port auch nicht – auf ihm kann inzwischen die Brücke eines anderen Ordners laufen.
 *
 * Angelegt wird exklusiv (`link` einer fertigen Hilfsdatei – scheitert, wenn es die Datei schon gibt). So bekommt bei zwei
 * gleichzeitigen Starts genau einer den Ordner; ein halber Eintrag ist nie zu lesen. Entfernt wird nur der eigene.
 */
import { linkSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { z } from 'zod';
import { atomarSchreiben } from './einstellungen';

export const LAEUFT_DATEI = 'laeuft.json';

const schema = z.object({
  pid: z.number().int().positive(),
  port: z.number().int().min(1).max(65535),
  id: z.string().min(8),
  version: z.string(),
  seit: z.string(),
});

export type Lauf = z.infer<typeof schema>;

/** Eine neue Lauf-Kennung (zufällig, keine Bedeutung). */
export const neueLaufId = (): string => randomBytes(12).toString('hex');

/** Den Eintrag lesen – `null`: keiner da oder nicht lesbar (beides heißt: niemand hält den Ordner nachweisbar). */
export function laufLesen(ordner: string): Lauf | null {
  try {
    const r = schema.safeParse(JSON.parse(readFileSync(join(ordner, LAEUFT_DATEI), 'utf8')));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** Den Eintrag exklusiv anlegen. `false`: Es gibt schon einen (dann entscheidet der Aufrufer). Andere Fehler werfen. */
export function laufAnlegen(ordner: string, lauf: Lauf): boolean {
  const datei = join(ordner, LAEUFT_DATEI);
  const hilfe = `${datei}.neu-${randomBytes(4).toString('hex')}`;
  writeFileSync(hilfe, JSON.stringify(lauf, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  try {
    linkSync(hilfe, datei);
    return true;
  } catch (f) {
    if ((f as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw f;
  } finally {
    rmSync(hilfe, { force: true });
  }
}

/** Den eigenen Eintrag ändern (z. B. neuer Port) – nur, wenn er noch der eigene ist. */
export function laufAendern(ordner: string, lauf: Lauf): boolean {
  if (laufLesen(ordner)?.id !== lauf.id) return false;
  atomarSchreiben(join(ordner, LAEUFT_DATEI), JSON.stringify(lauf, null, 2) + '\n', 0o600);
  return true;
}

/** Den Eintrag entfernen – nur den eigenen (`id`). Ein fremder bleibt stehen. */
export function laufEntfernen(ordner: string, id: string): boolean {
  if (laufLesen(ordner)?.id !== id) return false;
  rmSync(join(ordner, LAEUFT_DATEI), { force: true });
  return true;
}

/**
 * Einen Eintrag entfernen, der nachweislich nicht mehr gilt – aber nur, wenn noch **derselbe** dasteht (`erwartet`: seine
 * Lauf-Kennung, `null` für einen unlesbaren). Hat inzwischen ein anderer Start den Ordner genommen, bleibt dessen Eintrag.
 */
export function laufVerwerfen(ordner: string, erwartet: string | null): void {
  if ((laufLesen(ordner)?.id ?? null) !== erwartet) return;
  rmSync(join(ordner, LAEUFT_DATEI), { force: true });
}

/** Lebt der Prozess? `EPERM` heißt: er lebt, gehört nur einem anderen Benutzer. */
export function prozessLebt(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (f) {
    return (f as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Die Lauf-Kennung der Brücke unter `port` fragen – `null`: keine Antwort, keine Brücke oder nicht lesbar. */
export async function laufIdFragen(
  port: number,
  holen: typeof fetch = fetch,
  zeitMs = 2000,
): Promise<string | null> {
  try {
    const r = await holen(`http://127.0.0.1:${port}/programm`, {
      signal: AbortSignal.timeout(zeitMs),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { id?: unknown };
    return typeof j.id === 'string' ? j.id : null;
  } catch {
    return null;
  }
}

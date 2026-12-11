/**
 * **Der Zielordner des Bau-Dienstes** (W5-2) – was darin liegen darf, wie ein neuer Stand sicher an die Stelle des alten kommt.
 *
 * ```
 * ZIEL_ORDNER/
 *   aktuell/          der veröffentlichte Stand (nur er wird je hochgeladen/ausgeliefert)
 *   .baudienst.json   Fingerabdruck und Zeit des letzten Baus
 *   .neu-<zeit>/      ein Bau in Arbeit – nur während eines Laufs
 *   .alt-<zeit>/      der vorige Stand – nur während des Tauschs
 * ```
 *
 * **Schutz gegen Fremdes (`fremdeNamen`):** Liegt im Ziel etwas anderes, wird **nichts** geschrieben. Das ist die Lehre aus W5-0:
 * Der erste Versuch zeigte auf den Webspace, auf dem die Live-WordPress-Seite liegt – ein Dienst, der „aufräumt“, hätte sie
 * gelöscht. Die Regel ist eine reine Funktion über eine Liste von Namen, damit sie sich testen lässt (der Webspace hat in W5-3 eine eigene Fassung für seine Namen: `fremdeEintraege` in `webspace.ts`).
 *
 * **Der Tausch:** Alles wird erst in `.neu-<zeit>` geschrieben. Erst wenn es ganz da ist, wird `aktuell` in `.alt-<zeit>` umbenannt,
 * `.neu-<zeit>` zu `aktuell` – scheitert das zweite Umbenennen, kommt `.alt-<zeit>` zurück. Danach wird `.alt-<zeit>` gelöscht.
 */
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { isAbsolute, join, resolve, sep } from 'node:path';

export const AKTUELL = 'aktuell';
export const STAND_DATEI = '.baudienst.json';
const NEU = /^\.neu-[\w-]+$/;
const ALT = /^\.alt-[\w-]+$/;

/** Gehört dieser Name dem Bau-Dienst? */
export const istEigenerName = (name: string): boolean =>
  name === AKTUELL || name === STAND_DATEI || NEU.test(name) || ALT.test(name);

/** Die Namen im Zielordner, die **nicht** vom Dienst stammen (sortiert). Leer = alles in Ordnung. */
export const fremdeNamen = (namen: readonly string[]): string[] =>
  namen.filter((n) => !istEigenerName(n)).sort();

export const FREMD_MELDUNG = 'Ziel enthält fremde Dateien – nichts geschrieben';

/** Die Namen im Ordner; ein fehlender Ordner ist leer (kein Fehler). */
export async function namenLesen(ordner: string): Promise<string[]> {
  try {
    return await readdir(ordner);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw e;
  }
}

export async function istOrdner(pfad: string): Promise<boolean> {
  try {
    return (await stat(pfad)).isDirectory();
  } catch {
    return false;
  }
}

/** Wirft mit `FREMD_MELDUNG` (und den Namen), wenn im Ziel Fremdes liegt. */
export async function fremdesPruefen(ziel: string): Promise<void> {
  const fremd = fremdeNamen(await namenLesen(ziel));
  if (fremd.length > 0)
    throw new Error(
      `${FREMD_MELDUNG}: ${fremd.slice(0, 5).join(', ')}${fremd.length > 5 ? ' …' : ''}.`,
    );
}

/**
 * Ein Pfad aus dem Bau (relativ zur Wurzel der Website) als Pfad unter `wurzel` – wirft, wenn er hinausführen würde. Seitenpfade
 * sind schon durch das Schema auf Kleinbuchstaben, Ziffern und Bindestriche beschränkt; das hier ist der zweite Riegel.
 */
export function pfadUnter(wurzel: string, relativ: string): string {
  const voll = resolve(wurzel, relativ);
  if (isAbsolute(relativ) || !voll.startsWith(resolve(wurzel) + sep))
    throw new Error(`Unzulässiger Pfad im Bau: „${relativ}“.`);
  return voll;
}

/** Aufräumen nach einem abgebrochenen Lauf: übrige `.neu-*` weg; fehlt `aktuell`, kommt der jüngste `.alt-*` zurück. */
export async function aufraeumen(ziel: string): Promise<void> {
  const namen = await namenLesen(ziel);
  for (const n of namen) if (NEU.test(n)) await rm(join(ziel, n), { recursive: true, force: true });
  const alte = namen.filter((n) => ALT.test(n)).sort();
  if (alte.length === 0) return;
  let rest = alte;
  if (!namen.includes(AKTUELL)) {
    await rename(join(ziel, alte[alte.length - 1]), join(ziel, AKTUELL));
    rest = alte.slice(0, -1);
  }
  for (const n of rest) await rm(join(ziel, n), { recursive: true, force: true });
}

/** Einen frischen Ordner für einen Bau anlegen. */
export async function neuAnlegen(ziel: string, zeit: number): Promise<string> {
  const neu = join(ziel, `.neu-${zeit}`);
  await mkdir(neu, { recursive: true });
  return neu;
}

/** `neu` an die Stelle von `aktuell` setzen (siehe Kopf). Bei einem Fehler bleibt `aktuell` wie es war. */
export async function tauschen(ziel: string, neu: string, zeit: number): Promise<void> {
  const aktuell = join(ziel, AKTUELL);
  const alt = join(ziel, `.alt-${zeit}`);
  const gab = await istOrdner(aktuell);
  if (gab) await rename(aktuell, alt);
  try {
    await rename(neu, aktuell);
  } catch (e) {
    if (gab) await rename(alt, aktuell);
    throw e;
  }
  if (gab) await rm(alt, { recursive: true, force: true });
}

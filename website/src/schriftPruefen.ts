/**
 * **Eine Schriftdatei prüfen, bevor sie hochgeladen wird** (W4-3b): nur WOFF2, höchstens 1 MB, und der Inhalt muss wirklich eine
 * WOFF2-Datei sein (die ersten vier Bytes `wOF2`). Auf `File.type` verlassen wir uns nicht – bei WOFF2 ist er oft leer.
 * Wirft `ApiError(422|413)` mit der Meldung, die so im Fenster steht; **bei jeder Ablehnung geht nichts an ChurchTools.**
 * Reihenfolge: Endung, Größe, erst dann die Bytes (eine Datei über der Grenze wird gar nicht erst gelesen).
 */
import { ApiError } from '@ui/ct/fehler';

/** Höchstgröße einer Schriftdatei: 1 MB. */
export const SCHRIFT_MAX_BYTES = 1_048_576;
/** Die ersten vier Bytes jeder WOFF2-Datei. */
export const WOFF2_KENNUNG = 'wOF2';

/**
 * Die Bytes eines Blobs – über `FileReader`, nicht `Blob.arrayBuffer()` (das hat die Testumgebung nicht, und `new
 * Response(blob)` läse dort stillschweigend „[object Blob]“).
 */
export function blobBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((fertig, fehler) => {
    const leser = new FileReader();
    leser.onload = () => fertig(new Uint8Array(leser.result as ArrayBuffer));
    leser.onerror = () => fehler(leser.error ?? new Error('Die Datei ließ sich nicht lesen.'));
    leser.readAsArrayBuffer(blob);
  });
}

/** Beginnen diese Bytes mit der WOFF2-Kennung? */
export const istWoff2 = (bytes: Uint8Array): boolean =>
  bytes.length >= 4 &&
  String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === WOFF2_KENNUNG;

export async function schriftPruefen(datei: File): Promise<void> {
  const keine = `„${datei.name}“ ist keine WOFF2-Datei. Wandle die Schrift vorher in WOFF2 um.`;
  if (!/\.woff2$/i.test(datei.name)) throw new ApiError(422, keine);
  if (datei.size > SCHRIFT_MAX_BYTES)
    throw new ApiError(413, `„${datei.name}“ ist größer als 1 MB.`);
  if (!istWoff2(await blobBytes(datei.slice(0, 4)))) throw new ApiError(422, keine);
}

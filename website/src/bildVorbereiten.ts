/**
 * **Ein Bild für die Website vorbereiten** (W4-2a, E-W33): vor dem Hochladen im Browser verkleinern und richtig drehen – so
 * kommt nie ein 12-MB-Foto in die Ablage. Kern (Zielgröße, lesen, zeichnen) in `ui/dateien/bildVerkleinern.ts`; hier die
 * Regeln der Website:
 *  - angenommen: JPEG, PNG, WebP, GIF, HEIC/HEIF. **SVG nie** (ChurchTools macht daraus kein Bild, es käme roh zurück).
 *  - längste Kante 2400 px, nie vergrößern; **PNG bleibt PNG** (Transparenz), alles andere wird JPEG (Qualität 0,85).
 *  - Quelldatei höchstens 40 MB. HEIC wandelt der Browser beim Lesen um – kann er das nicht, gibt es eine Meldung, nie ein
 *    stilles Scheitern.
 * Jeder Fehler ist ein `ApiError` mit einer Meldung, die so im Fenster steht.
 */
import { ApiError } from '@ui/ct/fehler';
import {
  BildNichtLesbar,
  FlaecheFehlt,
  bildAufFlaeche,
  bildGroesse,
  bildLesen,
} from '@ui/dateien/bildVerkleinern';

export const WEB_BILD_KANTE = 2400;
export const WEB_BILD_QUALITAET = 0.85;
export const WEB_BILD_QUELLE_MAX = 40 * 1024 * 1024;

export type QuellArt = 'jpeg' | 'png' | 'webp' | 'gif' | 'heic';

const NACH_MIME: Record<string, QuellArt> = {
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heic',
  'image/heic-sequence': 'heic',
  'image/heif-sequence': 'heic',
};
const NACH_ENDUNG: Record<string, QuellArt> = {
  jpg: 'jpeg',
  jpeg: 'jpeg',
  png: 'png',
  webp: 'webp',
  gif: 'gif',
  heic: 'heic',
  heif: 'heic',
};

/**
 * Was für ein Bild das ist – nach dem Typ, bei leerem Typ (HEIC meldet mancher Browser so) nach der Endung. `null`: nicht
 * angenommen (SVG, PDF, alles andere). Ein **bekannter fremder Typ** zählt nicht als Bild, auch wenn die Endung passt.
 */
export function quellArt(datei: Pick<File, 'type' | 'name'>): QuellArt | null {
  const typ = datei.type.toLowerCase();
  if (typ !== '' && typ !== 'application/octet-stream') return NACH_MIME[typ] ?? null;
  const punkt = datei.name.lastIndexOf('.');
  return punkt < 0 ? null : (NACH_ENDUNG[datei.name.slice(punkt + 1).toLowerCase()] ?? null);
}

/** Was herauskommt: PNG bleibt PNG, alles andere JPEG – nie ein anderer Typ (`toBlob` fiele bei unbekanntem Typ still auf PNG zurück). */
export function ausgabeFuer(art: QuellArt): {
  typ: 'image/png' | 'image/jpeg';
  endung: 'png' | 'jpg';
} {
  return art === 'png' ? { typ: 'image/png', endung: 'png' } : { typ: 'image/jpeg', endung: 'jpg' };
}

/** Der Name der Datei ohne Endung (für die neue Endung). */
const stamm = (name: string): string => {
  const punkt = name.lastIndexOf('.');
  return (punkt > 0 ? name.slice(0, punkt) : name).trim() || 'Bild';
};

const NICHT_VERWENDBAR = (name: string): string =>
  `„${name}“ lässt sich nicht verwenden – bitte ein Foto oder Bild als JPEG, PNG oder WebP (am iPhone auch HEIC).`;

/** Prüft die Datei, bevor sie gelesen wird. Wirft `ApiError(422|413)` mit der Meldung für das Fenster. */
export function bildPruefen(datei: Pick<File, 'type' | 'name' | 'size'>): QuellArt {
  const art = quellArt(datei);
  if (art === null) throw new ApiError(422, NICHT_VERWENDBAR(datei.name));
  if (datei.size > WEB_BILD_QUELLE_MAX)
    throw new ApiError(413, `„${datei.name}“ ist größer als 40 MB. Bitte vorher verkleinern.`);
  return art;
}

const alsBlob = (
  flaeche: HTMLCanvasElement,
  typ: string,
  qualitaet: number,
): Promise<Blob | null> => new Promise((fertig) => flaeche.toBlob(fertig, typ, qualitaet));

/**
 * **Das Bild verkleinern** – die Datei, die hochgeladen wird. Wirft `ApiError` mit verständlicher Meldung: nicht angenommen,
 * zu groß, nicht lesbar (auch HEIC in einem Browser, der es nicht kann), oder der Browser hat keinen passenden Typ geliefert.
 */
export async function bildVorbereiten(datei: File): Promise<File> {
  const art = bildPruefen(datei);
  let quelle: ImageBitmap;
  try {
    quelle = await bildLesen(datei);
  } catch (e) {
    if (!(e instanceof BildNichtLesbar)) throw e;
    throw new ApiError(
      422,
      art === 'heic'
        ? `„${datei.name}“ lässt sich in diesem Browser nicht öffnen – bitte das Foto als JPEG speichern oder am iPhone hochladen.`
        : `„${datei.name}“ lässt sich nicht lesen – bitte ein Foto oder Bild als JPEG, PNG oder WebP (am iPhone auch HEIC).`,
    );
  }
  const { typ, endung } = ausgabeFuer(art);
  const ziel = bildGroesse(quelle.width, quelle.height, WEB_BILD_KANTE);
  let flaeche: HTMLCanvasElement;
  try {
    flaeche = bildAufFlaeche(quelle, ziel.breite, ziel.hoehe, typ === 'image/jpeg');
  } catch (e) {
    if (e instanceof FlaecheFehlt) throw new ApiError(500, e.message);
    throw e;
  }
  const blob = await alsBlob(flaeche, typ, WEB_BILD_QUALITAET);
  // Bei einem Typ, den der Browser nicht kann, liefert `toBlob` still PNG – dann stimmt der Typ nicht mit der Bitte überein.
  if (!blob || blob.type !== typ) throw new ApiError(422, NICHT_VERWENDBAR(datei.name));
  return new File([blob], `${stamm(datei.name)}.${endung}`, { type: typ });
}

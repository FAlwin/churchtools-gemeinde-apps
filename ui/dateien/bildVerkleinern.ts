/**
 * **Bilder im Browser verkleinern – der gemeinsame Kern** (Website W4-2a; vorher nur in `anmeldungen/src/antragBild.ts`):
 * Zielgröße rechnen, das Bild lesen (`createImageBitmap`, dreht nach EXIF – EXIF/GPS fallen dabei weg) und auf eine Fläche
 * zeichnen (bei JPEG auf weißem Grund, denn JPEG kennt keine Transparenz). Was daraus wird – `data:`-Adresse (Antrag) oder
 * Datei zum Hochladen (Website) –, entscheidet der Aufrufer; Formatwahl und Meldungen sind seine Sache.
 */

/** Zielgröße: längste Seite höchstens `kante`, nie vergrößern, nie unter 1 px. */
export function bildGroesse(
  breite: number,
  hoehe: number,
  kante: number,
): { breite: number; hoehe: number } {
  const f = Math.min(1, kante / Math.max(breite, hoehe));
  return { breite: Math.max(1, Math.round(breite * f)), hoehe: Math.max(1, Math.round(hoehe * f)) };
}

/** Der Browser kann die Datei nicht als Bild lesen (kaputt, oder ein Format, das er nicht kennt – z. B. HEIC in Chrome am Mac). */
export class BildNichtLesbar extends Error {
  constructor() {
    super('Die Datei lässt sich nicht als Bild lesen.');
    this.name = 'BildNichtLesbar';
  }
}

/** Der Browser hat keine Zeichenfläche geliefert. */
export class FlaecheFehlt extends Error {
  constructor() {
    super('Der Browser kann das Bild nicht verkleinern.');
    this.name = 'FlaecheFehlt';
  }
}

/** Die Datei als Bild lesen (gedreht nach EXIF). Wirft `BildNichtLesbar`. */
export async function bildLesen(datei: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(datei);
  } catch {
    throw new BildNichtLesbar();
  }
}

/**
 * Das gelesene Bild in der Zielgröße auf eine neue Fläche zeichnen; **schließt `quelle`** (auch im Fehlerfall). `jpeg`:
 * weißer Grund statt schwarz. Wirft `FlaecheFehlt`.
 */
export function bildAufFlaeche(
  quelle: ImageBitmap,
  breite: number,
  hoehe: number,
  jpeg: boolean,
): HTMLCanvasElement {
  const flaeche = document.createElement('canvas');
  flaeche.width = breite;
  flaeche.height = hoehe;
  const stift = flaeche.getContext('2d');
  if (!stift) {
    quelle.close();
    throw new FlaecheFehlt();
  }
  if (jpeg) {
    stift.fillStyle = '#fff';
    stift.fillRect(0, 0, breite, hoehe);
  }
  stift.drawImage(quelle, 0, 0, breite, hoehe);
  quelle.close();
  return flaeche;
}

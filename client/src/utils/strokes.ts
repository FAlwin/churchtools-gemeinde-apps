/** Hilfsfunktionen rund um die Striche-Ebenen (PNG-DataURLs) der Anmerkungen. */
import { einpassMass, type Blattmass } from './anmerkungenUebernehmen';

/**
 * Zwei Striche-PNGs (eigene + fremde) zu einem Bild zusammenführen (für den
 * Team-Notizen-Import). Fehlt eine Seite, wird die andere unverändert
 * zurückgegeben; sind beide vorhanden, werden sie deckungsgleich übereinander
 * gezeichnet. Der Canvas-Pfad braucht eine echte Browser-Leinwand – die reinen
 * null-Zweige sind separat unit-getestet (`strokes.test.ts`), das Kompositing
 * wird manuell/E2E abgedeckt.
 */
export function mergeStrokes(own: string | null, theirs: string | null): Promise<string | null> {
  if (!own) return Promise.resolve(theirs ?? null);
  if (!theirs) return Promise.resolve(own);
  return new Promise((resolve) => {
    const a = new Image();
    const b = new Image();
    let loaded = 0;
    const done = () => {
      if (++loaded < 2) return;
      const c = document.createElement('canvas');
      c.width = Math.max(a.naturalWidth, b.naturalWidth);
      c.height = Math.max(a.naturalHeight, b.naturalHeight);
      const ctx = c.getContext('2d');
      if (!ctx || !c.width || !c.height) {
        resolve(own);
        return;
      }
      ctx.drawImage(a, 0, 0);
      ctx.drawImage(b, 0, 0);
      resolve(c.toDataURL('image/png', 0.7));
    };
    a.onload = done;
    b.onload = done;
    a.onerror = done;
    b.onerror = done;
    a.src = own;
    b.src = theirs;
  });
}

/**
 * Ein Striche-Bild in ein Blatt anderer Größe einpassen (Anmerkungen übernehmen, 21.12.2026): ganz sichtbar, oben
 * links, Seitenverhältnis bleibt – die Rechnung steht rein in `einpassMass`. Das Blatt zeichnet ein gespeichertes
 * Bild unverändert in die Ecke; ein Foto in anderer Pixelgröße säße dort sonst beschnitten oder winzig.
 *
 * Hat das Bild schon die Größe des Blatts (eine andere Version auf demselben Gerät), kommt es unverändert zurück.
 * `null`, wenn es sich nicht laden lässt – dann gibt es nichts zu übernehmen, die Texte gehen trotzdem.
 */
export function stricheEinpassen(
  png: string,
  ziel: Blattmass,
): Promise<{ bild: string; quelle: Blattmass } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => {
      const quelle = { b: img.naturalWidth, h: img.naturalHeight };
      if (!quelle.b || !quelle.h) {
        resolve(null);
        return;
      }
      if (quelle.b === ziel.b && quelle.h === ziel.h) {
        resolve({ bild: png, quelle });
        return;
      }
      const mass = einpassMass(quelle, ziel);
      const c = document.createElement('canvas');
      c.width = ziel.b;
      c.height = ziel.h;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, mass.breite, mass.hoehe);
      resolve({ bild: c.toDataURL('image/png', 0.7), quelle });
    };
    img.src = png;
  });
}

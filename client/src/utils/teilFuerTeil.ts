/**
 * **„Teil für Teil“ – was die Scroll-Ansicht über die Teile weiß** (OS2, Bühne/OnSong, Entwurf 4).
 *
 * Die Rolle eines Lieds ist ein Bild (Canvas aus `chordPdf`); wo welcher Teil steht, sagt der Satzplan (`teile`, in mm,
 * von Trennbalken zu Trennbalken). Hier wird daraus die Lage in Bildpunkten, der aktuelle Teil und die Sprungleiste –
 * reine Rechnung, damit sie ohne Oberfläche geprüft werden kann.
 */
import { kuerzelFuer } from '@shared/lieder/ablaufKuerzel';
import { TRENNBALKEN } from '@ui/lied/blattMasse';
import type { TeilBereich } from '@ui/lied/rollenAbbildung';

/** Unterhalb davon gilt eine Stelle als „schon da“ (Rundung beim Scrollen) – wie in `pedalSchritt`. */
const SPIEL = 2;

/** Eine Seite der Scroll-Ansicht, wie die Bereiche sie brauchen. */
export interface BereichSeite {
  /** Oberkante im Scroll-Inhalt (px). */
  oben: number;
  /** Bildpunkte je mm (`breite / PAGE_W`). */
  pxProMm: number;
  /** Die Bereiche der Liedrolle – `null` bei einem hochgeladenen Dokument (es hat keine Teile). */
  teile: readonly TeilBereich[] | null;
}

/** Ein Bereich (Titel, Teil oder Abschnitt nach `----`) in Bildpunkten. */
export interface Bereich {
  /** Welche Seite der Scroll-Ansicht (= welches Lied bzw. Dokument). */
  seite: number;
  teil: number;
  name: string;
  fort: boolean;
  y0: number;
  y1: number;
  /** Höhe des Trennbalkens oben im Bereich (px) – 0 beim Titel, über ihm steht keiner. */
  balken: number;
}

export function bereicheInPx(seiten: readonly BereichSeite[]): Bereich[] {
  const out: Bereich[] = [];
  seiten.forEach((s, seite) => {
    for (const t of s.teile ?? [])
      out.push({
        seite,
        teil: t.teil,
        name: t.name,
        fort: t.fort,
        y0: Math.round(s.oben + t.y0 * s.pxProMm),
        y1: Math.round(s.oben + t.y1 * s.pxProMm),
        balken: t.teil < 0 ? 0 : Math.max(1, Math.round(TRENNBALKEN * s.pxProMm)),
      });
  });
  return out.sort((a, b) => a.y0 - b.y0);
}

/** Der Bereich, der oben am Bildschirm steht (bei `y` beginnt oder ihn umfasst) – `-1`, wenn keiner. */
export function bereichAn(bereiche: readonly Bereich[], y: number): number {
  let i = -1;
  bereiche.forEach((b, n) => {
    if (b.y0 <= y + SPIEL && y < b.y1 + SPIEL) i = n;
  });
  return i;
}

/** Ein Knopf der Sprungleiste. */
export interface SprungKnopf {
  /** Wohin der Tipp scrollt (px). */
  y: number;
  /** Was auf dem Knopf steht – das Kürzel; beim Titel leer (dort steht ein Pfeil nach oben). */
  text: string;
  /** Für Screenreader und den Hinweis: der volle Name. */
  name: string;
  titel: boolean;
  aktiv: boolean;
}

/** Ohne Überschrift: der wievielte Teil – lieber eine Zahl als ein leerer Knopf. */
function kurz(name: string, n: number): string {
  return name.trim() ? kuerzelFuer(name) : String(n);
}

/**
 * **Die Sprungleiste** (OS2, Entscheidung 4 / Kasten Punkt 11): die Teile des Lieds, das gerade oben steht – erst „↑“
 * für den Liedanfang, dann je Teil sein Kürzel, in der Reihenfolge auf dem Blatt (ein wiederholter Teil steht so oft da,
 * wie er gesungen wird). Was ein `----` abtrennt, gehört zum Knopf davor. Leer bei einem hochgeladenen Dokument.
 */
export function sprungKnoepfe(bereiche: readonly Bereich[], y: number): SprungKnopf[] {
  const jetzt = bereichAn(bereiche, y);
  if (jetzt < 0) return [];
  const seite = bereiche[jetzt].seite;
  const eigene = bereiche.filter((b) => b.seite === seite && !b.fort);
  let aktiv = -1;
  eigene.forEach((b, n) => {
    if (b.y0 <= bereiche[jetzt].y0) aktiv = n;
  });
  let nr = 0;
  return eigene.map((b, n) => {
    const titel = b.teil < 0;
    if (!titel) nr += 1;
    return {
      y: b.y0,
      text: titel ? '' : kurz(b.name, nr),
      name: titel ? 'Liedanfang' : b.name.trim() || `Teil ${nr}`,
      titel,
      aktiv: n === aktiv,
    };
  });
}

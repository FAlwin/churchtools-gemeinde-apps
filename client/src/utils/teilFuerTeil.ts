/**
 * **„Teil für Teil“ – was die Scroll-Ansicht über die Teile weiß** (OS2, Bühne/OnSong, Entwurf 4).
 *
 * Die Rolle eines Lieds ist ein Bild (Canvas aus `chordPdf`); wo welcher Teil steht, sagt der Satzplan (`teile`, in mm,
 * von Trennbalken zu Trennbalken). Hier wird daraus die Lage in Bildpunkten, der aktuelle Teil und die Sprungleiste –
 * reine Rechnung, damit sie ohne Oberfläche geprüft werden kann.
 */
import type { ChordProSection } from '@shared/types/index';
import { kuerzelFuer } from '@shared/lieder/ablaufKuerzel';
import { teileImFlow } from '@shared/lieder/chordpro';
import type { AblaufAnzeige } from '@ui/lied/chordPdf';
import { balkenHoehe, type TeilBereich } from '@ui/lied/rollenAbbildung';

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
  /**
   * Unterkante der Seite im Scroll-Inhalt (px). Der letzte Bereich eines Lieds reicht bis dorthin – über CCLI-Hinweis
   * und Notizen unter dem Liedende hinweg bis zum nächsten Lied (Alwin, 21.12.2026: die Markierung endete am Text).
   */
  unten?: number;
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
    const teile = s.teile ?? [];
    teile.forEach((t, n) => {
      const y1 = Math.round(s.oben + t.y1 * s.pxProMm);
      out.push({
        seite,
        teil: t.teil,
        name: t.name,
        fort: t.fort,
        y0: Math.round(s.oben + t.y0 * s.pxProMm),
        y1:
          n === teile.length - 1 && s.unten !== undefined ? Math.max(y1, Math.round(s.unten)) : y1,
        balken: balkenHoehe(t) > 0 ? Math.max(1, Math.round(balkenHoehe(t) * s.pxProMm)) : 0,
      });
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

/** Ein Kürzel der Ablauf-Leiste im Lied-Menü (OS5, B3) – und welcher Teil der Rolle dazu gehört. */
export interface AblaufChip {
  /** Das Kürzel („V1“, „C“) – dieselbe Regel wie Sprungleiste und Kopfband (`kuerzelFuer`). */
  text: string;
  /** Der volle Name, für Screenreader und den Hinweis. */
  name: string;
  /** Stelle des Teils auf der Rolle (`Bereich.teil`) – wohin ein Tipp springt; `null` = eigener Eintrag, kein Sprung. */
  teil: number | null;
}

/**
 * **Die Ablauf-Leiste im Lied-Menü** (OS5, Entwurf 4 Variante B3, Kasten Punkt 13).
 *
 * - **Mit eigenem Ablauf** (`{flow}`): je Eintrag des Ablaufs ein Kürzel, Wiederholungen so oft, wie gesungen wird.
 *   Eigene Einträge („Zwischenspiel“) stehen an ihrer Stelle, führen aber nirgendwohin.
 * - **Ohne**: die Teile in der Reihenfolge des Textes, jeder Name einmal („Teile · kein eigener Ablauf“).
 *
 * Wohin ein Tipp springt, hängt davon ab, wie die Rolle den Ablauf zeigt – sie folgt der persönlichen Wahl „Eigener
 * Ablauf“ (OS2): Bei „Wie gesungen“ steht jeder Eintrag als eigener Teil da (Stelle im Ablauf), sonst steht jeder Teil
 * einmal wie im Text (Stelle im Original, `index`). Ohne diese Unterscheidung landete der siebte Kürzel ins Leere.
 * Welche Teile überhaupt zum Ablauf gehören, entscheidet `teileImFlow` – dieselbe Regel wie das Blatt.
 */
export function ablaufChips(
  sections: readonly ChordProSection[],
  flow: string | undefined,
  anzeige: AblaufAnzeige,
): { eigener: boolean; chips: AblaufChip[] } {
  const imFlow = teileImFlow([...sections], flow);
  if (imFlow.flow.length > 0) {
    return {
      eigener: true,
      chips: imFlow.ablauf.map((e) => {
        if (e.teil === null) return { text: kurz(e.name, 0), name: e.name, teil: null };
        const t = imFlow.teile[e.teil];
        return {
          text: kurz(t.label, t.index + 1),
          name: t.label.trim() || `Teil ${t.index + 1}`,
          teil: anzeige === 'gesungen' ? e.teil : t.index,
        };
      }),
    };
  }
  const gesehen = new Set<string>();
  const chips: AblaufChip[] = [];
  sections.forEach((s, index) => {
    const name = s.label.trim();
    const schluessel = name.toLowerCase();
    if (name && gesehen.has(schluessel)) return;
    if (name) gesehen.add(schluessel);
    chips.push({ text: kurz(name, index + 1), name: name || `Teil ${index + 1}`, teil: index });
  });
  return { eigener: false, chips };
}

/**
 * Wohin ein Kürzel aus dem Lied-Menü springt (OS5): die Oberkante des Teils `teil` auf der Seite `seite` – nur der
 * Anfang des Teils, nie ein Stück hinter einem `----`. `null`, wenn es ihn dort nicht gibt (Dokument, Blatt noch im Bau).
 */
export function sprungZiel(
  bereiche: readonly Bereich[],
  seite: number,
  teil: number,
): number | null {
  // `bereicheInPx` sortiert nach der Oberkante: Der Anfang eines Teils steht immer vor seinen Stücken hinter `----`.
  const b = bereiche.find((x) => x.seite === seite && x.teil === teil);
  return b ? b.y0 : null;
}

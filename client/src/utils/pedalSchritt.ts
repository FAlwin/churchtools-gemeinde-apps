import type { SatzZeile } from '@ui/lied/rollenAbbildung';
import type { PedalRichtung } from './pedalTasten';
import { SCHRITT_ANTEIL } from './scrollPosition';

/** Unterhalb davon gilt eine Stelle als „schon da“ (Rundung beim Scrollen). */
const SPIEL = 2;

/**
 * **Wohin ein Pedal-Tritt im Scroll-Modus geht** (#609): zur nächsten Halte-Stelle (Teil-Anfang, `----`,
 * Anfang einer PDF-Seite), wenn sie schon auf dem Bildschirm steht – dann wird nichts übersprungen. Steht
 * sie weiter weg (ein Teil ist länger als der Bildschirm), geht es ⅔ weiter, wie bisher. Zurück genauso:
 * zum Anfang des aktuellen bzw. vorigen Teils, wenn er höchstens einen Bildschirm entfernt ist, sonst ⅔
 * zurück.
 *
 * `oben` ist der Ausgangspunkt (die Scroll-Position bzw. das Ziel einer noch laufenden Bewegung, siehe
 * `pedalAusgang`), `hoehe` die Höhe des Bildschirms, `halte` die Halte-Stellen (Scroll-Positionen,
 * sortiert). `ende` (OS1): die größte Scroll-Position, an der noch Inhalt den Bildschirm füllt – ein
 * ⅔-Schritt läuft nicht in den Platz darunter (`platzUnten`), der ist nur dafür da, dass die letzte
 * Halte-Stelle oben ankommen kann. Ohne `ende` begrenzt der Browser.
 *
 * **Passt ein Teil nicht auf den Bildschirm** („Teil für Teil“, OS2, Bauplan-Entscheidung 2): Gibt es `zeilen` (die
 * gesetzten Zeilen der Liedrolle, Scroll-Positionen), geht es an einer ganzen Zeile weiter – die erste Zeile, die noch
 * nicht ganz zu sehen war, steht danach oben. Nichts wird übersprungen, keine Zeile oben angeschnitten. Zurück
 * spiegelbildlich: so weit, dass die bisher oberste Zeile gerade noch ganz unten steht, an einer Zeile ausgerichtet.
 * Nur ohne Zeilen (hochgeladenes PDF) bleibt der ⅔-Schritt.
 */
export function pedalZiel(
  oben: number,
  hoehe: number,
  halte: readonly number[],
  richtung: PedalRichtung,
  ende = Infinity,
  zeilen: readonly SatzZeile[] = [],
): number {
  const schritt = Math.round(hoehe * SCHRITT_ANTEIL);
  if (richtung === 1) {
    const naechste = halte.find((h) => h > oben + SPIEL);
    if (naechste !== undefined && naechste <= oben + hoehe) return naechste;
    // Die erste Zeile, deren Unterkante unter dem Bildschirm liegt – sie kommt nach oben (nie über `naechste` hinaus).
    // Ist bis zur nächsten Halte-Stelle keine Zeile angeschnitten (nur Luft fehlt noch), dorthin.
    if (zeilen.length > 0) {
      const zeile = zeilen.find((z) => z.y0 > oben + SPIEL && z.y1 > oben + hoehe + SPIEL);
      if (zeile && (naechste === undefined || zeile.y0 < naechste)) return zeile.y0;
      if (naechste !== undefined) return naechste;
    }
    // Nie rückwärts: steht man schon im Platz unter dem Inhalt (letzter Teil oben), bleibt es dort.
    return Math.min(oben + schritt, Math.max(oben, ende));
  }
  let vorige: number | undefined;
  for (const h of halte) if (h < oben - SPIEL) vorige = h;
  if (vorige !== undefined && vorige >= oben - hoehe) return vorige;
  // Die oberste Zeile, mit der die bisher oberste noch auf den Bildschirm passt (nie über `vorige` hinaus).
  const zeile = zeilen.find(
    (z) =>
      z.y0 >= oben - hoehe - SPIEL &&
      z.y0 < oben - SPIEL &&
      (vorige === undefined || z.y0 > vorige),
  );
  if (zeile) return zeile.y0;
  if (zeilen.length > 0 && vorige !== undefined) return vorige;
  return Math.max(0, oben - schritt);
}

/** Eine weiche Pedal-Bewegung, die vielleicht noch läuft: von wo nach wo. */
export interface PedalBewegung {
  von: number;
  ziel: number;
}

/**
 * **Von wo der nächste Tritt rechnet** (OS1, Befund aus der Vorführung 17.12.2026): Läuft die weiche
 * Bewegung des vorigen Tritts noch, vom **Ziel** dieser Bewegung – nicht von der Stelle, an der sie gerade
 * ist. Sonst fand `pedalZiel` mitten in der Bewegung dieselbe Halte-Stelle noch einmal, und der zweite
 * schnelle Tritt ging verloren („zweimal schnell = zwei Teile“). Gilt in beide Richtungen und für die
 * Pfeile der Fußleiste (alle gehen über denselben Schritt).
 *
 * Ob die Bewegung noch die eigene ist, entscheidet die Lage: `oben` liegt zwischen Start und Ziel. Hat
 * jemand mit dem Finger woandershin gescrollt, gilt wieder `oben`. Kein Zeitgeber, kein `scrollend`
 * (Safari kennt es nicht sicher).
 */
export function pedalAusgang(oben: number, laufend: PedalBewegung | null): number {
  if (!laufend) return oben;
  const unten = Math.min(laufend.von, laufend.ziel) - SPIEL;
  const obenGrenze = Math.max(laufend.von, laufend.ziel) + SPIEL;
  return oben >= unten && oben <= obenGrenze ? laufend.ziel : oben;
}

/** Ist die Bewegung angekommen? Dann wird sie vergessen. */
export function pedalAngekommen(oben: number, laufend: PedalBewegung): boolean {
  return Math.abs(oben - laufend.ziel) <= SPIEL;
}

/** Eine Seite im Scroll-Modus, wie die Halte-Stellen sie brauchen. */
export interface HalteSeite {
  /** Oberkante im Scroll-Inhalt (px). */
  oben: number;
  /** Bildpunkte je mm – die Rolle ist so breit wie A4 (`breite / PAGE_W`). */
  pxProMm: number;
  /**
   * Halte-Stellen der Liedrolle in mm (`pedalHalte` aus dem Satzplan) – `null` bei einem hochgeladenen
   * Dokument (PDF, Bild), das keinen Satzplan hat.
   */
  halteMm: readonly number[] | null;
  /** Die gesetzten Zeilen der Liedrolle in mm (OS2) – fehlt bei einem hochgeladenen Dokument. */
  zeilenMm?: readonly SatzZeile[] | null;
}

/**
 * **Die Halte-Stellen des Pedals** als Scroll-Positionen (#609): je Liedrolle Titel, Teil-Anfänge und
 * `----` (`pedalHalte`, in mm, samt Luft darüber). Ein hochgeladenes Dokument hat keinen Satzplan – dort
 * hält das Pedal am **Anfang jeder Seite** (OS1; vorher ging es dort nur in ⅔-Schritten).
 */
export function halteStellen(seiten: readonly HalteSeite[]): number[] {
  const out: number[] = [];
  for (const s of seiten) {
    if (!s.halteMm) {
      out.push(Math.round(s.oben));
      continue;
    }
    for (const mm of s.halteMm) out.push(Math.round(s.oben + mm * s.pxProMm));
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

/**
 * **Platz unter dem Ende des Ablaufs** (OS1, Befund 4): so viel, dass die letzte Halte-Stelle oben am
 * Bildschirm ankommen kann – nicht mehr. Ohne ihn blieb ein kurzer letzter Teil unten stehen, weil der
 * Browser nicht weiter scrollen kann. `inhalt` ist die Höhe aller Seiten (ohne diesen Platz).
 */
export function platzUnten(halte: readonly number[], inhalt: number, hoehe: number): number {
  if (halte.length === 0) return 0;
  return Math.max(0, Math.round(halte[halte.length - 1] + hoehe - inhalt));
}

/**
 * **Die Zeilen aller Liedrollen** als Scroll-Positionen (OS2), sortiert – für „passt ein Teil nicht, weiter an einer
 * ganzen Zeile“ (`pedalZiel`). Hochgeladene Dokumente haben keine.
 */
export function zeilenStellen(seiten: readonly HalteSeite[]): SatzZeile[] {
  const out: SatzZeile[] = [];
  for (const s of seiten)
    for (const z of s.zeilenMm ?? [])
      out.push({
        // Abgerundet bzw. aufgerundet: lieber einen Bildpunkt Luft als eine angeschnittene Zeile.
        y0: Math.floor(s.oben + z.y0 * s.pxProMm),
        y1: Math.ceil(s.oben + z.y1 * s.pxProMm),
      });
  return out.sort((a, b) => a.y0 - b.y0);
}

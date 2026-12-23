/**
 * **Striche am Teil: Strichgruppen umsetzen** (OSN N7, Variante B – Alwin 23.12.2026).
 *
 * Die Striche einer A4-Seite sind ein Bild. Ändert sich der Satz (A−/A+, Spalten, Ablauf, OS4-Größen), sucht die App
 * darin **zusammenhängende Striche** – einen Kringel, einen Pfeil, ein geschriebenes Wort – und setzt jede Gruppe wie
 * eine Text-Notiz an ihren Teil: Ihre Mitte bekommt über `textZuAnker` einen Teil-Anker im alten Satz, `ankerZuText`
 * sagt, wo dieselbe Stelle im neuen Satz steht. Die Gruppe wird dorthin verschoben, nie vergrößert oder verkleinert.
 *
 * Regeln (Vorschlag `vorschlag-notizen-am-teil.md`, Abschnitt „N7“):
 * - Gleiche Lage oder unbekannte Lage (Altbestand) → nichts verschieben, das Bild bleibt bitgleich.
 * - Gibt es den Teil oder genau dieses Vorkommen im neuen Satz nicht (Teil gelöscht, Ablauf „wie im Text“), bleibt die
 *   Gruppe an ihrer alten Stelle – NICHT aufs erste Vorkommen, sonst lägen die Striche von Chorus 2 und 3 übereinander.
 * - Eine Gruppe ragt nie über den Seitenrand: lieber etwas versetzt als abgeschnitten (beim Umzug wäre das verloren).
 *
 * Hier wird nur gerechnet (reine Funktionen auf RGBA-Daten); gezeichnet wird in der App.
 */
import { PAGE_H, PAGE_W, spaltenBreite, spaltenX } from './blattMasse';
import { ankerZuText, textZuAnker, type Rechteck, type Satzplan } from './rollenAbbildung';
import { satzAusLage } from './strichLage';
import type { StrichLage, StrichZeile } from '@shared/types/index';

/** Ein Strich-Bild als RGBA-Daten (wie `ImageData`). */
export interface StrichBild {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Eine Gruppe zusammenhängender Striche: ihre Bildpunkte als Rechtecke (Bildpunkte) und ihr Rahmen. */
export interface Strichgruppe {
  rechtecke: Rechteck[];
  rahmen: { x0: number; y0: number; x1: number; y1: number };
}

/**
 * **Zusammenhängende Striche finden.** Das Bild wird in Zellen von `zelle` Bildpunkten geteilt (etwa 1 mm); eine Zelle
 * mit Farbe gehört zu den Strichen. Zellen, die höchstens `abstand` Zellen auseinanderliegen, sind eine Gruppe – so
 * bleiben die Buchstaben eines Worts und ein Pfeil samt Spitze zusammen. Jede Zelle gehört genau einer Gruppe, die
 * Gruppen zusammen decken also alle Striche ab.
 */
export function strichGruppen(bild: StrichBild, zelle: number, abstand = 2): Strichgruppe[] {
  const z = Math.max(1, Math.round(zelle));
  const spalten = Math.ceil(bild.width / z);
  const zeilen = Math.ceil(bild.height / z);
  const farbe = new Uint8Array(spalten * zeilen);
  for (let zy = 0; zy < zeilen; zy++)
    for (let zx = 0; zx < spalten; zx++) {
      const yEnde = Math.min(bild.height, (zy + 1) * z);
      const xEnde = Math.min(bild.width, (zx + 1) * z);
      suche: for (let y = zy * z; y < yEnde; y++)
        for (let x = zx * z; x < xEnde; x++)
          if (bild.data[(y * bild.width + x) * 4 + 3] > 0) {
            farbe[zy * spalten + zx] = 1;
            break suche;
          }
    }
  // Vereinigen mit den schon besuchten Nachbarn (oben und links davon) im Abstand.
  const eltern = new Int32Array(spalten * zeilen).fill(-1);
  const wurzel = (i: number): number => {
    while (eltern[i] !== i) {
      eltern[i] = eltern[eltern[i]];
      i = eltern[i];
    }
    return i;
  };
  for (let zy = 0; zy < zeilen; zy++)
    for (let zx = 0; zx < spalten; zx++) {
      const i = zy * spalten + zx;
      if (!farbe[i]) continue;
      eltern[i] = i;
      for (let dy = -abstand; dy <= 0; dy++)
        for (let dx = -abstand; dx <= abstand; dx++) {
          if (dy === 0 && dx >= 0) break;
          const nx = zx + dx;
          const ny = zy + dy;
          if (nx < 0 || ny < 0 || nx >= spalten) continue;
          const j = ny * spalten + nx;
          if (!farbe[j]) continue;
          const a = wurzel(i);
          const b = wurzel(j);
          if (a !== b) eltern[a] = b;
        }
    }
  const gruppen = new Map<number, Strichgruppe>();
  for (let zy = 0; zy < zeilen; zy++) {
    let zx = 0;
    while (zx < spalten) {
      const i = zy * spalten + zx;
      if (!farbe[i]) {
        zx++;
        continue;
      }
      // Ein Lauf farbiger Zellen derselben Gruppe in dieser Zeile = ein Rechteck.
      const w = wurzel(i);
      let ende = zx + 1;
      while (ende < spalten && farbe[zy * spalten + ende] && wurzel(zy * spalten + ende) === w)
        ende++;
      const r: Rechteck = {
        x: zx * z,
        y: zy * z,
        w: Math.min(bild.width, ende * z) - zx * z,
        h: Math.min(bild.height, (zy + 1) * z) - zy * z,
      };
      const g = gruppen.get(w);
      if (g) {
        g.rechtecke.push(r);
        g.rahmen.x0 = Math.min(g.rahmen.x0, r.x);
        g.rahmen.y0 = Math.min(g.rahmen.y0, r.y);
        g.rahmen.x1 = Math.max(g.rahmen.x1, r.x + r.w);
        g.rahmen.y1 = Math.max(g.rahmen.y1, r.y + r.h);
      } else
        gruppen.set(w, {
          rechtecke: [r],
          rahmen: { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h },
        });
      zx = ende;
    }
  }
  return [...gruppen.values()];
}

/** Wohin eine Gruppe (oder ein ganzes Bild) einer Quellseite kommt – Versatz in mm, auf ganze Bildpunkte gerundet. */
export interface Verschiebung {
  /** Seite, auf der die Striche gespeichert sind. */
  von: number;
  /** Ihre Bildpunkte im Quellbild. */
  rechtecke: Rechteck[];
  /** Seite, auf der sie im neuen Satz stehen. */
  nach: number;
  dx: number;
  dy: number;
  /**
   * Größer/kleiner um diesen Faktor (Alwin 23.12.2026: Striche wachsen mit der Schrift) – um `um`, die Mitte der Gruppe
   * im Quellbild (Bildpunkte). Fehlt = 1, unverändert groß.
   */
  skala?: number;
  um?: { x: number; y: number };
}

/** Eine Seite mit Strichen: ihr Bild und – falls bekannt und zum Bild passend – die Lage, in der es gemalt wurde. */
export interface StrichQuelle {
  seite: number;
  bild: StrichBild;
  lage: StrichLage | null;
}

/** Das ganze Bild unverändert auf seiner Seite. */
function bleibt(q: StrichQuelle): Verschiebung {
  return {
    von: q.seite,
    rechtecke: [{ x: 0, y: 0, w: q.bild.width, h: q.bild.height }],
    nach: q.seite,
    dx: 0,
    dy: 0,
  };
}

/**
 * Die Textstellen aller Umbruch-Zeilen einer Zeile als [Stelle in der Zeile, Stelle im reinen Text], sortiert – `null`,
 * wenn eine Umbruch-Zeile keine hat (Lagen vor N7d): dann rechnet `zeilenZiel` wie bisher, sonst verschöbe es alte Striche.
 */
function textStellenDer(zeilen: readonly StrichZeile[]): [number, number][] | null {
  const out: [number, number][] = [];
  for (const z of zeilen) {
    if (!z.textStellen) return null;
    for (let i = 0; i + 1 < z.textStellen.length; i += 2)
      out.push([z.textStellen[i], z.textStellen[i + 1]]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/**
 * Stelle in der Zeile → Stelle im reinen Text. Zwischen zwei Stellen läuft der Text gleich schnell; was eine Zeile dort
 * breiter ist als ihr Text (Platz für einen Akkord), zählt zum Anfang der nächsten.
 */
export function zumText(u: number, stellen: readonly [number, number][]): number {
  let i = -1;
  while (i + 1 < stellen.length && stellen[i + 1][0] <= u) i++;
  if (i < 0) return u - (stellen[0] ? stellen[0][0] - stellen[0][1] : 0);
  const t = stellen[i][1] + (u - stellen[i][0]);
  return i + 1 < stellen.length ? Math.min(t, stellen[i + 1][1]) : t;
}

/** Stelle im reinen Text → Stelle in der Zeile (die Umkehrung von `zumText`). */
export function ausText(t: number, stellen: readonly [number, number][]): number {
  let i = -1;
  while (i + 1 < stellen.length && stellen[i + 1][1] <= t) i++;
  if (i < 0) return t + (stellen[0] ? stellen[0][0] - stellen[0][1] : 0);
  const u = stellen[i][0] + (t - stellen[i][1]);
  return i + 1 < stellen.length ? Math.min(u, stellen[i + 1][0]) : u;
}

/** Wie weit ein Punkt höchstens neben seiner Zeile liegen darf, um noch zu ihr zu gehören (mm). */
const ZEILE_REICHWEITE = 12;

/**
 * **Wohin ein Punkt im neuen Satz kommt – an Zeile und Wort** (OSN N7b, Alwin 23.12.2026). Der Punkt gehört zur
 * nächsten gesetzten Zeile seiner Spalte; gemerkt wird, welche Zeile im Teil das ist, wie weit er in der ungebrochenen
 * Zeile steht (waagerecht wächst das mit der Schriftgröße) und wie hoch in der Zeile. Im neuen Satz kommt er in dieselbe
 * Zeile – bricht sie dort anders um, in die Umbruch-Zeile, in der diese Stelle jetzt steht.
 *
 * `undefined` = so nicht bestimmbar (keine Zeilen gemerkt, Titelkopf, zu weit weg) → anteilig im Teil wie bisher;
 * `null` = den Teil gibt es im neuen Satz nicht (Vorkommen fehlt) → bleibt stehen (Regel 4).
 */
export function zeilenZiel(
  alt: Satzplan,
  neu: Satzplan,
  seite: number,
  x: number,
  y: number,
): { seite: number; x: number; y: number; skala: number } | null | undefined {
  if (!alt.strichZeilen?.length || !neu.strichZeilen?.length) return undefined;
  if (seite === 0 && y < alt.kopfEnde) return undefined;
  const breite = spaltenBreite(alt.spalten);
  const spalte = Math.max(
    0,
    Math.min(alt.spalten - 1, Math.floor((x - spaltenX(0, alt.spalten)) / (breite || 1))),
  );
  let r: StrichZeile | undefined;
  let abstand = Infinity;
  for (const z of alt.strichZeilen) {
    if (z.seite !== seite || z.spalte !== spalte) continue;
    const d = y < z.y0 ? z.y0 - y : y > z.y1 ? y - z.y1 : 0;
    if (d < abstand) {
      abstand = d;
      r = z;
    }
  }
  if (!r || abstand > ZEILE_REICHWEITE) return undefined;
  const imTeil = neu.strichZeilen.filter(
    (z) => z.original === r.original && z.vorkommen === r.vorkommen,
  );
  if (!imTeil.length) return null;
  const kandidaten = imTeil.filter((z) => z.zeile === r.zeile).sort((a, b) => a.ab - b.ab);
  if (!kandidaten.length) return undefined;
  const skala = kandidaten[0].schrift / (r.schrift || 1);
  // Über den reinen Text der Zeile (N7d): Akkorde schieben die Wörter in „Akkorde & Text“ auseinander – sonst landet
  // ein Strich in der anderen Ansicht bis zu 10 mm neben seinem Wort. Ohne Textstellen (alte Lagen) wie bisher.
  const altZeile = alt.strichZeilen.filter(
    (z) => z.original === r.original && z.vorkommen === r.vorkommen && z.zeile === r.zeile,
  );
  const vonStellen = textStellenDer(altZeile);
  const nachStellen = textStellenDer(kandidaten);
  const inZeile = r.ab + x - spaltenX(r.spalte, alt.spalten);
  const u =
    vonStellen && nachStellen
      ? ausText(zumText(inZeile, vonStellen) * skala, nachStellen)
      : inZeile * skala;
  const z = kandidaten.filter((k) => k.ab <= u).pop() ?? kandidaten[0];
  const hoch = r.y1 - r.y0;
  const ry = hoch > 0 ? (y - r.y0) / hoch : 0;
  // Senkrecht gleich hoch in der Zeile. Wächst die Zeile NICHT wie die Schrift (eine Ansicht hat die Akkordzeile darüber,
  // die andere nicht – N7d), von der Unterkante her: Dort steht in beiden Ansichten der Text.
  const anders = hoch > 0 && Math.abs((z.y1 - z.y0) / hoch / skala - 1) > 0.1;
  return {
    seite: z.seite,
    x: spaltenX(z.spalte, neu.spalten) + u - z.ab,
    // In der Zeile bleiben: Ein Kringel um einen Akkord läge von unten gerechnet sonst in der Zeile darüber.
    y: anders
      ? Math.min(z.y1, Math.max(z.y0, z.y1 - (r.y1 - y) * skala))
      : z.y0 + ry * (z.y1 - z.y0),
    skala,
  };
}

/** Gibt es genau dieses Vorkommen des Teils im Satz? (Der Titelkopf ist immer da.) */
function vorkommenDa(satz: Satzplan, teil: number, vorkommen: number): boolean {
  return teil < 0 || satz.stuecke.some((s) => s.original === teil && s.vorkommen === vorkommen);
}

/**
 * **Wo stehen die Striche dieser Seiten im Satz `neu`?** Je Quelle entweder das ganze Bild an seiner Stelle (gleiche
 * oder unbekannte Lage) oder je Strichgruppe eine Verschiebung. Die Bilder einer Ebene sind gleich breit wie die Seite
 * (`PAGE_W` mm), der Maßstab kommt aus der Bildbreite.
 */
export function stricheUmsetzen(
  quellen: readonly StrichQuelle[],
  neu: Satzplan,
  neuLage: string,
): Verschiebung[] {
  const out: Verschiebung[] = [];
  for (const q of quellen) {
    if (!q.lage || q.lage.lage === neuLage || q.bild.width <= 0) {
      out.push(bleibt(q));
      continue;
    }
    const alt = satzAusLage(q.lage);
    const mm = q.bild.width / PAGE_W; // Bildpunkte je mm
    for (const g of strichGruppen(q.bild, mm)) {
      const x0 = g.rahmen.x0 / mm;
      const x1 = g.rahmen.x1 / mm;
      const y0 = g.rahmen.y0 / mm;
      const y1 = g.rahmen.y1 / mm;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const stehen = { von: q.seite, rechtecke: g.rechtecke, nach: q.seite, dx: 0, dy: 0 };
      // Erst an Zeile und Wort; nur ohne gemerkte Zeilen (Lagen aus N7a, Titelkopf) anteilig im Teil.
      const anZeile = zeilenZiel(alt, neu, q.seite, cx, cy);
      if (anZeile === null) {
        out.push(stehen);
        continue;
      }
      let ziel: { seite: number; fx: number; fy: number } | undefined;
      // Mit der Schrift wachsen (Breite und Höhe gleich, nie verzerrt); anteilig im Teil kennt die Schrift nicht.
      const k = anZeile && Math.abs(anZeile.skala - 1) > 0.01 ? anZeile.skala : 1;
      if (anZeile) ziel = { seite: anZeile.seite, fx: anZeile.x / PAGE_W, fy: anZeile.y / PAGE_H };
      else {
        const anker = textZuAnker(alt, q.seite, cx / PAGE_W, cy / PAGE_H, q.lage.lage);
        if (!anker || !vorkommenDa(neu, anker.teil, anker.vorkommen)) {
          out.push(stehen);
          continue;
        }
        ziel = ankerZuText(neu, anker)[0];
      }
      if (!ziel) {
        out.push(stehen);
        continue;
      }
      // Ganz auf der Seite halten: lieber etwas versetzt als abgeschnitten.
      const klemme = (d: number, lo: number, hi: number, max: number) =>
        Math.min(max - hi, Math.max(-lo, d));
      // Mitte auf ganze Bildpunkte, damit Rechnung und Zeichnen dieselbe Mitte nehmen.
      const um = { x: Math.round(cx * mm), y: Math.round(cy * mm) };
      const mx = um.x / mm;
      const my = um.y / mm;
      const dx = klemme(ziel.fx * PAGE_W - mx, mx - (mx - x0) * k, mx + (x1 - mx) * k, PAGE_W);
      const dy = klemme(ziel.fy * PAGE_H - my, my - (my - y0) * k, my + (y1 - my) * k, PAGE_H);
      out.push({
        von: q.seite,
        rechtecke: g.rechtecke,
        nach: ziel.seite,
        // Ganze Bildpunkte: Sonst würden die Striche bei jedem Umsetzen unschärfer.
        dx: Math.round(dx * mm) / mm,
        dy: Math.round(dy * mm) / mm,
        ...(k !== 1 ? { skala: k, um } : {}),
      });
    }
  }
  return out;
}

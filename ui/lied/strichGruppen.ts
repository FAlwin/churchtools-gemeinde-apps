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
import { PAGE_H, PAGE_W } from './blattMasse';
import { ankerZuText, textZuAnker, type Rechteck, type Satzplan } from './rollenAbbildung';
import { satzAusLage } from './strichLage';
import type { StrichLage } from '@shared/types/index';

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
      const anker = textZuAnker(alt, q.seite, cx / PAGE_W, cy / PAGE_H, q.lage.lage);
      if (!anker || !vorkommenDa(neu, anker.teil, anker.vorkommen)) {
        out.push(stehen);
        continue;
      }
      const ziel = ankerZuText(neu, anker)[0];
      if (!ziel) {
        out.push(stehen);
        continue;
      }
      // Ganz auf der Seite halten: lieber etwas versetzt als abgeschnitten.
      const klemme = (d: number, lo: number, hi: number, max: number) =>
        Math.min(max - hi, Math.max(-lo, d));
      const dx = klemme(ziel.fx * PAGE_W - cx, x0, x1, PAGE_W);
      const dy = klemme(ziel.fy * PAGE_H - cy, y0, y1, PAGE_H);
      out.push({
        von: q.seite,
        rechtecke: g.rechtecke,
        nach: ziel.seite,
        // Ganze Bildpunkte: Sonst würden die Striche bei jedem Umsetzen unschärfer.
        dx: Math.round(dx * mm) / mm,
        dy: Math.round(dy * mm) / mm,
      });
    }
  }
  return out;
}

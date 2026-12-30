/**
 * **Striche in der Luft der Rolle** (TF-CHART-25, 30.12.2026). Zwischen zwei Teilen und an einem `----` hat die Rolle
 * Luft (`blattMasse.ts`), die es auf den A4-Seiten nicht gibt – gespeichert wird aber dort. Was in der Luft gemalt ist,
 * rückt deshalb beim Speichern an den Nachbarteil, statt verloren zu gehen.
 *
 * Gerechnet wird bei JEDEM Speichern neu aus dem Entwurf der Mal-Ebene; der bleibt, wie er gemalt wurde. Darum gelten
 * Radierer und Rückgängig von selbst, und erst nach dem Beenden stehen die Striche am Teil.
 *
 * Regeln:
 * - Ein **Block** ist ein lückenloses Stück der Rolle, das ein Gegenstück auf A4 hat. Ganz in Blöcken → nichts ändert sich.
 * - Was zusammenhängt, rückt als Ganzes an den Rand des Blocks, den es berührt, sonst des nächsten. Was frei in derselben
 *   Luft steht („2x“ und ein Pfeil), rückt gemeinsam.
 * - Ein Strich **quer** über die Luft von einem Teil in den nächsten: Beide Enden bleiben, das Stück dazwischen entfällt –
 *   auf A4 stoßen die Teile aneinander, dort ist der Strich durchgehend. Steht er zum größeren Teil in der Luft, rückt er
 *   als Ganzes.
 * - Passt etwas nicht in seinen Block (ein Kringel um den ganzen Teil), bleibt, was darin steht, und der Überstand rückt
 *   an den Rand.
 * - Bei zwei Spalten gilt dasselbe seitlich: rechts neben dem schmalen Streifen rückt es nach links.
 *
 * Hier wird nur gerechnet (RGBA-Daten); gezeichnet wird in der App (`rolleSpeichern.ts`).
 */
import type { Rechteck, Streifen } from './rollenAbbildung';
import { strichGruppen, type StrichBild } from './strichGruppen';

export interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
type Rahmen = Block;

/** Diese Bildpunkte rücken um `dx`/`dy`. */
export interface Umzug {
  rechtecke: Rechteck[];
  dx: number;
  dy: number;
}

/** So weit (mm) darf etwas über einen Block ragen, ohne zu rücken – das Umrechnen auf A4 und zurück verwischt den Rand. */
const SPIEL = 0.4;
/** So weit (mm) innerhalb des Rands kommt an, was rückt. */
const INNEN = 0.5;

/**
 * Die Blöcke der Rolle, von oben nach unten, in mm mal `jeMm`: aneinanderstoßende Kerne sind einer – sonst wäre der
 * „nächste Kern“ oft nur der schmale Abstand hinter einem Teil. `hoehe` = Höhe der Rolle in derselben Einheit.
 */
export function bloecke(liste: readonly Streifen[], hoehe: number, jeMm = 1): Block[] {
  const out: Block[] = [];
  const kerne = liste
    .filter((s) => s.art === 'kern' && s.quelle.h > 0)
    .sort((a, b) => a.ziel.y - b.ziel.y);
  for (const s of kerne) {
    const y1 = Math.min(hoehe / jeMm, s.ziel.y + s.quelle.h);
    if (y1 <= s.ziel.y) continue;
    const x1 = s.ziel.x + s.quelle.w;
    const davor = out.find(
      (b) =>
        Math.abs(b.y1 - s.ziel.y) < 0.01 &&
        Math.abs(b.x0 - s.ziel.x) < 0.01 &&
        Math.abs(b.x1 - x1) < 0.01,
    );
    if (davor) davor.y1 = y1;
    else out.push({ x0: s.ziel.x, y0: s.ziel.y, x1, y1 });
  }
  return out.map((b) => ({ x0: b.x0 * jeMm, y0: b.y0 * jeMm, x1: b.x1 * jeMm, y1: b.y1 * jeMm }));
}

/**
 * **Darf das Lasso hier ablegen?** (#615, alles in mm) Überall auf der Rolle, wo das Speichern höchstens nach oben oder
 * unten rückt. Seitlich neben dem schmalen Streifen bei zwei Spalten nicht: Dort spränge es quer übers Blatt.
 */
export function lassoAblegbar(b: readonly Block[], r: Rechteck, hoehe: number): boolean {
  if (r.y < 0 || r.y + r.h > hoehe) return false;
  const abstand = (k: Block) => Math.max(0, k.y0 - (r.y + r.h), r.y - k.y1);
  const naechster = Math.min(...b.map(abstand));
  const gemeint = b.filter((k) => abstand(k) === naechster);
  return gemeint.length > 0 && gemeint.every((k) => r.x >= k.x0 && r.x + r.w <= k.x1);
}

/** Die Blöcke samt Spiel, auf ganze Bildpunkte. */
function mitSpiel(b: readonly Block[], mm: number, breite: number, hoehe: number): Block[] {
  const s = Math.max(2, SPIEL * mm);
  return b.map((k) => ({
    x0: Math.max(0, Math.floor(k.x0 - s)),
    y0: Math.max(0, Math.floor(k.y0 - s)),
    x1: Math.min(breite, Math.ceil(k.x1 + s)),
    y1: Math.min(hoehe, Math.ceil(k.y1 + s)),
  }));
}

/** Das Raster aus allen Kanten der Blöcke: Jedes Feld liegt ganz in einem Block oder ganz daneben. */
function raster(
  b: readonly Block[],
  breite: number,
  hoehe: number,
): { xs: number[]; ys: number[] } {
  const kanten = (w: number[]) => [...new Set(w)].sort((a, c) => a - c);
  return {
    xs: kanten([0, breite, ...b.flatMap((k) => [k.x0, k.x1])]),
    ys: kanten([0, hoehe, ...b.flatMap((k) => [k.y0, k.y1])]),
  };
}

const blockBei = (b: readonly Block[], x: number, y: number) =>
  b.findIndex((k) => x >= k.x0 && x < k.x1 && y >= k.y0 && y < k.y1);

/** Alles, was in keinem Block liegt (Bildpunkte) – steht dort nichts, ist beim Speichern nichts zu rücken. */
export function nebenBloecken(
  b: readonly Block[],
  mm: number,
  breite: number,
  hoehe: number,
): Rechteck[] {
  const gross = mitSpiel(b, mm, breite, hoehe);
  const { xs, ys } = raster(gross, breite, hoehe);
  const out: Rechteck[] = [];
  for (let j = 0; j + 1 < ys.length; j++)
    for (let i = 0; i + 1 < xs.length; i++)
      if (blockBei(gross, xs[i], ys[j]) < 0)
        out.push({ x: xs[i], y: ys[j], w: xs[i + 1] - xs[i], h: ys[j + 1] - ys[j] });
  return out;
}

/** Was von einer Gruppe in einem Feld des Rasters steht. */
interface Teil {
  /** Nummer des Blocks, −1 = daneben. */
  block: number;
  feld: string;
  rechtecke: Rechteck[];
  /** Wo wirklich Farbe steht – die Zellen aus `strichGruppen` sind gröber, damit rückte es jedes Mal ein Stück weiter. */
  rahmen: Rahmen;
}

const vereint = (r: readonly Rahmen[]): Rahmen => ({
  x0: Math.min(...r.map((q) => q.x0)),
  y0: Math.min(...r.map((q) => q.y0)),
  x1: Math.max(...r.map((q) => q.x1)),
  y1: Math.max(...r.map((q) => q.y1)),
});

function farbRahmen(bild: StrichBild, r: Rechteck): Rahmen | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++)
      if (bild.data[(y * bild.width + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

/** Nur diese Rechtecke des Bilds, als eigenes kleines Bild ab (`x`, `y`) – im selben Zellen-Raster wie `strichGruppen`. */
function ausschnitt(bild: StrichBild, rechtecke: readonly Rechteck[], zelle: number) {
  const g = vereint(rechtecke.map((r) => ({ x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h })));
  g.x0 -= g.x0 % zelle;
  g.y0 -= g.y0 % zelle;
  const width = g.x1 - g.x0;
  const data = new Uint8ClampedArray(width * (g.y1 - g.y0) * 4);
  for (const r of rechtecke)
    for (let y = r.y; y < r.y + r.h; y++) {
      const von = (y * bild.width + r.x) * 4;
      data.set(bild.data.subarray(von, von + r.w * 4), ((y - g.y0) * width + r.x - g.x0) * 4);
    }
  return { x: g.x0, y: g.y0, bild: { width, height: g.y1 - g.y0, data } };
}

/** Der kürzeste Weg ganz in einen dieser Blöcke – erst nach der Höhe, dann seitlich (wie `rolleNachA4` für Texte). */
function wegIn(r: Rahmen, ziele: readonly Block[], innen: number, breite: number) {
  let best: { dx: number; dy: number } | null = null;
  const kosten = (w: { dx: number; dy: number }) => Math.abs(w.dy) * 10_000 + Math.abs(w.dx);
  for (const k of ziele) {
    // Am Seitenrand kein Abstand – ein Strich über die ganze Breite passte sonst nirgends.
    const x0 = Math.ceil(k.x0 > 0 ? k.x0 + innen : 0);
    const x1 = Math.floor(k.x1 < breite - 1 ? k.x1 - innen : breite);
    const y0 = Math.ceil(k.y0 > 0 ? k.y0 + innen : 0);
    const y1 = Math.floor(k.y1 - innen);
    if (r.x1 - r.x0 > x1 - x0 || r.y1 - r.y0 > y1 - y0) continue;
    const klemme = (von: number, bis: number, lo: number, hi: number) =>
      von < lo ? lo - von : bis > hi ? hi - bis : 0;
    const w = { dx: klemme(r.x0, r.x1, x0, x1), dy: klemme(r.y0, r.y1, y0, y1) };
    if (!best || kosten(w) < kosten(best)) best = w;
  }
  return best;
}

/**
 * **Was beim Speichern rücken muss.** `bild` ist die Rolle, `b` ihre Blöcke in Bildpunkten, `mm` die Bildpunkte je mm.
 * Leer = alles steht in Blöcken.
 */
export function stricheAusDerLuft(bild: StrichBild, b: readonly Block[], mm: number): Umzug[] {
  if (b.length === 0) return [];
  const gross = mitSpiel(b, mm, bild.width, bild.height);
  const { xs, ys } = raster(gross, bild.width, bild.height);
  const innen = INNEN * mm;
  const out: Umzug[] = [];

  const zerlegt = (rechtecke: readonly Rechteck[]): Teil[] => {
    const felder = new Map<string, Teil>();
    const stuecke = (von: number, bis: number, kanten: number[]) => {
      const s = [von, ...kanten.filter((k) => k > von && k < bis), bis];
      return s.slice(1).map((e, i) => [s[i], e] as const);
    };
    for (const r of rechtecke)
      for (const [y0, y1] of stuecke(r.y, r.y + r.h, ys))
        for (const [x0, x1] of stuecke(r.x, r.x + r.w, xs)) {
          const q = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
          const farbe = farbRahmen(bild, q);
          if (!farbe) continue;
          const feld = `${xs.filter((k) => k <= x0).length}/${ys.filter((k) => k <= y0).length}`;
          const t = felder.get(feld);
          if (t) {
            t.rechtecke.push(q);
            t.rahmen = vereint([t.rahmen, farbe]);
          } else
            felder.set(feld, {
              block: blockBei(gross, x0, y0),
              feld,
              rechtecke: [q],
              rahmen: farbe,
            });
        }
    return [...felder.values()];
  };
  const rechteckeVon = (teile: readonly Teil[]) => teile.flatMap((t) => t.rechtecke);
  const bloeckeVon = (teile: readonly Teil[]) =>
    [...new Set(teile.filter((t) => t.block >= 0).map((t) => t.block))].map((i) => b[i]);

  /** Als Ganzes in einen der Blöcke rücken; `false`, wenn es in keinen passt. */
  const ganz = (teile: readonly Teil[], ziele: readonly Block[]): boolean => {
    const w = wegIn(vereint(teile.map((t) => t.rahmen)), ziele, innen, bild.width);
    if (w) out.push({ rechtecke: rechteckeVon(teile), ...w });
    return !!w;
  };
  /** Was in Blöcken steht, bleibt; der Überstand rückt Feld für Feld – bei `quer` entfällt er zwischen zwei Blöcken. */
  const nurUeberstand = (teile: readonly Teil[], quer: boolean) => {
    const beruehrt = bloeckeVon(teile);
    for (const t of teile) {
      if (t.block >= 0) continue;
      const mitte = (t.rahmen.x0 + t.rahmen.x1) / 2;
      const daneben = beruehrt.filter((k) => mitte >= k.x0 && mitte <= k.x1);
      const dazwischen =
        daneben.some((k) => k.y1 <= t.rahmen.y0 + innen) &&
        daneben.some((k) => k.y0 >= t.rahmen.y1 - innen);
      if (quer && dazwischen) continue;
      if (ganz([t], beruehrt) || ganz([t], b)) continue;
      // Passt nirgends (kommt kaum vor): bündig in den größten Block, lieber am Rand beschnitten als weg.
      const groesster = [...b].sort((p, q) => q.y1 - q.y0 - (p.y1 - p.y0))[0];
      out.push({
        rechtecke: t.rechtecke,
        dx: Math.round(groesster.x0) - t.rahmen.x0,
        dy: Math.round(groesster.y0) - t.rahmen.y0,
      });
    }
  };
  const gruppen = (rechtecke: readonly Rechteck[], abstand: number): Rechteck[][] => {
    const a = ausschnitt(bild, rechtecke, Math.max(1, Math.round(mm)));
    return strichGruppen(a.bild, mm, abstand).map((g) =>
      g.rechtecke.map((r) => ({ ...r, x: r.x + a.x, y: r.y + a.y })),
    );
  };

  /** Was frei in der Luft steht, je Feld – es rückt gemeinsam. */
  const frei = new Map<string, Teil>();
  const gruppe = (teile: readonly Teil[], fein: boolean) => {
    const beruehrt = bloeckeVon(teile);
    const draussen = teile.filter((t) => t.block < 0);
    if (draussen.length === 0) return;
    if (beruehrt.length === 0) {
      if (teile.length > 1) {
        if (!ganz(teile, b)) nurUeberstand(teile, false);
        return;
      }
      const [t] = teile;
      const da = frei.get(t.feld);
      frei.set(
        t.feld,
        da
          ? {
              ...da,
              rechtecke: [...da.rechtecke, ...t.rechtecke],
              rahmen: vereint([da.rahmen, t.rahmen]),
            }
          : t,
      );
      return;
    }
    if (beruehrt.length === 1) {
      if (!ganz(teile, beruehrt)) nurUeberstand(teile, false);
      return;
    }
    if (!fein) {
      // Zwei Blöcke berührt: Hängt es wirklich zusammen, oder stehen nur mehrere Striche nah beieinander?
      const einzeln = gruppen(rechteckeVon(teile), 1).map(zerlegt);
      const rest: Rechteck[] = [];
      for (const e of einzeln) {
        if (bloeckeVon(e).length > 1) gruppe(e, true);
        else if (e.some((t) => t.block < 0)) rest.push(...rechteckeVon(e));
      }
      if (rest.length > 0) for (const g of gruppen(rest, 2)) gruppe(zerlegt(g), true);
      return;
    }
    const hoch = (t: readonly Teil[]) => t.reduce((s, q) => s + q.rahmen.y1 - q.rahmen.y0, 0);
    if (hoch(draussen) * 2 > hoch(teile) && ganz(teile, beruehrt)) return;
    nurUeberstand(teile, true);
  };

  for (const g of strichGruppen(bild, mm)) {
    const { x0, y0, x1, y1 } = g.rahmen;
    if (gross.some((k) => x0 >= k.x0 && x1 <= k.x1 && y0 >= k.y0 && y1 <= k.y1)) continue;
    gruppe(zerlegt(g.rechtecke), false);
  }
  for (const t of frei.values()) if (!ganz([t], b)) nurUeberstand([t], false);
  return out;
}

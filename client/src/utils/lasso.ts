/**
 * **Lasso-Rechnung** (#615): einkreisen, verschieben, vergrößern. Alles in **Anteilen der Fläche** (0..1) –
 * so gilt dieselbe Rechnung für eine A4-Seite und für die lange Rolle, egal wie scharf gezeichnet.
 */

export interface Punkt {
  x: number;
  y: number;
}

export interface Rahmen {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Verschiebung und Vergrößerung einer Auswahl (Anker: linke obere Ecke des Rahmens). */
export interface Verwandlung {
  dx: number;
  dy: number;
  s: number;
}

export const OHNE: Verwandlung = { dx: 0, dy: 0, s: 1 };

/** Kleiner als ein Fünftel und größer als das Vierfache wird es nicht – sonst verliert man es. */
export const MASSSTAB = { min: 0.2, max: 4 };

/** Liegt der Punkt in der Lasso-Form? (Strahl-Verfahren; die Form schließt sich selbst.) */
export function imLasso(p: Punkt, form: Punkt[]): boolean {
  let innen = false;
  for (let i = 0, j = form.length - 1; i < form.length; j = i++) {
    const a = form[i];
    const b = form[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      innen = !innen;
    }
  }
  return innen;
}

/** Der umschließende Rahmen der Form, auf die Fläche begrenzt. */
export function rahmenUm(form: Punkt[]): Rahmen {
  const xs = form.map((p) => Math.min(1, Math.max(0, p.x)));
  const ys = form.map((p) => Math.min(1, Math.max(0, p.y)));
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Wo der Rahmen nach der Verwandlung steht. */
export function verwandelterRahmen(r: Rahmen, v: Verwandlung): Rahmen {
  return { x: r.x + v.dx, y: r.y + v.dy, w: r.w * v.s, h: r.h * v.s };
}

/**
 * Ein Rechteck INNERHALB des Auswahl-Rahmens nach der Verwandlung – verschoben und vergrößert mit dem Rahmen (wie
 * `verwandelterPunkt`). So wandert die Fläche mit, auf der wirklich Striche stehen.
 */
export function innenVerwandelt(innen: Rahmen, r: Rahmen, v: Verwandlung): Rahmen {
  const a = verwandelterPunkt({ x: innen.x, y: innen.y }, r, v);
  return { x: a.x, y: a.y, w: innen.w * v.s, h: innen.h * v.s };
}

/**
 * Wo auf einer Leinwand wirklich etwas steht (Bildpunkte mit Deckkraft) – `null`, wenn sie leer ist. Das Lasso prüft
 * beim Ablegen nur diese Fläche, nicht den Rahmen der gezogenen Form: Dessen leerer Rand ragte oft in die Luft
 * zwischen zwei Teilen, obwohl der Strich ganz im Teil stand (Alwin, 22.12.2026).
 */
export function inhaltRahmen(
  c: HTMLCanvasElement,
): { x: number; y: number; w: number; h: number } | null {
  const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
  if (!d) return null;
  let x0 = c.width;
  let y0 = c.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (d[(y * c.width + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Wohin der Hinweis „Hier wird nichts gespeichert“ gehört: weg von der gesperrten Stelle, damit er nicht genau dort
 * steht, wo man hinschieben will (Alwin, 22.12.2026). Ragt die Auswahl oben hinaus (Luft zwischen zwei Teilen, Kopf),
 * ist die obere Hälfte gesperrt und die untere frei → Hinweis unter den Rahmen. Sonst darüber, wie bisher. Ganz oben
 * an der Ebene ist über dem Rahmen kein Platz → ebenfalls darunter.
 */
export function hinweisUnten(z: Rahmen, ablegbar: (z: Rahmen) => boolean): boolean {
  if (z.y <= 0) return true;
  const halb = z.h / 2;
  return !ablegbar({ ...z, h: halb }) && ablegbar({ ...z, y: z.y + halb, h: halb });
}

/** Der kleinste Rahmen um mehrere Rechtecke. */
export function umschliessend(teile: Rahmen[]): Rahmen {
  const x = Math.min(...teile.map((t) => t.x));
  const y = Math.min(...teile.map((t) => t.y));
  return {
    x,
    y,
    w: Math.max(...teile.map((t) => t.x + t.w)) - x,
    h: Math.max(...teile.map((t) => t.y + t.h)) - y,
  };
}

/** So weit liegt eine Kopie neben dem Original – Anteil der Seitenbreite, in beide Richtungen gleich viel. */
export const KOPIE_VERSATZ = 0.04;

/**
 * **Wo die Kopie einer Auswahl liegt** (LM1): schräg rechts unten neben dem Original. Ragte sie dort über den Rand oder
 * läge sie, wo nichts gespeichert wird (`ablegbar`, Rolle), weicht sie aus: rechts oben, links unten, links oben,
 * dann nur seitlich. Passt nichts, bleibt es bei rechts unten – dann sagt der Hinweis beim Ablegen, was zu tun ist.
 *
 * `inhalt` = wo das Original jetzt steht, `seitenVerhaeltnis` = Breite/Höhe der Fläche: Der Versatz ist nach unten so
 * weit wie nach rechts, auch auf der langen Rolle (dort wäre ein fester Anteil der Höhe ein halber Bildschirm).
 */
export function kopieVersatz(
  inhalt: Rahmen,
  seitenVerhaeltnis: number,
  ablegbar: (dx: number, dy: number) => boolean = () => true,
): { dx: number; dy: number } {
  const x = KOPIE_VERSATZ;
  const y = KOPIE_VERSATZ * seitenVerhaeltnis;
  const stellen = [
    { dx: x, dy: y },
    { dx: x, dy: -y },
    { dx: -x, dy: y },
    { dx: -x, dy: -y },
    { dx: x, dy: 0 },
    { dx: -x, dy: 0 },
  ];
  const aufDerSeite = ({ dx, dy }: { dx: number; dy: number }) =>
    inhalt.x + dx >= 0 &&
    inhalt.y + dy >= 0 &&
    inhalt.x + inhalt.w + dx <= 1 &&
    inhalt.y + inhalt.h + dy <= 1;
  const erlaubt = stellen.filter((s) => ablegbar(s.dx, s.dy));
  return erlaubt.find(aufDerSeite) ?? erlaubt[0] ?? stellen[0];
}

/** Ein Punkt der Auswahl nach der Verwandlung (relativ zur linken oberen Ecke vergrößert). */
export function verwandelterPunkt(p: Punkt, r: Rahmen, v: Verwandlung): Punkt {
  return { x: r.x + v.dx + (p.x - r.x) * v.s, y: r.y + v.dy + (p.y - r.y) * v.s };
}

/**
 * Ziehen am Griff (rechte untere Ecke): neuer Maßstab aus der Breite. Gleichmäßig in beide Richtungen –
 * ein verzogenes Notenzeichen hilft niemandem. `seitenVerhaeltnis` = Breite/Höhe der Fläche in Bildpunkten;
 * gezogen wird in Anteilen, also in x und y verschieden großen Einheiten.
 */
export function massstabAusZiehen(
  r: Rahmen,
  start: Verwandlung,
  zugX: number,
  zugY: number,
  seitenVerhaeltnis: number,
): number {
  // Den längeren Zug nehmen – in gleichen Einheiten (Anteile der Breite).
  const breite = r.w * start.s;
  const hoeheInBreite = (r.h * start.s) / seitenVerhaeltnis;
  const zuX = breite > 0 ? (breite + zugX) / breite : 1;
  const zuY = hoeheInBreite > 0 ? (hoeheInBreite + zugY / seitenVerhaeltnis) / hoeheInBreite : 1;
  const faktor = Math.abs(zuX - 1) >= Math.abs(zuY - 1) ? zuX : zuY;
  return Math.min(MASSSTAB.max, Math.max(MASSSTAB.min, start.s * faktor));
}

/** Liegt der Punkt im (verwandelten) Rahmen – mit etwas Spielraum für den Finger? */
export function imRahmen(p: Punkt, r: Rahmen, spiel = 0.01): boolean {
  return (
    p.x >= r.x - spiel && p.x <= r.x + r.w + spiel && p.y >= r.y - spiel && p.y <= r.y + r.h + spiel
  );
}

/** Der Rahmen der Form in ganzen Bildpunkten einer Fläche `w`×`h` (mindestens 1×1). */
export function pixelRahmen(
  form: Punkt[],
  w: number,
  h: number,
): { x: number; y: number; w: number; h: number } {
  const r = rahmenUm(form);
  const x = Math.floor(r.x * w);
  const y = Math.floor(r.y * h);
  return {
    x,
    y,
    w: Math.max(1, Math.ceil((r.x + r.w) * w) - x),
    h: Math.max(1, Math.ceil((r.y + r.h) * h) - y),
  };
}

/** Die Form als Zeichenpfad in Bildpunkten, verschoben um (`dx`, `dy`) – z. B. relativ zu ihrem Rahmen. */
export function lassoPfad(form: Punkt[], w: number, h: number, dx = 0, dy = 0): Path2D {
  const p = new Path2D();
  form.forEach((q, i) =>
    i ? p.lineTo(q.x * w - dx, q.y * h - dy) : p.moveTo(q.x * w - dx, q.y * h - dy),
  );
  p.closePath();
  return p;
}

/** Steht auf der Leinwand irgendein sichtbarer Bildpunkt? */
export function hatInhalt(c: HTMLCanvasElement): boolean {
  const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
  if (!d) return false;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
  return false;
}

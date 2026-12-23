/**
 * **Die Striche eines Lieds im aktuellen Satz** (OSN N7b – der „Leser“ aus dem Vorschlag „N7“, Regel 1).
 *
 * Gespeichert sind die Striche als ein Bild je A4-Seite, jede mit der Lage, in der sie gemalt wurde. Steht das Lied
 * jetzt anders (A−/A+, Spalten, Ablauf …), rechnet `stricheImSatz` aus ALLEN gespeicherten Seiten seiner eigenen Ebene,
 * was jetzt auf welcher Seite steht: Strichgruppen wandern mit ihrem Teil (`stricheUmsetzen`), auch auf eine andere
 * Seite; was keinen Platz hat, bleibt stehen (`umzugsPlan`). Das Ergebnis ist zugleich die Anzeige UND das, was der
 * Umzug beim ersten Schreiben speichert (`stricheSchreiben` → `umzugVormerken`) – beides aus EINER Rechnung, damit
 * gespeichert wird, was zu sehen war.
 *
 * Gelesen wird nur; geschrieben wird erst beim ersten Strich (Regel 2). Stimmt die Lage aller Seiten (oder haben sie
 * keine), liefert er `null` – dann gilt, was gespeichert ist, Bildpunkt für Bildpunkt wie bisher.
 */
import type { StrichLage } from '@shared/types/index';
import type { Satzplan } from '@ui/lied/rollenAbbildung';
import { stricheUmsetzen, type StrichQuelle } from '@ui/lied/strichGruppen';
import { satzAusLage, strichLageAus } from '@ui/lied/strichLage';
import { umzugsPlan } from '@ui/lied/strichUmzug';
import { strichLageLesen, type UmzugSeite } from '../services/annotations';
import { PAGE_W } from '@ui/lied/blattMasse';
import { bildLaden } from './rolleSpeichern';

/** Wohin die Striche eines Lieds sollen: der Präfix seiner eigenen Ebene (`<präfix><seite>`) und der jetzige Satz. */
export interface StrichZiel {
  praefix: string;
  satz: Satzplan;
  lage: string;
}

/** Die Seiten, unter denen in einer Ebene Striche gespeichert sind – gefunden am Präfix, nicht an der Seitenzahl. */
export function strichSeitenDer(
  praefix: string,
  schluessel: Iterable<string>,
): { seite: number; key: string }[] {
  const out: { seite: number; key: string }[] = [];
  for (const k of schluessel) {
    if (!k.startsWith(praefix)) continue;
    const m = /^(\d+)$/.exec(k.slice(praefix.length));
    if (m) out.push({ seite: Number(m[1]), key: k });
  }
  return out.sort((a, b) => a.seite - b.seite);
}

function alleSchluessel(): string[] {
  const out: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k) out.push(k);
  }
  return out;
}

/** Muss dieses Lied überhaupt umgerechnet werden? Nur wenn eine Seite eine gültige, andere Lage hat. */
export function mussUmrechnen(lagen: readonly (StrichLage | null)[], lage: string): boolean {
  return lagen.some((l) => l != null && l.lage !== lage);
}

/**
 * **Was jetzt auf den Seiten steht** – nur die Seiten, die sich ändern, samt dem Bild und der Lage, unter denen der
 * Umzug sie speichert. `null` = nichts zu tun. Wirft nie: Ein Bild, das sich nicht laden lässt, zählt als leer – ist
 * irgendeins kaputt, bleibt lieber alles, wie es ist (`null`), statt beim Umzug eine Seite zu leeren.
 */
export async function stricheImSatz(ziel: StrichZiel): Promise<UmzugSeite[] | null> {
  const seiten = strichSeitenDer(ziel.praefix, alleSchluessel());
  const lagen = seiten.map((s) => strichLageLesen(s.key));
  if (!mussUmrechnen(lagen, ziel.lage)) return null;
  const bilder = await Promise.all(seiten.map((s) => bildLaden(localStorage.getItem(s.key))));
  if (bilder.some((b) => !b)) return null;
  const breite = bilder[0]!.naturalWidth;
  const hoehe = bilder[0]!.naturalHeight;
  if (!breite || !hoehe || bilder.some((b) => b!.naturalWidth !== breite)) return null;

  const quellen: StrichQuelle[] = [];
  const leinwaende = new Map<number, HTMLCanvasElement>();
  seiten.forEach((s, i) => {
    const c = document.createElement('canvas');
    c.width = breite;
    c.height = hoehe;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bilder[i]!, 0, 0);
    leinwaende.set(s.seite, c);
    quellen.push({ seite: s.seite, bild: ctx.getImageData(0, 0, breite, hoehe), lage: lagen[i] });
  });

  const mm = breite / PAGE_W;
  const plan = umzugsPlan(
    stricheUmsetzen(quellen, ziel.satz, ziel.lage),
    seiten.map((s, i) => ({ seite: s.seite, lage: lagen[i] })),
    ziel.satz.seiten,
  );
  return plan.map((p) => {
    const key = ziel.praefix + p.seite;
    if (!p.teile.length) return { key, bild: null, lage: null };
    const c = document.createElement('canvas');
    c.width = breite;
    c.height = hoehe;
    const ctx = c.getContext('2d')!;
    for (const t of p.teile) {
      const von = leinwaende.get(t.von);
      if (!von) continue;
      const dx = Math.round(t.dx * mm);
      const dy = Math.round(t.dy * mm);
      const k = t.skala ?? 1;
      const um = t.um ?? { x: 0, y: 0 };
      // Um die Mitte der Gruppe vergrößern; Kanten gerundet, damit zwischen Rechtecken keine Fugen bleiben.
      const nx = (x: number) => Math.round(um.x + (x - um.x) * k) + dx;
      const ny = (y: number) => Math.round(um.y + (y - um.y) * k) + dy;
      for (const r of t.rechtecke) {
        const x0 = nx(r.x);
        const y0 = ny(r.y);
        ctx.drawImage(von, r.x, r.y, r.w, r.h, x0, y0, nx(r.x + r.w) - x0, ny(r.y + r.h) - y0);
      }
    }
    const bild = c.toDataURL('image/png', 0.7);
    const lage =
      p.lage === 'neu'
        ? strichLageAus(ziel.satz, ziel.lage, bild)
        : p.lage
          ? strichLageAus(satzAusLage(p.lage), p.lage.lage, bild)
          : null;
    return { key, bild, lage };
  });
}

/**
 * **In welchem Satz die Striche einer Seite gemalt wurden** (OSN N7 – „Striche am Teil“, Alwin 23.12.2026).
 *
 * Die Striche einer A4-Seite sind ein Bild. Um sie in einem anderen Satz (A−/A+, Spalten, Ablauf, OS4-Größen) an ihren
 * Teil zu setzen, braucht es den Satz, in dem sie gemalt wurden – der Lage-Stempel allein lässt sich nicht
 * zurückrechnen. Deshalb speichert jede Seite neben dem Bild eine `StrichLage`: Stempel, den nötigen Teil des
 * Satzplans und einen Fingerabdruck des Bildes.
 *
 * Bild und Lage gleichen getrennt ab (eigene Felder, in der Erweiterung sogar eigene Dateien), und ältere App-Stände
 * schreiben das Bild, ohne die Lage anzufassen. Eine Lage gilt deshalb NUR, wenn ihr Abdruck zum Bild passt
 * (`lageFuerBild`) – sonst ist die Seite Altbestand und ihre Striche bleiben, wo sie sind. Lieber nicht verschieben als
 * falsch verschieben.
 */
import type { StrichLage, StrichSatz } from '@shared/types/index';
import type { Satzplan } from './rollenAbbildung';

/**
 * Kurzer Fingerabdruck eines Strich-Bildes (PNG-DataURL). Gerechnet über den base64-Teil – die Personen-Ablage gibt
 * die Bytes unverändert zurück (`bytesAusDataUrl`), der Teil bleibt also gleich, auch wenn der Kopf anders lautete.
 * Kein Schutz gegen Absicht, nur gegen „Bild und Lage passen nicht zusammen“ (cyrb53, 53 Bit).
 */
export function strichAbdruck(bild: string): string {
  const komma = bild.indexOf(',');
  const s = komma >= 0 ? bild.slice(komma + 1) : bild;
  let h1 = 0xdeadbeef ^ s.length;
  let h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Nur der Teil des Satzplans, den das Umsetzen braucht (ohne Rollen-Angaben, ohne Weiterschalt-Punkte). */
export function strichSatzAus(satz: Satzplan): StrichSatz {
  return {
    stuecke: satz.stuecke.map((s) => ({
      teil: s.teil,
      original: s.original,
      vorkommen: s.vorkommen,
      seite: s.seite,
      spalte: s.spalte,
      x: s.x,
      y0: s.y0,
      y1: s.y1,
      imTeil: s.imTeil,
    })),
    kopfEnde: satz.kopfEnde,
    spalten: satz.spalten,
    seiten: satz.seiten,
    ...(satz.strichZeilen ? { strichZeilen: satz.strichZeilen.map((z) => ({ ...z })) } : {}),
  };
}

/** Die Lage für ein Bild, das gerade im Satz `satz` (Stempel `lage`) gezeichnet steht. */
export function strichLageAus(satz: Satzplan, lage: string, bild: string): StrichLage {
  return { lage, satz: strichSatzAus(satz), abdruck: strichAbdruck(bild) };
}

/** Der Satzplan aus einer gespeicherten Lage – für `textZuAnker`/`ankerZuText`. */
export function satzAusLage(l: StrichLage): Satzplan {
  return { ...l.satz, weiterschalten: [] };
}

/**
 * Die Lage, die für dieses Bild gilt – `null`, wenn es keine gibt oder sie zu einem anderen Bild gehört (Altbestand).
 * Prüft auch die Form: Ein kaputter Eintrag im Gerät darf nichts verschieben.
 */
export function lageFuerBild(
  lage: StrichLage | null | undefined,
  bild: string | null,
): StrichLage | null {
  if (!lage || !bild) return null;
  if (typeof lage.lage !== 'string' || typeof lage.abdruck !== 'string') return null;
  if (!lage.satz || !Array.isArray(lage.satz.stuecke)) return null;
  return lage.abdruck === strichAbdruck(bild) ? lage : null;
}

import { mitB, shiftKey } from '@shared/lieder/transpose';

/**
 * **Wo ein Blatt seine Akkorde mit b schreibt.** Drei Tonarten können auf einem Blatt nebeneinander stehen, jede mit
 * eigener Schreibweise: die gegriffene (mit Kapo), die klingende („Akkord ohne Kapo“) und die eines eigens
 * transponierten Teils. Genannt wird je Akkord-Art der Versatz des Teils (`0` = nicht eigens verschoben), bei dem
 * mit b geschrieben wird; was fehlt, steht mit Kreuz da.
 *
 * Als Angabe in den Optionen statt still in `chordPdf` gerechnet, weil andere Namen andere Breiten haben: So zählt sie
 * im Lage-Stempel (`SETZT_DEN_SATZ`), und verankerte Notizen und Striche rechnen sich neu.
 */
export interface MitB {
  griff?: number[];
  kling?: number[];
}

/**
 * Die Schreibweise zu einer klingenden Tonart. `undefined`, wenn nichts mit b geschrieben wird – nie ein leeres Objekt:
 * Der Lage-Stempel zählt jeden gesetzten Wert, und Blätter, an denen sich nichts ändert, sollen ihren behalten.
 * Akkorde mit Versatz 0 bleiben, wie sie in der Datei stehen – auch dafür gibt es keine Angabe.
 */
export function schreibweiseFuer(
  klingend: string,
  {
    semitones,
    kapo = 0,
    teile = {},
    klingt = false,
  }: {
    /** Versatz der gegriffenen Akkorde – der Kapo ist abgezogen (`ChordPdfOptions.semitones`). */
    semitones: number;
    kapo?: number;
    /** Versatz je Teil (`sectionSemitones`). */
    teile?: Record<number, number>;
    /** Steht der klingende Akkord auf dem Blatt? */
    klingt?: boolean;
  },
): MitB | undefined {
  const stufen = [...new Set([0, ...Object.values(teile)])].sort((a, b) => a - b);
  const griff = stufen.filter((v) => semitones + v !== 0 && mitB(shiftKey(klingend, v - kapo)));
  const kling = klingt
    ? stufen.filter((v) => semitones + kapo + v !== 0 && mitB(shiftKey(klingend, v)))
    : [];
  if (!griff.length && !kling.length) return undefined;
  return { ...(griff.length ? { griff } : {}), ...(kling.length ? { kling } : {}) };
}

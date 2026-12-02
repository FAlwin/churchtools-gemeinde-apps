import { useEffect, useRef, useState } from 'react';
import { vorfahren } from '@shared/organigramm/stellen';

/** Wie lange eine Stelle nach dem Sprung hervorgehoben ist. */
export const BLINK_MS = 2000;

/** Ein Sprung: Die Nummer zählt hoch, damit auch ein zweiter Sprung zur selben Stelle den Blick neu rückt. */
export interface Ziel {
  /** Pfad der Stelle im Baum. */
  schluessel: string;
  nr: number;
}

/**
 * **„Dorthin“ und „zurück“** (O10-2, #1250): Zur anderen Stelle einer Gruppe springen – alle Vorfahren aufklappen (was
 * schon aufgeklappt war, bleibt), in den Reiter Organigramm wechseln, die Stelle in den Blick bringen und kurz blinken
 * lassen – und von dort mit einem Knopf zur Ausgangsstelle zurück. Der Blick selbst (Scrollen in der Liste, Verschieben im
 * Diagramm) steht in `Organigramm.tsx` und `Diagramm.tsx`; hier nur, was gilt: das Ziel, solange es blinkt, und die
 * Stelle, zu der „zurück“ führt.
 */
export function useSprung({
  offen,
  aufklappen,
  zumOrganigramm,
}: {
  /** Was gerade aufgeklappt ist. */
  offen: ReadonlySet<string>;
  /** Die Wahl des Aufgeklappten setzen (nicht die der Suche – dort springt man nicht). */
  aufklappen: (neu: Set<string>) => void;
  /** In den Reiter Organigramm wechseln, falls man woanders ist. */
  zumOrganigramm: () => void;
}) {
  const [ziel, setZiel] = useState<Ziel | null>(null);
  const [zurueck, setZurueck] = useState<string | null>(null);
  // Zählt weiter, auch wenn das Ziel zwischendurch `null` war – sonst hielte der Diagramm-Blick den zweiten Sprung für den ersten.
  const zaehler = useRef(0);

  // Das Blinken endet von selbst; ein neuer Sprung setzt die Zeit neu.
  useEffect(() => {
    if (!ziel) return;
    const nr = ziel.nr;
    const t = setTimeout(() => setZiel((z) => (z?.nr === nr ? null : z)), BLINK_MS);
    return () => clearTimeout(t);
  }, [ziel]);

  const hin = (pfad: string) => {
    aufklappen(new Set([...offen, ...vorfahren(pfad)]));
    zumOrganigramm();
    zaehler.current += 1;
    setZiel({ schluessel: pfad, nr: zaehler.current });
  };

  return {
    ziel,
    /** Die Stelle, zu der „zurück“ führt – `null`, wenn es keinen Knopf gibt. */
    zurueck,
    /** Zur Stelle `pfad`; `von` ist die Stelle, von der aus man gesprungen ist (`null` = kein „zurück“). */
    springen: (pfad: string, von: string | null) => {
      hin(pfad);
      setZurueck(von);
    },
    zurueckSpringen: () => {
      if (zurueck === null) return;
      hin(zurueck);
      setZurueck(null);
    },
    zurueckAus: () => setZurueck(null),
  };
}

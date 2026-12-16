import { useState } from 'react';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';

/**
 * **Die EINE Gruppenwahl der Einstellungen** (EO-1): Verfügbarkeit fragen, Erinnerungen per Mail und Zauberstab gelten je
 * Dienstgruppe – früher hatten Erinnerungen und Zauberstab je eine eigene Wahl samt eigener Rückfrage, man konnte oben Technik
 * und unten Musik sehen. Jetzt gilt sie für alle drei; die Hooks (`useErinnerungsplan`, `useZauberRegeln`) bekommen die Gruppe
 * von hier.
 *
 * `waehle(id, ungespeichert, verwerfen)`: Hat einer der drei Bereiche Ungespeichertes (`ungespeichert`, das weiß der Aufrufer), kommt
 * erst EINE Rückfrage (`wechselFrage` = die Gruppe, zu der es ginge); sonst wird gleich gewechselt – auch dann nach `verwerfen`:
 * Ein angefangenes, ungültiges Stichwort zählt nicht als Änderung und stünde sonst bei der neuen Gruppe im Feld. `bestaetigen(verwerfen)` ruft
 * `verwerfen` (der Aufrufer setzt damit die Entwürfe beider Hooks zurück) **vor** dem Wechsel – verlassen wird sich nicht darauf,
 * dass der frisch gelesene Stand der neuen Gruppe den alten Entwurf zufällig ungültig macht.
 */
export function useGruppenWahl(gruppen: readonly Dienstgruppe[]) {
  const [gewaehlt, setGewaehlt] = useState<number | null>(gruppen[0]?.id ?? null);
  const [wechselFrage, setWechselFrage] = useState<number | null>(null);

  // Steht die gewählte Nummer nicht (mehr) in der Liste, gilt die erste – nie eine Gruppe, die es nicht gibt.
  const gruppe = gruppen.find((g) => g.id === gewaehlt) ?? gruppen[0] ?? null;
  const gruppeId = gruppe?.id ?? null;

  return {
    gruppe,
    gruppeId,
    wechselFrage:
      wechselFrage === null ? null : (gruppen.find((g) => g.id === wechselFrage) ?? null),
    waehle: (id: number, ungespeichert: boolean, verwerfen: () => void) => {
      if (id === gruppeId) return;
      if (ungespeichert) {
        setWechselFrage(id);
        return;
      }
      verwerfen();
      setGewaehlt(id);
    },
    bestaetigen: (verwerfen: () => void) => {
      if (wechselFrage === null) return;
      verwerfen();
      setGewaehlt(wechselFrage);
      setWechselFrage(null);
    },
    abbrechen: () => setWechselFrage(null),
  };
}

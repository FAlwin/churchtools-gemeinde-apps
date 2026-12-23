import { useCallback, useEffect, useMemo, useState } from 'react';
import { umzugVormerken } from '../services/annotations';
import { stricheImSatz, type StrichZiel } from '../utils/stricheImSatz';

/** Ergebnis je Ebene, für eine Lage: `rechnet` oder die umgerechneten Bilder je Schlüssel (leer = das Gespeicherte). */
type Stand = Map<string, { lage: string; bilder: 'rechnet' | Map<string, string | null> }>;

/**
 * **Striche im jetzigen Satz anzeigen** (OSN N7b). Rechnet für jede Ebene in `ziele` einmal (`stricheImSatz`), merkt
 * den Umzug fürs erste Schreiben vor und liefert:
 * - `bildFuer(key)`: das Bild, das auf der Seite zu sehen sein soll – `undefined` = das gespeicherte;
 * - `rechnet(praefix)`: solange für die JETZIGE Lage gerechnet wird, darf auf diesen Seiten nicht gemalt werden (sonst
 *   speicherte der erste Strich eine halb umgezogene Seite);
 * - `sig`: ändert sich, wenn ein Ergebnis für eine Lage dazukommt – nicht nach dem Umzug. Wer die sichtbaren Seiten neu
 *   malt, hängt daran; ein Neumalen nach dem Umzug löschte sonst einen Strich mitten im Ziehen.
 *
 * Ein Ergebnis gilt nur für die Lage, für die es gerechnet wurde: Bis das neue da ist, wird nichts Altes gezeigt.
 * `ziele` braucht eine stabile Identität (useMemo über eine Signatur).
 */
export function useStricheImSatz(ziele: readonly StrichZiel[], syncTick: number) {
  const [stand, setStand] = useState<Stand>(() => new Map());

  useEffect(() => {
    let aus = false;
    setStand(new Map(ziele.map((z) => [z.praefix, { lage: z.lage, bilder: 'rechnet' as const }])));
    for (const z of ziele) {
      umzugVormerken(z.praefix, { lage: z.lage, seiten: null });
      void stricheImSatz(z)
        .catch(() => null)
        .then((seiten) => {
          if (aus) return;
          const setze = (bilder: Map<string, string | null>) =>
            setStand((s) => new Map(s).set(z.praefix, { lage: z.lage, bilder }));
          umzugVormerken(
            z.praefix,
            seiten?.length
              ? // Nach dem Umzug gilt wieder das Gespeicherte – es ist jetzt dasselbe, was zu sehen war.
                { lage: z.lage, seiten, fertig: () => setze(new Map()) }
              : null,
          );
          setze(new Map((seiten ?? []).map((s) => [s.key, s.bild])));
        });
    }
    return () => {
      aus = true;
      for (const z of ziele) umzugVormerken(z.praefix, null);
    };
  }, [ziele, syncTick]);

  /** Der Stand einer Ebene – nur, wenn er zur jetzigen Lage gehört. */
  const fuer = useCallback(
    (praefix: string) => {
      const z = ziele.find((x) => x.praefix === praefix);
      const s = stand.get(praefix);
      return z && s && s.lage === z.lage ? s.bilder : undefined;
    },
    [stand, ziele],
  );
  const bildFuer = useCallback(
    (key: string): string | null | undefined => {
      for (const z of ziele) {
        const b = fuer(z.praefix);
        if (b && b !== 'rechnet' && b.has(key)) return b.get(key);
      }
      return undefined;
    },
    [ziele, fuer],
  );
  const rechnet = useCallback(
    (praefix: string) =>
      ziele.some((z) => z.praefix === praefix) && !(fuer(praefix) instanceof Map),
    [ziele, fuer],
  );
  // Je Ebene Lage und „rechnet/fertig“ – der Umzug ändert daran nichts (fertig bleibt fertig).
  const sig = useMemo(
    () =>
      ziele
        .map((z) => `${z.praefix}:${z.lage}:${fuer(z.praefix) instanceof Map ? 'f' : 'r'}`)
        .join('|'),
    [ziele, fuer],
  );
  return { bildFuer, rechnet, sig };
}

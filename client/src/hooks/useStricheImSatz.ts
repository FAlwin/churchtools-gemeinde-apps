import { useCallback, useEffect, useMemo, useState } from 'react';
import { strichLageLesen, umzugVormerken } from '../services/annotations';
import { ANNO_DRAW_NS } from '@shared/keys/index';
import { ebeneMussUmrechnen, stricheImSatz, type StrichZiel } from '../utils/stricheImSatz';

/**
 * Je Ebene, für eine Lage: die zuletzt gerechneten Bilder je Schlüssel (leer = das Gespeicherte; `null` = für diese Lage
 * noch nie gerechnet) und ob gerade (neu) gerechnet wird.
 */
type Stand = Map<
  string,
  {
    lage: string;
    bilder: Map<string, string | null> | null;
    laeuft: boolean;
    /** Umrechnen war nötig und scheiterte (Bild unlesbar) – das Gespeicherte stünde an der falschen Stelle. */
    unlesbar?: boolean;
  }
>;

/** Einen Umzug gibt es nur für die EIGENE Ebene – fremde Notizen (Team-Notizen) werden nur angezeigt (OSN N7d-2). */
const eigeneEbene = (praefix: string) => praefix.startsWith(ANNO_DRAW_NS);

/**
 * **Striche im jetzigen Satz anzeigen** (OSN N7b). Rechnet für jede Ebene in `ziele` einmal (`stricheImSatz`), merkt
 * den Umzug fürs erste Schreiben vor (nur für die eigene Ebene – eine fremde, `TEAM_VIEW_NS`, wird nur angezeigt) und
 * liefert:
 * - `bildFuer(key)`: das Bild, das auf der Seite zu sehen sein soll – `undefined` = das gespeicherte;
 * - `rechnet(praefix)`: solange für die JETZIGE Lage gerechnet wird, darf auf diesen Seiten nicht gemalt werden (sonst
 *   speicherte der erste Strich eine halb umgezogene Seite);
 * - `bereit(praefix)`: für die jetzige Lage liegt ein Ergebnis vor – auch wenn gerade (nach einem Abgleich) neu
 *   gerechnet wird. Die Rolle (OSN N7c) startet das Malen erst damit, hält es aber beim Neurechnen offen;
 * - `unlesbar(praefix)`: Umrechnen wäre nötig gewesen und scheiterte (OSN N7d-2 – die fremde Ebene fällt dann ins
 *   Layout der anderen Person zurück);
 * - `sig`: ändert sich, wenn ein Ergebnis für eine Lage dazukommt – nicht nach dem Umzug. Wer die sichtbaren Seiten neu
 *   malt, hängt daran; ein Neumalen nach dem Umzug löschte sonst einen Strich mitten im Ziehen.
 *
 * Ein Ergebnis gilt nur für die Lage, für die es gerechnet wurde. Rechnet es für dieselbe Lage neu (Abgleich), bleibt
 * das vorige sichtbar. Für eine neue Lage zeigt eine Seite bis zum Ergebnis nichts, wenn ihre gespeicherten Striche zu
 * einem anderen Satz gehören – sonst blitzten sie kurz an der alten Stelle auf (Alwin 23.12.2026: „Schatten“).
 * `ziele` braucht eine stabile Identität (useMemo über eine Signatur).
 */
export function useStricheImSatz(ziele: readonly StrichZiel[], syncTick: number) {
  const [stand, setStand] = useState<Stand>(() => new Map());

  useEffect(() => {
    let aus = false;
    setStand(
      (alt) =>
        new Map(
          ziele.map((z) => {
            const vorher = alt.get(z.praefix);
            const bilder = vorher && vorher.lage === z.lage ? vorher.bilder : null;
            return [z.praefix, { lage: z.lage, bilder, laeuft: true }];
          }),
        ),
    );
    for (const z of ziele) {
      const eigen = eigeneEbene(z.praefix);
      if (eigen) umzugVormerken(z.praefix, { lage: z.lage, seiten: null });
      void stricheImSatz(z)
        .catch(() => null)
        .then((seiten) => {
          if (aus) return;
          const unlesbar = seiten === null && ebeneMussUmrechnen(z);
          const setze = (bilder: Map<string, string | null>) =>
            setStand((s) =>
              new Map(s).set(z.praefix, { lage: z.lage, bilder, laeuft: false, unlesbar }),
            );
          if (eigen)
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
      for (const z of ziele) if (eigeneEbene(z.praefix)) umzugVormerken(z.praefix, null);
    };
  }, [ziele, syncTick]);

  /** Der Stand einer Ebene – nur, wenn er zur jetzigen Lage gehört. */
  const fuer = useCallback(
    (praefix: string) => {
      const z = ziele.find((x) => x.praefix === praefix);
      const s = stand.get(praefix);
      return z && s && s.lage === z.lage ? s : undefined;
    },
    [stand, ziele],
  );
  const bildFuer = useCallback(
    (key: string): string | null | undefined => {
      for (const z of ziele) {
        if (!key.startsWith(z.praefix) || !/^\d+$/.test(key.slice(z.praefix.length))) continue;
        const b = fuer(z.praefix)?.bilder;
        if (b) return b.has(key) ? b.get(key) : undefined;
        // Noch nichts für diese Lage: Striche aus einem anderen Satz nicht an der alten Stelle zeigen.
        const l = strichLageLesen(key);
        return l && l.lage !== z.lage ? null : undefined;
      }
      return undefined;
    },
    [ziele, fuer],
  );
  const rechnet = useCallback(
    (praefix: string) =>
      ziele.some((z) => z.praefix === praefix) && (fuer(praefix)?.laeuft ?? true),
    [ziele, fuer],
  );
  const bereit = useCallback(
    (praefix: string) => !ziele.some((z) => z.praefix === praefix) || !!fuer(praefix)?.bilder,
    [ziele, fuer],
  );
  // Je Ebene Lage und „rechnet/fertig“ – der Umzug ändert daran nichts (fertig bleibt fertig).
  const sig = useMemo(
    () =>
      ziele
        .map((z) => {
          const f = fuer(z.praefix);
          return `${z.praefix}:${z.lage}:${f?.bilder ? 'f' : 'r'}`;
        })
        .join('|'),
    [ziele, fuer],
  );
  const unlesbar = useCallback((praefix: string) => !!fuer(praefix)?.unlesbar, [fuer]);
  return { bildFuer, rechnet, bereit, unlesbar, sig };
}

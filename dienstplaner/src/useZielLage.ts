/**
 * **Das Ziel je Person für die Anzeigen** (Z1-1) – EINE Quelle für „Personen“, „Wer kann?“ und das Zauberstab-Fenster:
 * dieselben Regeln der Dienstgruppe, dieselbe Zählung (`zielEinsaetzeAus` + `zielZahl`), dieselben Worte. Keine Anzeige
 * rechnet nach.
 *
 * **Regeln** (`ladeZauberRegeln`) je Dienstgruppe einmal: `aus` (auch: kein Wert), `an` oder `fehler` (nicht lesbar – dann
 * gilt **keine** Regel, und die Anzeigen sagen es). **Einsätze** kommen aus einem Block-Plan (`ladeZeitraum(von, bis)`, ein
 * Block für alle Gruppen mit demselben Zeitraum), gemerkt je `von|bis`. Ändert sich der sichtbare `plan` (Planen lädt nach dem
 * Senden leise neu), werden die Blöcke neu geholt – der bisherige Stand bleibt stehen, bis der neue da ist. Ein Block, der
 * nicht ankommt, ist **unvollständig** (`?`, im Zauberstab keine Wirkung) – nie ein Fehler, der etwas zerstört.
 * Die Entwürfe zählen mit, wie sie jetzt sind (`datenRef`), ein neuer Entwurf also sofort.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Plan } from '@shared/dienstplan/plan';
import {
  zielBlock,
  zielEinsaetzeAus,
  zielFuer,
  zielStand,
  zielText,
  zielZahl,
  type ZielBlock,
  type ZielEinsatz,
  type ZielRegel,
  type ZielStand,
} from '@shared/dienstplan/zauberRegeln';
import type { ZielLage } from '@shared/dienstplan/zauberstab';
import type { EntwuerfeDaten } from './ladeEntwuerfe';
import { entwurfAmPlatz } from './planEntwuerfe';
import { ladeZauberRegeln, type ZauberRegelnLader } from './ladeZauberRegeln';
import { NICHT_VOLLSTAENDIG, zielTitel } from './zielTexte';

export type RegelLage =
  | { art: 'laedt' }
  | { art: 'aus' }
  | { art: 'fehler' }
  | { art: 'an'; regel: ZielRegel };

type BlockLage = { art: 'laedt' } | { art: 'fehler' } | { art: 'da'; plan: Plan };

/** Was eine Anzeige zeigt: „1/2“, wie es steht und der Klartext fürs `title`. */
export interface ZielAnzeige {
  text: string;
  stand: ZielStand | 'unvollstaendig';
  titel: string;
}

export interface BlockStand {
  block: ZielBlock;
  lage: 'laedt' | 'fehler' | 'da';
}

export interface ZielQuelle {
  /** Lädt, was fehlt (Regeln der Gruppen, Blöcke der Tage), und meldet sich, wenn alles entschieden ist. Wirft nie. */
  bereit: (gruppen: readonly number[], tage: readonly string[]) => Promise<void>;
  regel: (gruppeId: number) => RegelLage;
  /** Zähler einer Person an einem Tag – `null`, solange die Gruppe keine Regel hat (dann erscheint nichts Neues). */
  anzeige: (gruppeId: number, personId: number, tag: string) => ZielAnzeige | null;
  /** Für den Zauberstab; `undefined` ohne Regel. */
  lage: (gruppeId: number) => ZielLage | undefined;
  /** Der Block des Tages und ob er geladen ist – `null` ohne Regel. */
  blockStand: (gruppeId: number, tag: string) => BlockStand | null;
  /** „Nochmal“ für einen gescheiterten Block. */
  nochmal: (gruppeId: number, tag: string) => void;
}

const schl = (b: Pick<ZielBlock, 'von' | 'bis'>) => `${b.von}|${b.bis}`;

export function useZielLage({
  plan,
  daten,
  heute,
  ladeZeitraum,
  ladeRegeln = ladeZauberRegeln,
}: {
  /** Der sichtbare Plan – ein neuer verwirft die geladenen Blöcke. */
  plan: Plan | null;
  /** Die Entwürfe (zählen mit). */
  daten: EntwuerfeDaten | null;
  /** Heute (JJJJ-MM-TT) – Entwürfe an vergangenen Terminen zählen nicht. */
  heute: string;
  /** Ohne Lader gibt es keine Blöcke: Eine Gruppe mit Regel zählt dann „unvollständig“. */
  ladeZeitraum?: (von: string, bis: string) => Promise<{ plan: Plan }>;
  ladeRegeln?: ZauberRegelnLader;
}): ZielQuelle {
  const [tick, setTick] = useState(0);
  const regelRef = useRef(new Map<number, RegelLage>());
  const blockRef = useRef(new Map<string, BlockLage>());
  const regelP = useRef(new Map<number, Promise<void>>());
  const blockP = useRef(new Map<string, Promise<void>>());
  /** Welche Tage je Gruppe gewünscht wurden – nach einem neuen Plan werden ihre Blöcke wieder geholt. */
  const wunsch = useRef(new Map<number, Set<string>>());
  const gen = useRef(0);
  const lebt = useRef(true);
  const datenRef = useRef(daten);
  datenRef.current = daten;
  const ladeRef = useRef(ladeZeitraum);
  ladeRef.current = ladeZeitraum;
  const reglerRef = useRef(ladeRegeln);
  reglerRef.current = ladeRegeln;

  useEffect(() => {
    lebt.current = true;
    return () => {
      lebt.current = false;
    };
  }, []);

  const neuZeichnen = () => {
    if (lebt.current) setTick((t) => t + 1);
  };

  const regelLaden = (g: number): Promise<void> => {
    const da = regelP.current.get(g);
    if (da) return da;
    regelRef.current.set(g, { art: 'laedt' });
    const p = reglerRef.current(g).then(
      (stand) => {
        // Nicht lesbar (Fehler oder unlesbarer Wert) = keine Regel, und die Anzeigen sagen es.
        regelRef.current.set(
          g,
          stand.fehler || stand.unlesbar
            ? { art: 'fehler' }
            : stand.inhalt.ziel.an
              ? { art: 'an', regel: stand.inhalt.ziel }
              : { art: 'aus' },
        );
        neuZeichnen();
      },
      () => {
        regelRef.current.set(g, { art: 'fehler' });
        neuZeichnen();
      },
    );
    regelP.current.set(g, p);
    return p;
  };

  const blockLaden = (block: ZielBlock, bisher?: BlockLage): Promise<void> => {
    const k = schl(block);
    const da = blockP.current.get(k);
    if (da) return da;
    const meiner = gen.current;
    // Der bisherige Stand bleibt stehen, bis der neue da ist (kein „?“-Blitzen nach dem Senden).
    blockRef.current.set(k, bisher?.art === 'da' ? bisher : { art: 'laedt' });
    const lader = ladeRef.current;
    const p = (lader ? lader(block.von, block.bis) : Promise.reject(new Error('kein Lader'))).then(
      (d) => {
        if (gen.current !== meiner) return;
        blockRef.current.set(k, { art: 'da', plan: d.plan });
        neuZeichnen();
      },
      () => {
        if (gen.current !== meiner) return;
        blockRef.current.set(k, { art: 'fehler' });
        neuZeichnen();
      },
    );
    blockP.current.set(k, p);
    return p;
  };

  const bereit = async (gruppen: readonly number[], tage: readonly string[]): Promise<void> => {
    await Promise.all(
      gruppen.map(async (g) => {
        await regelLaden(g);
        const r = regelRef.current.get(g);
        if (r?.art !== 'an') return;
        const w = wunsch.current.get(g) ?? new Set<string>();
        wunsch.current.set(g, w);
        await Promise.all(
          tage.map((t) => {
            w.add(t);
            return blockLaden(zielBlock(t, r.regel.monate));
          }),
        );
      }),
    );
  };

  // Ein neuer sichtbarer Plan: Blöcke neu holen (Planen lädt nach dem Senden leise neu).
  const erster = useRef(true);
  useEffect(() => {
    if (erster.current) {
      erster.current = false;
      return;
    }
    gen.current++;
    const alt = blockRef.current;
    blockRef.current = new Map();
    blockP.current = new Map();
    for (const [g, tage] of wunsch.current) {
      const r = regelRef.current.get(g);
      if (r?.art !== 'an') continue;
      for (const t of tage) {
        const b = zielBlock(t, r.regel.monate);
        void blockLaden(b, alt.get(schl(b)));
      }
    }
    neuZeichnen();
    // `blockLaden` liest nur Refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  // Die Einsätze einer Gruppe aus allen geladenen Blöcken – `zielZahl` schneidet den Block selbst zu, ein Platz zählt einmal.
  const basisVon = (g: number): ZielEinsatz[] => {
    const aus: ZielEinsatz[] = [];
    for (const b of blockRef.current.values()) {
      if (b.art !== 'da') continue;
      aus.push(
        ...zielEinsaetzeAus(
          b.plan,
          g,
          (s, zl, p) => entwurfAmPlatz(datenRef.current, s, zl, p),
          heute,
        ),
      );
    }
    return aus;
  };
  const cache = useRef<{
    tick: number;
    daten: EntwuerfeDaten | null;
    heute: string;
    je: Map<number, ZielEinsatz[]>;
  }>({
    tick: -1,
    daten: null,
    heute,
    je: new Map(),
  });
  const basisGemerkt = (g: number): ZielEinsatz[] => {
    const c = cache.current;
    if (c.tick !== tick || c.daten !== datenRef.current || c.heute !== heute) {
      c.tick = tick;
      c.daten = datenRef.current;
      c.heute = heute;
      c.je = new Map();
    }
    let b = c.je.get(g);
    if (!b) {
      b = basisVon(g);
      c.je.set(g, b);
    }
    return b;
  };

  const regel = (g: number): RegelLage => regelRef.current.get(g) ?? { art: 'laedt' };
  const regelAn = (g: number): ZielRegel | null => {
    const r = regelRef.current.get(g);
    return r?.art === 'an' ? r.regel : null;
  };
  const blockStand = (g: number, tag: string): BlockStand | null => {
    const r = regelAn(g);
    if (!r) return null;
    const block = zielBlock(tag, r.monate);
    return { block, lage: blockRef.current.get(schl(block))?.art ?? 'laedt' };
  };

  return useMemo<ZielQuelle>(
    () => ({
      bereit,
      regel,
      blockStand,
      anzeige: (g, personId, tag) => {
        const r = regelAn(g);
        if (!r) return null;
        const s = blockStand(g, tag)!;
        const grenzen = zielFuer(r, personId);
        if (s.lage !== 'da') {
          return { text: '?', stand: 'unvollstaendig', titel: `${NICHT_VOLLSTAENDIG(s.block)}.` };
        }
        const zahl = zielZahl(basisGemerkt(g), personId, s.block, r.zaehlen);
        return {
          text: zielText(zahl, grenzen),
          stand: zielStand(zahl, grenzen),
          titel: zielTitel(s.block, zahl, r.zaehlen, grenzen),
        };
      },
      lage: (g) => {
        const r = regelAn(g);
        if (!r) return undefined;
        return {
          regel: r,
          basis: basisVon(g),
          vollstaendig: (blockVon) =>
            blockRef.current.get(schl(zielBlock(blockVon, r.monate)))?.art === 'da',
        };
      },
      nochmal: (g, tag) => {
        const r = regelAn(g);
        if (!r) return;
        const b = zielBlock(tag, r.monate);
        blockRef.current.delete(schl(b));
        blockP.current.delete(schl(b));
        void blockLaden(b);
        neuZeichnen();
      },
    }),
    // Alles liest Refs; ein neuer Stand wird über `tick` (und neue Entwürfe über `daten`) sichtbar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick, daten, heute],
  );
}

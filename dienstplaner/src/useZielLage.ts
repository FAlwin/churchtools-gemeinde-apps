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
  diensttageAus,
  einsatzTageVon,
  folgeLaenge,
  folgeSicht,
  folgeUm,
  quartalNach,
  type FolgeQuartal,
  type FolgeSicht,
} from '@shared/dienstplan/folge';
import {
  zielBlock,
  zielEinsaetzeAus,
  zielFuer,
  zielStand,
  zielText,
  zielZahl,
  type FolgeRegel,
  type VorrangRegel,
  type VorrangStufe,
  type ZauberRegeln,
  type ZielBlock,
  type ZielEinsatz,
  type ZielRegel,
  type ZielStand,
} from '@shared/dienstplan/zauberRegeln';
import type { FolgeLage, ZielLage } from '@shared/dienstplan/zauberstab';
import { vorrangAendern, type VorrangErgebnis } from '@shared/dienstplan/vorrangSpeichern';
import type { VorrangTermin } from '@shared/dienstplan/vorrang';
import type { EntwuerfeDaten } from './ladeEntwuerfe';
import { entwurfAmPlatz } from './planEntwuerfe';
import {
  ladeZauberRegeln,
  ladeZauberRegelnGemeinsam,
  speichereZauberRegeln,
  type ZauberRegelnLader,
} from './ladeZauberRegeln';
import { folgeTitel, folgeZeichen, NICHT_VOLLSTAENDIG, zielTitel } from './zielTexte';

/**
 * `an` heißt: **mindestens eine** der drei Regeln der Gruppe ist an. Das Ziel gilt nur mit `regel.an`, die Folge nur, wenn
 * `folge` da ist (dann ist sie an), der Vorrang nur, wenn `vorrang` da ist (dann ist er an) – alle unabhängig voneinander
 * (Z1-2, Z1-3). **Nur der Vorrang an** heißt: keine Zählung, keine Quartale, keine Anfrage.
 */
export type RegelLage =
  | { art: 'laedt' }
  | { art: 'aus' }
  | { art: 'fehler' }
  | { art: 'an'; regel: ZielRegel; folge?: FolgeRegel; vorrang?: VorrangRegel };

/** Die Lage einer Gruppe aus ihren (gelesenen oder gerade gespeicherten) Regeln – EINE Stelle für Laden und Merken. */
export function regelLageAus(r: ZauberRegeln): RegelLage {
  return r.ziel.an || r.folge.an || r.vorrang.an
    ? {
        art: 'an',
        regel: r.ziel,
        ...(r.folge.an ? { folge: r.folge } : {}),
        ...(r.vorrang.an ? { vorrang: r.vorrang } : {}),
      }
    : { art: 'aus' };
}

type BlockLage = { art: 'laedt' } | { art: 'fehler' } | { art: 'da'; plan: Plan };

/** Was eine Anzeige zeigt: „1/2“, wie es steht und der Klartext fürs `title`. */
export interface ZielAnzeige {
  text: string;
  stand: ZielStand | 'unvollstaendig';
  titel: string;
}

/** „»3“ am Namen: die Person wäre/ist an diesem Tag der `position`-te Termin in Folge – über der Grenze. */
export interface FolgeAnzeige {
  position: number;
  plus: boolean;
  max: number;
  text: string;
  titel: string;
}

export interface FolgeWaere {
  max: number;
  davor: number;
  danach: number;
  laenge: number;
  plus: boolean;
}

/** Wie es um das Laden der Folge an einem Tag steht (für den Hinweis „nicht vollständig geladen“ samt „Nochmal“). */
export interface FolgeStand {
  vollstaendig: boolean;
  lage: FolgeSicht['lage'];
}

export interface BlockStand {
  block: ZielBlock;
  lage: 'laedt' | 'fehler' | 'da';
}

export interface ZielQuelle {
  /** Wie `bereit`, aber nur für die Folge (Z1-2) – für viele Tage, deren Ziel nicht gezeigt wird (die Matrix). */
  folgeBereit: (gruppen: readonly number[], tage: readonly string[]) => Promise<void>;
  /** Nur die Regeln der Gruppen laden (kein Block): für „Sperre bleibt“ (Z2) – wirft nie. */
  regelnBereit: (gruppen: readonly number[]) => Promise<void>;
  /** Lädt, was fehlt (Regeln der Gruppen, Blöcke der Tage), und meldet sich, wenn alles entschieden ist. Wirft nie. */
  bereit: (gruppen: readonly number[], tage: readonly string[]) => Promise<void>;
  regel: (gruppeId: number) => RegelLage;
  /** Zähler einer Person an einem Tag – `null`, solange die Gruppe keine Regel hat (dann erscheint nichts Neues). */
  anzeige: (gruppeId: number, personId: number, tag: string) => ZielAnzeige | null;
  /** Für den Zauberstab; `undefined` ohne Regel. */
  lage: (gruppeId: number) => ZielLage | undefined;
  /** Der Block des Tages und ob er geladen ist – `null` ohne Regel. */
  blockStand: (gruppeId: number, tag: string) => BlockStand | null;
  /** „Nochmal“ für einen gescheiterten Block – auch für die Quartale der Folge. */
  nochmal: (gruppeId: number, tag: string) => void;
  /** Für den Zauberstab; `undefined`, wenn die Gruppe „Nicht zu oft hintereinander“ nicht an hat (Z1-2). */
  folge: (gruppeId: number) => FolgeLage | undefined;
  /**
   * „»n“ für eine **eingeteilte** Person an dem Tag (Aufrufer fragt nur, wo sie eingeteilt ist): nur über der Grenze und nur,
   * wenn die Nachbartage vollständig bekannt sind – sonst `null`.
   */
  folgeAnzeige: (gruppeId: number, personId: number, tag: string) => FolgeAnzeige | null;
  /**
   * „Wer kann?“ (Z1-2): Was die Folge wäre, wenn die Person an dem Tag eingeteilt wird – nur, wenn sie dann **über** der
   * Grenze läge und die Nachbartage vollständig bekannt sind; sonst `null`. `danach > 0`: ein Nachbar danach ist beteiligt.
   */
  folgeWaere: (gruppeId: number, personId: number, tag: string) => FolgeWaere | null;
  /** Ob die Folge für den Tag rechnen kann – `null`, wenn die Regel aus ist. */
  folgeStand: (gruppeId: number, tag: string) => FolgeStand | null;
  /** „Wichtige Termine zuerst“ (Z1-3): die Regel der Gruppe – `undefined`, wenn sie aus ist (dann gibt es keine Auswahl am Termin). */
  vorrang: (gruppeId: number) => VorrangRegel | undefined;
  /**
   * Eine Wahl am Kopf eines Termins **merken** (frisch lesen, nur diesen Termin ändern, speichern – Konflikt einmal auflösen,
   * `vorrangAendern`). Nacheinander ausgelöste Wahlen einer Gruppe laufen hintereinander (keine geht verloren). Nach dem
   * Speichern ist der Stand dieser Quelle sofort der gespeicherte. Wirft nie.
   */
  vorrangWaehlen: (
    gruppeId: number,
    termin: VorrangTermin & { tag: string },
    stufe: VorrangStufe,
  ) => Promise<VorrangErgebnis>;
  /**
   * „Gesperrte Plätze“ (Z2): Bleibt die Sperre, auch wenn jemand eingetragen wird (`ZauberRegeln.sperren.bleibt`)? Gilt auch,
   * wenn alle anderen Regeln aus sind (`regel` sagt dann `aus`) – die Sperre hängt an keinem ihrer Schalter. **Noch nicht
   * geladen oder nicht lesbar: `true`** (nichts öffnen, was man nicht weiß). Keine zusätzliche Anfrage: Der Wert kommt aus den
   * ohnehin geladenen Regeln (`bereit`); ein Aufrufer, der ihn braucht, lässt die Gruppe vorher laden.
   */
  sperreBleibt: (gruppeId: number) => boolean;
}

const schl = (b: Pick<ZielBlock, 'von' | 'bis'>) => `${b.von}|${b.bis}`;

/** Die Diensttage einer Gruppe je Plan, einmal gerechnet (die Pläne ändern sich nicht, sie werden ersetzt). */
const diensttageJe = new WeakMap<Plan, Map<number, string[]>>();
function diensttageGemerkt(plan: Plan, g: number): string[] {
  let je = diensttageJe.get(plan);
  if (!je) diensttageJe.set(plan, (je = new Map<number, string[]>()));
  let t = je.get(g);
  if (!t) je.set(g, (t = diensttageAus(plan, g)));
  return t;
}

export function useZielLage({
  plan,
  daten,
  heute,
  ladeZeitraum,
  ladeRegeln = ladeZauberRegelnGemeinsam,
  ladeRegelnFrisch,
  speichereRegeln,
  ich = null,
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
  /** Zum Merken einer Wahl: **frisch** lesen, nie den gemeinsamen Leser (Z1-3). Ohne Angabe der echte Lader – erst beim Merken gebraucht. */
  ladeRegelnFrisch?: ZauberRegelnLader;
  speichereRegeln?: typeof speichereZauberRegeln;
  /** Wer speichert (aus den Entwürfen) – ohne sie wird nichts gemerkt. */
  ich?: { personId: number; name: string } | null;
}): ZielQuelle {
  const [tick, setTick] = useState(0);
  const regelRef = useRef(new Map<number, RegelLage>());
  /** „Sperre bleibt“ je Gruppe, aus denselben Regeln – nur, was gelesen oder gespeichert wurde (sonst `true`). */
  const sperreRef = useRef(new Map<number, boolean>());
  const blockRef = useRef(new Map<string, BlockLage>());
  const regelP = useRef(new Map<number, Promise<void>>());
  const blockP = useRef(new Map<string, Promise<void>>());
  /** Welche Blöcke je einmal gefragt wurden (Ziel UND Folge) – nach einem neuen Plan werden sie alle wieder geholt. */
  const blockDef = useRef(new Map<string, ZielBlock>());
  const gen = useRef(0);
  const lebt = useRef(true);
  const datenRef = useRef(daten);
  datenRef.current = daten;
  const ladeRef = useRef(ladeZeitraum);
  ladeRef.current = ladeZeitraum;
  const reglerRef = useRef(ladeRegeln);
  reglerRef.current = ladeRegeln;
  const frischRef = useRef(ladeRegelnFrisch);
  frischRef.current = ladeRegelnFrisch;
  const speicherRef = useRef(speichereRegeln);
  speicherRef.current = speichereRegeln;
  const ichRef = useRef(ich);
  ichRef.current = ich;
  /** Je Gruppe eine Kette: Wahlen, die kurz nacheinander kommen, laufen hintereinander. */
  const schlange = useRef(new Map<number, Promise<unknown>>());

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
          stand.fehler || stand.unlesbar ? { art: 'fehler' } : regelLageAus(stand.inhalt),
        );
        if (stand.fehler || stand.unlesbar) sperreRef.current.delete(g);
        else sperreRef.current.set(g, stand.inhalt.sperren.bleibt);
        neuZeichnen();
      },
      () => {
        regelRef.current.set(g, { art: 'fehler' });
        sperreRef.current.delete(g);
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
    blockDef.current.set(k, block);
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

  /** Wie es um ein Quartal steht – so, wie `folgeSicht` es fragt. */
  const quartalVon =
    (g: number) =>
    (b: ZielBlock): FolgeQuartal => {
      const l = blockRef.current.get(schl(b));
      if (!l) return { art: 'neu' };
      if (l.art === 'da') return { art: 'da', tage: diensttageGemerkt(l.plan, g) };
      return { art: l.art };
    };

  /** Die Quartale der Folge für die Tage: erst das des Tages, dann je Richtung weiter, bis genug Diensttage bekannt sind. */
  const folgeLaden = async (g: number, f: FolgeRegel, tage: readonly string[]): Promise<void> => {
    await Promise.all(
      tage.map(async (t) => {
        // Höchstens zwei Quartale je Richtung – sechs Runden sind mehr als genug und halten eine Schleife sicher an.
        for (let runde = 0; runde < 6; runde++) {
          const s = folgeSicht(t, f.max, quartalVon(g));
          if (s.laden.length === 0) return;
          await Promise.all(s.laden.map((b) => blockLaden(b)));
        }
      }),
    );
  };

  /** Regeln laden; dann `nutze` für die Gruppen mit der jeweiligen Regel. */
  const fuerGruppen = async (
    gruppen: readonly number[],
    nutze: (g: number, r: Extract<RegelLage, { art: 'an' }>) => Promise<void>,
  ): Promise<void> => {
    await Promise.all(
      gruppen.map(async (g) => {
        await regelLaden(g);
        const r = regelRef.current.get(g);
        if (r?.art === 'an') await nutze(g, r);
      }),
    );
  };

  const bereit = (gruppen: readonly number[], tage: readonly string[]): Promise<void> =>
    fuerGruppen(gruppen, async (g, r) => {
      // Das Ziel und die Folge nutzen denselben Zwischenspeicher: ein Quartal wird nie doppelt geholt.
      if (r.regel.an) await Promise.all(tage.map((t) => blockLaden(zielBlock(t, r.regel.monate))));
      if (r.folge) await folgeLaden(g, r.folge, tage);
    });

  const regelnBereit = async (gruppen: readonly number[]): Promise<void> => {
    await Promise.all(gruppen.map((g) => regelLaden(g)));
  };

  const folgeBereit = (gruppen: readonly number[], tage: readonly string[]): Promise<void> =>
    fuerGruppen(gruppen, async (g, r) => {
      if (r.folge) await folgeLaden(g, r.folge, tage);
    });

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
    for (const [k, b] of blockDef.current) void blockLaden(b, alt.get(k));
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
    /** Die Einsatz-Tage je Gruppe und Person (für die Folge). */
    tage: Map<string, Set<string>>;
  }>({
    tick: -1,
    daten: null,
    heute,
    je: new Map(),
    tage: new Map(),
  });
  const basisGemerkt = (g: number): ZielEinsatz[] => {
    const c = cache.current;
    if (c.tick !== tick || c.daten !== datenRef.current || c.heute !== heute) {
      c.tick = tick;
      c.daten = datenRef.current;
      c.heute = heute;
      c.je = new Map();
      c.tage = new Map();
    }
    let b = c.je.get(g);
    if (!b) {
      b = basisVon(g);
      c.je.set(g, b);
    }
    return b;
  };

  const einsatzTage = (g: number, personId: number): Set<string> => {
    const basis = basisGemerkt(g);
    const k = `${g}|${personId}`;
    let t = cache.current.tage.get(k);
    if (!t) {
      t = einsatzTageVon(basis, personId);
      cache.current.tage.set(k, t);
    }
    return t;
  };

  const regel = (g: number): RegelLage => regelRef.current.get(g) ?? { art: 'laedt' };
  const regelAn = (g: number): ZielRegel | null => {
    const r = regelRef.current.get(g);
    return r?.art === 'an' && r.regel.an ? r.regel : null;
  };
  const folgeRegel = (g: number): FolgeRegel | null => {
    const r = regelRef.current.get(g);
    return r?.art === 'an' && r.folge ? r.folge : null;
  };
  const vorrangRegel = (g: number): VorrangRegel | undefined => {
    const r = regelRef.current.get(g);
    return r?.art === 'an' ? r.vorrang : undefined;
  };
  const vorrangMerken = (
    g: number,
    termin: VorrangTermin & { tag: string },
    stufe: VorrangStufe,
  ): Promise<VorrangErgebnis> => {
    const von = ichRef.current;
    const lauf = async (): Promise<VorrangErgebnis> => {
      if (!von) return { ok: false, grund: 'abgemeldet' };
      try {
        const r = await vorrangAendern(
          {
            lesen: () => (frischRef.current ?? ladeZauberRegeln)(g),
            speichern: (neu, erwartet) =>
              (speicherRef.current ?? speichereZauberRegeln)(g, neu, von, erwartet),
          },
          termin,
          stufe,
          heute,
        );
        // Nur was nachgelesen dasteht, gilt: Der Stand dieser Quelle wird sofort der gespeicherte.
        if (r.ok && lebt.current) {
          regelRef.current.set(g, regelLageAus(r.regeln));
          sperreRef.current.set(g, r.regeln.sperren.bleibt);
          neuZeichnen();
        }
        return r;
      } catch {
        return { ok: false, grund: 'voruebergehend' };
      }
    };
    const davor = schlange.current.get(g) ?? Promise.resolve();
    const dran = davor.then(lauf, lauf);
    schlange.current.set(g, dran);
    return dran;
  };
  const sichtFuer = (g: number, tag: string, max: number): FolgeSicht =>
    folgeSicht(tag, max, quartalVon(g));
  const blockStand = (g: number, tag: string): BlockStand | null => {
    const r = regelAn(g);
    if (!r) return null;
    const block = zielBlock(tag, r.monate);
    return { block, lage: blockRef.current.get(schl(block))?.art ?? 'laedt' };
  };

  return useMemo<ZielQuelle>(
    () => ({
      bereit,
      folgeBereit,
      regelnBereit,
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
        const f = folgeRegel(g);
        const neu: ZielBlock[] = [];
        if (r) neu.push(zielBlock(tag, r.monate));
        if (f) {
          // Gescheiterte Quartale der Folge um den Tag (das eigene und zwei je Richtung).
          const q0 = zielBlock(tag, 3);
          for (let n = -2; n <= 2; n++) {
            const b = n === 0 ? q0 : quartalNach(q0.von, n);
            if (blockRef.current.get(schl(b))?.art === 'fehler') neu.push(b);
          }
        }
        if (neu.length === 0) return;
        const wieder = neu.map((b) => {
          blockRef.current.delete(schl(b));
          blockP.current.delete(schl(b));
          return blockLaden(b);
        });
        // Kam das gescheiterte Quartal an, fehlen womöglich weitere dahinter (die Runde brach dort ab).
        if (f) void Promise.all(wieder).then(() => folgeLaden(g, f, [tag]));
        neuZeichnen();
      },
      folge: (g) => {
        const f = folgeRegel(g);
        if (!f) return undefined;
        return { regel: f, basis: basisGemerkt(g), sicht: (tag) => sichtFuer(g, tag, f.max) };
      },
      vorrang: vorrangRegel,
      vorrangWaehlen: vorrangMerken,
      sperreBleibt: (g) => sperreRef.current.get(g) ?? true,
      folgeStand: (g, tag) => {
        const f = folgeRegel(g);
        if (!f) return null;
        const s = sichtFuer(g, tag, f.max);
        return { vollstaendig: s.vollstaendig, lage: s.lage };
      },
      folgeWaere: (g, personId, tag) => {
        const f = folgeRegel(g);
        if (!f) return null;
        const s = sichtFuer(g, tag, f.max);
        if (!s.vollstaendig) return null;
        const st = folgeUm(einsatzTage(g, personId), s, tag);
        const laenge = folgeLaenge(st);
        if (laenge <= f.max) return null;
        return {
          max: f.max,
          davor: st.davor,
          danach: st.danach,
          laenge,
          plus: st.davorPlus || st.danachPlus,
        };
      },
      folgeAnzeige: (g, personId, tag) => {
        const f = folgeRegel(g);
        if (!f) return null;
        const s = sichtFuer(g, tag, f.max);
        if (!s.vollstaendig) return null;
        const st = folgeUm(einsatzTage(g, personId), s, tag);
        const position = st.davor + 1;
        if (position <= f.max) return null;
        return {
          position,
          plus: st.davorPlus,
          max: f.max,
          text: folgeZeichen(position, st.davorPlus),
          titel: folgeTitel(position, f.max, st.davorPlus),
        };
      },
    }),
    // Alles liest Refs; ein neuer Stand wird über `tick` (und neue Entwürfe über `daten`) sichtbar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick, daten, heute],
  );
}

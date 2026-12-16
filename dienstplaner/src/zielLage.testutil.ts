/**
 * Bausteine für die Tests zum Ziel je Person (Z1-1): ein echter Plan (`planAus` + `start.ts`), Regeln im Speicherformat und ein
 * Block-Plan wie ihn `ladeZeitraum` liefert. Nichts davon rechnet das Ziel selbst – das tun die Erzeuger.
 */
import { vi } from 'vitest';
import { planAus, type Plan } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import { diensteAus } from '@shared/ct/dienste';
import {
  standardRegeln,
  type VorrangRegel as VorrangFormat,
  type ZauberRegeln,
} from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import { ganzSichtbar, planbar } from './start';
import { startFuer } from './start.testutil';

export const START = startFuer({
  dienste: diensteAus([
    { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7], sortKey: 1 },
    { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [9], sortKey: 2 },
  ]),
  rechte: {
    planbareDienstgruppen: [3, 4],
    sichtbareDienstgruppen: null,
    ablaufKalender: [],
    terminKalender: [],
    abwesenheitenAller: false,
  },
});

export const planVon = (roh: RohTermin[]): Plan =>
  planAus(roh, {
    ichId: START.ichId,
    dienste: START.dienste,
    dienstgruppen: START.dienstgruppen,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => planbar(START, d),
    ganzSichtbar: (d) => ganzSichtbar(START, d),
  });

/** Ein Gottesdienst mit Plätzen im Dienst Ton (6): `[personId | null, name]`. */
export const termin = (
  id: number,
  tag: string,
  ton: [number | null, string | null][],
): RohTermin => ({
  id,
  name: 'Gottesdienst',
  startDate: `${tag}T08:00:00Z`,
  endDate: `${tag}T09:30:00Z`,
  eventServices: ton.map(([personId, name], i) => ({
    serviceId: 6,
    personId,
    name,
    isAccepted: personId !== null,
    index: i + 1,
  })),
});

/** Anna (5) an drei Tagen, Ben (8) an einem, Carla (11) an keinem – im Quartal Okt–Dez 2026. */
export const ROH_QUARTAL: RohTermin[] = [
  termin(30, '2026-10-18', [[5, 'Anna Test']]),
  termin(31, '2026-11-01', [
    [5, 'Anna Test'],
    [null, null],
  ]),
  termin(32, '2026-11-08', [[5, 'Anna Test']]),
  termin(33, '2026-11-15', [[8, 'Ben Test']]),
];

/** Die Regel „3 Monate, je Tag, mindestens 1, höchstens 2“ als gespeicherter Stand. */
export const regelStand = (
  teil: Partial<ZauberRegeln['ziel']> = {},
  folge?: Partial<ZauberRegeln['folge']>,
): ZauberRegelnStand => ({
  inhalt: {
    ...standardRegeln(),
    ziel: { ...standardRegeln().ziel, an: true, min: 1, max: 2, ...teil },
    ...(folge ? { folge: { ...standardRegeln().folge, an: true, ...folge } } : {}),
  },
  gespeichert: null,
  unlesbar: false,
  fehler: null,
});
/** Nur „Nicht zu oft hintereinander“ (Z1-2) an, das Ziel aus. */
export const nurFolge = (folge: Partial<ZauberRegeln['folge']> = {}): ZauberRegelnStand => ({
  inhalt: { ...standardRegeln(), folge: { ...standardRegeln().folge, an: true, ...folge } },
  gespeichert: null,
  unlesbar: false,
  fehler: null,
});
/** Nur „Wichtige Termine zuerst“ (Z1-3) an, Ziel und Folge aus. */
export const nurVorrang = (vorrang: Partial<VorrangFormat> = {}): ZauberRegelnStand => ({
  inhalt: { ...standardRegeln(), vorrang: { ...standardRegeln().vorrang, an: true, ...vorrang } },
  gespeichert: null,
  unlesbar: false,
  fehler: null,
});
export const OHNE_REGEL: ZauberRegelnStand = {
  inhalt: standardRegeln(),
  gespeichert: null,
  unlesbar: false,
  fehler: null,
};
export const LESEFEHLER: ZauberRegelnStand = { ...OHNE_REGEL, fehler: 'voruebergehend' };

/** Der Lader für Regeln: je Dienstgruppe ein Stand. */
export const regelLader = (je: Record<number, ZauberRegelnStand>) =>
  vi.fn((id: number) => Promise.resolve(je[id] ?? OHNE_REGEL));

/** Eine Quelle zum Anfassen für die Fenster („Wer kann?“, Zauberstab) – die Hook-Tests belegen die echte. */
import type {
  FolgeAnzeige,
  FolgeStand,
  FolgeWaere,
  RegelLage,
  ZielAnzeige,
  ZielQuelle,
} from './useZielLage';
import {
  zielBlock,
  type VorrangRegel,
  type ZielEinsatz,
  type ZielRegel,
} from '@shared/dienstplan/zauberRegeln';
import type { FolgeLage } from '@shared/dienstplan/zauberstab';

export function quelleMit(o: {
  regel?: RegelLage;
  basis?: ZielEinsatz[];
  /** `false`: der Block kam nicht an. */
  vollstaendig?: boolean;
  anzeige?: ZielAnzeige | null;
  /** Die Folge-Regel (Z1-2) samt dem, was sie zeigt. */
  folge?: {
    lage?: FolgeLage;
    anzeige?: FolgeAnzeige | null;
    stand?: FolgeStand | null;
    /** Wer wäre bei Einteilung über der Grenze (Wer kann?). */
    waere?: (personId: number) => FolgeWaere | null;
  };
  /** „Wichtige Termine zuerst“ (Z1-3): die Regel und was das Merken einer Wahl antwortet. */
  vorrang?: { regel?: VorrangRegel; waehlen?: ZielQuelle['vorrangWaehlen'] };
}): ZielQuelle {
  const regel: RegelLage = o.regel ?? { art: 'an', regel: regelStand().inhalt.ziel };
  const an: ZielRegel | null = regel.art === 'an' && regel.regel.an ? regel.regel : null;
  const komplett = o.vollstaendig !== false;
  return {
    bereit: vi.fn(() => Promise.resolve()),
    folgeBereit: vi.fn(() => Promise.resolve()),
    regelnBereit: vi.fn(() => Promise.resolve()),
    regel: () => regel,
    anzeige: () => o.anzeige ?? null,
    lage: () =>
      an ? { regel: an, basis: o.basis ?? [], vollstaendig: () => komplett } : undefined,
    blockStand: (_g, tag) =>
      an ? { block: zielBlock(tag, an.monate), lage: komplett ? 'da' : 'fehler' } : null,
    nochmal: vi.fn(),
    folge: () => o.folge?.lage,
    folgeAnzeige: () => o.folge?.anzeige ?? null,
    folgeStand: () => o.folge?.stand ?? null,
    folgeWaere: (_g, personId) => o.folge?.waere?.(personId) ?? null,
    vorrang: () => o.vorrang?.regel,
    sperreBleibt: () => true,
    vorrangWaehlen:
      o.vorrang?.waehlen ??
      vi.fn<ZielQuelle['vorrangWaehlen']>(() =>
        Promise.resolve({ ok: true, regeln: standardRegeln() }),
      ),
  };
}

/** Der Regel-Lader für Tests, die das Ziel nicht prüfen: keine Regel (statt des echten Laders, der in jsdom still scheitert). */
export const keineRegel = (_dienstgruppeId: number) => Promise.resolve(OHNE_REGEL);

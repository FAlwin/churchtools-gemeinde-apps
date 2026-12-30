/**
 * **Live weiterklicken – was ein Blättern im Liedblatt bedeutet** (LK2, Bauplan `musik-planung/docs/bauplan-live-weiterklicken.md`).
 * Reine Rechnung: Wohin geht das Blatt, wohin die Markierung, wohin Live – und welches Band steht darüber? Was läuft und
 * wohin „Weiter“ führt, sagt der Kern (`@shared/live/blaettern`), hier kommt nur die Lage der Seiten dazu.
 */
import type { LivePunkt } from '@shared/ct/liveAgenda';
import { blaetternZiel, hierherZiel, type BlattSicht } from '@shared/live/blaettern';
import { seiteNachUmbau, type SeitenHerkunft } from './seiteNachUmbau';

/** Wo das Blatt steht: linke Seite und gewählte (aktive) Seite. Hochkant sind beide gleich. */
export interface BlattStelle {
  links: number;
  aktiv: number;
}

/**
 * **Zu jeder Seite die ID ihres Ablaufpunkts** (−1: keiner) – die eine Stelle dafür. `punkteJeLied` muss zu DIESEN Seiten
 * gehören (`useHeftSeiten`), nicht zum gerade geänderten Ablauf.
 */
export const punkteDerSeiten = (
  owners: readonly SeitenHerkunft[],
  punkteJeLied: readonly number[] | undefined,
): number[] => owners.map((o) => punkteJeLied?.[o.songIdx] ?? -1);

/**
 * **Eine gemerkte Stelle, wie sie jetzt aussieht** – nach dem Drehen: Quer steht nie eine Seite allein (die linke ist
 * höchstens die vorletzte), hochkant gibt es nur eine. Gemerkt bleibt die Stelle, wie sie war: Zurückgedreht stimmt sie wieder.
 */
export function stelleImFormat(s: BlattStelle, seiten: number, maxLinks: number): BlattStelle {
  const links = Math.min(s.links, maxLinks);
  return { links, aktiv: maxLinks < seiten - 1 ? s.aktiv : links };
}

/**
 * **Wo das Blatt eines Ablaufpunkts steht** – ist es schon zu sehen, bleibt das Blatt stehen und es wird nur gewählt. Über die
 * Punkt-ID, nie über das Lied: Dasselbe Lied kann zweimal im Ablauf stehen. `null`: Der Punkt hat keine Seite.
 */
export function stelleFuer(lage: BlattLage, id: number, scrollen: boolean): BlattStelle | null {
  const { links, aktiv, maxLinks, punktJeSeite } = lage;
  if (punktJeSeite[aktiv] === id) return { links, aktiv };
  if (!scrollen && punktJeSeite[links] === id) return { links, aktiv: links };
  if (!scrollen && maxLinks < punktJeSeite.length - 1 && punktJeSeite[links + 1] === id)
    return { links, aktiv: links + 1 };
  const p = punktJeSeite.indexOf(id);
  return p < 0 ? null : { links: Math.min(p, maxLinks), aktiv: p };
}

/**
 * **Eine gemerkte Stelle nach einem Neuaufbau der Seiten** – dieselbe Regel wie beim Blatt selbst (`seiteNachUmbau`), die
 * gewählte Seite bleibt in ihrer Hälfte. Steht das Lied nicht mehr an seinem Platz, bleibt die Stelle, wie sie war.
 */
export function stelleNachUmbau(
  s: BlattStelle,
  alt: readonly SeitenHerkunft[],
  neu: readonly SeitenHerkunft[],
  maxLinks: number,
): BlattStelle {
  const vorher = alt[s.aktiv];
  const ziel = vorher ? seiteNachUmbau(vorher, neu) : -1;
  if (ziel < 0) return s;
  const links = Math.min(Math.max(0, ziel - (s.aktiv > s.links ? 1 : 0)), maxLinks);
  return { links, aktiv: ziel };
}

export interface BlattLage extends BlattStelle {
  /** Letzte linke Seite – im Querformat die vorletzte. */
  maxLinks: number;
  /** Zu jeder Seite die ID ihres Ablaufpunkts (nie die Lied-ID: dasselbe Lied kann zweimal vorkommen). */
  punktJeSeite: readonly number[];
}

export interface WeiterSchritt {
  nach: BlattStelle;
  /** Wohin Live geht; `null` = nur das Blatt (oder die Markierung) bewegt sich. */
  ziel: LivePunkt | null;
}

/** Wie der Punkt heißt: bei Liedern das Lied – die Punkte selbst heißen oft nur „Lied“. */
export const punktName = (p: Pick<LivePunkt, 'title' | 'liedName'>): string =>
  p.liedName || p.title;

/**
 * **Ein „Weiter“ beim Blättern.** `null` = es gibt nichts zu tun (Ende, und Live geht auch nicht weiter).
 *
 * Es zählt das Lied, das **links hinausgeht**. Beim letzten Paar im Querformat rückt nichts mehr nach: Dort bleibt das Blatt
 * stehen, und statt dessen wandert die Markierung nach rechts. Geprüft wird zuerst, was läuft – ein Antippen verschiebt die
 * Markierung ja, ohne zu schalten.
 */
export function weiterSchritt(
  lage: BlattLage,
  liste: readonly LivePunkt[],
  sicht: BlattSicht,
): WeiterSchritt | null {
  const { links, aktiv, maxLinks, punktJeSeite } = lage;
  if (links < maxLinks) {
    const [von, nach] = [punktJeSeite[links], punktJeSeite[links + 1]];
    return {
      nach: { links: links + 1, aktiv: links + 1 },
      ziel: blaetternZiel(liste, sicht, von, nach),
    };
  }
  const rechts = punktJeSeite.length - 1;
  if (rechts < 0) return null;
  const [von, letztes] = [punktJeSeite[links], punktJeSeite[rechts]];
  const nebeneinander = von !== letztes;
  if (
    nebeneinander &&
    sicht.dazu.includes(von) &&
    !(aktiv === rechts && sicht.dazu.includes(letztes))
  )
    return { nach: { links, aktiv: rechts }, ziel: blaetternZiel(liste, sicht, von, letztes) };
  const ziel = blaetternZiel(liste, sicht, letztes, null);
  return ziel && { nach: { links, aktiv: nebeneinander ? rechts : aktiv }, ziel };
}

/**
 * **Welches Lied gehört zum Live-Stand?** Das laufende – sonst das nächste (bei Gebet oder Predigt liegt es schon auf), nach
 * dem letzten Lied das letzte. `mitBlatt`: Punkte, die ein Blatt haben.
 */
export function liedZuLive(
  liste: readonly LivePunkt[],
  sicht: BlattSicht,
  mitBlatt: ReadonlySet<number>,
): number | null {
  if (!sicht.jetzt) return null;
  const laufend = sicht.dazu.find((id) => mitBlatt.has(id));
  if (laufend !== undefined) return laufend;
  const stelle = liste.findIndex((p) => p.id === sicht.jetzt?.id);
  const hat = (p: LivePunkt) => mitBlatt.has(p.id) && !p.weggelassen;
  return (
    (liste.slice(stelle + 1).find(hat) ?? liste.slice(0, stelle).filter(hat).at(-1))?.id ?? null
  );
}

export type LiveBand =
  /** Das offene Lied hat mit dem laufenden Punkt nichts zu tun. */
  | { art: 'schaust'; laeuft: string; zu: number | null; hierher: LivePunkt | null }
  /** Gebet, Predigt …: Es läuft etwas ohne Blatt. */
  | { art: 'jetzt'; name: string; weiter: LivePunkt | null; liedBeginnt: boolean }
  | { art: 'nicht-gestartet'; ziel: LivePunkt | null }
  | { art: 'zu-frueh' }
  | { art: 'alter-start'; name: string }
  | { art: 'ende' };

export interface BandEingabe {
  liste: readonly LivePunkt[];
  sicht: BlattSicht;
  /** Punkte der Lieder, die gerade zu sehen sind. */
  sichtbar: ReadonlySet<number>;
  /** Punkt des gewählten Lieds – darauf zielt „Live hierher“. */
  gewaehlt: number;
  mitBlatt: ReadonlySet<number>;
  scrollen: boolean;
}

/** Was über dem Blatt steht; `null` = das laufende Lied ist zu sehen, kein Band. */
export function liveBand(e: BandEingabe): LiveBand | null {
  const { liste, sicht, sichtbar, mitBlatt } = e;
  if (sicht.art === 'zu-frueh' || sicht.art === 'ende') return { art: sicht.art };
  if (sicht.art === 'nicht-gestartet') return { art: 'nicht-gestartet', ziel: sicht.weiter };
  if (!sicht.jetzt) return null;
  if (sicht.art === 'alter-start') return { art: 'alter-start', name: punktName(sicht.jetzt) };

  const zu = liedZuLive(liste, sicht, mitBlatt);
  const laeuftLied = sicht.dazu.some((id) => mitBlatt.has(id));
  const passend = new Set(sicht.dazu);
  if (zu !== null) passend.add(zu);
  if (e.scrollen) {
    // Beim Scrollen ist das Blatt oft schon beim nächsten Lied (oder nach dem Gebet noch beim vorigen) – das ist kein „nur schauen“.
    const lieder = liste.filter((p) => mitBlatt.has(p.id)).map((p) => p.id);
    const eigene = lieder.flatMap((id, i) => (sicht.dazu.includes(id) ? [i] : []));
    const ab = eigene.at(-1);
    if (ab !== undefined) passend.add(lieder[ab + 1]);
    else if (zu !== null) passend.add(lieder[lieder.indexOf(zu) - 1]);
  }
  if (![...sichtbar].some((id) => passend.has(id)))
    return {
      art: 'schaust',
      laeuft: punktName(sicht.jetzt),
      zu,
      hierher: hierherZiel(liste, e.gewaehlt),
    };
  if (laeuftLied) return null;
  return {
    art: 'jetzt',
    name: punktName(sicht.jetzt),
    weiter: sicht.weiter,
    liedBeginnt: sicht.weiter?.lied === true,
  };
}

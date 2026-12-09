/**
 * **ProPresenter schaltet die Live-Ansicht mit** (A17-1, aus dem Prototyp `bruecke.mjs`, `meldung`/`aufWechsel`). Entscheidet
 * nur, ob und auf welche Stelle geschaltet wird. Den Wechsel selbst schreibt die Brücke **wie ein Klick in der Live-Ansicht**
 * (`wechselBeiKlick` aus `shared/ct/liveVerlauf.ts` samt Ausgleich über `addseconds`) – hier steht keine zweite Rechnung.
 *
 * Entschieden (Alwin 07.12.2026): **nur live** – es zählt, was in ProPresenter live geht (`playlist/active`). Die bloße
 * Auswahl eines leeren Platzhalters schaltet nicht.
 */
import { liveListe } from '../ct/liveAgenda';
import type { CtAgendaItem } from '../ct/typen';
import { punktIdAus, type MerkEintrag } from './typen';

/** Was ProPresenter als live meldet (`playlist/active` → `presentation.playlist`/`item`). */
export interface PpLive {
  playlist: string | null;
  item: string | null;
}

/** Unsere Playlist des aktuellen Termins, wie die Brücke sie kennt. */
export interface UnserePlaylist {
  uuid: string;
  terminId: number;
  merkliste: readonly MerkEintrag[];
}

export interface MitschaltLage {
  /** Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“ (aus = die Brücke schreibt nie den Live-Stand). */
  eingeschaltet: boolean;
  /** Die neue Meldung. */
  meldung: PpLive;
  /** Die vorige Meldung; `null` = dies ist der **Startwert** beim Verbinden – der wird nie geschrieben (§11). */
  vorher: PpLive | null;
  /** Bis wann Meldungen nach unserem eigenen Schreiben nicht zählen (ms) – sonst schaltete die eigene Rückkopplung. */
  sperreBis: number;
  jetzt: number;
  /** Beginn des Termintags (`termintagBeginn`, ms): davor startet die Brücke Live nicht (Regel #1259). */
  termintagAb: number;
  /** Der Termin, den die Brücke gerade betreut. */
  terminId: number;
  playlist: UnserePlaylist | null;
  /** Der Ablauf des Termins. */
  items: readonly CtAgendaItem[];
  /** Die Stelle, auf der ChurchTools gerade steht (`pos_id`), `null` = unbekannt/nie gestartet. */
  ctStelle: number | null;
}

export type MitschaltGrund =
  | 'aus'
  | 'startwert'
  | 'unveraendert'
  | 'nichts-live'
  | 'eigenes-schreiben'
  | 'fremde-playlist'
  | 'anderer-termin'
  | 'kein-punkt'
  | 'nicht-im-ablauf'
  | 'vor-termintag'
  | 'schon-dort';

export type MitschaltZiel = { stelle: number } | { nichts: MitschaltGrund };

/** Die Stelle eines Ablaufpunkts in der Live-Ansicht (1-basiert) – über `liveListe`, wie die Live-Ansicht selbst zählt. */
export function liveStelleVon(
  items: readonly CtAgendaItem[],
  terminId: number,
  punktId: number,
): number {
  return liveListe(items, terminId).findIndex((p) => p.id === punktId) + 1;
}

export function mitschaltZiel(l: MitschaltLage): MitschaltZiel {
  if (!l.eingeschaltet) return { nichts: 'aus' };
  if (l.vorher === null) return { nichts: 'startwert' };
  if (l.meldung.playlist === l.vorher.playlist && l.meldung.item === l.vorher.item) {
    return { nichts: 'unveraendert' };
  }
  if (!l.meldung.item) return { nichts: 'nichts-live' };
  if (l.jetzt < l.sperreBis) return { nichts: 'eigenes-schreiben' };
  if (!l.playlist || l.meldung.playlist !== l.playlist.uuid) return { nichts: 'fremde-playlist' };
  if (l.playlist.terminId !== l.terminId) return { nichts: 'anderer-termin' };
  const merk = l.playlist.merkliste.find((m) => m.uuid === l.meldung.item);
  const punktId = punktIdAus(merk?.key);
  if (punktId === null) return { nichts: 'kein-punkt' };
  const item = l.items.find((i) => i.id === punktId);
  if (!item) return { nichts: 'nicht-im-ablauf' };
  // Überschriften des Ablaufs sind Kopfzeilen in der Playlist – sie haben keine Stelle in der Live-Ansicht.
  const stelle = liveStelleVon(l.items, l.terminId, punktId);
  if (stelle < 1) return { nichts: 'kein-punkt' };
  if (l.jetzt < l.termintagAb) return { nichts: 'vor-termintag' };
  if (stelle === l.ctStelle) return { nichts: 'schon-dort' };
  return { stelle };
}

/**
 * **Live weiterklicken im Liedblatt – die Regeln** (LK1, Bauplan `musik-planung/docs/bauplan-live-weiterklicken.md`, von Alwin
 * freigegeben am 26.12.2026). Reine Rechnung ohne Netz: Was läuft gerade, schaltet dieses Blättern weiter, und wohin?
 *
 * Gerechnet wird mit den Bausteinen der Live-Ansicht (`liveSicht`, `weiterZiel` darin), damit „Weiter“ im Liedblatt genau dorthin
 * führt wie „Weiter“ im Dienstplaner. Lieder werden über die **ID des Ablaufpunkts** angesprochen, nie über die Lied-ID: Dasselbe
 * Lied kann zweimal im Ablauf stehen.
 */
import type { Betriebsart, LivePunkt, LiveStand } from '../ct/liveAgenda';
import { liveSicht } from '../ct/liveSicht';

export interface BlattEingabe {
  /** Die Live-Liste (`liveListe`) aus dem **rohen** Ablauf. */
  liste: readonly LivePunkt[];
  /** Der Stand, wie ChurchTools ihn liefert. */
  stand: LiveStand | null;
  betriebsart: Betriebsart;
  /** Jetzt in der Uhr von ChurchTools (ms). */
  jetzt: number;
  /** Tag des Termins (`JJJJ-MM-TT`, Uhr der Gemeinde). */
  tag: string;
  zeitzone: string;
}

export interface BlattSicht {
  /**
   * `laeuft`: ein Punkt ist dran. `nicht-gestartet`: „Starten“ geht. `zu-frueh`: nicht gestartet und noch vor dem Termintag.
   * `alter-start`: Live läuft in ChurchTools seit **vor** dem Termintag (Test, Versehen) – Blättern schaltet dann nicht, sonst
   * schöbe eine Probe einen vergessenen Stand weiter. `ende`: der Ablauf ist vorbei.
   */
  art: 'laeuft' | 'nicht-gestartet' | 'zu-frueh' | 'alter-start' | 'ende';
  /** Der Punkt, auf dem Live steht – nur, wenn wirklich geschaltet ist (nie „laut Plan“). */
  jetzt: LivePunkt | null;
  /** Der Punkt und was an ihm hängt (Lieder ohne Dauer, Weggelassenes direkt danach): IDs. */
  dazu: number[];
  /** Wohin „Weiter“ (oder „Starten“) führt – `null` beim letzten Punkt: „Ende“ gibt es nur im Dienstplaner. */
  weiter: LivePunkt | null;
}

/** Wird von „Weiter“ übersprungen – dieselben zwei Fälle wie in `naechsteStelle`. */
const haengtAnVorigem = (p: LivePunkt) => p.liedOhneDauer || p.weggelassen;

export function blattSicht(e: BlattEingabe): BlattSicht {
  // Ohne Verlauf: Der ändert nur wirksamen Beginn und Zusatzzeit, nicht den Punkt und nicht „Weiter“.
  const s = liveSicht({ ...e, verlauf: [], versatz: 0 });
  if (s.lage.art === 'ende') return { art: 'ende', jetzt: null, dazu: [], weiter: null };
  if (s.lage.art === 'nach-plan') {
    const art = s.startGesperrt ? 'zu-frueh' : 'nicht-gestartet';
    return { art, jetzt: null, dazu: [], weiter: s.weiterPunkt };
  }
  const dazu = [s.lage.jetzt.id];
  for (let i = s.lage.stelle; i < e.liste.length && haengtAnVorigem(e.liste[i]); i++) {
    dazu.push(e.liste[i].id);
  }
  const art = s.altStart === null ? 'laeuft' : 'alter-start';
  return { art, jetzt: s.lage.jetzt, dazu, weiter: s.weiterPunkt };
}

/**
 * **Schaltet dieses Weiterblättern?** Liefert den Punkt, auf den Live geht – oder `null`: Dann bewegt sich nur das Blatt.
 *
 * Geschaltet wird genau **ein** Schritt, wenn das verlassene Lied (`von`) läuft und das nächste (`nach`) nicht mehr dazugehört.
 * `nach: null` = es gibt kein nächstes Lied (noch ein „Weiter“ beim letzten: auf den Punkt danach, z. B. den Segen).
 * Zurückblättern schaltet nie, ein nicht gestartetes Live auch nicht.
 */
export function blaetternZiel(
  liste: readonly LivePunkt[],
  sicht: BlattSicht,
  von: number,
  nach: number | null,
): LivePunkt | null {
  if (sicht.art !== 'laeuft' || !sicht.dazu.includes(von)) return null;
  if (nach !== null) {
    const stelle = (id: number) => liste.findIndex((p) => p.id === id);
    if (stelle(nach) <= stelle(von) || sicht.dazu.includes(nach)) return null;
  }
  return sicht.weiter;
}

/**
 * **„Live hierher“**: der Punkt, auf den Live für dieses Lied geht. Ein Lied ohne Dauer hängt am Punkt davor, also dorthin.
 * `null`, wenn das Lied weggelassen ist, nicht (mehr) im Ablauf steht oder an keinem Punkt hängt.
 */
export function hierherZiel(liste: readonly LivePunkt[], punktId: number): LivePunkt | null {
  let i = liste.findIndex((p) => p.id === punktId);
  if (i < 0 || liste[i].weggelassen) return null;
  while (i >= 0 && haengtAnVorigem(liste[i])) i--;
  return liste[i] ?? null;
}

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLaden } from '@ui/ct/useLaden';
import type { EtikettTon } from '@ui/bedienung/Etikett';
import { funktionen } from '../services/funktionen';
import { schluessel } from './abfrageSchluessel';
import type { KurzStand } from '../services/ctEinrichtung';

export interface EinrichtungsZeile {
  hinweis: string;
  etikett?: { text: string; ton: EtikettTon };
}

/** Was die volle Prüfung ergab; `null`: noch nicht geprüft oder nicht prüfbar. */
export type Pruefergebnis = 'ok' | 'offen' | null;

/**
 * Was die Zeile „Einrichtung“ sagt. Ohne Antwort (lädt, Aussetzer) behauptet sie nichts, und grün wird sie erst nach einer vollen
 * Prüfung: Dass die Einrichtung einmal fertig war, heißt nicht, dass heute noch alle Rechte da sind.
 */
export function einrichtungsZeile(
  kurz: KurzStand | null,
  geprueft: Pruefergebnis,
): EinrichtungsZeile {
  const offen = { text: 'offen', ton: 'rot' } as const;
  if (kurz === 'offen')
    return {
      hinweis: 'Die App findet ihre Einstellungen in ChurchTools nicht. Hier siehst du, was fehlt.',
      etikett: offen,
    };
  if (kurz === 'angefangen')
    return { hinweis: 'Die Einrichtung ist noch nicht fertig.', etikett: offen };
  const hinweis =
    kurz === 'ohneAuswahl'
      ? 'Wer die App nutzt, ist noch nicht festgelegt.'
      : 'Prüfen, ob alle die nötigen Rechte haben';
  if (geprueft === 'offen') return { hinweis, etikett: offen };
  if (kurz === 'fertig' && geprueft === 'ok')
    return { hinweis, etikett: { text: 'eingerichtet', ton: 'gruen' } };
  return { hinweis };
}

/**
 * Die Einrichtung in ChurchTools (ER-5a) – `zeile` ist `null`, wo es sie nicht gibt (eigener Server, keine Admin-Person).
 *
 * Nachgesehen wird bei jedem Öffnen der Einstellungen frisch und ohne Zwischenspeicher: Ein gemerktes „offen“ wäre nach dem
 * Einrichten falsch.
 */
export function useEinrichtung(isAdmin: boolean) {
  const gibtEs = funktionen.einrichtung && isAdmin;
  const qc = useQueryClient();
  const [offen, setOffen] = useState(false);
  const [geprueft, setGeprueft] = useState<Pruefergebnis>(null);
  const { stand, neu } = useLaden(
    () => (gibtEs ? import('../services/ctEinrichtung').then((m) => m.kurzStand()) : null),
    [gibtEs],
    { behalten: true },
  );
  const kurz = stand.art === 'fertig' ? stand.daten : null;
  return {
    zeile: gibtEs ? einrichtungsZeile(kurz, geprueft) : null,
    offen: gibtEs && offen,
    oeffnen: () => setOffen(true),
    schliessen: () => {
      setOffen(false);
      neu();
    },
    setGeprueft,
    /** Einstellungen und Rechte (Team-Notizen) können sich geändert haben. */
    neuLaden: () => {
      void qc.invalidateQueries({ queryKey: schluessel.gemeindeKonfiguration() });
      void qc.invalidateQueries({ queryKey: ['capabilities'] });
    },
  };
}

export type EinrichtungsHook = ReturnType<typeof useEinrichtung>;

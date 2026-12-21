import { useEffect, useState } from 'react';
import type { Betriebsart } from '@shared/ct/liveAgenda';
import {
  gleicheWerte,
  STANDARD_EINSTELLUNGEN,
  werteAus,
  type DienstplanerEinstellungen,
  type EinstellungenStand,
} from '@shared/dienstplan/liveEinstellungen';
import { ladeEinstellungen } from './ladeEinstellungen';

/** Wie oft die Einstellungen nachgelesen werden, solange die Live-Ansicht offen ist – ändert ein Planer sie, folgt jedes Gerät. */
export const BETRIEBSART_TAKT_MS = 30_000;
/** Nach einem Fehler früher: Ein Aussetzer beim Öffnen soll die Live-Ansicht nicht lange auf dem Standard lassen. */
export const BETRIEBSART_NOCHMAL_MS = 5_000;

/**
 * **Die Einstellungen der Live-Ansicht für alle** (L4-2: Betriebsart; 21.12.2026: ob Leitungen ohne Einteilung steuern): sofort
 * lesen, dann alle 30 s (nach einem Fehler alle 5 s). Bis zur ersten Antwort und bei einem Fehler gilt der Standard – **ein
 * Lesefehler ändert nie schon gelesene Einstellungen** (vorübergehend ist nicht ungültig): Sie bleiben stehen, bis ein Lesen
 * gelingt.
 */
export function useLiveEinstellungen(
  lesen: () => Promise<EinstellungenStand> = ladeEinstellungen,
): DienstplanerEinstellungen {
  const [werte, setWerte] = useState<DienstplanerEinstellungen>(STANDARD_EINSTELLUNGEN);

  useEffect(() => {
    let aus = false;
    let timer: number | undefined;
    const holen = () => {
      lesen().then(
        (stand) => {
          if (aus) return;
          if (stand.fehler === null)
            setWerte((alt) => (gleicheWerte(alt, stand) ? alt : werteAus(stand)));
          timer = window.setTimeout(
            holen,
            stand.fehler === null ? BETRIEBSART_TAKT_MS : BETRIEBSART_NOCHMAL_MS,
          );
        },
        () => {
          if (!aus) timer = window.setTimeout(holen, BETRIEBSART_NOCHMAL_MS);
        },
      );
    };
    holen();
    return () => {
      aus = true;
      window.clearTimeout(timer);
    };
  }, [lesen]);

  return werte;
}

/** **Nur die Betriebsart** (Bühne) – dieselbe Abfrage wie `useLiveEinstellungen`. */
export function useBetriebsart(
  lesen: () => Promise<EinstellungenStand> = ladeEinstellungen,
): Betriebsart {
  return useLiveEinstellungen(lesen).betriebsart;
}

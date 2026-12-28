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

/** Was die Zeile „Einrichtung“ sagt. Ohne Antwort (lädt, Aussetzer) behauptet sie nichts. */
export function einrichtungsZeile(
  kurz: KurzStand | null,
  /** Ergebnis der letzten vollen Prüfung in dieser Sitzung. */
  luecke: boolean,
): EinrichtungsZeile {
  const offen = { text: 'offen', ton: 'rot' } as const;
  switch (kurz) {
    case 'offen':
      return {
        hinweis:
          'Die App findet ihre Einstellungen in ChurchTools nicht. Hier siehst du, was fehlt.',
        etikett: offen,
      };
    case 'angefangen':
      return { hinweis: 'Die Einrichtung ist noch nicht fertig.', etikett: offen };
    case 'ohneAuswahl':
      return { hinweis: 'Wer die App nutzt, ist noch nicht festgelegt.' };
    case 'fertig':
      return {
        hinweis: 'Wer die App nutzen darf',
        etikett: luecke ? offen : { text: 'eingerichtet', ton: 'gruen' },
      };
    case null:
      return { hinweis: 'Wer die App nutzen darf' };
  }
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
  const [luecke, setLuecke] = useState(false);
  const { stand, neu } = useLaden(
    () => (gibtEs ? import('../services/ctEinrichtung').then((m) => m.kurzStand()) : null),
    [gibtEs],
    { behalten: true },
  );
  const kurz = stand.art === 'fertig' ? stand.daten : null;
  return {
    zeile: gibtEs ? einrichtungsZeile(kurz, luecke) : null,
    offen: gibtEs && offen,
    oeffnen: () => setOffen(true),
    schliessen: () => {
      setOffen(false);
      neu();
    },
    setLuecke,
    /** Einstellungen und Rechte (Team-Notizen) können sich geändert haben. */
    neuLaden: () => {
      void qc.invalidateQueries({ queryKey: schluessel.gemeindeKonfiguration() });
      void qc.invalidateQueries({ queryKey: ['capabilities'] });
    },
  };
}

export type EinrichtungsHook = ReturnType<typeof useEinrichtung>;

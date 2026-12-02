import { useState } from 'react';
import { usePersonenSuche } from '@ui/bedienung/usePersonenSuche';
import type { Gefunden, NeuePerson } from './vonHand';

/** Die Schritte der Personenwahl (`PersonWahlFenster`). */
export type PersonWahlSchritt = 'suchen' | 'neu' | 'doppelt';

/** Der Zustand der Personenwahl – im Fenster des Aufrufers gehalten. */
export function usePersonWahl(zugestimmt: NeuePerson['zugestimmt']) {
  const [schritt, setSchritt] = useState<PersonWahlSchritt>('suchen');
  const suche = usePersonenSuche();
  const [neu, setNeu] = useState<NeuePerson>({
    vor: '',
    nach: '',
    geburtstag: null,
    email: null,
    zugestimmt,
  });
  const [gleiche, setGleiche] = useState<Gefunden[]>([]);
  return { schritt, setSchritt, suche, neu, setNeu, gleiche, setGleiche };
}

export type PersonWahlZustand = ReturnType<typeof usePersonWahl>;

import { useState } from 'react';
import { handPlatz, type HandLage, type HandPlatz } from '@shared/anmeldung/vonHand';

/**
 * **Platz oder Warteliste, samt der Antwort im Fenster** – für Von Hand, Person dazu und Zurückholen. Das Ja gilt nur für
 * genau die Frage, die da stand: Ändert sich die Lage, während das Fenster offen ist, wird neu gefragt.
 */
export function usePlatz(
  lage: HandLage,
  neueAnmeldung: boolean,
): { platz: HandPlatz; onJa: (ja: boolean) => void } {
  const [jaZu, setJaZu] = useState<string | null>(null);
  const frage = JSON.stringify(handPlatz(lage, false, neueAnmeldung).anheben);
  return {
    platz: handPlatz(lage, jaZu === frage, neueAnmeldung),
    onJa: (ja) => setJaZu(ja ? frage : null),
  };
}

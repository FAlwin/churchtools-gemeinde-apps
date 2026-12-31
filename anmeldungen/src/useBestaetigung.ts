import { useEffect, useState } from 'react';
import type { AblaufStand } from './ablaeufe';
import { bestaetigungLautGruppe } from './einrichten';

/**
 * Schickt ChurchTools beim Bestätigen oder Nachrücken unsere Mail? Das sagen die Abläufe. Mitarbeiter sehen sie womöglich nicht –
 * dann sagt es die Einstellung der Gruppe. Ohne diesen Blick böte die Liste „Mail schreiben“ an, obwohl die Mail schon kommt.
 */
export function useBestaetigung(id: number, ablauf: AblaufStand | 'fehler' | null): boolean {
  const [lautGruppe, setLautGruppe] = useState(false);
  const unlesbar = ablauf === 'fehler';
  useEffect(() => {
    if (!unlesbar) return;
    let weg = false;
    bestaetigungLautGruppe(id).then(
      (ja) => {
        if (!weg) setLautGruppe(ja);
      },
      (x: unknown) => console.warn('Standard-Mail nicht gelesen', x),
    );
    return () => {
      weg = true;
    };
  }, [id, unlesbar]);
  return ablauf === 'fehler' ? lautGruppe : !!ablauf?.platz;
}

/**
 * H3: Schickt ChurchTools bei einer Anfrage „Anfrage eingegangen“? Der Ablauf dazu entsteht zusammen mit denen für die
 * Bestätigung – wer die Abläufe nicht lesen darf (Mitarbeiter), für den gilt darum deren Stand.
 */
export const anfrageMailAn = (ablauf: AblaufStand | 'fehler' | null, mitBestaetigung: boolean) =>
  ablauf === 'fehler' ? mitBestaetigung : !!ablauf?.anfrage;

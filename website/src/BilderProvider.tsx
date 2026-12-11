import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { useLaden } from '@ui/ct/useLaden';
import { bildHochladen, bilderLageLesen } from './bildablage';
import { BilderKontext, type BilderWert } from './bilderKontext';
import type { EntwurfsOrt } from './daten';

/** Liest die Bildablage der Seite (einmal, auf Anforderung) und reicht sie an alle Bildfelder weiter – siehe `bilderKontext.ts`. */
export function BilderProvider({ ort, children }: { ort: EntwurfsOrt; children: ReactNode }) {
  const { modul, kategorie } = ort;
  const [an, setAn] = useState(false);
  const anfordern = useCallback(() => setAn(true), []);
  const { stand, neu, setze } = useLaden(
    () => (an ? bilderLageLesen({ modul, kategorie }) : null),
    [an, modul, kategorie],
    { behalten: true },
  );
  const standRef = useRef(stand);
  standRef.current = stand;
  const hochladen = useCallback<BilderWert['hochladen']>(
    async (datei, fortschritt) => {
      const s = standRef.current;
      if (s.art !== 'fertig' || !s.daten.ablage)
        throw new ApiError(409, 'Die Bildablage ist nicht eingerichtet.');
      const r = await bildHochladen(s.daten.ablage, datei, fortschritt);
      setze({ ablage: s.daten.ablage, bilder: r.liste });
      return r.neu;
    },
    [setze],
  );
  const wert = useMemo(
    () => ({ stand, anfordern, neu, hochladen }),
    [stand, anfordern, neu, hochladen],
  );
  return <BilderKontext.Provider value={wert}>{children}</BilderKontext.Provider>;
}

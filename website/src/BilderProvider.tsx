import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { useLaden } from '@ui/ct/useLaden';
import { bildHochladen, bildLoeschen, bilderLageLesen } from './bildablage';
import { BilderKontext, type BilderWert } from './bilderKontext';
import { ladeBenutzung, type EntwurfsOrt, type FreigabeKategorien } from './daten';

/** Liest die Bildablage der Seite (einmal, auf Anforderung) und reicht sie an alle Bildfelder weiter – siehe `bilderKontext.ts`. */
export function BilderProvider({
  ort,
  loeschen: loeschenOrt,
  children,
}: {
  ort: EntwurfsOrt;
  /**
   * Die Kategorien, in denen das Bild benutzt sein kann (Entwürfe, alle Veröffentlicht-Kategorien) – **nur für die Leitung der
   * Website** (W4-2b, E-W34). Fehlt es, gibt es im Fenster kein „Löschen“.
   */
  loeschen?: FreigabeKategorien;
  children: ReactNode;
}) {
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
  const loeschen = useMemo<BilderWert['loeschen']>(
    () =>
      loeschenOrt
        ? {
            benutzung: (bild, ausserdem, name) =>
              ladeBenutzung(loeschenOrt, bild.bild.id, ausserdem, name),
            ausfuehren: async (bild, ausserdem, name) => {
              const s = standRef.current;
              if (s.art !== 'fertig' || !s.daten.ablage)
                throw new ApiError(409, 'Die Bildablage ist nicht eingerichtet.');
              const liste = await bildLoeschen(s.daten.ablage, bild, () =>
                ladeBenutzung(loeschenOrt, bild.bild.id, ausserdem, name),
              );
              setze({ ablage: s.daten.ablage, bilder: liste });
            },
          }
        : null,
    [loeschenOrt, setze],
  );
  const wert = useMemo(
    () => ({ stand, anfordern, neu, hochladen, loeschen }),
    [stand, anfordern, neu, hochladen, loeschen],
  );
  return <BilderKontext.Provider value={wert}>{children}</BilderKontext.Provider>;
}

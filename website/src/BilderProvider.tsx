import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { useLaden } from '@ui/ct/useLaden';
import { bildHochladen, bildLoeschen, bilderLageLesen, schriftHochladen } from './bildablage';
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
      // Die Schriften bleiben, wie gelesen – ein Bild-Upload ändert sie nicht.
      setze({ ablage: s.daten.ablage, bilder: r.liste, schriften: s.daten.schriften });
      return r.neu;
    },
    [setze],
  );
  const schriftHochladenWert = useCallback<BilderWert['schriftHochladen']>(
    async (datei, fortschritt) => {
      const s = standRef.current;
      if (s.art !== 'fertig' || !s.daten.ablage)
        throw new ApiError(409, 'Die Bildablage ist nicht eingerichtet.');
      const r = await schriftHochladen(s.daten.ablage, datei, fortschritt);
      // Beide Listen aus demselben Nachlesen – nicht die Bilder mit altem Stand.
      setze({ ablage: s.daten.ablage, bilder: r.bilder, schriften: r.schriften });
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
              // Die Schriften bleiben, wie gelesen – ein Löschen betrifft nur Bilder.
              setze({ ablage: s.daten.ablage, bilder: liste, schriften: s.daten.schriften });
            },
          }
        : null,
    [loeschenOrt, setze],
  );
  const wert = useMemo(
    () => ({
      stand,
      anfordern,
      neu,
      hochladen,
      schriftHochladen: schriftHochladenWert,
      loeschen,
    }),
    [stand, anfordern, neu, hochladen, schriftHochladenWert, loeschen],
  );
  return <BilderKontext.Provider value={wert}>{children}</BilderKontext.Provider>;
}

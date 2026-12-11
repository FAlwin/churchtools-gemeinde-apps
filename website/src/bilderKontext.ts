import { createContext, useContext } from 'react';
import { ApiError } from '@ui/ct/fehler';
import type { Ladestand } from '@ui/ct/useLaden';
import type { AblageBild, AblageSchrift } from '@shared/website/bilder';
import type { Benutzung } from '@shared/website/bildBenutzung';
import type { BilderLage } from './bildablage';

/**
 * **Die Bildablage für alle Bildfelder und das Fenster „Bild wählen“ einer Seite** (W4-2a): Wo sie liegt und was darin liegt wird
 * **einmal** gelesen (erst, wenn ein Bildfeld es braucht – `anfordern`) und von allen geteilt: Das Bildfeld zeigt daraus
 * Name und Maße, das Fenster die Kacheln. Hochladen hängt das neue Bild an und setzt die frisch gelesene Liste. Den Anbieter
 * (`BilderProvider`) setzen die Seitenarbeit, der Reiter „Aussehen“ (Logo W4-3a, eigene Schriften W4-3b) und der Reiter „Freigaben“
 * (die Vorschau dort braucht die Schriften); ohne ihn (Tests) ist nichts zu lesen.
 *
 * **Bilder und Schriften liegen in derselben Wiki-Seite** (W4-3b): `stand.daten` trägt beide Listen, aus demselben Lesen. Wer
 * eine eigene Schrift braucht (Vorschau, Fenster „Eigene Schrift“), ruft ebenfalls `anfordern`.
 */
export interface BilderWert {
  /** `aus`: nichts angefordert oder keine Ablage zu lesen (z. B. außerhalb der Seitenarbeit). */
  stand: Ladestand<BilderLage>;
  /** Das erste Bildfeld ruft das: ab jetzt wird gelesen. */
  anfordern: () => void;
  /** „Erneut versuchen“ – liest leise neu, das Alte bleibt stehen. */
  neu: () => void;
  /** Verkleinern, hochladen, in der Liste wiederfinden – wirft mit einer Meldung für das Fenster. */
  hochladen: (datei: File, fortschritt?: (anteil: number) => void) => Promise<AblageBild>;
  /**
   * **Eine Schrift hochladen** (W4-3b): prüfen (nur WOFF2, höchstens 1 MB), hochladen, in der Liste wiederfinden – wirft mit einer
   * Meldung für das Fenster; setzt danach die frisch gelesenen Listen der Bilder UND Schriften.
   */
  schriftHochladen: (datei: File, fortschritt?: (anteil: number) => void) => Promise<AblageSchrift>;
  /**
   * **Löschen** (W4-2b, E-W34) – nur für die Leitung der Website; `null`: Es gibt hier kein Löschen (Redakteure, Leitung einer
   * Untergruppe, außerhalb der Seitenarbeit). `ausserdem`: Kennungen, die gerade im Fenster gewählt sind (das Bild im Baustein,
   * das Logo), `ausserdemName`: wie die Zeile „Wird benutzt auf …“ diese Stelle nennt (Vorgabe „Dieser Baustein“).
   */
  loeschen: {
    /** Wo steckt das Bild? Frisch gelesen, bei jedem Aufruf. */
    benutzung: (
      bild: AblageBild,
      ausserdem?: readonly string[],
      ausserdemName?: string,
    ) => Promise<Benutzung>;
    /** Frisch prüfen, löschen, die Liste nachlesen – wirft mit einer Meldung für das Fenster; setzt danach die frische Liste. */
    ausfuehren: (
      bild: AblageBild,
      ausserdem?: readonly string[],
      ausserdemName?: string,
    ) => Promise<void>;
  } | null;
}

export const OHNE_BILDER: BilderWert = {
  stand: { art: 'aus' },
  anfordern: () => {},
  neu: () => {},
  hochladen: () => Promise.reject(new ApiError(409, 'Die Bildablage ist nicht eingerichtet.')),
  schriftHochladen: () =>
    Promise.reject(new ApiError(409, 'Die Bildablage ist nicht eingerichtet.')),
  loeschen: null,
};

export const BilderKontext = createContext<BilderWert>(OHNE_BILDER);

export const useBilder = (): BilderWert => useContext(BilderKontext);

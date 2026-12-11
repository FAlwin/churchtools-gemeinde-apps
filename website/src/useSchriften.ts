import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { schriftSchluessel } from '@shared/website/schriften';
import type { AblageSchrift } from '@shared/website/bilder';
import {
  KEINE_SCHRIFT,
  eigenerLader,
  schriftspeicher,
  type LaderFuer,
  type Schriftspeicher,
} from './schriftLader';

/** Eine eigene Schrift, die die Einstellungen gerade brauchen: ihre Datei (der Schlüssel) und der Name, den die Gemeinde ihr gab. */
export interface GebrauchteEigene {
  datei: string;
  name: string;
}

/**
 * **Die Schriften, die die Vorschau gerade braucht** (`dateien` = die Dateien der gewählten Schriften,
 * `schriftDateien` in `@shared/website/schriften`). Lädt sie über den Zwischenspeicher (nur diese, nie alle) und liefert die
 * `schriftAdresse` für den Renderer – bis eine Datei da ist `data:,` (Ersatzschrift). Ändert sich, was geladen ist, bekommt der
 * Aufrufer eine neue Funktion und zeichnet neu.
 *
 * `fehler`: Eine der gebrauchten Schriften ließ sich nicht laden – leiser Hinweis; `nochmal()` versucht es erneut. Der
 * Versuch wiederholt sich auch von selbst, sobald sich die Wahl ändert oder die Vorschau neu erscheint.
 *
 * **Eigene Schriften (W4-3b) – drei Zustände, sauber getrennt** (`eigene`):
 *  - **(a) Liste nicht da** (`liste === null`: noch nicht gelesen, Lesefehler, keine Ablage, kein `BilderProvider`): still die
 *    Ersatzschrift, **kein** „fehlt“, kein Laden.
 *  - **(b) Liste fertig gelesen, Datei nicht darin** → `fehlt` nennt den Namen. Das wird bei **jedem Zeichnen aus der aktuellen
 *    Liste abgeleitet**, nicht irgendwo gemerkt: Es verschwindet von selbst, sobald die Liste die Datei wieder enthält.
 *  - **(c) Datei in der Liste, Laden scheitert** (Netz, HTTP-Fehler, keine `wOF2`-Kennung): vorübergehend wie bei den
 *    Auswahl-Schriften – `fehler`, der nächste Bedarf versucht neu.
 * Sobald eine gebrauchte eigene Schrift in der Liste auftaucht, wird sie geladen (die Liste kommt meist erst nach dem Zeichnen).
 */
export function useSchriften(
  dateien: readonly string[],
  speicher: Schriftspeicher = schriftspeicher,
  eigene?: {
    /** Die eigenen Schriften der Einstellungen (für „fehlt“ mit Namen). */
    gebraucht: readonly GebrauchteEigene[];
    /** Die Schriften der Ablage, fertig gelesen – `null`: nicht da (a). */
    liste: readonly AblageSchrift[] | null;
  },
) {
  const schluessel = dateien.join('|');
  const [versuch, setVersuch] = useState(0);
  const stand = useSyncExternalStore(speicher.abonnieren, speicher.schnappschuss);

  const liste = eigene?.liste ?? null;
  const gebraucht = eigene?.gebraucht;
  // Welche der Dateien in der Liste stehen – wechselt das, muss neu angefordert werden (ein Lader ist erst jetzt bekannt).
  const dabei = useMemo(() => {
    if (liste === null) return '';
    const da = new Set(liste.map((s) => schriftSchluessel(s.dateiId)));
    return dateien.filter((d) => da.has(d)).join('|');
  }, [liste, dateien]);
  const listeRef = useRef(liste);
  listeRef.current = liste;

  useEffect(() => {
    const laderFuer: LaderFuer = (datei) => {
      const s = listeRef.current?.find((x) => schriftSchluessel(x.dateiId) === datei);
      return s ? eigenerLader(s.adresse) : undefined;
    };
    speicher.anfordern(schluessel === '' ? [] : schluessel.split('|'), laderFuer);
  }, [speicher, schluessel, versuch, dabei]);

  const adresse = useCallback(
    (datei: string) => speicher.adresse(datei) ?? KEINE_SCHRIFT,
    // `stand` ändert sich, wenn etwas geladen ist – dann muss die Vorschau eine neue Funktion sehen.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- gewollt: neue Funktion bei neuem Stand
    [speicher, stand],
  );
  const fehler = dateien.some((d) => speicher.gescheitertFuer(d));
  const nochmal = useCallback(() => setVersuch((v) => v + 1), []);

  // (b): nur bei fertig gelesener Liste – aus der Liste von jetzt abgeleitet, nie gemerkt.
  const fehlt =
    liste === null || gebraucht === undefined
      ? []
      : [
          ...new Set(
            gebraucht
              .filter((g) => !liste.some((s) => schriftSchluessel(s.dateiId) === g.datei))
              .map((g) => g.name),
          ),
        ];
  /** Ist der letzte Versuch für diese Datei gescheitert? (Für die Zeile im Fenster „Eigene Schrift“: „Vorschau nicht verfügbar“.) */
  const gescheitert = (datei: string): boolean => speicher.gescheitertFuer(datei);
  return { adresse, fehler, gescheitert, nochmal, fehlt };
}

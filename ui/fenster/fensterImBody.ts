import { createContext } from 'react';

/**
 * **Ausnahme: Fenster aus einer Fläche, die selbst an `body` hängt** (Live-Ansicht, 03.12.2026: deckt die Leiste von ChurchTools,
 * `z-index: var(--ebene-vollflaeche)`). `#root` ist in der Erweiterung ein eigener Stapel (`transform`) UNTER jedem `body`-Kind mit
 * `z-index` – ein Fenster darin läge hinter dieser Fläche, egal wie hoch seine Zahl ist (gemessen: „Live zurücksetzen?“ war
 * unsichtbar). Die Fläche stellt dafür `FensterImBody` auf `true`; ihre Fenster hängen dann ebenfalls an `body` (im App-Bereich,
 * `FensterEbene`) und liegen mit `--ebene-fenster`/`--ebene-bestaetigung` über ihr. Alles andere bleibt in `#root`.
 */
export const FensterImBody = createContext(false);

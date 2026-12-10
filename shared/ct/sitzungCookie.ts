/**
 * Das ChurchTools-Session-Cookie aus den `Set-Cookie`-Zeilen lesen (`name=value`) – EINE Regel für den Server und die
 * ProPresenter-Brücke (A17-2a; bis dahin nur in `server/src/services/ctAuth.ts`).
 *
 * **Der Name trägt eine Fassungsnummer, und ChurchTools hat sie erhoeht (#381).** Gemessen am
 * 03.09.2026 an 3.136.2 antwortet die Anmeldung mit drei `Set-Cookie`-Zeilen:
 *
 * ```
 * ChurchTools_ct_<gemeinde>=;   expires=Thu, 01-Jan-1970 …  Max-Age=0   <- wird gelöscht
 * ChurchTools_ct_<gemeinde>=;   expires=Thu, 01-Jan-1970 …  Max-Age=0   <- nochmal, Partitioned
 * ChurchToolsV2_ct_<gemeinde>=<wert>; Max-Age=86399                      <- das gültige
 * ```
 *
 * Der frühere Ausdruck `/^(ChurchTools_[^=]+=[^;]+)/` fand davon **nichts**: Beim neuen Namen steht
 * hinter `ChurchTools` ein `V2` statt des `_`, und beim alten ist der Wert leer. Ergebnis war
 * `502 Keine Session von ChurchTools erhalten.` – und weil dieser Zweig stumm war, stand im
 * Container-Log dazu keine Zeile.
 *
 * **Zwei Regeln, damit das nicht wieder bricht:**
 *  - Der **Wert darf nicht leer sein** – ein Lösch-Cookie (`Max-Age=0`) ist keine Sitzung. Das
 *    erledigt `[^;]+`, aber es ist der Grund, warum dort kein `*` stehen darf.
 *  - Bei mehreren Treffern gewinnt die **höhere Fassungsnummer**. Damit trägt diese Stelle ein
 *    künftiges `ChurchToolsV3_` von selbst, statt beim nächsten Mal wieder auszufallen. Ein
 *    „nimm das erste" oder „nimm das letzte" wäre eine Annahme ueber die Reihenfolge der Header –
 *    die Fassungsnummer ist die Aussage, die ChurchTools selbst mitschickt.
 */
export function sitzungsCookieAus(zeilen: readonly string[]): string | null {
  let bestes: string | null = null;
  let besteFassung = -1;
  for (const c of zeilen) {
    // Ohne Fassungsnummer (`ChurchTools_…`) gilt Fassung 1 – sie ist die älteste bekannte Form.
    const match = c.match(/^(ChurchTools(?:V(\d+))?_[^=]+=[^;]+)/);
    if (!match) continue;
    const fassung = match[2] === undefined ? 1 : Number(match[2]);
    if (fassung > besteFassung) {
      besteFassung = fassung;
      bestes = match[1];
    }
  }
  return bestes;
}

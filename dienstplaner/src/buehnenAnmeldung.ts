/**
 * **Die Anmeldung der Bühne** (A17-4): Die Seite läuft tagelang in ProPresenter, die ChurchTools-Sitzung aber nur genau 24 h
 * (Benutzen verlängert sie nicht, gemessen A17-0), und die Web-Füllung hält das Cookie nicht einmal zuverlässig (Messung §7).
 * Deshalb meldet sich die Bühne selbst neu an – mit dem Schlüssel hinter dem `#` ihrer Adresse:
 * - **„niemand angemeldet“** (`fehlerAus` hat schon nachgefragt) → `neuAnmelden`: `GET /api/whoami?login_token=…`, derselbe Weg
 *   wie die Brücke (`shared/ct/ctVerbindung.ts`), **höchstens einmal je Minute** (`ANMELDE_ABSTAND_MS`, auch für mehrere
 *   gleichzeitige Leser – darum hier im Modul, nicht im Zustand einer Komponente);
 * - **vor Ablauf der 24 h** lädt die Seite neu, mit dem Schlüssel wieder vor dem `#` (`neuLadenAdresse`, `ERNEUERN_MS` wie die
 *   Brücke).
 *
 * **Der Schlüssel steht in keiner Meldung:** `neuAnmelden` liefert nur ein Wort, nie einen Fehlertext, und die Anfrage geht nicht
 * über `ctAnfrage` (dessen Fehler tragen die Adresse nicht, aber so kann es auch niemand später ändern).
 */
import { useEffect } from 'react';
import { ANMELDE_ABSTAND_MS, ERNEUERN_MS } from '@shared/ct/ctVerbindung';
import { whoamiId } from '@shared/ct/whoami';
import { ctBasis } from '@ui/ct/basis';

/** `ok` = angemeldet; `abgelehnt` = ChurchTools nimmt den Schlüssel nicht; `weg` = unklar/vorübergehend; `warten` = zu früh. */
export type Neuanmeldung = 'ok' | 'abgelehnt' | 'weg' | 'warten';

let letzterVersuch = -Infinity;

/** Nur für Tests: die Sperre „einmal je Minute“ vergessen. */
export function _anmeldeSperreLoesen(): void {
  letzterVersuch = -Infinity;
}

export async function neuAnmelden(schluessel: string, jetzt = Date.now()): Promise<Neuanmeldung> {
  if (jetzt - letzterVersuch < ANMELDE_ABSTAND_MS) return 'warten';
  letzterVersuch = jetzt;
  try {
    const res = await fetch(
      `${ctBasis()}/api/whoami?login_token=${encodeURIComponent(schluessel)}`,
      {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      },
    );
    // Wie die Brücke: 401/403 = der Schlüssel gilt nicht (mehr); alles andere ohne Erfolg ist vorübergehend.
    if (res.status === 401 || res.status === 403) return 'abgelehnt';
    if (!res.ok) return 'weg';
    const id = whoamiId(((await res.json().catch(() => null)) as { data?: unknown } | null)?.data);
    // Mit Schlüssel und trotzdem niemand angemeldet (#381: id −1) = abgelehnt; unlesbar = vorübergehend.
    return id === null ? 'weg' : id > 0 ? 'ok' : 'abgelehnt';
  } catch {
    return 'weg';
  }
}

/** Die Adresse zum Neuladen: der Schlüssel wieder vor dem `#` – ChurchTools meldet beim Laden an. */
export function neuLadenAdresse(
  ort: Pick<Location, 'origin' | 'pathname' | 'hash'>,
  schluessel: string,
): string {
  return `${ort.origin}${ort.pathname}?login_token=${encodeURIComponent(schluessel)}${ort.hash}`;
}

/** Wie oft nachgesehen wird, ob es Zeit zum Neuladen ist – gerechnet mit der Uhr, nicht mit einem langen Timer (Ruhezustand). */
export const NEU_LADEN_PRUEFEN_MS = 60_000;

const ersetzen = (adresse: string) => window.location.replace(adresse);

/**
 * **Vor Ablauf der Sitzung neu laden** – nur mit Schlüssel (ohne wäre danach niemand angemeldet). `laden` muss gleich bleiben
 * (sonst beginnt die Frist neu).
 */
export function useNeuLaden(
  schluessel: string | null,
  laden: (adresse: string) => void = ersetzen,
): void {
  useEffect(() => {
    if (!schluessel) return;
    const start = Date.now();
    const pruefen = () => {
      if (Date.now() - start >= ERNEUERN_MS) laden(neuLadenAdresse(window.location, schluessel));
    };
    const t = window.setInterval(pruefen, NEU_LADEN_PRUEFEN_MS);
    document.addEventListener('visibilitychange', pruefen);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', pruefen);
    };
  }, [schluessel, laden]);
}

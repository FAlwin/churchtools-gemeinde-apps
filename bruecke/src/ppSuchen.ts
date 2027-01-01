/**
 * **ProPresenter auf diesem Rechner finden** (Dienstplaner A17-5c). Am Mac steht der Port der Netzwerk-Schnittstelle in den
 * Einstellungen von ProPresenter (`defaults read com.renewedvision.propresenter networkPort`, gemessen – Messung A17 §13 (h));
 * bestätigt wird er mit `GET /version`, denn ProPresenter darf bei belegtem Port einen anderen nehmen
 * (`networkAutoReselectPort`). Unter Windows liest die Brücke nichts – dort trägt man den Port von Hand ein.
 *
 * Gefunden wird nur, was antwortet. Einrichten geht auch ohne: Die Brücke verbindet sich, sobald ProPresenter läuft.
 */
import { execFile } from 'node:child_process';

/** Zeitgrenze für `/version` – ProPresenter antwortet lokal sofort oder gar nicht. */
export const SUCH_ZEIT_MS = 3_000;

export interface PpFund {
  adresse: string;
  /** Name aus `/version` (z. B. der Rechnername) – `null`, wenn ProPresenter keinen nennt. */
  name: string | null;
}

/** Den Port aus den Einstellungen von ProPresenter lesen (nur Mac) – `null`, wenn es keinen gibt. */
export function portAusMacEinstellungen(): Promise<number | null> {
  if (process.platform !== 'darwin') return Promise.resolve(null);
  return new Promise((fertig) => {
    // execFile ohne Shell: feste Argumente, nichts aus Eingaben.
    execFile(
      'defaults',
      ['read', 'com.renewedvision.propresenter', 'networkPort'],
      { timeout: SUCH_ZEIT_MS },
      (f, aus) => {
        const port = Number(String(aus).trim());
        fertig(!f && Number.isInteger(port) && port > 0 && port < 65536 ? port : null);
      },
    );
  });
}

/** Antwortet unter `adresse` ein ProPresenter? Liefert den Fund mit Namen oder `null`. */
export async function ppAntwortet(
  adresse: string,
  holen: typeof fetch = fetch,
): Promise<PpFund | null> {
  try {
    const res = await holen(`${adresse}/version`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(SUCH_ZEIT_MS),
    });
    if (!res.ok) return null;
    const v = (await res.json().catch(() => null)) as { name?: unknown } | null;
    if (!v || typeof v !== 'object') return null;
    return { adresse, name: typeof v.name === 'string' && v.name ? v.name : null };
  } catch {
    return null;
  }
}

/** ProPresenter auf diesem Rechner suchen: Port aus den Einstellungen, bestätigt mit `/version`. */
export async function ppSuchen(
  u: { port?: () => Promise<number | null>; fetch?: typeof fetch } = {},
): Promise<PpFund | null> {
  const port = await (u.port ?? portAusMacEinstellungen)();
  return port ? ppAntwortet(`http://127.0.0.1:${port}`, u.fetch) : null;
}

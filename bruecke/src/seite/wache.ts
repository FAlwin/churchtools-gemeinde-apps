/**
 * **Wache der Einrichtungsseite** (A17-5, Bauplan „Sicherheit der Brücke“): Die Seite lauscht nur auf `127.0.0.1` – von
 * anderen Rechnern ist sie gar nicht erreichbar. Gefährlich sind **fremde Webseiten im Browser desselben Rechners**:
 *
 * - **DNS-Rebinding:** Eine fremde Seite lässt ihren Namen auf 127.0.0.1 zeigen und liest dann „ihre eigene“ Adresse. Der
 *   Browser schickt dabei ihren Namen als `Host` – darum muss `Host` genau `127.0.0.1:<port>` oder `localhost:<port>` sein.
 * - **Fremde Formulare/Abrufe:** Eine fremde Seite kann eine Anfrage an 127.0.0.1 abschicken (lesen darf sie die Antwort
 *   nicht). Darum braucht **jede schreibende Anfrage** einen passenden `Origin` (fehlt er, gilt sie als fremd), JSON als
 *   Inhalt (ein Formular kann kein JSON schicken, ohne dass der Browser vorher fragt) und – wenn der Browser ihn
 *   mitschickt – `Sec-Fetch-Site: same-origin`. CORS-Freigaben gibt es keine.
 *
 * Gegen Programme, die schon auf dem Rechner laufen, schützt das nicht – die könnten auch die Schlüsseldatei lesen.
 */

export interface AnfrageKopf {
  methode: string;
  host?: string;
  origin?: string;
  secFetchSite?: string;
  inhalt?: string;
}

export type Urteil = { ok: true } | { ok: false; status: 403 | 415; text: string };

const LESEND = new Set(['GET', 'HEAD']);

/** Die Namen, unter denen die Seite auf diesem Rechner erreichbar ist. */
export const erlaubteHosts = (port: number): string[] => [`127.0.0.1:${port}`, `localhost:${port}`];

export function wache(k: AnfrageKopf, port: number): Urteil {
  const hosts = erlaubteHosts(port);
  if (!hosts.includes((k.host ?? '').toLowerCase())) {
    return {
      ok: false,
      status: 403,
      text: `Diese Seite ist nur unter http://127.0.0.1:${port} erreichbar.`,
    };
  }
  if (LESEND.has(k.methode.toUpperCase())) return { ok: true };
  const herkunft = hosts.map((h) => `http://${h}`);
  if (!k.origin || !herkunft.includes(k.origin.toLowerCase())) {
    return { ok: false, status: 403, text: 'Nur von der Einrichtungsseite selbst.' };
  }
  if (k.secFetchSite !== undefined && k.secFetchSite !== 'same-origin') {
    return { ok: false, status: 403, text: 'Nur von der Einrichtungsseite selbst.' };
  }
  const typ = (k.inhalt ?? '').split(';')[0].trim().toLowerCase();
  if (typ !== 'application/json') {
    return { ok: false, status: 415, text: 'Nur JSON.' };
  }
  return { ok: true };
}

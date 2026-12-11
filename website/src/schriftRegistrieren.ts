/**
 * **Eine eigene Schrift im Dokument der Erweiterung anmelden** (W4-3b) – für die Zeilen im Fenster „Eigene Schrift“, die ihren Namen
 * in der eigenen Schrift zeigen. Die Vorschau der Seite ist ein eigenes `iframe` und bekommt ihre Schrift über `themeCss`; hier
 * geht es um das Dokument der Erweiterung selbst.
 *
 * Die Familie ist dieselbe interne wie im Theme (`eigeneFamilie`, `w-eigen-<Dateinummer>`) – nie der Name der Gemeinde, der mit
 * einer Auswahl-Schrift (oder einer anderen eigenen) zusammenfallen könnte. Jede Datei wird **nur einmal** angemeldet. Fehlt
 * `FontFace` (Testumgebung), passiert nichts; scheitert das Laden der Schrift (keine gültige Schriftdatei), wirft das Versprechen –
 * die Zeile zeigt dann „Vorschau nicht verfügbar“.
 */
import { eigeneFamilie } from '@shared/website/schriften';

const angemeldet = new Map<string, Promise<void>>();

/** `font-family` für eine Zeile: die interne Familie, dahinter die Systemschrift (bis die Schrift da ist oder falls sie scheitert). */
export const zeilenSchrift = (datei: string): string | undefined => {
  const familie = eigeneFamilie(datei);
  return familie === null ? undefined : `'${familie}', system-ui, sans-serif`;
};

/** Meldet die Schrift (`adresse` = `data:`-Adresse) unter ihrer internen Familie an und lädt sie. */
export function schriftRegistrieren(datei: string, adresse: string): Promise<void> {
  const familie = eigeneFamilie(datei);
  if (familie === null || typeof FontFace === 'undefined' || !('fonts' in document))
    return Promise.resolve();
  const bekannt = angemeldet.get(familie);
  if (bekannt) return bekannt;
  const schrift = new FontFace(familie, `url("${adresse}") format("woff2")`);
  document.fonts.add(schrift);
  const geladen = schrift.load().then(() => undefined);
  angemeldet.set(familie, geladen);
  return geladen;
}

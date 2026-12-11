/**
 * **Schriften in die Vorschau laden** (Bauplan Website W3a-3, E-W15). Das Vorschau-Fenster hat keinen Ursprung, von dem es eine
 * Datei holen könnte (`vorschauHtml.ts`), und erbt die Regeln von ChurchTools: Schriften dürfen als **`data:`-Adresse**
 * kommen (gemessen 20.11.2026, `font-src … data:`). Darum kommt jede Schrift als eigener, **nachgeladener Teil** des Bündels,
 * der die Datei als `data:font/woff2;base64,…` liefert (`?inline` – Vite macht daraus eine Base64-Adresse, Dokumentation
 * „Explicit Inline Handling“).
 *
 * - **Nur die gewählten Schriften werden geladen**, nicht alle 14: Das Haupt-Bündel enthält keine Schrift, jede Datei ist ein
 *   eigener Teil (`import.meta.glob` ohne `eager`: ein Teil je Datei). Die Tabelle entsteht aus dem Ordner
 *   `shared/website/schriften/` – eine Quelle mit dem Bau-Dienst (W5); ein Wächter-Test (`schriftdateien.test.ts`) hält Liste
 *   und Ordner zusammen.
 * - **Doppel-Ladeschutz:** Wer eine Schrift anfordert, während sie schon lädt, wartet auf denselben Versuch.
 * - **Ein Ladefehler ist vorübergehend** (Netz, ChurchTools liefert einen Teil gerade nicht aus): Er wird **nicht** als
 *   „kaputt“ gemerkt – es gibt nur einen leisen Hinweis, die Vorschau zeigt die Ersatzschrift, und der **nächste Bedarf**
 *   (andere Wahl, erneutes Öffnen, „Erneut laden“) versucht es wieder. Nichts wird gespeichert oder verworfen.
 * - **Eigene Schriften (W4-3b)** haben keinen festen Eintrag in der Tabelle: Ihr Schlüssel ist die ChurchTools-Dateinummer
 *   (`"2563"`, dieselbe Zeichenfolge wie `datei` in den Einstellungen und der Schlüssel von `schriftAdresse`), die Adresse
 *   steht in der **aktuellen Liste der Ablage** (`AblageSchrift.adresse`, die `fileUrl`). `anfordern` bekommt deshalb eine
 *   Auskunft „Schlüssel → Lader“ (`LaderFuer`); sie holt die Datei mit der Sitzung (`eigenerLader`), prüft Antwort und
 *   Kennung `wOF2` und macht daraus eine `data:`-Adresse – **derselbe Zwischenspeicher** wie für die Auswahl-Schriften. Steht
 *   eine Datei nicht in der Liste, gibt es keinen Lader: Sie wird übergangen (kein „gescheitert“ – ob sie fehlt, entscheidet
 *   nicht der Speicher, sondern die Liste bei jedem Zeichnen, `useSchriften`).
 */

import { ctDatei } from '@ui/ct/verbindung';
import { ctBasis } from '@ui/ct/basis';
import { blobBytes, istWoff2 } from './schriftPruefen';

/** Liefert die Schriftdatei als `data:`-Adresse. */
export type Lader = () => Promise<string>;

/** Die Lade-Tabelle: Dateiname (wie `datei` in `schriften.ts`) → Lader. Aus dem Ordner der Schriftdateien. */
export function ladeTabelle(glob: Record<string, () => Promise<unknown>>): Record<string, Lader> {
  const tabelle: Record<string, Lader> = {};
  for (const [pfad, laden] of Object.entries(glob)) {
    const datei = pfad.split('/').pop() ?? pfad;
    tabelle[datei] = async () => {
      const adresse = await laden();
      if (typeof adresse !== 'string' || !adresse.startsWith('data:'))
        throw new Error(`Die Schrift ${datei} kam nicht als data:-Adresse an.`);
      return adresse;
    };
  }
  return tabelle;
}

export const SCHRIFT_LADER: Record<string, Lader> = ladeTabelle(
  import.meta.glob('@shared/website/schriften/*.woff2', { query: '?inline', import: 'default' }),
);

/** Wer für einen Schlüssel (Dateinummer einer eigenen Schrift) einen Lader hat – `undefined`, wenn es sie in der Liste nicht gibt. */
export type LaderFuer = (datei: string) => Lader | undefined;

/** Eine Zeichenfolge aus Bytes als Base64 – in Blöcken, denn `String.fromCharCode(...bytes)` wirft bei echten Schriften (`RangeError`). */
function base64Aus(bytes: Uint8Array): string {
  const BLOCK = 0x8000;
  let text = '';
  for (let i = 0; i < bytes.length; i += BLOCK)
    text += String.fromCharCode.apply(null, bytes.subarray(i, i + BLOCK) as unknown as number[]);
  return btoa(text);
}

/** Die `data:`-Adresse einer WOFF2-Datei aus ihren Bytes. */
export const woff2DatenAdresse = (bytes: Uint8Array): string =>
  `data:font/woff2;base64,${base64Aus(bytes)}`;

/**
 * Die Datei einer eigenen Schrift holen – mit der Sitzung (`ctDatei`: nur Adressen der eigenen Instanz, Zeitgrenze, Bremse;
 * eine Antwort ohne 2xx wirft). Eine relative Adresse aus der Liste wird auf die Instanz bezogen, nicht umgebaut.
 */
const dateiHolen = (adresse: string): Promise<Blob> =>
  ctDatei(/^https?:\/\//i.test(adresse) ? adresse : `${ctBasis()}/${adresse.replace(/^\/+/, '')}`);

/**
 * Der Lader einer eigenen Schrift: holt die Datei von `adresse` (der `fileUrl` aus der Liste), **glaubt sie nur, wenn die ersten
 * vier Bytes `wOF2` sind** (sonst käme eine Login-Seite oder Fehlerseite als „Schrift“ an) und liefert sie als `data:`-Adresse –
 * die Vorschau hat keinen Ursprung, von dem sie etwas holen könnte. `holen` ist für die Tests austauschbar.
 */
export function eigenerLader(
  adresse: string,
  holen: (adresse: string) => Promise<Blob> = dateiHolen,
): Lader {
  return async () => {
    const bytes = await blobBytes(await holen(adresse));
    if (!istWoff2(bytes)) throw new Error('Die Datei ist keine WOFF2-Schrift.');
    return woff2DatenAdresse(bytes);
  };
}

/** Die Adresse, solange eine Schrift nicht da ist: leer – der Browser nimmt die Ersatzschrift. */
export const KEINE_SCHRIFT = 'data:,';

/**
 * Der Zwischenspeicher: geladene Adressen, laufende Versuche, gescheiterte Dateien (nur für den Hinweis). Kein React – die
 * Oberfläche hängt sich per `abonnieren` an (`useSchriften`), die Tests steuern die Lader von Hand.
 */
export class Schriftspeicher {
  private readonly fertig = new Map<string, string>();
  private readonly laeuft = new Map<string, Promise<void>>();
  private readonly gescheitert = new Set<string>();
  private readonly hoerer = new Set<() => void>();
  private stand = 0;

  constructor(private readonly lader: Record<string, Lader>) {}

  /** Die geladene Adresse – `undefined`, solange sie nicht da ist (oder es sie nicht gibt). */
  adresse(datei: string): string | undefined {
    return this.fertig.get(datei);
  }

  /** Ist der letzte Versuch für diese Datei gescheitert? (Nur für den leisen Hinweis – gemerkt wird es nicht.) */
  gescheitertFuer(datei: string): boolean {
    return this.gescheitert.has(datei);
  }

  /** Eine Zahl, die sich bei jeder Änderung erhöht (für `useSyncExternalStore`). */
  schnappschuss = (): number => this.stand;

  abonnieren = (fn: () => void): (() => void) => {
    this.hoerer.add(fn);
    return () => this.hoerer.delete(fn);
  };

  private geaendert() {
    this.stand++;
    for (const h of [...this.hoerer]) h();
  }

  /**
   * Diese Dateien werden gebraucht: Was nicht da ist und nicht gerade lädt, wird geladen. Was es nicht gibt, wird übergangen –
   * auch eine eigene Schrift, für die `laderFuer` (noch) keinen Lader kennt, weil sie nicht in der Liste steht. **Jeder Aufruf
   * versucht auch Gescheitertes noch einmal** – das ist der „nächste Bedarf“.
   */
  anfordern(dateien: readonly string[], laderFuer?: LaderFuer): void {
    for (const datei of new Set(dateien)) {
      const laden = this.lader[datei] ?? laderFuer?.(datei);
      if (!laden || this.fertig.has(datei) || this.laeuft.has(datei)) continue;
      this.gescheitert.delete(datei);
      const versuch = (async () => {
        try {
          this.fertig.set(datei, await laden());
        } catch (e) {
          // Vorübergehend ist nicht ungültig: nur merken, damit der Hinweis erscheint – keine Sperre für spätere Versuche.
          this.gescheitert.add(datei);
          console.warn('Website: Schrift konnte nicht geladen werden', datei, e);
        } finally {
          this.laeuft.delete(datei);
          this.geaendert();
        }
      })();
      this.laeuft.set(datei, versuch);
    }
  }
}

/** Der Zwischenspeicher der Erweiterung – er bleibt beim Wechsel der Reiter erhalten. */
export const schriftspeicher = new Schriftspeicher(SCHRIFT_LADER);

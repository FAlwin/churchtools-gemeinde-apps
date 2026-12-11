/**
 * **Die Vorschau einer Seite** (Bauplan Website W3a-1): das HTML kommt vom **echten Renderer** (`renderSeite`, derselbe
 * Code wie später im Bau-Dienst), damit Vorschau und Website nicht auseinanderlaufen.
 *
 * Das HTML läuft in einem `iframe` mit `srcdoc` und **`sandbox="allow-scripts"` ohne `allow-same-origin`**: Der Baustein
 * „Eigenes HTML“ (E-W12) bringt fremden Code mit; in dieser Sandbox hat er einen eigenen, leeren Ursprung – kein Zugriff
 * auf ChurchTools, die Sitzung oder die Erweiterung. Folge: Das iframe kann nichts von der Erweiterung laden. Zudem **erbt
 * es die Content-Security-Policy von ChurchTools** (gemessen 20.11.2026): `data:`-Stylesheets und Skripte ohne Nonce sind
 * dort blockiert, ein `<style>` im Dokument nicht. Deshalb
 * - das **Stylesheet** als `<style>` im Dokument (Text aus `website.css`, per `?raw`; `stylesheetText` im Renderer),
 * - **kein Seiten-Skript** (die Vorschau braucht keins; die Bearbeiten-Ebene trägt die Nonce der ChurchTools-Seite),
 * - **Schriften als `data:`-Adresse** (`schriftLader.ts`; ChurchTools erlaubt `font-src data:`) – bis eine Datei da ist (auch bei
 *   eigenen Schriften, W4-3b: ihre Adresse steht in der Liste der Bildablage) fällt die Seite auf die Ersatzschrift zurück,
 * - **Bilder:** eine ChurchTools-Kennung (`<dateiId>/<hash>`) wird zur echten Adresse `<ChurchTools>/images/…` (verkleinert) –
 *   die EINE Funktion `ctBildAdresse` (`@shared/website/bilder`, später auch im Bau-Dienst); ChurchTools erlaubt `img-src *`, das
 *   iframe lädt sie direkt (W4-1). Alles andere (`'platzhalter'`) zeigt das neutrale Platzhalter-Bild (`data:`).
 * Dynamische Daten (Termine, Beiträge, Slider, Livestream, Gruppen) bleiben leer – der Renderer zeigt dann seine
 * Leer-Hinweise.
 */
import css from '@shared/website/website.css?raw';
import type { BildRef, Einstellungen, Menue, Seite } from '@shared/website/modell';
import { renderSeite, type RenderKontext } from '@shared/website/render';
import { ctBildAdresse } from '@shared/website/bilder';
import { ctBasis } from '@ui/ct/basis';
import { vorlaeufigeEinstellungen } from '@shared/website/seitenListe';
import { mitEbene, type EbeneOptionen } from './ebene';
import { KEINE_SCHRIFT } from './schriftLader';

/** Was das iframe darf: Skripte (Eigenes HTML), aber **nie** `allow-same-origin`. Test: `Vorschau.test.tsx`. */
export const VORSCHAU_SANDBOX = 'allow-scripts';

/** Das Stylesheet als Text – das iframe hat keinen Ursprung, von dem es eine Datei laden könnte, und ChurchTools sperrt `data:`-Stylesheets. */
export const STYLESHEET_TEXT = css;

/** Neutrales Platzhalter-Bild (grau, mit Berg und Sonne) – für alles, was keine ChurchTools-Kennung ist. */
const PLATZHALTER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="#cbd5e1"/>' +
  '<circle cx="1180" cy="240" r="90" fill="#e2e8f0"/><path d="M0 780l420-320 280 210 360-400 540 500v130H0z" fill="#94a3b8"/></svg>';
export const PLATZHALTER_ADRESSE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(PLATZHALTER_SVG)}`;

/** Nur für die Demo (`?demo`, `demo.ts`): ersetzt die Adresse eines Bildes – dort gibt es keine ChurchTools-Instanz, die Bilder liefert. */
let bildAdresseErsatz: ((bild: BildRef, breite: number) => string | null) | null = null;
export const bildAdresseErsetzen = (f: typeof bildAdresseErsatz): void => {
  bildAdresseErsatz = f;
};

/**
 * **Die Adresse eines Bildes im Editor und in der Vorschau** – die EINE Stelle: `ctBildAdresse` (ChurchTools-Kennung), sonst das
 * Platzhalter-Bild. Die Kacheln im Fenster „Bild wählen“, das Bildfeld im Baustein und die Vorschau nehmen alle diese Funktion.
 */
export const bildAdresseFuer = (basis: string, bild: BildRef, breite: number): string =>
  bildAdresseErsatz?.(bild, breite) ?? ctBildAdresse(basis, bild, breite) ?? PLATZHALTER_ADRESSE;

/** Der Zustand der Website, soweit die Vorschau ihn braucht. */
export interface VorschauStand {
  seiten: Seite[];
  menue: Menue | null;
  einstellungen: Einstellungen | null;
}

/** Der Kontext für den Renderer: nichts wird nachgeladen, alles steckt im Dokument. */
export function vorschauKontext(
  stand: VorschauStand,
  gemeinde: string | null,
  zeitzone: string,
  schriftAdresse: (datei: string) => string = () => KEINE_SCHRIFT,
  /** Die Adresse der ChurchTools-Instanz (absolut) – Basis der Bild-Adressen. */
  basis: string = ctBasis(),
): RenderKontext {
  return {
    einstellungen: stand.einstellungen ?? vorlaeufigeEinstellungen(gemeinde),
    menue: stand.menue ?? { eintraege: [] },
    seiten: stand.seiten,
    // Links in der Vorschau führen nirgendwohin: Im Sandkasten gäbe es für `/pfad/` keine Seite.
    adresseVon: (s) => `#/${s.pfad}`,
    bildAdresse: (bild, breite) => bildAdresseFuer(basis, bild, breite),
    stylesheet: '',
    stylesheetText: STYLESHEET_TEXT,
    // Das Seiten-Skript (Handy-Menü, Einwilligung) liefert der Bau-Dienst – in der Vorschau läuft keins (`skriptAdresse` fehlt).
    schriftAdresse,
    zeitzone,
  };
}

/**
 * Die Seite als vollständiges HTML-Dokument für `srcdoc`. Mit `bearbeiten` hängt die **Bearbeiten-Ebene** daran (W3a-2:
 * Leisten, „Abschnitt einfügen“, Text direkt tippen; `ebene.ts`) – **nur hier, in der Vorschau**. Der Renderer selbst
 * bekommt dafür keinen Sonderweg: Die Ebene findet Abschnitte, Spalten und Bausteine an der Reihenfolge im Dokument.
 */
export function vorschauHtml(
  seite: Seite,
  stand: VorschauStand,
  gemeinde: string | null,
  zeitzone: string,
  bearbeiten?: { scroll: number; nonce?: string | null } & EbeneOptionen,
  schriftAdresse?: (datei: string) => string,
  basis?: string,
): string {
  try {
    const html = renderSeite(
      seite,
      vorschauKontext(stand, gemeinde, zeitzone, schriftAdresse, basis),
    );
    return bearbeiten ? mitEbene(html, bearbeiten.scroll, bearbeiten.nonce, bearbeiten) : html;
  } catch {
    // Mitten im Bearbeiten kann etwas Unfertiges stehen, das der Renderer nicht mag – die Erweiterung soll deshalb nicht
    // abstürzen. Gespeichert wird so etwas nie (`seitePruefen`).
    return '<!doctype html><meta charset="utf-8"><p style="font:15px system-ui,sans-serif;padding:24px">Die Vorschau lässt sich mit diesen Angaben gerade nicht zeichnen.</p>';
  }
}

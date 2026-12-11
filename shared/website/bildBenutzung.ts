/**
 * **Wo wird ein Bild benutzt? – die Antwort, von der das Löschen abhängt** (Bauplan Website W4-2b, E-W34).
 *
 * Ein Bild darf nur aus der Ablage verschwinden, wenn es **nirgends** mehr steckt: in keiner Seite der **Entwürfe**, in keiner
 * Seite **irgendeiner Veröffentlicht-Kategorie** (Website und alle Untergruppen – auch Seiten, die man in der Liste nicht sieht)
 * und nicht als **Logo** (Entwurf und online). Gezählt wird jede Stelle, an der die Seite ein Bild nennt: Bild, Bild und Text,
 * Galerie, Hintergrund eines Abschnitts oder einer Spalte.
 *
 * **Im Zweifel gesperrt:** Lässt sich irgendetwas davon nicht lesen – ein Lesefehler, auch ein fehlendes Leserecht, eine Seite
 * oder die Einstellungen, die nicht vollständig lesbar oder ungültig sind (`WebsiteStand.probleme`, `lesbar: false`) –, ist die
 * Antwort „unklar“, nie „frei“. Ein Bild, das in einer unlesbaren Seite steckt, würde sonst fälschlich als unbenutzt gelten.
 *
 * Die Antwort wird **bei jedem Löschen frisch gelesen** (`bildBenutzungLesen`), nicht aus dem Stand vom Öffnen des Fensters.
 */
import { werteLesen, type ModulPort } from '../ct/modulDaten';
import { onlineKategorien, type FreigabeOrt } from './freigabe';
import type { Einstellungen, Hintergrund, Seite } from './modell';
import { websiteAusWerten, type WebsiteStand } from './speicher';

/** Alle Bild-Kennungen, die eine Seite nennt – auch die Hintergründe. */
export function bildIdsDerSeite(seite: Seite): Set<string> {
  const ids = new Set<string>();
  const hintergrund = (h: Hintergrund | undefined) => {
    if (h?.art === 'bild') ids.add(h.bild.id);
  };
  for (const a of seite.abschnitte) {
    hintergrund(a.gestaltung.hintergrund);
    for (const s of a.spalten) {
      hintergrund(s.hintergrund);
      for (const b of s.bausteine) {
        if (b.typ === 'bild' || b.typ === 'bildText') ids.add(b.bild.id);
        else if (b.typ === 'galerie') for (const g of b.bilder) ids.add(g.bild.id);
      }
    }
  }
  return ids;
}

/** Die Bild-Kennungen der Einstellungen: das Logo. */
export function bildIdsDerEinstellungen(e: Einstellungen): Set<string> {
  return new Set(e.logo ? [e.logo.id] : []);
}

/** Der Name des Logos in der Aufzählung „Wird benutzt auf …“. */
export const LOGO_NAME = 'Logo';
/** Das Bild steckt gerade im Baustein, den man bearbeitet (noch in keinem gespeicherten Stand). */
export const DIESER_BAUSTEIN = 'Dieser Baustein';

export type Benutzung =
  /** Nirgends benutzt – löschen ist erlaubt. */
  | { art: 'frei' }
  /** Benutzt in diesen Seiten (Titel, je Titel einmal) – und/oder als Logo (`LOGO_NAME`). */
  | { art: 'benutzt'; wo: string[] }
  /** Es ließ sich nicht sicher feststellen – gesperrt. */
  | { art: 'unklar'; grund: string };

export const UNKLAR_TEXT = 'Ob das Bild noch benutzt wird, lässt sich gerade nicht prüfen.';

/** Ist an diesem Stand etwas nicht lesbar, das ein Bild enthalten könnte? Menü-Probleme zählen nicht (das Menü hat keine Bilder). */
function unlesbar(s: WebsiteStand): string | null {
  const p = s.probleme.find((x) => x.einheit !== 'menue');
  if (p) return p.text;
  const e = s.staende.find((x) => x.einheit !== 'menue' && !x.lesbar);
  return e ? `„${e.einheit} ${e.id}“ ist nicht vollständig lesbar.` : null;
}

/**
 * **Die Antwort aus gelesenen Ständen** (Entwürfe und alle Veröffentlicht-Kategorien) – rein. `bildId`: die Kennung des Bildes;
 * `ausserdem`: Kennungen, die gerade irgendwo im Fenster gewählt sind und noch in keinem Stand stehen (das Bild im Baustein,
 * den man gerade bearbeitet, oder das Logo im Aussehen); `ausserdemName`: wie die Aufzählung diese Stelle nennt –
 * `DIESER_BAUSTEIN` oder `LOGO_NAME` (dann erscheint das Logo nur einmal, auch wenn es schon gespeichert ist).
 */
export function bildBenutzung(
  bildId: string,
  staende: readonly WebsiteStand[],
  ausserdem: readonly string[] = [],
  ausserdemName: string = DIESER_BAUSTEIN,
): Benutzung {
  const wo = new Set<string>();
  for (const stand of staende) {
    const grund = unlesbar(stand);
    if (grund !== null) return { art: 'unklar', grund };
    for (const s of stand.seiten) if (bildIdsDerSeite(s).has(bildId)) wo.add(s.titel);
    if (stand.einstellungen && bildIdsDerEinstellungen(stand.einstellungen).has(bildId))
      wo.add(LOGO_NAME);
  }
  if (ausserdem.includes(bildId)) wo.add(ausserdemName);
  return wo.size === 0 ? { art: 'frei' } : { art: 'benutzt', wo: [...wo] };
}

/**
 * **Frisch lesen und antworten:** Entwürfe und jede Veröffentlicht-Kategorie, die dieser Ort kennt, werden gelesen. **Jeder
 * Fehler – auch ein fehlendes Leserecht – heißt „unklar“**; nie wird etwas übersprungen (anders als der Online-Vergleich, dem eine
 * Kategorie ohne Leserecht egal sein darf).
 */
export async function bildBenutzungLesen(
  o: FreigabeOrt,
  bildId: string,
  ausserdem: readonly string[] = [],
  ausserdemName: string = DIESER_BAUSTEIN,
): Promise<Benutzung> {
  const lesen = (p: ModulPort, kategorie: number) => werteLesen(p, o.modul, kategorie);
  try {
    const kategorien = [o.entwuerfe, ...onlineKategorien(o).map((k) => k.kategorie)];
    const staende: WebsiteStand[] = [];
    for (const k of kategorien) staende.push(websiteAusWerten(await lesen(o.p, k)));
    return bildBenutzung(bildId, staende, ausserdem, ausserdemName);
  } catch (e) {
    console.warn('Website: Benutzung eines Bildes nicht lesbar', e);
    return { art: 'unklar', grund: UNKLAR_TEXT };
  }
}

/** „Wird benutzt auf: „Start“, „Über uns“ – löschen lässt es sich erst, wenn es nirgends mehr steckt.“ (Wortlaut aus dem Entwurf) */
export function benutztText(wo: readonly string[]): string {
  return `Wird benutzt auf: ${wo.map((w) => `„${w}“`).join(', ')} – löschen lässt es sich erst, wenn es nirgends mehr steckt.`;
}

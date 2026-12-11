/**
 * **Bildbeschreibung ist Pflicht – vor dem Einreichen und vor dem Veröffentlichen** (Bauplan Website W4-2b, E-W35).
 *
 * Eine reine Funktion über die Seite: `bilderOhneBeschreibung` findet jedes Bild in **Bild, Bild und Text und jedem
 * Galerie-Bild**, dem noch etwas fehlt –
 * - die Beschreibung (`alt`) ist leer, nur Leerzeichen oder noch der Text der Vorlage (`PLATZHALTER_ALT`), und der Haken „Keine
 *   Beschreibung“ (`ohneBeschreibung`) ist nicht gesetzt, oder
 * - das Bild ist noch das Platzhalter-Bild (`PLATZHALTER_BILD`) – online darf keins landen.
 * **Hintergrundbilder** (Abschnitt, Spalte) sind Schmuck und zählen nie.
 *
 * Gesperrt werden damit nur der Weg nach „Eingereicht“ (`statusSetzen`) und nach „Veröffentlicht“ (`gibFrei`); **Speichern geht
 * immer**, und was schon online steht, wird nicht angerührt. Den Hinweis formuliert `fehltVorDemOnline` – an allen Stellen
 * derselbe Satz (Leiste im Editor, Reiter „Freigaben“, Meldung der Sperre).
 */
import { BAUSTEIN_NAMEN } from './bausteinNamen';
import type { Baustein, Seite } from './modell';
import { PLATZHALTER_ALT, PLATZHALTER_BILD } from './vorlagen';

/** Was an einem Bild fehlt: die Beschreibung oder das Bild selbst („noch nicht gewählt“). */
export type BildFehlt = 'beschreibung' | 'platzhalter';

export interface BildFund {
  /** Nummer des Abschnitts, von 1 an – so, wie die Person ihn auf der Seite zählt. */
  abschnitt: number;
  baustein: 'bild' | 'bildText' | 'galerie';
  bausteinId: string;
  /** Nur Galerie: das wievielte Bild, von 1 an. */
  bildNr?: number;
  fehlt: BildFehlt;
}

/** Fehlt dem Bild etwas? Das Platzhalter-Bild geht vor – ohne Bild ist die Beschreibung nebensächlich. */
function bildFehlt(b: {
  bild: { id: string };
  alt: string;
  ohneBeschreibung?: true;
}): BildFehlt | null {
  if (b.bild.id === PLATZHALTER_BILD.id) return 'platzhalter';
  if (b.ohneBeschreibung === true) return null;
  const alt = b.alt.trim();
  return alt === '' || alt === PLATZHALTER_ALT ? 'beschreibung' : null;
}

/** Alle Bausteine der Seite mit der Nummer ihres Abschnitts (von 1 an). */
function bausteineDerSeite(seite: Seite): { abschnitt: number; baustein: Baustein }[] {
  return seite.abschnitte.flatMap((a, i) =>
    a.spalten.flatMap((s) => s.bausteine.map((baustein) => ({ abschnitt: i + 1, baustein }))),
  );
}

/** **Alle Bilder der Seite, denen noch etwas fehlt** – in der Reihenfolge der Seite. */
export function bilderOhneBeschreibung(seite: Seite): BildFund[] {
  const funde: BildFund[] = [];
  for (const { abschnitt, baustein: b } of bausteineDerSeite(seite)) {
    if (b.typ === 'bild' || b.typ === 'bildText') {
      const fehlt = bildFehlt(b);
      if (fehlt) funde.push({ abschnitt, baustein: b.typ, bausteinId: b.id, fehlt });
    } else if (b.typ === 'galerie') {
      b.bilder.forEach((g, i) => {
        const fehlt = bildFehlt(g);
        if (fehlt)
          funde.push({ abschnitt, baustein: 'galerie', bausteinId: b.id, bildNr: i + 1, fehlt });
      });
    }
  }
  return funde;
}

/** Eine Stelle in Worten: „Bildbeschreibung bei „Bild“ in Abschnitt 2“ – bei der Galerie mit „(Bild 2)“. */
export function bildFundText(f: BildFund): string {
  const was = f.fehlt === 'platzhalter' ? 'ein Bild' : 'Bildbeschreibung';
  const wo = `„${BAUSTEIN_NAMEN[f.baustein]}“ in Abschnitt ${f.abschnitt}`;
  const nr = f.bildNr !== undefined ? ` (Bild ${f.bildNr})` : '';
  return `${was} bei ${wo}${nr}${f.fehlt === 'platzhalter' ? ' (noch nicht gewählt)' : ''}`;
}

/** So viele Stellen nennt der Hinweis einzeln – der Rest steht als „und n weitere“. */
const ZEIGEN = 5;

export type Anlass = 'einreichen' | 'veroeffentlichen';

/**
 * **Der Hinweis, was vor dem Einreichen bzw. Veröffentlichen noch fehlt** – `null`, wenn nichts fehlt. Er sagt auch, wie man ein
 * reines Deko-Bild aus der Pflicht nimmt („Keine Beschreibung“).
 */
export function fehltVorDemOnline(seite: Seite, anlass: Anlass): string | null {
  const funde = bilderOhneBeschreibung(seite);
  if (funde.length === 0) return null;
  const genannt = funde.slice(0, ZEIGEN).map(bildFundText);
  const rest = funde.length - genannt.length;
  const stellen = genannt.join(', ') + (rest > 0 ? ` und ${rest} weitere` : '');
  const tipp = funde.some((f) => f.fehlt === 'beschreibung')
    ? ' Ist ein Bild nur Deko, hake „Keine Beschreibung“ an.'
    : '';
  return `Vor dem ${anlass === 'einreichen' ? 'Einreichen' : 'Veröffentlichen'} fehlt noch: ${stellen}.${tipp}`;
}

import {
  farbeAus,
  farbKennung,
  type BlattFarbe,
  type EigeneFarbe,
  type FesteFarbe,
} from './blattFarben';

/**
 * **Größen und Farben je Textart** (OS4, Bühne/OnSong, Entwurf `os4-groessen-farben-v1`, Variante A): Titel, Angaben,
 * Teil-Überschrift, Akkorde und Liedtext bekommen eigene Werte – „Dieses Lied“ oder „Alle Lieder“.
 *
 * Nur Regeln, kein Speicher (Musik-App: `client/src/utils/blattStil.ts`). Gespeichert wird nur, was von der Vorgabe
 * abweicht; ohne jeden Wert entsteht genau das heutige Blatt. Ein eigener Wert des Lieds gilt vor „Alle Lieder“ (Alwin,
 * 22.12.2026: „Alle Lieder“ lässt eigene Werte eines Lieds stehen).
 */

/** Die Textarten des Blatts, in der Reihenfolge des Fensters. */
export type TextArt = 'titel' | 'angaben' | 'teil' | 'akkorde' | 'text';

export const TEXT_ARTEN: readonly { art: TextArt; name: string; hinweis?: string }[] = [
  { art: 'titel', name: 'Titel' },
  { art: 'angaben', name: 'Angaben', hinweis: 'Autor, Tonart, Takt, Tempo' },
  { art: 'teil', name: 'Teil-Überschrift' },
  { art: 'akkorde', name: 'Akkorde' },
  { art: 'text', name: 'Text' },
];

/**
 * Die Farbe, die das Fenster zeigt, solange nichts gewählt ist – sie ergibt das heutige Blatt. Die Angaben sind heute
 * gemischt (Autor gedämpft, Tonart · Takt · Tempo kräftig); „Grau“ steht für genau diese Mischung. Wer eine Vorgabe
 * wieder wählt, entfernt seinen Wert.
 */
export const FARB_VORGABE: Record<TextArt, FesteFarbe> = {
  titel: 'Schrift',
  angaben: 'Grau',
  teil: 'Schrift',
  akkorde: 'Schrift',
  text: 'Schrift',
};

/** Was gespeichert wird: je Textart die Kennung einer Farbe (`farbKennung`). Teil 2 ergänzt Größen und Auge. */
export interface StilWerte {
  farben?: Partial<Record<TextArt, string>>;
}

/** Die wirksamen Farben fürs Blatt (`ChordPdfOptions.farben`) – nur Textarten mit eigenem Wert. */
export type StilFarben = Partial<Record<TextArt, BlattFarbe>>;

function istArt(k: string): k is TextArt {
  return TEXT_ARTEN.some((t) => t.art === k);
}

/** Kennung, wie sie gespeichert werden darf: kurz, nur Buchstaben/Ziffern/Umlaut (fest) oder eine eigene `e…`-id. */
const KENNUNG = /^[\p{L}0-9]{1,20}$/u;

/**
 * Den gespeicherten Wert lesen – er kommt über den Konto-Abgleich, also prüfen: Unbekannte Arten und kaputte Kennungen
 * fallen weg, statt das Blatt zu stören. Ob eine Kennung (noch) eine Farbe ist, entscheidet erst `wirksameFarben`.
 */
export function stilWerteLesen(roh: unknown): StilWerte {
  if (!roh || typeof roh !== 'object') return {};
  const f = (roh as Record<string, unknown>).farben;
  if (!f || typeof f !== 'object') return {};
  const farben: Partial<Record<TextArt, string>> = {};
  for (const [k, v] of Object.entries(f as Record<string, unknown>))
    if (istArt(k) && typeof v === 'string' && KENNUNG.test(v)) farben[k] = v;
  return Object.keys(farben).length ? { farben } : {};
}

/** Eine JSON-Zeichenkette aus dem Speicher lesen; kaputt oder leer = keine Werte. */
export function stilWerteAusText(text: string | null): StilWerte {
  if (!text) return {};
  try {
    return stilWerteLesen(JSON.parse(text));
  } catch {
    return {};
  }
}

/** Für den Speicher: `null` = nichts gesetzt (Wert entfernen). */
export function stilWerteAlsText(w: StilWerte): string | null {
  const sauber = stilWerteLesen(w);
  return sauber.farben ? JSON.stringify(sauber) : null;
}

/** Die Farbe einer Textart setzen; die Vorgabe entfernt den Wert. */
export function farbeSetzen(w: StilWerte, art: TextArt, kennung: string): StilWerte {
  const farben = { ...w.farben };
  if (kennung === FARB_VORGABE[art]) delete farben[art];
  else farben[art] = kennung;
  return Object.keys(farben).length ? { ...w, farben } : {};
}

/** Hat `w` einen eigenen Wert für diese Textart? (Der blaue Punkt in „Alle Lieder“.) */
export function hatEigenenWert(w: StilWerte, art: TextArt): boolean {
  return w.farben?.[art] !== undefined;
}

/** Hat `w` überhaupt eigene Werte? */
export function hatWerte(w: StilWerte): boolean {
  return !!w.farben && Object.keys(w.farben).length > 0;
}

/**
 * Die Farbe, die für eine Textart gilt: der Wert des Lieds, sonst der von „Alle Lieder“, sonst `null` (= heutiges
 * Blatt). Eine entfernte eigene Farbe zählt als nicht gesetzt – dann gilt die nächste Stufe.
 */
export function farbeFuer(
  art: TextArt,
  lied: StilWerte,
  konto: StilWerte,
  eigene: readonly EigeneFarbe[],
): BlattFarbe | null {
  return farbeAus(lied.farben?.[art], eigene) ?? farbeAus(konto.farben?.[art], eigene) ?? null;
}

/** Was das Fenster zeigt: die geltende Farbe, sonst die Vorgabe. */
export function gezeigteFarbe(
  art: TextArt,
  lied: StilWerte,
  konto: StilWerte,
  eigene: readonly EigeneFarbe[],
): BlattFarbe {
  return farbeFuer(art, lied, konto, eigene) ?? FARB_VORGABE[art];
}

/**
 * **Die Farben fürs Blatt** – `undefined`, wenn alles wie heute ist (dann bleiben Optionen und Blatt exakt gleich). Eine
 * gewählte Farbe, die gleich der Vorgabe ist, fällt weg: Bei den Angaben hieße „Grau“ sonst „alles grau“ statt der
 * heutigen Mischung.
 */
export function wirksameFarben(
  lied: StilWerte,
  konto: StilWerte,
  eigene: readonly EigeneFarbe[],
): StilFarben | undefined {
  const aus: StilFarben = {};
  for (const { art } of TEXT_ARTEN) {
    const f = farbeFuer(art, lied, konto, eigene);
    if (f && farbKennung(f) !== FARB_VORGABE[art]) aus[art] = f;
  }
  return Object.keys(aus).length ? aus : undefined;
}

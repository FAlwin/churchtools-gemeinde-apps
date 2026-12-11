import type { Feld, Formular, OeffentlicheEinstellungen } from './formular';

/**
 * **Die Reihenfolge des Formulars und die Stelle des Kastens** (A2-1, A2-3a). Teil von `teilnehmende.ts` (dort auch
 * angeboten), aber eine eigene Datei ohne Abhängigkeiten zur Laufzeit: `bedingungen.ts` braucht `reihe` für die
 * Schritte, und `formular.ts` hängt an `bedingungen.ts` – ein Ring hätte das zod-Schema leer gelassen.
 */

/**
 * **Preis und Datenschutz werden nie übersprungen** (A2-3a, E84 – löst die alte Regel `amEnde` ab): Ohne Einwilligung
 * zum Datenschutz darf keine Anmeldung durchgehen, und der Preis gehört zur ganzen Anmeldung. Sie stehen jetzt an ihrer
 * Stelle im Formular, auch auf einer Seite mit Bedingung – dann rücken sie auf die nächste gezeigte Seite
 * (`seiteVon` in `formularSchritte.ts`), und kein Schritt blendet sie aus (`schrittVon`). Zugleich die beiden, die
 * früher fest am Ende standen: Daraus liest `mitKastenMarken` ältere Einstellungen.
 */
export function nieUebersprungen(f: Feld): boolean {
  return f.typ === 'price' || f.typ === 'privacy';
}

/**
 * **Lese-Übergang für die Stelle des Kastens.** Trägt kein Feld der Anmeldung `unterKasten`, stehen Preis und
 * Datenschutz unter dem Kasten – so war es immer („Kasten unter den Kontaktfragen“). Das Ergebnis trägt diese Angaben
 * dann ausdrücklich. Sonst (irgendein Feld trägt sie schon) unverändert, dieselbe Angabe zurück. Wer eine Markierung
 * setzt (`einordnen`, A2-2), ruft das zuerst auf – sonst schaltete die erste gesetzte Markierung den Übergang für
 * Preis und Datenschutz ab.
 */
export function mitKastenMarken(fo: Formular): Formular {
  // Preis und Datenschutz standen bis A2-3a fest am Ende (die alte Regel `amEnde`) – dieselben zwei, die nie
  // übersprungen werden.
  if (fo.anmeldung.some((f) => f.unterKasten) || !fo.anmeldung.some(nieUebersprungen)) return fo;
  return {
    ...fo,
    anmeldung: fo.anmeldung.map((f) =>
      nieUebersprungen(f) ? { ...f, unterKasten: true as const } : f,
    ),
  };
}

/**
 * **Gegenstück zu `mitKastenMarken`: Marken, die der Lese-Übergang ohnehin ergäbe, fallen weg.** Stehen genau Preis und
 * Datenschutz unter dem Kasten, ist das die Lage älterer Einstellungen – gespeichert wird sie wie dort, ohne Marken
 * (Platz in der Beschreibung, und der Code bleibt zeichengleich). Sonst unverändert, dieselbe Angabe zurück.
 */
export function kastenMarkenKnapp(fo: Formular): Formular {
  const markiert = fo.anmeldung.filter((f) => f.unterKasten);
  const standard = fo.anmeldung.filter(nieUebersprungen);
  if (
    markiert.length === 0 ||
    markiert.length !== standard.length ||
    markiert.some((f) => !nieUebersprungen(f))
  )
    return fo;
  return { ...fo, anmeldung: fo.anmeldung.map(({ unterKasten: _u, ...f }) => f) };
}

/**
 * **Wo steht der Kasten?** Die Kennung des ersten Felds der Anmeldung unter dem Kasten – „vor diesem Feld“, wie ein
 * Ziel beim Ziehen (`vorId`). `null` = nichts steht darunter, der Kasten schließt die Anmeldungsfragen ab.
 */
export function kastenStelle(fo: Formular): string | null {
  return mitKastenMarken(fo).anmeldung.find((f) => f.unterKasten)?.id ?? null;
}

/**
 * **Die Reihenfolge im öffentlichen Formular:** Anmeldungsfragen über dem Kasten, Personenfragen, Anmeldungsfragen
 * unter dem Kasten. Bei Einstellungen ohne Markierung: wie heute (Kontaktfragen, Personen, Preis, Datenschutz). Die
 * Felder sind die aus dem Formular selbst, nicht Kopien.
 */
export function reihe(fo: Formular): { oben: Feld[]; person: Feld[]; unten: Feld[] } {
  const unten = new Set(
    mitKastenMarken(fo)
      .anmeldung.filter((f) => f.unterKasten)
      .map((f) => f.id),
  );
  return {
    oben: fo.anmeldung.filter((f) => !unten.has(f.id)),
    person: fo.person,
    unten: fo.anmeldung.filter((f) => unten.has(f.id)),
  };
}

/**
 * **Wird diese Personenfrage bei Person `i` (0 = erste) gestellt?** Immer bei Person 1; bei den weiteren nur, wenn sie
 * „auch für weitere Personen“ angehakt ist – und der Haken zählt nur bei „Weitere Personen“ (`familie`). Weil `wer`
 * mitgeprüft wird, braucht es beim Tausch der Bausteine keine Aufräumarbeit: Ein stehengebliebenes `nurErste` ist
 * bei `kinder` und `einzeln` ohne Wirkung.
 */
export function gefragt(e: Pick<OeffentlicheEinstellungen, 'wer'>, f: Feld, i: number): boolean {
  return i === 0 || e.wer !== 'familie' || !f.nurErste;
}

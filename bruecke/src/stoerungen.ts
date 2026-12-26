/**
 * **Eine gleichbleibende Störung steht nur einmal im Protokoll.** Die Brücke prüft jede Minute; ohne diesen Baustein
 * schriebe sie bei geschlossenem ProPresenter jede Minute dieselbe Zeile (Probe 26.12.2026: 727 von 790 Zeilen), und der
 * Ringpuffer der Seite wäre nach gut drei Stunden voll davon.
 *
 * Je **Quelle** (Abgleich, Lebenszeichen …) wird jede Meldung bis zum Ende der Störung nur einmal geschrieben – auch wenn
 * zwei sich abwechseln (z. B. „nicht erreichbar“ und „Neuanmeldung erst vor kurzem versucht“). Restsekunden zählen nicht
 * als neue Meldung. `behoben` schreibt die Entwarnung, aber nur, wenn vorher etwas gemeldet war.
 *
 * Nur fürs Protokoll: Was die Seite zeigt (Stand, Uhrzeit der letzten Prüfung), führt jede Stelle selbst weiter.
 */
export function stoerungen(log: (text: string) => void) {
  const gemeldet = new Map<string, Set<string>>();
  return {
    melden(quelle: string, zeile: string): void {
      const texte = gemeldet.get(quelle) ?? new Set<string>();
      gemeldet.set(quelle, texte);
      const kern = zeile.replace(/\d+ s\b/g, '… s');
      if (texte.has(kern)) return;
      texte.add(kern);
      log(zeile);
    },
    behoben(quelle: string, zeile: string): void {
      if (gemeldet.delete(quelle)) log(zeile);
    },
  };
}

/**
 * **Die Spalten zur Wahl in Gruppen** – „Zur Person“, „Antworten“ und die eigenen Felder der Gemeinde (H2). Eine Stelle für
 * „Neue Ansicht“ und die Druckliste; leere Gruppen lässt die Hakenliste weg (`SpaltenHaken`).
 */
import { istEigeneSpalte } from '@shared/anmeldung/eigeneFelder';
import { istAntwortSpalte } from '@shared/anmeldung/tabelle';

export function spaltenInGruppen<S extends { schluessel: string }>(
  spalten: S[],
  erste = 'Zur Person',
): { titel: string; zeilen: S[] }[] {
  const eigene = spalten.filter((x) => istEigeneSpalte(x.schluessel));
  const uebrige = spalten.filter((x) => !istEigeneSpalte(x.schluessel));
  return [
    { titel: erste, zeilen: uebrige.filter((x) => !istAntwortSpalte(x.schluessel)) },
    { titel: 'Antworten', zeilen: uebrige.filter((x) => istAntwortSpalte(x.schluessel)) },
    { titel: 'Eigene Felder aus ChurchTools', zeilen: eigene },
  ];
}

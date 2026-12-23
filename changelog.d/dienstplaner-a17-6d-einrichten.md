### Intern (Dienstplaner, A17-6d)

_Für Gemeinden noch nicht angekündigt: Die Einrichtung erscheint vorerst nur in der Test-Instanz (bis Paket 6f)._

- **ProPresenter-Brücke einrichten aus dem Dienstplaner:** Unter Einstellungen › ProPresenter stehen drei Schritte – die
  Ablage in ChurchTools mit einem Knopf anlegen (nur wer beim Dienstplaner „Kategorien erstellen“ und „Berechtigungen verwalten“
  darf – sonst „Nicht prüfbar“, damit keine zweite Ablage entsteht; Rechte setzt der Dienstplaner nicht), die Zeile für den ProPresenter-Rechner (Mac oder Windows) zum Kopieren und der Weg zur Anleitung. Ohne
  das Recht steht dort, wer helfen kann.
- **„Neue Version“:** Meldet eine Brücke eine ältere Version, steht das am Rechner; wer einrichten darf, bekommt die Zeile zum
  Aktualisieren gleich aufgeklappt.
- `shared/propresenter/einrichten.ts` (`ppAblageEinrichten`, `brueckeVeraltet`, `EINRICHT_ZEILE`, `BRUECKE_AKTUELL` = 1.0.0
  mit Wächter gegen `einrichten.sh`/`.ps1` und die Zeilen in `DIENSTPLANER.md`); `usePpAblage` startet den Takt neu, wenn die
  Ablage nachträglich angelegt wird; Demo `?demo&pp=keine|leer|alt|abgelehnt|unklar|unlesbar|nichtpruefbar`.

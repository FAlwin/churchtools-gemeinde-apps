### Behoben (Protokolle + Organigramm + Dienstplaner)

- **Die Fehlermeldung stimmt wieder:** Wenn ChurchTools geantwortet, eine Änderung aber nicht übernommen hat (To-Do, Schreibsperre, Protokoll speichern, Vermerk, Reihe, Vorschlag), steht jetzt „ChurchTools hat … nicht übernommen. Bitte noch einmal versuchen.“ statt „ChurchTools antwortet gerade nicht“ – das führte auf die falsche Spur. Ebenso beim Anlegen einer Untergruppe, wenn ChurchTools keinen Status „aktiv“ nennt: Die Meldung nennt den eigentlichen Grund.

### Behoben (Protokolle)

- **Die Schreibsperre wird beim Schließen oder Neuladen des Tabs freigegeben**, nicht erst nach zehn Minuten. Bisher geschah das nur beim Wechsel auf einen anderen Reiter; wer den Tab schloss, blockierte das Protokoll für die anderen, bis die Sperre von selbst verfiel.

### Intern (Protokolle + Organigramm + Dienstplaner)

- Ein Wächtertest (`ui/design/fehlerKlartext.test.ts`) verhindert neue Meldungen als Klartext-`Error` in diesen drei Apps; erlaubt sind nur die fünf inneren Kurzschlüsse, die er einzeln nennt.

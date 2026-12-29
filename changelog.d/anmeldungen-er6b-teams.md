### Neu (Anmeldungen)

- **Teams geführt einrichten:** In der Einrichtung wählst du jetzt auch, welche Teams Veranstaltungen anbieten: welche Rollen anlegen,
  einrichten und freigeben, welche nur die Anmeldungen bearbeiten, und in welche Kalender das Team Termine stellt. Die App schlägt
  die Rollen nach ihrem Namen vor und setzt die Rechte in ChurchTools erst nach der Vorschau. Bisher waren das drei Schritte von Hand
  in der Rechteverwaltung.
- **Folgen sind vorher zu sehen:** Gelten durch die Einrichtung auch Rechte, die beim Team schon für Untergruppen eingetragen waren,
  steht das in der Vorschau. Entzogene Rechte bleiben entzogen, eine höhere Einstellung bleibt.
- **Prüfliste mit Teams:** „Einstellungen“ → „Einrichtung“ zeigt je Team, was fehlt.

### Intern (Einrichtung)

- `shared/ct/einrichtung.ts`: Rechte für Untergruppen (`untergruppen`), Auswahl erst im Lauf (`auswahl`), Reihenfolge (`zuletzt`),
  `folgen` in der Vorschau, `unklarVonHand` und `entfaellt` für eigene Punkte. Die Ebenen der Untergruppen in
  `shared/ct/untergruppenEbene.ts` über die alte Schnittstelle. Die anderen Apps setzen dieselben Rechte wie vorher.

### Neu (Anmeldungen – „Für wen?“ und Sortieren, L3)

- **Karte „Für wen?“ in „Vorbereiten“** (Schritt 1 „Was & wann“): Zielgruppe und Altersgruppen der Veranstaltung. „Bearbeiten“
  öffnet ein Fenster mit der Zielgruppe (eine oder „Keine – für alle“) und den Altersgruppen (beliebig viele) aus den
  ChurchTools-Stammdaten; ohne Auswahl steht „Für alle“. Fehlt eine Altersgruppe (z. B. 0–12), steht der Hinweis, dass ein Admin
  sie in ChurchTools unter den Stammdaten der Gruppen anlegt. Gespeichert wird an der Gruppe in ChurchTools (Zielgruppe und
  Altersgruppen sind dort auch in der CT-App zu sehen), danach nachgelesen; „Rückgängig“ stellt den alten Stand zurück. Wer die
  Gruppe in ChurchTools nicht bearbeiten darf, bekommt eine verständliche Meldung statt eines stillen Fehlschlags.
- **„Anmelden“ sortiert statt zu sperren:** Veranstaltungen, die zu mindestens einer anmeldbaren Person passen, stehen oben und tragen
  das Etikett „passt für Ada“ bzw. „passt für Ada und Ben“. Der Rest liegt zugeklappt unter **„Weitere offene Veranstaltungen (N)“**
  (und lässt sich trotzdem anmelden); gibt es nichts Unpassendes, gibt es den Klappbereich nicht. Die Regel: Zielgruppe „Männer“ oder
  „Frauen“ prüft das Geschlecht, die Altersgruppen das Alter **am ersten Tag der Veranstaltung** (wie die Preise nach Alter); eine
  Altersgruppe genügt. **Was unbekannt ist, passt** – bei den Kindern nennt ChurchTools Geschlecht und Geburtstag meist nicht.
  Jede andere Zielgruppe (Jeder, Kinder, Jugendliche …) gilt für alle.
- **Im Fenster „Anmelden“:** Eine Person, die laut Ausschreibung nicht passt, steht grau mit dem Hinweis „passt laut Ausschreibung
  nicht“, ist nicht vorgewählt – lässt sich aber anhaken.
- Die Regel ist eine Funktion (`shared/anmeldung/fuerWen.ts`) für Liste, Etikett und Fenster. Die Demos von „Anmelden“ und
  „Anmeldungen“ zeigen beides.

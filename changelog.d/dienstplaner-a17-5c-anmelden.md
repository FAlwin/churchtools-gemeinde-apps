### Intern (Dienstplaner)

- ProPresenter-Brücke (A17-5c): Eingerichtet wird jetzt über die Seite der Brücke statt mit Dateien von Hand. Benutzername und
  Passwort des Kontos „ProPresenter“ eintragen, bei Zwei-Faktor danach den Code. Die Brücke holt damit den Anmelde-Schlüssel,
  meldet sich zur Probe damit an und legt ihn nur für den eigenen Benutzer lesbar ab. Das Passwort wird nicht gespeichert und
  steht in keiner Protokollzeile. Am Mac findet die Seite ProPresenter von selbst. Dazu „Port dieser Seite ändern …“ und
  „Abmelden …“ (löscht nur den Schlüssel auf diesem Rechner). Lehnt ChurchTools den Schlüssel ab, bietet die Seite neu anmelden
  an, ohne etwas zu löschen. Andere Adressen als die Test-Instanz weist sie ab, bevor das Passwort irgendwohin geht; nach fünf
  Fehlversuchen pausiert sie eine Minute.

### Neu (Anmeldungen)

- **Geführt einrichten:** Wer die Anmeldungen zum ersten Mal öffnet, beantwortet zwei Fragen – wer damit arbeitet und welche
  Angaben neue Personen bekommen – und sieht danach jede Änderung, bevor etwas in ChurchTools gespeichert wird. Ablagen, Rechte
  und der Gruppentyp „Anmeldung“ entstehen in einem Durchgang; einzelne Punkte lassen sich abwählen. Du brauchst dafür „Kategorien
  erstellen“ und „Berechtigungen verwalten“ – fehlt eines, sagt die Seite, welches.
- **Einrichtung prüfen:** Unter „Einstellungen“ → „Einrichtung“ steht, ob Ablagen, Rechte, Gruppentyp und das Formular stimmen und
  was genau wo fehlt. „Beheben …“ holt es nach der Vorschau nach.

### Geändert (Anmeldungen)

- **Rechte werden nicht mehr still gesetzt:** Bisher ergänzte die App beim Öffnen durch einen Admin die Leserechte und Ablagen für
  Einstellungen, Vorlagen und Ansichten von selbst. Jetzt geschieht das nur noch in der Einrichtung, nach einer Vorschau. Kommt
  später jemand dazu, zeigt es die Prüfliste; die Person selbst sieht einen Satz, an wen sie sich wendet. Bestehende Rechte
  bleiben, wie sie sind. Die Nachweise bleiben unverändert.

### Intern (Einrichtung)

- `shared/ct/einrichtung.ts`: Punkte `vonHand` (nur prüfen, nie ausführen) und `fremd` (versteckte Ablagen anderer Teile derselben
  Erweiterung halten das Anlegen nicht auf); `Pruefliste` mit Link zur Anleitung je Abschnitt. Der Gemeinde-Stream ist unverändert.

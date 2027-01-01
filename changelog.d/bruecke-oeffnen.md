### Neu (Dienstplaner + ProPresenter-Brücke)

- **ProPresenter mit dem Ablauf verbinden:** Ein kleines Programm auf dem Rechner mit ProPresenter – die Brücke – legt vor jedem
  Gottesdienst eine Playlist mit dem Ablauf aus ChurchTools an und hält sie aktuell. Geht in ProPresenter ein Eintrag live, kann die
  Live-Ansicht mitschalten.
- **Einrichten in drei Schritten:** Wer den Dienstplaner einrichten darf, findet unter Einstellungen › ProPresenter alles Nötige: die
  Ablage in ChurchTools mit einem Knopf anlegen, eine Zeile für Mac oder Windows kopieren und auf dem ProPresenter-Rechner
  ausführen, dort anmelden. Gibt es später eine neuere Brücke, steht es am selben Ort.
- **Für wen:** für alle Gemeinden, deren ChurchTools-Adresse auf `.church.tools` endet. Mit einer eigenen Domain geht es noch nicht.
  Jede andere Adresse weist die Brücke ab. Vor dem Anmelden zeigt die Seite, an welche Gemeinde das Passwort geht, und fragt nach. Die Anleitung steht in
  `docs/betrieb/PROPRESENTER.md`.

### Intern (Dienstplaner + ProPresenter-Brücke, A17-6f)

- Eine Regel für die Adresse (`instanzAus` in `shared/propresenter/einrichten.ts`) statt `ERLAUBTE_INSTANZ`. Wechselt eine
  eingerichtete Brücke die Instanz, bekommt sie eine neue Kennung, und der alte Anmelde-Schlüssel wird vorher gelöscht.
  Einrichtungsseite: Adressfeld ohne Vorbelegung. Die Release-Beschreibung verweist auf
  `PROPRESENTER.md`.
- Rückfrage vor dem Anmelden: `/pruefen` liest den Namen der Gemeinde (`GET /api/info`, ohne Anmeldung); `/einrichten` braucht die
  Bestätigung daraus (eine Adresse, einmal, 5 Minuten).
- Einrichtung robuster: `--quelle` nur mit https oder Ordner, keine Zugangsdaten in der Adresse von ProPresenter, dort keine
  Weiterleitungen, liegen gebliebene Hilfsdateien werden weggeräumt, das Protokoll schwärzt auch die Schreibweise in JSON.

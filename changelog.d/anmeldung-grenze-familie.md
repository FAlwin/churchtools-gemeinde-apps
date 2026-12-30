### Neu (Anmeldungen)

- **Familie auf einmal nachrücken lassen:** Warten mehrere Personen einer Anmeldung, gibt es jetzt „Alle … nachrücken lassen“, im Fenster der Anmeldung
  und im Reiter „Warteliste“. Eine Rückfrage, ein Betrag, danach eine gemeinsame fertige Mail. Einzeln geht es weiter. Klappt es mittendrin nicht, sagt
  das Fenster, wer schon einen Platz hat und wer noch wartet. Sind die Mails eingerichtet, schickt ChurchTools jeder Person ihre eigene Bestätigung.

### Geändert (Anmeldungen)

- **Voll heißt: erst die Grenze anheben.** Ist kein Platz frei, fragt die Erweiterung „Grenze von 20 auf 21 anheben?“, und erst danach kommt jemand dazu.
  Das gilt beim Nachrücken, bei „Von Hand“, „Person dazu“ und „Zurückholen“, egal ob ihr nach Personen oder nach Anmeldungen begrenzt. Mit Nein, ohne
  das Recht dazu oder bei einem Fehler kommt niemand dazu. „Rückgängig“ setzt auch die Grenze zurück, außer jemand hat sie inzwischen geändert.
- **Der blaue Hinweis bleibt, bis die ganze Familie dabei ist:** Hat erst ein Teil einer Anmeldung einen Platz, zeigen Kachel, Startseite und Warteliste
  weiter, dass die übrigen nachrücken können.

### Intern (Anmeldungen)

- **Eine Regel, ein Schreibweg:** Was angehoben werden muss, sagt nur `noetigeAnhebung` (`shared/anmeldung/begrenzung.ts`); angehoben, nachgelesen und
  zurückgenommen wird nur in `platzSchaffen` (`anmeldungen/src/grenzeAnheben.ts`), frisch gezählt vor jedem Platz des Teams. Ein Ja gilt nur für genau die
  gezeigte Frage (`usePlatz`, `anhebungErlaubt`). `ueberGrenze`, `danachText` und `neuesMax` sind entfallen.

### Neu (Anmeldungen)

- **Nachlass beim Absagen:** Habt ihr den Betrag einer Anmeldung von Hand gesenkt oder erhöht und sagt jemand ab, fragt das Fenster jetzt, ob das so
  bleiben soll. Bei beiden Antworten steht der neue Betrag dabei, vorgewählt ist „Behalten“. Bisher entfiel ein Nachlass ohne Hinweis.
  „Rückgängig“ stellt den alten Betrag wieder her.

### Behoben (Anmeldungen)

- **Nachlass eines Geschwisters nicht mehr nachgefordert:** Hatte ein nachgerücktes Geschwister auf der eigenen Zahlung einen Nachlass und sagte ein
  anderes ab, stieg die Zahlung der Anmeldung um diesen Betrag. Jetzt bleibt sie richtig.
- **Abbruch bei „Alle nachrücken lassen“:** Geht es nach der ersten Person nicht weiter und sind die Mails eingerichtet, sagt das Fenster jetzt, dass in
  ihrer Bestätigung womöglich noch der Betrag für alle steht.

### Intern (Anmeldungen)

- **Nachlass aus der Aufschlüsselung:** `nachlassVonHand` (`shared/anmeldung/zahlung.ts`) liest den Betrag vor der Änderung von Hand, statt ihn neu zu
  rechnen. So stimmt er auch, wenn sich die Preise seitdem geändert haben. `AbsagePlan.haupt.zusammen` heißt jetzt `stand`.

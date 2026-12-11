### Neu (Anmeldungen – Seite „Anmelden“, L2)

- **„Anmelden“ im Fenster:** In der Erweiterung „Anmelden“ hat jede Veranstaltung den Knopf **Anmelden** (er fehlt, wenn alle schon
  dabei oder angefragt sind). Das Fenster zeigt Name und Datum, die Personen der Familie zum Anhaken (wer schon dabei ist, steht grau
  mit Etikett da) und den Kontakt aus dem eigenen Profil. Danach kommen die Fragen der Veranstaltung je gewählter Person – dasselbe
  Formular wie beim Anmelde-Link mit Preisen, Bedingungen, Warteliste und Datenschutz, nur ohne Namensfelder. Für weitere Personen
  steht dort der Hinweis mit dem Link zum öffentlichen Formular. Am Ende die Ergebnis-Seite; schließt man das Fenster, lädt die Liste
  neu.
- **Eine Sende-Schleife für beide Wege:** Das Abschicken (Platz/Warteliste je Person, Mails, Nachricht ans Team) liegt jetzt in
  `shared/anmeldung/sendeSchleife.ts` und wird vom öffentlichen Formular und von „Anmelden“ benutzt – mit dem Zugang „anonym“ oder
  „login“. Das öffentliche Formular verhält sich unverändert.
- **Vergangene Veranstaltungen verschwinden aus der Liste** (E111): Was vor heute zu Ende war (ohne Ende: vor heute begann), wird
  nicht mehr gezeigt; ohne Termin bleibt die Veranstaltung stehen.
- Fehler wie im Formular: Bei Netzproblemen, Serverfehlern, Drosselung (429) oder Zeitüberschreitung bleiben die Eingaben stehen und
  es steht nie still „angemeldet“.
- Die Demo (`?demo`) enthält erfundene Fragen und Preise; abgeschickt wird dort ohne Netz.

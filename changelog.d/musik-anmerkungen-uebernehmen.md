### Neu (Musik-App)

- **Anmerkungen übernehmen:** Im Lied-Menü steht bei „Anzeige“ der Eintrag **„Anmerkungen übernehmen ›“**, sobald es
  zu einem Lied eigene Anmerkungen auf einer anderen Version, Darstellung (Akkorde & Text / Nur Text) oder einer
  hochgeladenen Datei (PDF, Bild) gibt. Man wählt die Quelle, sieht, welche Seite wohin geht, und übernimmt die
  Anmerkungen Seite für Seite auf das gezeigte Blatt; die Quelle bleibt unverändert. Hat das Blatt schon Anmerkungen,
  fragt die App „Dazulegen“ oder „Ersetzen“ – vorausgewählt ist Dazulegen. Mit „Rückgängig“ in der Meldung lässt sich
  das Übernehmen zurücknehmen; zurechtschieben geht mit dem Lasso. Anmerkungen von einer Datei werden aufs
  Akkordblatt eingepasst.
- **Nach „Ablauf ändern“ am Original** entsteht eine neue Version, die Anmerkungen bleiben am Original. Die Meldung
  danach bietet jetzt „Übernehmen …“ an und bleibt stehen, bis man „Übernehmen …“ oder „Schließen“ antippt.

### Intern (Musik-App)

- Der Team-Notizen-Import kopiert über denselben Baustein (`anmerkungenKopieren` in `services/annotations.ts`).

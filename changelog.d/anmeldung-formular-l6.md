### Geändert (Anmeldungen)

- **Einladung zu ChurchTools sicherer** (Paket L, Sicherheitsprüfung L6, E121): Die Einladungsgruppe steht jetzt auf
  „Bestätigung per E-Mail für alle“ – vorher konnte jemand per direktem Aufruf der Schnittstelle eine fremde Adresse ohne
  Bestätigung eintragen, und ChurchTools lud sie sofort ein. „Einrichten“ holt den Wert bei vorhandenen Gruppen nach. Mit
  Haken schickt das Formular nur noch den Schlüssel für die Adresse des Kontakts: ChurchTools sendet eine Mail mit einem Link,
  dort schließt die Person die Anmeldung ab – danach folgt die Einladung. Die Ergebnis-Seite sagt es in einem Satz. Das
  Formular schickt außerdem nur an eine Gruppe, die sich als Einladungsgruppe der Erweiterung zu erkennen gibt.
- **Haken „Zugang zu ChurchTools“ erst ab 16 Jahren:** Fragt das Formular das Geburtsdatum und ist die erste Person
  (der Kontakt) unter 16, gibt es den Haken nicht; ein schon gesetzter zählt dann nicht. Der Text nennt „ab 16 Jahren“.
- **Team lädt ein, Alter unbekannt:** Kennt ChurchTools von der Person, die eingeladen würde, weder Alter noch Geburtstag,
  weist die Rückfrage darauf hin („Lade nur ein, wer mindestens 16 Jahre alt ist“). Eingeladen werden kann weiterhin.

### Behoben (Anmeldungen)

- **Zeitüberschreitung nach dem Abschicken:** Antwortet ChurchTools beim Anmelden nicht rechtzeitig (oder fällt das Netz nach dem
  Absenden weg), sagt die Meldung ehrlich, dass die Anmeldung vielleicht trotzdem angekommen ist und man erst ins
  E-Mail-Postfach schauen soll – statt „bitte gleich noch einmal versuchen“. Im Fenster „Anmelden“ (mit Login) sieht die
  Erweiterung zuerst nach, ob die Person schon angemeldet ist.
- **Fenster „Anmelden“ (mit Login):** Liefert ChurchTools die Personenliste nicht mit, wird nichts geschickt, statt jeder
  Person still die Adresse der angemeldeten Person einzusetzen.

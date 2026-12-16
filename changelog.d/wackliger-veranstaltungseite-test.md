### Intern (Anmeldungen)

- **Test der Veranstaltungsseite fragt nicht mehr wirklich ChurchTools:** Das Recht „zu ChurchTools einladen“ und das
  Gemeindelogo waren nicht nachgestellt, auf einem langsamen CI-Rechner blieb die Seite dadurch bei „Wird geladen …“ und
  fremde PRs wurden rot. Jetzt macht jeder echte Netzaufruf in dieser Datei den Test rot und nennt die Adresse. Der Test
  „Nachziehen scheitert“ wartet auf seine eigene Warnung statt auf irgendeine.

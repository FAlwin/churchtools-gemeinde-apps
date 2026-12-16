### Intern (Website)

- Compose-Datei für den Bau-Dienst auf dem NAS (`deploy/baudienst-compose.yml`, Vorlage `deploy/baudienst.env.beispiel`): fester
  Projektname, benanntes Volume, `BAUDIENST_NAME=nas` und `NOINDEX=ja` fest, `known_hosts` nur lesend aus dem Projektordner, eigener
  Watchtower (Fork 1.25.0, Scope `website-baudienst`, täglich 04:30). Die CI startet die Datei mit dem frisch gebauten Image und prüft
  Benutzer, Werte, Volume und den sauberen Stopp (W5-4d-2).

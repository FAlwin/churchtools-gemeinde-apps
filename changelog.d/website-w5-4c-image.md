### Hinzugefügt (Website)

- **Image des Bau-Dienstes (W5-4c):** Der Bau-Dienst der Website bekommt ein eigenes Docker-Image (`baudienst/Dockerfile`, Alpine + `sftp`, läuft als Benutzer `node`, Daten im Volume `/daten`). Die CI baut und prüft es bei jedem Pull Request; veröffentlicht wird es später über den Tag `baudienst-vX.Y.Z` (eigener Workflow, kein GitHub-Release). Noch nicht im Einsatz – das NAS folgt in W5-4d.

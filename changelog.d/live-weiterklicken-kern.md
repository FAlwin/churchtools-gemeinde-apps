### Intern (Musik-App)

- **Live weiterklicken im Liedblatt, Teil 1 (Kern):** Die Regeln und der Anschluss sind da, zu sehen ist noch nichts.
  Ein Kern für Erweiterung und Server (`shared/live/`), geschaltet wird wie mit einem Klick in der Live-Ansicht des
  Dienstplaners. Neue Wege auf dem Server: `GET`/`POST /api/services/:id/live` und `GET …/live/stand`. Der
  Browser-Anschluss `altPort` liegt jetzt in `ui/ct/`.

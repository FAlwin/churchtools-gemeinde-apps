### Neu (Website)

- **Bau-Dienst duldet benannte fremde Ordner:** Die neue optionale Einstellung `BAUDIENST_FREIE_ORDNER` (kommagetrennt, z. B. `gebetswoche`) nennt Ordner in der Wurzel des Webspace, die jemand anderes betreibt. Der Fremd-Schutz bricht dafür nicht mehr ab – im Takt, bei `npm run zurueck`/`weiter` und beim Nehmen der Lauf-Sperre –, der Dienst fasst sie nie an und löscht sie nie. Eine Datei mit dem Namen bleibt fremd. Ungültige Namen (Großbuchstaben, `v<Zahl>`, eigene Namen des Dienstes, Pfade) brechen beim Start ab. Ohne die Einstellung ändert sich nichts.

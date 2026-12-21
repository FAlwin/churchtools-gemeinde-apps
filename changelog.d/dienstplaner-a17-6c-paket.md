### Neu (ProPresenter-Brücke, A17-6c)

- **Einrichten mit einer Zeile:** Die Brücke für den ProPresenter-Rechner kommt als Paket mit eigenem Node – am Mac im
  Terminal, unter Windows in PowerShell, ohne Node zu installieren und ohne Administrator. Dieselbe Zeile aktualisiert:
  Einstellungen und Anmelde-Schlüssel bleiben, scheitert etwas, läuft die bisherige Brücke weiter. Danach startet die Brücke
  bei jeder Anmeldung von selbst. Mit „entfernen“ verschwindet sie wieder; in ChurchTools wird dabei nichts gelöscht.

### Intern (ProPresenter-Brücke, A17-6c)

- `bruecke/paket.mjs` (Node 26 aus `bruecke/node.json` mit SHA-256, drei Archive + `SHA256SUMS`), `einrichten.sh`/`.ps1`,
  Release-Workflow `bruecke-release.yml` (Tag `bruecke-v*`, Prüfung auf Mac Apple, Mac Intel und Windows vor dem
  Veröffentlichen, `make_latest: false`; Trockenlauf in jedem PR auf `bruecke/`), App „ProPresenter-Brücke“ in
  `scripts/release-notizen.mjs`.

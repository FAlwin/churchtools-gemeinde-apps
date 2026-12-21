### Intern (Dienstplaner)

- **ProPresenter-Brücke als eigenes Programm (A17-6b).** Die Brücke lässt sich zu einer Datei bündeln
  (`bruecke/buendeln.mjs`, esbuild, CommonJS – die EINE Stelle für die Bündel-Einstellungen, auch fürs Paket in A17-6c) und
  trägt ihre Version fest eingesetzt (`src/version.ts`, aus dem Tag; aus dem Repo weiter aus `package.json`); `--version`
  nennt nur sie. **Neuer Standardordner:** Mac `~/Library/Application Support/ProPresenter-Bruecke`, Windows
  `%LOCALAPPDATA%\ProPresenter-Bruecke` (`standardOrdner`); `~/propresenter-bruecke` wird nicht angefasst und geht weiter mit
  `--ordner`. **Nur eine Brücke je Ordner:** `laeuft.json` (Prozess, Port, Lauf-Kennung, Version); läuft dort eine, die lebt
  und unter ihrem Port mit derselben Kennung antwortet (`GET /programm`), endet ein zweiter Start ohne Fehler – vor dem Öffnen
  der Seite. Der Betrieb startet erst, wenn der Ordner gehalten ist (`src/programm.ts`); angelegt wird exklusiv, entfernt nur
  der eigene Eintrag. **Protokoll als Datei** `protokoll.txt`: mit Datum, UTF-8, 0600, dieselbe Schwärzung, höchstens 1 MB
  plus `protokoll.alt.txt`, ein Schreibfehler hält die Brücke nicht an; der Grund eines Absturzes steht darin. Neuer
  CI-Schritt „ProPresenter-Brücke als Programm“ (`bruecke/probe-programm.mjs`): bündelt in einen Ordner außerhalb des Repos,
  startet dort und prüft Version, `laeuft.json`, zweiten Start, `protokoll.txt` und sauberes Ende.
  Beim Bündeln ist `import.meta` nur in `src/version.ts` erlaubt (im CommonJS-Bündel leer); jede andere Stelle bricht das
  Bündeln ab. **Prüfpunkte für A17-6c (Windows), ungemessen:** `laeuft.json` wird über einen harten Link angelegt (NTFS),
  geändert über Umbenennen auf eine bestehende Datei; die Rechte 0600 wirken dort nicht; ohne SIGTERM endet die Brücke hart,
  `laeuft.json` bleibt stehen und der nächste Start übernimmt sie (die Probe prüft unter Windows nur, dass der Prozess weg ist).

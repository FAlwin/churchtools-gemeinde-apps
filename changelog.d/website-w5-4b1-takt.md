### Neu (Website)

- **Anhalten und Weitermachen (W5-4b-1):** Im Reiter „Freigaben“ steht in Warnfarbe „Online-Stellen ist angehalten (seit 14.12., 15:10) – neue Freigaben gehen erst danach online.“, solange der Bau-Dienst angehalten ist. Kein Alarm, keine Mail; neue Freigaben warten, bis es weitergeht.

### Intern (Website)

- **Bau-Dienst im Takt:** `npm start --workspace=baudienst` läuft dauerhaft (`baudienst/src/takt.ts`): alle 3 Minuten ein Lauf, nie zwei gleichzeitig, täglich ab 03:00 (Uhr der Gemeinde) ein erzwungener Neubau (verpasst: beim nächsten Takt, höchstens einmal je Tag). Nach Fehlern 3 → 6 → 12 → 30 Minuten Pause, ein Erfolg setzt zurück; ein Lauf darf höchstens 10 Minuten dauern. Die Konsole bleibt ruhig (stündlich eine Zeile); SIGTERM/SIGINT beenden im Leerlauf sofort, sonst nach dem laufenden Lauf. `npm run lokal` bleibt ein Einzellauf.
- **Angehalten-Marke `.angehalten`** auf dem Webspace: `npm run zurueck` legt sie an (vor dem Umschalten, damit der Takt das Zurückschalten nicht überschreibt), `npm run weiter` löscht sie. Mit Marke baut der Dienst lokal weiter, lädt aber nichts hoch und schaltet nichts um (Ergebnis `angehalten`, Status mit `angehaltenSeit`). Der Fremd-Schutz kennt die Datei.
- **`.htaccess` richtig vergleichen:** Ist online dieselbe Version, aber der Text der `.htaccess` weicht ab (neue Regeln), wird nur sie neu umgeschaltet – keine neue Version.
- **Keine doppelten Adressen:** Direkte Anfragen auf `/v<N>/…` beantwortet die `.htaccess` mit 404 und der eigenen Seite; der Dienst prüft neue Versionen vor dem Umschalten mit dem Kopf `X-Baudienst-Pruefung`.
- Das Beenden braucht später in der Compose-Datei `stop_grace_period: 2m` (W5-4d, steht in `docs/betrieb/WEBSITE.md`).

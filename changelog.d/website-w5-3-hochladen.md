### Intern (Website)

- **Bau-Dienst lädt hoch (W5-3):** Nach dem lokalen Bau lädt der Dienst die Website per `sftp` (OpenSSH) in einen neuen Ordner `v<N>/` auf den
  Webspace, prüft per HTTP, dass die wichtigsten Dateien byte-gleich ankommen, und schaltet erst dann mit einer neuen `.htaccess` um;
  danach prüft er noch einmal und stellt bei einem Fehler die alte `.htaccess` zurück. Liegt auf dem Webspace etwas Fremdes (z. B. eine
  WordPress-Installation), schreibt er nichts. Die vorherige Version bleibt zum Zurückschalten liegen (`npm run zurueck --workspace=baudienst`),
  ältere werden anhand ihrer Dateiliste gelöscht. Ohne `SFTP_HOST` wird nur lokal gebaut. Siehe `docs/betrieb/WEBSITE.md`.

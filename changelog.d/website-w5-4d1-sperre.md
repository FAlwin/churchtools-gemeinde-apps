### Neu (Website)

- **Zweiter Bau-Dienst sichtbar (W5-4d-1):** Schreibt ein zweiter Bau-Dienst auf denselben Webspace – etwa ein vergessener Takt auf dem Mac neben dem NAS –, steht im Reiter „Freigaben“ unter der Zeile des Bau-Dienstes in Warnfarbe „Ein zweiter Bau-Dienst (<Name>) schreibt auf diesen Webspace.“ Kein Alarm, keine Mail.

### Intern (Website)

- **Lauf-Sperre auf dem Webspace:** Bau-Dienst (Takt und `npm run lokal`) und die Befehle `npm run zurueck`/`weiter` schreiben nie gleichzeitig (`baudienst/src/sperre.ts`). Die Sperre ist der Ordner `.baudienst-sperre/` mit der Datei `wer`; genommen wird erst nach der Fremd-Prüfung (`mkdir` + `wer` in einem Batch), erneuert direkt vor dem Umschalten (gehört sie nicht mehr diesem Lauf: nicht umgeschaltet), freigegeben am Ende auch nach Fehlern. Verwaist nach 30 Minuten; die Sperre des eigenen beendeten Vorgängers übernimmt ein Takt sofort, aber nur mit gesetztem `BAUDIENST_NAME`. Im Normalfall 3 SFTP-Verbindungen je Lauf.
- **Belegt ist kein Fehler:** „Lauf – BELEGT: Ein Bau-Dienst (<Kennung>) arbeitet gerade …“, Exit 0, kein Status; der Takt versucht es nach 3 Minuten wieder, die Fehlerfolge bleibt unverändert. Ein Mac-Befehl meldet „… in ein paar Minuten noch einmal, oder den Container stoppen.“ (Exit 1).
- **`.baudienst-schreiber`** (bleibende Datei, je Zeile Kennung und Zeit) und das neue optionale Status-Feld `zweiterSchreiber`; die Mac-Befehle schreiben die Datei nie. Der Fremd-Schutz kennt `.baudienst-sperre` (nur als Ordner) und `.baudienst-schreiber` (nur als Datei).
- **Neue Einstellung `BAUDIENST_NAME`** (optional, auf dem NAS `nas`; `mac-befehl` ist reserviert).
- **Nicht abwärtskompatibel auf dem Webspace:** Ältere Fassungen des Dienstes (Image `baudienst-v0.1.0`) halten `.baudienst-schreiber` für fremd und brechen ab, sobald diese Fassung einmal gelaufen ist – das NAS braucht ein Image ab W5-4d-1.

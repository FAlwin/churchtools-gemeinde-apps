### Neu (Website)

- **Rückmeldung des Bau-Dienstes (W5-4a):** Der Reiter „Freigaben“ zeigt oben eine Zeile, ob die Website online ist – „Online seit 14.12.,
  10:02“, „Wird gerade online gestellt …“, „Online stellen gescheitert: …“ oder „Der Bau-Dienst hat sich seit … nicht gemeldet“. Kein Alarm, keine
  Mail; wo es keinen Bau-Dienst gibt (oder die Rückmeldung nicht lesbar ist), steht keine Zeile.
- Eine schon eingerichtete Website bekommt die neue Status-Kategorie über „Rechte setzen“ („Wer darf was“); der Admin sieht beim Start den Hinweis, bis
  sie da ist. Alle Rollen mit Zugriff können sie lesen, niemand aus der Gemeinde schreibt dort.

### Intern (Website)

- Neuer Wert `website-baustatus` in der neuen Kategorie `baudienst-g<ID>` (`shared/website/bauStatus.ts`: Schema, Lesen/Schreiben mit Nachlesen,
  `juengsteFreigabe`, `statusZeile`). Der Bau-Dienst schreibt ihn nach jedem Lauf mit SFTP (`baudienst/src/status.ts`): `hochgeladen` immer, „unverändert“
  nur bei Änderung oder nach sechs Stunden; Meldungen werden gesäubert und auf 300 Zeichen gekürzt. Er schreibt **nur** diese Kategorie (`statusPort`: nur
  `POST`/`PUT` auf ihre Werte), und ein Fehler beim Melden lässt den Lauf unberührt.
- `Kategorien.baudienst` im Soll der Rechte (Kategorie + Daten sehen für jede Rolle mit Zugriff, auch die der Untergruppen) und in `verwaltetVon`;
  `websiteHinweis` kennt die fehlende Kategorie. Das Bau-Konto (keine Rolle) bekommt seine Schreibrechte von Hand – Nummern in `docs/betrieb/WEBSITE.md`.

### Geändert (Website)

- **Bestätigung nach dem Freigeben:** heißt jetzt „„Startseite“ ist freigegeben.“ (auch „Alles ist freigegeben: …“ und auf der Seite selbst) statt
  „… ist online.“ – online stellt sie erst der Bau-Dienst; das zeigt die Zeile darüber („Wird gerade online gestellt …“ / „Online seit …“).

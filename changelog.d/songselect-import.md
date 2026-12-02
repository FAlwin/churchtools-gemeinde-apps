### Neu (Musik-App)

- Akkordblatt (PDF) aus SongSelect holen: unter „Dateien verwalten“ den Knopf „Akkordblatt (PDF) aus SongSelect holen …“ – Tonart wählbar (vorbelegt mit der des Arrangements) und ein- oder zweispaltig; das PDF kommt zusätzlich, vorhandene Dateien bleiben, und eine schon vorhandene Datei gleichen Namens wird nicht doppelt geholt (#1223).

### Intern (Musik-App + Dienstplaner)

- Das Notenblatt aus SongSelect (auch beim Neuanlegen eines Liedes) wird über den neuen ChurchTools-Aufruf `POST …/files/ccli` statt über den veralteten Ajax-Aufruf `getCCLIChordPro` geholt; vorab wird geprüft, dass die CCLI-Nummer am Lied stimmt und die Tonart SongSelect bekannt ist, und bei einem Fehler wird nur die dabei angelegte Zwischendatei aufgeräumt. Fehler von ChurchTools (nicht lizenziert, CCLI neu verbinden, keine CCLI-Nummer, SongSelect antwortet nicht) kommen mit klarer Meldung an (#1239).

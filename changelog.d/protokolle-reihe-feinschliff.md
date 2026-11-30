### Neu (Protokolle)

- **Reihe löschen:** Im Fenster „Reihe“ einer gespeicherten Reihe steht unten links der rote Text-Knopf **„Reihe löschen“**. Die Rückfrage sagt, dass die Events in ChurchTools und der Abschnitt in ihren Infos **stehen bleiben**. Danach ist das Fenster zu und die Reihe weg – aus dem Reiter „Reihen“ und im Protokoll, wo ihr Baustein nur noch „Diese Reihe gibt es nicht (mehr).“ zeigt (ohne Knöpfe). Gelöscht wird weich (die Reihe bleibt mit Vermerk in „Mitarbeit“), und nur, wenn niemand sie inzwischen geändert hat; scheitert es (kein Recht, Netz), bleibt alles, wie es war, und das Fenster sagt es.
- **Event anlegen merkt sich die Wahl:** Das Fenster „Event anlegen“ stellt den **Kalender** vor – zuerst den Kalender eines Events, das in dieser Reihe schon bei einem Abend steht, sonst den zuletzt gewählten, sonst den ersten – und die **Eventvorlage** (die zuletzt gewählte; gibt es nur eine Vorlage, ist sie vorgewählt). Gemerkt wird erst, wenn wirklich ein Event angelegt wurde, je Person auf allen Geräten.

### Geändert (Protokolle)

- Der Hinweis im Fenster „Event anlegen“ stimmt jetzt: „Aus der Vorlage kommen die Dienste. Einen Ablauf legt „In Events übertragen“ an. Es geht keine Einladung raus.“ – die Eventvorlage bringt in ChurchTools keinen Ablauf mit.

### Intern (Protokolle)

- Neue reine Regeln `kalenderVorbelegung`, `vorlageVorbelegung` und `zeileMitEventFuerKalender` in `shared/protokolle/reiheEventAnlegen.ts`; zwei neue Felder der Personen-Einstellungen (`reiheKalender`, `reiheVorlage`, je mit eigener Prüfung in `todoEinstellungen.ts`); `themenreiheLoeschen` in `themenreiheSchreiben.ts` (weich, derselbe Weg mit Konfliktprüfung und Nachlesen wie das Speichern); `kalenderDesEvents` in `eventsLesen.ts` (liest nie mit Fehler). Der Hook der Einstellungen hängt am Fenster „Reihe“, nicht am kleinen Fenster – es schließt gleich nach dem Anlegen, und mit ihm der Abgleich mit ChurchTools.

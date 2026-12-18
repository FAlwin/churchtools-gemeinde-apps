### Neu (Dienstplaner)

- **Auswertung: „Enge Termine“ und „Rückmeldungen“:** Bei kommenden Terminen stehen unter der Personenliste zwei weitere Karten. „Enge Termine“ nennt die Termine mit freien Plätzen – zuerst die, für die es zu wenig Leute gibt („Zu wenig Leute: Bass“) –, mit „N frei“ und „N könnten“. „Rückmeldungen“ zeigt, wie viele alles beantwortet haben, wie viel Ja oder Vielleicht, und wer noch nichts oder erst teilweise geantwortet hat (bei Gruppen ohne Ja/Vielleicht heißt sie „Abwesenheiten“). Im Rückblick fallen beide weg, weil ChurchTools alte Antworten nicht behält. Sind Abwesenheiten, Antworten oder Mitglieder nicht sichtbar oder noch nicht geladen, steht dort kein „könnten“ – nie eine falsche 0.
- **Hilfe zu „Auswertung“:** Der Hilfetext nennt jetzt auch die Statistik und ihre fünf Karten.

### Intern (Dienstplaner)

- Auswertung: Bei einer Gruppe ohne Antworten steht im gemischten Zeitraum ein Satz statt zwei („… nicht eingerichtet … Bei den Abwesenheiten zählen nur die n kommenden Termine.“); die Überschrift der Statistik sagt im laufenden Monat „Lücken und Rückmeldungen: nur die n kommenden Termine“.
- Neue Rechnung `shared/dienstplan/statistikTermine.ts` (`engeTermine`, `rueckmeldungen`): „könnte“ rechnet je Dienst mit `antwortFuer`/`abwesenheitAm`/`istPausiert`, die Rückmeldungen aus dem Ergebnis von `auswertung()`.

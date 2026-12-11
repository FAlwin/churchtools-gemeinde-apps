### Neu (Dienstplaner)

- ProPresenter (A17-3): In den Einstellungen zeigt der Abschnitt „ProPresenter“ je ProPresenter-Rechner, ob seine Brücke sich
  meldet (verbunden, pausiert, meldet sich nicht) und was sie mit der Playlist macht. Ohne eingerichtete Brücke fehlt er ganz.
- Schalter „ProPresenter schaltet die Live-Ansicht mit“ – alle sehen ihn, ändern dürfen Planer; ohne Einstellung ist er an. Die Brücke
  übernimmt ihn innerhalb von 10 Minuten.
- Band „In ProPresenter aktualisieren“ in der Live-Ansicht und über dem Ablauf eines Termins: Solange Live läuft, gleicht die Brücke
  nicht von selbst ab und meldet, was noch fehlt. Wer steuern darf oder plant, schickt es nach einer Rückfrage trotzdem hinüber und
  sieht, ob es geklappt hat; ein liegender Auftrag lässt sich zurücknehmen.

### Intern (Dienstplaner)

- Brücke: liest den Planer-Schalter (`planerSchalter.ts`), Mitschalten nur mit Datei-Schalter UND Planer-Schalter. Ein Name in
  `einstellungen.json` geht vor dem Namen aus ProPresenter.
- Lesen/Speichern eines Dokuments der Kategorie „Einstellungen“ an einer Stelle (`shared/dienstplan/einstellungDokument.ts`), auch für
  die Abfragen. Die Uhr von ChurchTools im Browser aus dem `Date`-Kopf (`ctJetzt`).
- Anleitung: Rechte auf die Ablage „ProPresenter“ für Planer und Steuernde (Schritt 15).

### Neu (Gemeinde-Stream)

- **Geführt einrichten:** Der Gemeinde-Stream fragt, wer zuhören darf, wer überträgt und welcher Kalender gilt. Danach zeigt er
  jede Änderung in ChurchTools, und erst nach deinem Klick legt er die Ablagen an und vergibt die Rechte. Bestehende Rechte nimmt
  er nie weg. Bisher mussten alle Rechte von Hand vergeben werden.
- **Einstellungen → Einrichtung:** prüft jederzeit, ob Ablagen und Rechte noch stimmen, und nennt genau, was fehlt. Antwortet
  ChurchTools nicht, steht dort „nicht prüfbar“, nie „fehlt“.

### Intern (alle Apps)

- Gemeinsamer Baustein für die Einrichtung aller Erweiterungen (Bauplan „Einrichtung“, ER-2): Regeln in
  `shared/ct/einrichtung.ts`, Fenster und Prüfliste in `ui/einrichtung/`. Der Gemeinde-Stream ist der erste, der ihn nutzt.
- Das Häkchen „-- Alle --“ (`dataId: -1`) zählt beim Ergänzen von Rechten als vorhanden – auch in Anmeldungen und Organigramm.

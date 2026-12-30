### Neu (Anmeldungen)

- **Felder frei mischen:** Meldet sich genau eine Person an, lassen sich im Formular-Baukasten alle Felder beliebig anordnen, auch
  Fragen zur Person zwischen Fragen zur Anmeldung, Preis und Datenschutz. Gäste sehen genau diese Reihenfolge. Bei „Weitere
  Personen“ und „Kinder anmelden“ bleiben die Fragen je Person zusammen, weil sie für jede Person wiederholt werden.
- **Bedingungen auf alles, was davor steht:** Bei einer Person kann eine eigene Frage jetzt auch auf eine Frage zur Person schauen,
  zum Beispiel auf „Geburtsdatum“.

### Geändert (Anmeldungen)

- **Auch beim Ziehen steht der Grund:** Geht eine Frage je Person nicht über oder unter den Kasten, nennt die Meldung denselben Grund
  und Ausweg wie der Pfeil.
- **Beim Aktualisieren:** zuerst das Formular auf dem Webspace und „Anmelden“, dann „Anmeldungen“. Ein älteres Formular zeigt die
  Fragen wie bisher in Blöcken.

### Intern (Anmeldungen)

- Freiwilliges Feld `rang` je Frage; gelesen und geschrieben nur in `shared/anmeldung/mischen.ts`, die Weiche „frei oder Block“ in
  `sortieren.ts`, die Abschnitte des Formulars in `ui/anmeldeformular/abschnitte.ts`. Ohne Mischung wird nichts Neues gespeichert.
- Der Kasten des Baukastens steht in `KastenHuelle.tsx`, die Obergrenze von `Baukasten.tsx` sinkt auf 1200 Zeilen.

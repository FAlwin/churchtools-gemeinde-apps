### Behoben (Dienstplaner)

- **Auswertung: Sätze zur Verfügbarkeit nur noch, wenn Termine kommen:** Im Rückblick („Letzte 3 Monate“ und früher) gibt es keine Verfügbarkeit. Trotzdem stand dort, Antworten seien nicht eingerichtet oder Abwesenheiten nicht sichtbar. Diese drei Sätze erscheinen jetzt nur bei kommenden Terminen. „Nicht alle Mitglieder sind für dich sichtbar“ bleibt immer, weil es auch die Einsätze betrifft.

### Intern (Dienstplaner)

- Die Regel „Entwürfe zählen erst ab heute“ steht als Funktion `entwurfSucheAbHeute` neben `entwurfZaehltNoch`; die Auswertung benutzt sie, die kommende Statistik (Z6-2b) braucht dieselbe Regel für die Plätze.

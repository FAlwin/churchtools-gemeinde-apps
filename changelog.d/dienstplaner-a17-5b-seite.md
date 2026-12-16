### Intern (Dienstplaner)

- ProPresenter-Brücke (A17-5b): Die Brücke hat jetzt eine eigene Seite im Browser des Rechners, auf dem sie läuft
  (`http://127.0.0.1:47817`). Ist der Port belegt, nimmt sie vorerst einen freien und nennt ihn beim Start. Die Seite
  zeigt den Stand von ChurchTools, ProPresenter und Abgleich (mit Termin, Pause und „Ablage fehlt“), dazu das Protokoll
  zum Kopieren. Den Schlüssel schwärzt das Protokoll, auch URL-kodiert. Die Seite lauscht nur auf 127.0.0.1 und weist
  fremde `Host`- und `Origin`-Köpfe ab. Fehlt die Einrichtung, startet die Brücke trotzdem und sagt das auf der Seite.
  Anmelden, Port ändern und Abmelden kommen mit A17-5c.

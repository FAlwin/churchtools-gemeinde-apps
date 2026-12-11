### Geändert (Anmeldungen)

- **Formular: Reihenfolge frei (A2-3a):** Preis und Datenschutz stehen nicht mehr fest am Ende, sondern an ihrer Stelle im Formular – der Datenschutz frei zwischen den Fragen der Anmeldung, der Preis unter den Personen (er rechnet aus ihnen). Fest am Ende steht nur „Verbindlich anmelden“. Bestehende Veranstaltungen sehen genau aus wie bisher. Liegen Preis oder Datenschutz in einem Schritt, der übersprungen wird, rücken sie auf die nächste gezeigte Seite – ohne Einwilligung zum Datenschutz geht keine Anmeldung durch. Im Baukasten lässt sich der Datenschutz jetzt ziehen; über den Personen abgelegt, landet eine Frage am Ende der oberen Fragen.

### Intern (Anmeldungen)

- **Eine Quelle für die Reihenfolge (A2-3a):** `reihe()` (neu in `shared/anmeldung/reihe.ts`, angeboten über `teilnehmende.ts`) bestimmt das Zeichnen und die Seiten (`seiten()`, `Seite.unten`, `schrittVon`); `amEnde` ist überall weg. Die Seitenregel für Preis und Datenschutz steht an einer Stelle (`seiteVon`) für Zeichnen und Prüfen je Seite. `einordnen` setzt die Marke `unterKasten` nach der Stelle (vor `kastenStelle` = darüber, ganz unten = darunter) und speichert keine Marken, die der Lese-Übergang ohnehin ergibt (`kastenMarkenKnapp`) – die Vorlagen packen sich zeichengleich wie vorher.

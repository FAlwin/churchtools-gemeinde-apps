### Neu (Website)

- **Manche Adressen sind für die Website selbst reserviert:** „bilder“, „assets“, „schriften“, „beitraege“ und „v“ mit einer Zahl („v12“) kann keine Seite mehr als Adresse bekommen. Unter „Seite einstellen“ steht dann „Die Adresse … braucht die Website selbst. Bitte eine andere wählen.“, und „Neue Seite“ weicht von selbst aus (aus „Beiträge“ wird `beitraege-2`). Eine Seite, die eine dieser Adressen schon hat, wird weiter ausgeliefert, lässt sich aber erst wieder speichern, wenn ihre Adresse geändert ist.

### Intern (Website)

- Der reine Kern für Beiträge und Termine (W5-5-2, noch nirgends angeschlossen): das eine Abbild der ChurchTools-Antworten auf die Formen des Renderers (`beitraegeAusCt`, `termineAusCt` – wirft statt still leer zu sein, nie der Verfasser eines Beitrags), `bildreihenfolgeFestigen` für die Bildreihenfolge, Beitragstext als reiner Text mit erkannten Links (`reinText.ts`), Beiträge untereinander mit Bildkacheln und „+N“, Termine mit Untertitel und zugeklapptem „Mehr“ (nur 480, 800 und 1200 Pixel breite Bilder), die Bildansicht je Beitrag und Seite im Bau (`beitraege/<id>/…`, immer `noindex`, ohne Skript, „×“ zurück auf die Seite) und `BAU_ORDNER`/`istReservierterPfad` als die eine Liste der reservierten Adressen.

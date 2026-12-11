### Neu (Website)

- **Logo wählen:** Im Reiter „Aussehen“ ersetzt die Karte „Logo“ den bisherigen Hinweis. Ohne Logo steht dort „Noch kein Logo“ und daneben der Name der Gemeinde, der dann oben links steht; „Logo wählen“ öffnet das gewohnte Fenster „Bild wählen“ (hochladen oder aus der Ablage wählen). Mit Logo zeigt die Karte es auf einem Karomuster (so sieht man Transparenz), dazu Dateiname und Maße, „Ändern“ und „Entfernen“. Die Vorschau rechts zeigt das Logo sofort. „Entfernen“ nimmt nur das Logo aus den Einstellungen – die Datei bleibt in der Bildablage. Am besten ein PNG mit durchsichtigem Hintergrund; SVG geht nicht.

### Geändert (Website)

- Im Fenster „Bild wählen“ nennt die Zeile „Wird benutzt auf …“ das gerade gewählte Logo „Logo“ statt „Dieser Baustein“, wenn man es aus dem Aussehen heraus öffnet.

### Intern (Website)

- `bildBenutzung` und `bildBenutzungLesen` nehmen den Namen für „ausserdem“ als Parameter (Vorgabe „Dieser Baustein“, `LOGO_NAME` fürs Aussehen); `BildWaehlen` bekommt ihn als `benutztAls`. Name und Maße eines gewählten Bildes liefert `useBildAuskunft` (Bildfeld und Logo-Karte teilen es). Demo: `?demo=logo`.

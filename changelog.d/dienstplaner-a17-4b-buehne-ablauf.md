### Neu (Dienstplaner)

- Die Bühne hat eine vierte Ansicht, **„Ablauf“** (A17-4b): der ganze Ablauf wie in der Live-Ansicht, für einen Monitor am Bühnenrand
  (24 Zoll quer) oder einen Infoscreen. Entweder mit „Jetzt“ groß oben und Zeitkonto · Ende · Uhr unten, oder nur die Liste. Erledigte
  Punkte bleiben abgeblendet oder verschwinden, die Infos der Dienstgruppen stehen klein unter ihrem Punkt (alle, keine oder eine
  Auswahl). Die Liste ist eine Papierrolle: Der laufende Punkt steht immer groß in einem festen blauen Fenster in der Mitte, die
  übrigen werden mit dem Abstand kleiner, schmaler und blasser und rollen beim Weiterschalten hindurch. Die Ansicht gilt nur, wenn die Adresse sie festlegt – nie nach der Größe.
- In den **Einstellungen** gibt es für Planer den Abschnitt **„Bildschirme“**: „Adresse zusammenstellen …“ öffnet ein Fenster mit
  Ansicht, Aufbau, Erledigten und Dienstgruppen, einer Vorschau und der fertigen Adresse zum Kopieren. Den Login-Token des Kontos
  „Bühne“ fügt man dort ein: Er steht verdeckt im Fenster und voll in der kopierten Adresse; gespeichert wird nichts. Ohne Token
  steht der Platzhalter `HIER` darin.
- Für Bildschirme mit Browser (Infoscreen, Raspberry Pi im Kiosk-Modus) gibt es einen schwarzen Hintergrund (`&hintergrund=schwarz`,
  im Fenster „Für: Bildschirm mit Browser“) – für jede Ansicht. Ohne bleibt die Bühne durchsichtig für ProPresenter.

### Intern (Dienstplaner)

- Die Zeilen der Live-Liste (Linie „Beginn“, Überschriften, Punkte mit Zeit, Zuständigen, Infos und Dauer) stehen in einer reinen
  Funktion (`shared/ct/liveZeilen.ts`), die Live-Ansicht und Bühne teilen.
- Die Adresse der Bühne wird an einer Stelle gelesen und gebaut (`dienstplaner/src/reiter.ts`); Typen der Wahl in
  `shared/propresenter/buehne.ts`.
- Anleitung: Schritt 16 nennt „Dienstgruppen sehen“ für die Infos, der Abschnitt heißt „Bühne und Bildschirme“.

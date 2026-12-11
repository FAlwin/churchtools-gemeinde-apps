### Neu (Website)

- **Bilder auswählen und hochladen:** In den Bausteinen Bild, Bild + Text und Galerie sowie beim Foto-Hintergrund eines Abschnitts
  öffnet „Bild wählen“ die Bildablage – neueste Bilder zuerst, mit „Hochladen“ für neue (auch mehrere auf einmal, am Handy
  Fotos oder Kamera). Fotos werden vor dem Hochladen verkleinert (längste Seite 2400 px) und richtig gedreht; PNG bleibt PNG,
  alles andere wird JPEG. SVG und andere Formate werden mit einer klaren Meldung abgewiesen, ebenso Dateien über 40 MB.
- In der Galerie lassen sich mit „Bilder hinzufügen“ mehrere Bilder auf einmal wählen – sie kommen in der Reihenfolge der Wahl dazu.
- **Bildbeschreibung:** Das Feld heißt jetzt „Bildbeschreibung“ und erklärt, wofür es da ist. Wer ein Bild bewusst ohne
  Beschreibung lassen will, hakt „Keine Beschreibung – das Bild zeigt nichts Wichtiges“ an; die Website schreibt dann einen leeren
  Alternativtext. (Dass eins von beiden da sein muss, kommt im nächsten Schritt.)
- Das Bildfeld im Baustein zeigt Vorschau, Dateiname und Maße; fehlt ein Bild in der Ablage, steht dort ruhig „Bild nicht mehr in der Ablage“.

### Intern (Website)

- Verkleinern von Bildern im Browser (Zielgröße, Lesen, Zeichnen) liegt jetzt in `ui/dateien/bildVerkleinern.ts`; die Anmeldungen (Antrag-Bilder) nutzen denselben Kern.

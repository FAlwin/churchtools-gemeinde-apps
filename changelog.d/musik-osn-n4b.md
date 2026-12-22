### Neu (Musik-App)

- **Notizen am Liedteil auch beim Beschriften im Scrollen:** Wer in der Liedansicht „Scrollen“ eine Text-Notiz schreibt
  oder verschiebt, hängt sie jetzt an den Liedteil daneben – sie steht danach beim Blättern und nach größerer Schrift an
  derselben Stelle. Beim Beschriften bleiben alle Notizen sichtbar, auch die „bei jedem Chorus“, und das Kettenglied
  lässt sich dort ebenfalls ein- und ausschalten.

### Geändert (Musik-App)

- **Lasso-Hinweis verdeckt die Zielstelle nicht mehr:** Ragt eine Auswahl beim Scrollen oben über einen Liedteil hinaus,
  steht „Hier wird nichts gespeichert“ jetzt unter der Auswahl statt genau dort, wohin man schieben will.
- **Lasso legt ab, wo der Strich liegt:** Beim Scrollen prüft das Lasso nur noch, ob die eingefangenen Striche aufs Lied
  passen – nicht mehr den ganzen gezogenen Rahmen. Ein großzügig eingekreister Strich ließ sich vorher nicht ablegen,
  sobald der leere Rand in die Luft zwischen zwei Teilen reichte. Texte lassen sich überall ablegen.

### Intern (Musik-App)

- **e2e-Testserver mit höheren Limits:** Alle e2e-Tests laufen von einer Adresse und teilten sich unangemeldet die 600
  Anfragen je 15 Minuten – mit den neuen Lasso-Tests scheiterten die letzten Tests an der Anmeldung; von den 50
  Anmeldungen brauchte ein Lauf schon 45. Der Testserver bekommt `API_LIMIT_TEST` und `LOGIN_LIMIT_TEST`; in Produktion
  werden beide ignoriert.

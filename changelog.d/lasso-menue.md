### Neu (Musik-App)

- **Anmerkungen duplizieren und löschen:** Was du mit dem Lasso einkreist, hat jetzt oben rechts am Rahmen drei Punkte
  („⋯“). **Duplizieren** legt eine Kopie daneben, die gleich ausgewählt ist und sich an ihre Stelle ziehen lässt – etwa
  derselbe Kringel in der nächsten Strophe. **Löschen** nimmt nur das Eingekreiste weg, ohne Rückfrage. Beides nimmt
  ein Tipp auf „Rückgängig“ zurück. Beim Blättern und beim Scrollen, auf dem hellen und dem dunklen Blatt.

### Intern (Lasso, Tests)

- `LassoMenue` am Rahmen der Auswahl, neuer Baustein `SchwebeMenue` in `ui/bedienung` (rundes „⋯“ auf einer Fläche, Menü
  auch am Handy daneben). `MenueListe` kennt rote Einträge (`gefahr`) und klappt nach oben auch rechtsbündig auf; das
  „Menü zu beim Scrollen“ stand dreimal wortgleich da und ist jetzt `useZuBeimScrollen`.
- Wackeliger E2E-Test „Strich unter dem letzten Teil“ (#626): Die Rolle gibt Leinwände fern vom Bildschirm frei (Höhe 0),
  das Auslesen warf dann `IndexSizeError` und brach das Warten ab. Der Test überspringt freigegebene Leinwände jetzt.

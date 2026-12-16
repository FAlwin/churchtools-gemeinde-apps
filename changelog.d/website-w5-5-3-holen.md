### Neu (Website)

- **Beiträge und Termine aus ChurchTools erscheinen auf der Website:** Der Bau-Dienst holt öffentliche Beiträge (mit Fotos) und die Termine der gewählten Kalender der nächsten sechs Monate – ohne Anmeldung, also nur, was in ChurchTools öffentlich ist. Interne Termine erscheinen nie, der Name der Person, die einen Beitrag geschrieben hat, auch nicht. Neues steht nach spätestens etwa sechs Minuten online; ändert sich nichts, wird auch nichts neu hochgeladen. Gibt es gerade nichts, steht „Zurzeit keine Beiträge.“ bzw. „Zurzeit keine Termine.“ da.
- **Ist ein gewählter Kalender nicht (mehr) öffentlich,** hält der Bau-Dienst an und meldet es in „Freigaben“: „Der Kalender Nr. 5 auf der Seite „Termine“ ist nicht öffentlich oder gibt es nicht mehr. Bitte in ChurchTools öffentlich machen oder im Baustein „Termine aus ChurchTools“ abwählen.“ Die Website bleibt bis dahin, wie sie ist – es verschwinden keine Termine unbemerkt.

### Geändert (Website)

- **„Zurückschalten und anhalten“ warnt jetzt:** Die Rückfrage sagt, dass Beiträge und Fotos, die seitdem in ChurchTools gelöscht wurden, mit der vorigen Fassung wieder online stehen, bis jemand „Fortsetzen“ wählt.

### Intern (Website)

- Das Holen im Bau-Dienst (W5-5-3): `inhalteHolen` (`shared/website/inhalteHolen.ts`, nur was eine Seite zeigt, `/posts` zweimal für die feste Bildreihenfolge, Termine von heute in der Zeit der Gemeinde bis sechs Monate später), `ctVerbindung.oeffentlich` (Abruf ohne Anmeldung über dieselbe Zeitgrenze und 429-Sperre) und `tagPlusMonate` in `shared/ct/datum.ts` (die Rechnung aus `zeitraum.ts`, jetzt nur einmal, auch für das Löschdatum der Anmeldungen). Kein zweiter Fingerabdruck: der von `websiteBauen` enthält die gezeigten Beiträge und Termine schon; Fehler beim Holen brechen den Lauf ab, ohne zu schreiben.

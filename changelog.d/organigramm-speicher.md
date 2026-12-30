### Behoben (Organigramm)

- **Gespeichert, aber nicht lesbar:** Kann diese Fassung der Erweiterung „Was das Organigramm zeigt“ nicht lesen (neueres
  Format, beschädigter Wert), sagt sie das jetzt. Personen stehen dann für alle ohne Leitung vorsichtshalber ohne Namen da.
- **Plan „Neue Gliederung“:** Ein nicht lesbarer Plan heißt nicht mehr „Noch kein Plan“. Er bleibt unverändert stehen, und
  die Seite sagt, was zu tun ist.

### Intern (alle Apps)

- Gespeicherte Werte mit Versionsnummer: Ein beschädigter Umschlag (Version, „gespeichert von“) lässt keine Seite mehr
  abstürzen (`shared/ct/versionierterWert.ts`).

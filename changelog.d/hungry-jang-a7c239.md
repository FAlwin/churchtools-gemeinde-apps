### Intern (Dienstplaner)

- **ProPresenter-Brücke einrichten erscheint vorerst nur in der Test-Instanz** (und in der Demo): Die Brücke nimmt bisher nur
  diese an, ein Release gibt es noch nicht. Überall sonst verhält sich Einstellungen › ProPresenter wie in v2.7.0. Die
  Instanz steht einmal in `shared/propresenter/einrichten.ts` (`ERLAUBTE_INSTANZ`, `brueckeOffenFuer`); Brücke und
  Dienstplaner lesen sie von dort – Paket 6f öffnet sie dort.

### Intern (Organigramm + Anmeldungen)

- „Darf Rechte vergeben“ (`churchcore: administer persons`) steht nur noch an einer Stelle: `darfVerwalten` in
  `shared/ct/rollenRechte.ts` (#1111, zweiter Teil). Organigramm und Anmeldungen lasen es bisher über das einstellbare
  Admin-Recht der Musik-App. Eine leere Antwort von ChurchTools bleibt dort ein Fehler zum Wiederholen, kein „kein Recht“.

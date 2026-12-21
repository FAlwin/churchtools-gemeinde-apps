### Intern (Musik-App)

- **Notizen am Teil, Scheibe N1 (OSN):** Text-Notizen können einen Teil-Anker tragen (`TeilAnker` in `shared/types`,
  Feld `anker`) – welcher Liedteil im Original, das wievielte Vorkommen, wie weit im Teil und in der Spalte, dazu der
  Lage-Stempel des Satzes. Der Server speichert das Feld mit (Zod-Schema samt Compile-Wächter). Gerechnet wird nur in
  `ui/lied/rollenAbbildung.ts` (`textZuAnker`, `ankerZuText`), der Stempel kommt aus `lageStempel` in `chordPdf.ts`;
  der Satzplan kennt je Stück jetzt den Teil im Original und das Vorkommen. Noch nicht sichtbar: Anzeigen und Speichern
  folgen mit N3/N4.

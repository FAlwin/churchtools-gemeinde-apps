### Neu (Organigramm)

- **Geführt einrichten:** Admins legen in einem kurzen Assistenten fest, wer das Organigramm öffnen darf: nach Status, nach Rollen
  eines Gruppentyps oder nach Rollen einzelner Gruppen. Vorher zeigt die App jede Änderung, erst nach deinem Klick setzt sie die
  Rechte. Sie nimmt nie ein Recht weg.
- **Später nachsehen:** „Einstellungen → Einrichtung“ zeigt, wer das Organigramm öffnen darf, und nennt fehlende Rechte. „Beheben …“
  ergänzt sie nach einer Vorschau. Dafür genügt „Berechtigungen verwalten“, „Gruppen verwalten“ braucht es nicht.

### Behoben (Organigramm)

- Fehlte ein Recht zum Speichern, nannte die Meldung die Kategorie „Sichtbar“; sie heißt „Was das Organigramm zeigt“. Beim
  Leserecht nennen Fenster und Anleitung jetzt auch „Kategorien sehen“.

### Intern (Einrichtung)

- Wer heute Zugang hat, seine Namen und die Wahl von Status und Rollen lesen Anmeldungen und Organigramm jetzt über gemeinsame
  Bausteine (`shared/ct/einrichtungAuswahl.ts`, `ui/einrichtung/traeger.ts`, `ZugriffWahl.tsx`). Soll des Organigramms in
  `shared/organigramm/zugangSoll.ts`, mit Wächter gegen die Rechte-Tabelle in `ORGANIGRAMM.md`.

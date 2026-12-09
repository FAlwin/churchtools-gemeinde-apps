### Geändert (Anmeldungen)

- Nachweise: „Eingesehen am“, „Ausgestellt am“ und „Ergebnis“ liegen jetzt im Datenspeicher der Erweiterung statt in Gruppenfeldern. ChurchTools behält Gruppenfeld-Werte dauerhaft im Verlauf – das verträgt sich nicht mit der Löschpflicht nach § 72a SGB VIII. Für dich ändert sich nichts an der Bedienung. Neue Nachweis-Arten legen keine Gruppenfelder mehr an; bestehende Arten richtet ein Admin beim Öffnen der Seite „Nachweise“ automatisch ein. Bisherige Werte in den alten Gruppenfeldern werden nicht übernommen.

### Intern (Anmeldungen)

- `shared/anmeldung/nachweisAngaben.ts`: Wert je Person (`v: 1`), Lesen nachsichtig, Schreiben mit Nachlesen, Rechte nur an der Gruppenrolle der Leitung der jeweiligen Nachweis-Gruppe. `NACHWEIS_FELDER` entfällt (M16/E72).

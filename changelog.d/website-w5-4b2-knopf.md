### Neu (Website)

- **Notbremse-Knopf für die Leitung (W5-4b-2):** Die Leitung der Website kann im Reiter „Freigaben“ den Bau-Dienst per **„Zurückschalten und anhalten …“** auf die vorige Fassung zurückschalten und später mit **„Fortsetzen …“** wieder freigeben – mit Rückfrage. Bis der Bau-Dienst den Wunsch ausgeführt hat (höchstens etwa 3 Minuten), steht „Wird angehalten …“ bzw. „Wird fortgesetzt …“ da; nach 15 Minuten ohne Reaktion eine Warnung. Redakteure und die Untergruppen sehen den Knopf nicht. **Einmalig nötig:** ein Admin drückt „Rechte setzen“ für die Website, damit die Leitung das Recht bekommt.

### Intern (Website)

- **Wunsch an den Bau-Dienst:** Der Knopf schreibt einen Wert `website-bauwunsch` in `baudienst-g<ID>` (`shared/website/bauWunsch.ts`); der Dienst führt ihn vor jedem Bau aus (`baudienst/src/wunsch.ts`, derselbe Weg wie `npm run zurueck`/`weiter`), quittiert über `wunschZeit` im Status und führt ihn nie doppelt aus. Vorübergehende Fehler quittieren nicht, endgültige mit Meldung (`wunschMeldung`).
- **Rechte:** „Rechte setzen“ gibt Rollen der Website mit Stufe Leitung zusätzlich Anlegen und Ändern (nie Löschen) an `baudienst-g<ID>`; die Abweichungs-Erkennung kennt das neue Soll. Der Schreib-Anschluss des Dienstes (`statusPort`) ist enger: nur Werte der Art `website-baustatus`.

### Intern (Dienstplaner)

- **Vorarbeit für die ProPresenter-Brücke (A17-2a):** Die Klick-Abfolge der Live-Ansicht (schreiben, Wechsel festhalten,
  Fehlklick über `addseconds` ausgleichen) ist jetzt der Baustein `shared/ct/liveKlick.ts` – die Live-Ansicht nutzt ihn,
  die Brücke wird genauso schalten. Die Cookie-Regel #381 liegt in `shared/ct/sitzungCookie.ts` (Server nutzt sie).
  Neu `shared/propresenter/ablage.ts` (Lebenszeichen, Merkliste und Auftrag in der Kategorie „ProPresenter“, „verbunden“,
  Stand eines Auftrags) und `playlistName` (Datum, bei zwei Terminen am Tag mit Uhrzeit).

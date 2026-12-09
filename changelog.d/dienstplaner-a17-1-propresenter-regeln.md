### Intern (Dienstplaner)

- **ProPresenter-Regeln in `shared/propresenter/` (A17-1):** Ablauf → Soll-Liste der Playlist (`soll.ts`: Kopfzeilen,
  Platzhalter mit Dauer, Lieder über den Titel in NFC samt Arrangement), Aktualisieren wie Planning Center
  (`zusammenfuehren.ts`: Vorbereitetes bleibt, fremde Einträge hinter ihrem Vorgänger, Kniff `id.uuid` =
  `presentation_uuid`, gelöscht + vorbereitet bleibt markiert, Fix `key: null` aus dem Prototyp), Mitschalten nur live
  (`mitschalten.ts`, zählt über `liveListe`), wann der Abgleich pausiert (`abgleich.ts`: Live-Ansicht oder Playlist live,
  erstes Befüllen und Knopf schreiben immer) und welcher Termin gilt (`termin.ts`, eine Stunde Nachlauf). Ohne Netz,
  übertragen aus dem Prototyp; Nutzer kommen mit der Brücke (A17-2).

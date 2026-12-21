### Intern (Dienstplaner)

- **ProPresenter-Brücke: Spiegel der Merkliste (A17-6a).** Neue Datei `merkliste.json` im Ordner der Brücke
  (`shared/propresenter/spiegel.ts`, `bruecke/src/spiegel.ts`). Vor jedem Schreiben nach ProPresenter steht darin, was
  geschickt wird, nach dem Nachlesen die neue Merkliste – beides vor der Ablage in ChurchTools. Beim Laden der Merkliste eines
  Termins entscheidet `merkZuordnen`, welche Liste gilt: die, deren UUIDs in der Playlist stehen (ein Treffer reicht); ohne
  Treffer die letzte Sendung der Reihe nach, wenn die Zahl passt; passt nichts, schreibt die Brücke nicht und meldet
  „Playlist … nicht zuzuordnen – in ProPresenter löschen, dann entsteht sie neu“. Ein Neustart zwischen dem Schreiben nach
  ProPresenter und dem Festhalten in der Ablage verdoppelt die Playlist damit nicht mehr (offen seit der Probe 2d). Lehnt
  ProPresenter ein Schreiben ab (4xx), wird die Sendung zurückgenommen. Bleibt offen, ob ProPresenter geschrieben hat
  (keine Antwort, Nachlesen passt nicht), lädt die Brücke die Merkliste neu und ordnet über dieselbe Regel zu – auch ohne
  Neustart schreibt die nächste Runde so nicht mehr doppelt. Datenvertrag der Ablage unverändert.

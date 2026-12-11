### Intern (Website)

- **Bau-Dienst lokal (W5-2):** Neues Programm `baudienst/` – liest mit einem Lese-Konto die Veröffentlicht-Kategorien, baut die Website mit
  dem Bau-Kern und schreibt sie in einen Ordner auf dem Rechner (`npm run lokal --workspace=baudienst`). Nichts wird geschrieben, wenn
  etwas gerade nicht lesbar ist, Bilder oder Schriften nicht stimmen oder im Zielordner Fremdes liegt; der bisherige Stand bleibt dann
  unverändert. Gleicher Stand wie beim letzten Bau: nichts zu tun. Hochladen, Container und Takt folgen (W5-3/W5-4). Siehe
  `docs/betrieb/WEBSITE.md`.
- Der Client für ChurchTools ohne Browser (`ct.ts` der ProPresenter-Brücke) liegt jetzt in `shared/ct/ctVerbindung.ts`, Brücke und
  Bau-Dienst teilen ihn; dazu `roh` (Antwort ohne `data`-Hülle) und `datei` (Datei der eigenen Instanz mit der Sitzung).
- Bau-Kern: Warnungen haben eine Art (`BauWarnung`), `istBlockierend` entscheidet, ob der Dienst schreiben darf; neuer Schalter `noindex` im
  Kontext von `websiteBauen`.
- Freigabe: Der Hinweis „Menü verweist auf Seiten, die noch nicht online sind“ prüft jetzt auch Unterpunkte (wie der Bau).

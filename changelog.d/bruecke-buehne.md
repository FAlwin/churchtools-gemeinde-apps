### Neu (Dienstplaner + ProPresenter-Brücke)

- **Bühne für ProPresenter direkt von der Brücke:** Wer die Brücke eingerichtet hat, trägt im Bühnen-Layout nur noch
  `http://127.0.0.1:47817/buehne` ein. Ein eigenes Konto „Bühne“ und ein Anmelde-Schlüssel in der Adresse sind dafür nicht nötig. Die
  Adresse steht zum Kopieren auf der Seite der Brücke. Für Bildschirme an anderen Geräten bleibt der bisherige Weg.

### Intern (Dienstplaner + ProPresenter-Brücke, A17-6g)

- `/buehne` und `/buehne/stand` (`bruecke/src/buehne.ts`): eine ChurchTools-Abfrage für alle Seiten, nur solange eine gefragt hat; feste
  Feldliste mit Test. Die Seite nutzt `BuehnenFlaeche` und `buehnenStand` wie der Weg aus ChurchTools und wird mit esbuild gebaut
  (`bruecke/buehneBauen.mjs`), Lato liegt bei.
- Gemeinsam herausgezogen: `buehnenWahlAus` (Angaben in der Adresse), `BuehnenRahmen`, `useSekundenTakt`.

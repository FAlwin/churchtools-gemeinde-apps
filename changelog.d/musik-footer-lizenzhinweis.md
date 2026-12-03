### Behoben (Musik-App)

- **CCLI-Lizenzhinweis wird jetzt angezeigt** (#1267): Steht in einem Notenblatt `{footer: …}` – bei SongSelect-Blättern
  „For use solely with the SongSelect® Terms of Use …“ –, erscheint der Text klein unter der CCLI-Liednummer: auf dem
  Blatt (Blättern und Scrollen), in der Editor-Vorschau und im geteilten PDF. Bisher wurde die Zeile still übergangen;
  die SongSelect-Bedingungen (5.7) verlangen, Hinweise von CCLI nicht zu entfernen. Blätter ohne `{footer}` bleiben
  unverändert, und der Liedinhalt rückt nicht – Anmerkungen bleiben an ihrem Platz.

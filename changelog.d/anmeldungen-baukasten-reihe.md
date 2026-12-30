### Geändert (Anmeldungen)

- **Der Baukasten sagt, warum eine Frage nicht weiter geht:** Bei „Weitere Personen“ und „Kinder anmelden“ bleiben die Fragen
  je Person zusammen, weil sie für jede Person wiederholt werden. Ein Tipp auf den grauen Pfeil an dieser Grenze nennt jetzt den
  Grund und, wenn es ihn gibt, den Ausweg. Die Meldung bleibt auch beim Scrollen zu sehen.

### Behoben (Anmeldungen)

- **Pfeil ohne Wirkung:** Am obersten Personenfeld ließ sich „nach oben“ antippen und speicherte, obwohl sich nichts bewegte.

### Intern (Anmeldungen)

- Reihenfolge, Lücken und Pfeile des Baukastens stehen in `baukastenReihe.ts`, das ⓘ in `useHinweise.tsx`; `Baukasten.tsx`
  schrumpft von 1308 auf 1228 Zeilen, die Obergrenze sinkt auf 1250.

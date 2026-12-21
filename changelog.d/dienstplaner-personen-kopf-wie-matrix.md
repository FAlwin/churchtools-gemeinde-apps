### Geändert (Dienstplaner)

- **Planen › Personen hat jetzt den Terminkopf der Matrix:** Datumskachel, Wochentag · Uhrzeit, Name, Predigtserie,
  „zuerst“/„später“, Füllbalken und „N frei“ – und ein Tipp auf Kachel oder Name öffnet den Termin, wie in der Matrix.
  Darunter steht weiter, wie viele Ja oder Vielleicht gesagt haben.
- **Am Handy mehr Platz in „Personen“:** Nach dem Wischen zur Seite steht in der Namensspalte nur noch der Vorname (ohne
  Bild); haben zwei im selben Dienst denselben Vornamen, kommt ein Stück vom Nachnamen dazu („David Pen.“, „David Pet.“).
  Beim Scrollen nach unten schrumpft der Terminkopf auf die Datumskachel. Ganz links bzw. ganz oben ist alles wieder groß.

### Intern (Dienstplaner)

- Der Terminkopf ist EIN Baustein für Matrix und „Personen“ (`dienstplaner/src/TerminKopf.tsx`); die Predigtserie lädt ihren
  Ablauf selbst (`MatrixSerie`). Kurznamen rechnet `shared/dienstplan/kurzname.ts` (Feld `kurzname` der Rasterzeile), das
  Schrumpfen mit Hysterese `dienstplaner/src/schrumpfen.ts`.

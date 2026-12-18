### Neu (Dienstplaner)

- **Auswertung: Statistik unter der Personenliste:** Drei Karten zeigen, wie die Plätze stehen – „Offene Plätze je Dienst“ (im Rückblick „Leer gebliebene Plätze“), „Plätze je Monat“ (gleich hohe Säulen, das Blau ist der besetzte Anteil, darüber steht „N frei“ bzw. „N leer“; antippen zeigt den Monat genau) und „Wie ist es verteilt?“ (wie viele Personen wie oft dran sind und an wie viele davon die meisten Einsätze gehen). Die Plätze zählen nach derselben Regel wie die Matrix, Entwürfe stehen als „(N als Entwurf)“ dabei. „Zur Statistik“ in der Summenzeile springt dorthin.

### Intern (Dienstplaner)

- Neue Rechnung `shared/dienstplan/statistik.ts` (reine Funktionen, nutzt `plaetzeStand`/`platzGiltFrei` und `entwurfSucheAbHeute`) und die Komponente `Statistik`; die Säulen sind der neue Baustein `ui/bedienung/SaeulenReihe` mit den Füllungen `fuellung-besetzt/-frei/-null` in `_mixins.scss`.

### Neu (Dienstplaner)

- **Dauer der Ablaufpunkte:** Planen › Auswertung hat oben zwei Unterreiter, „Dienste“ und „Dauer der Ablaufpunkte“. Der zweite zeigt für alle Termine im
  Zeitraum, die live mit „Ende“ abgeschlossen wurden, wie lange jeder Ablaufpunkt gelaufen ist: Ø, kürzester und
  längster Lauf, Anzahl und auffällige Läufe („deutlich länger/kürzer“: mehr als ein Viertel und mindestens eine
  Minute vom üblichen Lauf weg, ab drei Läufen). Lieder zusammen („Alle Lieder“) und je Lied. Eine Zeile antippen zeigt
  jeden Lauf mit Datum, das Datum öffnet den Termin. Ist im Zeitraum nichts gelaufen, bietet die Seite „Letzte 3 Monate
  zeigen“ an. Der Ø beim Planen bleibt, wie er war.

### Intern (Dienstplaner)

- Der Live-Verlauf merkt sich bei Lied-Punkten Lied-ID und Liedname (Kurzschlüssel `g`/`gn`, bei Überlänge entfällt der
  Name). Bei älteren Terminen liest die Auswertung den Ablauf einmal nach (höchstens drei gleichzeitig). Rechnung
  `dauerUebersicht` in `shared/ct/liveRueckblick.ts` auf derselben Grundlage wie `schnittAus` (`gemessenePunkte`).

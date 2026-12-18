### Behoben (Musik-App)

- **Liedansicht „Scrollen“: zweimal schnell treten = zwei Teile weiter.** Kam der zweite Tritt (Pedal, Klicker,
  Pfeiltaste oder der Pfeil in der Fußleiste), während das Blatt noch glitt, ging er bisher verloren. Jetzt rechnet
  jeder Tritt vom Ziel der laufenden Bewegung aus – vorwärts wie rückwärts. Außerdem setzte ein Neuaufbau der Seiten
  während eines Schritts die Stelle hart, und die Bewegung blieb mitten im Teil stehen (in der Demo beim Übergang ins
  nächste Lied gefunden); bei unveränderten Seiten läuft sie jetzt weiter.
- **Der letzte Teil des Ablaufs kommt oben an.** Unter dem Ende ist jetzt genau so viel Platz, dass auch ein kurzer
  letzter Teil an den oberen Rand rückt.
- **Hochgeladene PDFs halten am Anfang jeder Seite**, statt nur in ⅔-Schritten weiterzugehen.
- **`Flow:` ohne Klammern** (Schreibweise von OnSong) steht nicht mehr als Liedtext auf dem Blatt. Der Ablauf darin
  wird verstanden, auch in der Kurzform mit Leerzeichen (`Flow: V1 C V2 C`): erst der volle Name, dann das Kürzel
  („V1“ = „Vers 1“), dann das Kürzel ohne Nummer („C“ = der erste Chorus). Dass eine Nummer samt Buchstaben
  („C1a“) als ein Kürzel gilt und Groß-/Kleinschreibung nicht zählt, ist unsere Annahme – das OnSong-Handbuch regelt es
  nicht. Wird der Ablauf im Editor umgestellt, wird die Zeile zu `{flow: …}`; es entsteht keine zweite.

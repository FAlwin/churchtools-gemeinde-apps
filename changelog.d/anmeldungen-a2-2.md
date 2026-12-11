### Geändert (Anmeldungen)

- **Formular-Baukasten: „Nicht hier: …“ (A2-2):** Beim Ziehen öffnet sich nur dort eine Lücke, wo der Baustein hin darf – sonst steht oben der Grund. Unterschrift, Bemerkungen, Telefon, Datenschutz und Preis gehören zu den Fragen der Anmeldung und lassen sich nicht zu den Personen ziehen (Telefon frei zwischen den Fragen der Anmeldung); Fragen, zu denen es schon Antworten gibt, behalten ihren Bereich; hinter Preis und Datenschutz lässt sich nichts ablegen. Dieselbe Regel gilt beim Antippen eines Bausteins, beim Pfeil nach unten und beim Speichern. Das öffentliche Formular bleibt unverändert.

### Intern (Anmeldungen)

- **Ziehen-Regeln an einer Stelle (A2-2):** `darf(lage, was, ziel)` in `shared/anmeldung/baukasten.ts` ersetzt die drei Stellen, an denen dieselbe Regel stand (`amEnde` im Ziehen, `BEREICH_FEST` in `einordnen`, nichts bei der Lücke). `einordnen` lässt ein verbotenes Ziel unverändert, `zielAus` ist eine reine Funktion in `useZiehen.ts`; „ganz unten“ ist ein echtes `vorId: null`, die Stelle ohne Zielangabe gibt `standardStelle` (oberhalb des Kastens, vor den Bemerkungen). Dazu `kastenSperre` und `hakenSperre` für A2-4. `BEREICH_FEST` kennt jetzt auch Telefon, Datenschutz und Preis.

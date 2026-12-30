/**
 * **Der Einstieg der Bühnenseite der Brücke** (A17-6g) – gebaut von `bruecke/buehneBauen.mjs`, ausgeliefert unter `/buehne`.
 * Erst wenn Lato da ist, wird gezeichnet: `BuehnenFlaeche` misst, wie groß die Schrift sein darf – mit der Ersatzschrift gemessen
 * passte es danach nicht. Kommt die Schrift nicht, geht es nach zwei Sekunden ohne sie weiter.
 */
import { createRoot } from 'react-dom/client';
import { BrueckenBuehne } from './BrueckenBuehne';
import { buehnenWahlAus } from './buehnenWahl';
import './brueckenSeite.scss';

const SCHRIFT_MS = 2_000;

const wurzel = document.getElementById('buehne');
if (wurzel) {
  const zeichnen = () =>
    createRoot(wurzel).render(
      <BrueckenBuehne wahl={buehnenWahlAus(new URLSearchParams(window.location.search))} />,
    );
  const schrift = Promise.all(['400 1em Lato', '700 1em Lato'].map((s) => document.fonts.load(s)));
  void Promise.race([schrift, new Promise((ok) => window.setTimeout(ok, SCHRIFT_MS))]).then(
    zeichnen,
    zeichnen,
  );
}

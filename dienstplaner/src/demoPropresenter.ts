/**
 * **ProPresenter in der Demo** (A17-3, nur zum Entwickeln): die Ablage „ProPresenter“ samt einer nachgespielten Brücke, damit
 * Abschnitt und Band in allen Zuständen zu sehen sind. Gewählt mit `?pp=` neben `?demo`:
 *
 * - (ohne) / `pausiert` – eine Brücke auf der Live-Probe (107), Abgleich pausiert, drei Änderungen warten → Band „offen“;
 *   „In ProPresenter aktualisieren“ quittiert sie nach 4 s als erledigt.
 * - `verbunden` – Brücke verbunden, nichts pausiert, kein Band.
 * - `fehl` – wie `pausiert`, die Brücke quittiert aber „fehlgeschlagen“.
 * - `weg` – die Brücke meldet sich seit 12 Minuten nicht; ein Auftrag von vor 3 Minuten liegt → Band „meldet sich nicht“.
 * - `fremd` – die Brücke ist auf einem anderen Termin; ein Auftrag für die Live-Probe liegt → Band „keine Brücke“.
 * - `keine` – keine Ablage: ProPresenter nicht eingerichtet, der Abschnitt fehlt.
 *
 * Die Werte entstehen über die Erzeuger der Brücke (`rechnerText`), wie in ChurchTools.
 */
import { gemeindeZeitzone } from '@shared/ct/zeit';
import type { Wert } from '@shared/ct/modulDaten';
import {
  auftragText,
  auftragVon,
  rechnerAus,
  rechnerText,
  type Rechner,
} from '@shared/propresenter/ablage';
import { playlistName } from '@shared/propresenter/termin';

export const PP_DEMO_KATEGORIE = 46;
const TERMIN = 107;
const QUITTIERT_NACH_MS = 4000;

export function ppDemo(art: string | null): {
  kategorie: { id: number; shorty: string; name: string } | null;
  werte: Wert[];
  /** Die Brücke „läuft“: vor jedem Lesen der Ablage aufgerufen. */
  tick: (liste: Wert[]) => void;
} {
  if (art === 'keine') return { kategorie: null, werte: [], tick: () => {} };
  const jetzt = Date.now();
  const pausiert = art !== 'verbunden';
  const r: Rechner = {
    kennung: '7c0de000-a17a-4000-8000-0000000000a1',
    name: 'Mac-mini-von-ECG',
    zeit: art === 'weg' ? jetzt - 12 * 60_000 : jetzt,
    version: { bruecke: '0.1.0', pp: 'ProPresenter 22' },
    termin: {
      id: art === 'fremd' ? TERMIN + 1 : TERMIN,
      playlist: playlistName(
        { id: TERMIN, startDate: new Date(jetzt).toISOString() },
        [],
        gemeindeZeitzone(),
      ),
    },
    abgleich: { zeit: jetzt - 18 * 60_000, ok: true },
    pause: pausiert ? ['live-ansicht'] : [],
    offen: pausiert
      ? [
          'geändert: Begrüßung → Begrüßung und Ansagen',
          'neu: Kinder segnen',
          'im Ablauf gelöscht, aber vorbereitet – bleibt: Testposition',
        ]
      : [],
    quittung: null,
  };
  const werte: Wert[] = [{ id: 4601, dataCategoryId: PP_DEMO_KATEGORIE, value: rechnerText(r) }];
  if (art === 'weg' || art === 'fremd')
    werte.push({
      id: 4602,
      dataCategoryId: PP_DEMO_KATEGORIE,
      value: auftragText({
        terminId: TERMIN,
        id: 'demo-auftrag',
        wer: { personId: 1, name: 'Demo' },
        zeit: jetzt - 3 * 60_000,
      }),
    });
  const tick = (liste: Wert[]) => {
    const i = liste.findIndex((w) => rechnerAus(w) !== null);
    const alt = i >= 0 ? rechnerAus(liste[i]) : null;
    if (!alt || art === 'weg') return;
    const neu: Rechner = { ...alt, zeit: Date.now() };
    const a = auftragVon(liste, TERMIN)?.auftrag;
    if (
      a &&
      art !== 'fremd' &&
      alt.quittung?.auftrag !== a.id &&
      Date.now() - a.zeit >= QUITTIERT_NACH_MS
    ) {
      if (art === 'fehl') {
        neu.quittung = {
          auftrag: a.id,
          ergebnis: 'fehlgeschlagen',
          zeit: Date.now(),
          text: 'ProPresenter antwortet nicht (Port 50001).',
        };
      } else {
        neu.quittung = { auftrag: a.id, ergebnis: 'erledigt', zeit: Date.now() };
        neu.offen = [];
        neu.abgleich = { zeit: Date.now(), ok: true };
      }
    }
    liste[i] = { ...liste[i], value: rechnerText(neu) };
  };
  return {
    kategorie: { id: PP_DEMO_KATEGORIE, shorty: 'dienstplaner-propresenter', name: 'ProPresenter' },
    werte,
    tick,
  };
}

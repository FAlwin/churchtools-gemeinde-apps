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
 * - `keine` – keine Ablage: ProPresenter nicht eingerichtet. Planer (Demo: „Kategorien erstellen“) sehen die Schritte und legen
 *   die Ablage mit „Ablage anlegen“ an (A17-6d); `?demo=mitglied&pp=keine` zeigt den Satz ohne Recht.
 * - `leer` – Ablage da, keine Brücke meldet sich (Schritt 1 erledigt).
 * - `alt` – wie `verbunden`, aber mit älterer Brücke (0.9.0) → „Neue Version“.
 * - `abgelehnt` – keine Ablage, „Ablage anlegen“ lehnt ChurchTools ab (401).
 * - `unklar` – keine Ablage, beim Anlegen geht die Antwort verloren (503) – die Ablage entsteht trotzdem; „Nochmal versuchen“
 *   findet sie und legt nichts doppelt an.
 * - `unlesbar` – die Werte der Ablage lassen sich nicht lesen (503) → „nicht prüfbar“, kein Knopf.
 * - `nichtpruefbar` – keine Ablage, „Kategorien erstellen“ ja, aber ohne „Berechtigungen verwalten“ → „Nicht prüfbar“, kein Knopf
 *   (Einrichtungs-Bauplan, Regel 3; das Recht setzt `demo.ts`).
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
import { BRUECKE_AKTUELL } from '@shared/propresenter/einrichten';
import { playlistName } from '@shared/propresenter/termin';

export const PP_DEMO_KATEGORIE = 46;
const TERMIN = 107;
const QUITTIERT_NACH_MS = 4000;

export interface PpDemo {
  kategorie: { id: number; shorty: string; name: string } | null;
  werte: Wert[];
  /** Die Brücke „läuft“: vor jedem Lesen der Ablage aufgerufen. */
  tick: (liste: Wert[]) => void;
  /** Wie ChurchTools auf „Ablage anlegen“ antwortet (sonst wie immer: 201). */
  anlegen?: 'abgelehnt' | 'unklar';
  /** Die Werte der Ablage antworten mit 503. */
  unlesbar?: boolean;
}

const KATEGORIE = {
  id: PP_DEMO_KATEGORIE,
  shorty: 'dienstplaner-propresenter',
  // Der alte Name: die Demo zeigt, dass der Start ihn nachzieht (Z-K).
  name: 'ProPresenter',
};

export function ppDemo(art: string | null): PpDemo {
  if (art === 'keine' || art === 'nichtpruefbar')
    return { kategorie: null, werte: [], tick: () => {} };
  if (art === 'abgelehnt' || art === 'unklar')
    return { kategorie: null, werte: [], tick: () => {}, anlegen: art };
  if (art === 'leer') return { kategorie: KATEGORIE, werte: [], tick: () => {} };
  if (art === 'unlesbar')
    return { kategorie: KATEGORIE, werte: [], tick: () => {}, unlesbar: true };
  const jetzt = Date.now();
  const pausiert = art !== 'verbunden' && art !== 'alt';
  const r: Rechner = {
    kennung: '7c0de000-a17a-4000-8000-0000000000a1',
    name: 'Mac-mini-von-ECG',
    zeit: art === 'weg' ? jetzt - 12 * 60_000 : jetzt,
    version: { bruecke: art === 'alt' ? '0.9.0' : BRUECKE_AKTUELL, pp: 'ProPresenter 22' },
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
  return { kategorie: KATEGORIE, werte, tick };
}

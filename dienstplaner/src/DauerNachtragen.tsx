import { useMemo, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { kontoText, restText, type LivePunkt } from '@shared/ct/liveAgenda';
import {
  gelaufenJePunkt,
  korrekturSetzen,
  laeufeAus,
  nachgetragen,
  nachtragenVorschau,
  type Korrektur,
  type LaeufeOptionen,
  type Wechsel,
} from '@shared/ct/liveVerlauf';
import { VERLAUF_VERWEIGERT, type VerlaufSchreiben } from '@shared/dienstplan/liveVerlaufSpeicher';
import { uhrText } from '@shared/ct/zeit';
import styles from './DauerNachtragen.module.scss';

const NICHT_GESPEICHERT = 'Die Dauer ließ sich nicht speichern. Bitte noch einmal versuchen.';

/** „10:04:59“ – mit Sekunden, denn um Sekunden geht es hier. */
const uhrzeit = (ms: number, zeitzone: string) =>
  `${uhrText(new Date(ms), zeitzone)}:${String(Math.floor((ms / 1000) % 60)).padStart(2, '0')}`;

/** Minuten und Sekunden aus den Feldern – `null`, solange sie keine Dauer ergeben (Sekunden 0–59, ganze Zahlen). */
function dauerAusFeldern(minuten: string, sekunden: string): number | null {
  const m = minuten.trim() === '' ? 0 : Number(minuten);
  const s = sekunden.trim() === '' ? 0 : Number(sekunden);
  if (!Number.isInteger(m) || !Number.isInteger(s) || m < 0 || s < 0 || s > 59) return null;
  return m * 60 + s;
}

/**
 * **Das Fenster „Dauer nachtragen“** (Alwin 21.12.2026, Entwurf `live-dauer-nachtragen.html`) – dasselbe in der Live-Ansicht
 * (Modus über „⋯“) und im Rückblick („⋯“ je Zeile). Man trägt ein, wie lange der Punkt wirklich lief; die Vorschau rechnet
 * mit derselben Regel wie die Anzeige (`nachtragenVorschau`): Das Ende bleibt (der Klick, mit dem es weiterging), der Punkt
 * beginnt früher bzw. später, die Punkte davor rücken mit. „Gemessene Dauer wiederherstellen“ nimmt die Korrektur zurück.
 * Festgehalten wird über `schreiben` (zusammengeführt, nachgelesen); ChurchTools' Live-Agenda bleibt, wie geklickt.
 */
export function DauerNachtragen({
  punkt,
  titel,
  terminId,
  verlauf,
  optionen,
  zeitzone,
  schreiben,
  onGespeichert,
  onSchliessen,
}: {
  punkt: LivePunkt;
  titel: string;
  terminId: number;
  verlauf: readonly Wechsel[];
  /** Wie die Anzeige rechnet: Termintag, Liste und die bisherigen Korrekturen. */
  optionen: LaeufeOptionen;
  zeitzone: string;
  schreiben: (terminId: number, neue: readonly Korrektur[]) => Promise<VerlaufSchreiben>;
  /** Festgehalten und nachgelesen – der Aufrufer übernimmt den neuen Stand. */
  onGespeichert: (r: Extract<VerlaufSchreiben, { ok: true }>) => void;
  onSchliessen: () => void;
}) {
  const bisher = optionen.korrekturen ?? [];
  const gemessen = useMemo(() => {
    const ohne = laeufeAus(verlauf, { ...optionen, korrekturen: [] }).laeufe;
    return gelaufenJePunkt(ohne, 0).get(punkt.id) ?? null;
  }, [verlauf, optionen, punkt.id]);
  const eingetragen = nachgetragen(bisher).get(punkt.id);
  const start = eingetragen ?? Math.round((gemessen?.ms ?? 0) / 1000);
  const [minuten, setMinuten] = useState(String(Math.floor(start / 60)));
  const [sekunden, setSekunden] = useState(String(start % 60).padStart(2, '0'));
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const wert = dauerAusFeldern(minuten, sekunden);
  const vorschau = wert === null ? null : nachtragenVorschau(verlauf, optionen, punkt.id, wert);
  const plan = punkt.dauerSek > 0 ? punkt.dauerSek : null;

  async function festhalten(sek: number | null): Promise<void> {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await schreiben(terminId, [korrekturSetzen(bisher, punkt.id, sek, Date.now())]);
      if (r.ok) {
        onGespeichert(r);
        onSchliessen();
      } else setFehler(r.grund === 'kein-recht' ? VERLAUF_VERWEIGERT : NICHT_GESPEICHERT);
    } catch {
      setFehler(NICHT_GESPEICHERT);
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <Sheet
      title="Dauer nachtragen"
      onClose={onSchliessen}
      beschaeftigt={laeuft}
      links={
        eingetragen !== undefined ? (
          <FensterKnopf art="link" onClick={() => void festhalten(null)} disabled={laeuft}>
            Gemessene Dauer wiederherstellen
          </FensterKnopf>
        ) : undefined
      }
      knoepfe={
        <FensterKnopf
          onClick={() => wert !== null && void festhalten(wert)}
          disabled={laeuft || wert === null || vorschau === null}
        >
          {laeuft ? 'Speichert …' : 'Speichern'}
        </FensterKnopf>
      }
    >
      <div className={styles.rumpf}>
        <p className={styles.titel}>{titel}</p>
        <p className={styles.gemessen}>
          Gemessen: {restText(Math.round((gemessen?.ms ?? 0) / 1000))}
          {gemessen && !gemessen.gemessen && ' (zählt bisher nicht)'}
          {eingetragen !== undefined && ` · nachgetragen: ${restText(eingetragen)}`}
        </p>
        <div className={styles.felder}>
          <label className={styles.feld}>
            Minuten
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={minuten}
              onChange={(e) => setMinuten(e.target.value)}
              autoFocus
            />
          </label>
          <span className={styles.doppel} aria-hidden="true">
            :
          </span>
          <label className={styles.feld}>
            Sekunden
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={59}
              value={sekunden}
              onChange={(e) => setSekunden(e.target.value)}
            />
          </label>
          {plan !== null && (
            <FensterKnopf
              art="zweit"
              className={styles.wiePlan}
              onClick={() => {
                setMinuten(String(Math.floor(plan / 60)));
                setSekunden(String(plan % 60).padStart(2, '0'));
              }}
              disabled={laeuft}
            >
              Wie geplant ({restText(plan)})
            </FensterKnopf>
          )}
        </div>
        <div className={styles.vorschau} aria-live="polite">
          {wert === null ? (
            'Bitte Minuten und Sekunden (0–59) eingeben.'
          ) : vorschau === null ? (
            'Dieser Punkt läuft gerade oder war noch nicht dran – nachtragen geht erst danach.'
          ) : (
            <>
              Bleibt: Ende um <b>{uhrzeit(vorschau.ende, zeitzone)}</b> (der Klick).
              <br />
              {vorschau.seitNachher === vorschau.seitVorher ? (
                <>
                  Beginnt weiter um <b>{uhrzeit(vorschau.seitNachher, zeitzone)}</b>.
                </>
              ) : (
                <>
                  Beginnt dann um <b>{uhrzeit(vorschau.seitNachher, zeitzone)}</b> statt{' '}
                  {uhrzeit(vorschau.seitVorher, zeitzone)}.
                </>
              )}
              {vorschau.liveNachher !== vorschau.liveVorher && (
                <>
                  <br />
                  {vorschau.seitVorher === vorschau.liveVorher
                    ? 'Live begann damit um '
                    : 'Die Punkte davor rücken mit: Live begann um '}
                  <b>{uhrzeit(vorschau.liveNachher, zeitzone)}</b> statt{' '}
                  {uhrzeit(vorschau.liveVorher, zeitzone)}.
                </>
              )}
              {plan !== null && (
                <>
                  <br />± des Punkts: <b>{kontoText(plan - (wert ?? 0))}</b>
                </>
              )}
            </>
          )}
        </div>
        <p className={styles.ct}>In ChurchTools selbst bleibt die Live-Agenda, wie geklickt.</p>
        {fehler && (
          <p className={styles.fehler} role="alert">
            {fehler}
          </p>
        )}
      </div>
    </Sheet>
  );
}

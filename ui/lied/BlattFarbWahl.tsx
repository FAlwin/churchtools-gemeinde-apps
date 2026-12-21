import { useEffect, useRef, useState } from 'react';
import {
  EIGENE_FARBEN_MAX,
  FESTE_FARBEN_REIHE,
  eigeneFarbeAendern,
  eigeneFarbeEntfernen,
  eigeneFarbeHinzu,
  farbKennung,
  farbeCss,
  farbeHex,
  neueFarbId,
  type BlattFarbe,
  type EigeneFarbe,
} from './blattFarben';
import styles from './BlattFarbWahl.module.scss';

/** Startwert des Farbwählers für eine neue eigene Farbe (Entwurf 4). */
const NEU_START = '#ffd21e';

/**
 * Ein Farbwähler, der erst beim Schließen speichert: `onChange` von React feuert bei jedem Zug im Wähler – das gäbe
 * viele Einträge, viele Abgleiche und jedes Mal ein neu gebautes Blatt. Während des Ziehens zeigt nur der Knopf den
 * Ton; das native `change` (Wähler zu) speichert einmal.
 */
function FarbFeld({
  label,
  start,
  onFertig,
}: {
  label: string;
  start: string;
  onFertig: (hex: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [hex, setHex] = useState(start);
  const fertig = useRef(onFertig);
  fertig.current = onFertig;
  useEffect(() => {
    setHex(start);
  }, [start]);
  useEffect(() => {
    const feld = ref.current;
    if (!feld) return;
    const zu = () => fertig.current(feld.value);
    feld.addEventListener('change', zu);
    return () => feld.removeEventListener('change', zu);
  }, []);
  return (
    <input
      ref={ref}
      type="color"
      aria-label={label}
      value={hex}
      onChange={(e) => setHex(e.target.value)}
    />
  );
}

/**
 * **Eine Farbe für das Liedblatt wählen** (Bühne/OnSong, Kasten Punkt 4): die sieben festen Farben, die eigenen des
 * Kontos und „+“ für eine neue (bis zu sieben). Ist eine eigene gewählt, stehen darunter „Farbe ändern“ und „Entfernen“.
 * Die Fläche hat die Farbe des gezeigten Blatts – so sieht man, ob die Farbe dort lesbar ist.
 *
 * Ohne Speicher: Wahl und Liste gehen an den Aufrufer (Musik-App: `useEigeneFarben`/`setEigeneFarben`). Zuerst für den
 * Akkord ohne Kapo (OS5), mit OS4 für jede Farbe des Blatts.
 */
export function BlattFarbWahl({
  label,
  wert,
  eigene,
  dunkel,
  ersatz,
  onWahl,
  onEigene,
}: {
  label: string;
  wert: BlattFarbe;
  eigene: readonly EigeneFarbe[];
  /** Das gezeigte Blatt ist dunkel (OS3) – Fläche und Töne danach, neue eigene Farben gelten für dieses Blatt. */
  dunkel: boolean;
  /** Kennung, die gilt, wenn die gewählte eigene Farbe entfernt wird (die Vorgabe des Aufrufers). */
  ersatz: string;
  /** Name einer festen oder `id` einer eigenen Farbe. */
  onWahl: (kennung: string) => void;
  onEigene: (liste: EigeneFarbe[]) => void;
}) {
  const gewaehlt = farbKennung(wert);
  const gewaehlteEigene = typeof wert === 'string' ? null : wert;
  const farben: BlattFarbe[] = [...FESTE_FARBEN_REIHE, ...eigene];

  const neu = (hex: string) => {
    const id = neueFarbId();
    onEigene(eigeneFarbeHinzu(eigene, { id, hex, dunkel }));
    onWahl(id);
  };

  return (
    <div>
      <div
        className={styles.farben}
        role="radiogroup"
        aria-label={label}
        data-blatt={dunkel ? 'dunkel' : undefined}
      >
        {farben.map((f, i) => {
          const k = farbKennung(f);
          const name =
            typeof f === 'string' ? f : `Eigene Farbe ${i - FESTE_FARBEN_REIHE.length + 1}`;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={k === gewaehlt}
              aria-label={name}
              title={name}
              className={styles.farbe}
              onClick={() => onWahl(k)}
            >
              <span className={styles.punkt} style={{ background: farbeCss(f, dunkel) }} />
            </button>
          );
        })}
        {eigene.length < EIGENE_FARBEN_MAX && (
          <label className={styles.plus} title="Eigene Farbe hinzufügen">
            +
            <FarbFeld label="Eigene Farbe hinzufügen" start={NEU_START} onFertig={neu} />
          </label>
        )}
      </div>
      {gewaehlteEigene && (
        <div className={styles.eigenZeile}>
          <label className={styles.eigenKnopf}>
            Farbe ändern
            <FarbFeld
              label="Farbe ändern"
              start={farbeHex(gewaehlteEigene, dunkel)}
              onFertig={(hex) =>
                onEigene(eigeneFarbeAendern(eigene, gewaehlteEigene.id, hex, dunkel))
              }
            />
          </label>
          <button
            type="button"
            className={styles.eigenKnopf}
            onClick={() => {
              onEigene(eigeneFarbeEntfernen(eigene, gewaehlteEigene.id));
              onWahl(ersatz);
            }}
          >
            Entfernen
          </button>
        </div>
      )}
    </div>
  );
}

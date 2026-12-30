import { Sheet } from '@ui/fenster/Sheet';
import { Segment } from '@ui/bedienung/Segment';
import { ZahlWahl } from '@ui/bedienung/ZahlWahl';
import { BlattFarbWahl } from '@ui/lied/BlattFarbWahl';
import { akkordTeile, OHNE_KAPO_VORGABE, type KapoStelle } from '@ui/lied/ohneKapo';
import { farbeCss, farbKennung } from '@ui/lied/blattFarben';
import { mitB, shiftKey, transposeChord } from '@shared/lieder/transpose';
import { useOhneKapo } from '../hooks/useOhneKapo';
import { useBlatt } from '../hooks/useBlatt';
import { setOhneKapo } from '../utils/ohneKapo';
import { useEigeneFarben } from '../hooks/useEigeneFarben';
import { setEigeneFarben } from '../utils/eigeneFarben';
import styles from './KapoSeite.module.scss';

/** Der höchste Bund (Entwurf 4; das frühere Raster ging bis 7). */
export const KAPO_MAX = 11;

/** Die Beispielzeile der Vorschau (in G) – klingend notiert, gegriffen wird sie wie auf dem Blatt gerechnet. */
const BEISPIEL: { akkord: string; text: string }[] = [
  { akkord: 'G', text: 'Du bist hier, du bleibst ' },
  { akkord: 'D', text: 'nah' },
];
const griffVon = (akkord: string, kapo: number) =>
  transposeChord(akkord, -kapo, mitB(shiftKey('G', -kapo)));

const STELLEN: { value: KapoStelle; label: string }[] = [
  { value: 'aus', label: 'Nicht zeigen' },
  { value: 'dahinter', label: 'Dahinter' },
  { value: 'davor', label: 'Davor' },
];

/**
 * **Die Kapo-Seite** (OS5, Entwurf 4): Bund −/+ für dieses Lied, darunter für ALLE Lieder, ob und wie der Akkord ohne
 * Kapo (der klingende) neben dem gegriffenen steht, mit Vorschau. Löst das frühere Raster 0–7 ab (`CapoPicker`).
 *
 * Der Bund wirkt sofort, das Fenster bleibt offen (− und + mehrmals). Die Vorschau rechnet mit derselben Regel wie das
 * Blatt (`akkordTeile`); ohne Kapo zeigt sie ein Beispiel mit Kapo 2.
 */
export function KapoSeite({
  capo,
  shapeKey,
  soundingKey,
  onPick,
  onClose,
  zurueck,
  onAlleAendern,
}: {
  capo: number;
  /** Tonart, in der gegriffen wird (klingende Tonart minus Kapo). */
  shapeKey: string;
  /** Tatsächlich klingende Tonart. */
  soundingKey: string;
  onPick: (capo: number) => void;
  /** „Akkord ohne Kapo“ gilt für alle Lieder: Das Blatt macht vorher die Notizen fest (OSN), dann `aendern()`. */
  onAlleAendern: (aendern: () => void) => void;
  onClose: () => void;
  /** „‹“ – zurück ins Lied-Menü. */
  zurueck?: () => void;
}) {
  const o = useOhneKapo();
  const { dunkel } = useBlatt();
  const eigene = useEigeneFarben();
  const beispielKapo = capo > 0 ? capo : 2;
  /** Nur ein NEUER Wert zählt – derselbe noch einmal angetippt schreibt nichts. */
  const aendern = (neu: Parameters<typeof setOhneKapo>[0]) => {
    const alt = { ...o, farbe: farbKennung(o.farbe) };
    if ((Object.keys(neu) as (keyof typeof neu)[]).some((k) => neu[k] !== alt[k]))
      onAlleAendern(() => setOhneKapo(neu));
  };

  return (
    <Sheet title="Kapo" onClose={onClose} knoepfe={null} zurueck={zurueck}>
      <div className={styles.lbl}>Kapo</div>
      <div className={styles.bund}>
        <ZahlWahl
          label="Kapo"
          wert={capo}
          min={0}
          max={KAPO_MAX}
          onChange={(n) => onPick(n ?? 0)}
          text={(n) => (n > 0 ? `Bund ${n}` : 'Ohne Kapo')}
        />
      </div>
      <p className={styles.hinweis}>
        {capo > 0
          ? `Gegriffen wird in ${shapeKey}, ohne Kapo ist es ${soundingKey}.`
          : 'Ohne Kapo steht nur ein Akkord da.'}{' '}
        Kapo und Tonart gelten für dieses Lied.
      </p>

      <div className={styles.lbl}>Akkord ohne Kapo</div>
      <Segment
        value={o.stelle}
        options={STELLEN}
        onChange={(stelle) => aendern({ stelle })}
        ariaLabel="Akkord ohne Kapo"
      />
      {o.stelle !== 'aus' && (
        <>
          <div className={styles.lbl}>Schreibweise</div>
          <Segment
            value={o.klammer ? 'klammer' : 'frei'}
            options={[
              { value: 'frei', label: 'F G' },
              { value: 'klammer', label: 'F (G)' },
            ]}
            onChange={(w) => aendern({ klammer: w === 'klammer' })}
            ariaLabel="Schreibweise"
          />
          <div className={styles.lbl}>Größe</div>
          <Segment
            value={o.klein ? 'klein' : 'gleich'}
            options={[
              { value: 'gleich', label: 'Gleich groß' },
              { value: 'klein', label: 'Kleiner' },
            ]}
            onChange={(w) => aendern({ klein: w === 'klein' })}
            ariaLabel="Größe"
          />
          <div className={styles.lbl}>Farbe</div>
          <BlattFarbWahl
            label="Farbe"
            wert={o.farbe}
            eigene={eigene}
            dunkel={dunkel}
            ersatz={farbKennung(OHNE_KAPO_VORGABE.farbe)}
            onWahl={(farbe) => aendern({ farbe })}
            onEigene={setEigeneFarben}
          />
        </>
      )}

      <div className={styles.lbl}>Vorschau{capo > 0 ? '' : ' (Beispiel mit Kapo 2)'}</div>
      <div
        className={styles.vorschau}
        data-blatt={dunkel ? 'dunkel' : undefined}
        data-testid="kapo-vorschau"
      >
        {BEISPIEL.map((b, i) => (
          <span key={i} className={styles.paar}>
            <span className={styles.akk}>
              {akkordTeile(griffVon(b.akkord, beispielKapo), b.akkord, o).map((t, n) => (
                <span
                  key={n}
                  className={
                    t.kling
                      ? o.klein
                        ? `${styles.kling} ${styles.klein}`
                        : styles.kling
                      : undefined
                  }
                  style={t.kling ? { color: farbeCss(o.farbe, dunkel) } : undefined}
                >
                  {t.text}
                </span>
              ))}
            </span>
            <span>{b.text}</span>
          </span>
        ))}
      </div>
      <p className={styles.hinweis}>Wie der Akkord ohne Kapo aussieht, gilt für alle Lieder.</p>
    </Sheet>
  );
}

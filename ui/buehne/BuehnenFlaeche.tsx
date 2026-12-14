import { useLayoutEffect, useRef, useState } from 'react';
import { fassungAus, type BuehnenAufbau, type BuehnenFarbe } from '@shared/propresenter/buehne';
import { BuehnenAblauf } from './BuehnenAblauf';
import type { BuehnenStand } from './buehnenStand';
import { groessteSchrift, passtImBrowser } from './schriftPassen';
import styles from './BuehnenFlaeche.module.scss';

const FARBE: Record<BuehnenFarbe, string | undefined> = {
  weiss: undefined,
  gelb: styles.gelb,
  rot: styles.rot,
  gruen: styles.gruen,
};

const klassen = (...k: (string | false | undefined)[]) => k.filter(Boolean).join(' ');

/**
 * **Die Bühnenfläche** (A17-4, Entwurf `a17-propresenter.html` Teil 1): füllt ihren Behälter, durchsichtig, Schrift weiß, **keine
 * Bedienelemente** (in ProPresenter lässt sich die Fläche nicht anklicken). Die Fassung richtet sich nach ihrer eigenen Größe
 * (`fassungAus`, in ProPresenter = die Form), fest mit `ansicht`. Die Schrift wird „so groß wie passt“ gesetzt (`groessteSchrift`)
 * – neu gemessen, wenn sich die Größe oder die **Gestalt** der Texte ändert (Ziffern zählen gleich: „12:34“ → „12:33“ misst nicht
 * jede Sekunde neu, „9:59“ → „10:00“ schon).
 */
export function BuehnenFlaeche({
  stand,
  ansicht,
  aufbau = 'jetzt',
  groesse,
}: {
  stand: BuehnenStand;
  /** `voll` | `klein` | `zeit` | `ablauf` aus der Adresse – gewinnt über die Größe. */
  ansicht?: string | null;
  /** Nur Fassung `ablauf`: „Jetzt“ groß oben (`jetzt`) oder nur die Liste (`liste`). */
  aufbau?: BuehnenAufbau;
  /** Nur für Tests (jsdom misst nichts): die Größe statt der gemessenen. */
  groesse?: { breite: number; hoehe: number };
}) {
  const rahmen = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [gemessen, setGemessen] = useState({ breite: 0, hoehe: 0 });
  const mass = groesse ?? gemessen;

  // Die Größe der Form (Rahmen), nicht die der Fläche – das Schild soll die Fassung nicht wechseln.
  useLayoutEffect(() => {
    const el = rahmen.current;
    if (!el || groesse) return;
    const messen = () => setGemessen({ breite: el.clientWidth, hoehe: el.clientHeight });
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [groesse]);

  const fassung = fassungAus(mass.breite, mass.hoehe, ansicht);
  // „ablauf“ mit Liste misst nicht: Dort rechnen die Größen in `cqw`/`cqh` des Rahmens, keine Grundschrift.
  const ablaufListe = fassung === 'ablauf' && stand.liste !== undefined;
  const gestalt = `${fassung}|${JSON.stringify({ anzeige: stand.anzeige, schild: stand.schild }).replace(/\d/g, '0')}`;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || mass.breite === 0 || mass.hoehe === 0) return;
    if (ablaufListe) {
      el.style.fontSize = '';
      return;
    }
    const px = groessteSchrift((p) => {
      el.style.fontSize = `${p}px`;
      return passtImBrowser(el);
    });
    el.style.fontSize = `${px}px`;
  }, [gestalt, mass.breite, mass.hoehe, ablaufListe]);

  const a = stand.anzeige;
  return (
    <div
      ref={rahmen}
      className={styles.rahmen}
      data-fassung={fassung}
      data-art={a.art}
      aria-label="Bühne"
    >
      <div
        ref={ref}
        className={klassen(
          styles.flaeche,
          styles[fassung],
          a.art === 'mitte' && !ablaufListe && styles.mitte,
          ablaufListe && styles.ablaufListe,
          stand.schild !== null && styles.mitSchild,
        )}
      >
        {ablaufListe && stand.liste ? (
          <BuehnenAblauf stand={stand} liste={stand.liste} aufbau={aufbau} />
        ) : a.art === 'jetzt' ? (
          fassung === 'zeit' ? (
            <div className={klassen(styles.zahl, styles.rest, FARBE[a.restFarbe])}>{a.rest}</div>
          ) : fassung === 'klein' ? (
            <>
              <div className={styles.titel}>{a.titel}</div>
              <div className={klassen(styles.zahl, styles.rest, FARBE[a.restFarbe])}>{a.rest}</div>
            </>
          ) : (
            <>
              <div className={styles.oben}>
                <div className={styles.links}>
                  <div className={styles.etikett}>{a.etikett}</div>
                  <div className={styles.titel}>{a.titel}</div>
                  {a.wer && <div className={styles.wer}>{a.wer}</div>}
                </div>
                <div className={klassen(styles.zahl, styles.rest, FARBE[a.restFarbe])}>
                  {a.rest}
                </div>
              </div>
              {a.danach && (
                <div className={styles.danach}>
                  <span className={styles.etikett}>Danach</span>
                  <span>{a.danach}</span>
                </div>
              )}
              <div className={styles.fuss}>
                {a.konto && (
                  <span>
                    Zeitkonto <b className={FARBE[a.konto.farbe]}>{a.konto.text}</b> {a.konto.wort}
                  </span>
                )}
                {a.ende && <span>Ende voraussichtlich {a.ende}</span>}
                <span className={styles.uhr}>{a.uhr}</span>
              </div>
            </>
          )
        ) : fassung === 'zeit' ? (
          <div className={klassen(styles.zahl, styles.gross, FARBE[a.grossFarbe])}>
            {a.gross ?? a.oben}
          </div>
        ) : (
          <>
            <div className={styles.etikett}>{a.oben}</div>
            {a.gross && (
              <div className={klassen(styles.zahl, styles.gross, FARBE[a.grossFarbe])}>
                {a.gross}
              </div>
            )}
            {a.unten && <div className={styles.unten}>{a.unten}</div>}
          </>
        )}
      </div>
      {stand.schild && <div className={styles.schild}>{stand.schild}</div>}
    </div>
  );
}

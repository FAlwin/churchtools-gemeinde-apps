import { useEffect, useState } from 'react';
import { gemeindeZeitzone } from '@shared/ct/zeit';
import { BuehnenFlaeche } from './BuehnenFlaeche';
import { buehnenDemo, BUEHNEN_ZUSTAENDE, ZUSTAND_NAME } from './buehnenDemo';
import { buehnenStand } from './buehnenStand';
import styles from './BuehnenGalerie.module.scss';

/** Die drei Größen, in denen Alwin die Bühne in ProPresenter prüft (A17-4): Vollbild, die Form im Entwurf, ein Band. */
const GROESSEN = [
  { breite: 1920, hoehe: 1080, mass: 0.25 },
  { breite: 582, hoehe: 378, mass: 0.6 },
  { breite: 400, hoehe: 140, mass: 0.8 },
] as const;

/**
 * **Nur für die Entwicklung** (`?demo#/buehne?zustaende`): alle acht Zustände der Bühne (`buehnenDemo`) in den drei Größen, auf
 * dunklem Grund wie in ProPresenter. Die Flächen haben ihre echte Pixelgröße und werden nur verkleinert gezeigt – gemessen wird
 * also wie in ProPresenter.
 */
export function BuehnenGalerie() {
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setJetzt(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const demo = buehnenDemo(jetzt, gemeindeZeitzone());
  return (
    <div className={styles.galerie}>
      {BUEHNEN_ZUSTAENDE.map((z) => (
        <section key={z} className={styles.zeile}>
          <h2 className={styles.name}>{ZUSTAND_NAME[z]}</h2>
          <div className={styles.flaechen}>
            {GROESSEN.map((g) => (
              <div
                key={g.breite}
                className={styles.rahmen}
                style={{ width: g.breite * g.mass, height: g.hoehe * g.mass }}
              >
                <div
                  className={styles.form}
                  style={{ width: g.breite, height: g.hoehe, transform: `scale(${g.mass})` }}
                >
                  <BuehnenFlaeche stand={buehnenStand(demo[z], jetzt)} />
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

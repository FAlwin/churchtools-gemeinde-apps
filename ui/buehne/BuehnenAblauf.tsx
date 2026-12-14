import { useLayoutEffect, useRef } from 'react';
import { dauerTextAus } from '@shared/ct/liveZeilen';
import type { BuehnenAufbau, BuehnenFarbe } from '@shared/propresenter/buehne';
import type { BuehnenListe, BuehnenStand } from './buehnenStand';
import farben from './BuehnenFlaeche.module.scss';
import { ankerZeile, rollenLage, rollenStufen } from './rolle';
import styles from './BuehnenAblauf.module.scss';

const FARBE: Record<BuehnenFarbe, string | undefined> = {
  weiss: undefined,
  gelb: farben.gelb,
  rot: farben.rot,
  gruen: farben.gruen,
};
const klassen = (...k: (string | false | undefined)[]) => k.filter(Boolean).join(' ');

/**
 * **Die Fassung „ablauf“** (A17-4b): der ganze Ablauf für einen Monitor am Bühnenrand – oben „Jetzt“ groß mit Zuständigen und
 * Restzeit (Aufbau `jetzt`) oder nur die Liste (`liste`, die Restzeit steht dann in der Zeile des laufenden Punkts), darunter die
 * Zeilen wie in der Live-Ansicht (`liveZeilen`, hier schon gefiltert), unten Zeitkonto · Ende voraussichtlich · Uhr. Alle Größen in
 * `cqw`/`cqh` des Rahmens (`BuehnenFlaeche`): lesbar auf 1920×1080 aus 2–3 m. Die Liste ist eine **Papierrolle** (Alwin,
 * 14.12.2026, Entwurf „C · Lesefenster“): Der laufende Punkt steht immer in der Mitte und groß in einem festen blauen Fenster, die
 * Zeilen davor und danach werden mit dem Abstand kleiner, schmaler und blasser (`rollenLage` in `rolle.ts`). Gezeichnet wird nur mit `transform` und `--rolle` (Deckkraft) – das Layout bleibt, wie es
 * ist, gescrollt wird nicht (nie `scrollIntoView`, das scrollte alle Behälter darüber mit).
 */
export function BuehnenAblauf({
  stand,
  liste,
  aufbau,
}: {
  stand: BuehnenStand;
  liste: BuehnenListe;
  aufbau: BuehnenAufbau;
}) {
  const a = stand.anzeige;
  const box = useRef<HTMLOListElement>(null);

  // Nach jedem Zeichnen die Rolle neu legen – der Zustand ändert sich jede Sekunde, das Messen kostet fast nichts. Gemessen wird
  // das Layout (offsetTop/offsetHeight kennen kein Transform), darum ergibt dieselbe Liste immer dieselbe Rolle.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const zeilen = Array.from(el.children) as HTMLElement[];
    const anker = ankerZeile(zeilen);
    const stufen = rollenStufen(
      zeilen.map((z) => z.dataset.punkt !== undefined),
      anker,
    );
    const lage = rollenLage(
      zeilen.map((z) => ({ oben: z.offsetTop, hoehe: z.offsetHeight })),
      anker,
      el.clientHeight,
      parseFloat(getComputedStyle(el).rowGap) || 0,
      stufen,
    );
    // Das feste Lesefenster in der Mitte (`.liste::before`) bekommt die Höhe des Ankers; ohne Anker gibt es keins.
    if (anker >= 0) {
      el.dataset.fenster = '';
      el.style.setProperty('--fenster', `${zeilen[anker].offsetHeight}px`);
    } else delete el.dataset.fenster;
    zeilen.forEach((z, i) => {
      const l = lage[i];
      z.style.transform = `translateY(${l.versatz}px) scale(${l.groesse})`;
      z.style.setProperty('--rolle', String(l.deckkraft));
    });
    // Erst nach dem ersten Legen weich rollen: die Lage einmal festschreiben (Lesen erzwingt das), dann erst die Übergänge an – sonst
    // rollte die Liste beim Öffnen aus ihrer Ausgangslage herein. Kein requestAnimationFrame: im Hintergrund kommt der nie.
    if (el.dataset.bereit === undefined) {
      void el.offsetHeight;
      el.dataset.bereit = '';
    }
  });

  return (
    <>
      {a.art === 'jetzt' ? (
        aufbau === 'jetzt' && (
          <div className={styles.jetzt}>
            <div className={styles.jetztText}>
              <div className={styles.klein}>{a.etikett}</div>
              <div className={styles.jetztTitel}>{a.titel}</div>
              {(a.wer || a.danach) && (
                <div className={styles.jetztWer}>
                  {[a.wer, a.danach ? `danach ${a.danach}` : ''].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
            <div className={klassen(styles.zahl, styles.jetztRest, FARBE[a.restFarbe])}>
              {a.rest}
            </div>
          </div>
        )
      ) : (
        // „Vor Beginn“, „Als Nächstes“, „Ende“ …: die gewohnte Anzeige oben, klein – die Liste bleibt darunter.
        <div className={styles.jetzt}>
          <div className={styles.jetztText}>
            <div className={styles.klein}>{a.oben}</div>
            {a.unten && <div className={styles.jetztWer}>{a.unten}</div>}
          </div>
          {a.gross && (
            <div className={klassen(styles.zahl, styles.jetztRest, FARBE[a.grossFarbe])}>
              {a.gross}
            </div>
          )}
        </div>
      )}
      <ol className={styles.liste} ref={box} aria-label="Ablauf">
        {liste.zeilen.map((z) => {
          if (z.art === 'beginn')
            return (
              <li key={z.id} className={styles.trenner}>
                Beginn {z.beginn}
              </li>
            );
          if (z.art === 'band')
            return (
              <li key={z.id} className={styles.ueber}>
                {z.titel}
              </li>
            );
          const naechst = z.id === liste.naechsteId;
          const laeuftAnzeige = z.aktuell && a.art === 'jetzt';
          const dauer = dauerTextAus(z.dauer, z.weggelassen);
          return (
            <li
              key={`p${z.id}`}
              data-punkt=""
              data-aktuell={z.aktuell}
              data-erledigt={z.erledigt}
              data-naechst={naechst}
              className={klassen(
                styles.p,
                z.erledigt && !z.weggelassen && styles.fertig,
                z.weggelassen && styles.weggelassen,
                z.aktuell && styles.laeuft,
              )}
            >
              <span className={klassen(styles.uhr, styles.zahl)}>{z.zeit}</span>
              <span className={styles.was}>
                {z.titel}
                {z.wer && <span className={styles.wer}> · {z.wer}</span>}
                {naechst && <span className={styles.naechstText}> als Nächstes</span>}
              </span>
              {laeuftAnzeige && aufbau === 'liste' ? (
                // Aufbau „nur Liste“: die Restzeit steht hier, nicht in einem Kopf.
                <span className={klassen(styles.dauer, styles.zahl, FARBE[a.restFarbe])}>
                  {a.restFarbe === 'rot' ? a.rest : `noch ${a.rest}`}
                </span>
              ) : (
                <span className={klassen(styles.dauer, dauer.plan && styles.planDauer)}>
                  {dauer.text}
                </span>
              )}
              {z.infos.length > 0 && (
                <div className={styles.info}>
                  {z.infos.map((i) => (
                    <span key={i.id}>
                      <b>{i.gruppe}</b>
                      {i.text}
                    </span>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {/* Zeitkonto · Ende · Uhr in beiden Aufbauten (Entwurf A und B, Alwin 14.12.2026) – solange ein Punkt dran ist. */}
      {a.art === 'jetzt' && (
        <div className={styles.fuss}>
          {a.konto && (
            <span>
              Zeitkonto <b className={klassen(styles.zahl, FARBE[a.konto.farbe])}>{a.konto.text}</b>{' '}
              {a.konto.wort}
            </span>
          )}
          {a.ende && (
            <span>
              Ende voraussichtlich <b className={styles.zahl}>{a.ende}</b>
            </span>
          )}
          <span className={klassen(styles.uhrzeit, styles.zahl)}>{a.uhr}</span>
        </div>
      )}
    </>
  );
}

import { useState } from 'react';
import { entzogenBei, istBehebbar, istVonHand, type Befund } from '@shared/ct/einrichtung';
import { auchIn, lueckenSaetze, type KachelAngabe } from '@shared/ct/einrichtungKacheln';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { KlickZeile } from '../bedienung/KlickZeile';
import { KachelRaster, WahlKachel } from './KachelRaster';
import { VorschauZeile } from './VorschauZeile';
import styles from './Einrichtung.module.scss';

const WENIGE = 3;

/**
 * **Die Vorschau als Kacheln**: je Einheit ein Häkchen; einzelne Rollen wählt man im Aufgeklappten ab. Eine Rolle, die zu zwei
 * Einheiten gehört, ist ein Punkt – sie geht in beiden an oder aus, und das steht dabei.
 */
export function KachelVorschau({
  kacheln: k,
  befunde,
  zeigen,
  ablagen,
  an,
  onWahl,
}: {
  kacheln: KachelAngabe;
  /** Alles Geprüfte – ob es „alle“ betrifft, sieht man nur daran. */
  befunde: readonly Befund[];
  /** Was davon zur Wahl steht. */
  zeigen: readonly Befund[];
  ablagen: readonly KategorieAngabe[];
  an: (b: Befund) => boolean;
  onWahl: (punktIds: readonly string[], an: boolean) => void;
}) {
  const [einzeln, setEinzeln] = useState(false);
  const saetze = lueckenSaetze(
    k,
    // Entzogenes ergänzt der Lauf nicht – es steht darum nicht unter dem, was sich ändert.
    befunde
      .filter((b) => !istVonHand(b.punkt))
      .map((b) =>
        b.stand.art === 'fehlt' && entzogenBei(b).length > 0
          ? {
              ...b,
              stand: istBehebbar(b) ? { art: 'fehlt', rechte: b.stand.rechte } : { art: 'ok' },
            }
          : b,
      ),
  );
  const teile = k.liste.flatMap((x) => {
    const eigene = zeigen.filter((b) => k.zu(b.punkt.id).includes(x.id));
    return eigene.length ? [{ ...x, eigene }] : [];
  });
  const alle = zeigen.filter((b) => k.zu(b.punkt.id).length === 0);
  const zeilen = (liste: readonly Befund[], kachel: string) => (
    <ul className={styles.liste}>
      {liste.map((b) => {
        const auch = auchIn(k, b.punkt.id, kachel);
        return (
          <VorschauZeile
            key={b.punkt.id}
            befund={b}
            ablagen={ablagen}
            an={an(b)}
            zusatz={auch.length ? `gilt auch für „${auch.join('“ und „')}“` : undefined}
            onWechsel={(neu) => onWahl([b.punkt.id], neu)}
          />
        );
      })}
    </ul>
  );
  return (
    <>
      {saetze.length > WENIGE ? (
        <p>{k.danach}</p>
      ) : (
        saetze.map((s) => (
          <p key={s}>
            <b>{s}</b>
          </p>
        ))
      )}
      <KachelRaster>
        {teile.map(({ id, titel, eigene }) => {
          const waehlbar = eigene.filter((b) => b.punkt.art !== 'ablage');
          const zahl = waehlbar.filter(an).length;
          return (
            <WahlKachel
              key={id}
              titel={titel}
              an={zahl === waehlbar.length ? true : zahl > 0 ? 'teils' : false}
              gesperrt={waehlbar.length === 0}
              unter={
                waehlbar.length === 0 || zahl === 0
                  ? eigene.length > waehlbar.length
                    ? 'nur die Ablagen'
                    : 'nicht gewählt'
                  : zahl === waehlbar.length
                    ? 'wird ergänzt'
                    : `${zahl} von ${waehlbar.length} gewählt`
              }
              onWechsel={(neu) =>
                onWahl(
                  waehlbar.map((b) => b.punkt.id),
                  neu,
                )
              }
            />
          );
        })}
      </KachelRaster>
      <div className={styles.karte}>
        <KlickZeile
          className={styles.zeile}
          pfeil={einzeln ? 'auf' : 'zu'}
          ariaExpanded={einzeln}
          onClick={() => setEinzeln(!einzeln)}
        >
          <span className={styles.wahlText}>
            <b>Einzeln ansehen und wählen</b>
          </span>
        </KlickZeile>
        {einzeln && (
          <>
            <p className={styles.leise}>
              Ablagen legt die App immer an. Ohne sie lassen sich keine Rechte vergeben.
            </p>
            {alle.length > 0 && (
              <section aria-label={`Für alle ${k.einheit.viele}`}>
                <h4 className={styles.unterkopf}>Für alle {k.einheit.viele}</h4>
                {zeilen(alle, '')}
              </section>
            )}
            {teile.map((x) => (
              <section key={x.id} aria-label={x.titel}>
                <h4 className={styles.unterkopf}>{x.titel}</h4>
                {zeilen(x.eigene, x.id)}
              </section>
            ))}
          </>
        )}
      </div>
    </>
  );
}

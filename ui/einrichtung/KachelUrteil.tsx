import { useState, type ReactNode } from 'react';
import type { Befund } from '@shared/ct/einrichtung';
import {
  auchIn,
  kachelUebersicht,
  type KachelAngabe,
  type KachelLage,
  type KachelStand,
  type KachelUebersicht,
} from '@shared/ct/einrichtungKacheln';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { KlickZeile } from '../bedienung/KlickZeile';
import { EinrichtungsKachel, KachelRaster } from './KachelRaster';
import { PunktZeile } from './PunktZeile';
import { StandZeichen, type Stand } from './StandZeichen';
import styles from './Einrichtung.module.scss';
import k from './Kacheln.module.scss';

const ZEICHEN: Record<KachelStand, Stand> = {
  fehlt: 'warn',
  vonHand: 'warn',
  nichtPruefbar: 'unklar',
  weggelassen: 'weggelassen',
  ok: 'ok',
};

/** Die Überschrift mit ihren Sätzen – in der Prüfliste und am Ende des Assistenten dieselbe. */
export function KachelKopf({
  uebersicht: u,
  knopf,
}: {
  uebersicht: KachelUebersicht;
  knopf?: ReactNode;
}) {
  return (
    <div className={k.urteil}>
      <StandZeichen stand={ZEICHEN[u.stand]} />
      <div className={k.urteilText}>
        <h3>{u.titel}</h3>
        {u.saetze.map((s) => (
          <p key={s}>{s}</p>
        ))}
      </div>
      {knopf}
    </div>
  );
}

/** Was unter dem Namen steht: der Stand in Worten, nie nur das Zeichen. */
function unterzeile(x: KachelLage): string {
  switch (x.stand) {
    case 'fehlt':
      return 'fehlt etwas';
    case 'vonHand':
      return 'von Hand';
    case 'nichtPruefbar':
      return 'nicht prüfbar';
    case 'weggelassen':
      return 'weggelassen';
    default:
      return x.weggelassen ? `${x.weggelassen} weggelassen` : (x.unter ?? 'in Ordnung');
  }
}

/**
 * **Die Prüfliste als Kacheln**: das Urteil, darunter je Einheit eine Kachel. Stehen alle gleich da, genügt das Raster; sonst
 * stehen die mit einer Lücke oben als Zeile mit Grund und der Rest zusammengefasst darunter.
 */
export function KachelUrteil({
  kacheln: angabe,
  befunde,
  ablagen,
  knopf,
}: {
  kacheln: KachelAngabe;
  befunde: readonly Befund[];
  ablagen: readonly KategorieAngabe[];
  knopf: ReactNode;
}) {
  const [offen, setOffen] = useState<string | null>(null);
  const u = kachelUebersicht(angabe, befunde);
  const wechsel = (id: string) => setOffen((alt) => (alt === id ? null : id));
  const punkte = (x: KachelLage) => (
    <section className={styles.karte} aria-label={x.titel}>
      {x.befunde.map((b) => {
        const auch = auchIn(angabe, b.punkt.id, x.id);
        return (
          <PunktZeile
            key={b.punkt.id}
            befund={b}
            ablagen={ablagen}
            zusatz={auch.length ? `gilt auch für „${auch.join('“ und „')}“` : undefined}
          />
        );
      })}
    </section>
  );
  const raster = (liste: readonly KachelLage[]) => (
    <KachelRaster>
      {liste.map((x) => (
        <EinrichtungsKachel
          key={x.id}
          zeichen={<StandZeichen stand={ZEICHEN[x.stand]} />}
          titel={x.titel}
          unter={unterzeile(x)}
          offen={offen === x.id}
          onClick={() => wechsel(x.id)}
          inhalt={punkte(x)}
        />
      ))}
    </KachelRaster>
  );
  const bereit = u.kacheln.filter((x) => x.stand === 'ok');
  const auffaellig = u.kacheln.filter((x) => x.stand !== 'ok');
  const bereitAuf = offen !== null && (offen === 'bereit' || bereit.some((x) => x.id === offen));
  return (
    <>
      <KachelKopf uebersicht={u} knopf={knopf} />
      {u.einheitlich ? (
        raster(u.kacheln)
      ) : (
        <div className={styles.karte}>
          {auffaellig.map((x) => (
            <div key={x.id} className={styles.punkt}>
              <KlickZeile
                className={styles.zeile}
                pfeil={offen === x.id ? 'auf' : 'zu'}
                ariaExpanded={offen === x.id}
                onClick={() => wechsel(x.id)}
              >
                <StandZeichen stand={ZEICHEN[x.stand]} />
                <span className={styles.wahlText}>
                  <b>{x.titel}</b>
                  <small>
                    {x.luecken.length
                      ? x.luecken.join(' ')
                      : x.stand === 'nichtPruefbar'
                        ? 'nicht prüfbar: Ob hier etwas fehlt, ist offen.'
                        : unterzeile(x)}
                  </small>
                </span>
              </KlickZeile>
              {offen === x.id && punkte(x)}
            </div>
          ))}
          {bereit.length > 0 && (
            <div className={styles.punkt}>
              <KlickZeile
                className={styles.zeile}
                pfeil={bereitAuf ? 'auf' : 'zu'}
                ariaExpanded={bereitAuf}
                onClick={() => setOffen(bereitAuf ? null : 'bereit')}
              >
                <StandZeichen stand="ok" />
                <span className={styles.wahlText}>
                  <b>
                    {bereit.length}{' '}
                    {bereit.length === 1
                      ? `${angabe.einheit.eine} ist bereit`
                      : `${angabe.einheit.viele} sind bereit`}
                  </b>
                  <small>{bereit.map((x) => x.titel).join(', ')}</small>
                </span>
              </KlickZeile>
              {bereitAuf && raster(bereit)}
            </div>
          )}
        </div>
      )}
    </>
  );
}

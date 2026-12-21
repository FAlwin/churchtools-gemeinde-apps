import { useState, type ReactNode } from 'react';
import { tagKurz } from '@shared/ct/datum';
import { kontoText, restText } from '@shared/ct/liveAgenda';
import type { DauerLauf, DauerZeile } from '@shared/ct/liveRueckblick';
import type { PlanSpalte } from '@shared/dienstplan/plan';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { Sheet } from '@ui/fenster/Sheet';
import { Icon } from '@ui/icons/icons';
import { useAblaufDauer } from './useAblaufDauer';
import aw from './Auswertung.module.scss';
import styles from './AblaufDauer.module.scss';

type Feld = 'name' | 'sek' | 'anzahl';

const mal = (n: number) => `${n}×`;

/** „1× deutlich länger“ / „2× deutlich kürzer“ – nur was vorkommt. */
function Auffaellig({ z }: { z: DauerZeile }) {
  if (z.laenger === 0 && z.kuerzer === 0) return null;
  return (
    <span className={aw.etiketten}>
      {z.laenger > 0 && <Etikett ton="rot">{mal(z.laenger)} deutlich länger</Etikett>}
      {z.kuerzer > 0 && <Etikett ton="blau">{mal(z.kuerzer)} deutlich kürzer</Etikett>}
    </span>
  );
}

/** Kürzester bis längster Lauf als Balken, der Strich ist der Ø – je Zeile im eigenen Maßstab (die Spanne zählt, nicht die Länge). */
function Spanne({ z }: { z: DauerZeile }) {
  const max = z.laengster.sek * 1.08 || 1;
  const anteil = (sek: number) => `${((sek / max) * 100).toFixed(1)}%`;
  return (
    <span className={styles.spanne} aria-hidden="true">
      <i
        style={{
          left: anteil(z.kuerzester.sek),
          width: anteil(z.laengster.sek - z.kuerzester.sek),
        }}
      />
      <b style={{ left: anteil(z.sek) }} />
    </span>
  );
}

const vonBis = (z: DauerZeile) => `${restText(z.kuerzester.sek)} – ${restText(z.laengster.sek)}`;

/**
 * **„Dauer der Ablaufpunkte“** (Alwin 21.12.2026, Entwurf `dauer-ablaufpunkte.html`): in Planen › Auswertung über den Unterreiter
 * „Dauer der Ablaufpunkte“. Je Punkt-Titel und je Lied (dazu „Alle Lieder“): Ø, kürzester und längster Lauf, wie oft, auffällige Läufe; eine Zeile
 * antippen zeigt jeden Lauf mit Termin. Gerechnet wird in `shared/ct/liveRueckblick.ts` (`dauerUebersicht`) aus den Live-Verläufen
 * der Termine im Zeitraum der Auswertung.
 */
export function AblaufDauer({
  spalten,
  handy,
  titel,
  onTermin,
  onLetzteMonate,
}: {
  spalten: readonly PlanSpalte[];
  handy: boolean;
  /** Überschrift über der Karte – ohne steht die Karte direkt unter den Unterreitern der Auswertung. */
  titel?: ReactNode;
  onTermin?: (id: number) => void;
  /** Auf „Letzte 3 Monate“ wechseln – nur, solange der Zeitraum ein anderer ist. */
  onLetzteMonate?: () => void;
}) {
  const d = useAblaufDauer(spalten.map((s) => s.id));
  const [sortiert, setSortiert] = useState<{ feld: Feld; umgekehrt: boolean }>({
    feld: 'sek',
    umgekehrt: false,
  });
  const [offen, setOffen] = useState<string | null>(null);
  const u = d.uebersicht;

  const sortieren = (zeilen: readonly DauerZeile[]) => {
    const f = sortiert.feld;
    const s = [...zeilen].sort((a, b) =>
      f === 'name'
        ? a.name.localeCompare(b.name, 'de')
        : f === 'anzahl'
          ? b.anzahl - a.anzahl || b.sek - a.sek
          : b.sek - a.sek,
    );
    return sortiert.umgekehrt ? s.reverse() : s;
  };
  const spaltenKopf = (feld: Feld, text: string, zahl = false) => {
    const an = sortiert.feld === feld;
    const auf = (feld === 'name') !== sortiert.umgekehrt;
    return (
      <th
        scope="col"
        className={zahl ? styles.zahl : undefined}
        aria-sort={an ? (auf ? 'ascending' : 'descending') : 'none'}
      >
        <TextKnopf
          kompakt
          onClick={() => setSortiert({ feld, umgekehrt: an && !sortiert.umgekehrt })}
        >
          {text}
          {an && <Icon name={auf ? 'chev-up' : 'chev-down'} size={12} />}
        </TextKnopf>
      </th>
    );
  };

  const tabelle = (zeilen: readonly DauerZeile[], name: string, oben?: DauerZeile | null) => (
    <div className={aw.rollen}>
      <table className={aw.tabelle} aria-label={name}>
        <thead>
          <tr>
            {spaltenKopf('name', oben ? 'Lied' : 'Punkt')}
            {spaltenKopf('sek', 'Ø', true)}
            <th scope="col">kürzester – längster</th>
            {spaltenKopf('anzahl', 'Anzahl', true)}
            <th scope="col">Auffällig</th>
          </tr>
        </thead>
        <tbody>
          {[...(oben ? [oben] : []), ...sortieren(zeilen)].map((z) => (
            <tr
              key={z.schluessel}
              className={z === oben ? styles.summe : undefined}
              onClick={() => setOffen(z.schluessel)}
            >
              <th scope="row">
                <TextKnopf kompakt onClick={() => setOffen(z.schluessel)}>
                  {z.name}
                </TextKnopf>
              </th>
              <td className={styles.zahl}>
                <b>{restText(z.sek)}</b>
              </td>
              <td>
                <Spanne z={z} />
                <small className={aw.leise}>{vonBis(z)}</small>
              </td>
              <td className={styles.zahl}>{mal(z.anzahl)}</td>
              <td>
                <Auffaellig z={z} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const liste = (zeilen: readonly DauerZeile[], oben?: DauerZeile | null) => (
    <ul className={aw.liste}>
      {[...(oben ? [oben] : []), ...sortieren(zeilen)].map((z) => (
        <li key={z.schluessel}>
          <KlickZeile className={aw.zeile} onClick={() => setOffen(z.schluessel)}>
            <span className={aw.zeileInhalt}>
              <span className={aw.oben}>
                <b>{z.name}</b>
                <b className={styles.zahl}>Ø {restText(z.sek)}</b>
              </span>
              <small className={aw.leise}>
                {mal(z.anzahl)} gelaufen · {vonBis(z)}
              </small>
              <Auffaellig z={z} />
            </span>
          </KlickZeile>
        </li>
      ))}
    </ul>
  );
  const zeigen = (zeilen: readonly DauerZeile[], name: string, oben?: DauerZeile | null) =>
    handy ? liste(zeilen, oben) : tabelle(zeilen, name, oben);

  const hinweise: ReactNode[] = u
    ? [
        ...(u.ohneEnde > 0
          ? [
              u.ohneEnde === 1
                ? '1 Termin ohne „Ende“ zählt nicht.'
                : `${u.ohneEnde} Termine ohne „Ende“ zählen nicht.`,
            ]
          : []),
        ...(d.liederLaden ? ['Die Lieder älterer Termine werden nachgelesen …'] : []),
        ...(d.liederFehler > 0
          ? [
              <>
                {d.liederFehler === 1
                  ? 'Bei 1 Termin ließ sich der Ablauf nicht lesen'
                  : `Bei ${d.liederFehler} Terminen ließ sich der Ablauf nicht lesen`}
                , seine Lieder zählen nur bei „Alle Lieder“.{' '}
                <TextKnopf onClick={d.nochmal}>Nochmal versuchen</TextKnopf>
              </>,
            ]
          : !d.liederLaden && u.liedUnbekannt > 0
            ? [
                u.liedUnbekannt === 1
                  ? 'Bei 1 Lied ist nicht bekannt, welches lief – es zählt nur bei „Alle Lieder“.'
                  : `Bei ${u.liedUnbekannt} Liedern ist nicht bekannt, welches lief – sie zählen nur bei „Alle Lieder“.`,
              ]
            : []),
      ]
    : [];

  const zeile = !u
    ? undefined
    : [...u.punkte, ...(u.alleLieder ? [u.alleLieder] : []), ...u.lieder].find(
        (z) => z.schluessel === offen,
      );
  const leer = u && u.termine === 0;

  return (
    <>
      {titel && <div className={aw.titel}>{titel}</div>}
      {d.fehler && <FehlerKasten fehler={d.fehler} onNochmal={d.neuLesen} />}
      {!u ? (
        !d.fehler && (
          <section className={aw.karte}>
            <p className={aw.leer}>Live-Verläufe werden geladen …</p>
          </section>
        )
      ) : leer ? (
        <section className={aw.karte}>
          <p className={aw.leer}>
            In diesem Zeitraum ist noch kein Termin live mit „Ende“ abgeschlossen worden.{' '}
            {onLetzteMonate && (
              <TextKnopf onClick={onLetzteMonate}>Letzte 3 Monate zeigen</TextKnopf>
            )}
          </p>
          {hinweise.length > 0 && (
            <div className={aw.hinweise} role="status">
              {hinweise.map((h, i) => (
                <p key={i}>{h}</p>
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <section className={aw.karte} aria-label="Dauer der Ablaufpunkte">
            <p className={aw.kurz}>
              <span>
                <b>{u.termine}</b> {u.termine === 1 ? 'Termin' : 'Termine'} mit Live-Verlauf
              </span>
              <span>
                <b>{u.punkte.length}</b> {u.punkte.length === 1 ? 'Punkt' : 'Punkte'}
              </span>
              <span>
                <b>{u.lieder.length}</b> {u.lieder.length === 1 ? 'Lied' : 'Lieder'}
              </span>
            </p>
            {hinweise.length > 0 && (
              <div className={aw.hinweise} role="status">
                {hinweise.map((h, i) => (
                  <p key={i}>{h}</p>
                ))}
              </div>
            )}
            {u.punkte.length === 0 ? (
              <p className={aw.leer}>Noch kein Punkt gemessen.</p>
            ) : (
              zeigen(u.punkte, 'Dauer je Punkt')
            )}
          </section>
          <h3 className={styles.abschnitt}>
            Lieder <small className={aw.leise}>zusammen und einzeln</small>
          </h3>
          <section className={aw.karte} aria-label="Dauer der Lieder">
            {u.alleLieder ? (
              zeigen(u.lieder, 'Dauer je Lied', u.alleLieder)
            ) : (
              <p className={aw.leer}>Noch kein Lied gemessen.</p>
            )}
          </section>
        </>
      )}
      {zeile && (
        <DauerFenster
          z={zeile}
          spalten={spalten}
          onTermin={onTermin}
          onClose={() => setOffen(null)}
        />
      )}
    </>
  );
}

/** Eine Zeile Termin für Termin: Dauer, Abstand zum Ø, auffällig – das Datum öffnet den Termin mit seinem Rückblick. */
function DauerFenster({
  z,
  spalten,
  onTermin,
  onClose,
}: {
  z: DauerZeile;
  spalten: readonly PlanSpalte[];
  onTermin?: (id: number) => void;
  onClose: () => void;
}) {
  const termin = (l: DauerLauf) => {
    const s = spalten.find((x) => x.id === l.terminId);
    const text = s ? `${tagKurz(s.tag)} · ${s.name}` : `Termin ${l.terminId}`;
    return onTermin ? (
      <TextKnopf kompakt onClick={() => onTermin(l.terminId)}>
        {text}
      </TextKnopf>
    ) : (
      <b>{text}</b>
    );
  };
  return (
    <Sheet title={z.name} onClose={onClose} knoepfe={null} mittel>
      <div className={aw.fenster}>
        <p className={aw.kurz}>
          <span>
            <b>{restText(z.sek)}</b> Ø
          </span>
          <span>
            <b>{restText(z.kuerzester.sek)}</b> kürzester
          </span>
          <span>
            <b>{restText(z.laengster.sek)}</b> längster
          </span>
          <span>
            <b>{mal(z.anzahl)}</b> gelaufen
          </span>
        </p>
        <ul className={styles.laeufe}>
          {z.laeufe.map((l) => (
            <li
              key={`${l.terminId}:${l.punktId}`}
              className={l.ausgenommen ? styles.grau : undefined}
            >
              <span>
                {termin(l)}
                {z.schluessel === 'lied' && l.liedName && (
                  <small className={aw.leise}>{l.liedName}</small>
                )}
                {l.ausgenommen && <small className={aw.leise}>nicht im Schnitt</small>}
              </span>
              <span>
                {l.auffaellig === 'laenger' && <Etikett ton="rot">deutlich länger</Etikett>}
                {l.auffaellig === 'kuerzer' && <Etikett ton="blau">deutlich kürzer</Etikett>}
              </span>
              <span className={styles.zahl}>
                <b>{restText(l.sek)}</b>
                <small className={aw.leise}>
                  {l.ausgenommen ? '–' : `${kontoText(l.sek - z.sek)} zum Ø`}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}

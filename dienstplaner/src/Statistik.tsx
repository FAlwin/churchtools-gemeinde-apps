import { useState } from 'react';
import { MONATE, MONATE_KURZ, tagKurz } from '@shared/ct/datum';
import type {
  DienstPlaetze,
  MonatPlaetze,
  Statistik as StatistikDaten,
  VerteilungStufe,
} from '@shared/dienstplan/statistik';
import type { EngeTermine, Rueckmeldungen } from '@shared/dienstplan/statistikTermine';
import { SaeulenReihe } from '@ui/bedienung/SaeulenReihe';
import { VerfuegbarBalken } from './AuswertungTeile';
// Die Farben von Ja, Vielleicht, Nein und „keine Antwort“ stehen nur einmal da: in der Auswertung (Liste und Karte teilen sie).
import farben from './Auswertung.module.scss';
import styles from './Statistik.module.scss';

const plural = (n: number, eins: string, mehr: string) => `${n} ${n === 1 ? eins : mehr}`;
const prozent = (teil: number, ganz: number) => (ganz > 0 ? Math.round((teil / ganz) * 100) : 0);

/** „Dezember“, bei vielen Monaten (über ein Jahr) „Dezember 2026“. */
const monatName = (m: MonatPlaetze, mitJahr: boolean) =>
  `${MONATE[Number(m.monat.slice(5)) - 1]}${mitJahr ? ` ${m.monat.slice(0, 4)}` : ''}`;
/** „ab 16.“, „bis 16.“, „vom 5. bis 20.“ – nur, wo der Zeitraum den Monat anschneidet. */
const randText = (m: MonatPlaetze) =>
  m.abTag && m.bisTag
    ? `vom ${m.abTag}. bis ${m.bisTag}.`
    : m.abTag
      ? `ab ${m.abTag}.`
      : m.bisTag
        ? `bis ${m.bisTag}.`
        : '';

/** „Dezember 2026 (ab 16.)“ – der Monat, wie er in der Auswahl und beim Vorlesen heißt. */
const monatMitRand = (m: MonatPlaetze, mitJahr: boolean) =>
  `${monatName(m, mitJahr)}${m.abTag || m.bisTag ? ` (${randText(m)})` : ''}`;

function Legende({ punkte }: { punkte: { art: string; text: string; klasse?: string }[] }) {
  return (
    <ul className={styles.legende} aria-label="Legende">
      {punkte.map((p) => (
        <li key={p.art}>
          <i className={p.klasse ?? styles[p.art]} /> {p.text}
        </li>
      ))}
    </ul>
  );
}

/** Besetzt und „frei“ in der Sprache des Zeitraums: leer geblieben, wo er vorbei ist. */
const freiWort = (s: StatistikDaten) =>
  s.rueckblick ? 'leer geblieben' : s.gemischt ? 'frei oder leer geblieben' : 'frei';

function MonatsKarte({ s }: { s: StatistikDaten }) {
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const viele = s.monate.length > 7;
  // Über ein Jahr hinweg steht das Jahr dabei – sonst wäre der zweite Januar vom ersten nicht zu unterscheiden.
  const mitJahr = new Set(s.monate.map((m) => m.monat.slice(0, 4))).size > 1;
  const gesamt = s.plaetze.besetzt + s.plaetze.frei;
  const wahl = s.monate.find((m) => m.monat === gewaehlt);
  const raender = s.monate
    .filter((m) => m.abTag || m.bisTag)
    .map((m) => `${monatName(m, mitJahr)} ${randText(m)}`);
  const freiText = freiWort(s);
  return (
    <section className={styles.k} aria-labelledby="stat-monat">
      <h3 id="stat-monat">Plätze je Monat</h3>
      {gesamt === 0 ? (
        <p className={styles.kz}>In diesem Zeitraum gibt es hier keine Plätze.</p>
      ) : (
        <>
          <p className={styles.kz}>
            <b>{prozent(s.plaetze.besetzt, gesamt)} %</b> besetzt, {s.plaetze.besetzt} von {gesamt}
          </p>
          <SaeulenReihe
            titel="Plätze je Monat"
            eng={viele}
            anteil
            gewaehlt={gewaehlt}
            onWahl={setGewaehlt}
            spalten={s.monate.map((m) => ({
              schluessel: m.monat,
              zahl: m.frei,
              // Über der Säule: wie viele Plätze offen sind – ausgeschrieben, solange Platz ist; bei vielen Monaten nur die Zahl.
              zahlText:
                m.besetzt + m.frei === 0
                  ? '–'
                  : viele
                    ? String(m.frei)
                    : m.frei === 0
                      ? 'voll'
                      : `${m.frei} ${s.rueckblick ? 'leer' : 'frei'}`,
              warnung: m.frei > m.besetzt,
              teile: [
                { art: 'besetzt', wert: m.besetzt },
                { art: 'frei', wert: m.frei },
              ],
              ansage: `${monatMitRand(m, mitJahr)}: ${m.besetzt} besetzt, ${m.frei} ${freiText}`,
              beschriftung: (
                <>
                  {MONATE_KURZ[Number(m.monat.slice(5)) - 1]}
                  {viele && (
                    <small>
                      {m.monat.endsWith('-01') || m === s.monate[0]
                        ? `’${m.monat.slice(2, 4)}`
                        : ' '}
                    </small>
                  )}
                </>
              ),
            }))}
          />
          <Legende
            punkte={[
              { art: 'besetzt', text: 'Besetzt' },
              {
                art: 'rest',
                text: `${freiText[0].toUpperCase()}${freiText.slice(1)} (Zahl darüber)`,
              },
            ]}
          />
          <p className={styles.ablese} aria-live="polite">
            {wahl ? (
              <>
                <b>{monatMitRand(wahl, mitJahr)}:</b> {wahl.besetzt} besetzt
                {wahl.entwuerfeBesetzt > 0 && ` (${wahl.entwuerfeBesetzt} als Entwurf)`},{' '}
                {wahl.frei} {freiText}
                {wahl.entwuerfeFrei > 0 && ` (${wahl.entwuerfeFrei} durch einen Entwurf)`}
              </>
            ) : raender.length > 0 ? (
              `Angebrochene Monate: ${raender.join(', ').replace(/\.$/, '')}. Antippen zeigt den Monat genau.`
            ) : (
              'Antippen zeigt den Monat genau.'
            )}
          </p>
        </>
      )}
    </section>
  );
}

const stufeText = (x: VerteilungStufe) => (x.von === x.bis ? `${x.von}×` : `${x.von}–${x.bis}×`);

function VerteilungsKarte({
  s,
  alsTage,
  laedt,
  verborgen,
}: {
  s: StatistikDaten;
  alsTage: boolean;
  /** Die Mitglieder werden noch geladen. */
  laedt: boolean;
  /** Nicht alle Mitglieder sind sichtbar – wer nie dran ist, kann fehlen. */
  verborgen: boolean;
}) {
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const v = s.verteilung;
  const einsaetze = alsTage ? 'Diensttage' : 'Einsätze';
  const wahl = v?.stufen.find((x) => stufeText(x) === gewaehlt);
  return (
    <section className={styles.k} aria-labelledby="stat-verteilung">
      <h3 id="stat-verteilung">Wie ist es verteilt?</h3>
      {!v ? (
        <p className={styles.kz}>
          {laedt
            ? 'Die Mitglieder werden noch geladen …'
            : 'Ohne alle Mitglieder lässt sich nicht sagen, wer nie dran ist.'}
        </p>
      ) : v.personen === 0 ? (
        <p className={styles.kz}>In diesem Zeitraum ist noch niemand eingeteilt.</p>
      ) : (
        <>
          <p className={styles.kz}>
            {v.drittel ? (
              <>
                <b>{v.drittel.prozent} %</b> der {einsaetze} gehen an {v.drittel.personen} von{' '}
                {v.personen} {v.personen === 1 ? 'Person' : 'Personen'}
              </>
            ) : (
              <>
                <b>0</b> {einsaetze} bei {plural(v.personen, 'Person', 'Personen')}
              </>
            )}
          </p>
          <SaeulenReihe
            titel="Wie oft sind die Personen dran?"
            gewaehlt={gewaehlt}
            onWahl={setGewaehlt}
            spalten={v.stufen.map((x) => ({
              schluessel: stufeText(x),
              zahl: x.personen.length,
              teile: [{ art: x.von === 0 ? 'null' : 'besetzt', wert: x.personen.length }],
              ansage: `${stufeText(x)}: ${plural(x.personen.length, 'Person', 'Personen')}`,
              beschriftung: stufeText(x),
            }))}
          />
          <p className={styles.ablese} aria-live="polite">
            {wahl ? (
              <>
                <b>{stufeText(wahl)} dran:</b>{' '}
                {wahl.personen.map((p) => p.name).join(', ') || 'niemand'}
              </>
            ) : (
              'So viele Personen sind so oft dran. Antippen zeigt die Namen.'
            )}
          </p>
          {verborgen && (
            <p className={styles.fehlt}>
              Nicht alle Mitglieder sind für dich sichtbar – wer nie dran ist, kann fehlen.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function DienstKarte({
  s,
  ganz,
}: {
  s: StatistikDaten;
  /** Über die ganze Breite (im Rückblick, wo sie als Letzte steht). */
  ganz: boolean;
}) {
  const d = s.dienste;
  const gesamt = d.besetzt + d.frei;
  const breitester = Math.max(1, ...d.zeilen.map((z: DienstPlaetze) => z.besetzt + z.frei));
  const je = d.je === 'gruppe' ? 'Gruppe' : 'Dienst';
  return (
    <section
      className={`${styles.k}${ganz ? ` ${styles.ganz}` : ''}`}
      aria-labelledby="stat-dienste"
    >
      <h3 id="stat-dienste">
        {s.rueckblick ? 'Leer gebliebene Plätze' : 'Offene Plätze'} je {je}
      </h3>
      {d.zeilen.length === 0 ? (
        <p className={styles.kz}>In diesem Zeitraum gibt es hier keine Plätze.</p>
      ) : (
        <>
          <p className={styles.kz}>
            <b>{d.frei}</b> von {gesamt} {gesamt === 1 ? 'Platz' : 'Plätzen'}{' '}
            {s.rueckblick
              ? d.frei === 1
                ? 'blieb leer'
                : 'blieben leer'
              : d.frei === 1
                ? 'ist noch frei'
                : 'sind noch frei'}
          </p>
          <ul className={styles.dienste}>
            {d.zeilen.map((z) => (
              <li key={z.schluessel}>
                <span>{z.name}</span>
                <span
                  className={styles.leiste}
                  aria-hidden="true"
                  style={{ width: `${((z.besetzt + z.frei) / breitester) * 100}%` }}
                >
                  {z.besetzt > 0 && (
                    <i className={styles.besetzt} style={{ flexGrow: z.besetzt }} />
                  )}
                  {z.frei > 0 && <i className={styles.frei} style={{ flexGrow: z.frei }} />}
                </span>
                <span className={styles.wert}>
                  <b>{z.frei}</b> von {z.besetzt + z.frei}
                </span>
              </li>
            ))}
          </ul>
          <Legende
            punkte={[
              { art: 'besetzt', text: 'Besetzt' },
              { art: 'frei', text: s.rueckblick ? 'Leer geblieben' : 'Frei' },
            ]}
          />
        </>
      )}
    </section>
  );
}

/** „3 könnten“, „1 könnte“, „niemand könnte“ – `null`, wo sich das nicht verlässlich sagen lässt (dann steht nichts da). */
const koenntenText = (n: number | null, zusagen: boolean) =>
  n === null
    ? null
    : n === 0
      ? 'niemand könnte'
      : zusagen
        ? `${n} ${n === 1 ? 'könnte' : 'könnten'}`
        : `${n} nicht abwesend`;

function EngeKarte({ e }: { e: EngeTermine }) {
  return (
    <section className={styles.k} aria-labelledby="stat-enge">
      <h3 id="stat-enge">Enge Termine</h3>
      {e.zeilen.length === 0 ? (
        <p className={styles.kz}>Alle kommenden Termine sind besetzt.</p>
      ) : (
        <>
          <ul className={styles.termine}>
            {e.zeilen.map((z) => {
              const koennten = koenntenText(z.koennten, e.zusagen);
              return (
                <li key={z.tag}>
                  <span>
                    <b>{tagKurz(z.tag)}</b>
                    <small>
                      {z.dienste
                        .map((d) => (d.frei > 1 ? `${d.frei}× ${d.name}` : d.name))
                        .join(', ')}
                    </small>
                    {z.zuWenig.length > 0 && (
                      <small className={styles.zuwenig}>
                        Zu wenig Leute: {z.zuWenig.join(', ')}
                      </small>
                    )}
                  </span>
                  <span className={styles.rechts}>
                    <b>{z.frei} frei</b>
                    {koennten && <small>{koennten}</small>}
                  </span>
                </li>
              );
            })}
          </ul>
          {e.weitere > 0 && (
            <p className={styles.fehlt}>
              {plural(e.weitere, 'weiterer Termin', 'weitere Termine')} mit freien Plätzen
            </p>
          )}
        </>
      )}
    </section>
  );
}

function RueckKarte({ r }: { r: Rueckmeldungen }) {
  const { zahlen: z } = r;
  const gesamt = z.ja + z.vielleicht + z.nein + z.offen;
  const zusagen = r.art === 'zusagen';
  return (
    <section className={`${styles.k} ${styles.ganz}`} aria-labelledby="stat-rueck">
      <h3 id="stat-rueck">{zusagen ? 'Rückmeldungen' : 'Abwesenheiten'}</h3>
      <p className={styles.kz}>
        {zusagen ? (
          <>
            <b>
              {r.voll} von {r.personen}
            </b>{' '}
            haben alles beantwortet, {prozent(z.ja + z.vielleicht, gesamt)} % Ja oder Vielleicht
          </>
        ) : (
          <>
            <b>{prozent(z.nein, gesamt)} %</b> abwesend, über alle Personen und kommenden Termine
          </>
        )}
      </p>
      <VerfuegbarBalken z={z} hoch />
      <Legende
        punkte={[
          ...(zusagen
            ? [
                { art: 'ja', text: `Ja (${z.ja})`, klasse: farben.ja },
                {
                  art: 'vielleicht',
                  text: `Vielleicht (${z.vielleicht})`,
                  klasse: farben.vielleicht,
                },
              ]
            : []),
          {
            art: 'nein',
            text: `${zusagen ? 'Nein oder abwesend' : 'Abwesend'} (${z.nein})`,
            klasse: farben.nein,
          },
          {
            art: 'offen',
            text: `${zusagen ? 'Keine Antwort' : 'Nicht abwesend'} (${z.offen})`,
            klasse: farben.offen,
          },
        ]}
      />
      {r.keine.length > 0 && (
        <p className={styles.fehlt}>
          <b>Noch nichts:</b> {r.keine.join(', ')}
        </p>
      )}
      {r.teilweise.length > 0 && (
        <p className={styles.fehlt}>
          <b>Teilweise:</b> {r.teilweise.map((p) => `${p.name} (${p.offen} offen)`).join(', ')}
        </p>
      )}
    </section>
  );
}

/**
 * **Die Statistik unter der Personenliste** (Z6-2b, Entwurf `z6-2-statistik.html`): Plätze je Monat, offene bzw. leer gebliebene
 * Plätze je Dienst oder Gruppe und die Verteilung. Vorausplanen und Rückblick sind gleich wichtig, deshalb wechselt die
 * Reihenfolge: kommende Termine zuerst die Lücken (offene Plätze, Enge Termine), dann Monate, Verteilung und
 * Rückmeldungen; im Rückblick zuerst der Verlauf – Enge Termine und Rückmeldungen fallen dort weg (Z6-2c), weil ChurchTools alte
 * Antworten nicht behält. Gerechnet wird in `shared/dienstplan/statistik.ts`, hier steht nur die Anzeige.
 */
export function Statistik({
  s,
  kommende,
  alsTage,
  personenLaden,
  mitgliederVerborgen,
}: {
  s: StatistikDaten;
  /** Wie viele kommende Termine im Zeitraum liegen – für den Satz „nur die N kommenden Termine“. */
  kommende: number;
  alsTage: boolean;
  personenLaden: boolean;
  mitgliederVerborgen: boolean;
}) {
  // Ohne einen einzigen Termin gibt es nichts zu zeigen – die Liste darüber sagt es schon.
  if (s.monate.length === 0) return null;
  const monat = <MonatsKarte key="monat" s={s} />;
  const verteilung = (
    <VerteilungsKarte
      key="verteilung"
      s={s}
      alsTage={alsTage}
      laedt={personenLaden}
      verborgen={mitgliederVerborgen}
    />
  );
  return (
    <section id="statistik" className={styles.statistik} aria-label="Statistik">
      <h2 className={styles.abschnitt}>
        Statistik
        {s.gemischt && (
          <small>
            Lücken und Rückmeldungen: nur{' '}
            {kommende === 1 ? 'der eine kommende Termin' : `die ${kommende} kommenden Termine`}
          </small>
        )}
      </h2>
      <div className={styles.gitter}>
        {s.rueckblick ? (
          <>
            {monat}
            {verteilung}
            <DienstKarte s={s} ganz />
          </>
        ) : (
          <>
            <DienstKarte s={s} ganz={false} />
            {s.enge && <EngeKarte e={s.enge} />}
            {monat}
            {verteilung}
            {s.rueckmeldungen && <RueckKarte r={s.rueckmeldungen} />}
          </>
        )}
      </div>
    </section>
  );
}

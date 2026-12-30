import { useState } from 'react';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import type { ImportEintrag } from '@shared/dienstplan/csvImport';
import {
  grundText,
  werUndWann,
  type Frage,
  type ImportWahl,
  type PruefAngaben,
  type Pruefung,
  type Wahl,
} from '@shared/dienstplan/csvImportPruefen';
import { CSV_ANTWORT } from '@shared/dienstplan/verfuegbarkeitCsv';
import { CsvImportGruende, CsvImportGruppe } from './CsvImportGruppe';
import styles from './CsvImport.module.scss';

/** Mehr Fragen auf einmal überfordern – die übrigen kommen auf Wunsch. */
const FRAGEN_ZUERST = 5;

/** Schritt „Prüfen“ (Z4): der wichtigste Satz zuerst, dann Fragen, dann die Einzelheiten zum Aufklappen. */
export function CsvImportPruefen({
  pruefung,
  angaben,
  wahl,
  onWahl,
  zeitraum,
  abwesenheitenFehlen,
}: {
  pruefung: Pruefung;
  angaben: PruefAngaben;
  wahl: ImportWahl;
  onWahl: (neu: ImportWahl) => void;
  zeitraum: string;
  abwesenheitenFehlen: boolean;
}) {
  const [alleFragen, setAlleFragen] = useState(false);
  const { eintraege, leer, fragen, ignorierteSpalten } = pruefung;
  const von = <A extends ImportEintrag['art']>(art: A) =>
    eintraege.filter((e): e is ImportEintrag & { art: A } => e.art === art);
  const neu = von('neu');
  const aendert = von('aendert');
  const gleich = von('gleich');
  const nicht = von('nicht');
  const zahl = neu.length + aendert.length;
  const abwesend = [...neu, ...aendert].filter((e) => e.neu === 'nein').length;
  const ohneRecht = nicht.filter((e) => e.grund === 'kein-recht').length;
  const wer = (e: Parameters<typeof werUndWann>[0]) => werUndWann(e, angaben);

  const setze = (f: Frage, wert: string) => {
    const feld = f.art === 'name' ? 'namen' : 'termine';
    const je = new Map<string, Wahl>(wahl[feld]);
    if (wert === '') je.delete(f.id);
    else je.set(f.id, wert === 'weg' ? 'weg' : Number(wert));
    onWahl({ ...wahl, [feld]: je });
  };
  const gezeigt = alleFragen ? fragen : fragen.slice(0, FRAGEN_ZUERST);

  return (
    <>
      <div>
        <h2>
          {eintraege.length === 0
            ? 'In der Datei stehen keine Antworten.'
            : `${zahl} ${zahl === 1 ? 'Antwort wird' : 'Antworten werden'} übernommen${nicht.length ? `, ${nicht.length} nicht` : ''}.`}
        </h2>
        <p className={styles.leise}>
          {abwesend > 0 && (
            <>
              {abwesend}× „Kann nicht“ wird als <b>Abwesenheit in ChurchTools</b> eingetragen.{' '}
            </>
          )}
          {leer.length === 0 && 'Leere Felder ändern nichts.'}
        </p>
      </div>
      {leer.length > 0 && (
        <p className={styles.hinweis}>
          {leer.length === 1 ? '1 Feld ist leer' : `${leer.length} Felder sind leer`}, obwohl dort
          etwas eingetragen ist. Das bleibt so: Leere Felder löschen nichts. Entfernen kann es die
          Person selbst unter „Verfügbarkeit“.
        </p>
      )}
      {ohneRecht > 0 && (
        <p className={styles.hinweis}>
          {ohneRecht} {ohneRecht === 1 ? 'Feld heißt' : 'Felder heißen'} „Kann nicht“. Das wäre eine
          Abwesenheit, und dafür fehlt dir das Recht.
        </p>
      )}
      {abwesenheitenFehlen && (
        <p className={styles.hinweis}>
          Du siehst nicht alle Abwesenheiten. Wer abwesend ist, kann hier unter „Neu“ stehen.
        </p>
      )}
      {ignorierteSpalten.length > 0 && (
        <p className={styles.leise}>Nicht gelesen: {ignorierteSpalten.join(', ')}</p>
      )}

      {fragen.length > 0 && (
        <div className={styles.karte}>
          {gezeigt.map((f) => (
            <label key={`${f.art}:${f.id}`} className={styles.frage}>
              <b>{f.text}</b>
              {f.nichtZuUnterscheiden && (
                <span className={styles.leise}>
                  {f.optionen.length > 0
                    ? 'Gleichnamige mit denselben Diensten fehlen in der Liste.'
                    : f.art === 'name'
                      ? 'Gleichnamige mit denselben Diensten lassen sich hier nicht unterscheiden. Sie müssen selbst antworten.'
                      : 'Termine mit gleichem Namen und gleicher Zeit lassen sich hier nicht unterscheiden.'}
                </span>
              )}
              {f.optionen.length > 0 && (
                <select
                  value={(f.art === 'name' ? wahl.namen : wahl.termine).get(f.id) ?? ''}
                  onChange={(e) => setze(f, e.target.value)}
                >
                  <option value="">Bitte wählen</option>
                  {f.optionen.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.text}
                    </option>
                  ))}
                  <option value="weg">Nicht übernehmen</option>
                </select>
              )}
            </label>
          ))}
          {gezeigt.length < fragen.length && (
            <div className={styles.frage}>
              <TextKnopf onClick={() => setAlleFragen(true)}>
                {`Alle ${fragen.length} Fragen zeigen`}
              </TextKnopf>
            </div>
          )}
        </div>
      )}

      {eintraege.length + leer.length > 0 && (
        <div className={styles.karte}>
          <CsvImportGruppe
            titel="Neu"
            klein="Bisher stand nichts da."
            zahl={neu.length}
            ton="gruen"
          >
            {() =>
              neu.map((e, i) => (
                <p key={i}>
                  {wer(e)}: <b>{CSV_ANTWORT[e.neu]}</b>
                </p>
              ))
            }
          </CsvImportGruppe>
          <CsvImportGruppe
            titel="Ändert sich"
            klein="Die alte Antwort wird ersetzt."
            zahl={aendert.length}
            ton="blau"
          >
            {() =>
              aendert.map((e, i) => (
                <p key={i}>
                  {wer(e)}: <s>{CSV_ANTWORT[e.alt]}</s> → <b>{CSV_ANTWORT[e.neu]}</b>
                </p>
              ))
            }
          </CsvImportGruppe>
          <CsvImportGruppe
            titel="Nicht übernehmbar"
            klein="Mit Grund."
            zahl={nicht.length}
            ton="rot"
          >
            {() => (
              <CsvImportGruende
                liste={nicht.map((e) => ({ ...grundText(e, pruefung, zeitraum), wer: wer(e) }))}
              />
            )}
          </CsvImportGruppe>
          <CsvImportGruppe
            titel="Leer in der Datei"
            klein="Bleibt, wie es ist."
            zahl={leer.length}
            ton="neutral"
          >
            {() =>
              leer.map((e, i) => (
                <p key={i}>
                  {wer(e)}: {CSV_ANTWORT[e.wert]}
                </p>
              ))
            }
          </CsvImportGruppe>
          <CsvImportGruppe
            titel="Schon so"
            klein="Nichts zu tun."
            zahl={gleich.length}
            ton="neutral"
          >
            {() =>
              gleich.map((e, i) => (
                <p key={i}>
                  {wer(e)}: {CSV_ANTWORT[e.wert]}
                </p>
              ))
            }
          </CsvImportGruppe>
        </div>
      )}
    </>
  );
}

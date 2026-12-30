import { useState } from 'react';
import { MehrfachWahl } from '@ui/bedienung/MehrfachWahl';
import { Segment } from '@ui/bedienung/Segment';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import type { CsvDatei } from './csvImportDatei';
import type { SpaltenEntwurf } from './csvSpaltenEntwurf';
import styles from './CsvImport.module.scss';

const FELDER = [
  ['datum', 'Datum steht in', true],
  ['uhrzeit', 'Uhrzeit steht in', false],
  ['termin', 'Name des Termins steht in', false],
  ['antwort', 'Antwort steht in', true],
] as const;

/** Unter der Prüfung: welche Datei, wie gelesen – und „Spalten ändern“. Nicht erkannt: gleich offen. */
export function CsvImportSpalten({
  datei,
  spalten: s,
  erkannt,
  onAendern,
}: {
  datei: CsvDatei;
  spalten: SpaltenEntwurf;
  erkannt: boolean;
  onAendern: (neu: SpaltenEntwurf) => void;
}) {
  const [auf, setAuf] = useState(!erkannt);
  const offen = auf || !erkannt;
  const namen = datei.kopf.map((k, i) => k.trim() || `Spalte ${i + 1}`);
  const auswahl = (
    text: string,
    wert: number | null,
    pflicht: boolean,
    setze: (i: number | null) => void,
  ) => (
    <label key={text} className={styles.feld}>
      {text}
      <select
        value={wert ?? ''}
        onChange={(e) => setze(e.target.value === '' ? null : Number(e.target.value))}
      >
        <option value="">{pflicht ? 'Bitte wählen' : 'Steht nicht in der Datei'}</option>
        {namen.map((n, i) => (
          <option key={i} value={i}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {!erkannt && (
        <p className={styles.hinweis}>
          Sag noch, was in welcher Spalte steht. Jede Spalte zählt nur einmal.
        </p>
      )}
      <p className={styles.leise}>
        {datei.name} ·{' '}
        {s.form === 'jeTermin' ? 'eine Spalte je Termin' : 'eine Zeile je Person und Termin'}
        {erkannt && (
          <>
            {' · '}
            <TextKnopf ariaExpanded={offen} onClick={() => setAuf(!auf)}>
              Spalten ändern
            </TextKnopf>
          </>
        )}
      </p>
      {offen && (
        <div className={`${styles.karte} ${styles.spalten}`}>
          <Segment<SpaltenEntwurf['form']>
            className={styles.form}
            ariaLabel="Form"
            value={s.form}
            options={[
              { value: 'jeTermin', label: 'Eine Spalte je Termin' },
              { value: 'jeZeile', label: 'Eine Zeile je Person und Termin' },
            ]}
            onChange={(form) => onAendern({ ...s, form })}
          />
          {auswahl('Name steht in', s.name, true, (name) => onAendern({ ...s, name }))}
          {s.form === 'jeTermin' ? (
            <div className={styles.feld}>
              Termine stehen in
              <MehrfachWahl<number>
                titel="Spalten mit Terminen"
                platzhalter="Bitte wählen"
                feldKlasse={styles.mehrfach}
                gruppen={[
                  {
                    titel: '',
                    optionen: namen.flatMap((text, wert) =>
                      wert === s.name ? [] : [{ wert, text }],
                    ),
                  },
                ]}
                gewaehlt={new Set(s.termine.filter((i) => i !== s.name))}
                onUmschalten={(i) =>
                  onAendern({
                    ...s,
                    termine: s.termine.includes(i)
                      ? s.termine.filter((x) => x !== i)
                      : [...s.termine, i].sort((a, b) => a - b),
                  })
                }
              />
            </div>
          ) : (
            FELDER.map(([feld, text, pflicht]) =>
              auswahl(text, s[feld], pflicht, (i) => onAendern({ ...s, [feld]: i })),
            )
          )}
        </div>
      )}
    </>
  );
}

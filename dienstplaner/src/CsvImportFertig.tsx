import type { ImportErgebnis, SchreibGrund } from '@shared/dienstplan/csvImportSchreiben';
import { CSV_ANTWORT } from '@shared/dienstplan/verfuegbarkeitCsv';
import { CsvImportGruende, CsvImportGruppe } from './CsvImportGruppe';
import { grundSatz } from './ladeVerfuegbarkeit';
import styles from './CsvImport.module.scss';

/** Was geschrieben wurde; `wer` je Ergebnis („Anna Beispiel, So, 03.01. …“), festgehalten vor dem Schreiben. */
export interface CsvImportAusgang {
  ergebnis: ImportErgebnis[];
  wer: string[];
  /** So viele Felder fielen schon in der Prüfung heraus. */
  vorherNicht: number;
}

const NOCHMAL = 'Lies die Datei noch einmal ein. Was schon da ist, bleibt, wie es ist.';

function schreibText(e: ImportErgebnis & { ok: false }): { text: string; tipp?: string } {
  const g: SchreibGrund = e.grund;
  switch (g) {
    case 'geaendert':
      return {
        text: 'Die Antwort wurde inzwischen geändert und bleibt stehen',
        tipp: 'Lies die Datei noch einmal ein, dann siehst du den neuen Stand.',
      };
    case 'unklar':
      return {
        text: 'ChurchTools hat die Abwesenheit nicht bestätigt',
        tipp: 'Sieh in ChurchTools nach, ob sie da ist.',
      };
    case 'grund-fehlt':
      return { text: 'Die Gründe für Abwesenheiten waren nicht lesbar', tipp: NOCHMAL };
    case 'abgebrochen':
      return {
        text: 'Nicht mehr versucht, weil du bei ChurchTools abgemeldet wurdest',
        tipp: `Lade die Seite neu. ${NOCHMAL}`,
      };
    case 'angehalten':
      return { text: 'Nicht mehr versucht, weil du angehalten hast', tipp: NOCHMAL };
    case 'kein-recht':
      return {
        text:
          e.auftrag.neu === 'nein'
            ? 'ChurchTools erlaubt dir nicht, diese Abwesenheit einzutragen'
            : 'ChurchTools erlaubt dir nicht, alle Antworten dieser Person zu lesen oder zu ändern',
      };
    default:
      return e.teilweise
        ? {
            text: 'Nur für einen Teil der Dienstgruppen dieser Person gespeichert',
            tipp: NOCHMAL,
          }
        : { text: grundSatz(g).replace(/\.$/, '') };
  }
}

/** Schritt „Fertig“ (Z4): was ankam, was nicht und warum. */
export function CsvImportFertig({ ergebnis, wer, vorherNicht }: CsvImportAusgang) {
  const alle = ergebnis.map((e, i) => ({ e, wer: wer[i] }));
  const da = alle.filter((x) => x.e.ok);
  const nicht = alle.flatMap(({ e, wer: w }) => (e.ok ? [] : [{ ...schreibText(e), wer: w }]));
  const abwesend = da.filter((x) => x.e.auftrag.neu === 'nein').length;
  const alteBleibt = da.filter((x) => x.e.ok && x.e.alteAntwortBleibt);
  return (
    <>
      <div role="status">
        <h2>
          {da.length} {da.length === 1 ? 'Antwort' : 'Antworten'} übernommen
          {nicht.length > 0 && `, ${nicht.length} nicht`}.
        </h2>
        {da.length > 0 && (
          <p className={styles.leise}>
            Alles davon nachgelesen.
            {abwesend > 0 &&
              ` ${abwesend} ${abwesend === 1 ? 'Abwesenheit steht' : 'Abwesenheiten stehen'} in ChurchTools.`}
          </p>
        )}
      </div>
      {alteBleibt.length > 0 && (
        <p className={styles.hinweis}>
          Das alte Ja oder Vielleicht ließ sich nicht entfernen. Die Abwesenheit gilt trotzdem:{' '}
          {alteBleibt.map((x) => x.wer).join(' · ')}
        </p>
      )}
      <div className={styles.karte}>
        <CsvImportGruppe titel="Nicht übernommen" klein="Mit Grund." zahl={nicht.length} ton="rot">
          {() => <CsvImportGruende liste={nicht} />}
        </CsvImportGruppe>
        <CsvImportGruppe titel="Übernommen" klein="Steht so da." zahl={da.length} ton="gruen">
          {() =>
            da.map((x, i) => (
              <p key={i}>
                {x.wer}: <b>{CSV_ANTWORT[x.e.auftrag.neu]}</b>
              </p>
            ))
          }
        </CsvImportGruppe>
      </div>
      {vorherNicht > 0 && (
        <p className={styles.leise}>
          {vorherNicht} weitere {vorherNicht === 1 ? 'fiel' : 'fielen'} schon in der Prüfung heraus.
        </p>
      )}
    </>
  );
}

import type { PersonenWahl } from '@shared/anmeldung/einteilung';
import {
  istMitarbeiter,
  mitarbeiterVorgabe,
  vorgeschlagen,
  type MitarbeiterFrage,
} from '@shared/anmeldung/einteilungMitarbeiter';
import { aufzaehlung } from '@shared/anmeldung/einteilungSicht';
import type { GeladenePerson } from './einteilungLaden';
import { FRAGE_FEHLT } from './einteilungTexte';
import styles from './EinteilungFenster.module.scss';

/** Reiter „Personen“: woran man Mitarbeiter erkennt. */
export function MitarbeiterWaehlen({
  fragen,
  wahl,
  personen,
  onWahl,
}: {
  fragen: MitarbeiterFrage[];
  wahl: PersonenWahl['mitarbeiter'];
  personen: GeladenePerson[];
  onWahl: (wahl: PersonenWahl['mitarbeiter']) => void;
}) {
  const frage = fragen.find((f) => f.feld === wahl?.feld) ?? null;
  // Nur ein Angebot: An einer bestehenden Einteilung ändert sich nichts von selbst.
  const vorschlag = wahl ? null : mitarbeiterVorgabe(fragen);
  const zumVorschlag = fragen.find((f) => f.feld === vorschlag?.feld);
  const n = personen.filter((p) => istMitarbeiter(p, wahl)).length;
  const leitung = personen.filter((p) => p.inLeitung).length;
  return (
    <>
      <h3 className={styles.ueberschrift}>Wer ist Mitarbeiter?</h3>
      {fragen.length === 0 && !wahl ? (
        <p>
          Nur die Leitung. Sollen noch andere als Mitarbeiter zählen, fragt im Formular danach, zum
          Beispiel mit „Eine Antwort“: „Ich komme als …“. Danach könnt ihr die Antwort hier wählen.
        </p>
      ) : (
        <>
          <label className={styles.frage}>
            Die Leitung gehört immer dazu, außerdem wer so antwortet:
            <select
              className={styles.auswahl}
              aria-label="Frage im Formular"
              value={frage?.feld ?? ''}
              onChange={(e) => {
                const neu = fragen.find((f) => f.feld === Number(e.target.value));
                onWahl(neu ? { feld: neu.feld, antworten: vorgeschlagen(neu) } : null);
              }}
            >
              <option value="">Keine Frage, nur die Leitung</option>
              {fragen.map((f) => (
                <option key={f.feld} value={f.feld}>
                  {f.frage}
                </option>
              ))}
            </select>
          </label>
          {zumVorschlag && (
            <label className={styles.wahl}>
              <input type="checkbox" checked={false} onChange={() => onWahl(vorschlag)} />
              <span>
                Vorschlag: {zumVorschlag.frage}{' '}
                {aufzaehlung(
                  zumVorschlag.antworten
                    .filter((a) => vorschlag!.antworten.includes(a.id))
                    .map((a) => `„${a.name}“`),
                )}
              </span>
            </label>
          )}
          {wahl && !frage && <p role="alert">{FRAGE_FEHLT}</p>}
          {frage?.antworten.map((a) => {
            const an = wahl!.antworten.includes(a.id);
            return (
              <label key={a.id} className={styles.wahl}>
                <input
                  type="checkbox"
                  checked={an}
                  onChange={() =>
                    onWahl({
                      feld: frage.feld,
                      antworten: an
                        ? wahl!.antworten.filter((x) => x !== a.id)
                        : [...wahl!.antworten, a.id],
                    })
                  }
                />
                <span>{a.name}</span>
              </label>
            );
          })}
        </>
      )}
      <p role="status" className={styles.leise}>
        {n === 0
          ? 'Bisher ist niemand Mitarbeiter.'
          : `${n} Mitarbeiter${leitung ? `, davon ${leitung} aus der Leitung` : ''}.`}{' '}
        Alle anderen zählen als Teilnehmer.
      </p>
    </>
  );
}

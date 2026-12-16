import { tagKurz } from '@shared/ct/datum';
import type { AuswertungPerson, PersonTermin } from '@shared/dienstplan/auswertung';
import { Etikett } from '@ui/bedienung/Etikett';
import { Sheet } from '@ui/fenster/Sheet';
import { Schilder, VerfuegbarBalken } from './AuswertungTeile';
import { verfuegbarText, woandersText } from './auswertungTexte';
import styles from './Auswertung.module.scss';

/** Die Antwort an einem Termin – „keine Antwort“ nur, wo die Gruppe danach fragt. */
function Antwort({ t, zusagen }: { t: PersonTermin; zusagen: boolean }) {
  if (t.stufe === 'kannNicht') return <Etikett ton="rot">{t.grund ?? 'Nein'}</Etikett>;
  if (!zusagen || t.stufe === null) return null;
  if (t.stufe === 'ja') return <Etikett ton="gruen">Ja</Etikett>;
  if (t.stufe === 'vielleicht') return <Etikett>Vielleicht</Etikett>;
  return <small className={styles.leise}>keine Antwort</small>;
}

/** Eine Person in der „Auswertung“ (Z6): ihre Dienste und Antworten Termin für Termin – nur zum Ansehen. */
export function AuswertungFenster({
  p,
  zusagen,
  mitVerfuegbar,
  summe,
  onClose,
}: {
  p: AuswertungPerson;
  /** Die Gruppe fragt Ja/Vielleicht ab, und man darf es sehen. */
  zusagen: boolean;
  /** Abwesenheiten bzw. Antworten sind geladen und sichtbar. */
  mitVerfuegbar: boolean;
  /** „3 Einsätze“ bzw. „2 Diensttage“. */
  summe: string;
  onClose: () => void;
}) {
  const termine = p.termine.filter(
    (t) =>
      t.einsaetze.length > 0 ||
      (mitVerfuegbar && t.stufe !== null && (zusagen || t.stufe === 'kannNicht')),
  );
  return (
    <Sheet title={p.name} onClose={onClose} knoepfe={null} mittel>
      <div className={styles.fenster}>
        <p className={styles.name}>
          <Schilder p={p} />
          <span>
            {summe} im Zeitraum
            {p.entwuerfe > 0 && `, davon ${p.entwuerfe} als Entwurf`}
            {p.woanders.length > 0 && ` (${woandersText(p)})`}
          </span>
        </p>
        {mitVerfuegbar && p.zahlen && (
          <div>
            <VerfuegbarBalken z={p.zahlen} hoch />
            <small className={styles.leise}>{verfuegbarText(p.zahlen, zusagen)}</small>
          </div>
        )}
        {termine.length > 0 && (
          <ul className={styles.termine}>
            {termine.map((t) => (
              <li key={t.spalte.id}>
                <span>
                  <b>{tagKurz(t.spalte.tag)}</b> <small>{t.spalte.name}</small>
                </span>
                <span className={styles.etiketten}>
                  {t.einsaetze.map((e, i) => (
                    <Etikett key={i} ton="blau">
                      {e.gruppe === e.dienst ? e.dienst : `${e.gruppe}: ${e.dienst}`}
                      {e.entwurf ? ' · Entwurf' : e.zugesagt || p.gast ? '' : ' · angefragt'}
                    </Etikett>
                  ))}
                  {mitVerfuegbar && <Antwort t={t} zusagen={zusagen} />}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}

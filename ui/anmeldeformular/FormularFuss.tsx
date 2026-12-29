import { mailGueltig } from '@shared/anmeldung/formular';
import type { Ansicht } from './FormularRahmen';
import s from './AnmeldeFormular.module.scss';

/** **Die Fußzeile des Formulars** – wer veranstaltet und an wen Fragen gehen. */
export function FormularFuss({
  ansicht,
}: {
  ansicht: Pick<Ansicht, 'gemeinde' | 'einstellungen'>;
}) {
  const { kontakt } = ansicht.einstellungen;
  // Nicht „Antwort auf die Bestätigungsmail“: Die Mail von ChurchTools kommt von noreply (A6-4).
  return (
    <footer className={s.foot}>
      {ansicht.gemeinde ?? 'Veranstalter'}
      {mailGueltig(kontakt) && (
        <>
          {' · Fragen an '}
          <a href={`mailto:${kontakt}`}>{kontakt}</a>
        </>
      )}
    </footer>
  );
}

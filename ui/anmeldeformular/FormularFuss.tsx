import { mailGueltig } from '@shared/anmeldung/formular';
import { RECHTS_LINKS, linksFuer } from '@shared/anmeldung/rechtsLinks';
import type { Ansicht } from './FormularRahmen';
import s from './AnmeldeFormular.module.scss';

/**
 * **Die Fußzeile des Formulars** – wer veranstaltet, an wen Fragen gehen, Impressum und Datenschutzerklärung. Die EINE
 * Fußzeile für das öffentliche Formular, „Deine Anmeldung“ und „Anmelden“. Die Links öffnen einen neuen Tab, damit ein
 * halb ausgefülltes Formular stehen bleibt.
 */
export function FormularFuss({
  ansicht,
}: {
  ansicht: Pick<Ansicht, 'gemeinde' | 'einstellungen'>;
}) {
  const { kontakt } = ansicht.einstellungen;
  const links = linksFuer(ansicht.einstellungen);
  const da = RECHTS_LINKS.filter(([art]) => links[art]);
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
      {da.length > 0 && (
        <p className={s.fussLinks}>
          {da.map(([art, text]) => (
            <a key={art} href={links[art]} target="_blank" rel="noopener noreferrer">
              {text}
            </a>
          ))}
        </p>
      )}
    </footer>
  );
}

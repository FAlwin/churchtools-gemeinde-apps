import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { hatAnfrage } from '@shared/anmeldung/anfragen';
import { nachrueckText, type GrenzLage } from '@shared/anmeldung/begrenzung';
import { wartendeVon } from '@shared/anmeldung/bewegung';
import type { ListenAnmeldung, ListenPerson } from '@shared/anmeldung/liste';
import { ganzerName, kurz } from './anmeldungText';
import a from './AnmeldungenReiter.module.scss';
import v from './VeranstaltungSeite.module.scss';

/** Reiter „Warteliste“: frei, aber jemand wartet – mit „nachrücken lassen“ für alle, die Anmeldungen bearbeiten dürfen. */
export function WarteHinweis({
  grenze,
  wartend,
  naechste: { x, p },
  bearbeiten,
  onNachruecken,
}: {
  grenze: GrenzLage;
  wartend: number;
  naechste: { x: ListenAnmeldung; p: ListenPerson };
  bearbeiten: boolean;
  onNachruecken: (modus: { art: 'nach'; personId: number } | { art: 'familie' }) => void;
}) {
  const anfrage = hatAnfrage(x);
  const ausDerAnmeldung = wartendeVon(x).length;
  return (
    <p className={a.warteHinweis}>
      <span>
        <b>
          {nachrueckText(grenze) ?? 'Es ist Platz frei'} –{' '}
          {wartend === 1 ? '1 wartet' : `${wartend} warten`}.
        </b>{' '}
        ChurchTools lässt niemanden von selbst nachrücken.{' '}
        {grenze.voll
          ? `${ganzerName(p)} gehört zu einer Anmeldung, die schon einen Platz hat`
          : `Als Nächste wartet ${ganzerName(p)}`}
        {!grenze.voll && x.angemeldetAm && ` (seit ${kurz(x.angemeldetAm)})`}.
        {anfrage &&
          ' Aus dieser Anmeldung ist noch eine Anfrage offen – erst danach geht das Nachrücken.'}
      </span>
      {bearbeiten && !anfrage && (
        <span className={a.personAktionen}>
          <FensterKnopf
            art="hell"
            onClick={() => onNachruecken({ art: 'nach', personId: p.personId })}
          >
            {p.vor} nachrücken lassen
          </FensterKnopf>
          {ausDerAnmeldung > 1 && (
            <FensterKnopf art="hell" onClick={() => onNachruecken({ art: 'familie' })}>
              Alle {ausDerAnmeldung} nachrücken lassen
            </FensterKnopf>
          )}
        </span>
      )}
    </p>
  );
}

/** Mitarbeiter dürfen die Sperrzahl in ChurchTools nicht nachziehen (`jetztNachziehen`). */
export const FormularHinweis = () => (
  <p className={a.leerZeile}>
    Ob das Formular nach deinen Änderungen noch Anmeldungen annimmt, stellt sich erst um, wenn
    jemand aus der Leitung die Anmeldungen öffnet.
  </p>
);

/** Reiter „Abgesagt“ ohne Recht am Verlauf (`GeladenerStand.ohneVerlauf`). */
export const AbsagenFehlenHinweis = () => (
  <p className={a.leerZeile}>
    Hier fehlen Absagen: Wer ganz aus der Gruppe entfernt wurde, steht nur im Verlauf von
    ChurchTools, und den darfst du nicht sehen. Zurückholen kann sie die Leitung der Veranstaltung.
  </p>
);

/** Oben auf der Seite für alle, die nicht einrichten dürfen. */
export const RechteHinweis = ({ bearbeiten }: { bearbeiten: boolean }) => (
  <p className={v.hinweis}>
    {bearbeiten
      ? 'Du kannst die Anmeldungen bearbeiten. Einrichten und freigeben kann die Leitung der Gruppe.'
      : 'Einrichten und freigeben kann die Leitung der Gruppe. Du kannst alles ansehen.'}
  </p>
);

import { type Abgeschickt, type PersonErgebnis } from '@shared/anmeldung/senden';
import { EINLADUNG_TEXT } from '@shared/anmeldung/einladung';
import s from './AnmeldeFormular.module.scss';

const ERGEBNIS_TEXT: Record<PersonErgebnis, string> = {
  angemeldet: '✓ angemeldet',
  angefragt: 'angefragt',
  warteliste: 'Warteliste',
  bestaetigen: 'per Mail bestätigen',
  ausgebucht: 'kein Platz mehr',
  offen: 'nicht angemeldet',
};

/**
 * **Die Seite nach dem Abschicken** (#602): je Person, was herauskam. Alle angemeldet → „Danke“ wie bisher; sonst die
 * Liste. Bestätigt die Leitung jede Anmeldung (H3), steht hier nirgends „angemeldet“ oder „überweise“, sondern wie es
 * weitergeht. „Anfrage eingegangen“ kündigt die Seite an, weil der Schalter in der Erweiterung diese Mail immer zuerst anlegt.
 * Offen gebliebene schickt „Noch einmal“ erneut – nur sie, keine Doppelanmeldung.
 */
export function Ergebnis({
  fertig,
  echt,
  hinweis,
  sendet,
  fehler,
  kostet,
  onNochmal,
  onZurueck,
}: {
  fertig: Abgeschickt;
  echt: boolean;
  /** „Vorschau“ / „Probelauf“ – abgeschickt wurde nichts. */
  hinweis: string | null;
  sendet: boolean;
  fehler: string | null;
  /** Die Veranstaltung kostet etwas – für den Satz zur Bestätigung bei einer Anfrage. */
  kostet: boolean;
  onNochmal: (offen: number[]) => void;
  onZurueck: () => void;
}) {
  const p = fertig.personen;
  const hat = (x: PersonErgebnis) => p.some((y) => y.ergebnis === x);
  const offen = p.filter((x) => x.ergebnis === 'offen');
  const liste = p.length > 1 || p.some((x) => x.ergebnis !== 'angemeldet');
  const titel = offen.length
    ? 'Fast fertig'
    : hat('bestaetigen') && p.every((x) => x.ergebnis === 'bestaetigen')
      ? 'Fast geschafft!'
      : hat('angefragt')
        ? 'Deine Anfrage ist angekommen'
        : hat('angemeldet') || hat('bestaetigen')
          ? 'Danke für die Anmeldung!'
          : hat('warteliste')
            ? 'Auf der Warteliste'
            : 'Nicht angemeldet';
  const namen = (l: { name: string }[]) =>
    l.length === 1
      ? l[0].name
      : `${l
          .slice(0, -1)
          .map((x) => x.name)
          .join(', ')} und ${l[l.length - 1].name}`;
  return (
    <div className={`${s.sec} ${s.done}`} role="status">
      <h2>{titel}</h2>
      {liste && (
        <ul className={s.ergebnisListe}>
          {p.map((x) => (
            <li key={x.index}>
              <b>{x.name}</b>
              <span className={s[`ergebnis-${x.ergebnis}`]}>{ERGEBNIS_TEXT[x.ergebnis]}</span>
            </li>
          ))}
        </ul>
      )}
      {hat('bestaetigen') && (
        <p>
          {p.length > 1
            ? 'Wer schon bekannt ist, bestätigt'
            : 'Du bist beim Veranstalter schon bekannt. Bitte bestätige'}{' '}
          die Anmeldung über den Link in der E-Mail{fertig.mail ? ` an ${fertig.mail}` : ''} – erst
          dann {fertig.anfrage ? 'geht deine Anfrage an die Leitung' : 'ist sie gültig'}.
        </p>
      )}
      {(hat('angefragt') || (fertig.anfrage && hat('bestaetigen'))) && (
        <p>
          <b>So geht es weiter:</b>{' '}
          {hat('angefragt')
            ? `Du bekommst jetzt eine E-Mail${fertig.mail ? ` an ${fertig.mail}` : ''}, dass deine Anfrage da ist. Die Leitung sieht sie sich an. Sobald sie bestätigt, kommt eine zweite`
            : `Die Leitung sieht sich deine Anfrage an. Sobald sie bestätigt, kommt eine E-Mail${fertig.mail ? ` an ${fertig.mail}` : ''}`}
          {kostet ? ' mit Betrag und Bankverbindung' : ''}
          {p.length > 1 ? ' – für jede Person eine eigene' : ''}.{' '}
          <b>Erst dann ist {p.length > 1 ? 'der' : 'dein'} Platz fest</b>
          {kostet ? ', und erst dann überweist du' : ''}.
        </p>
      )}
      {hat('warteliste') && <p>Auf der Warteliste rückt man nach, sobald ein Platz frei wird.</p>}
      {hat('ausgebucht') && <p>{fertig.meldung}</p>}
      {(hat('angemeldet') || hat('warteliste')) && !hat('angefragt') && (
        <p>
          Die Bestätigung kommt per E-Mail{fertig.mail ? ` an ${fertig.mail}` : ''}
          {p.length > 1 ? ' – für jede Person eine eigene' : ''}.
        </p>
      )}
      {/* L4: nur mit Haken „Zugang zu ChurchTools“ – ein Satz; die Anmeldung gilt in jedem Fall. */}
      {fertig.einladung && <p>{EINLADUNG_TEXT[fertig.einladung]}</p>}
      {offen.length > 0 && (
        <>
          <p>{fertig.meldung}</p>
          {fehler && (
            <p className={s.warnline} role="alert">
              {fehler}
            </p>
          )}
          <button
            type="button"
            className={s.go}
            disabled={sendet}
            aria-busy={sendet}
            onClick={() => onNochmal(offen.map((x) => x.index))}
          >
            {sendet ? 'Wird gesendet …' : `${namen(offen)} noch einmal anmelden`}
          </button>
        </>
      )}
      {hinweis && <p className={s.vorschauhinweis}>{hinweis} – abgeschickt wurde nichts.</p>}
      {/* Nach einer echten Anmeldung kein „Zurück“ – ein zweites Abschicken wäre eine zweite Anmeldung. */}
      {!echt && (
        <button type="button" className={s.addbtn} onClick={onZurueck}>
          Zurück zum Formular
        </button>
      )}
    </div>
  );
}

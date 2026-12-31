import { useState } from 'react';
import type { AbmeldeDaten } from '@shared/anmeldung/oeffentlich';
import { kannEtwasKosten } from '@shared/anmeldung/preis';
import { istLeitung, mailGueltig } from '@shared/anmeldung/formular';
import { ibanText, verwendungszweck } from '@shared/anmeldung/bezahlung';
import { heuteImKalender } from '@shared/ct/zeit';
import { ueberweisenNachBestaetigung, ueberweisenSatz } from '@shared/anmeldung/zahlungsziel';
import { FormularFuss } from './FormularFuss';
import { FormularRahmen, type Ansicht } from './FormularRahmen';
import s from './AnmeldeFormular.module.scss';

/**
 * **„Deine Anmeldung“** (A6-4, Entwurf `a6-4-deine-anmeldung-v1`, Alwin 16.10.2026) – die Seite hinter „Austreten“
 * in der Mail von ChurchTools, im Design der Veranstaltung (`FormularRahmen`). Ohne Login.
 *
 * Gemessen: Zum Schlüssel aus der Mail gibt ChurchTools heraus, wer angemeldet hat und wen man abmelden darf –
 * keine Antworten, keinen Betrag. Absagen geht, Ändern nicht. Die Seite zeigt deshalb:
 * - **Angemeldet:** jede Person mit „Absagen“ – mit Rückfrage direkt darunter; danach grau „abgesagt“. Die **Leitung** der
 *   Veranstaltung (`istLeitung`, R2-1) bekommt keinen Knopf, sondern „Leitung – hier nicht absagen“.
 * - **Bezahlung:** nur wenn die Veranstaltung etwas kostet und ein Konto hat – Bankdaten und Verwendungszweck.
 * - **Bestätigt die Leitung jede Anmeldung** (H3), verrät ChurchTools dieser Seite nicht, ob das schon geschehen ist
 *   (gemessen 30.12.2026). Sie sagt darum für alle, woran man es erkennt, und bittet nie ohne Bedingung ums Überweisen.
 * - **Etwas ändern?** an wen man schreibt (Kontakt der Veranstaltung) und „Noch jemanden anmelden“ – das ist eine
 *   **neue, eigene** Anmeldung; ohne Login lässt ChurchTools an der bestehenden nichts ändern (Fund 20 im Nutzertest).
 */
export function DeineAnmeldung({
  ansicht,
  daten,
  formularLink,
  onAbsagen,
}: {
  ansicht: Ansicht;
  daten: AbmeldeDaten;
  /** Link zum Anmeldeformular derselben Veranstaltung („Noch jemanden anmelden“ – eine neue, eigene Anmeldung). */
  formularLink: string;
  /** Sagt eine Person ab und gibt den neuen Stand zurück; wirft mit einer Meldung für Menschen. */
  onAbsagen: (personId: number) => Promise<AbmeldeDaten>;
}) {
  const e = ansicht.einstellungen;
  const [personen, setPersonen] = useState(daten.personen);
  const [abgesagt, setAbgesagt] = useState<{ id: number; name: string }[]>([]);
  const [rueckfrage, setRueckfrage] = useState<number | null>(null);
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const b = e.bezahlung;
  const anfrage = !!daten.anfrage;
  const titel = anfrage ? 'Anfrage oder Anmeldung' : 'Angemeldet';
  const bankZeigen = kannEtwasKosten(e.preis) && !!b.iban;

  async function absagen(p: { id: number; name: string }) {
    setArbeitet(true);
    setFehler(null);
    try {
      const neu = await onAbsagen(p.id);
      setPersonen(neu.personen);
      setAbgesagt((a) => [...a, p]);
      setRueckfrage(null);
    } catch (x) {
      // Vorübergehend ist nicht endgültig: Die Rückfrage bleibt offen, ein zweiter Klick versucht es noch einmal.
      setFehler(x instanceof Error ? x.message : 'Das hat nicht geklappt.');
    } finally {
      setArbeitet(false);
    }
  }

  const vorname = (name: string) => name.split(' ')[0];
  const leitung = (personId: number) => istLeitung(e, personId);

  return (
    <FormularRahmen
      ansicht={ansicht}
      titel={ansicht.name}
      info={
        <div className={s.info}>
          <p className={s.intro}>Deine Anmeldung</p>
        </div>
      }
    >
      <div className={s.formstack}>
        <section className={s.sec} aria-label={titel}>
          <h2>{titel}</h2>
          {daten.mail && (
            <p className={s.help}>
              {anfrage ? 'Gesendet' : 'Angemeldet'} über <b>{daten.mail}</b>.
            </p>
          )}
          {personen.map((p) => (
            <div key={p.id} className={s.person}>
              <div className={s['person-top']}>
                <span>
                  <b>{p.name}</b>
                  {!leitung(p.id) && !anfrage && (
                    <span className={s.angemeldet}> ✓ angemeldet</span>
                  )}
                </span>
                {/* R2-1: ChurchTools zählt die Leitung als „in der Gruppe“ – ein Absagen nähme sie aus dem Team. */}
                {leitung(p.id) && <span className={s.help}>Leitung – hier nicht absagen</span>}
                {!leitung(p.id) && rueckfrage !== p.id && (
                  <button
                    type="button"
                    className={s.absagenKnopf}
                    onClick={() => {
                      setRueckfrage(p.id);
                      setFehler(null);
                    }}
                  >
                    {anfrage ? 'Zurückziehen' : 'Absagen'}
                  </button>
                )}
              </div>
              {rueckfrage === p.id && !leitung(p.id) && (
                <div
                  className={s.rueckfrage}
                  role="group"
                  aria-label={`${p.name} ${anfrage ? 'zurückziehen' : 'absagen'}?`}
                >
                  <p>
                    <b>
                      {anfrage
                        ? `Für ${vorname(p.name)} wirklich zurückziehen?`
                        : `${vorname(p.name)} wirklich absagen?`}
                    </b>{' '}
                    Wieder anmelden geht nur mit einer neuen Anmeldung – falls dann noch Plätze frei
                    sind.
                  </p>
                  {fehler && (
                    <p className={s.err} role="alert">
                      {fehler}
                    </p>
                  )}
                  <button
                    type="button"
                    className={`${s.go} ${s.goRot}`}
                    disabled={arbeitet}
                    onClick={() => void absagen(p)}
                  >
                    {anfrage
                      ? arbeitet
                        ? 'Wird zurückgezogen …'
                        : 'Ja, zurückziehen'
                      : arbeitet
                        ? 'Wird abgesagt …'
                        : 'Ja, absagen'}
                  </button>
                  <button
                    type="button"
                    className={s.addbtn}
                    disabled={arbeitet}
                    onClick={() => setRueckfrage(null)}
                  >
                    {anfrage ? 'Nein, nicht zurückziehen' : 'Nein, angemeldet bleiben'}
                  </button>
                </div>
              )}
            </div>
          ))}
          {abgesagt.map((p) => (
            <div key={`weg-${p.id}`} className={`${s.person} ${s.abgesagt}`}>
              <span>
                <b>{p.name}</b> – {anfrage ? 'zurückgezogen' : 'abgesagt'}
              </span>
            </div>
          ))}
          {personen.length === 0 && abgesagt.length === 0 && (
            <p className={s.help}>
              Über diesen Link ist niemand mehr angemeldet – die Anmeldung wurde schon abgesagt.
            </p>
          )}
          {/* Den Betreff der Mail nennen wir nicht: Er kann ein eigener sein, und diese Seite kennt ihn nicht. */}
          {anfrage && personen.some((p) => !leitung(p.id)) && (
            <p className={s.platzHinweis}>
              Die Leitung bestätigt jede Anmeldung.{' '}
              <b>Fest ist dein Platz, sobald du die Bestätigung per Mail hast.</b> Hast du sie noch
              nicht, ist deine Anfrage noch offen.
            </p>
          )}
        </section>

        {bankZeigen && (
          <section className={s.sec} aria-label="Bezahlung">
            <h2>Bezahlung</h2>
            <p className={s.help}>
              {(anfrage ? ueberweisenNachBestaetigung : ueberweisenSatz)(b, heuteImKalender())}
            </p>
            <dl className={s.bank}>
              {b.kontoinhaber && (
                <>
                  <dt>Empfänger</dt>
                  <dd>{b.kontoinhaber}</dd>
                </>
              )}
              <dt>IBAN</dt>
              <dd className={s.mono}>{ibanText(b.iban)}</dd>
              {b.bic && (
                <>
                  <dt>BIC</dt>
                  <dd className={s.mono}>{b.bic}</dd>
                </>
              )}
              <dt>Verwendungszweck</dt>
              <dd className={s.mono}>{verwendungszweck(b.zweck, daten.nachname)}</dd>
            </dl>
          </section>
        )}

        <section className={s.sec} aria-label="Etwas ändern?">
          <h2>Etwas ändern?</h2>
          <p className={s.help}>
            Angaben ändern geht hier nicht – ChurchTools erlaubt es ohne Anmeldung nicht.{' '}
            {mailGueltig(e.kontakt) ? (
              <>
                Schreib dafür an <a href={`mailto:${e.kontakt}`}>{e.kontakt}</a>.
              </>
            ) : (
              'Wende dich dafür an den Veranstalter.'
            )}{' '}
            Kommt noch jemand mit? Dann bitte eine neue, eigene Anmeldung ausfüllen – diese hier
            bleibt, wie sie ist.
          </p>
          <a className={s.addbtn} href={formularLink}>
            Noch jemanden anmelden (neue Anmeldung)
          </a>
        </section>
      </div>
      <FormularFuss ansicht={ansicht} />
    </FormularRahmen>
  );
}

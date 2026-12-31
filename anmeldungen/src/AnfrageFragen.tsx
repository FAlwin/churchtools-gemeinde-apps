import type { AbsagePlan, NachlassWahl } from '@shared/anmeldung/bewegung';
import { anhebungFrage, vollText } from '@shared/anmeldung/begrenzung';
import type { BestaetigenPlan } from '@shared/anmeldung/bestaetigen';
import { aufzaehlung } from '@shared/anmeldung/fuerWen';
import type { ListenAnmeldung, ListenPerson } from '@shared/anmeldung/liste';
import { euroText } from '@shared/anmeldung/preis';
import { NachlassFrage } from './AnmeldungAktion';
import { bestaetigenMailText } from './anfrageText';
import { NUR_LEITUNG_HEBT_AN, ganzerName } from './anmeldungText';
import f from './Formular.module.scss';
import a from './AnmeldungenReiter.module.scss';

/**
 * **Rückfragen zu einer Anfrage** (H3, Klick-Entwurf `entwurf-h3`): bestätigen mit Haken je Person, ablehnen, den Betrag
 * richtigstellen. Sie ersetzen den Inhalt des Fensters wie Nachrücken und Absagen (`AnmeldungAktion`).
 */

const vornamen = (p: readonly { vor: string }[]) => aufzaehlung(p.map((y) => y.vor));

function Fehler({ text }: { text: string | null }) {
  return text ? (
    <p className={f.fehler} role="alert">
      {text}
    </p>
  ) : null;
}

/** Schon bezahlt, und der Betrag ändert sich. */
function SchonBezahlt({ h }: { h: BestaetigenPlan['haupt'] }) {
  if (!h?.gezahltCent || h.gezahltCent === h.betragCent) return null;
  return (
    <p className={a.leise}>
      Schon bezahlt sind <b>{euroText(h.gezahltCent)}</b>.{' '}
      {h.gezahltCent > h.betragCent
        ? `${euroText(h.gezahltCent - h.betragCent)} zahlt ihr zurück (von Hand).`
        : `Offen sind noch ${euroText(h.betragCent - h.gezahltCent)}, die Zahlung steht danach als „offen“ da.`}
    </p>
  );
}

/** Ein Betrag von Hand gilt nur für alle zusammen – beim Teil sagt das Team, was stattdessen gilt. */
function BetragVonHand({
  plan,
  text,
  onText,
}: {
  plan: BestaetigenPlan;
  text: string;
  onText: (t: string) => void;
}) {
  if (plan.vonHandCent === null || plan.gerechnetCent === null) return null;
  return (
    <div className={a.hinweisBlau}>
      <p className={a.platzFrage}>
        Ihr hattet den Betrag von Hand auf <b>{euroText(plan.vonHandCent)}</b> gesetzt. Nach euren
        Preisen sind es für {vornamen(plan.hauptFuer)} <b>{euroText(plan.gerechnetCent)}</b>.
      </p>
      <label className={a.amFeld}>
        <span>Betrag für {vornamen(plan.hauptFuer)} (€)</span>
        <input
          className={f.eingabe}
          inputMode="decimal"
          value={text}
          onChange={(e) => onText(e.target.value)}
        />
      </label>
    </div>
  );
}

export function BestaetigenFrage({
  x,
  plan,
  gewaehlt,
  onWahl,
  betragText,
  onBetrag,
  kostet,
  darfAnheben,
  mitBestaetigung,
  arbeitet,
  fehler,
}: {
  x: ListenAnmeldung;
  /** Gerechnet für die Angehakten – `null`, wenn niemand angehakt ist. */
  plan: BestaetigenPlan | null;
  gewaehlt: readonly number[];
  onWahl: (ids: number[]) => void;
  betragText: string;
  onBetrag: (t: string) => void;
  kostet: boolean;
  darfAnheben: boolean;
  mitBestaetigung: boolean;
  arbeitet: boolean;
  fehler: string | null;
}) {
  const offene = x.personen.filter((p) => p.status === 'angefragt');
  const fest = x.personen.filter((p) => p.status === 'aktiv');
  const eigene = plan?.schritte.filter((s) => s.zahlung) ?? [];
  const vor = (id: number) => x.personen.find((p) => p.personId === id)?.vor ?? '';
  const bisher = x.zahlungen.find((z) => z.wofuer === 'anmeldung')?.betragCent ?? null;
  return (
    <section className={a.teil}>
      {offene.length > 1 ? (
        <fieldset className={a.haken}>
          <legend>Wer bekommt einen festen Platz?</legend>
          {offene.map((p) => (
            <label key={p.personId}>
              <input
                type="checkbox"
                checked={gewaehlt.includes(p.personId)}
                disabled={arbeitet}
                onChange={(e) =>
                  onWahl(
                    e.target.checked
                      ? [...gewaehlt, p.personId]
                      : gewaehlt.filter((y) => y !== p.personId),
                  )
                }
              />
              <span>
                {ganzerName(p)}
                {p.alter !== null && `, ${p.alter}`}
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p>
          <b>{offene.map(ganzerName)}</b> bekommt einen festen Platz.
        </p>
      )}
      {!plan ? (
        <p className={a.leise}>Wählt mindestens eine Person aus.</p>
      ) : (
        <>
          {plan.offen.length > 0 && (
            <p>
              {vornamen(plan.offen)} {plan.offen.length === 1 ? 'bleibt' : 'bleiben'} angefragt.
              Darüber entscheidet ihr später.
            </p>
          )}
          {fest.length > 0 && <p className={a.leise}>Schon bestätigt: {vornamen(fest)}.</p>}
          {kostet && plan.betragCent !== null && (
            <>
              {plan.hauptFuer.length > 0 ? (
                <p className={a.summe}>
                  <span>Betrag für {vornamen(plan.hauptFuer)}</span>
                  <span>
                    {bisher !== null && bisher !== plan.betragCent && (
                      <>
                        <s>{euroText(bisher)}</s>{' '}
                      </>
                    )}
                    <b>{euroText(plan.betragCent)}</b>
                  </span>
                </p>
              ) : eigene.length > 0 ? (
                eigene.map((s) => (
                  <p key={s.personId} className={a.summe}>
                    <span>Kommt dazu für {vor(s.personId)}</span>
                    <b>{euroText(s.zahlung!.betragCent)}</b>
                  </p>
                ))
              ) : (
                <p className={a.leise}>Es kommt nichts dazu.</p>
              )}
              <BetragVonHand plan={plan} text={betragText} onText={onBetrag} />
              <SchonBezahlt h={plan.haupt} />
              {plan.preiseGeaendert && (
                <p className={a.leise}>
                  Eure Preise haben sich seit der Anfrage geändert. Gerechnet ist nach den heutigen.
                </p>
              )}
              {plan.abweichungCent !== null && (
                <p className={a.hinweisBlau}>
                  Nach euren Preisen wären es <b>{euroText(plan.abweichungCent)}</b>. Vielleicht hat
                  sich jemand abgemeldet. Stimmt der Betrag nicht, brecht ab und ändert ihn zuerst.
                </p>
              )}
              {plan.auswahlFehlt && (
                <p className={f.fehler}>
                  Die gespeicherte Auswahl gibt es nicht mehr – der Betrag ist nach den heutigen
                  Preisen gerechnet. Bitte danach prüfen.
                </p>
              )}
            </>
          )}
          {plan.anheben && (
            <p className={a.hinweisBlau}>
              {vollText(plan.lage, plan.anheben, 'bestätigt')}{' '}
              {darfAnheben ? (
                <>
                  <b>{anhebungFrage(plan.lage, plan.anheben)}</b> Erst danach wird bestätigt.
                </>
              ) : (
                `${NUR_LEITUNG_HEBT_AN} Bis dahin ${plan.schritte.length === 1 ? 'bleibt die Anfrage' : 'bleiben die Anfragen'} offen.`
              )}
            </p>
          )}
          {(!plan.anheben || darfAnheben) && (
            <p className={a.leise}>
              {bestaetigenMailText(plan, {
                mitBestaetigung,
                kostet,
                schonJemand: fest.length > 0,
              })}{' '}
              Die Bestätigung lässt sich <b>nicht zurückholen</b>.
            </p>
          )}
        </>
      )}
      <Fehler text={fehler} />
    </section>
  );
}

export function AblehnenFrage({
  x,
  plan,
  haelt,
  kostet,
  uebergabeAn,
  fehler,
  onNachlass,
}: {
  x: ListenAnmeldung;
  plan: AbsagePlan;
  /** Hält eine Anfrage ihren Platz frei? Dann wird er jetzt wieder frei. */
  haelt: boolean;
  kostet: boolean;
  uebergabeAn: ListenPerson | null;
  fehler: string | null;
  onNachlass: (w: NachlassWahl) => void;
}) {
  const n = plan.personen.length;
  const weg = new Set(plan.personen.map((p) => p.personId));
  const fest = x.personen.filter((p) => p.status === 'aktiv');
  const rest = x.personen.filter((p) => p.status === 'angefragt' && !weg.has(p.personId));
  const h = plan.haupt;
  const zurueckCent = h?.rueckzahlungCent ?? plan.rueckzahlungOhneRestCent;
  return (
    <section className={a.teil}>
      <p>
        <b>{plan.name}</b> {n === 1 ? 'bekommt' : 'bekommen'} keinen Platz.
        {haelt &&
          (n === 1 ? ' Der Platz wird wieder frei.' : ` Die ${n} Plätze werden wieder frei.`)}
      </p>
      {fest.length > 0 ? (
        <p>
          Für {vornamen(fest)} ändert sich nichts{kostet && ', auch nicht der Betrag'}.
        </p>
      ) : (
        <>
          {h && <NachlassFrage h={h} onNachlass={onNachlass} />}
          {h && rest.length > 0 && h.vorherCent !== h.betragCent && (
            <p className={a.summe}>
              <span>Neuer Betrag für {vornamen(rest)}</span>
              <span>
                <s>{h.vorherCent === null ? '–' : euroText(h.vorherCent)}</s>{' '}
                <b>{euroText(h.betragCent)}</b>
              </span>
            </p>
          )}
          {uebergabeAn && (
            <p className={a.leise}>
              Kontakt, Unterschrift und Betrag gehen an {uebergabeAn.vor} über.
            </p>
          )}
        </>
      )}
      {zurueckCent > 0 && (
        <p>
          Schon bezahlt – <b>{euroText(zurueckCent)}</b> zahlt ihr zurück (von Hand).
        </p>
      )}
      <p className={a.leise}>
        Es geht <b>keine</b> Mail von selbst raus. Danach bieten wir dir eine fertige Mail an, die
        du noch ändern kannst. Die Antworten bleiben im Verlauf (Reiter „Abgesagt“).
      </p>
      <Fehler text={fehler} />
    </section>
  );
}

/** Der Betrag gilt noch für offene Anfragen mit – nach derselben Regel wie beim Bestätigen neu rechnen. */
export function RichtigstellenFrage({
  plan,
  betragText,
  onBetrag,
  uebergabeAn,
  fehler,
}: {
  plan: BestaetigenPlan;
  betragText: string;
  onBetrag: (t: string) => void;
  uebergabeAn: string | null;
  fehler: string | null;
}) {
  const h = plan.haupt!;
  return (
    <section className={a.teil}>
      <p className={a.summe}>
        <span>Betrag für {vornamen(plan.hauptFuer)}</span>
        <span>
          <s>{h.vorherCent === null ? '–' : euroText(h.vorherCent)}</s>{' '}
          <b>{euroText(h.betragCent)}</b>
        </span>
      </p>
      <BetragVonHand plan={plan} text={betragText} onText={onBetrag} />
      <SchonBezahlt h={h} />
      {uebergabeAn && (
        <p className={a.leise}>Kontakt, Unterschrift und Betrag gehen an {uebergabeAn} über.</p>
      )}
      <p className={a.leise}>
        {vornamen(plan.offen)} {plan.offen.length === 1 ? 'bleibt' : 'bleiben'} angefragt und
        {plan.offen.length === 1 ? ' bekommt' : ' bekommen'} einen eigenen Betrag, sobald ihr
        bestätigt. Es geht keine Mail raus.
      </p>
      <Fehler text={fehler} />
    </section>
  );
}

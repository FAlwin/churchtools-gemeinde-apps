import type { AbsagePlan, Mail, NachlassWahl, NachrueckPlan } from '@shared/anmeldung/bewegung';
import { nachlassWort } from '@shared/anmeldung/zahlung';
import { Segment } from '@ui/bedienung/Segment';
import { FensterKnopf, FensterLink } from '@ui/fenster/FensterKnopf';
import { mailtoLink } from '@shared/anmeldung/bewegung';
import { euroText } from '@shared/anmeldung/preis';
import { anhebungFrage, vollText } from '@shared/anmeldung/begrenzung';
import f from './Formular.module.scss';
import a from './AnmeldungenReiter.module.scss';
import { mailHinweis } from './anzeige';
import {
  EINLADEN_KONTAKT_FEHLT,
  einladenAlterUnbekannt,
  type EinladenZiel,
} from '@shared/anmeldung/zugang';
import { NUR_LEITUNG_HEBT_AN, ganzerName } from './anmeldungText';

/**
 * **Rückfragen und Mail im Fenster einer Anmeldung** (A7-3, Entwurf `a7-3-nachruecken-v1`) – sie ersetzen den Inhalt
 * des Fensters, bis man bestätigt oder abbricht (kein Fenster im Fenster). Ihre Knöpfe stehen unten rechts im Fenster
 * (E6-O F4): „Abbrechen“ bzw. „Zurück“ führt zurück zur Anmeldung, ganz zu geht es über das X (Alwin, 26.10.2026).
 */

/** Die Knöpfe einer Rückfrage: „Abbrechen“ (zurück zur Anmeldung) und „Ja, …“. */
export function FrageKnoepfe({
  arbeitet,
  ja,
  gefahr,
  gesperrt = false,
  onJa,
  onAbbrechen,
}: {
  arbeitet: boolean;
  ja: string;
  gefahr?: boolean;
  /** Es fehlt noch etwas (z. B. ist niemand angehakt). */
  gesperrt?: boolean;
  onJa: () => void;
  onAbbrechen: () => void;
}) {
  return (
    <>
      <FensterKnopf art="zweit" disabled={arbeitet} onClick={onAbbrechen}>
        Abbrechen
      </FensterKnopf>
      <FensterKnopf
        art={gefahr ? 'gefahr' : 'haupt'}
        disabled={arbeitet || gesperrt}
        onClick={onJa}
      >
        {arbeitet ? 'Einen Moment …' : ja}
      </FensterKnopf>
    </>
  );
}

/**
 * **Die Rückfrage „Zu ChurchTools einladen“** (L5, E117/E118): wer die Mail bekommt (Name und Adresse), dass sie sich nicht
 * zurückholen lässt – und bei einem Kind, dass der Kontakt eingeladen wird. Ohne Ziel (Kind, Kontakt keine Person dieser
 * Veranstaltung) nur der Hinweis.
 */
export function EinladenFrage({
  ziel,
  vor,
  fehler,
}: {
  ziel: Exclude<EinladenZiel, { art: 'hatZugang' }>;
  /** Vorname der Person, an der geklickt wurde. */
  vor: string;
  fehler: string | null;
}) {
  if (ziel.art === 'kontaktFehlt')
    return (
      <section className={a.teil}>
        <p className={a.hinweisBlau}>
          {vor} ist ein Kind und bekommt keine eigene Einladung zu ChurchTools.{' '}
          {EINLADEN_KONTAKT_FEHLT}
        </p>
      </section>
    );
  const p = ziel.ziel;
  const name = ganzerName(p);
  return (
    <section className={a.teil}>
      {ziel.art === 'kontakt' && (
        <p className={a.hinweisBlau}>
          {vor} ist ein Kind und bekommt keine eigene Einladung. Eingeladen wird stattdessen der
          Kontakt dieser Anmeldung: <b>{name}</b>.
        </p>
      )}
      {ziel.alterUnbekannt && <p className={a.hinweisBlau}>{einladenAlterUnbekannt(p.vor)}</p>}
      {ziel.nochmal && (
        <p className={a.leise}>
          {name} hat schon eine Einladung bekommen, sie ist noch nicht angenommen. Sie geht jetzt
          noch einmal raus.
        </p>
      )}
      <p>
        ChurchTools schickt die Einladung per E-Mail an <b>{name}</b>
        {p.email ? <> ({p.email})</> : <> an die dort gespeicherte Adresse</>}.
      </p>
      <p className={a.leise}>
        Die Mail kommt von ChurchTools und lässt sich <b>nicht zurückholen</b> – ein „Rückgängig“
        gibt es dafür nicht.
      </p>
      {fehler && (
        <p className={f.fehler} role="alert">
          {fehler}
        </p>
      )}
    </section>
  );
}

const platzText = (belegt: number, max: number | null) =>
  max === null ? `${belegt}` : `${belegt} von ${max}`;

export function NachrueckenFrage({
  plan,
  vor,
  fehler,
  mitBestaetigung = false,
  darfAnheben = true,
}: {
  plan: NachrueckPlan;
  /** Vorname – bei „Alle nachrücken lassen“ alle Vornamen („Miriam, Jonas und Lotte“). */
  vor: string;
  fehler: string | null;
  /** Bestätigungsmails eingerichtet (A9-1) – dann schickt ChurchTools die Bestätigung mit Betrag. */
  mitBestaetigung?: boolean;
  /** Darf man die Grenze ändern? Sonst steht hier nur, wer es kann – ohne „Ja“ (`FrageKnoepfe` lässt der Aufrufer weg). */
  darfAnheben?: boolean;
}) {
  const { lage: l, anheben, dazu } = plan;
  const alle = [plan, ...plan.weitere];
  const mehrere = alle.length > 1;
  const nachAnmeldungen = l.nach === 'anmeldungen';
  const personenMax = nachAnmeldungen ? l.personen : l.grenze;
  if (anheben && !darfAnheben)
    return (
      <section className={a.teil}>
        <p className={a.hinweisBlau}>
          {vollText(l, anheben)} {NUR_LEITUNG_HEBT_AN} Bis dahin {mehrere ? 'warten' : 'wartet'}{' '}
          {vor} weiter.
        </p>
      </section>
    );
  return (
    <section className={a.teil}>
      {anheben && (
        <p className={a.hinweisBlau}>
          {vollText(l, anheben)} <b>{anhebungFrage(l, anheben)}</b> Erst danach{' '}
          {mehrere ? 'rücken' : 'rückt'} {vor} nach. Bei „Abbrechen“ bleibt alles, wie es ist.
        </p>
      )}
      {plan.vorher.length > 0 && (
        <p className={a.hinweisBlau}>
          {mehrere
            ? `Andere warten schon länger: ${plan.vorher.join(', ')}.`
            : `${vor} wartet nicht als Erste – vor ${vor} ${plan.vorher.length === 1 ? 'wartet' : 'warten'} ${plan.vorher.join(', ')}.`}
        </p>
      )}
      {nachAnmeldungen && dazu.anmeldungen > 0 && (
        <p className={a.summe}>
          <span>Anmeldungen</span>
          <span>
            {platzText(l.anmeldungen, l.grenze)} →{' '}
            <b>
              {platzText(l.anmeldungen + dazu.anmeldungen, anheben?.anmeldungen?.auf ?? l.grenze)}
            </b>
          </span>
        </p>
      )}
      <p className={a.summe}>
        <span>{nachAnmeldungen ? 'Personen' : 'Plätze'}</span>
        <span>
          {platzText(l.belegt, personenMax)} →{' '}
          <b>{platzText(l.belegt + dazu.personen, anheben?.personen?.auf ?? personenMax)}</b>
        </span>
      </p>
      {alle.map(
        (s) =>
          s.zahlung && (
            <p key={s.personId} className={a.summe}>
              <span>
                {s.zahlung.art === 'eigene'
                  ? `Neue Zahlung für ${mehrere ? s.name : vor}`
                  : 'Zahlung der Anmeldung'}
              </span>
              <b>{euroText(s.zahlung.betragCent)}</b>
            </p>
          ),
      )}
      {plan.zahlung?.art === 'eigene' && (
        <p className={a.leise}>
          {mehrere
            ? 'Wie neue Anmeldungen: Jede Person bekommt eine eigene Zahlung („offen“).'
            : `Wie eine neue Anmeldung: ${vor} bekommt eine eigene Zahlung („offen“).`}{' '}
          Die bisherige Zahlung der Anmeldung bleibt, wie sie ist.
        </p>
      )}
      {plan.auswahlFehlt && (
        <p className={f.fehler}>
          Die gespeicherte Auswahl gibt es nicht mehr – der Betrag ist nach den heutigen Preisen
          gerechnet. Bitte danach prüfen.
        </p>
      )}
      <p className={a.leise}>
        {mailHinweis('nachruecken', mitBestaetigung, vor, mehrere)} Nachrücken lässt sich{' '}
        <b>nicht rückgängig</b> machen (ChurchTools würde sonst „Du stehst auf der Warteliste“
        schicken).
      </p>
      {fehler && (
        <p className={f.fehler} role="alert">
          {fehler}
        </p>
      )}
    </section>
  );
}

/** Ein Betrag, der am Handy nicht zwischen Zahl und „€“ umbricht. */
const amStueck = (cent: number) => euroText(cent).replace(' ', '\u00a0');

/** Bleibt ein Betrag, den das Team von Hand gesenkt oder erhöht hat? – beim Absagen und beim Ablehnen (H3). */
export function NachlassFrage({
  h,
  onNachlass,
}: {
  h: NonNullable<AbsagePlan['haupt']>;
  onNachlass: (wahl: NachlassWahl) => void;
}) {
  const n = h.nachlass;
  if (!n) return null;
  return (
    <div className={a.hinweisBlau}>
      <p className={a.platzFrage}>
        {n.cent > 0
          ? `Ihr hattet ${euroText(n.cent)} Nachlass gegeben.`
          : `Ihr hattet ${euroText(-n.cent)} mehr eingetragen, als die Preise ergeben.`}{' '}
        <b>Soll das so bleiben?</b> Die Zahlung der Anmeldung ist danach:
      </p>
      <Segment
        ariaLabel={`${nachlassWort(n.cent)} behalten?`}
        value={n.bleibt ? 'behalten' : 'ohne'}
        options={[
          { value: 'behalten', label: `Behalten: ${amStueck(n.behaltenCent)}` },
          { value: 'ohne', label: `Ohne ${nachlassWort(n.cent)}: ${amStueck(n.ohneCent)}` },
        ]}
        onChange={onNachlass}
      />
    </div>
  );
}

export function AbsagenFrage({
  plan,
  vor,
  uebergabeAn,
  belegt,
  max,
  fehler,
  onNachlass,
}: {
  plan: AbsagePlan;
  vor: string;
  /** Vorname der Person, die Kontakt, Unterschrift und Zahlung bekommt. */
  uebergabeAn: string | null;
  belegt: number;
  max: number | null;
  fehler: string | null;
  /** Bleibt der Betrag von Hand gesenkt bzw. erhöht? Der Aufrufer rechnet den Plan damit neu. */
  onNachlass: (wahl: NachlassWahl) => void;
}) {
  const h = plan.haupt;
  return (
    <section className={a.teil}>
      <p className={a.hinweisRot}>
        {vor} wird aus der Gruppe entfernt. ChurchTools schickt dabei <b>keine Mail</b> – danach
        gibt es hier „Mail schreiben“. Die Antworten bleiben im Verlauf (Filter „Abgesagt“).
      </p>
      {h && <NachlassFrage h={h} onNachlass={onNachlass} />}
      {h && h.vorherCent !== h.betragCent && (
        <p className={a.summe}>
          <span>Zahlung der Anmeldung</span>
          <span>
            <s>{h.vorherCent === null ? '–' : euroText(h.vorherCent)}</s>{' '}
            <b>{euroText(h.betragCent)}</b>
          </span>
        </p>
      )}
      {(h?.rueckzahlungCent ?? plan.rueckzahlungOhneRestCent) > 0 && (
        <p className={a.leise}>
          Schon bezahlt – <b>{euroText(h?.rueckzahlungCent ?? plan.rueckzahlungOhneRestCent)}</b>{' '}
          zurückzahlen (von Hand
          {h ? '; steht danach in der Aufschlüsselung' : ''}).
        </p>
      )}
      {h?.stand && h.stand.teilbezahltCent > 0 && (
        <p className={a.leise}>
          Davon sind <b>{euroText(h.stand.teilbezahltCent)}</b> schon bezahlt, offen sind noch{' '}
          <b>{euroText(h.betragCent - h.stand.teilbezahltCent)}</b>. Die Zahlung steht danach als
          „offen“ da, der bezahlte Teil in der Aufschlüsselung.
        </p>
      )}
      {uebergabeAn && (
        <p className={a.leise}>
          Kontakt, Unterschrift und Zahlung stehen bisher bei {vor} – sie gehen an {uebergabeAn}.
        </p>
      )}
      {plan.letzte && <p className={a.leise}>{vor} ist die letzte Person dieser Anmeldung.</p>}
      {plan.hatPlatz && (
        <p className={a.summe}>
          <span>Plätze</span>
          <span>
            {platzText(belegt, max)} → <b>{platzText(belegt - 1, max)}</b>
          </span>
        </p>
      )}
      {fehler && (
        <p className={f.fehler} role="alert">
          {fehler}
        </p>
      )}
    </section>
  );
}

export type Kopiert = 'ja' | 'nein' | null;

/** **Die fertige Mail** – unten öffnet sie das Mailprogramm (`mailto:`) oder kopiert den Text (`MailKnoepfe`). */
export function MailAnsicht({ mail, kopiert }: { mail: Mail; kopiert: Kopiert }) {
  return (
    <section className={a.teil}>
      <div className={a.mail}>
        <div className={a.mailKopf}>
          An <b>{mail.an ?? '– keine E-Mail-Adresse –'}</b>
          <br />
          Betreff <b>{mail.betreff}</b>
        </div>
        <div className={a.mailText}>{mail.text}</div>
      </div>
      <p className={a.leise}>
        {mail.an
          ? 'Öffnet dein Mailprogramm mit diesem Text – du schickst selbst ab und kannst vorher noch ändern.'
          : 'Ohne E-Mail-Adresse: Text kopieren und auf anderem Weg weitergeben (z. B. per Nachricht).'}
      </p>
      {kopiert === 'ja' && <p className={f.gut}>Kopiert.</p>}
      {kopiert === 'nein' && (
        <p className={f.fehler}>Kopieren ging nicht – bitte den Text oben markieren.</p>
      )}
    </section>
  );
}

/**
 * Unten in der Mail-Ansicht: Text kopieren, im Mailprogramm öffnen (nur mit Adresse). Zurück zur Anmeldung geht seit
 * 02.11.2026 über „‹“ oben im Fenster.
 */
export function MailKnoepfe({
  mail,
  onKopiert,
}: {
  mail: Mail;
  onKopiert: (k: Exclude<Kopiert, null>) => void;
}) {
  const kopieren = () =>
    navigator.clipboard.writeText(`${mail.betreff}\n\n${mail.text}`).then(
      () => onKopiert('ja'),
      () => onKopiert('nein'),
    );
  return (
    <>
      <FensterKnopf art={mail.an ? 'hell' : 'haupt'} onClick={() => void kopieren()}>
        Text kopieren
      </FensterKnopf>
      {mail.an && <FensterLink href={mailtoLink(mail)}>Im Mailprogramm öffnen</FensterLink>}
    </>
  );
}

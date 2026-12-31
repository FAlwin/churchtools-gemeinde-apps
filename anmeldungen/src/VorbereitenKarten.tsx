import { VORLAGEN_HINWEIS } from '@shared/anmeldung/mailVorlage';
import { zweiteWannText } from '@shared/anmeldung/ablaeufe';
import type { FuerWenStammdaten, FuerWenWahl } from '@shared/anmeldung/fuerWen';
import { mailsFehlen, type AblaufStand } from './ablaeufe';
import { Karte, Zeile } from './VeranstaltungKarte';
import { datumText, schlussVorLoeschenText } from './anzeige';
import v from './VeranstaltungSeite.module.scss';

/**
 * **Die Karten „Datenschutz“ und „Mails“** – aus `VeranstaltungSeite.tsx` herausgelöst (Paket A4), damit der geführte
 * Bereich „Vorbereiten“ (`Vorbereiten.tsx`) sie nutzt, ohne die Seite einzubinden. Inhalt unverändert.
 */

/**
 * **Karte „Datenschutz“** (A4, Löschdatum seit A9-3a): Frist und das Datum, an dem ChurchTools die Anmeldungen entfernt –
 * so, wie es in den Routinen steht. Ein erreichtes Datum, das noch nicht geschrieben ist (`loeschenOffen`, E3), steht als
 * Hinweis da; „Bearbeiten“ fragt dann, ob jetzt gelöscht wird. Mit dem Löschdatum schließt die Anmeldung spätestens am
 * Tag davor – das steht mit da.
 */
export function DatenschutzKarte({
  monate,
  mitTermin,
  stand,
  heute,
  onBearbeiten,
}: {
  monate: number;
  mitTermin: boolean;
  stand: AblaufStand | 'entwurf' | 'fehler' | null;
  heute: string;
  onBearbeiten?: () => void;
}) {
  const am = (() => {
    if (!mitTermin)
      return (
        <>
          <span className={v.fehlt}>kein Löschdatum</span>
          <small className={v.klein}>
            Ohne Termin wird nicht gelöscht – erst einen Termin wählen.
          </small>
        </>
      );
    if (stand === 'entwurf') return 'wird beim Freigeben eingerichtet';
    if (stand === null) return 'Wird geladen …';
    if (stand === 'fehler') return 'Ließ sich gerade nicht lesen.';
    if (stand.loeschenOffen)
      return (
        <>
          <span className={v.fehlt}>{datumText(stand.loeschenOffen)} – schon erreicht</span>
          <small className={v.klein}>
            Noch nicht in ChurchTools eingetragen. „Bearbeiten“ fragt, ob jetzt gelöscht wird.
          </small>
        </>
      );
    if (stand.loeschDatum)
      return (
        <>
          {datumText(stand.loeschDatum)}
          <small className={v.klein}>
            {stand.loeschDatum <= heute
              ? 'ChurchTools hat die Anmeldungen entfernt, die Anmeldung ist geschlossen.'
              : `Dann entfernt ChurchTools alle Anmeldungen. ${schlussVorLoeschenText(stand.loeschDatum)}`}
          </small>
        </>
      );
    if (!stand.platz || !stand.warte)
      return (
        <>
          <span className={v.fehlt}>noch nicht eingerichtet</span>
          <small className={v.klein}>Gelöscht wird erst, wenn die Mails eingerichtet sind.</small>
        </>
      );
    return (
      <>
        <span className={v.fehlt}>noch nicht eingetragen</span>
        <small className={v.klein}>
          Trägt die Erweiterung ein, sobald jemand mit dem Recht für Routinen die Veranstaltung
          öffnet.
        </small>
      </>
    );
  })();
  return (
    <Karte titel="Datenschutz" onBearbeiten={onBearbeiten}>
      <Zeile titel="Daten löschen">
        {monate} {monate === 1 ? 'Monat' : 'Monate'} nach dem Ende
      </Zeile>
      <Zeile titel="Am">{am}</Zeile>
    </Karte>
  );
}

/**
 * **Karte „Mails“** (A9-1, Entwurf `a9-ablaeufe-v1`) – was ChurchTools nach dem Anmelden verschickt. Eingerichtet wird
 * beim Freigeben; „Bearbeiten“ (A9-2a) öffnet das Fenster „Mails“, sobald beide Abläufe da sind. Fehlt einer (vor A9-1
 * freigegeben, oder aus), steht dort „Jetzt einrichten“ (A9-5, F1) – für alle sichtbar, der Knopf nur, wer Routinen
 * verwalten darf (`onEinrichten`, F3). `anfragen` (H3): Die Leitung bestätigt jede Anmeldung – dann gehört „Anfrage eingegangen“ dazu.
 */
export function MailsKarte({
  stand,
  anfragen,
  kostet,
  heute,
  onBearbeiten,
  onEinrichten,
}: {
  stand: AblaufStand | 'entwurf' | 'fehler' | null;
  anfragen: boolean;
  kostet: boolean;
  heute: string;
  onBearbeiten?: () => void;
  onEinrichten?: () => void;
}) {
  if (stand === 'entwurf')
    return (
      <Karte titel="Mails">
        <Zeile titel="Nach dem Anmelden">wird beim Freigeben eingerichtet</Zeile>
      </Karte>
    );
  if (stand === null || stand === 'fehler')
    return (
      <Karte titel="Mails">
        <Zeile titel="Stand">
          {stand === null ? 'Wird geladen …' : 'Ließ sich gerade nicht lesen.'}
        </Zeile>
      </Karte>
    );
  const einrichten = mailsFehlen(stand, anfragen);
  const ohneRecht = einrichten && !onEinrichten && (
    <small className={v.klein}>Einrichten kann, wer in ChurchTools Routinen verwalten darf.</small>
  );
  if (!stand.platz && !stand.warte)
    return (
      <Karte titel="Mails" onBearbeiten={onEinrichten} knopf="Jetzt einrichten">
        <Zeile titel="Nach dem Anmelden">
          <span className={v.fehlt}>noch nicht eingerichtet</span>
          <small className={v.klein}>
            {stand.standardMail
              ? 'Bisher schickt ChurchTools seine Standard-Mail, und gelöscht wird nie.'
              : 'Bisher schickt ChurchTools keine Mail, und gelöscht wird nie.'}
          </small>
          {ohneRecht}
        </Zeile>
      </Karte>
    );
  const fehlt = <span className={v.fehlt}>nicht eingerichtet</span>;
  const eigen = (['anfrage', 'platz', 'warte', 'erinnerung'] as const).filter((x) => {
    const t = stand.eigen[x];
    return t && (t.betreff || t.absatz || t.gruss);
  });
  const EIGEN_NAME = {
    anfrage: 'Anfrage',
    platz: 'Bestätigung',
    warte: 'Warteliste',
    erinnerung: 'Erinnerung',
  };
  // F7a: „Alle Angaben mitschicken“ steht mit in der Zeile der Bestätigung.
  const mitWas = [kostet && 'Betrag, Bankdaten', stand.eigen.platz.alle && 'allen Angaben']
    .filter(Boolean)
    .join(', ');
  return (
    <Karte
      titel="Mails"
      onBearbeiten={einrichten ? onEinrichten : onBearbeiten}
      knopf={einrichten ? 'Jetzt einrichten' : 'Bearbeiten'}
    >
      {/* H3: Bestätigt die Leitung jede Anmeldung, kommt die Bestätigung erst danach. */}
      {anfragen && (
        <Zeile titel="Nach dem Anmelden">
          {stand.anfrage ? '✓ „Anfrage eingegangen“ mit Link' : fehlt}
        </Zeile>
      )}
      <Zeile titel={anfragen ? 'Nach dem Bestätigen' : 'Nach dem Anmelden'}>
        {stand.platz ? `✓ Bestätigung${mitWas ? ` mit ${mitWas}` : ''} und Link` : fehlt}
        {ohneRecht}
      </Zeile>
      {stand.vorlagenHinweis && (
        <Zeile titel="Gestaltung">
          <span className={v.fehlt}>{VORLAGEN_HINWEIS[stand.vorlagenHinweis]}</span>
        </Zeile>
      )}
      <Zeile titel="Warteliste">{stand.warte ? '✓ Mitteilung mit Platz' : fehlt}</Zeile>
      <Zeile titel="Nachrücken">{stand.platz ? '✓ Bestätigung wie oben' : fehlt}</Zeile>
      <Zeile titel="Erinnerung">
        {stand.erinnerungen.length === 0
          ? 'aus'
          : stand.erinnerungen.map((x) => (
              // A9-3b, R7: vorbei und an = die zuletzt fällige, sie geht noch an Spätangemeldete.
              <span key={x.datum} className={v.zeile}>
                {datumText(x.datum)}
                {x.datum <= heute &&
                  (x.an ? ' (vorbei – geht noch an Spätangemeldete)' : ' (vorbei)')}
              </span>
            ))}
      </Zeile>
      <Zeile titel="Zweite Mail">
        {stand.zweite ? `✓ ${zweiteWannText(stand.zweite.wann)}` : 'aus'}
      </Zeile>
      <Zeile titel="Check-in-Code">{stand.qr ? '✓ in der Bestätigung' : 'aus'}</Zeile>
      {stand.absender && <Zeile titel="Absender">{stand.absender}</Zeile>}
      <Zeile titel="Eigener Text">
        {eigen.length === 0 ? 'keiner' : eigen.map((x) => EIGEN_NAME[x]).join(', ')}
      </Zeile>
    </Karte>
  );
}

/** Was die Karte „Für wen?“ von den Stammdaten weiß: da, lädt noch, ließ sich nicht lesen oder darf man nicht lesen. */
export type FuerWenStamm = FuerWenStammdaten | 'laedt' | 'fehler' | 'nicht-lesbar';

/**
 * **Karte „Für wen?“** (L3, E104): Zielgruppe und Altersgruppen der ChurchTools-Gruppe – danach sortiert die Seite
 * „Anmelden“ (sortieren, nicht sperren). Nichts gewählt = „Für alle“; das braucht keine Stammdaten. Die Namen kommen aus
 * den Stammdaten; lassen sie sich nicht lesen (401/403), steht „nicht lesbar“ da und es gibt kein „Bearbeiten“ –
 * ohne die Liste ließe sich nichts auswählen.
 */
export function FuerWenKarte({
  wahl,
  stamm,
  onBearbeiten,
}: {
  wahl: FuerWenWahl;
  stamm: FuerWenStamm;
  onBearbeiten?: () => void;
}) {
  const leer = wahl.zielgruppeId === null && wahl.altersgruppeIds.length === 0;
  const daten = typeof stamm === 'object' ? stamm : null;
  const kannBearbeiten = !!daten && !!onBearbeiten;
  if (leer)
    return (
      <Karte titel="Für wen?" onBearbeiten={kannBearbeiten ? onBearbeiten : undefined}>
        <Zeile titel="Für wen">Für alle</Zeile>
      </Karte>
    );
  if (!daten)
    return (
      <Karte titel="Für wen?">
        <Zeile titel="Für wen">
          {stamm === 'laedt' ? (
            'Wird geladen …'
          ) : stamm === 'fehler' ? (
            'Ließ sich gerade nicht lesen.'
          ) : (
            <>
              <span className={v.fehlt}>nicht lesbar</span>
              <small className={v.klein}>
                ChurchTools zeigt mit deinen Rechten die Namen der Zielgruppen nicht.
              </small>
            </>
          )}
        </Zeile>
      </Karte>
    );
  const zielgruppe = daten.zielgruppen.find((z) => z.id === wahl.zielgruppeId)?.nameTranslated;
  const alter = wahl.altersgruppeIds
    .map((id) => daten.altersgruppen.find((a) => a.id === id)?.name)
    .filter(Boolean)
    .join(', ');
  return (
    <Karte titel="Für wen?" onBearbeiten={kannBearbeiten ? onBearbeiten : undefined}>
      <Zeile titel="Zielgruppe">{wahl.zielgruppeId === null ? 'keine' : (zielgruppe ?? '–')}</Zeile>
      <Zeile titel="Altersgruppen">
        {wahl.altersgruppeIds.length === 0 ? 'alle' : alter || '–'}
      </Zeile>
    </Karte>
  );
}

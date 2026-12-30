import { useEffect, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { hatAnfrage } from '@shared/anmeldung/anfragen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { bescheidMail, zurueckPlan } from '@shared/anmeldung/bewegung';
import type { Absage, CtGruppenfeld, ListenAnmeldung } from '@shared/anmeldung/liste';
import { euroText, kannEtwasKosten } from '@shared/anmeldung/preis';
import type { HandLage } from '@shared/anmeldung/vonHand';
import { tagPunkt } from '@shared/ct/datum';
import { gruppenfelderLaden } from './mitglieder';
import { vonHandAnmelden } from './vonHand';
import { PlatzWahl } from './PlatzWahl';
import { usePlatz } from './usePlatz';
import type { VonHandFertig } from './VonHandFenster';
import { fehlerMeldung } from './zustand';
import f from './Formular.module.scss';
import a from './AnmeldungenReiter.module.scss';
import { mailHinweis } from './anzeige';
import { ANFRAGE_OFFEN } from './anmeldungText';

/**
 * **Eine Abgesagte zurückholen** (A7-4c, Entwurf `a7-4-von-hand-v1`) – mit allen Antworten von damals, Platz nach der
 * Regel des Formulars (`PlatzWahl`), Zahlung nach `zurueckPlan`. ChurchTools selbst schickt dabei keine Mail (gemessen
 * 19.10.2026: Wieder-Aufnehmen per `PUT`), mit eingerichteten Abläufen die Bestätigung (A9-1, `mailHinweis`); danach
 * „Rückgängig“ im Fenster der Anmeldung und – ohne Abläufe – „Mail schreiben“ (`mailAnbieten`).
 */
export function ZurueckFenster({
  id,
  e,
  veranstaltung,
  heute,
  lage,
  b,
  liste,
  onClose,
  zurueck,
  onFertig,
  mitBestaetigung = false,
}: {
  id: number;
  e: OeffentlicheEinstellungen;
  veranstaltung: string;
  heute: string;
  lage: HandLage;
  b: Absage;
  liste: ListenAnmeldung[];
  /** X: schließt alles (02.11.2026). */
  onClose: () => void;
  /**
   * „‹“ und „Abbrechen“: zurück zum Fenster, aus dem das Zurückholen aufging (die Anmeldung oder „Anmeldung von Hand“).
   * Ohne Angabe kein Pfeil, und „Abbrechen“ schließt wie das X.
   */
  zurueck?: () => void;
  onFertig: (x: VonHandFertig) => void;
  /** Bestätigungsmails eingerichtet (A9-1). */
  mitBestaetigung?: boolean;
}) {
  const [felder, setFelder] = useState<ReadonlyMap<number, CtGruppenfeld> | null>(null);
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    gruppenfelderLaden(id).then(setFelder, (x: unknown) => setFehler(fehlerMeldung(x).text));
  }, [id]);

  const nr = e.ctFelder.nr === undefined ? undefined : b.werte[e.ctFelder.nr];
  // G3: Kommt sie zu einer Anmeldung zurück, die noch einen Platz hat, zählt sie nicht als neue.
  const { platz, onJa } = usePlatz(
    lage,
    !liste.some((y) => !!nr && y.nr === nr && y.personen.some((p) => p.status === 'aktiv')),
  );
  const mitPlatz = platz.status === 'active';
  const plan = felder ? zurueckPlan(e, b, liste, felder, mitPlatz, heute) : null;
  const vor = b.name.split(' ')[0];
  const x = plan?.zuAnmeldung ?? null;
  const anfrageOffen = !!x && hatAnfrage(x);

  async function zurueckholen() {
    if (!plan) return;
    setArbeitet(true);
    setFehler(null);
    try {
      const r = await vonHandAnmelden(
        id,
        {
          person: { art: 'da', personId: b.personId, geburtstagNachtragen: null },
          felder: plan.felder,
          nrFeld: e.ctFelder.nr,
          platz,
          begrenzung: e.begrenzung,
          // Zurückholen ändert das Profil nicht – Adresse und Anrede stehen dort schon (F4c, E77).
          adresse: null,
          anrede: null,
        },
        heute,
      );
      const kontakt = e.ctFelder.kontakt === undefined ? undefined : b.werte[e.ctFelder.kontakt];
      const [pv, ...pn] = b.name.split(' ');
      onFertig({
        // Ohne Anmelde-Nr. (ältere Anmeldung) heißt die Zeile der Liste nach der Person.
        nr: nr ?? `p${b.personId}`,
        aenderung: {
          text: `${b.name} ist zurück – ${
            r.warteplatz === null ? 'hat einen Platz' : `Warteliste ${r.warteplatz}`
          }.`,
          rueckgaengig: r.rueckgaengig,
        },
        mail: bescheidMail(e, {
          art: 'angemeldet',
          veranstaltung,
          x: x
            ? { email: x.email, wer: x.wer, nr: x.nr }
            : { email: b.email, wer: kontakt || b.name, nr: nr ?? null },
          person: { vor: pv, nach: pn.join(' ') },
          betragCent: mitPlatz ? (plan.zahlung?.betragCent ?? 0) : 0,
          rueckzahlungCent: 0,
          heute,
          warteplatz: r.warteplatz,
        }),
      });
    } catch (y) {
      setFehler(fehlerMeldung(y).text);
    } finally {
      setArbeitet(false);
    }
  }

  const kostet = kannEtwasKosten(e.preis);
  return (
    <Sheet
      title={`${b.name} zurückholen?`}
      onClose={onClose}
      zurueck={zurueck}
      onAbbrechen={zurueck ?? onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          disabled={arbeitet || !plan || platz.gesperrt || anfrageOffen}
          onClick={() => void zurueckholen()}
        >
          {arbeitet ? 'Einen Moment …' : 'Zurückholen'}
        </FensterKnopf>
      }
    >
      <p className={a.unterTitel}>
        hat {b.am ? `am ${tagPunkt(b.am)} ` : ''}
        {b.selbst ? 'selbst abgesagt' : 'abgesagt (vom Team entfernt)'}
        {nr ? ` · Anmelde-Nr. ${nr}` : ''}
      </p>
      {/* Erst wenn der Plan steht – vorher stand kurz der Satz für „allein“ da. */}
      {plan ? (
        <p className={a.leise}>
          {vor} kommt mit allen Antworten von damals zurück
          {x
            ? ` – in die Anmeldung von ${x.wer}. Kontakt, Unterschrift und Auswahl gelten von dort.`
            : ' (Kontakt, Unterschrift, Fragen). Ändern geht danach wie gewohnt in ChurchTools.'}
        </p>
      ) : (
        !fehler && <p className={a.leise}>Einen Moment …</p>
      )}
      {anfrageOffen && <p className={a.hinweisBlau}>{ANFRAGE_OFFEN}</p>}
      {plan?.warBezahlt && (
        <p className={a.hinweisBlau}>
          <b>Hatte vor der Absage schon bezahlt</b> ({plan.warBezahlt}). Die Zahlung ist jetzt neu
          und offen – bitte prüfen, ob schon zurückgezahlt wurde.
        </p>
      )}
      {plan && plan.verloren.length > 0 && (
        <p className={f.fehler}>
          Diese Antworten gibt es in ChurchTools nicht mehr und bleiben leer:{' '}
          {plan.verloren.join('; ')}.
        </p>
      )}
      {plan?.auswahlFehlt && (
        <p className={f.fehler}>
          Die gespeicherte Auswahl gibt es nicht mehr – der Betrag ist nach den heutigen Preisen
          gerechnet. Bitte danach prüfen.
        </p>
      )}
      <PlatzWahl
        lage={lage}
        platz={platz}
        onJa={onJa}
        vor={vor}
        betrag={
          kostet
            ? {
                titel: x ? `Neue Zahlung für ${vor}` : 'Zahlung der Anmeldung',
                wert: !mitPlatz
                  ? 'folgt beim Nachrücken'
                  : plan
                    ? euroText(plan.zahlung?.betragCent ?? 0)
                    : '…',
              }
            : null
        }
      >
        <p className={a.leise}>
          {x
            ? `Wie bei „Person dazu“: ${vor} bekommt eine eigene Zahlung – um so viel wird die Anmeldung teurer.`
            : 'Wie eine neue Anmeldung: der Betrag nach den Regeln, offen.'}{' '}
          {mailHinweis('eintragen', mitBestaetigung, vor)}
        </p>
      </PlatzWahl>
      {fehler && (
        <p className={f.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}

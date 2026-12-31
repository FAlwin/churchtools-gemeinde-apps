/**
 * **Die fünf Schritte von „Vorbereiten“** (Paket A4, Fund 10): 1 Was & wann · 2 Formular · 3 Preis & Bezahlen ·
 * 4 Mails & Datenschutz · 5 Prüfen & Freigeben. Hier steht nur, was sich rechnen lässt – ob ein Schritt erledigt ist und
 * die eine Zeile dazu; gezeichnet wird in `Vorbereiten.tsx`.
 *
 * Die Regeln stehen schon woanders und werden hier nur benutzt: Termin, Anmeldebeginn, Formular und Bankverbindung
 * entscheidet `schritteBisZurFreigabe` (dasselbe wie das Band „Nächster Schritt“), die Hinweise der Nachprüfung kommen
 * von `nachpruefungAus`. Neu ist nur, was bisher keine Regel hatte: Mails und Löschdatum.
 */
import { begrenzungText } from '@shared/anmeldung/begrenzung';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { kannEtwasKosten } from '@shared/anmeldung/preis';
import { terminWann } from '@shared/anmeldung/termin';
import { tagAusIso } from '@shared/ct/zeit';
import { mailsFehlen, type AblaufStand } from './ablaeufe';
import { anzahlText, datumText } from './anzeige';
import type { AnmeldeEinstellungen } from './einrichten';
import { schritteBisZurFreigabe } from './schritte';

export type VorbereitenId = 'wann' | 'formular' | 'preis' | 'mails' | 'pruefen';

export interface VorbereitenSchritt {
  id: VorbereitenId;
  nr: number;
  titel: string;
  /** Eine Zeile: was eingestellt ist – oder was fehlt. */
  summe: string;
  fertig: boolean;
}

export interface VorbereitenStand {
  e: OeffentlicheEinstellungen;
  a: Pick<AnmeldeEinstellungen, 'ab' | 'bis' | 'maxPlaetze'>;
  zeitzone: string;
  entwurf: boolean;
  /** Mails und Löschdatum aus ChurchTools; `null` = lädt noch, `'fehler'` = ließ sich nicht lesen (im Entwurf nie gelesen). */
  ablauf: AblaufStand | 'fehler' | null;
  /** Bestätigt die Leitung jede Anmeldung (H3)? */
  anfragen: boolean;
  /** Hinweise der Nachprüfung; `null` = lädt noch oder ließ sich nicht prüfen. Wer die Liste nicht sehen darf: `0`. */
  hinweise: number | null;
}

/** Die Mails sind da, und – sobald es einen Termin gibt – steht das Löschdatum in ChurchTools. */
export function mailsUndDatenschutzFertig(
  e: Pick<OeffentlicheEinstellungen, 'termin'>,
  entwurf: boolean,
  ablauf: VorbereitenStand['ablauf'],
  anfragen: boolean,
): boolean {
  // Vor der Freigabe gibt es hier nichts einzurichten: Mails und Löschdatum entstehen beim Freigeben. Nur ohne Termin
  // gäbe es kein Löschdatum – dann ist der Schritt offen.
  if (entwurf) return !!e.termin;
  if (ablauf === null || ablauf === 'fehler') return false;
  return (
    !mailsFehlen(ablauf, anfragen) && (!e.termin || (!!ablauf.loeschDatum && !ablauf.loeschenOffen))
  );
}

function mailsSumme(s: VorbereitenStand): string {
  if (s.entwurf) return 'Mails und Löschdatum richtet das Freigeben ein';
  if (s.ablauf === null) return 'Wird geladen …';
  if (s.ablauf === 'fehler') return 'Ließ sich gerade nicht lesen';
  const mails = mailsFehlen(s.ablauf, s.anfragen)
    ? 'Mails noch nicht eingerichtet'
    : `${s.anfragen ? 'Anfrage, ' : ''}Bestätigung und Warteliste`;
  if (!s.e.termin) return `${mails} · kein Termin, nichts wird gelöscht`;
  return s.ablauf.loeschDatum
    ? `${mails} · Daten löschen am ${datumText(s.ablauf.loeschDatum)}`
    : `${mails} · Löschdatum fehlt`;
}

export function vorbereitenSchritte(s: VorbereitenStand): VorbereitenSchritt[] {
  const roh = schritteBisZurFreigabe(s.e, s.a, s.zeitzone);
  const finde = (id: string) => roh.find((x) => x.id === id);
  const termin = finde('termin')!;
  const anmeldung = finde('anmeldung')!;
  const formular = finde('formular')!;
  const bezahlung = finde('bezahlung');
  const t = s.e.termin;
  const wann = [
    t ? `${terminWann(t)}${t.ort ? ` · ${t.ort}` : ''}` : 'noch kein Termin',
    `Anmeldung ${anmeldung.text}${s.a.ab && s.a.bis ? ` bis ${datumText(tagAusIso(s.a.bis, s.zeitzone))}` : ''}`,
    s.e.begrenzung
      ? begrenzungText(s.e.begrenzung)
      : s.a.maxPlaetze !== null
        ? anzahlText(s.a.maxPlaetze, 'Platz', 'Plätze')
        : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const pruefSumme = s.entwurf
    ? 'Link und Freigabe durch die Leitung'
    : s.hinweise === null
      ? 'Wird geprüft …'
      : s.hinweise === 0
        ? 'Alles in Ordnung'
        : `${anzahlText(s.hinweise, 'Hinweis', 'Hinweise')} bei der Nachprüfung`;
  return [
    {
      id: 'wann',
      nr: 1,
      titel: 'Was & wann',
      summe: wann,
      fertig: termin.fertig && anmeldung.fertig,
    },
    { id: 'formular', nr: 2, titel: 'Formular', summe: formular.text, fertig: formular.fertig },
    {
      id: 'preis',
      nr: 3,
      titel: 'Preis & Bezahlen',
      summe: kannEtwasKosten(s.e.preis)
        ? `Preise · ${bezahlung?.text ?? ''}`
        : 'kostenlos – keine Bezahlung nötig',
      fertig: bezahlung?.fertig ?? true,
    },
    {
      id: 'mails',
      nr: 4,
      titel: 'Mails & Datenschutz',
      summe: mailsSumme(s),
      fertig: mailsUndDatenschutzFertig(s.e, s.entwurf, s.ablauf, s.anfragen),
    },
    {
      id: 'pruefen',
      nr: 5,
      titel: 'Prüfen & Freigeben',
      summe: pruefSumme,
      // Freigeben ist nie „erledigt“, solange es Entwurf ist – es ist der letzte Schritt (wie im Band „Nächster Schritt“).
      fertig: !s.entwurf && s.hinweise === 0,
    },
  ];
}

/** Der erste Schritt, der noch offen ist – dort beginnt ein Entwurf; sind alle erledigt, der letzte. */
export function ersterOffener(schritte: VorbereitenSchritt[]): VorbereitenId {
  return (schritte.find((x) => !x.fertig) ?? schritte[schritte.length - 1]).id;
}

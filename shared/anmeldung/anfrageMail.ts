/**
 * **Die fertigen Mails zu einer Anfrage** (H3) – das Team schickt sie selbst (`mailto:`), wie nach dem Nachrücken
 * (`bescheidMail`). Nach dem Bestätigen sagt sie, für wen der Betrag gilt: Das kann die Bestätigung aus ChurchTools nicht.
 */
import type { Mail } from './bewegung';
import { grussZeilen } from './bewegung';
import type { OeffentlicheEinstellungen } from './formular';
import { aufzaehlung } from './fuerWen';
import type { ListenAnmeldung } from './liste';
import { zahlungsZeilen } from './mailZahlung';
import { euroText } from './preis';

type Person = { vor: string; nach: string };

const ist = (wer: readonly unknown[]) => (wer.length === 1 ? 'ist' : 'sind');

/** „Miriam und Jonas sind bei „Sommerlager“ dabei. Lotte ist noch angefragt.“ – mit Betrag und Bankdaten. */
export function bestaetigtMail(
  e: OeffentlicheEinstellungen,
  a: {
    veranstaltung: string;
    x: Pick<ListenAnmeldung, 'email' | 'wer'>;
    /** Wer gerade bestätigt wurde; die erste gibt den Nachnamen für den Verwendungszweck. */
    bestaetigt: readonly [Person, ...Person[]];
    /** Wer noch angefragt ist (Vornamen). */
    offen: readonly string[];
    betragCent: number;
    /** Was schon bezahlt ist: Darum bittet die Mail nicht noch einmal. */
    gezahltCent: number;
    heute: string;
  },
): Mail {
  const du = e.wer === 'einzeln' && a.bestaetigt.length === 1 && !a.offen.length;
  const namen = aufzaehlung(a.bestaetigt.map((p) => p.vor));
  const zuViel = a.gezahltCent - a.betragCent;
  return {
    an: a.x.email,
    betreff: `${a.veranstaltung}: ${du ? 'Du bist dabei' : `${namen} ${ist(a.bestaetigt)} dabei`}`,
    text: [
      `Hallo ${du ? a.bestaetigt[0].vor : a.x.wer},`,
      '',
      du
        ? `gute Nachricht: Deine Anmeldung zu „${a.veranstaltung}“ ist bestätigt – du bist dabei.`
        : `gute Nachricht: ${namen} ${ist(a.bestaetigt)} bei „${a.veranstaltung}“ fest dabei.`,
      ...(a.offen.length
        ? [
            '',
            `${aufzaehlung([...a.offen])} ${ist(a.offen)} noch angefragt. Dazu melden wir uns.${
              a.betragCent > 0 ? ` Der Betrag gilt nur für ${namen}.` : ''
            }`,
          ]
        : []),
      ...(a.gezahltCent > 0
        ? [
            '',
            `Bezahlt sind schon ${euroText(a.gezahltCent)}.${
              zuViel > 0 ? ` ${euroText(zuViel)} davon überweisen wir zurück.` : ''
            }`,
          ]
        : []),
      ...zahlungsZeilen(e.bezahlung, {
        betragCent: a.betragCent - a.gezahltCent,
        nachname: a.bestaetigt[0].nach,
        heute: a.heute,
        du,
      }),
      ...grussZeilen(e, a.veranstaltung),
    ].join('\n'),
  };
}

/** Kein Platz – freundlich, ohne Grund; das Team kann ihn vor dem Abschicken ergänzen. */
export function abgelehntMail(
  e: OeffentlicheEinstellungen,
  a: {
    veranstaltung: string;
    x: Pick<ListenAnmeldung, 'email' | 'wer'>;
    abgelehnt: readonly Person[];
    rueckzahlungCent: number;
  },
): Mail {
  const wer = a.abgelehnt.map((p) => `${p.vor} ${p.nach}`.trim());
  // Hat sich die Person selbst angemeldet, geht die Mail an sie – sonst an den Kontakt.
  const du = wer.length === 1 && (e.wer === 'einzeln' || wer[0] === a.x.wer);
  return {
    an: a.x.email,
    betreff: `${a.veranstaltung}: Deine Anfrage`,
    text: [
      `Hallo ${a.x.wer},`,
      '',
      `danke für deine Anfrage zu „${a.veranstaltung}“. Leider können wir ${
        du ? 'dir' : aufzaehlung(a.abgelehnt.map((p) => p.vor))
      } diesmal keinen Platz geben.`,
      ...(a.rueckzahlungCent > 0
        ? ['', `Bereits bezahlte ${euroText(a.rueckzahlungCent)} überweisen wir zurück.`]
        : []),
      '',
      'Wenn du Fragen hast, melde dich gern bei uns.',
      ...grussZeilen(e, a.veranstaltung),
    ].join('\n'),
  };
}

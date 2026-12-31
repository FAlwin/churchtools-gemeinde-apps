/**
 * **Was in einer fertigen Mail zum Bezahlen steht** – Betrag, Frist und Bankdaten; ohne IBAN nur der Betrag, ohne Betrag
 * nichts. Die EINE Stelle für Nachrücken, Von Hand (`bescheidMail`) und Bestätigen (`bestaetigtMail`).
 */
import { plusTage, tagPunkt } from '../ct/datum';
import { bankZeilen, type Bezahlung } from './bezahlung';
import { euroText } from './preis';
import { fristAn } from './zahlungsziel';

export function zahlungsZeilen(
  b: Bezahlung,
  a: { betragCent: number; nachname: string; heute: string; du: boolean },
): string[] {
  if (a.betragCent <= 0) return [];
  if (!b.iban)
    return [
      '',
      `Der Betrag: ${euroText(a.betragCent)}. ${a.du ? 'Wie du bezahlst, sagen wir dir noch.' : 'Wie ihr bezahlt, sagen wir euch noch.'}`,
    ];
  return [
    '',
    `Bitte überweise ${euroText(a.betragCent)}${
      b.fristTage > 0 ? ` bis zum ${tagPunkt(plusTage(a.heute, b.fristTage))}` : fristAn(b, a.heute)
    }:`,
    ...bankZeilen(b, a.nachname),
  ];
}

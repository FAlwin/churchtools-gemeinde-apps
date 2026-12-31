import { describe, expect, it } from 'vitest';
import { abgelehntMail, bestaetigtMail } from './anfrageMail';
import { e as eListe } from './liste.testdaten';

const e = (wer: 'einzeln' | 'kinder' = 'kinder') => {
  const x = eListe();
  x.wer = wer;
  x.bezahlung = {
    ...x.bezahlung,
    kontoinhaber: 'Beispielgemeinde',
    iban: 'DE02120300000000202051',
    fristTage: 14,
  };
  return x;
};
const MIRIAM = { vor: 'Miriam', nach: 'Beispiel' };
const JONAS = { vor: 'Jonas', nach: 'Beispiel' };
const x = { email: 'miriam@beispiel.test', wer: 'Miriam Beispiel' };
const basis = { veranstaltung: 'Lager', x, heute: '2026-10-20' };

describe('Nach dem Bestätigen', () => {
  it('ein Teil: wer dabei ist, wer nicht, für wen der Betrag gilt – die Frist läuft ab heute', () => {
    const m = bestaetigtMail(e(), {
      ...basis,
      bestaetigt: [MIRIAM, JONAS],
      offen: ['Lotte'],
      betragCent: 24000,
      gezahltCent: 0,
    });
    expect(m.an).toBe('miriam@beispiel.test');
    expect(m.betreff).toBe('Lager: Miriam und Jonas sind dabei');
    expect(m.text).toContain('Miriam und Jonas sind bei „Lager“ fest dabei.');
    expect(m.text).toContain(
      'Lotte ist noch angefragt. Dazu melden wir uns. Der Betrag gilt nur für Miriam und Jonas.',
    );
    expect(m.text).toContain('Bitte überweise 240,00 € bis zum 03.11.2026:');
    expect(m.text).toContain('IBAN: DE02');
  });

  it('kostet es nichts, steht nichts vom Bezahlen; Einzelpersonen werden direkt angesprochen', () => {
    const m = bestaetigtMail(e('einzeln'), {
      ...basis,
      bestaetigt: [MIRIAM],
      offen: [],
      betragCent: 0,
      gezahltCent: 0,
    });
    expect(m.betreff).toBe('Lager: Du bist dabei');
    expect(m.text).toMatch(/^Hallo Miriam,/);
    expect(m.text).not.toMatch(/€|IBAN|Betrag/);
  });
});

describe('Schon bezahlt', () => {
  const mail = (gezahltCent: number) =>
    bestaetigtMail(e(), {
      ...basis,
      bestaetigt: [MIRIAM, JONAS],
      offen: ['Lotte'],
      betragCent: 24000,
      gezahltCent,
    }).text;
  it('alles: kein „Bitte überweise“; zu viel kommt zurück', () => {
    expect(mail(24000)).toContain('Bezahlt sind schon 240,00 €.');
    expect(mail(24000)).not.toMatch(/überweise|IBAN/);
    expect(mail(31000)).toContain(
      'Bezahlt sind schon 310,00 €. 70,00 € davon überweisen wir zurück.',
    );
    expect(mail(31000)).not.toMatch(/Bitte überweise|IBAN/);
  });
  it('ein Teil: nur der Rest', () => {
    expect(mail(10000)).toMatch(/schon 100,00 €\.[^]*Bitte überweise 140,00 €/);
  });
});

describe('Nach dem Ablehnen', () => {
  const lehne = (...abgelehnt: { vor: string; nach: string }[]) =>
    abgelehntMail(e(), { ...basis, abgelehnt, rueckzahlungCent: 0 }).text;
  it('wer selbst angemeldet hat, liest „dir“, sonst die Namen', () => {
    expect(lehne(MIRIAM)).toContain('Leider können wir dir diesmal keinen Platz geben.');
    expect(lehne(JONAS)).toContain('Leider können wir Jonas diesmal keinen Platz geben.');
    expect(lehne(MIRIAM, JONAS)).toContain('Leider können wir Miriam und Jonas diesmal');
    expect(lehne(MIRIAM)).not.toContain('zurück');
  });
});

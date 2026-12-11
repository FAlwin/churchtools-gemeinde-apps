import { describe, expect, it } from 'vitest';
import { einstellungenAus } from './einstellungen';

const SCHLUESSEL = 'sehr-geheimer-schluessel-4711';
const GUT = {
  CT_BASIS: 'https://test.church.tools/',
  CT_SCHLUESSEL: SCHLUESSEL,
  WEBSITE_GRUPPE: '344',
  ZIEL_ORDNER: '/tmp/website-bau',
  NOINDEX: 'ja',
};

describe('einstellungenAus', () => {
  it('liest alle Werte; der Schrägstrich am Ende der Adresse fällt weg', () => {
    expect(einstellungenAus(GUT)).toEqual({
      basis: 'https://test.church.tools',
      schluessel: SCHLUESSEL,
      gruppe: 344,
      zielOrdner: '/tmp/website-bau',
      noindex: true,
    });
  });

  it('NOINDEX leer oder fehlend = aus; „ja“ in jeder Schreibweise = an; anderes ist ein Fehler', () => {
    expect(einstellungenAus({ ...GUT, NOINDEX: '' }).noindex).toBe(false);
    expect(einstellungenAus({ ...GUT, NOINDEX: undefined }).noindex).toBe(false);
    expect(einstellungenAus({ ...GUT, NOINDEX: ' Ja ' }).noindex).toBe(true);
    expect(() => einstellungenAus({ ...GUT, NOINDEX: 'nein' })).toThrow(/NOINDEX/);
  });

  it.each(['CT_BASIS', 'CT_SCHLUESSEL', 'WEBSITE_GRUPPE', 'ZIEL_ORDNER'] as const)(
    'fehlt %s: klare Meldung mit dem Namen',
    (name) => {
      expect(() => einstellungenAus({ ...GUT, [name]: undefined })).toThrow(
        new RegExp(`${name} – fehlt`),
      );
      expect(() => einstellungenAus({ ...GUT, [name]: '' })).toThrow(new RegExp(name));
    },
  );

  it.each([
    ['CT_BASIS', 'http://test.church.tools'],
    ['CT_BASIS', 'kein-link'],
    ['WEBSITE_GRUPPE', 'abc'],
    ['WEBSITE_GRUPPE', '0'],
    ['WEBSITE_GRUPPE', '3.5'],
    ['ZIEL_ORDNER', 'relativ/pfad'],
  ])('ungültig: %s=%s', (name, wert) => {
    expect(() => einstellungenAus({ ...GUT, [name]: wert })).toThrow(new RegExp(name));
  });

  it('der Schlüssel steht in keiner Fehlermeldung – auch nicht, wenn er in der falschen Zeile steht', () => {
    for (const kaputt of [
      { WEBSITE_GRUPPE: SCHLUESSEL },
      { CT_BASIS: SCHLUESSEL },
      { ZIEL_ORDNER: SCHLUESSEL },
      { NOINDEX: SCHLUESSEL },
      { CT_BASIS: undefined },
    ]) {
      let meldung = '';
      try {
        einstellungenAus({ ...GUT, ...kaputt });
      } catch (e) {
        meldung = (e as Error).message;
      }
      expect(meldung).not.toBe('');
      expect(meldung).not.toContain(SCHLUESSEL);
    }
  });
});

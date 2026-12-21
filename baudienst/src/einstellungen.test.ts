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
      sftp: null,
      name: null,
      freieOrdner: [],
    });
  });

  it('BAUDIENST_FREIE_ORDNER: kommagetrennt, Leerzeichen egal, leer = keine; Ungültiges wird abgelehnt, ohne den Wert zu nennen', () => {
    const lies = (w: string | undefined) =>
      einstellungenAus({ ...GUT, BAUDIENST_FREIE_ORDNER: w }).freieOrdner;
    expect(lies(undefined)).toEqual([]);
    expect(lies('')).toEqual([]);
    expect(lies('  ')).toEqual([]);
    expect(lies('gebetswoche')).toEqual(['gebetswoche']);
    expect(lies(' gebetswoche , umfrage-2 ,, gebetswoche')).toEqual(['gebetswoche', 'umfrage-2']);
    for (const falsch of [
      'Gebetswoche',
      'v3',
      '.htaccess',
      '../x',
      'a/b',
      '-x',
      'a'.repeat(42),
      'gut,V1',
      'gut,v12',
    ]) {
      let text = '';
      try {
        lies(falsch);
      } catch (e) {
        text = (e as Error).message;
      }
      expect(text, falsch).toMatch(/BAUDIENST_FREIE_ORDNER/);
      expect(text).not.toContain(falsch);
    }
    expect(lies('a'.repeat(41))).toEqual(['a'.repeat(41)]);
  });

  it('BAUDIENST_NAME (W5-4d-1): optional, nur sichere Zeichen, 1–63, „mac-befehl“ reserviert – die Meldung nennt den Wert nie', () => {
    expect(einstellungenAus({ ...GUT, BAUDIENST_NAME: ' nas ' }).name).toBe('nas');
    expect(einstellungenAus({ ...GUT, BAUDIENST_NAME: '' }).name).toBeNull();
    expect(einstellungenAus({ ...GUT, BAUDIENST_NAME: 'a'.repeat(63) }).name).toBe('a'.repeat(63));
    for (const falsch of ['mein nas', 'nas/1', 'nas#1', 'a'.repeat(64), 'mac-befehl']) {
      let text = '';
      try {
        einstellungenAus({ ...GUT, BAUDIENST_NAME: falsch });
      } catch (e) {
        text = (e as Error).message;
      }
      expect(text).toMatch(/BAUDIENST_NAME/);
      expect(text).not.toContain(falsch);
    }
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

describe('SFTP-Einstellungen (W5-3)', () => {
  const PASSWORT = 'sehr-geheimes-passwort-0815';
  const SFTP = {
    SFTP_HOST: 'www622.your-server.de',
    SFTP_USER: 'whebde_3',
    SFTP_PASSWORT: PASSWORT,
    SFTP_KNOWN_HOSTS: '/Users/test/.ssh/known_hosts',
    WEBSITE_ADRESSE: 'https://neu.ecg-donrath.de/',
  };

  it('ohne SFTP_HOST: nur lokal bauen – die übrigen SFTP-Werte werden nicht gelesen (auch nicht, wenn sie halb da sind)', () => {
    expect(einstellungenAus(GUT).sftp).toBeNull();
    expect(einstellungenAus({ ...GUT, SFTP_HOST: '  ', SFTP_USER: 'x' }).sftp).toBeNull();
  });

  it('mit SFTP_HOST: alle Werte, Port Vorgabe 22, Schrägstrich der Adresse fällt weg', () => {
    expect(einstellungenAus({ ...GUT, ...SFTP }).sftp).toEqual({
      host: 'www622.your-server.de',
      port: 22,
      user: 'whebde_3',
      passwort: PASSWORT,
      knownHosts: '/Users/test/.ssh/known_hosts',
      websiteAdresse: 'https://neu.ecg-donrath.de',
    });
    expect(einstellungenAus({ ...GUT, ...SFTP, SFTP_PORT: '2222' }).sftp?.port).toBe(2222);
  });

  it.each(['SFTP_USER', 'SFTP_PASSWORT', 'SFTP_KNOWN_HOSTS', 'WEBSITE_ADRESSE'] as const)(
    'ist SFTP_HOST gesetzt, aber %s fehlt: Fehler mit dem Namen, ohne Werte',
    (name) => {
      let meldung = '';
      try {
        einstellungenAus({ ...GUT, ...SFTP, [name]: undefined });
      } catch (e) {
        meldung = (e as Error).message;
      }
      expect(meldung).toMatch(new RegExp(`${name} – `));
      expect(meldung).not.toContain(PASSWORT);
    },
  );

  it.each([
    ['SFTP_HOST', '-oProxyCommand=x'],
    ['SFTP_HOST', 'host mit leerzeichen'],
    ['SFTP_USER', '-evil'],
    ['SFTP_USER', 'a b'],
    ['SFTP_PORT', '0'],
    ['SFTP_PORT', '70000'],
    ['SFTP_PORT', 'abc'],
    ['SFTP_KNOWN_HOSTS', 'relativ/known_hosts'],
    ['SFTP_KNOWN_HOSTS', '/pfad/mit"anfuehrung'],
    ['WEBSITE_ADRESSE', 'http://neu.ecg-donrath.de'],
    ['WEBSITE_ADRESSE', 'https://neu.ecg-donrath.de/pfad'],
    ['WEBSITE_ADRESSE', 'kein-link'],
  ])('ungültig: %s=%s', (name, wert) => {
    expect(() => einstellungenAus({ ...GUT, ...SFTP, [name]: wert })).toThrow(new RegExp(name));
  });

  it('das Passwort steht in keiner Fehlermeldung – auch nicht, wenn es in der falschen Zeile steht', () => {
    for (const kaputt of [
      { SFTP_PORT: PASSWORT },
      { SFTP_KNOWN_HOSTS: PASSWORT },
      { WEBSITE_ADRESSE: PASSWORT },
      { ZIEL_ORDNER: PASSWORT },
    ]) {
      let meldung = '';
      try {
        einstellungenAus({ ...GUT, ...SFTP, ...kaputt });
      } catch (e) {
        meldung = (e as Error).message;
      }
      expect(meldung).not.toBe('');
      expect(meldung).not.toContain(PASSWORT);
    }
  });
});

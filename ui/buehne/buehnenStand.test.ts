import { describe, expect, it } from 'vitest';
import { buehnenDemo, BUEHNEN_ZUSTAENDE } from './buehnenDemo';
import { buehnenStand } from './buehnenStand';

// So, 13.12.2026, 11:30 in Berlin.
const JETZT = Date.parse('2026-12-13T10:30:00Z');
const ZONE = 'Europe/Berlin';
const demo = buehnenDemo(JETZT, ZONE);
const stand = (z: (typeof BUEHNEN_ZUSTAENDE)[number]) => buehnenStand(demo[z], JETZT);

describe('buehnenStand – die acht Zustände der Demo', () => {
  it('läuft: Titel mit Zuständigen, Restzeit weiß, Danach mit Zuständigen, Zeitkonto, Ende, Uhr', () => {
    expect(stand('laeuft')).toEqual({
      anzeige: {
        art: 'jetzt',
        etikett: 'Jetzt',
        titel: 'Predigt',
        wer: 'Thomas Becker',
        rest: '24:01',
        restFarbe: 'weiss',
        danach: 'Lied „Herr, wir bitten“ · Lobpreis-Team',
        konto: { text: '+2:10', wort: 'gespart', farbe: 'gruen' },
        ende: '12:01',
        uhr: '11:30',
      },
      schild: null,
    });
  });
  it('letzte Minute: Restzeit gelb', () => {
    const a = stand('letzte-minute').anzeige;
    expect(a).toMatchObject({ art: 'jetzt', rest: '0:42', restFarbe: 'gelb' });
  });
  it('überzogen: Restzeit rot ins Minus, Rückstand', () => {
    const a = stand('ueberzogen').anzeige;
    expect(a).toMatchObject({
      rest: '−3:15',
      restFarbe: 'rot',
      konto: { text: '−3:15', wort: 'Rückstand', farbe: 'rot' },
    });
  });
  it('vor Beginn: Countdown bis zum Beginn, erster Punkt', () => {
    expect(stand('vor-beginn').anzeige).toEqual({
      art: 'mitte',
      oben: 'Gottesdienst beginnt in',
      gross: '12:30',
      grossFarbe: 'weiss',
      unten: 'Beginn 11:42 · zuerst: Begrüßung',
    });
  });
  it('vor dem Termintag: nur, wann es soweit ist', () => {
    expect(stand('vor-termintag').anzeige).toMatchObject({
      oben: 'Als Nächstes',
      gross: 'Mi, 16.12.',
      unten: 'Gottesdienst · 11:30',
    });
  });
  it('Ende: Zeitkonto groß', () => {
    expect(stand('ende').anzeige).toMatchObject({
      oben: 'Ende',
      gross: '+2:10',
      grossFarbe: 'gruen',
      unten: 'gespart · vorbei um 11:15',
    });
  });
  it('Verbindung weg: letzter Stand bleibt, dazu das Schild mit der Zeit des letzten Lesens', () => {
    const s = stand('verbindung-weg');
    expect(s.anzeige).toEqual(stand('laeuft').anzeige);
    expect(s.schild).toBe('Keine Verbindung · Stand 11:29');
  });
  it('Anmeldung abgelaufen: Hinweis statt Stand, ohne Schild', () => {
    expect(stand('abgelaufen')).toEqual({
      anzeige: {
        art: 'mitte',
        oben: 'Anmeldung abgelaufen',
        gross: null,
        grossFarbe: 'weiss',
        unten: 'Adresse neu einrichten',
      },
      schild: null,
    });
  });
  it('vor der ersten Antwort: „Wird geladen“', () => {
    expect(buehnenStand({ roh: null, verbindung: 'ok' }, JETZT).anzeige).toMatchObject({
      oben: 'Live-Ablauf',
      unten: 'Wird geladen …',
    });
  });
  it('ohne Termin: „Kein Termin mit Ablauf“', () => {
    const roh = { ...demo.laeuft.roh!, termin: null };
    expect(buehnenStand({ roh, verbindung: 'ok' }, JETZT).anzeige).toMatchObject({
      oben: 'Kein Termin mit Ablauf',
    });
  });
  it('rechnet mit dem Versatz der Uhr: Gerät 30 s vor ChurchTools zeigt dieselbe Restzeit', () => {
    const roh = { ...demo.laeuft.roh!, versatz: 30_000 };
    expect(buehnenStand({ roh, verbindung: 'ok' }, JETZT + 30_000).anzeige).toMatchObject({
      rest: '24:01',
    });
  });
});

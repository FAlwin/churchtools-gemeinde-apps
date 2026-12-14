import { describe, expect, it } from 'vitest';
import { liveListe, liveStandAus, type LivePunkt, type LiveStand } from '../ct/liveAgenda';
import { liveSicht, type LiveEingabe } from '../ct/liveSicht';
import type { CtAgendaItem } from '../ct/typen';
import { buehnenAnzeige, fassungAus, schildText, type BuehnenEingabe } from './buehne';

const EVENT = 397;
const ZONE = 'Europe/Berlin';
const TAG = '2027-03-07';
/** 10:00 Uhr in Berlin. */
const T0 = Date.parse('2027-03-07T09:00:00Z');
const MIN = 60_000;
const ITEMS: CtAgendaItem[] = [
  { title: 'Begrüßung', duration: 300 },
  { title: 'Predigt', duration: 1800 },
  { title: 'Segen', duration: 120 },
].map((p, i, alle) => ({
  id: 10 + i,
  title: p.title,
  type: 'text',
  duration: p.duration,
  startTimes: {
    [String(EVENT)]: new Date(
      T0 + alle.slice(0, i).reduce((s, x) => s + x.duration, 0) * 1000,
    ).toISOString(),
  },
}));
const liste = liveListe(ITEMS, EVENT);
const WER: Record<string, string> = { Begrüßung: 'Anna', Predigt: 'Thomas', Segen: '' };
const wer = (p: LivePunkt) => WER[p.title] ?? '';
const TERMIN = { name: 'Gottesdienst', tag: TAG, beginn: '10:00' };

const stand = (stelle: number, seit: number): LiveStand =>
  liveStandAus({
    pos_id: String(stelle),
    switchdate: new Date(seit).toISOString(),
    addseconds: '0',
    currentTime: seit,
  }) as LiveStand;

const sicht = (e: Partial<LiveEingabe>) =>
  liveSicht({
    liste,
    stand: null,
    verlauf: [],
    betriebsart: 'klicken',
    jetzt: T0,
    versatz: 0,
    tag: TAG,
    zeitzone: ZONE,
    ...e,
  });

const anzeige = (e: Partial<LiveEingabe>, mehr: Partial<BuehnenEingabe> = {}) =>
  buehnenAnzeige({ sicht: sicht(e), termin: TERMIN, zeitzone: ZONE, wer, ...mehr });

describe('fassungAus – nach der Form in ProPresenter', () => {
  it('die drei gemessenen Formen (Entwurf Teil 1)', () => {
    expect(fassungAus(1920, 1080)).toBe('voll');
    expect(fassungAus(582, 378)).toBe('klein');
    expect(fassungAus(400, 140)).toBe('zeit');
  });

  it('flache breite Streifen zeigen nur die Zeit, schmale hohe Formen „klein“', () => {
    expect(fassungAus(1920, 300)).toBe('zeit');
    // Sehr niedrig, aber nicht flach (2:1): auch nur die Zeit – zwei Zeilen hätten keinen Platz.
    expect(fassungAus(300, 150)).toBe('zeit');
    expect(fassungAus(600, 1000)).toBe('klein');
    expect(fassungAus(1280, 720)).toBe('voll');
  });

  it('`ansicht=` aus der Adresse gewinnt immer; Unbekanntes zählt nicht', () => {
    expect(fassungAus(400, 140, 'voll')).toBe('voll');
    expect(fassungAus(1920, 1080, 'zeit')).toBe('zeit');
    expect(fassungAus(1920, 1080, 'riesig')).toBe('voll');
    expect(fassungAus(582, 378, null)).toBe('klein');
  });
});

describe('buehnenAnzeige – ein Punkt ist dran', () => {
  it('läuft: Jetzt mit Zuständigen, Restzeit weiß, Danach mit Zuständigen, Zeitkonto, Ende, Uhr', () => {
    const a = anzeige({ stand: stand(2, T0 + 5 * MIN), jetzt: T0 + 11 * MIN });
    expect(a).toEqual({
      art: 'jetzt',
      etikett: 'Jetzt',
      titel: 'Predigt',
      wer: 'Thomas',
      rest: '24:00',
      restFarbe: 'weiss',
      danach: 'Segen',
      konto: { text: '±0:00', wort: 'im Plan', farbe: 'weiss' },
      ende: '10:37',
      uhr: '10:11',
    });
  });

  it('letzte Minute gelb, überzogen rot – samt Rückstand im Zeitkonto', () => {
    const knapp = anzeige({ stand: stand(1, T0), jetzt: T0 + 4 * MIN + 30_000 });
    expect(knapp).toMatchObject({ rest: '0:30', restFarbe: 'gelb', danach: 'Predigt · Thomas' });
    const ueber = anzeige({ stand: stand(1, T0), jetzt: T0 + 6 * MIN });
    expect(ueber).toMatchObject({ rest: '−1:00', restFarbe: 'rot' });
    expect(ueber.art === 'jetzt' && ueber.konto).toEqual({
      text: '−1:00',
      wort: 'Rückstand',
      farbe: 'rot',
    });
  });

  it('gespart ist grün; am letzten Punkt heißt „Danach“ „Ende“', () => {
    const a = anzeige({ stand: stand(3, T0 + 30 * MIN), jetzt: T0 + 31 * MIN });
    expect(a).toMatchObject({ danach: 'Ende', konto: { farbe: 'gruen', text: '+5:00' } });
  });
});

describe('buehnenAnzeige – mittig, nie leer', () => {
  it('vor Beginn am Termintag: Countdown bis zum Beginn und womit es anfängt', () => {
    expect(anzeige({ jetzt: T0 - 12 * MIN - 30_000 })).toEqual({
      art: 'mitte',
      oben: 'Gottesdienst beginnt in',
      gross: '12:30',
      grossFarbe: 'weiss',
      unten: 'Beginn 10:00 · zuerst: Begrüßung',
    });
  });

  it('Beginn schon vorbei, aber niemand hat gestartet: kein Countdown ins Minus', () => {
    expect(anzeige({ jetzt: T0 + MIN })).toMatchObject({
      oben: 'Gottesdienst',
      gross: null,
      unten: 'Beginn 10:00 · zuerst: Begrüßung',
    });
  });

  it('vor dem Termintag: der nächste Termin mit Tag und Beginn', () => {
    expect(anzeige({ jetzt: T0 - 2 * 24 * 60 * MIN })).toEqual({
      art: 'mitte',
      oben: 'Als Nächstes',
      gross: 'So, 07.03.',
      grossFarbe: 'weiss',
      unten: 'Gottesdienst · 10:00',
    });
  });

  it('Ende: Zeitkonto groß mit Farbe, darunter Wort und Uhrzeit', () => {
    expect(anzeige({ stand: stand(4, T0 + 35 * MIN), jetzt: T0 + 40 * MIN })).toEqual({
      art: 'mitte',
      oben: 'Ende',
      gross: '+2:00',
      grossFarbe: 'gruen',
      unten: 'gespart · vorbei um 10:35',
    });
  });

  it('laut Plan vorbei (nur nach der Uhr, nie gestartet)', () => {
    expect(anzeige({ betriebsart: 'immer-uhr', jetzt: T0 + 3 * 60 * MIN })).toMatchObject({
      oben: 'Laut Plan vorbei',
      unten: 'Gottesdienst',
    });
  });

  it('kein Termin, Laden, Anmeldung abgelaufen', () => {
    expect(buehnenAnzeige({ sicht: null, termin: null, zeitzone: ZONE })).toMatchObject({
      oben: 'Kein Termin mit Ablauf',
    });
    expect(
      buehnenAnzeige({ sicht: null, termin: null, zeitzone: ZONE, laedt: true }),
    ).toMatchObject({
      unten: 'Wird geladen …',
    });
    // Abgelaufen gewinnt auch über einen alten Stand.
    expect(anzeige({ stand: stand(2, T0) }, { abgelaufen: true })).toEqual({
      art: 'mitte',
      oben: 'Anmeldung abgelaufen',
      gross: null,
      grossFarbe: 'weiss',
      unten: 'Adresse neu einrichten',
    });
  });
});

describe('schildText', () => {
  it('nennt den Stand in der Uhr der Gemeinde', () => {
    expect(schildText(T0 + 41 * MIN, ZONE)).toBe('Keine Verbindung · Stand 10:41');
    expect(schildText(null, ZONE)).toBe('Keine Verbindung');
  });
});

describe('Fassung „ablauf“ (A17-4b)', () => {
  it('gibt es nur fest aus der Adresse – nie nach der Größe, auch nicht bei 24 Zoll', () => {
    for (const [b, h] of [
      [1920, 1080],
      [2560, 1440],
      [1000, 560],
      [582, 378],
      [400, 140],
    ])
      expect(fassungAus(b, h), `${b}×${h}`).not.toBe('ablauf');
    expect(fassungAus(1920, 1080, 'ablauf')).toBe('ablauf');
    // Die Adresse gewinnt auch auf einer winzigen Fläche.
    expect(fassungAus(400, 140, 'ablauf')).toBe('ablauf');
  });
});

import { describe, expect, it } from 'vitest';
import { buehnenDemo, BUEHNEN_ZUSTAENDE } from './buehnenDemo';
import { ABLAUF_VORGABE, type AblaufWahl } from '@shared/propresenter/buehne';
import type { CtAgendaItem } from '@shared/ct/typen';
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

describe('buehnenStand – die Liste der Fassung „ablauf“ (A17-4b)', () => {
  const wahl = (w: Partial<AblaufWahl> = {}): AblaufWahl => ({ ...ABLAUF_VORGABE, ...w });
  const liste = (z: (typeof BUEHNEN_ZUSTAENDE)[number], w?: Partial<AblaufWahl>) =>
    buehnenStand(demo[z], JETZT, wahl(w)).liste;
  const art = (z: NonNullable<ReturnType<typeof liste>>['zeilen']) =>
    z.map((x) => (x.art === 'punkt' ? x.titel : x.art === 'band' ? `[${x.titel}]` : '—Beginn'));

  it('ohne Wahl keine Liste – die anderen Fassungen bleiben, wie sie waren', () => {
    expect(stand('laeuft').liste).toBeUndefined();
    expect('liste' in stand('laeuft')).toBe(false);
  });

  it('die Zeilen kommen aus liveZeilen: Bänder, Punkte, erledigt/aktuell, Dauer', () => {
    const l = liste('laeuft')!;
    expect(art(l.zeilen)).toEqual([
      '[Anfang]',
      'Begrüßung',
      'Lobpreis',
      '[Wort]',
      'Predigt',
      'Lied „Herr, wir bitten“',
      'Segen',
    ]);
    const punkte = l.zeilen.flatMap((z) => (z.art === 'punkt' ? [z] : []));
    expect(punkte.map((p) => [p.erledigt, p.aktuell])).toEqual([
      [true, false],
      [true, false],
      [false, true],
      [false, false],
      [false, false],
    ]);
    expect(punkte[2].dauer).toMatchObject({ art: 'laeuft', planSek: 1800, gelaufenSek: 359 });
  });

  it('„Als Nächstes“ ist der Punkt, zu dem Weiter führt', () => {
    expect(liste('laeuft')!.naechsteId).toBe(503);
  });

  it('„Als Nächstes“ nie vor dem laufenden Punkt und nie am Ende', () => {
    // Vor Beginn zeigt „Jetzt“ nach der Uhr (Betriebsart bis Beginn: erster Punkt) – Weiter führt zum zweiten oder ersten, nie davor.
    const vor = liste('vor-beginn')!;
    const ids = vor.zeilen.flatMap((z) => (z.art === 'punkt' ? [z.id] : []));
    const aktuell = vor.zeilen.find((z) => z.art === 'punkt' && z.aktuell);
    if (aktuell?.art === 'punkt' && vor.naechsteId !== null)
      expect(ids.indexOf(vor.naechsteId)).toBeGreaterThan(ids.indexOf(aktuell.id));
    expect(liste('ende')!.naechsteId).toBeNull();
  });

  it('Infos: alle gelieferten Dienstgruppen; erledigte Punkte tragen keine', () => {
    const p = (z: (typeof BUEHNEN_ZUSTAENDE)[number], w?: Partial<AblaufWahl>) =>
      liste(z, w)!.zeilen.flatMap((x) => (x.art === 'punkt' ? [x] : []));
    expect(p('laeuft').find((x) => x.id === 502)?.infos).toEqual([
      { id: 5, gruppe: 'Technik', text: 'Folien aus der Predigt-Playlist' },
    ]);
    // Begrüßung ist erledigt (A16) – keine Info, auch wenn eine da wäre.
    expect(p('laeuft').find((x) => x.id === 500)?.infos).toEqual([]);
    // Vor Beginn ist sie noch offen: dann trägt sie ihre.
    expect(p('vor-beginn').find((x) => x.id === 500)?.infos).toEqual([
      { id: 7, gruppe: 'Moderation', text: 'Für die Freizeit beten' },
    ]);
  });

  it('Infos „keine“ und eine Auswahl der IDs', () => {
    const infos = (w: Partial<AblaufWahl>) =>
      liste('vor-beginn', w)!.zeilen.flatMap((x) =>
        x.art === 'punkt' ? x.infos.map((i) => i.id) : [],
      );
    expect(infos({ infos: 'alle' })).toEqual([7, 6, 5]);
    expect(infos({ infos: 'keine' })).toEqual([]);
    expect(infos({ infos: [6] })).toEqual([6]);
    expect(infos({ infos: [5, 7] })).toEqual([7, 5]);
    expect(infos({ infos: [99] })).toEqual([]);
  });

  it('ohne gelieferte Dienstgruppen keine Infos – die Bühne läuft trotzdem', () => {
    const roh = { ...demo['vor-beginn'].roh!, dienstgruppen: undefined };
    const l = buehnenStand({ roh, verbindung: 'ok' }, JETZT, wahl()).liste!;
    expect(l.zeilen.every((x) => x.art !== 'punkt' || x.infos.length === 0)).toBe(true);
  });

  it('Erledigte „weg“: erledigte Punkte und Bänder ohne Punkt darunter fallen weg', () => {
    expect(art(liste('laeuft', { erledigt: 'weg' })!.zeilen)).toEqual([
      '[Wort]',
      'Predigt',
      'Lied „Herr, wir bitten“',
      'Segen',
    ]);
    // „grau“ lässt alle stehen.
    expect(art(liste('laeuft', { erledigt: 'grau' })!.zeilen)).toHaveLength(7);
  });

  it('Erledigte „weg“: am Ende bleibt eine leere Liste, kein Band', () => {
    expect(liste('ende', { erledigt: 'weg' })!.zeilen).toEqual([]);
  });

  describe('mit Vorlauf: die Linie „Beginn“', () => {
    const vorlauf: CtAgendaItem = {
      id: 400,
      title: 'Soundcheck',
      type: 'text',
      duration: 600,
      isBeforeEvent: true,
      startTimes: demo.laeuft.roh!.items[1].startTimes,
    };
    const mit = (stelle: number, w: Partial<AblaufWahl>) => {
      const basis = demo.laeuft.roh!;
      const roh = {
        ...basis,
        items: [vorlauf, ...basis.items],
        stand: { ...basis.stand!, stelle },
      };
      return buehnenStand({ roh, verbindung: 'ok' }, JETZT, wahl(w)).liste!.zeilen;
    };
    it('„grau“ zeigt sie, „weg“ nimmt sie mit dem erledigten Vorlauf weg', () => {
      expect(art(mit(4, { erledigt: 'grau' }))).toContain('—Beginn');
      expect(art(mit(4, { erledigt: 'weg' }))).not.toContain('—Beginn');
    });
    it('„weg“ behält sie, solange der Vorlauf noch nicht erledigt ist', () => {
      expect(art(mit(1, { erledigt: 'weg' }))).toContain('—Beginn');
    });
  });

  it('ohne Termin und mit abgelaufener Anmeldung keine Liste', () => {
    const roh = { ...demo.laeuft.roh!, termin: null };
    expect(buehnenStand({ roh, verbindung: 'ok' }, JETZT, wahl()).liste).toBeUndefined();
    expect(buehnenStand({ roh: null, verbindung: 'ok' }, JETZT, wahl()).liste).toBeUndefined();
    expect(liste('abgelaufen')).toBeUndefined();
  });

  it('Verbindung weg: Liste bleibt stehen, dazu das Schild', () => {
    const s = buehnenStand(demo['verbindung-weg'], JETZT, wahl());
    expect(s.liste?.zeilen.length).toBe(7);
    expect(s.schild).toBe('Keine Verbindung · Stand 11:29');
  });
});

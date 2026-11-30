import { describe, expect, it } from 'vitest';
import { eintragFehler } from './termine';
import { eventsFuer } from './terminEvents';
import { neueThemenreihe, neueZeile, zeileMitEvent, type ReiheEvent } from './themenreihe';
import {
  angelegte,
  EVENT_BEGINN,
  EVENT_ENDE,
  eventAnlegenFehler,
  kalenderMitEvents,
  kalenderVorbelegung,
  vorlageVorbelegung,
  zeileMitEventFuerKalender,
  reiheEintrag,
  tagMeldung,
  zeilenOhneEvent,
  zusammenfassung,
  type EventAnlegenEingabe,
  type TagErgebnis,
} from './reiheEventAnlegen';

const EINGABE: EventAnlegenEingabe = {
  kalender: 4,
  titel: 'Jugendabend',
  von: EVENT_BEGINN,
  bis: EVENT_ENDE,
  vorlage: 7,
};
const EVENT: ReiheEvent = {
  id: 900,
  name: 'Jugendabend',
  startDate: '2027-01-27T18:30:00Z',
  tag: '2027-01-27',
  kalenderId: 4,
};

describe('kalenderMitEvents', () => {
  it('nur Kalender, in denen beides geht – in der Reihenfolge der Termin-Kalender', () => {
    expect(kalenderMitEvents([4, 2, 9], [9, 4, 5])).toEqual([4, 9]);
    expect(kalenderMitEvents([4], [])).toEqual([]);
    expect(kalenderMitEvents([], [4])).toEqual([]);
  });
});

describe('zeilenOhneEvent', () => {
  it('nur Abende mit gültigem Datum und ohne Event – gebaut mit den Erzeugern der Reihe', () => {
    const r = neueThemenreihe({
      id: 'r',
      gruppe: 1,
      name: 'Jona',
      von: 1,
      am: 'x',
      zeilen: [
        { ...neueZeile('a', '2027-01-13'), eventId: 10, eventTitel: 'Jugendabend' },
        neueZeile('b', '2027-01-20'),
        neueZeile('c', ''),
        neueZeile('d', '2027-02-03'),
      ],
    });
    expect(zeilenOhneEvent(r.zeilen).map((z) => z.id)).toEqual(['b', 'd']);
    // Eine Zeile mit Event aus der Hand der Reihe fällt heraus.
    const mit = r.zeilen.map((z) => (z.id === 'b' ? zeileMitEvent(z, EVENT) : z));
    expect(zeilenOhneEvent(mit).map((z) => z.id)).toEqual(['d']);
  });
});

describe('reiheEintrag', () => {
  it('ein Termin ohne Einladung, Ressourcen, Anmeldung und Wiederholung – mit der einen Vorlage für diesen Tag', () => {
    const e = reiheEintrag(EINGABE, '2027-01-27');
    expect(e).toMatchObject({
      kalender: 4,
      titel: 'Jugendabend',
      tag: '2027-01-27',
      endTag: '2027-01-27',
      ganztaegig: false,
      von: '19:30',
      bis: '21:30',
      events: { '2027-01-27': 7 },
      buchungen: [],
      anmeldung: null,
    });
    expect(eintragFehler(e)).toBeNull();
  });

  it('die Vorlage mit der Nummer 0 („Standard“) geht mit – sie ist keine „leere“ Wahl', () => {
    const e = reiheEintrag({ ...EINGABE, vorlage: 0 }, '2027-01-27');
    expect(e.events).toEqual({ '2027-01-27': 0 });
    // Aus dem Erzeuger der Events: genau ein Event, mit der Nummer 0 und dem UTC-Beginn des Abends.
    expect(eventsFuer(e, 'Europe/Berlin')).toEqual([
      { tag: '2027-01-27', startDate: '2027-01-27T18:30:00Z', eventTemplateId: 0 },
    ]);
  });

  it('eine Uhrzeit im Titel wird nicht als Zeit gelesen – der Titel bleibt, die Zeit kommt aus den Feldern', () => {
    const e = reiheEintrag({ ...EINGABE, titel: ' Jugendabend 19:00 ' }, '2027-01-27');
    expect(e.titel).toBe('Jugendabend 19:00');
    expect(e.von).toBe('19:30');
    expect(e.ganztaegig).toBe(false);
  });

  it('ohne Vorlage kein Event im Eintrag', () => {
    expect(reiheEintrag({ ...EINGABE, vorlage: null }, '2027-01-27').events).toEqual({});
  });
});

describe('eventAnlegenFehler', () => {
  const tag = '2027-01-27';
  it('prüft mit der Prüfung des Termin-Fensters: Kalender, Titel, Zeit', () => {
    expect(eventAnlegenFehler({ ...EINGABE, kalender: null }, tag)).toBe(
      'Bitte einen Kalender wählen.',
    );
    expect(eventAnlegenFehler({ ...EINGABE, titel: '  ' }, tag)).toBe('Bitte einen Titel angeben.');
    expect(eventAnlegenFehler({ ...EINGABE, bis: '19:00' }, tag)).toBe(
      'Das Ende muss nach dem Beginn liegen.',
    );
    expect(eventAnlegenFehler({ ...EINGABE, von: '' }, tag)).toBe('Bitte Beginn und Ende angeben.');
  });
  it('die Vorlage ist Pflicht – die Nummer 0 zählt als gewählt', () => {
    expect(eventAnlegenFehler({ ...EINGABE, vorlage: null }, tag)).toBe(
      'Bitte eine Eventvorlage wählen.',
    );
    expect(eventAnlegenFehler({ ...EINGABE, vorlage: 0 }, tag)).toBeNull();
    expect(eventAnlegenFehler(EINGABE, tag)).toBeNull();
  });
});

describe('Meldungen und Zusammenfassung', () => {
  const alle: TagErgebnis[] = [
    { id: 'a', tag: '2027-01-27', art: 'angelegt', event: EVENT },
    { id: 'b', tag: '2027-02-10', art: 'schonDa', titel: 'Jugendabend', kalender: 'Jugend' },
    { id: 'c', tag: '2027-02-17', art: 'ohneEvent' },
    { id: 'd', tag: '2027-02-24', art: 'unklar', text: 'ChurchTools hat nicht geantwortet.' },
    { id: 'e', tag: '2027-03-03', art: 'fehler', text: 'Kein Recht.' },
  ];

  it('jeder Fall hat seinen Satz – ein angelegtes Event braucht keinen', () => {
    expect(tagMeldung(alle[0])).toBeNull();
    expect(tagMeldung(alle[1])).toBe(
      'Am 10.02.2027 steht im Kalender „Jugend“ schon „Jugendabend“. Dort wird nichts angelegt; ordne ihn über „Event wählen“ zu.',
    );
    expect(tagMeldung(alle[2])).toBe(
      'Termin am 17.02.2027 angelegt, das Event ließ sich nicht finden – bitte in ChurchTools nachsehen und über „Event wählen“ zuordnen.',
    );
    expect(tagMeldung(alle[3])).toBe('Am 24.02.2027: ChurchTools hat nicht geantwortet.');
    expect(tagMeldung(alle[4])).toBe('Am 03.03.2027 wurde nichts angelegt: Kein Recht.');
  });

  it('die Kopfzeile zählt die angelegten Events und sagt „Jetzt die Reihe speichern“ nur, wenn es welche gibt', () => {
    expect(zusammenfassung(alle)).toMatchObject({
      kopf: '1 Event angelegt. Jetzt die Reihe speichern.',
      speichern: true,
    });
    expect(zusammenfassung(alle).meldungen).toHaveLength(4);
    expect(zusammenfassung([alle[0], { ...alle[0], id: 'z' }]).kopf).toBe(
      '2 Events angelegt. Jetzt die Reihe speichern.',
    );
    expect(zusammenfassung(alle.slice(1))).toMatchObject({
      kopf: 'Es wurde kein Event angelegt.',
      speichern: false,
    });
  });

  it('angelegte liefert nur die Zeilen mit einem Event in der Hand', () => {
    expect(angelegte(alle)).toEqual([{ id: 'a', event: EVENT }]);
  });
});

describe('kalenderVorbelegung', () => {
  const AUSWAHL = [2, 4, 9];
  it('(a) der Kalender eines Events der Reihe gewinnt – vor dem Gemerkten', () => {
    expect(kalenderVorbelegung(AUSWAHL, { ausReihe: 4, gemerkt: 9 })).toBe(4);
  });
  it('(a) gehört der Kalender des Events nicht zur Auswahl, gilt (b)', () => {
    expect(kalenderVorbelegung(AUSWAHL, { ausReihe: 77, gemerkt: 9 })).toBe(9);
  });
  it('(b) der gemerkte Kalender, wenn die Reihe keinen nennt', () => {
    expect(kalenderVorbelegung(AUSWAHL, { ausReihe: null, gemerkt: 9 })).toBe(9);
  });
  it('(b) gehört der gemerkte nicht mehr zur Auswahl, gilt (c)', () => {
    expect(kalenderVorbelegung(AUSWAHL, { ausReihe: null, gemerkt: 77 })).toBe(2);
  });
  it('(c) nichts bekannt: der erste der Auswahl; keine Auswahl: null', () => {
    expect(kalenderVorbelegung(AUSWAHL, { ausReihe: null, gemerkt: null })).toBe(2);
    expect(kalenderVorbelegung([], { ausReihe: 4, gemerkt: 9 })).toBeNull();
  });
});

describe('vorlageVorbelegung', () => {
  it('die gemerkte Vorlage, sofern es sie noch gibt – auch die Nummer 0', () => {
    expect(vorlageVorbelegung([0, 7], 7)).toBe(7);
    expect(vorlageVorbelegung([0, 7], 0)).toBe(0);
  });
  it('gibt es die gemerkte nicht mehr: bei mehreren keine …', () => {
    expect(vorlageVorbelegung([0, 7], 99)).toBeNull();
  });
  it('… bei genau einer Vorlage diese – auch „Standard“ (0)', () => {
    expect(vorlageVorbelegung([7], 99)).toBe(7);
    expect(vorlageVorbelegung([0], null)).toBe(0);
  });
  it('nichts gemerkt, mehrere (oder keine) Vorlagen: keine gewählt', () => {
    expect(vorlageVorbelegung([0, 7], null)).toBeNull();
    expect(vorlageVorbelegung([], null)).toBeNull();
  });
});

describe('zeileMitEventFuerKalender', () => {
  const z = (id: string, datum: string, eventId: number | null) => ({
    ...neueZeile(id, datum),
    eventId,
  });
  it('der früheste Abend mit Datum und Event – nach Datum, nicht nach Reihenfolge der Zeilen', () => {
    expect(
      zeileMitEventFuerKalender([
        z('c', '2027-02-10', 3),
        z('b', '2027-01-27', 2),
        z('a', '2027-01-13', null),
      ])?.id,
    ).toBe('b');
  });
  it('kein Event oder kein Datum: null', () => {
    expect(zeileMitEventFuerKalender([z('a', '2027-01-13', null), z('b', '', 4)])).toBeNull();
    expect(zeileMitEventFuerKalender([])).toBeNull();
  });
});

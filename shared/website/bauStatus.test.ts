import { describe, expect, it } from 'vitest';
import {
  BAUSTATUS_ART,
  MELDUNG_MAX,
  VERALTET_MS,
  WARTEN_MS,
  bauStatusAusWerten,
  bauStatusLesen,
  bauStatusSchema,
  bauStatusSchreiben,
  juengsteFreigabe,
  schreiberHinweis,
  statusZeile,
  zweiterSchreiberText,
  type BauStatus,
} from './bauStatus';
import { fakeSpeicher, fehlerMit } from './speicher.testutil';

const BERLIN = 'Europe/Berlin';
/** „Jetzt“: Montag 14.12.2026, 11:00 Uhr in Berlin. */
const JETZT = new Date('2026-12-14T10:00:00Z');
const vor = (ms: number): string => new Date(JETZT.getTime() - ms).toISOString();
const MIN = 60_000;

const status = (extra: Partial<BauStatus> = {}): BauStatus =>
  bauStatusSchema.parse({
    art: BAUSTATUS_ART,
    fassung: 1,
    zeit: vor(2 * MIN),
    ergebnis: 'hochgeladen',
    onlineSeit: '2026-12-14T09:02:00Z',
    ...extra,
  });

describe('Wert: Schema, Lesen, Schreiben', () => {
  it('nimmt die vier Ergebnisse an – `angehalten` gehört seit W5-4b-1 dazu', () => {
    for (const ergebnis of ['hochgeladen', 'online-unveraendert', 'abgebrochen', 'angehalten'])
      expect(bauStatusSchema.safeParse({ ...status(), ergebnis }).success).toBe(true);
    expect(bauStatusSchema.safeParse({ ...status(), ergebnis: 'irgendwas' }).success).toBe(false);
  });

  it('Meldung über 300 Zeichen und eine Zeit, die keine ist, sind ungültig', () => {
    expect(
      bauStatusSchema.safeParse({ ...status(), meldung: 'x'.repeat(MELDUNG_MAX + 1) }).success,
    ).toBe(false);
    expect(bauStatusSchema.safeParse({ ...status(), zeit: 'gestern' }).success).toBe(false);
  });

  it('schreibt, wenn nichts da ist (anlegen), und liest es zurück', async () => {
    const s = fakeSpeicher();
    expect(await bauStatusLesen(s.port, 7, 1)).toBeNull();
    await bauStatusSchreiben(s.port, 7, 1, status());
    expect(s.schreibzugriffe()).toEqual(['POST']);
    expect(await bauStatusLesen(s.port, 7, 1)).toEqual(status());
  });

  it('ändert den vorhandenen Wert (kleinste ID) statt einen zweiten anzulegen', async () => {
    const s = fakeSpeicher();
    await bauStatusSchreiben(s.port, 7, 1, status());
    s.neuesLog();
    await bauStatusSchreiben(s.port, 7, 1, status({ ergebnis: 'abgebrochen', meldung: 'kaputt' }));
    expect(s.schreibzugriffe()).toEqual(['PUT 1']);
    expect(s.werte).toHaveLength(1);
  });

  it('bei mehreren Werten gilt der mit der kleinsten ID; ein beschädigter zählt als „kein Status“', () => {
    const werte = [
      { id: 9, dataCategoryId: 1, value: JSON.stringify(status({ ergebnis: 'abgebrochen' })) },
      { id: 4, dataCategoryId: 1, value: JSON.stringify(status()) },
    ];
    expect(bauStatusAusWerten(werte)?.ergebnis).toBe('hochgeladen');
    expect(
      bauStatusAusWerten([
        { id: 1, dataCategoryId: 1, value: JSON.stringify({ art: BAUSTATUS_ART, fassung: 1 }) },
      ]),
    ).toBeNull();
    expect(bauStatusAusWerten([{ id: 1, dataCategoryId: 1, value: 'kein JSON' }])).toBeNull();
  });

  it('übernimmt ChurchTools das Schreiben nicht (200 ohne Wirkung), wirft es 502 – ein Erfolgssignal ist kein Beleg', async () => {
    const s = fakeSpeicher();
    s.steuerung.ausfall = () => undefined;
    const port = {
      ...s.port,
      schreibe: () => Promise.resolve(), // „nimmt an“, tut nichts
    };
    await expect(bauStatusSchreiben(port, 7, 1, status())).rejects.toMatchObject({ status: 502 });
  });

  it('ein Fehler beim Schreiben wird geworfen und lässt den alten Wert stehen', async () => {
    const s = fakeSpeicher();
    await bauStatusSchreiben(s.port, 7, 1, status());
    s.steuerung.ausfall = (z) => (z.art === 'PUT' ? fehlerMit(503) : undefined);
    await expect(
      bauStatusSchreiben(s.port, 7, 1, status({ ergebnis: 'abgebrochen' })),
    ).rejects.toMatchObject({ status: 503 });
    expect(bauStatusAusWerten(s.werte)?.ergebnis).toBe('hochgeladen');
  });
});

describe('juengsteFreigabe', () => {
  it('nimmt die späteste Zeit, auch über Zeitzonen-Schreibweisen hinweg; kaputte Zeiten zählen nicht', () => {
    expect(
      juengsteFreigabe([
        { zeit: '2026-12-14T08:00:00.000Z' },
        { zeit: '2026-12-14T10:30:00+01:00' }, // = 09:30Z
        { zeit: 'kaputt' },
      ]),
    ).toBe('2026-12-14T10:30:00+01:00');
    expect(juengsteFreigabe([])).toBeNull();
    expect(juengsteFreigabe([{ zeit: 'kaputt' }])).toBeNull();
  });
});

describe('statusZeile', () => {
  it('kein Status → keine Zeile (Website ohne Bau-Dienst, kein Recht, nie gelaufen)', () => {
    expect(statusZeile(null, JETZT, null, BERLIN)).toBeNull();
    expect(statusZeile(null, JETZT, vor(MIN), BERLIN)).toBeNull();
  });

  it('„Online seit 14.12., 10:02“: hochgeladen, keine jüngere Freigabe', () => {
    expect(statusZeile(status(), JETZT, null, BERLIN)).toEqual({
      text: 'Online seit 14.12., 10:02',
      ton: 'ruhig',
    });
  });

  it('auch „online-unveraendert“ zeigt „Online seit“ – aus `onlineSeit`, nicht aus `zeit`', () => {
    expect(
      statusZeile(status({ ergebnis: 'online-unveraendert' }), JETZT, null, BERLIN)?.text,
    ).toBe('Online seit 14.12., 10:02');
  });

  it('ohne `onlineSeit` (erster Lauf bei schon online stehender Website): „Die Website ist online.“, nichts erfunden', () => {
    const s = status({ ergebnis: 'online-unveraendert' });
    delete s.onlineSeit;
    expect(statusZeile(s, JETZT, null, BERLIN)).toEqual({
      text: 'Die Website ist online.',
      ton: 'ruhig',
    });
  });

  it('Zeitzone der Gemeinde, nicht die des Geräts – und das Datum kippt mit: 23:30 UTC ist in Berlin schon der 15.', () => {
    const s = status({ onlineSeit: '2026-12-14T23:30:00Z' });
    expect(statusZeile(s, JETZT, null, BERLIN)?.text).toBe('Online seit 15.12., 00:30');
    expect(statusZeile(s, JETZT, null, 'America/New_York')?.text).toBe('Online seit 14.12., 18:30');
  });

  it('„Wird gerade online gestellt …“: eine Freigabe ist jünger als das, was der Lauf gesehen hat – und höchstens 15 Minuten alt', () => {
    expect(statusZeile(status(), JETZT, vor(MIN), BERLIN)).toEqual({
      text: 'Wird gerade online gestellt …',
      ton: 'ruhig',
    });
  });

  it('Grenze 15 Minuten: knapp darunter „wird gestellt“, ab 15 Minuten „nicht gemeldet“', () => {
    const s = status({ zeit: vor(40 * MIN), freigabeZeit: vor(40 * MIN) });
    expect(statusZeile(s, JETZT, vor(WARTEN_MS - 1), BERLIN)?.text).toBe(
      'Wird gerade online gestellt …',
    );
    const z = statusZeile(s, JETZT, vor(WARTEN_MS), BERLIN);
    expect(z?.ton).toBe('warnung');
    expect(z?.text).toMatch(/^Der Bau-Dienst hat sich seit 14\.12\., 10:20 nicht gemeldet$/);
  });

  it('der Vergleich rechnet mit `freigabeZeit`, nicht mit `zeit`: gehen die Uhren auseinander, gibt es keinen falschen Alarm', () => {
    // Der Dienst hat die Freigabe um 09:59:00Z gesehen (`freigabeZeit`) – seine Uhr ging 3 Minuten vor (`zeit` 10:02).
    const s = status({ zeit: '2026-12-14T10:02:00Z', freigabeZeit: '2026-12-14T09:59:00Z' });
    expect(statusZeile(s, JETZT, '2026-12-14T09:59:00Z', BERLIN)?.text).toBe(
      'Online seit 14.12., 10:02',
    );
  });

  it('Freigabe nach dem Lauf, aber der Lauf hat nichts gesehen (alte Werte ohne `freigabeZeit`): es gilt `zeit`', () => {
    const s = status();
    delete s.freigabeZeit;
    expect(statusZeile(s, JETZT, vor(MIN), BERLIN)?.text).toBe('Wird gerade online gestellt …');
    expect(statusZeile(s, JETZT, vor(5 * MIN), BERLIN)?.text).toBe('Online seit 14.12., 10:02');
  });

  it('„Online stellen gescheitert: …“ in Warnfarbe – bleibt, bis ein erfolgreicher Lauf ihn ersetzt', () => {
    const s = status({ ergebnis: 'abgebrochen', meldung: 'Umschalten fehlgeschlagen.' });
    expect(statusZeile(s, JETZT, null, BERLIN)).toEqual({
      text: 'Online stellen gescheitert: Umschalten fehlgeschlagen.',
      ton: 'warnung',
    });
    // Ohne Meldung ohne Doppelpunkt und ohne „undefined“.
    expect(statusZeile(status({ ergebnis: 'abgebrochen' }), JETZT, null, BERLIN)?.text).toBe(
      'Online stellen gescheitert',
    );
  });

  it('gescheitert und danach eine Freigabe: erst „wird gestellt“ (15 Minuten), dann wieder der Fehler – der Dienst läuft ja', () => {
    const s = status({ ergebnis: 'abgebrochen', meldung: 'kaputt', freigabeZeit: vor(40 * MIN) });
    expect(statusZeile(s, JETZT, vor(MIN), BERLIN)?.text).toBe('Wird gerade online gestellt …');
    expect(statusZeile(s, JETZT, vor(30 * MIN), BERLIN)?.text).toBe(
      'Online stellen gescheitert: kaputt',
    );
  });

  it('Grenze 24 Stunden: genau 24 h noch die normale Zeile, eine Millisekunde mehr „nicht gemeldet“ – auch bei altem Fehler', () => {
    expect(statusZeile(status({ zeit: vor(VERALTET_MS) }), JETZT, null, BERLIN)?.text).toMatch(
      /^Online seit/,
    );
    const alt = statusZeile(status({ zeit: vor(VERALTET_MS + 1) }), JETZT, null, BERLIN);
    expect(alt).toEqual({
      text: 'Der Bau-Dienst hat sich seit 13.12., 10:59 nicht gemeldet',
      ton: 'warnung',
    });
    expect(
      statusZeile(
        status({ zeit: vor(VERALTET_MS + 1), ergebnis: 'abgebrochen', meldung: 'alt' }),
        JETZT,
        null,
        BERLIN,
      )?.text,
    ).toMatch(/nicht gemeldet$/);
  });

  it('`angehalten` (W5-4b-1): Warnfarbe, Zeit aus der Marke in der Uhr der Gemeinde (14:10 UTC = 15:10 Berlin)', () => {
    const s = status({ ergebnis: 'angehalten', angehaltenSeit: '2026-12-14T14:10:00.000Z' });
    expect(statusZeile(s, JETZT, null, BERLIN)).toEqual({
      text: 'Online-Stellen ist angehalten (seit 14.12., 15:10) – neue Freigaben gehen erst danach online.',
      ton: 'warnung',
    });
  });

  it('`angehalten` ohne Zeit: ohne Klammer, nichts erfunden', () => {
    expect(statusZeile(status({ ergebnis: 'angehalten' }), JETZT, null, BERLIN)).toEqual({
      text: 'Online-Stellen ist angehalten – neue Freigaben gehen erst danach online.',
      ton: 'warnung',
    });
  });

  it('`angehalten` gilt auch mit wartender Freigabe (kein „wird gerade online gestellt“, keine „nicht gemeldet“-Warnung) – aber nach 24 Stunden Funkstille gilt „nicht gemeldet“', () => {
    const s = status({ ergebnis: 'angehalten', angehaltenSeit: '2026-12-14T08:00:00.000Z' });
    expect(statusZeile(s, JETZT, vor(MIN), BERLIN)?.text).toMatch(/^Online-Stellen ist angehalten/);
    expect(statusZeile(s, JETZT, vor(30 * MIN), BERLIN)?.text).toMatch(
      /^Online-Stellen ist angehalten/,
    );
    const alt = status({ ergebnis: 'angehalten', zeit: vor(25 * 3_600_000) });
    expect(statusZeile(alt, JETZT, null, BERLIN)?.text).toMatch(/nicht gemeldet/);
  });

  it('`angehaltenSeit` ist Teil des Werts: wird geschrieben und gelesen, eine unlesbare Zeit macht den Wert ungültig', () => {
    const ok = status({ ergebnis: 'angehalten', angehaltenSeit: '2026-12-14T14:10:00.000Z' });
    expect(bauStatusSchema.parse(ok).angehaltenSeit).toBe('2026-12-14T14:10:00.000Z');
    expect(bauStatusSchema.safeParse({ ...ok, angehaltenSeit: 'gestern' }).success).toBe(false);
  });
});

describe('schreiberHinweis (W5-4d-1)', () => {
  const MAC = { kennung: 'mac', zeit: vor(5 * MIN) };
  it('mit zweitem Schreiber: Warnfarbe, der gemeinsame Wortlaut', () => {
    expect(schreiberHinweis(status({ zweiterSchreiber: MAC }), JETZT)).toEqual({
      text: 'Ein zweiter Bau-Dienst (mac) schreibt auf diesen Webspace.',
      ton: 'warnung',
    });
    expect(zweiterSchreiberText('mac')).toBe(
      schreiberHinweis(status({ zweiterSchreiber: MAC }), JETZT)?.text,
    );
  });

  it('nichts: ohne Status, ohne Feld, bei einem Status älter als 24 Stunden – eine alte Zeit im Feld selbst zählt nicht', () => {
    expect(schreiberHinweis(null, JETZT)).toBeNull();
    expect(schreiberHinweis(status(), JETZT)).toBeNull();
    expect(
      schreiberHinweis(status({ zeit: vor(VERALTET_MS + 1), zweiterSchreiber: MAC }), JETZT),
    ).toBeNull();
    expect(
      schreiberHinweis(
        status({ zweiterSchreiber: { kennung: 'mac', zeit: vor(5 * 3_600_000) } }),
        JETZT,
      ),
    ).not.toBeNull();
  });
});

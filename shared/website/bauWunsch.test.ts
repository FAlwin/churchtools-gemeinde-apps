import { describe, expect, it } from 'vitest';
import {
  BAUSTATUS_ART,
  WARTEN_MS,
  bauStatusAusWerten,
  bauStatusSchema,
  bauStatusSchreiben,
  type BauStatus,
} from './bauStatus';
import {
  BAUWUNSCH_ART,
  bauLage,
  bauWunschAusWerten,
  bauWunschLesen,
  bauWunschSchema,
  bauWunschSchreiben,
  wunschNeu,
  type BauWunsch,
} from './bauWunsch';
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
    zeit: vor(MIN),
    ergebnis: 'online-unveraendert',
    onlineSeit: '2026-12-14T09:02:00Z',
    ...extra,
  });
const wunsch = (extra: Partial<BauWunsch> = {}): BauWunsch =>
  bauWunschSchema.parse({
    art: BAUWUNSCH_ART,
    fassung: 1,
    aktion: 'zurueckschalten',
    zeit: vor(2 * MIN),
    ...extra,
  });

describe('Wunsch: Schema und Lesen', () => {
  it('Form: art, fassung, aktion, zeit – keine Person, keine zweite Aktion, keine Zeit, die keine ist', () => {
    expect(wunsch()).toEqual({
      art: 'website-bauwunsch',
      fassung: 1,
      aktion: 'zurueckschalten',
      zeit: vor(2 * MIN),
    });
    expect(bauWunschSchema.safeParse({ ...wunsch(), aktion: 'loeschen' }).success).toBe(false);
    expect(bauWunschSchema.safeParse({ ...wunsch(), zeit: 'gestern' }).success).toBe(false);
  });

  it('beschädigt = kein Wunsch (nie ein Fehler); bei mehreren gilt die kleinste ID; der Status daneben ist kein Wunsch', () => {
    const w = (id: number, value: string) => ({ id, dataCategoryId: 1, value });
    expect(bauWunschAusWerten([w(1, 'kein JSON')])).toBeNull();
    expect(
      bauWunschAusWerten([w(1, JSON.stringify({ art: BAUWUNSCH_ART, fassung: 1 }))]),
    ).toBeNull();
    expect(bauWunschAusWerten([w(1, JSON.stringify(status()))])).toBeNull();
    expect(
      bauWunschAusWerten([
        w(9, JSON.stringify(wunsch({ aktion: 'fortsetzen' }))),
        w(4, JSON.stringify(wunsch())),
        w(2, JSON.stringify(status())),
      ])?.aktion,
    ).toBe('zurueckschalten');
  });
});

describe('Wunsch schreiben', () => {
  it('nichts da: legt EINEN Wert an (POST), nachgelesen', async () => {
    const s = fakeSpeicher();
    const w = await bauWunschSchreiben(s.port, 7, 1, 'zurueckschalten', JETZT);
    expect(s.schreibzugriffe()).toEqual(['POST']);
    expect(await bauWunschLesen(s.port, 7, 1)).toEqual(w);
    expect(w.zeit).toBe(JETZT.toISOString());
  });

  it('ein Wunsch ist da: ersetzt ihn (PUT, kleinste ID) – es gibt nie zwei; der Status im selben Topf bleibt unberührt', async () => {
    const s = fakeSpeicher();
    const statusId = s.lege(JSON.stringify(status()));
    await bauWunschSchreiben(s.port, 7, 1, 'zurueckschalten', new Date(vor(10 * MIN)));
    s.neuesLog();
    await bauWunschSchreiben(s.port, 7, 1, 'fortsetzen', JETZT);
    // Wert 1 = Status, Wert 2 = Wunsch – geändert wird der Wunsch (2), nie der Status (1).
    expect(statusId).toBe(1);
    expect(s.schreibzugriffe()).toEqual(['PUT 2']);
    expect(s.werte).toHaveLength(2);
    expect(bauStatusAusWerten(s.werte)).toEqual(status());
    expect(bauWunschAusWerten(s.werte)?.aktion).toBe('fortsetzen');
  });

  it('ein beschädigter Wunsch wird überschrieben (PUT), nicht danebengelegt', async () => {
    const s = fakeSpeicher();
    const id = s.lege(JSON.stringify({ art: BAUWUNSCH_ART, fassung: 1, aktion: 'quatsch' }));
    await bauWunschSchreiben(s.port, 7, 1, 'fortsetzen', JETZT);
    expect(s.schreibzugriffe()).toEqual([`PUT ${id}`]);
    expect(bauWunschAusWerten(s.werte)?.aktion).toBe('fortsetzen');
  });

  it('die Zeit ist nie früher als die des vorigen Wunsches: geht die Uhr einer Person nach, wird ihr Klick trotzdem „neu“', async () => {
    const s = fakeSpeicher();
    const zukunft = new Date(JETZT.getTime() + 5 * MIN);
    const erster = await bauWunschSchreiben(s.port, 7, 1, 'zurueckschalten', zukunft);
    // Zweite Person, Uhr 5 Minuten nach: ihre `jetzt` liegt VOR der Zeit des ersten Wunsches.
    const zweiter = await bauWunschSchreiben(s.port, 7, 1, 'fortsetzen', JETZT);
    expect(Date.parse(zweiter.zeit)).toBeGreaterThan(Date.parse(erster.zeit));
    expect(wunschNeu(zweiter, erster.zeit)).toBe(true);
  });

  it('übernimmt ChurchTools das Schreiben nicht (200 ohne Wirkung), wirft es 502 – ein Erfolgssignal ist kein Beleg', async () => {
    const s = fakeSpeicher();
    const port = { ...s.port, schreibe: () => Promise.resolve() };
    await expect(bauWunschSchreiben(port, 7, 1, 'fortsetzen', JETZT)).rejects.toMatchObject({
      status: 502,
    });
  });

  it('403 (kein Recht) und 503 werden geworfen und lassen den alten Wunsch stehen', async () => {
    const s = fakeSpeicher();
    await bauWunschSchreiben(s.port, 7, 1, 'zurueckschalten', new Date(vor(10 * MIN)));
    for (const code of [403, 503]) {
      s.steuerung.ausfall = (z) => (z.art === 'PUT' ? fehlerMit(code) : undefined);
      await expect(bauWunschSchreiben(s.port, 7, 1, 'fortsetzen', JETZT)).rejects.toMatchObject({
        status: code,
      });
      expect(bauWunschAusWerten(s.werte)?.aktion).toBe('zurueckschalten');
    }
  });

  it('der Wunsch zerstört den Status nicht, auch nicht, wenn der Status die kleinere ID hat (Schreiben auf die Art, nicht auf die ID)', async () => {
    const s = fakeSpeicher();
    await bauStatusSchreiben(s.port, 7, 1, status());
    await bauWunschSchreiben(s.port, 7, 1, 'fortsetzen', JETZT);
    await bauWunschSchreiben(s.port, 7, 1, 'zurueckschalten', JETZT);
    expect(bauStatusAusWerten(s.werte)).toEqual(status());
  });
});

describe('Status-Quittung: Schema', () => {
  it('Status mit wunschZeit/wunschMeldung wird geschrieben und nachgelesen (Schlüsselfolge des Aufrufers ist egal)', async () => {
    const s = fakeSpeicher();
    // Absichtlich andere Schlüsselfolge als im Schema.
    const roh = {
      wunschZeit: vor(MIN),
      wunschMeldung: 'keine ältere Version',
      ergebnis: 'angehalten',
      zeit: vor(MIN),
      fassung: 1,
      art: BAUSTATUS_ART,
    } as unknown as BauStatus;
    await bauStatusSchreiben(s.port, 7, 1, roh);
    expect(bauStatusAusWerten(s.werte)).toMatchObject({
      wunschZeit: vor(MIN),
      wunschMeldung: 'keine ältere Version',
    });
  });
});

describe('wunschNeu', () => {
  it('ohne Wunsch nie; ohne Quittung immer; sonst nur, wenn der Wunsch jünger ist', () => {
    expect(wunschNeu(null, undefined)).toBe(false);
    expect(wunschNeu(wunsch(), undefined)).toBe(true);
    expect(wunschNeu(wunsch(), wunsch().zeit)).toBe(false);
    expect(wunschNeu(wunsch(), vor(MIN))).toBe(false);
    expect(wunschNeu(wunsch(), vor(3 * MIN))).toBe(true);
  });
});

describe('bauLage – Zeile und Knopf aus einer Rechnung', () => {
  it('kein Status (kein Bau-Dienst): keine Zeile, kein Knopf – auch mit Wunsch', () => {
    expect(bauLage(null, null, JETZT, null, BERLIN)).toEqual({ zeile: null, aktion: null });
    expect(bauLage(null, wunsch(), JETZT, null, BERLIN)).toEqual({ zeile: null, aktion: null });
  });

  it('läuft normal: die Zeile von `statusZeile`, der Knopf bietet „Zurückschalten“', () => {
    expect(bauLage(status(), null, JETZT, null, BERLIN)).toEqual({
      zeile: { text: 'Online seit 14.12., 10:02', ton: 'ruhig' },
      aktion: 'zurueckschalten',
    });
  });

  it('angehalten: Warnzeile wie bisher, der Knopf bietet „Fortsetzen“', () => {
    const l = bauLage(
      status({ ergebnis: 'angehalten', angehaltenSeit: '2026-12-14T09:30:00Z' }),
      null,
      JETZT,
      null,
      BERLIN,
    );
    expect(l.aktion).toBe('fortsetzen');
    expect(l.zeile).toMatchObject({ ton: 'warnung' });
    expect(l.zeile?.text).toMatch(/angehalten \(seit 14\.12\., 10:30\)/);
  });

  it('offener Wunsch „Zurückschalten“: „Wird angehalten …“ (ruhig), kein Knopf', () => {
    expect(bauLage(status(), wunsch(), JETZT, null, BERLIN)).toEqual({
      zeile: { text: 'Wird angehalten …', ton: 'ruhig' },
      aktion: null,
    });
  });

  it('offener Wunsch „Fortsetzen“: „Wird fortgesetzt …“, kein Knopf', () => {
    expect(
      bauLage(
        status({ ergebnis: 'angehalten' }),
        wunsch({ aktion: 'fortsetzen' }),
        JETZT,
        null,
        BERLIN,
      ),
    ).toEqual({ zeile: { text: 'Wird fortgesetzt …', ton: 'ruhig' }, aktion: null });
  });

  it('Grenze 15 Minuten: knapp darunter noch „Wird angehalten …“, ab 15 Minuten die Warnung mit dem Beginn', () => {
    expect(
      bauLage(status(), wunsch({ zeit: vor(WARTEN_MS) }), JETZT, null, BERLIN).zeile?.text,
    ).toBe('Wird angehalten …');
    const spaet = bauLage(status(), wunsch({ zeit: vor(WARTEN_MS + 1) }), JETZT, null, BERLIN);
    expect(spaet.zeile).toEqual({
      text: 'Der Bau-Dienst hat den Wunsch noch nicht ausgeführt (seit 14.12., 10:44)',
      ton: 'warnung',
    });
    expect(spaet.aktion).toBeNull();
  });

  it('quittiert (wunschZeit = Zeit des Wunsches): keine „Wird …“-Zeile mehr, der Knopf ist wieder da', () => {
    const w = wunsch();
    const l = bauLage(
      status({ ergebnis: 'angehalten', wunschZeit: w.zeit }),
      w,
      JETZT,
      null,
      BERLIN,
    );
    expect(l.zeile?.text).not.toMatch(/Wird/);
    expect(l.aktion).toBe('fortsetzen');
  });

  it('ein NEUERER Wunsch nach einer Quittung ist wieder offen', () => {
    const l = bauLage(
      status({ wunschZeit: vor(10 * MIN) }),
      wunsch({ zeit: vor(MIN) }),
      JETZT,
      null,
      BERLIN,
    );
    expect(l.zeile?.text).toBe('Wird angehalten …');
  });

  it('quittiert, aber nicht ausführbar: die Meldung in Warnfarbe (24 Stunden), der Knopf bleibt', () => {
    const w = wunsch();
    const s = status({
      wunschZeit: w.zeit,
      wunschMeldung: 'Unter v1 gibt es keine ältere Version.',
    });
    expect(bauLage(s, w, JETZT, null, BERLIN)).toEqual({
      zeile: {
        text: 'Zurückschalten und anhalten ist nicht gelungen: Unter v1 gibt es keine ältere Version.',
        ton: 'warnung',
      },
      aktion: 'zurueckschalten',
    });
    // Zu alt: wieder die gewöhnliche Zeile.
    const alt = wunsch({ zeit: vor(25 * 60 * MIN) });
    expect(
      bauLage({ ...s, wunschZeit: alt.zeit }, alt, JETZT, null, BERLIN).zeile?.text,
    ).not.toMatch(/nicht gelungen/);
    // Die Meldung gehört zu GENAU dem Wunsch, den sie quittiert hat – ein anderer Wunsch zeigt sie nicht.
    expect(bauLage({ ...s, wunschZeit: vor(30 * MIN) }, w, JETZT, null, BERLIN).zeile?.text).toBe(
      'Wird angehalten …',
    );
  });
});

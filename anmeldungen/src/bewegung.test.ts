import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { absagePlan, nachrueckPlan, type NachlassWahl } from '@shared/anmeldung/bewegung';
import { anmeldungenAus, type MitgliedRoh } from '@shared/anmeldung/liste';
import { STICHTAG, e, mitglieder, stand } from '@shared/anmeldung/liste.testdaten';
import { aufschluesselungMitHand } from '@shared/anmeldung/zahlung';
import { absagenLassen, nachrueckenLassen } from './bewegung';

/**
 * Nachrücken und Absagen schreiben (A7-3) gegen ein nachgestelltes ChurchTools – so, wie es am 19.10.2026 gemessen
 * wurde: PATCH ändert nur, was geschickt wird; DELETE entfernt (danach 404); PUT nimmt mit Feldern wieder auf.
 */
vi.mock('@ui/ct/verbindung', () => ({ ctAnfrage: vi.fn(), ctDaten: vi.fn() }));
// Platz ist da – die Grenze samt Reihenfolge prüft `grenzeAnheben.test.ts`.
vi.mock('./grenzeAnheben', () => ({
  platzSchaffen: vi.fn(async () => ({ belegt: null, zurueck: async () => {} })),
}));
const ct = vi.mocked(V);

const HEUTE = '2026-10-19';
const JONAS = 10;
const LENA = 11;
let gruppe: Map<number, MitgliedRoh>;
/** ChurchTools tut so, als ob – übernimmt aber nichts (Status bzw. Entfernen). */
let schlucken = false;
/** Nur das Entfernen geht ins Leere (alles andere wirkt). */
let keinLoeschen = false;
/** Nur der neue Status geht ins Leere. */
let keinStatus = false;

function laden(roh: MitgliedRoh[]) {
  gruppe = new Map(roh.map((m) => [m.personId!, structuredClone(m)]));
}
const feld = (personId: number, id: number) =>
  gruppe.get(personId)?.fields?.find((f) => Number(f.id) === id)?.value ?? null;

beforeEach(() => {
  schlucken = false;
  keinLoeschen = false;
  keinStatus = false;
  ct.ctDaten.mockImplementation(async (pfad: string) => {
    const m = gruppe.get(Number(/members\/(\d+)/.exec(pfad)![1]));
    if (!m) throw new ApiError(404, 'nicht gefunden');
    return structuredClone(m);
  });
  ct.ctAnfrage.mockImplementation(async (pfad: string, init?: RequestInit) => {
    const pid = Number(/members\/(\d+)/.exec(pfad)![1]);
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    if (schlucken) return null;
    if (init?.method === 'DELETE') {
      if (!keinLoeschen) gruppe.delete(pid);
    } else if (init?.method === 'PUT') {
      // Wie gemessen (28.10.2026): nur anlegen, nie überschreiben; Ändern geht über PATCH.
      if (body.only_add !== true)
        throw new Error('PUT ohne only_add – Ändern per PUT ist veraltet');
      if (gruppe.has(pid)) throw new ApiError(403, 'Die Person ist bereits in der Gruppe');
      gruppe.set(pid, {
        personId: pid,
        groupTypeRoleId: body.groupTypeRoleId as number,
        groupMemberStatus: body.groupMemberStatus as string,
        waitinglistPosition: (body.waitinglistPosition as number) ?? null,
        fields: Object.entries((body.fields ?? {}) as Record<string, unknown>).map(
          ([id, value]) => ({
            id: Number(id),
            value,
          }),
        ),
      });
    } else {
      const m = gruppe.get(pid);
      if (!m) throw new ApiError(404, 'nicht in der Gruppe');
      if (body.groupMemberStatus && !keinStatus)
        m.groupMemberStatus = body.groupMemberStatus as string;
      for (const [id, w] of Object.entries((body.fields ?? {}) as Record<string, unknown>)) {
        const wert = typeof w === 'boolean' ? (w ? '1' : '0') : w;
        const f = m.fields!.find((y) => Number(y.id) === Number(id));
        if (f) f.value = wert;
        else m.fields!.push({ id: Number(id), value: wert });
      }
    }
    return null;
  });
});

const anmeldung = (x = e()) => anmeldungenAus(x, stand([...gruppe.values()]), STICHTAG)[0];

describe('nachrueckenLassen', () => {
  it('Lena rückt nach – aktiv, eigene Zahlung offen', async () => {
    const x = e();
    laden(mitglieder('AAAAAA', [true, false], JONAS, { bezahlt: true }));
    const plan = nachrueckPlan(x, anmeldung(x), LENA, { belegt: 1, max: 10, wartende: [] }, HEUTE);
    await nachrueckenLassen(165, x, plan);
    expect(gruppe.get(LENA)!.groupMemberStatus).toBe('active');
    expect([feld(LENA, x.ctFelder.betrag), feld(LENA, x.ctFelder.bezahlt)]).toEqual([
      '6,00 €',
      '0',
    ]);
    // Die Zahlung der Anmeldung (bei Jonas, bezahlt) bleibt.
    expect(feld(JONAS, x.ctFelder.bezahlt)).toBe('1');
  });

  it('der Platz wird nicht übernommen → Fehler, und die Zahlung kommt wieder weg', async () => {
    const x = e();
    laden(mitglieder('AAAAAA', [true, false], JONAS));
    const plan = nachrueckPlan(x, anmeldung(x), LENA, { belegt: 1, max: 10, wartende: [] }, HEUTE);
    keinStatus = true;
    await expect(nachrueckenLassen(165, x, plan)).rejects.toThrow(
      /das Nachrücken nicht übernommen/,
    );
    expect([gruppe.get(LENA)!.groupMemberStatus, feld(LENA, x.ctFelder.betrag)]).toEqual([
      'waiting',
      null,
    ]);
  });
});

describe('geerbte Zahlung', () => {
  it('Jonas (bezahlt) sagt ab, Lena wartet und rückt später nach → ihre 6 € sind offen, nicht „bezahlt“', async () => {
    const x = e();
    laden(mitglieder('AAAAAA', [true, false], JONAS, { bezahlt: true }));
    await absagenLassen(165, x, absagePlan(x, anmeldung(x), JONAS, HEUTE));
    const plan = nachrueckPlan(x, anmeldung(x), LENA, { belegt: 0, max: 10, wartende: [] }, HEUTE);
    await nachrueckenLassen(165, x, plan);
    expect([feld(LENA, x.ctFelder.betrag), feld(LENA, x.ctFelder.bezahlt)]).toEqual([
      '6,00 €',
      '0',
    ]);
    expect(feld(LENA, x.ctFelder.zahlart)).toBeNull();
  });
});

describe('absagenLassen', () => {
  it('Lena sagt ab: Zahlung bei Jonas neu, Lena weg; Rückgängig holt sie mit allen Antworten zurück', async () => {
    const x = e();
    laden(mitglieder('AAAAAA', [true, true], JONAS));
    const lenaVorher = structuredClone(gruppe.get(LENA)!);
    const zurueck = await absagenLassen(165, x, absagePlan(x, anmeldung(x), LENA, HEUTE));
    expect(gruppe.has(LENA)).toBe(false);
    expect(feld(JONAS, x.ctFelder.betrag)).toBe('6,00 €');
    await zurueck();
    expect(gruppe.get(LENA)!.groupMemberStatus).toBe('active');
    expect(feld(LENA, x.ctFelder.foto)).toBe(
      lenaVorher.fields!.find((f) => Number(f.id) === x.ctFelder.foto)!.value,
    );
    expect(feld(JONAS, x.ctFelder.betrag)).toBe('12,00 €');
  });

  it('die erste Person sagt ab → Kontakt, Unterschrift, Zahlung gehen an die nächste', async () => {
    const x = e();
    laden(mitglieder('AAAAAA', [true, true], JONAS, { bezahlt: true }));
    const unterschrift = feld(JONAS, x.ctFelder['sign.daten']);
    const zurueck = await absagenLassen(165, x, absagePlan(x, anmeldung(x), JONAS, HEUTE));
    expect([
      feld(LENA, x.ctFelder.kontakt),
      feld(LENA, x.ctFelder['sign.daten']),
      feld(LENA, x.ctFelder.bezahlt),
      feld(LENA, x.ctFelder.betrag),
    ]).toEqual(['Maria Beispiel', unterschrift, '1', '6,00 €']);
    expect(anmeldung(x).zahlungBei).toBe(LENA);
    // Rückgängig: Jonas zurück, Lenas Felder wie vorher (leer).
    await zurueck();
    expect([feld(JONAS, x.ctFelder.kontakt), feld(LENA, x.ctFelder.kontakt)]).toEqual([
      'Maria Beispiel',
      null,
    ]);
  });

  it.each([
    [false, false, '0'],
    [true, false, '1'],
    [false, true, '1'],
    [true, true, '1'],
  ])(
    'Lena hat schon eine eigene Zahlung (Anmeldung bezahlt: %s, Lena bezahlt: %s) → nichts geht verloren, Rückgängig stellt beide her',
    async (hauptBezahlt, lenaBezahlt, bezahlt) => {
      const x = e();
      laden(mitglieder('AAAAAA', [true, false], JONAS, { bezahlt: hauptBezahlt }));
      const nach = nachrueckPlan(
        x,
        anmeldung(x),
        LENA,
        { belegt: 1, max: 10, wartende: [] },
        HEUTE,
      );
      await nachrueckenLassen(165, x, nach);
      if (lenaBezahlt)
        gruppe.get(LENA)!.fields!.find((f) => Number(f.id) === x.ctFelder.bezahlt)!.value = '1';
      const zahlungen = () =>
        anmeldung(x).zahlungen.map((z) => [z.personId, z.wofuer, z.betragCent, z.bezahlt]);
      const vorher = zahlungen();
      const zurueck = await absagenLassen(165, x, absagePlan(x, anmeldung(x), JONAS, HEUTE));
      expect([feld(LENA, x.ctFelder.betrag), feld(LENA, x.ctFelder.bezahlt)]).toEqual([
        '6,00 €',
        bezahlt,
      ]);
      expect(zahlungen()).toEqual([[LENA, 'anmeldung', 600, bezahlt === '1']]);
      expect(feld(LENA, x.ctFelder.kontakt)).toBe('Maria Beispiel');
      // „Bezahlt“ geht als true/false zurück, wie gemessen – nicht als Text „1“.
      ct.ctAnfrage.mockClear();
      await zurueck();
      const rueck = ct.ctAnfrage.mock.calls
        .filter(([pfad, init]) => pfad.includes(`members/${LENA}`) && init?.method === 'PATCH')
        .map(([, init]) => (JSON.parse(String(init!.body)) as { fields: object }).fields);
      expect(rueck).toEqual([expect.objectContaining({ [x.ctFelder.bezahlt]: lenaBezahlt })]);
      expect(zahlungen()).toEqual(vorher);
    },
  );

  // 2 € von Hand statt 12 €, bezahlt. Bleibt der Nachlass: 0 €. Ohne: 6 €, davon 2 € bezahlt – also wieder offen.
  it.each<[number, NachlassWahl, string, string]>([
    [LENA, 'behalten', '0,00 €', '1'],
    [LENA, 'ohne', '6,00 €', '0'],
    [JONAS, 'behalten', '0,00 €', '1'],
    [JONAS, 'ohne', '6,00 €', '0'],
  ])(
    'Betrag von Hand, bezahlt (%i sagt ab, %s) → %s; Rückgängig stellt Betrag, Vermerk und „bezahlt“ her',
    async (wer, wahl, betrag, bezahlt) => {
      const x = e();
      const f = x.ctFelder;
      const roh = mitglieder('AAAAAA', [true, true], JONAS, { bezahlt: true });
      for (const y of roh[0].fields!) {
        if (Number(y.id) === f.betrag) y.value = '2,00 €';
        if (Number(y.id) === f.aufschluesselung)
          y.value = aufschluesselungMitHand(y.value as string, 200, HEUTE);
      }
      laden(roh);
      const wo = (id: number) =>
        [f.betrag, f.aufschluesselung, f.bezahlt, f.bezahltAm, f.zahlart].map((k) => feld(id, k!));
      const vorher = [wo(JONAS), wo(LENA)];
      const plan = absagePlan(x, anmeldung(x), wer, HEUTE, wahl);
      const zurueck = await absagenLassen(165, x, plan);
      const bleibt = wer === LENA ? JONAS : LENA;
      expect([feld(bleibt, f.betrag), feld(bleibt, f.bezahlt!)]).toEqual([betrag, bezahlt]);
      expect(feld(bleibt, f.zahlart!)).toBe(bezahlt === '1' ? 'Bar' : null);
      await zurueck();
      const nachher = [wo(JONAS), wo(LENA)];
      const leer = (v: unknown) => (v === '0' || v === '' ? null : v);
      expect(nachher.map((z) => z.map(leer))).toEqual(vorher.map((z) => z.map(leer)));
    },
  );

  it('F5c: eine Mehrfachauswahl der Anmeldung (Liste) geht bei der Übergabe mit und kommt mit „Rückgängig“ zurück', async () => {
    const x = e();
    x.formular.anmeldung.push({
      id: 'tage',
      art: 'eigen',
      typ: 'multi',
      frage: 'Mitfahrt',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: ['Hin', 'Zurück'],
    });
    x.ctFelder = { ...x.ctFelder, tage: 700 };
    laden(mitglieder('AAAAAA', [true, true], JONAS));
    gruppe.get(JONAS)!.fields!.push({ id: 700, value: ['1', '2'] });
    const zurueck = await absagenLassen(165, x, absagePlan(x, anmeldung(x), JONAS, HEUTE));
    expect(feld(LENA, 700)).toEqual(['1', '2']);
    await zurueck();
    expect(feld(JONAS, 700)).toEqual(['1', '2']);
    expect(feld(LENA, 700)).toBeNull();
  });

  it('wer wartet, kommt auf denselben Platz zurück', async () => {
    const x = e();
    laden(mitglieder('AAAAAA', [true, false], JONAS));
    const zurueck = await absagenLassen(165, x, absagePlan(x, anmeldung(x), LENA, HEUTE));
    await zurueck();
    expect([gruppe.get(LENA)!.groupMemberStatus, gruppe.get(LENA)!.waitinglistPosition]).toEqual([
      'waiting',
      1,
    ]);
  });

  it('Entfernen nicht übernommen → Fehler statt „abgesagt“', async () => {
    const x = e();
    laden(mitglieder('AAAAAA', [true, true], JONAS));
    const plan = absagePlan(x, anmeldung(x), LENA, HEUTE);
    keinLoeschen = true;
    await expect(absagenLassen(165, x, plan)).rejects.toThrow(/die Absage nicht übernommen/);
    // Lena ist noch da – und die neue Zahlung bei Jonas wieder weg: nichts halb geändert.
    expect(gruppe.has(LENA)).toBe(true);
    expect(feld(JONAS, x.ctFelder.betrag)).toBe('12,00 €');
  });
});

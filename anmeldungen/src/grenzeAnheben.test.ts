import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { grenzLage, type Begrenzung } from '@shared/anmeldung/begrenzung';
import { familiePlan, nachrueckPlan } from '@shared/anmeldung/bewegung';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  anmeldungenAus,
  listenZahlen,
  type ListenAnmeldung,
  type MitgliedRoh,
} from '@shared/anmeldung/liste';
import { NR, STICHTAG, e as eListe, mitglieder, stand } from '@shared/anmeldung/liste.testdaten';
import { handPlatz } from '@shared/anmeldung/vonHand';
import { nachrueckenLassen } from './bewegung';
import { nachgeruecktCent, nachgeruecktText } from './nachgerueckt';
import { vonHandAnmelden } from './vonHand';

/**
 * **Erst die Grenze anheben, dann zulassen** (Alwin, 30.12.2026) – gegen ein nachgestelltes ChurchTools, für jeden Weg
 * des Teams und beide Begrenzungen. `log` hält fest, was in welcher Reihenfolge geschrieben wurde.
 */
const ct = vi.hoisted(() => ({
  e: null as unknown as Record<string, unknown> & {
    begrenzung?: { anmeldungen: number; personen: number | null };
  },
  max: null as number | null,
  log: [] as string[],
  darf: true,
  /** Was scheitert: `grenze` (Schreiben), `grenzeStill` (200, aber nicht übernommen), `status:<id>`, `put`. */
  kaputt: new Map<string, Error>(),
}));
vi.mock('@ui/ct/verbindung', () => ({
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
  istUeberlastet: () => false,
}));
vi.mock('./einrichten', () => {
  const schreiben = () => {
    const x = ct.kaputt.get('grenze');
    if (x) throw x;
  };
  class NichtUebernommen extends Error {
    constructor(was: string) {
      super(`ChurchTools hat ${was} nicht übernommen.`);
    }
  }
  return {
    NichtUebernommen,
    einstellungenVon: vi.fn(async () => ct.e),
    anfrageRegelVon: vi.fn(async () => ({ an: false, haelt: false })),
    anmeldungVon: vi.fn(async () => ({
      maxPlaetze: ct.max,
      warteliste: true,
      ab: null,
      bis: null,
    })),
    leitungsRollen: vi.fn(async () => new Set([35])),
    darfVeranstaltungEinrichten: vi.fn(async () => ct.darf),
    siehtAlleAnmeldungen: vi.fn(async () => true),
    teilnehmerRolle: vi.fn(async () => 32),
    neuePersonVorgaben: vi.fn(async () => null),
    setzeMaxMembers: vi.fn(async (_id: number, max: number | null) => {
      schreiben();
      if (ct.kaputt.has('grenzeStill')) throw new NichtUebernommen('die Platzzahl');
      ct.max = max;
      ct.log.push(`max:${max}`);
    }),
    aendereEinstellungen: vi.fn(async (_id: number, f: (e: typeof ct.e) => typeof ct.e) => {
      schreiben();
      if (ct.kaputt.has('grenzeStill')) return ct.e;
      ct.e = f(ct.e);
      ct.log.push(`grenze:${ct.e.begrenzung!.anmeldungen}/${ct.e.begrenzung!.personen}`);
      return ct.e;
    }),
  };
});
vi.mock('./mitglieder', () => ({ personenRoh: vi.fn(async () => []) }));
const v = vi.mocked(V);

const HEUTE = '2026-10-19';
const PAUL = 50;
let gruppe: Map<number, MitgliedRoh>;

beforeEach(() => {
  ct.log = [];
  ct.darf = true;
  ct.kaputt.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  v.ctAlleSeiten.mockImplementation(async () => structuredClone([...gruppe.values()]));
  v.ctDaten.mockImplementation(async (pfad: string) => {
    const m = gruppe.get(Number(/members\/(\d+)/.exec(pfad)![1]));
    if (!m) throw new ApiError(404, 'nicht gefunden');
    return structuredClone(m);
  });
  v.ctAnfrage.mockImplementation(async (pfad: string, init?: RequestInit) => {
    const pid = Number(/members\/(\d+)/.exec(pfad)![1]);
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    const felder = Object.entries((body.fields ?? {}) as Record<string, unknown>);
    if (init?.method === 'DELETE') {
      gruppe.delete(pid);
      ct.log.push(`raus:${pid}`);
    } else if (init?.method === 'PUT') {
      const x = ct.kaputt.get('put');
      if (x) throw x;
      gruppe.set(pid, {
        personId: pid,
        groupTypeRoleId: 32,
        groupMemberStatus: body.groupMemberStatus as string,
        waitinglistPosition: (body.waitinglistPosition as number) ?? null,
        fields: felder.map(([id, value]) => ({ id: Number(id), value })),
      });
      ct.log.push(`${body.groupMemberStatus === 'active' ? 'rein' : 'wartet'}:${pid}`);
    } else {
      const m = gruppe.get(pid)!;
      if (body.groupMemberStatus) {
        const x = ct.kaputt.get(`status:${pid}`);
        if (x) throw x;
        m.groupMemberStatus = body.groupMemberStatus as string;
        ct.log.push(`rein:${pid}`);
      }
      const x = felder.length ? ct.kaputt.get(`felder:${pid}`) : undefined;
      if (x) throw x;
      for (const [id, w] of felder) {
        const wert = typeof w === 'boolean' ? (w ? '1' : '0') : w;
        const f = m.fields!.find((y) => Number(y.id) === Number(id));
        if (f) f.value = wert;
        else m.fields!.push({ id: Number(id), value: wert });
      }
    }
    return null;
  });
});

/** `max` ist bei einer Begrenzung nach Anmeldungen nur die Sperrzahl. */
function laden(roh: MitgliedRoh[], max: number | null, begrenzung?: Begrenzung) {
  gruppe = new Map(roh.map((m) => [m.personId!, structuredClone(m)]));
  ct.max = max;
  ct.e = { ...eListe(), ...(begrenzung ? { begrenzung } : {}) };
}
const einst = () => ct.e as unknown as OeffentlicheEinstellungen;
const liste = () => anmeldungenAus(einst(), stand([...gruppe.values()]), STICHTAG);
const mitPlatz = () => [...gruppe.values()].filter((m) => m.groupMemberStatus === 'active').length;
const feld = (pid: number, id: number) =>
  gruppe.get(pid)?.fields?.find((f) => Number(f.id) === id)?.value ?? null;

/** Was die Fenster aus der Liste machen – der Stand, zu dem gefragt wird. */
function lage() {
  const z = listenZahlen(einst(), liste());
  return {
    belegt: z.belegt,
    max: ct.max,
    wartende: liste().flatMap((x) =>
      x.personen
        .filter((p) => p.status === 'wartet')
        .map((p) => ({ personId: p.personId, name: p.vor })),
    ),
    grenze: grenzLage(einst(), z, ct.max),
  };
}
const von = (pid: number): ListenAnmeldung =>
  liste().find((x) => x.personen.some((p) => p.personId === pid))!;

function vonHand(ja: boolean, neueAnmeldung: boolean, warteliste = true) {
  const l = lage();
  const platz = handPlatz({ ...l, wartende: l.wartende.length, warteliste }, ja, neueAnmeldung);
  return () =>
    vonHandAnmelden(
      165,
      {
        person: { art: 'da', personId: PAUL, geburtstagNachtragen: null },
        felder: { [NR]: neueAnmeldung ? 'PAUL01' : 'AAAAAA' },
        nrFeld: NR,
        platz,
        begrenzung: einst().begrenzung,
        adresse: null,
        anrede: null,
      },
      HEUTE,
    );
}
/** Der Weg mit „Ja“ – gerechnet nach dem Stand jetzt, ausgeführt erst beim Aufruf. */
type Weg = () => () => Promise<unknown>;
const WEGE: { name: string; wer: number; dazu: boolean; weg: Weg }[] = [
  {
    name: 'Nachrücken',
    wer: 20,
    dazu: false,
    weg: () => {
      const e = einst();
      const plan = nachrueckPlan(e, von(20), 20, lage(), HEUTE);
      return () => nachrueckenLassen(165, e, plan);
    },
  },
  // Zurückholen schreibt auf demselben Weg (`vonHandAnmelden`); die Fenster prüft `AnmeldungenReiter.test.tsx`.
  { name: 'Von Hand und Zurückholen', wer: PAUL, dazu: false, weg: () => vonHand(true, true) },
  { name: 'Person dazu', wer: PAUL, dazu: true, weg: () => vonHand(true, false) },
];

/** Voll: AAAAAA mit zwei Personen; BBBBBB wartet. Je Weg die Grenze, an die er stößt. */
const FAELLE = WEGE.flatMap((w) => [
  {
    ...w,
    grenze: 'Personen',
    start: () => laden([...voll()], 2),
    rauf: 'max:3',
    runter: 'max:2',
    stand: () => ct.max,
    alt: 2,
    neu: 3,
    anders: () => (ct.max = 9),
  },
  w.dazu
    ? {
        // Zu einer Anmeldung mit Platz zählt keine neue – hier zählt die zusätzliche Grenze der Personen.
        ...w,
        grenze: 'Anmeldungen (Personen-Grenze)',
        start: () => laden([...voll()], 2, { anmeldungen: 5, personen: 2 }),
        rauf: 'grenze:5/3',
        runter: 'grenze:5/2',
        stand: () => ct.e.begrenzung!.personen,
        alt: 2,
        neu: 3,
        anders: () => (ct.e = { ...ct.e, begrenzung: { anmeldungen: 5, personen: 9 } }),
      }
    : {
        ...w,
        grenze: 'Anmeldungen',
        start: () => laden([...voll()], 1, { anmeldungen: 1, personen: null }),
        rauf: 'grenze:2/null',
        runter: 'grenze:1/null',
        stand: () => ct.e.begrenzung!.anmeldungen,
        alt: 1,
        neu: 2,
        anders: () => (ct.e = { ...ct.e, begrenzung: { anmeldungen: 9, personen: null } }),
      },
]);
const voll = () => [
  ...mitglieder('AAAAAA', [true, true], 10),
  ...mitglieder('BBBBBB', [false, false], 20).slice(0, 1),
];

describe.each(FAELLE)('$name, begrenzt nach $grenze', (f) => {
  beforeEach(() => f.start());

  it('mit Ja: erst die Grenze, dann der Platz', async () => {
    await f.weg()();
    expect(f.stand()).toBe(f.neu);
    expect(gruppe.get(f.wer)!.groupMemberStatus).toBe('active');
    expect(ct.log.indexOf(f.rauf)).toBeGreaterThanOrEqual(0);
    expect(ct.log.indexOf(f.rauf)).toBeLessThan(ct.log.indexOf(`rein:${f.wer}`));
  });

  it.each([
    [
      'ChurchTools antwortet nicht',
      'grenze',
      new ApiError(503, 'antwortet nicht'),
      /antwortet nicht/,
    ],
    ['ChurchTools übernimmt sie nicht', 'grenzeStill', new Error(), /nicht übernommen/],
    ['kein Recht (403)', 'grenze', new ApiError(403, 'Forbidden'), /Grenze anheben darf nur/],
  ])('Anheben scheitert – %s: niemand kommt hinein', async (_was, wo, fehler, satz) => {
    ct.kaputt.set(wo, fehler);
    await expect(f.weg()()).rejects.toThrow(satz);
    expect(mitPlatz()).toBe(2);
    expect(f.stand()).toBe(f.alt);
    expect(ct.log.filter((x) => x.startsWith('rein'))).toEqual([]);
  });

  it('wer die Veranstaltung nicht bearbeiten darf: ein klarer Satz, nichts geschrieben', async () => {
    ct.darf = false;
    await expect(f.weg()()).rejects.toThrow(/Grenze anheben darf nur, wer diese Veranstaltung/);
    expect([mitPlatz(), f.stand(), ct.log.filter((x) => x.startsWith('rein'))]).toEqual([
      2,
      f.alt,
      [],
    ]);
  });

  it('war beim Öffnen noch Platz und jetzt nicht mehr: niemand kommt ungefragt hinein', async () => {
    // Beim Öffnen fehlt eine Person – es wurde also nicht nach der Grenze gefragt.
    const weg10 = gruppe.get(11)!;
    const a = gruppe.get(10)!;
    gruppe.delete(11);
    if (!f.dazu) gruppe.delete(10);
    const los = f.weg();
    gruppe.set(10, a).set(11, weg10);
    await expect(los()).rejects.toThrow(/Platz reicht nicht mehr/);
    expect([mitPlatz(), f.stand()]).toEqual([2, f.alt]);
  });

  it('das Zulassen scheitert: Die Grenze geht zurück', async () => {
    const x = new ApiError(503, 'antwortet nicht');
    ct.kaputt.set('put', x).set(`status:${f.wer}`, x);
    await expect(f.weg()()).rejects.toBe(x);
    expect([mitPlatz(), f.stand()]).toEqual([2, f.alt]);
    expect(ct.log).toEqual(expect.arrayContaining([f.rauf, f.runter]));
  });
});

describe.each(FAELLE.filter((f) => f.name !== 'Nachrücken'))(
  'Rückgängig: $name, begrenzt nach $grenze',
  (f) => {
    beforeEach(() => f.start());
    const mache = async () => (await f.weg()()) as { rueckgaengig: () => Promise<void> };

    it('nimmt die Person heraus und die Grenze zurück', async () => {
      const r = await mache();
      await r.rueckgaengig();
      expect([gruppe.has(f.wer), f.stand()]).toEqual([false, f.alt]);
    });

    it('hat sie seitdem jemand geändert, bleibt sie', async () => {
      const r = await mache();
      f.anders();
      await r.rueckgaengig();
      expect([gruppe.has(f.wer), f.stand()]).toEqual([false, 9]);
    });
  },
);

describe('Grenzfälle', () => {
  it('Von Hand ohne Ja und ohne Warteliste: niemand kommt hinein', async () => {
    laden(voll(), 2);
    await expect(vonHand(false, true, false)()).rejects.toThrow(/Platz reicht nicht mehr/);
    expect([mitPlatz(), ct.max]).toEqual([2, 2]);
  });

  it('Sperrzahl im Weg, inzwischen erst gesetzt: Mitarbeiter bekommen einen Satz, niemand wird eingetragen oder angelegt', async () => {
    // Eine Anmeldung mit zwei Personen, höchstens fünf; in ChurchTools steht noch die Sperrzahl 1.
    laden(mitglieder('AAAAAA', [true, true], 10), 1, { anmeldungen: 5, personen: null });
    const eintragen = vonHand(false, true);
    ct.darf = false;
    await expect(eintragen()).rejects.toMatchObject({
      status: 403,
      message: expect.stringMatching(/niemanden direkt auf.*Es ist niemand dazugekommen/) as string,
    });
    expect([ct.log, gruppe.has(PAUL)]).toEqual([[], false]);
    // Mit Recht geht sie kurz auf und danach wieder auf den richtigen Wert.
    ct.darf = true;
    await vonHand(false, true)();
    expect(ct.log.slice(0, 2)).toEqual(['max:3', `rein:${PAUL}`]);
  });

  it('Von Hand ohne Ja mit Warteliste: wartet, die Grenze bleibt', async () => {
    laden(voll(), 2);
    await vonHand(false, true)();
    expect([gruppe.get(PAUL)!.groupMemberStatus, ct.max]).toEqual(['waiting', 2]);
  });

  it('frei, aber jemand wartet: „trotzdem“ hebt nichts an', async () => {
    laden(voll(), 5);
    await vonHand(true, true)();
    expect([mitPlatz(), ct.max, ct.log]).toEqual([3, 5, [`rein:${PAUL}`]]);
  });

  it('Altfall „2 von 1, 1 zu viel“: angehoben wird bis zu dem, was dann da ist', async () => {
    laden([...voll(), ...mitglieder('CCCCCC', [true, true], 30)], 2, {
      anmeldungen: 1,
      personen: null,
    });
    await WEGE[0].weg()();
    expect(ct.e.begrenzung!.anmeldungen).toBe(3);
  });

  it('beide Grenzen auf einmal: Anmeldungen und Personen', async () => {
    laden(voll(), 1, { anmeldungen: 1, personen: 2 });
    await WEGE[0].weg()();
    expect(ct.e.begrenzung).toEqual({ anmeldungen: 2, personen: 3 });
    expect(ct.log[0]).toBe('grenze:2/3');
  });

  it('die Grenze steht inzwischen höher: Sie wird nie gesenkt', async () => {
    laden(voll(), 2);
    const los = WEGE[0].weg();
    ct.max = 7;
    await los();
    expect(ct.max).toBe(7);
  });

  it('ohne Grenze wird nicht gezählt', async () => {
    laden(voll(), null);
    await vonHand(true, true)();
    expect(v.ctAlleSeiten).not.toHaveBeenCalled();
  });
});

describe('Alle nachrücken lassen', () => {
  const alle = (pid: number) => {
    const e = einst();
    const plan = familiePlan(e, von(pid), lage(), HEUTE);
    return { plan, los: () => nachrueckenLassen(165, e, plan) };
  };
  const betrag = (pid: number) => feld(pid, einst().ctFelder.betrag);
  const familie = () => [
    ...mitglieder('AAAAAA', [true, true], 10),
    ...mitglieder('BBBBBB', [false, false], 20),
  ];

  it('alle warteten: Grenze gleich um die fehlende Zahl, eine Zahlung für alle bei der ersten Person', async () => {
    laden(familie(), 3);
    const { plan, los } = alle(20);
    expect(plan.anheben).toEqual({ personen: { von: 3, auf: 4 } });
    const r = await los();
    expect([r.abbruch, ct.max, mitPlatz()]).toEqual([null, 4, 4]);
    expect(ct.log).toEqual(['max:4', 'rein:20', 'rein:21']);
    expect([betrag(20), von(20).zahlungen.map((z) => z.personId)]).toEqual(['12,00 €', [20]]);
    expect(nachgeruecktCent(plan, r)).toBe(1200);
  });

  it('nach Anmeldungen zählt die Familie als eine', async () => {
    laden(familie(), 1, { anmeldungen: 1, personen: null });
    await alle(20).los();
    expect([ct.e.begrenzung!.anmeldungen, mitPlatz()]).toEqual([2, 4]);
  });

  it('scheitert die erste, ist alles wie vorher – auch Grenze und Betrag', async () => {
    laden(familie(), 2);
    const vorher = betrag(20);
    const x = new ApiError(503, 'antwortet nicht');
    ct.kaputt.set('status:20', x);
    await expect(alle(20).los()).rejects.toBe(x);
    expect([ct.max, mitPlatz(), betrag(20)]).toEqual([2, 2, vorher]);
  });

  it('bricht es bei der zweiten ab: Die erste behält den Platz, zahlt nur für sich, und das Fenster sagt es', async () => {
    laden(familie(), 2);
    ct.kaputt.set('status:21', new ApiError(503, 'ChurchTools antwortet gerade nicht.'));
    const { plan, los } = alle(20);
    const r = await los();
    expect(r.fertig.map((s) => s.personId)).toEqual([20]);
    expect([mitPlatz(), betrag(20), nachgeruecktCent(plan, r)]).toEqual([3, '6,00 €', 600]);
    const t = nachgeruecktText(plan, r, true);
    // Der Betrag für alle stand schon da, als die erste ihren Platz bekam – ChurchTools schickt ihn womöglich mit.
    expect(ct.log.slice(0, 2)).toEqual(['max:4', 'rein:20']);
    const mail = /In der Bestätigung an Jonas Beispiel steht womöglich noch der Betrag für alle\./;
    expect(t.hinweis).toMatch(mail);
    // Ohne eingerichtete Mails nennt die von ChurchTools keinen Betrag.
    expect(nachgeruecktText(plan, r, false).hinweis).not.toMatch(mail);
    expect(t.text).toBe('Jonas Beispiel hat einen Platz. Lena Beispiel wartet noch.');
    expect(t.hinweis).toMatch(/nicht weiter: .*antwortet.*Grenze ist schon für alle angehoben/);
    // Danach geht die zweite einzeln weiter – ohne noch einmal zu fragen.
    ct.kaputt.clear();
    const e = einst();
    const rest = nachrueckPlan(e, von(21), 21, lage(), HEUTE);
    expect(rest.anheben).toBeNull();
    await nachrueckenLassen(165, e, rest);
    expect([mitPlatz(), betrag(21)]).toEqual([4, '6,00 €']);
  });

  it('lässt sich nach dem Abbruch auch der Betrag nicht anpassen, steht das dabei', async () => {
    laden(familie(), 2);
    const x = new ApiError(503, 'antwortet nicht');
    const { plan, los } = alle(20);
    ct.kaputt.set('status:21', x);
    // Ab dem Platz der ersten Person geht an ihren Feldern nichts mehr.
    const echt = v.ctAnfrage.getMockImplementation()!;
    v.ctAnfrage.mockImplementation(async (...a) => {
      const r = await echt(...a);
      if (ct.log.includes('rein:20')) ct.kaputt.set('felder:20', x);
      return r;
    });
    const r = await los();
    expect(r.abbruch?.betragPruefen).toBe(true);
    expect(nachgeruecktText(plan, r, false).hinweis).toMatch(
      /Betrag bei Jonas Beispiel gilt noch für alle/,
    );
  });

  it('jemand sagte inzwischen ab: Es wird nichts geändert', async () => {
    laden(familie(), 2);
    const { los } = alle(20);
    gruppe.get(21)!.groupMemberStatus = 'active';
    await expect(los()).rejects.toThrow(/Lena Beispiel steht inzwischen nicht mehr/);
    expect([ct.max, ct.log]).toEqual([2, []]);
  });

  it('kam nur die Antwort nicht an, zählt die Person als nachgerückt', async () => {
    laden(familie(), 4);
    const echt = v.ctAnfrage.getMockImplementation()!;
    v.ctAnfrage.mockImplementation(async (...a) => {
      const r = await echt(...a);
      if (String(a[1]?.body).includes('active')) throw new ApiError(504, 'zu spät');
      return r;
    });
    const r = await alle(20).los();
    expect([r.abbruch, mitPlatz(), betrag(20)]).toEqual([null, 4, '12,00 €']);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import type { Begrenzung } from '@shared/anmeldung/begrenzung';
import { bestaetigenPlan, betragOffen, betragRichtigstellen } from '@shared/anmeldung/bestaetigen';
import { absagePlan } from '@shared/anmeldung/bewegung';
import {
  JONAS,
  LOTTE,
  MIRIAM,
  familie,
  preise,
  setze,
  stand,
  verlauf,
} from '@shared/anmeldung/familie.testdaten';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  anmeldungenAus,
  einmalFelder,
  listenZahlen,
  type MitgliedRoh,
  type VerlaufRoh,
} from '@shared/anmeldung/liste';
import { BEZAHLT, FELDER, STICHTAG, absage, mitglieder } from '@shared/anmeldung/liste.testdaten';
import { grenzLage } from '@shared/anmeldung/begrenzung';
import { bestaetigenLassen } from './bestaetigen';
import { ablehnenLassen } from './bewegung';
import { abgelehntText, bestaetigtText } from './anfrageText';

/**
 * **Bestätigen und Ablehnen schreiben** (H3) gegen ein nachgestelltes ChurchTools. `log` hält die Reihenfolge fest: Grenze,
 * Felder, Status. Anfragen halten ihren Platz (`haelt`), damit sich zeigt, dass beim Bestätigen nur Bestätigte zählen.
 */
const ct = vi.hoisted(() => ({
  e: null as unknown as Record<string, unknown> & {
    begrenzung?: { anmeldungen: number; personen: number | null };
  },
  max: null as number | null,
  log: [] as string[],
  darf: true,
  /** Was scheitert: `rein:<id>`, `felder:<id>`, `raus:<id>`; `antwort:<id>`: getan, aber die Antwort kommt nicht an. */
  kaputt: new Set<string>(),
}));
vi.mock('@ui/ct/verbindung', () => ({
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
  istUeberlastet: () => false,
}));
vi.mock('./einrichten', () => ({
  NichtUebernommen: class extends Error {},
  einstellungenVon: vi.fn(async () => ct.e),
  anfrageRegelVon: vi.fn(async () => ({ an: true, haelt: true })),
  anmeldungVon: vi.fn(async () => ({ maxPlaetze: ct.max, warteliste: true, ab: null, bis: null })),
  leitungsRollen: vi.fn(async () => new Set([35])),
  darfVeranstaltungEinrichten: vi.fn(async () => ct.darf),
  siehtAlleAnmeldungen: vi.fn(async () => true),
  setzeMaxMembers: vi.fn(async (_id: number, max: number | null) => {
    ct.max = max;
    ct.log.push(`max:${max}`);
  }),
  aendereEinstellungen: vi.fn(async (_id: number, f: (e: typeof ct.e) => typeof ct.e) => {
    ct.e = f(ct.e);
    ct.log.push(`grenze:${ct.e.begrenzung!.anmeldungen}`);
    return ct.e;
  }),
}));
vi.mock('./mitglieder', () => ({ gruppenfelderLaden: vi.fn(async () => FELDER) }));
const v = vi.mocked(V);

const HEUTE = '2026-10-20';
let gruppe: Map<number, MitgliedRoh>;
const wirf = (was: string) => {
  if (ct.kaputt.has(was)) throw new ApiError(500, `${was} ging nicht`);
};

beforeEach(() => {
  Object.assign(ct, { log: [], darf: true, max: null });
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
    const felder = (body.fields ?? {}) as Record<number, unknown>;
    if (init?.method === 'DELETE') {
      wirf(`raus:${pid}`);
      gruppe.delete(pid);
      ct.log.push(`raus:${pid}`);
      return null;
    }
    if (init?.method === 'PUT') {
      gruppe.set(pid, {
        personId: pid,
        groupTypeRoleId: 32,
        groupMemberStatus: body.groupMemberStatus as string,
        waitinglistPosition: null,
        fields: Object.entries(felder).map(([id, value]) => ({ id: Number(id), value })),
      });
      return null;
    }
    const m = gruppe.get(pid)!;
    if (body.groupMemberStatus) {
      wirf(`rein:${pid}`);
      m.groupMemberStatus = body.groupMemberStatus as string;
      ct.log.push(`rein:${pid}`);
      wirf(`antwort:${pid}`);
    }
    if (Object.keys(felder).length) {
      wirf(`felder:${pid}`);
      setze(
        [...gruppe.values()],
        pid,
        Object.fromEntries(
          Object.entries(felder).map(([k, w]) => [k, w === true ? '1' : w === false ? '0' : w]),
        ) as Record<number, string | null>,
      );
      ct.log.push(`felder:${pid}`);
    }
    return null;
  });
});

function laden(roh: MitgliedRoh[], x: OeffentlicheEinstellungen, max: number | null = null) {
  gruppe = new Map(roh.map((m) => [m.personId!, structuredClone(m)]));
  ct.e = x as unknown as typeof ct.e;
  ct.max = max;
}
const alle = (v2: VerlaufRoh[] = verlauf) =>
  anmeldungenAus(preise(), stand([...gruppe.values()], v2), STICHTAG);
const familieJetzt = () => alle().find((y) => y.nr === 'AAAAAA')!;
/** Wie der Reiter: nur Bestätigte zählen. */
const lage = (x: OeffentlicheEinstellungen) => {
  const z = listenZahlen(x, alle());
  return { belegt: z.belegt, max: ct.max, wartend: 0, grenze: grenzLage(x, z, ct.max) };
};
const bestaetige = (x: OeffentlicheEinstellungen, ids: number[]) =>
  bestaetigenLassen(
    165,
    x,
    familieJetzt(),
    bestaetigenPlan(x, familieJetzt(), ids, lage(x), HEUTE),
  );
const status = () => [MIRIAM, JONAS, LOTTE].map((id) => gruppe.get(id)?.groupMemberStatus ?? 'weg');
const steht = () =>
  familieJetzt()
    .zahlungen.filter((z) => z.betragCent !== null)
    .map((z) => [z.name, z.betragCent! / 100]);
/** Alles, was in ChurchTools steht – leer ist leer, egal wie. */
const bild = () =>
  [...gruppe.values()].map((m) => [
    m.personId,
    m.groupMemberStatus,
    ...m
      .fields!.filter((f) => f.value !== null && f.value !== '' && f.value !== '0')
      .map((f) => `${Number(f.id)}=${String(f.value)}`)
      .sort(),
  ]);
const angefragt = (x: OeffentlicheEinstellungen) =>
  familie(x, 31000, 'requested', 'requested', 'requested');

describe('bestaetigenLassen', () => {
  it('alle drei: kein Feld geschrieben, die Person mit dem Betrag zuletzt', async () => {
    const x = preise();
    laden(angefragt(x), x);
    const r = await bestaetige(x, [MIRIAM, JONAS, LOTTE]);
    expect(ct.log).toEqual([`rein:${JONAS}`, `rein:${LOTTE}`, `rein:${MIRIAM}`]);
    expect([r.abbruch, status(), steht()]).toEqual([
      null,
      ['active', 'active', 'active'],
      [['Miriam', 310]],
    ]);
  });

  it('ein Teil: erst der neue Betrag, dann die Personen; Lotte später mit eigener Zahlung', async () => {
    const x = preise();
    laden(angefragt(x), x);
    await bestaetige(x, [MIRIAM, JONAS]);
    expect(ct.log).toEqual([`felder:${MIRIAM}`, `rein:${JONAS}`, `rein:${MIRIAM}`]);
    await bestaetige(x, [LOTTE]);
    expect(ct.log.slice(3)).toEqual([`felder:${LOTTE}`, `rein:${LOTTE}`]);
    expect(steht()).toEqual([
      ['Miriam', 240],
      ['Lotte', 70],
    ]);
  });

  it('Miriam bleibt offen: Alles Einmalige geht an Jonas und steht bei ihr nicht mehr', async () => {
    const x = preise();
    laden(angefragt(x), x);
    const vorher = familieJetzt();
    await bestaetige(x, [JONAS, LOTTE]);
    expect(ct.log.slice(0, 2)).toEqual([`felder:${JONAS}`, `felder:${MIRIAM}`]);
    const nachher = familieJetzt();
    expect([nachher.zahlungBei, steht(), nachher.wer, nachher.email]).toEqual([
      JONAS,
      [['Jonas', 160]],
      vorher.wer,
      vorher.email,
    ]);
    // Antworten der Anmeldung und Unterschrift sind mitgekommen, bei Miriam ist alles leer.
    const { betrag, aufschluesselung } = x.ctFelder;
    const ohneBetrag = (w: Record<number, string>) =>
      Object.entries(w).filter(([k]) => ![betrag, aufschluesselung].includes(Number(k)));
    expect(ohneBetrag(nachher.einmal)).toEqual(ohneBetrag(vorher.einmal));
    const miriam = gruppe.get(MIRIAM)!.fields!;
    for (const id of einmalFelder(x))
      expect(miriam.find((f) => Number(f.id) === id)?.value ?? null, String(id)).toBeNull();
  });

  it('jemand ist nicht mehr angefragt → nichts geändert', async () => {
    const x = preise();
    laden(angefragt(x), x);
    const plan = bestaetigenPlan(x, familieJetzt(), [MIRIAM, JONAS], lage(x), HEUTE);
    const a = familieJetzt();
    gruppe.get(JONAS)!.groupMemberStatus = 'active';
    await expect(bestaetigenLassen(165, x, a, plan)).rejects.toThrow(
      /Jonas Beispiel ist inzwischen/,
    );
    expect(ct.log).toEqual([]);
  });

  it.each([
    ['beim ersten Bestätigen', [MIRIAM, JONAS], `rein:${JONAS}`],
    ['beim ersten Bestätigen nach einer Übergabe', [JONAS, LOTTE], `rein:${LOTTE}`],
    ['beim Leeren der bisherigen Person', [JONAS, LOTTE], `felder:${MIRIAM}`],
    ['beim Schreiben des Betrags', [MIRIAM, JONAS], `felder:${MIRIAM}`],
  ])('scheitert es %s, steht alles wieder wie vorher – auch die Grenze', async (_n, ids, was) => {
    const x = preise();
    laden(angefragt(x), x, 1);
    const vorher = bild();
    ct.kaputt.add(was);
    await expect(bestaetige(x, ids)).rejects.toThrow(/ging nicht/);
    expect([bild(), ct.max]).toEqual([vorher, 1]);
    expect(ct.log).toContain('max:2');
  });

  it('scheitert es mittendrin: Jonas bleibt bestätigt, „noch einmal“ ergibt dieselben 240 €', async () => {
    const x = preise();
    laden(angefragt(x), x, 1);
    ct.kaputt.add(`rein:${MIRIAM}`);
    const plan = bestaetigenPlan(x, familieJetzt(), [MIRIAM, JONAS], lage(x), HEUTE);
    const r = await bestaetigenLassen(165, x, familieJetzt(), plan);
    expect([r.fertig.map((s) => s.personId), status(), ct.max]).toEqual([
      [JONAS],
      ['requested', 'active', 'requested'],
      2,
    ]);
    const { text, hinweis } = bestaetigtText(plan, r);
    expect(text).toBe('Jonas Beispiel ist bestätigt. Miriam Beispiel ist noch angefragt.');
    expect(hinweis).toMatch(/Grenze ist schon für alle angehoben.*noch einmal/);
    expect(betragOffen(x, familieJetzt())).toBe(true);
    ct.kaputt.clear();
    await bestaetige(x, [MIRIAM]);
    expect([status(), steht()]).toEqual([['active', 'active', 'requested'], [['Miriam', 240]]]);
  });

  it('nur die Antwort kam nicht an: Der Status ist nachgelesen, also bestätigt', async () => {
    const x = preise();
    laden(angefragt(x), x);
    ct.kaputt.add(`antwort:${JONAS}`);
    const r = await bestaetige(x, [MIRIAM, JONAS]);
    expect([r.abbruch, r.fertig.length]).toEqual([null, 2]);
  });
});

describe('Erst die Grenze, dann bestätigen', () => {
  it('nach Personen: angehoben um genau so viele, wie fehlen; offene Anfragen zählen nicht mit', async () => {
    const x = preise();
    // Eine andere Anmeldung hat zwei Plätze; die Familie hält drei – belegt wären 5 von 4, bestätigt sind 2.
    laden([...angefragt(x), ...mitglieder('CCCCCC', [true, true], 30)], x, 4);
    await bestaetige(x, [JONAS, LOTTE]);
    expect([ct.max, ct.log.some((y) => y.startsWith('max'))]).toEqual([4, false]);
    await bestaetige(x, [MIRIAM]);
    expect([ct.max, ct.log.slice(-3)]).toEqual([
      5,
      ['max:5', `felder:${MIRIAM}`, `rein:${MIRIAM}`],
    ]);
  });

  it('nach Anmeldungen: Die Familie ist eine – angehoben wird einmal, danach nicht mehr', async () => {
    const begrenzung: Begrenzung = { anmeldungen: 1, personen: null };
    const x = { ...preise(), begrenzung };
    laden([...angefragt(x), ...mitglieder('CCCCCC', [true, true], 30)], x, 2);
    await bestaetige(x, [MIRIAM]);
    expect(ct.log[0]).toBe('grenze:2');
    await bestaetige({ ...x, begrenzung: ct.e.begrenzung! }, [JONAS, LOTTE]);
    expect(ct.log.filter((y) => y.startsWith('grenze'))).toEqual(['grenze:2']);
    expect(status()).toEqual(['active', 'active', 'active']);
  });

  it('Mitarbeiter dürfen die Grenze nicht ändern → niemand bestätigt, nichts geschrieben', async () => {
    const x = preise();
    laden(angefragt(x), x, 1);
    ct.darf = false;
    await expect(bestaetige(x, [MIRIAM, JONAS])).rejects.toThrow(/Grenze anheben darf nur/);
    expect(ct.log).toEqual([]);
    // Reicht der Platz, geht es auch für sie.
    await bestaetige(x, [MIRIAM]);
    expect(status()[0]).toBe('active');
  });

  it('inzwischen ist es voller als im Fenster → nichts geändert', async () => {
    const x = preise();
    laden(angefragt(x), x, 1);
    const a = familieJetzt();
    const plan = bestaetigenPlan(x, a, [MIRIAM], lage(x), HEUTE);
    expect(plan.anheben).toBeNull();
    for (const m of mitglieder('CCCCCC', [true], 30)) gruppe.set(m.personId!, m);
    await expect(bestaetigenLassen(165, x, a, plan)).rejects.toThrow(/Platz reicht nicht mehr/);
    expect(ct.log).toEqual([]);
  });
});

describe('Betrag richtigstellen', () => {
  const stelle = (x: OeffentlicheEinstellungen) => {
    const a = familieJetzt();
    return bestaetigenLassen(165, x, a, betragRichtigstellen(x, a, lage(x), HEUTE)!);
  };
  it('in ChurchTools bestätigt: Der Betrag geht zu Jonas, bestätigt wird niemand', async () => {
    const x = preise();
    laden(familie(x, 31000, 'requested', 'active', 'requested'), x);
    await stelle(x);
    expect([steht(), status()]).toEqual([[['Jonas', 90]], ['requested', 'active', 'requested']]);
  });

  it('zu wenig bezahlt: „bezahlt“ geht weg; sonst bleibt es', async () => {
    const x = preise();
    for (const [betrag, bezahlt] of [
      ['100,00 €', '0'],
      ['310,00 €', '1'],
    ]) {
      const roh = familie(x, 31000, 'active', 'requested', 'requested');
      setze(roh, MIRIAM, { [x.ctFelder.betrag]: betrag, [BEZAHLT]: '1' });
      laden(roh, x);
      await stelle(x);
      const f = gruppe.get(MIRIAM)!.fields!;
      expect(f.find((y) => Number(y.id) === BEZAHLT)?.value, betrag).toBe(bezahlt);
    }
  });

  it('die erste Person ist weg: Kontakt und Antworten kommen aus dem Verlauf zu Jonas', async () => {
    const x = preise();
    const [miriam, ...rest] = angefragt(x);
    laden(rest, x);
    const v2 = [...verlauf, absage(miriam, '2026-10-19', MIRIAM)];
    const a = alle(v2)[0];
    expect([a.zahlungBei, a.einmalAusVerlauf]).toEqual([null, true]);
    await bestaetigenLassen(165, x, a, bestaetigenPlan(x, a, [JONAS, LOTTE], lage(x), HEUTE));
    const nachher = alle(v2)[0];
    expect([nachher.zahlungBei, nachher.einmalAusVerlauf, nachher.betragCent]).toEqual([
      JONAS,
      false,
      16000,
    ]);
    expect(nachher.wer).toBe('Maria Beispiel');
  });
});

describe('ablehnenLassen', () => {
  const lehneAb = (x: OeffentlicheEinstellungen, ids: number[]) =>
    ablehnenLassen(165, x, absagePlan(x, familieJetzt(), ids, HEUTE));

  it('eine: Betrag für die Übrigen, Lotte weg; Rückgängig macht sie wieder „angefragt“', async () => {
    const x = preise();
    laden(angefragt(x), x);
    const vorher = bild();
    const r = await lehneAb(x, [LOTTE]);
    expect([status(), steht()]).toEqual([['requested', 'requested', 'weg'], [['Miriam', 240]]]);
    await r.zurueck();
    expect(bild()).toEqual(vorher);
  });

  it('alle: nacheinander, die mit dem Betrag zuletzt; Rückgängig holt alle zurück', async () => {
    const x = preise();
    laden(angefragt(x), x);
    const vorher = bild().sort();
    const r = await lehneAb(x, [MIRIAM, JONAS, LOTTE]);
    expect(ct.log).toEqual([`raus:${JONAS}`, `raus:${LOTTE}`, `raus:${MIRIAM}`]);
    await r.zurueck();
    expect(bild().sort()).toEqual(vorher);
  });

  it('mittendrin gescheitert: Wer weg ist, ist genannt; der Betrag steht wie vorher', async () => {
    const x = preise();
    laden(familie(x, 24000, 'requested', 'requested', 'waiting'), x);
    ct.kaputt.add(`raus:${MIRIAM}`);
    const plan = absagePlan(x, familieJetzt(), [MIRIAM, JONAS], HEUTE);
    const r = await ablehnenLassen(165, x, plan);
    expect([status(), steht()]).toEqual([['requested', 'weg', 'waiting'], [['Miriam', 240]]]);
    const { text, hinweis } = abgelehntText(r, plan.personen, true);
    expect(text).toBe('Jonas Beispiel ist abgelehnt. Miriam Beispiel ist noch angefragt.');
    expect(hinweis).toMatch(/Betrag ist noch nicht angepasst/);
  });

  it('gleich beim ersten gescheitert → Fehler, alles wie vorher', async () => {
    const x = preise();
    laden(angefragt(x), x);
    const vorher = bild();
    ct.kaputt.add(`raus:${LOTTE}`);
    await expect(lehneAb(x, [LOTTE])).rejects.toThrow(/ging nicht/);
    expect(bild()).toEqual(vorher);
  });

  it('inzwischen in ChurchTools bestätigt → nicht entfernen', async () => {
    const x = preise();
    laden(angefragt(x), x);
    const plan = absagePlan(x, familieJetzt(), LOTTE, HEUTE);
    gruppe.get(LOTTE)!.groupMemberStatus = 'active';
    await expect(ablehnenLassen(165, x, plan)).rejects.toThrow(/nicht mehr angefragt/);
    expect(ct.log).toEqual([]);
  });
});

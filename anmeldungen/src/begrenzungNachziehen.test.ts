import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Begrenzung } from '@shared/anmeldung/begrenzung';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { ApiError } from '@ui/ct/fehler';
import * as V from '@ui/ct/verbindung';
import {
  begrenzungNachziehen,
  grenzenNachziehen,
  mitNachziehen,
  nacheinander,
  speichereAnmeldungMitGrenze,
  standZurueck,
} from './begrenzungNachziehen';
import type { AnmeldeEinstellungen } from './einrichten';

/**
 * „Höchstens … Anmeldungen“ (G3) gegen ein nachgestelltes ChurchTools: eine Gruppe mit Einstellungen, Anmeldung und
 * Mitgliedern. `log` hält fest, was geschrieben wurde, in der Reihenfolge.
 */
const ct = vi.hoisted(() => ({
  e: null as unknown as Record<string, unknown>,
  a: null as unknown as {
    maxPlaetze: number | null;
    warteliste: boolean;
    ab: string | null;
    bis: string | null;
  },
  log: [] as string[],
  darf: true,
  /** Hält eine Anfrage ihren Platz frei (H3)? */
  haelt: false,
  /** Sieht man alle Anmeldungen? Sonst liefert ChurchTools 200 mit leerer Liste. */
  sieht: true,
  /** Diese Schreibaufrufe scheitern. */
  kaputt: new Set<string>(),
}));
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('./anfrageRegel', () => ({
  setzeAnfrageRegel: vi.fn(async (_id: number, r: { haelt: boolean }) => {
    ct.haelt = r.haelt;
    ct.log.push(`regel:${r.haelt}`);
  }),
}));
vi.mock('./einrichten', () => {
  const schreiben = (was: string) => {
    if (ct.kaputt.has(was)) throw new Error(`${was} gescheitert`);
  };
  const einstellungen = (e: Record<string, unknown>) => {
    schreiben('einstellungen');
    ct.e = e;
    ct.log.push(`einstellungen:${JSON.stringify(e.begrenzung ?? null)}`);
  };
  const anmeldung = (a: typeof ct.a) => {
    schreiben('anmeldung');
    ct.a = a;
    ct.log.push(`anmeldung:${a.maxPlaetze}`);
  };
  return {
    einstellungenVon: vi.fn(async () => ct.e),
    anfrageRegelVon: vi.fn(async () => ({ an: true, haelt: ct.haelt })),
    anmeldungVon: vi.fn(async () => ct.a),
    leitungsRollen: vi.fn(async () => new Set([35])),
    darfVeranstaltungEinrichten: vi.fn(async () => ct.darf),
    siehtAlleAnmeldungen: vi.fn(async (_id: number, felderDa: boolean) => ct.sieht && felderDa),
    setzeMaxMembers: vi.fn(async (_id: number, max: number | null) => {
      schreiben('max');
      ct.a = { ...ct.a, maxPlaetze: max };
      ct.log.push(`max:${max}`);
    }),
    speichereAnmeldung: vi.fn(async (_id: number, a: typeof ct.a) => anmeldung(a)),
    aendereEinstellungen: vi.fn(
      async (_id: number, f: (e: typeof ct.e) => typeof ct.e): Promise<typeof ct.e> => {
        const neu = f(ct.e);
        einstellungen(neu);
        return neu;
      },
    ),
    wiederherstellen: vi.fn(
      async (_id: number, alt: { einstellungen: typeof ct.e; anmeldung: typeof ct.a }) => {
        einstellungen(alt.einstellungen);
        anmeldung(alt.anmeldung);
      },
    ),
  };
});
const alleSeiten = vi.mocked(V.ctAlleSeiten);

const NR = 70;
/** Familien nach Größe: `[3, 2]` = zwei Anmeldungen mit drei und zwei Personen; `wartend` je Person eine Anmeldung. */
function leute(familien: number[], wartend = 0, leitung = 0) {
  const m: unknown[] = [];
  let id = 1;
  const dazu = (nr: string, status: string, rolle: number) =>
    m.push({
      personId: id++,
      groupTypeRoleId: rolle,
      groupMemberStatus: status,
      person: { domainAttributes: { firstName: 'A', lastName: 'B' } },
      fields: [{ id: NR, name: 'Anmelde-Nr.', value: nr }],
    });
  familien.forEach((n, i) => Array.from({ length: n }, () => dazu(`F${i}`, 'active', 15)));
  Array.from({ length: wartend }, (_, i) => dazu(`W${i}`, 'waiting', 15));
  Array.from({ length: leitung }, (_, i) => dazu(`L${i}`, 'active', 35));
  alleSeiten.mockResolvedValue(m);
}
const e = (begrenzung?: Begrenzung, wer: OeffentlicheEinstellungen['wer'] = 'familie') =>
  ({
    ...neueEinstellungen('einfach'),
    wer,
    ctFelder: { nr: NR },
    ...(begrenzung ? { begrenzung } : {}),
  }) as OeffentlicheEinstellungen;
const stelle = (x: OeffentlicheEinstellungen, maxPlaetze: number | null) => {
  ct.e = x as unknown as Record<string, unknown>;
  ct.a = { maxPlaetze, warteliste: true, ab: 'AB', bis: 'BIS' };
};
const A: AnmeldeEinstellungen = { maxPlaetze: null, warteliste: true, ab: 'AB', bis: 'BIS' };

beforeEach(() => {
  ct.log = [];
  ct.darf = true;
  ct.haelt = false;
  ct.sieht = true;
  ct.kaputt.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('begrenzungNachziehen', () => {
  it('voll: setzt nur die Personen-Grenze, auf die Zahl der Anmeldungen', async () => {
    stelle(e({ anmeldungen: 3, personen: null }), null);
    leute([4, 3, 2]);
    expect(await begrenzungNachziehen(9)).toEqual({ maxPlaetze: 3, geaendert: true });
    expect(ct.log).toEqual(['max:3']);
    expect(ct.a).toMatchObject({ warteliste: true, ab: 'AB', bis: 'BIS' });
  });

  it('stimmt sie schon, wird nichts geschrieben', async () => {
    stelle(e({ anmeldungen: 3, personen: null }), 3);
    leute([4, 3, 2]);
    expect(await begrenzungNachziehen(9)).toEqual({ maxPlaetze: 3, geaendert: false });
    expect(ct.log).toEqual([]);
  });

  it('Familie sagt ab: wieder offen, die eigene Personen-Grenze kommt zurück', async () => {
    stelle(e({ anmeldungen: 3, personen: 50 }), 3);
    leute([4, 3]);
    await begrenzungNachziehen(9);
    expect(ct.log).toEqual(['max:50']);
  });

  it('Familie sagt ab, aber jemand wartet: bleibt zu', async () => {
    stelle(e({ anmeldungen: 3, personen: null }), 3);
    leute([4, 3], 1);
    await begrenzungNachziehen(9);
    expect(ct.a.maxPlaetze).toBe(2);
  });

  it('H3: Anfragen füllen die Grenze nur, wenn sie ihren Platz halten', async () => {
    const angefragt = async () => {
      stelle(e({ anmeldungen: 2, personen: 30 }), 30);
      leute([2, 2]);
      const m = await V.ctAlleSeiten<object>('', 200);
      alleSeiten.mockResolvedValue(m.map((x) => ({ ...x, groupMemberStatus: 'requested' })));
      return (await begrenzungNachziehen(9))?.maxPlaetze;
    };
    expect(await angefragt()).toBe(30);
    ct.haelt = true;
    expect(await angefragt()).toBe(2);
  });

  it('die Leitung zählt nicht', async () => {
    stelle(e({ anmeldungen: 3, personen: null }), null);
    leute([4, 3], 0, 2);
    await begrenzungNachziehen(9);
    expect(ct.log).toEqual([]);
  });

  it('nach Personen begrenzt: nichts gezählt, nichts geschrieben', async () => {
    stelle(e(), 10);
    leute([4]);
    alleSeiten.mockClear();
    expect(await begrenzungNachziehen(9)).toBeNull();
    expect(alleSeiten).not.toHaveBeenCalled();
    expect(ct.log).toEqual([]);
  });

  it('Lesefehler ändert nichts und hält das nächste Zählen nicht auf', async () => {
    stelle(e({ anmeldungen: 1, personen: null }), null);
    leute([4]);
    alleSeiten.mockRejectedValueOnce(new ApiError(502, 'antwortet nicht'));
    const erste = begrenzungNachziehen(9);
    const zweite = begrenzungNachziehen(9);
    await expect(erste).rejects.toThrow('antwortet nicht');
    expect(await zweite).toEqual({ maxPlaetze: 1, geaendert: true });
  });
});

describe('wer nicht alle Anmeldungen sieht, zählt nicht', () => {
  it('leere Liste ohne Fehler (gemessen): eine volle Veranstaltung bleibt zu', async () => {
    const b = { anmeldungen: 3, personen: null };
    stelle(e(b), 3);
    leute([]);
    ct.sieht = false;
    await expect(begrenzungNachziehen(9)).rejects.toThrow(/nicht alle Anmeldungen/);
    await expect(speichereAnmeldungMitGrenze(9, A, b, (x) => x)).rejects.toThrow(
      /Gruppenmitglieder sehen/,
    );
    expect(ct.log).toEqual([]);
    expect(ct.a.maxPlaetze).toBe(3);
  });

  it('Personen da, aber alle ohne Felder (gemessen): nichts ändern – die Felder der Leitung zählen nicht', async () => {
    stelle(e({ anmeldungen: 3, personen: null }), null);
    leute([2, 2], 0, 1);
    const m = await V.ctAlleSeiten<{ groupTypeRoleId: number; fields: unknown[] }>('', 200);
    alleSeiten.mockResolvedValue(
      m.map((x) => (x.groupTypeRoleId === 35 ? x : { ...x, fields: [] })),
    );
    await expect(begrenzungNachziehen(9)).rejects.toThrow(/nicht alle Anmeldungen/);
    expect(ct.log).toEqual([]);
  });

  it('beendete Mitgliedschaften zählen nicht mit – der Platz ist wieder frei', async () => {
    stelle(e({ anmeldungen: 2, personen: 30 }), 2);
    // Auch die Wartende ist beendet: Sonst bliebe die Anmeldung für immer zu.
    leute([2, 2], 1);
    const m = await V.ctAlleSeiten<{ fields: { value: string }[] }>('', 200);
    alleSeiten.mockResolvedValue(
      m.map((x) => (x.fields[0].value === 'F0' ? x : { ...x, memberEndDate: '2026-12-01' })),
    );
    expect(await begrenzungNachziehen(9)).toEqual({ maxPlaetze: 30, geaendert: true });
  });

  it('noch niemand angemeldet: Das ist eine echte 0', async () => {
    stelle(e({ anmeldungen: 3, personen: 30 }), null);
    leute([], 0, 1);
    expect(await begrenzungNachziehen(9)).toEqual({ maxPlaetze: 30, geaendert: true });
  });
});

describe('nacheinander', () => {
  it('je Veranstaltung einer nach dem anderen, verschiedene nebeneinander', async () => {
    const folge: string[] = [];
    let weiter = () => {};
    const erste = nacheinander(1, async () => {
      folge.push('1a');
      await new Promise<void>((r) => (weiter = r));
      folge.push('1a fertig');
    });
    const zweite = nacheinander(1, async () => void folge.push('1b'));
    await nacheinander(2, async () => void folge.push('2'));
    expect(folge).toEqual(['1a', '2']);
    weiter();
    await Promise.all([erste, zweite]);
    expect(folge).toEqual(['1a', '2', '1a fertig', '1b']);
  });
});

describe('mitNachziehen – Nachrücken, Von Hand, Absagen', () => {
  it('danach steht wieder die Sperrzahl, die eigene Grenze bleibt', async () => {
    stelle(e({ anmeldungen: 2, personen: 50 }), 2);
    leute([4, 3]);
    await mitNachziehen(9, e({ anmeldungen: 2, personen: 50 }), async () => {
      ct.a = { ...ct.a, maxPlaetze: 8 };
      leute([4, 4]);
    });
    expect(ct.a.maxPlaetze).toBe(2);
    expect(ct.e.begrenzung).toEqual({ anmeldungen: 2, personen: 50 });
  });

  it('auch nach einem Fehler – und der Fehler kommt an', async () => {
    stelle(e({ anmeldungen: 2, personen: null }), 2);
    leute([4, 3]);
    await expect(
      mitNachziehen(9, e({ anmeldungen: 2, personen: null }), async () => {
        ct.a = { ...ct.a, maxPlaetze: 8 };
        throw new Error('nicht nachgerückt');
      }),
    ).rejects.toThrow('nicht nachgerückt');
    expect(ct.a.maxPlaetze).toBe(2);
  });

  it('Mitarbeiter dürfen die Gruppe nicht ändern: Die Änderung gilt, an der Grenze wird nichts versucht', async () => {
    stelle(e({ anmeldungen: 2, personen: null }), 8);
    leute([4, 3]);
    ct.darf = false;
    await expect(
      mitNachziehen(9, e({ anmeldungen: 2, personen: null }), async () => 'ok'),
    ).resolves.toBe('ok');
    expect(ct.log).toEqual([]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('scheitert nur das Nachziehen, gilt die Änderung', async () => {
    stelle(e({ anmeldungen: 2, personen: null }), 8);
    leute([4, 3]);
    ct.kaputt.add('max');
    const r = mitNachziehen(9, e({ anmeldungen: 2, personen: null }), async () => 'ok');
    await expect(r).resolves.toBe('ok');
    expect(console.warn).toHaveBeenCalled();
  });
});

describe('Fenster „Anmeldung“ speichern', () => {
  const kontakt = (x: OeffentlicheEinstellungen) => ({ ...x, kontakt: 'team@beispiel.de' });

  it('auf Anmeldungen umstellen: erst die Einstellungen, dann gleich die richtige Grenze', async () => {
    stelle(e(), 40);
    leute([4, 3]);
    const b = { anmeldungen: 2, personen: 60 };
    await speichereAnmeldungMitGrenze(9, { ...A, maxPlaetze: 60 }, b, kontakt);
    expect(ct.log).toEqual([`einstellungen:${JSON.stringify(b)}`, 'anmeldung:2']);
    expect(ct.e).toMatchObject({
      kontakt: 'team@beispiel.de',
      plaetze: { zeigen: 'knapp', knappUnter: 1 },
    });
  });

  it('eine andere Angabe bei gesperrter Anmeldung öffnet sie nicht, auch nicht kurz', async () => {
    const b = { anmeldungen: 2, personen: null };
    stelle(e(b), 2);
    leute([4, 3]);
    await speichereAnmeldungMitGrenze(9, A, b, kontakt);
    expect(ct.log.filter((x) => /^(max|anmeldung)/.test(x))).toEqual(['anmeldung:2']);
  });

  it('Abbruch nach den Einstellungen: Das nächste Zählen zieht nach', async () => {
    stelle(e(), null);
    leute([4, 3]);
    ct.kaputt.add('anmeldung');
    const b = { anmeldungen: 2, personen: null };
    await expect(speichereAnmeldungMitGrenze(9, A, b, kontakt)).rejects.toThrow('gescheitert');
    await begrenzungNachziehen(9);
    expect(ct.a.maxPlaetze).toBe(2);
  });

  it('Lesefehler beim Zählen: nichts geschrieben', async () => {
    stelle(e(), 40);
    alleSeiten.mockRejectedValueOnce(new ApiError(502, 'x'));
    const b = { anmeldungen: 2, personen: null };
    await expect(speichereAnmeldungMitGrenze(9, A, b, kontakt)).rejects.toThrow();
    expect(ct.log).toEqual([]);
  });

  it('zurück auf Personen: erst die Grenze in ChurchTools, dann die Begrenzung weg', async () => {
    stelle(e({ anmeldungen: 2, personen: null }), 2);
    leute([4, 3]);
    await speichereAnmeldungMitGrenze(9, { ...A, maxPlaetze: 40 }, null, kontakt);
    expect(ct.log).toEqual(['anmeldung:40', 'einstellungen:null']);
    expect(ct.e).not.toHaveProperty('begrenzung');
  });

  it('Abbruch dazwischen: Die Begrenzung gilt weiter, die Sperrzahl wird nie zur Grenze des Teams', async () => {
    stelle(e({ anmeldungen: 2, personen: null }), 2);
    leute([4, 3]);
    ct.kaputt.add('einstellungen');
    await expect(
      speichereAnmeldungMitGrenze(9, { ...A, maxPlaetze: 40 }, null, kontakt),
    ).rejects.toThrow('gescheitert');
    expect(ct.a.maxPlaetze).toBe(40);
    await begrenzungNachziehen(9);
    expect(ct.a.maxPlaetze).toBe(2);
  });
});

describe('Rückgängig', () => {
  const stand = (x: OeffentlicheEinstellungen, maxPlaetze: number | null) => ({
    name: 'Essen',
    statusId: 1,
    einstellungen: x,
    anmeldung: { ...A, maxPlaetze },
  });

  it('der alte Stand war gesperrt, inzwischen ist Platz: neu gerechnet, nicht die alte Sperrzahl', async () => {
    const b = { anmeldungen: 2, personen: 50 };
    stelle(e(b), null);
    leute([4]);
    await standZurueck(9, stand(e(b), 2));
    expect(ct.a.maxPlaetze).toBe(50);
  });

  it('H3: Erst kommt zurück, wie Anfragen zählen – danach wird gezählt', async () => {
    const b = { anmeldungen: 2, personen: 50 };
    stelle(e(b), 50);
    leute([2, 2]);
    const m = await V.ctAlleSeiten<object>('', 200);
    alleSeiten.mockResolvedValue(m.map((x) => ({ ...x, groupMemberStatus: 'requested' })));
    await standZurueck(9, { ...stand(e(b), 50), anfragen: { an: true, haelt: true } });
    expect(ct.log[0]).toBe('regel:true');
    expect(ct.a.maxPlaetze).toBe(2);
  });

  it('zurück zu Personen: Die Grenze steht, bevor die Begrenzung wegfällt', async () => {
    stelle(e({ anmeldungen: 2, personen: null }), 2);
    leute([4, 3]);
    await standZurueck(9, stand(e(), 40));
    expect(ct.log.slice(0, 2)).toEqual(['anmeldung:40', 'einstellungen:null']);
    expect(ct.a.maxPlaetze).toBe(40);
  });
});

describe('von der Startseite aus', () => {
  const b = { anmeldungen: 2, personen: null };
  const v = (maxPlaetze: number | null, anmeldungen: number) => ({
    id: 9,
    einstellungen: e(b),
    maxPlaetze,
    belegung: { aktiv: 7, wartend: 0, unbezahlt: null, anmeldungen },
  });

  it('weicht ab und man darf: frisch gezählt und nachgezogen', async () => {
    stelle(e(b), null);
    leute([4, 3]);
    await grenzenNachziehen([v(null, 2)]);
    expect(ct.log).toEqual(['max:2']);
  });

  it('ohne Bearbeiten-Recht wird nichts geschrieben', async () => {
    stelle(e(b), null);
    leute([4, 3]);
    ct.darf = false;
    await grenzenNachziehen([v(null, 2)]);
    expect(ct.log).toEqual([]);
  });

  it('stimmt sie, wurde nicht gezählt oder geht es nach Personen: nicht einmal das Recht gefragt', async () => {
    const { darfVeranstaltungEinrichten } = await import('./einrichten');
    vi.mocked(darfVeranstaltungEinrichten).mockClear();
    await grenzenNachziehen([
      v(2, 2),
      { ...v(null, 2), belegung: null },
      { ...v(5, 2), einstellungen: e() },
    ]);
    expect(darfVeranstaltungEinrichten).not.toHaveBeenCalled();
  });

  it('ein Fehler bei einer hält die übrigen nicht auf', async () => {
    stelle(e(b), null);
    leute([4, 3]);
    alleSeiten.mockRejectedValueOnce(new ApiError(502, 'x'));
    await grenzenNachziehen([v(null, 2), v(null, 2)]);
    expect(ct.log).toEqual(['max:2']);
  });
});

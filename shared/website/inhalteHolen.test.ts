import { describe, expect, it } from 'vitest';
import { CtFehler } from '../ct/ctVerbindung';
import { terminPfad } from '../ct/kalenderTermine';
import { BAUSTEIN_NAMEN } from './bausteinNamen';
import {
  beitraegeAusCt,
  bildreihenfolgeFestigen,
  InhalteUnlesbar,
  termineAusCt,
} from './beitraegeTermine';
import { ctBeitrag, ctTermin } from './beitraegeTermine.testutil';
import {
  BEITRAEGE_HOECHSTENS,
  inhalteHolen,
  KalenderNichtOeffentlich,
  TERMINE_MONATE,
} from './inhalteHolen';
import { baustein, seite, seiteMit } from './website.testdaten';

const HEUTE = '2026-12-16';
const BIS = '2027-06-16';

const mitBeitraegen = (titel = 'Beiträge', id = 'b') =>
  seiteMit([baustein('beitraege', { id: `bb-${id}` })], {
    id,
    titel,
    pfad: id,
    startseite: undefined,
  });
const mitTerminen = (kalender: number[], titel = 'Termine', id = 't') =>
  seiteMit([baustein('termine', { id: `tt-${id}`, kalender })], {
    id,
    titel,
    pfad: id,
    startseite: undefined,
  });
const ohne = () => seite({ id: 'start', titel: 'Start', pfad: 'start' });

/** Ein Abruf-Ersatz, der Pfade mitschreibt und je Pfad antwortet. */
function abruf(antwort: (pfad: string, nr: number) => unknown) {
  const pfade: string[] = [];
  return {
    pfade,
    holen: (pfad: string) => {
      pfade.push(pfad);
      const nr = pfade.length;
      return Promise.resolve().then(() => antwort(pfad, nr));
    },
  };
}
const holeAus = (u: ReturnType<typeof abruf>) => ({ holen: u.holen, heute: HEUTE });
const fehler = async (p: Promise<unknown>): Promise<Error> => {
  try {
    await p;
  } catch (e) {
    return e as Error;
  }
  throw new Error('kein Fehler');
};

describe('inhalteHolen – was geholt wird', () => {
  it('Seiten ohne die Bausteine: gar kein Abruf', async () => {
    const u = abruf(() => {
      throw new Error('darf nicht gerufen werden');
    });
    const r = await inhalteHolen([ohne()], holeAus(u));
    expect(r).toEqual({ beitraege: [], termine: [] });
    expect(u.pfade).toEqual([]);
  });

  it('kein Beiträge-Baustein: kein /posts-Abruf (auch wenn Termine gewählt sind)', async () => {
    const u = abruf(() => []);
    await inhalteHolen([mitTerminen([7])], holeAus(u));
    expect(u.pfade).toEqual([terminPfad(7, HEUTE, BIS)]);
  });

  it('kein Termine-Baustein: kein Kalender-Abruf', async () => {
    const u = abruf(() => []);
    await inhalteHolen([mitBeitraegen()], holeAus(u));
    expect(u.pfade).toEqual(['/posts?limit=50', '/posts?limit=50']);
    expect(BEITRAEGE_HOECHSTENS).toBe(50);
  });

  it('Beiträge: derselbe Pfad zweimal nacheinander; der Abruf ist erst da, wenn der erste beantwortet ist', async () => {
    let laeuft = 0;
    let spitze = 0;
    const pfade: string[] = [];
    await inhalteHolen([mitBeitraegen(), mitBeitraegen('Noch einmal', 'b2')], {
      heute: HEUTE,
      holen: async (p) => {
        pfade.push(p);
        spitze = Math.max(spitze, ++laeuft);
        await Promise.resolve();
        laeuft--;
        return [];
      },
    });
    expect(pfade).toEqual(['/posts?limit=50', '/posts?limit=50']); // zwei Bausteine, trotzdem nur zwei Abrufe
    expect(spitze).toBe(1);
  });

  it('Termine: nur die gewählten Kalender, jeder einmal, aufsteigend; von heute bis heute + 6 Monate', async () => {
    const u = abruf(() => []);
    await inhalteHolen(
      [ohne(), mitTerminen([9, 7], 'A', 'a'), mitTerminen([7, 3, 9], 'B', 'b')],
      holeAus(u),
    );
    expect(u.pfade).toEqual([
      terminPfad(3, HEUTE, BIS),
      terminPfad(7, HEUTE, BIS),
      terminPfad(9, HEUTE, BIS),
    ]);
    expect(TERMINE_MONATE).toBe(6);
  });

  it('das Ende ist heute + 6 Monate nach der Regel für Monatsenden', async () => {
    const u = abruf(() => []);
    await inhalteHolen([mitTerminen([7])], { holen: u.holen, heute: '2026-08-31' });
    expect(u.pfade).toEqual([terminPfad(7, '2026-08-31', '2027-02-28')]);
  });
});

describe('inhalteHolen – Beiträge', () => {
  it('die Bildreihenfolge wird aus den zwei Abrufen gefestigt (wechselt sie, gilt die Dateinummer)', async () => {
    const a = ctBeitrag({ id: 22, bilder: [4012, 4010, 4011] });
    const b = ctBeitrag({ id: 22, bilder: [4011, 4012, 4010] });
    const u = abruf((_p, nr) => (nr === 1 ? [a] : [b]));
    const r = await inhalteHolen([mitBeitraegen()], holeAus(u));
    expect(r.beitraege).toEqual(bildreihenfolgeFestigen(beitraegeAusCt([a]), beitraegeAusCt([b])));
    expect(r.beitraege[0].bilder.map((x) => x.bild.id.split('/')[0])).toEqual([
      '4010',
      '4011',
      '4012',
    ]);
    // Gegenprobe: ohne Festigen bliebe die Reihenfolge des ersten Abrufs
    expect(beitraegeAusCt([a])[0].bilder.map((x) => x.bild.id.split('/')[0])).toEqual([
      '4012',
      '4010',
      '4011',
    ]);
  });

  it('bleibt die Reihenfolge gleich, gilt die von ChurchTools', async () => {
    const a = ctBeitrag({ id: 22, bilder: [4012, 4010, 4011] });
    const u = abruf(() => [a]);
    const r = await inhalteHolen([mitBeitraegen()], holeAus(u));
    expect(r.beitraege[0].bilder.map((x) => x.bild.id.split('/')[0])).toEqual([
      '4012',
      '4010',
      '4011',
    ]);
  });

  it('scheitert der ZWEITE Abruf, scheitert alles – kein Rückfall auf den ersten', async () => {
    const u = abruf((_p, nr) => {
      if (nr === 2) throw new CtFehler(503, 'ChurchTools bremst');
      return [ctBeitrag()];
    });
    const f = await fehler(inhalteHolen([mitBeitraegen()], holeAus(u)));
    expect(f).toBeInstanceOf(CtFehler);
    expect((f as CtFehler).status).toBe(503);
  });

  it('scheitert der erste Abruf, kommt kein zweiter', async () => {
    const u = abruf(() => {
      throw new CtFehler(502, 'weg');
    });
    await fehler(inhalteHolen([mitBeitraegen()], holeAus(u)));
    expect(u.pfade).toHaveLength(1);
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['ein Objekt', { data: [] }],
    ['ein Text', '<html>Anmeldung</html>'],
  ])(
    'Beiträge: Antwort ist %s → InhalteUnlesbar (erster wie zweiter Abruf)',
    async (_n, antwort) => {
      for (const schlecht of [1, 2]) {
        const u = abruf((_p, nr) => (nr === schlecht ? antwort : []));
        expect(await fehler(inhalteHolen([mitBeitraegen()], holeAus(u)))).toBeInstanceOf(
          InhalteUnlesbar,
        );
      }
    },
  );

  it('ein Beitrag ohne Nummer → InhalteUnlesbar; eine leere Liste ist gültig', async () => {
    const kaputt = abruf(() => [{ title: 'ohne Nummer' }]);
    expect(await fehler(inhalteHolen([mitBeitraegen()], holeAus(kaputt)))).toBeInstanceOf(
      InhalteUnlesbar,
    );
    const leer = abruf(() => []);
    expect((await inhalteHolen([mitBeitraegen()], holeAus(leer))).beitraege).toEqual([]);
  });
});

describe('inhalteHolen – Termine', () => {
  it('alle Kalender zusammen, durch EINE Sortierung (nach Beginn über die Kalender hinweg)', async () => {
    const k3 = [
      ctTermin({
        id: 1,
        kalender: 3,
        beginn: '2027-01-10T10:00:00Z',
        ende: '2027-01-10T11:00:00Z',
      }),
    ];
    const k7 = [
      ctTermin({
        id: 2,
        kalender: 7,
        beginn: '2027-01-05T10:00:00Z',
        ende: '2027-01-05T11:00:00Z',
      }),
      ctTermin({
        id: 3,
        kalender: 7,
        beginn: '2027-01-20T10:00:00Z',
        ende: '2027-01-20T11:00:00Z',
      }),
    ];
    const u = abruf((p) => (p.includes('calendar_ids[]=3') ? k3 : k7));
    const r = await inhalteHolen([mitTerminen([7, 3])], holeAus(u));
    expect(r.termine).toEqual(termineAusCt([...k3, ...k7]));
    expect(r.termine.map((t) => t.kalenderId)).toEqual([7, 3, 7]);
  });

  it('nie nach Uhrzeit aussortiert: ein Termin von heute früh, der schon vorbei ist, bleibt', async () => {
    const frueh = ctTermin({ id: 1, beginn: '2026-12-16T06:00:00Z', ende: '2026-12-16T07:00:00Z' });
    const u = abruf(() => [frueh]);
    const r = await inhalteHolen([mitTerminen([7])], holeAus(u));
    expect(r.termine).toHaveLength(1);
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['ein Objekt', { data: [] }],
    ['ein Text', 'Anmeldung'],
  ])(
    'Termine: Antwort ist %s → InhalteUnlesbar – je Antwort (auch die zweite)',
    async (_n, antwort) => {
      for (const schlecht of [3, 7]) {
        const u = abruf((p) => (p.includes(`calendar_ids[]=${schlecht}`) ? antwort : []));
        expect(await fehler(inhalteHolen([mitTerminen([3, 7])], holeAus(u)))).toBeInstanceOf(
          InhalteUnlesbar,
        );
      }
    },
  );

  it('eine leere Liste ist gültig', async () => {
    const u = abruf(() => []);
    expect(await inhalteHolen([mitTerminen([7])], holeAus(u))).toEqual({
      beitraege: [],
      termine: [],
    });
  });

  it('ein Eintrag ohne Kalender → InhalteUnlesbar', async () => {
    const u = abruf(() => [{ appointment: { base: { id: 1 }, calculated: {} } }]);
    expect(await fehler(inhalteHolen([mitTerminen([7])], holeAus(u)))).toBeInstanceOf(
      InhalteUnlesbar,
    );
  });
});

describe('inhalteHolen – nicht öffentlicher Kalender', () => {
  const verboten = (kalender: number) => (p: string) => {
    if (p.includes(`calendar_ids[]=${kalender}`)) throw new CtFehler(403, 'Nicht öffentlich.');
    return [];
  };

  it('403 → KalenderNichtOeffentlich mit Nummer, Seite und Ausweg', async () => {
    const f = await fehler(
      inhalteHolen([ohne(), mitTerminen([5], 'Termine')], holeAus(abruf(verboten(5)))),
    );
    expect(f).toBeInstanceOf(KalenderNichtOeffentlich);
    expect(f.message).toBe(
      `Der Kalender Nr. 5 auf der Seite „Termine“ ist nicht öffentlich oder gibt es nicht mehr. Bitte in ChurchTools öffentlich machen oder im Baustein „${BAUSTEIN_NAMEN.termine}“ abwählen.`,
    );
  });

  it('nennt nur die Seiten, die DIESEN Kalender zeigen – zwei Seiten', async () => {
    const f = await fehler(
      inhalteHolen(
        [
          mitTerminen([5], 'A', 'a'),
          mitTerminen([6], 'Fremde', 'f'),
          mitTerminen([5, 6], 'B', 'b'),
        ],
        holeAus(abruf(verboten(5))),
      ),
    );
    expect(f.message).toContain('Der Kalender Nr. 5 auf den Seiten „A“ und „B“ ist');
    expect(f.message).not.toContain('Fremde');
  });

  it('ab drei Seiten: „…, „B“ und N weiteren“; eine Seite mit zwei Bausteinen zählt einmal', async () => {
    const doppelt = seiteMit(
      [
        baustein('termine', { id: 'x1', kalender: [5] }),
        baustein('termine', { id: 'x2', kalender: [5] }),
      ],
      { id: 'd', titel: 'D', pfad: 'd', startseite: undefined },
    );
    const f = await fehler(
      inhalteHolen(
        [
          mitTerminen([5], 'A', 'a'),
          mitTerminen([5], 'B', 'b'),
          mitTerminen([5], 'C', 'c'),
          doppelt,
        ],
        holeAus(abruf(verboten(5))),
      ),
    );
    expect(f.message).toContain('auf den Seiten „A“, „B“ und 2 weiteren ist');
    const drei = await fehler(
      inhalteHolen(
        [mitTerminen([5], 'A', 'a'), mitTerminen([5], 'B', 'b'), mitTerminen([5], 'C', 'c')],
        holeAus(abruf(verboten(5))),
      ),
    );
    expect(drei.message).toContain('„A“, „B“ und 1 weiteren');
  });

  it('die Meldung bleibt kurz (Freigaben kürzt nach 300 Zeichen)', async () => {
    const f = await fehler(
      inhalteHolen([mitTerminen([5], 'Termine', 'a')], holeAus(abruf(verboten(5)))),
    );
    expect(f.message.length).toBeLessThan(250);
  });

  it('hält beim ersten nicht öffentlichen Kalender an – es wird nicht ohne ihn weitergeholt', async () => {
    const u = abruf(verboten(5));
    await fehler(inhalteHolen([mitTerminen([5, 6])], holeAus(u)));
    expect(u.pfade).toEqual([terminPfad(5, HEUTE, BIS)]);
  });

  it.each([
    ['502', new CtFehler(502, 'Netz')],
    ['503', new CtFehler(503, 'bremst')],
    ['504', new CtFehler(504, 'Zeit')],
    ['404', new CtFehler(404, 'weg')],
    ['ein Fehler ohne Status', new TypeError('kaputt')],
  ])('jeder andere Fehler (%s) wird unverändert weitergeworfen', async (_n, e) => {
    const u = abruf(() => {
      throw e;
    });
    expect(await fehler(inhalteHolen([mitTerminen([5])], holeAus(u)))).toBe(e);
  });

  it('ein 403 bei den Beiträgen ist KEIN Kalender-Fehler', async () => {
    const e = new CtFehler(403, 'verboten');
    const u = abruf(() => {
      throw e;
    });
    expect(await fehler(inhalteHolen([mitBeitraegen()], holeAus(u)))).toBe(e);
  });
});

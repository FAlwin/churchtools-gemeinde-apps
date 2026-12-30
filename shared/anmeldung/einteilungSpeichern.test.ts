import { describe, expect, it } from 'vitest';
import { Fehler } from '../dienstplan/einteilen.testutil';
import { Angehalten } from '../ct/lauf';
import { aufFrischen, offene, rueckgaengig, aendern, type Arbeit } from './einteilung';
import { FELD, nachbau, testLauf } from './einteilung.testutil';
import {
  einteilungSpeichern,
  GruppenName,
  stoesseEntscheiden,
  type SpeicherAusgang,
} from './einteilungSpeichern';

// Gruppen 800 = Blau, 801 = Rot, 802 = Gelb
const drei = () => nachbau(['Blau', 'Rot', 'Gelb'], { 1: 0, 2: 0, 3: 0, 4: null });
type N = ReturnType<typeof drei>;
const speichern = (n: N, a: Arbeit, l = testLauf()) => einteilungSpeichern(a, n.port, l.lauf);
const stand = (n: N) => Object.fromEntries(n.ct.mitglieder.map((m) => [m.id, m.antwort]));
const einmal = (n: N, bei: string, tun: () => void | Promise<void>) => {
  let getan = false;
  n.ct.vor = async (a) => {
    if (a === bei && !getan) {
      getan = true;
      await tun();
    }
  };
};
const werfen = (status: number | null) => () => {
  throw new Fehler(status);
};
const fertig = (r: SpeicherAusgang) => {
  expect(r.fehler).toBeNull();
  expect(offene(r.arbeit).anzahl).toBe(0);
};
const alleNachBlau = (n: N) => n.arbeit(() => ({ zu: { 1: '801', 2: '801', 3: '801' } }));
const gruppe = (key: string, name: string) => ({ key, name, farbe: 4, fuer: 'w' as const });

describe('Personen', () => {
  it('schreibt nur Abweichungen, aufsteigend, mit Fortschritt; nachgelesen', async () => {
    const n = drei();
    const l = testLauf();
    const a = await n.arbeit((b) => ({ zu: { ...b.zu, 4: '802', 1: '801' }, leiter: [1] }));
    const r = await speichern(n, a, l);
    fertig(r);
    expect(n.ct.schreibaufrufe()).toEqual(['person:1', 'person:4', 'wert']);
    expect(n.ct.aufrufe.filter((x) => x.startsWith('personLesen'))).toEqual([]);
    expect(l.stand.fortschritt).toEqual(['1/2', '2/2']);
    expect(r.gespeichert).toBe(3);
    expect(r.arbeit.verlauf).toEqual([]);
    expect(stand(n)).toEqual({ 1: '801', 2: '800', 3: '800', 4: '802' });
    expect(await n.ct.wert()).toMatchObject({ feld: FELD, leiter: [1] });
  });

  it('nichts offen → nichts geschrieben, auch keine Vorgabefarben', async () => {
    const n = drei();
    await n.ct.wertSetzen((w) => ({ ...w, gruppen: {} }));
    const r = await speichern(n, await n.arbeit(() => ({})));
    fertig(r);
    expect(n.ct.schreibaufrufe()).toEqual([]);
  });

  it('Stoß: verschieden → ihre bleibt, „Meine“ schreibt ohne neuen Stoß; gleich → keiner', async () => {
    const n = drei();
    const a = await alleNachBlau(n);
    n.ct.person(1)!.antwort = '802';
    n.ct.person(2)!.antwort = '801';
    const r = await speichern(n, a);
    expect(r.personenStoesse).toEqual([{ personId: 1, gesehen: '800', ihre: '802', meine: '801' }]);
    expect(r.arbeit.jetzt.zu[1]).toBe('802');
    expect(offene(r.arbeit).anzahl).toBe(0);
    expect(r.fehler).toBeNull();
    expect(r.gespeichert).toBe(2);
    expect(n.ct.schreibaufrufe()).toEqual(['person:3']);
    const wahl = { personen: new Set([1]), bloecke: new Set<number>() };
    const b = stoesseEntscheiden(r.arbeit, r.personenStoesse, r.blockStoesse, wahl);
    const zweit = await speichern(n, b);
    fertig(zweit);
    expect(zweit.personenStoesse).toEqual([]);
    expect(stand(n)[1]).toBe('801');
  });

  it('„So lassen“: nicht Gewählte bleiben, wie die anderen sie haben', async () => {
    const n = drei();
    const a = await alleNachBlau(n);
    n.ct.person(1)!.antwort = '802';
    const r = await speichern(n, a);
    const keine = { personen: new Set<number>(), bloecke: new Set<number>() };
    expect(stoesseEntscheiden(r.arbeit, r.personenStoesse, [], keine)).toBe(r.arbeit);
  });

  it('Teilfehler in der Mitte: nur diese bleibt offen, das zweite Mal macht dort weiter', async () => {
    const n = drei();
    einmal(n, 'person:2', werfen(400));
    const r = await speichern(n, await alleNachBlau(n));
    expect(r.fehler).toMatchObject({ status: 400 });
    expect(offene(r.arbeit).personen).toEqual([2]);
    expect(r.gespeichert).toBe(2);
    n.ct.vor = null;
    n.ct.aufrufe.length = 0;
    fertig(await speichern(n, r.arbeit));
    expect(n.ct.schreibaufrufe()).toEqual(['person:2']);
  });

  it('403 → Abbruch nach EINER Person, Wert und Löschen bleiben liegen', async () => {
    const n = drei();
    n.ct.vor = (x) => {
      if (x.startsWith('person:')) throw new Fehler(403);
    };
    const a = await n.arbeit((b) => ({
      zu: { 1: '801', 2: '801', 3: '801' },
      gruppen: b.gruppen.slice(0, 2),
      leiter: [1],
    }));
    const r = await speichern(n, a);
    expect(n.ct.schreibaufrufe()).toEqual(['person:1']);
    expect(r.fehler).toMatchObject({ status: 403 });
    expect(offene(r.arbeit)).toMatchObject({ personen: [1, 2, 3], geloescht: ['802'], sonst: 1 });
    expect(r.nichtGeloescht).toEqual([]);
  });

  it('429 → Wiederholung liest zuerst, dann Erfolg', async () => {
    const n = drei();
    einmal(n, 'person:1', werfen(429));
    fertig(await speichern(n, await alleNachBlau(n)));
    expect(n.ct.aufrufe.filter((x) => x.includes(':1'))).toEqual([
      'person:1',
      'personLesen:1',
      'person:1',
    ]);
  });

  it('Zeitüberschreitung, obwohl angekommen → nicht noch einmal geschrieben', async () => {
    const n = drei();
    einmal(n, 'person:1', () => {
      n.ct.person(1)!.antwort = '801';
      throw new Fehler(null);
    });
    fertig(await speichern(n, await alleNachBlau(n)));
    expect(n.ct.aufrufe.filter((x) => x === 'person:1')).toHaveLength(1);
  });

  it('Fremdänderung zwischen erstem und zweitem Versuch → Stoß statt Überschreiben', async () => {
    const n = drei();
    einmal(n, 'person:1', () => {
      n.ct.person(1)!.antwort = '802';
      throw new Fehler(429);
    });
    const r = await speichern(n, await alleNachBlau(n));
    expect(r.personenStoesse).toMatchObject([{ personId: 1, ihre: '802' }]);
    expect(stand(n)[1]).toBe('802');
    expect(n.ct.aufrufe.filter((x) => x === 'person:1')).toHaveLength(1);
  });

  it('nicht mehr dabei: vorher, beim Schreiben (404) und bei der Wiederholung', async () => {
    const n = drei();
    const a = await alleNachBlau(n);
    n.ct.mitglieder = n.ct.mitglieder.filter((m) => m.id !== 1);
    let wiederholt = false;
    n.ct.vor = (x) => {
      if (x === 'person:2') n.ct.mitglieder = n.ct.mitglieder.filter((m) => m.id !== 2);
      if (x === 'person:3' && !wiederholt) {
        wiederholt = true;
        n.ct.mitglieder = n.ct.mitglieder.filter((m) => m.id !== 3);
        throw new Fehler(429);
      }
    };
    const r = await speichern(n, a);
    fertig(r);
    expect(r.weg).toEqual([1, 2, 3]);
    expect(r.gespeichert).toBe(0);
  });

  it('nicht alles lesbar: Fehlende sind weder weg noch ein Stoß, sie bleiben offen', async () => {
    const n = drei();
    const a = await alleNachBlau(n);
    n.ct.vollstaendig = false;
    n.ct.person(1)!.status = 'waiting';
    const r = await speichern(n, a);
    expect([r.weg, r.personenStoesse]).toEqual([[], []]);
    expect(offene(r.arbeit).personen).toEqual([1]);
    expect(r.arbeit.basis.zu[1]).toBe('800');
    expect(r.fehler).toBeTruthy();
    expect(n.ct.aufrufe).not.toContain('person:1');
  });

  it('ChurchTools verschluckt ein Schreiben → bleibt offen, mit Fehler', async () => {
    const n = drei();
    n.ct.verschluckt = (x) => x === 'person:2';
    const r = await speichern(n, await alleNachBlau(n));
    expect(offene(r.arbeit).personen).toEqual([2]);
    expect(r.fehler).toBeTruthy();
    expect(r.gespeichert).toBe(2);
  });
});

describe('Anhalten und Nachlesen', () => {
  it('Anhalten: nachgelesen wird trotzdem; Fremdes an noch nicht Geschriebenen ist ein Stoß', async () => {
    const n = drei();
    const l = testLauf();
    einmal(n, 'person:1', () => {
      l.stand.halt = true;
      n.ct.person(3)!.antwort = '802';
    });
    const r = await speichern(n, await alleNachBlau(n), l);
    expect(r.fehler).toBeInstanceOf(Angehalten);
    expect(n.ct.schreibaufrufe()).toEqual(['person:1']);
    expect(r.gespeichert).toBe(1);
    expect(offene(r.arbeit).personen).toEqual([2]);
    expect(r.personenStoesse).toMatchObject([{ personId: 3, ihre: '802' }]);
  });

  it('erstes Lesen scheitert → alles unverändert', async () => {
    const n = drei();
    n.ct.vor = werfen(403);
    const a = await alleNachBlau(n);
    const r = await speichern(n, a);
    expect(r.arbeit).toEqual({ ...a, verlauf: [] });
    expect(n.ct.schreibaufrufe()).toEqual([]);
  });

  it('Nachlesen scheitert → nichts verloren, erneutes Speichern 0 Schreibaufrufe', async () => {
    const n = drei();
    let lesen = 0;
    n.ct.vor = (x) => {
      if (x === 'lesen' && ++lesen > 1) throw new Fehler(403);
    };
    const a = await alleNachBlau(n);
    const r = await speichern(n, a);
    expect(r.gespeichert).toBe(0);
    expect(r.fehler).toMatchObject({ status: 403 });
    expect(r.arbeit.jetzt).toEqual(a.jetzt);
    expect(r.arbeit.basis).toEqual(a.basis);
    n.ct.vor = null;
    n.ct.aufrufe.length = 0;
    fertig(await speichern(n, r.arbeit));
    expect(n.ct.schreibaufrufe()).toEqual([]);
  });

  it('neue Gruppe angelegt, Nachlesen scheitert → kein zweites Anlegen, Farbe bleibt', async () => {
    const n = drei();
    let lesen = 0;
    n.ct.vor = (x) => {
      // Lesen 1 = Anfang, 2 = nach den Gruppen, 3 = nach den Personen
      if (x === 'lesen' && ++lesen === 3) throw new Fehler(403);
    };
    const a = await n.arbeit((b) => ({
      gruppen: [...b.gruppen, gruppe('neu-1', 'Grün')],
      zu: { ...b.zu, 4: 'neu-1' },
    }));
    const r = await speichern(n, a);
    expect(r.arbeit.jetzt.zu[4]).toBe('803');
    n.ct.vor = null;
    n.ct.aufrufe.length = 0;
    fertig(await speichern(n, r.arbeit));
    expect(n.ct.schreibaufrufe()).toEqual(['wert']);
    expect((await n.ct.wert())?.gruppen['803']).toEqual({ farbe: 4, fuer: 'w' });
  });
});

describe('Gruppen', () => {
  const mitNeuer = (n: N) =>
    n.arbeit((b) => ({
      gruppen: [...b.gruppen, gruppe('neu-1', 'Grün')],
      zu: { ...b.zu, 4: 'neu-1', 1: 'neu-1' },
    }));

  it('leerer oder doppelter Name → nichts geschrieben, Arbeit samt Verlauf unverändert', async () => {
    for (const name of [' ', ' blau ']) {
      const n = drei();
      const start = await n.arbeit(() => ({}));
      const a = aendern(start, {
        ...start.jetzt,
        gruppen: [...start.jetzt.gruppen, gruppe('neu-1', name)],
      });
      const r = await speichern(n, a);
      expect(r.fehler).toBeInstanceOf(GruppenName);
      expect(r.arbeit).toBe(a);
      expect(n.ct.aufrufe).toEqual([]);
    }
  });

  it('Name erst in der Sendeliste doppelt (andere haben eine andere Gruppe so genannt) → nichts', async () => {
    const n = drei();
    const a = await n.arbeit((b) => ({
      gruppen: [{ ...b.gruppen[0], name: 'Rosa' }, ...b.gruppen.slice(1)],
    }));
    n.ct.optionen[2].name = 'Rosa';
    const r = await speichern(n, a);
    expect(r.fehler).toBeInstanceOf(GruppenName);
    expect(n.ct.schreibaufrufe()).toEqual([]);
  });

  it('neue Gruppe und Personen darin in einem Speichern', async () => {
    const n = drei();
    const r = await speichern(n, await mitNeuer(n));
    fertig(r);
    expect(n.ct.schreibaufrufe()).toEqual(['gruppen', 'person:1', 'person:4', 'wert']);
    expect(stand(n)).toEqual({ 1: '803', 2: '800', 3: '800', 4: '803' });
    expect((await n.ct.wert())?.gruppen['803']).toEqual({ farbe: 4, fuer: 'w' });
    expect(r.gespeichert).toBe(3);
  });

  it('Name inzwischen von anderen angelegt → diese wird benutzt, mit deren Farbe', async () => {
    const n = drei();
    const a = await mitNeuer(n);
    n.ct.optionen.push({ id: '900', name: 'grün' });
    await n.ct.wertSetzen((w) => ({ ...w, gruppen: { '900': { farbe: 7, fuer: 'm' } } }));
    fertig(await speichern(n, a));
    expect(n.ct.aufrufe).not.toContain('gruppen');
    expect(stand(n)[4]).toBe('900');
    expect((await n.ct.wert())?.gruppen['900']).toEqual({ farbe: 7, fuer: 'm' });
  });

  it('Gruppen schreiben scheitert oder wird verschluckt → 0 Personen-Aufrufe, alles offen', async () => {
    for (const fall of ['fehler', 'verschluckt']) {
      const n = drei();
      if (fall === 'fehler')
        n.ct.vor = (x) => {
          if (x === 'gruppen') throw new Fehler(403);
        };
      else n.ct.verschluckt = (x) => x === 'gruppen';
      const r = await speichern(n, await mitNeuer(n));
      expect(n.ct.schreibaufrufe()).toEqual(['gruppen']);
      expect(r.fehler).toBeTruthy();
      expect(offene(r.arbeit)).toMatchObject({ personen: [1, 4], gruppen: ['neu-1'] });
      expect(r.gespeichert).toBe(0);
    }
  });

  it('Zeitüberschreitung, obwohl angelegt → keine zweite Gruppe', async () => {
    const n = drei();
    einmal(n, 'gruppen', () => {
      n.ct.optionen.push({ id: '900', name: 'Grün' });
      throw new Fehler(null);
    });
    fertig(await speichern(n, await mitNeuer(n)));
    expect(n.ct.aufrufe.filter((x) => x === 'gruppen')).toHaveLength(1);
  });

  it('Wiederholung sendet, was jetzt dasteht – fremde neue Gruppe samt Person bleibt', async () => {
    const n = drei();
    einmal(n, 'gruppen', () => {
      n.ct.optionen.push({ id: '900', name: 'Fremd' });
      n.ct.person(2)!.antwort = '900';
      throw new Fehler(429);
    });
    fertig(await speichern(n, await mitNeuer(n)));
    expect(stand(n)[2]).toBe('900');
    expect(n.ct.optionen.map((o) => o.name)).toContain('Fremd');
  });

  it('Löschen: erst Personen heraus, dann die Gruppe', async () => {
    const n = drei();
    const a = await n.arbeit((b) => ({
      gruppen: b.gruppen.slice(1),
      zu: { 1: '801', 2: '801', 3: '801' },
    }));
    const r = await speichern(n, a);
    fertig(r);
    expect(n.ct.schreibaufrufe().at(-1)).toBe('gruppen');
    expect(n.ct.schreibaufrufe().filter((x) => x === 'gruppen')).toHaveLength(1);
    expect(n.ct.optionen.map((o) => o.id)).toEqual(['801', '802']);
    expect(r.gespeichert).toBe(4);
  });

  it.each(['active', 'waiting'] as const)(
    'Löschen: inzwischen belegt (%s) → bleibt, mit Farbe und Meldung',
    async (status) => {
      const n = drei();
      await n.ct.wertSetzen((w) => ({
        ...w,
        gruppen: { ...w.gruppen, '802': { farbe: 6, fuer: 'm' } },
      }));
      const a = await n.arbeit((b) => ({ gruppen: b.gruppen.slice(0, 2), leiter: [1] }));
      n.ct.mitglieder.push({ id: 9, status, antwort: '802' });
      const r = await speichern(n, a);
      fertig(r);
      expect(r.nichtGeloescht).toEqual(['Gelb']);
      expect(n.ct.aufrufe).not.toContain('gruppen');
      expect(stand(n)[9]).toBe('802');
      expect(r.arbeit.jetzt.gruppen[2]).toEqual({ key: '802', name: 'Gelb', farbe: 6, fuer: 'm' });
      expect((await n.ct.wert())?.gruppen['802']).toEqual({ farbe: 6, fuer: 'm' });
    },
  );

  it('Löschen: erst unmittelbar vorher belegt → bleibt; fremde neue Gruppe bleibt erhalten', async () => {
    const n = drei();
    const a = await n.arbeit((b) => ({ gruppen: b.gruppen.slice(0, 2), leiter: [1] }));
    einmal(n, 'wert', () => {
      n.ct.person(4)!.antwort = '802';
    });
    const r = await speichern(n, a);
    expect(r.nichtGeloescht).toEqual(['Gelb']);
    expect(stand(n)[4]).toBe('802');

    const m = drei();
    const b = await m.arbeit((x) => ({ gruppen: x.gruppen.slice(0, 2), leiter: [1] }));
    einmal(m, 'wert', () => {
      m.ct.optionen.push({ id: '900', name: 'Fremd' });
      m.ct.person(4)!.antwort = '900';
    });
    fertig(await speichern(m, b));
    expect(m.ct.optionen.map((o) => o.id)).toEqual(['800', '801', '900']);
    expect(stand(m)[4]).toBe('900');
  });

  it('Löschen verschluckt → bleibt offen', async () => {
    const n = drei();
    n.ct.verschluckt = (x) => x === 'gruppen';
    const r = await speichern(n, await n.arbeit((b) => ({ gruppen: b.gruppen.slice(0, 2) })));
    expect(offene(r.arbeit).geloescht).toEqual(['802']);
    expect(r.fehler).toBeTruthy();
    expect(r.gespeichert).toBe(0);
  });
});

describe('eigener Wert und Blöcke', () => {
  const mitBlock = (n: N, block: number[]) =>
    n.arbeit((b) => ({ zusammen: [...b.zusammen, block] }));
  const zusammen = async (n: N) => (await n.ct.wert())?.zusammen;

  it('gleichzeitige Speicherungen, verschiedene Personen → beide Blöcke', async () => {
    const n = drei();
    const [a, b] = [await mitBlock(n, [1, 2]), await mitBlock(n, [3, 4])];
    fertig(await speichern(n, a));
    const r = await speichern(n, b);
    fertig(r);
    expect(r.blockStoesse).toEqual([]);
    expect(await zusammen(n)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('gemeinsame Person → der erste bleibt, der zweite bekommt den Stoß; „Meine“ geht danach', async () => {
    const n = drei();
    const [a, b] = [await mitBlock(n, [1, 2]), await mitBlock(n, [2, 3])];
    fertig(await speichern(n, a));
    const r = await speichern(n, b);
    expect(r.blockStoesse).toEqual([{ personen: [2, 3], ihre: [[1, 2]], meine: [[2, 3]] }]);
    expect(await zusammen(n)).toEqual([[1, 2]]);
    expect(r.gespeichert).toBe(0);
    const wahl = { personen: new Set<number>(), bloecke: new Set([0]) };
    fertig(await speichern(n, stoesseEntscheiden(r.arbeit, [], r.blockStoesse, wahl)));
    expect(await zusammen(n)).toEqual([[2, 3]]);
  });

  it.each([
    [
      [3, 4],
      [
        [1, 2],
        [3, 4],
      ],
      0,
    ],
    [[2, 3], [[2, 3]], 1],
  ])(
    'der andere speichert %j zwischen Lesen und Schreiben des Werts → eine Wiederholung',
    async (ihrer, danach, stoesse) => {
      const n = drei();
      const a = await mitBlock(n, [1, 2]);
      einmal(n, 'wertSchreiben', () => n.ct.wertSetzen((w) => ({ ...w, zusammen: [ihrer] })));
      const r = await speichern(n, a);
      expect(n.ct.aufrufe.filter((x) => x === 'wertSchreiben')).toHaveLength(2);
      expect(r.blockStoesse).toHaveLength(stoesse);
      expect(await zusammen(n)).toEqual(danach);
      expect(offene(r.arbeit).anzahl).toBe(0);
    },
  );

  it('Fehlende fallen nur bei vollem Blick aus Blöcken, Leitung und Wünschen', async () => {
    for (const vollstaendig of [true, false]) {
      const n = drei();
      await n.ct.wertSetzen((w) => ({
        ...w,
        zusammen: [[1, 99]],
        leiter: [99],
        wuensche: { '1:5:a': 99 },
      }));
      n.ct.vollstaendig = vollstaendig;
      const r = await speichern(
        n,
        await n.arbeit(() => ({ regeln: { wer: 'ma', gross: 'alle' } })),
      );
      fertig(r);
      expect(await n.ct.wert()).toMatchObject(
        vollstaendig
          ? { zusammen: [], leiter: [], wuensche: {} }
          : { zusammen: [[1, 99]], leiter: [99], wuensche: { '1:5:a': 99 } },
      );
    }
  });

  it('Wert verschluckt → bleibt offen, nichts gelöscht', async () => {
    const n = drei();
    n.ct.verschluckt = (x) => x === 'wert';
    const a = await n.arbeit((b) => ({ gruppen: b.gruppen.slice(0, 2), leiter: [1] }));
    const r = await speichern(n, a);
    expect(offene(r.arbeit).sonst).toBe(1);
    expect(r.fehler).toBeTruthy();
  });

  it('Wert scheitert → nichts gelöscht', async () => {
    const n = drei();
    n.ct.vor = (x) => {
      if (x === 'wert') throw new Fehler(403);
    };
    const a = await n.arbeit((b) => ({ gruppen: b.gruppen.slice(0, 2), leiter: [1] }));
    const r = await speichern(n, a);
    expect(n.ct.aufrufe).not.toContain('gruppen');
    expect(offene(r.arbeit)).toMatchObject({ geloescht: ['802'], sonst: 1 });
  });

  it('ohne angelegten Wert wird keiner erfunden: Fehler, die Änderung bleibt offen', async () => {
    const n = drei();
    n.ct.lager.werte.length = 0;
    const r = await speichern(n, await mitBlock(n, [1, 2]));
    expect(r.fehler).toBeTruthy();
    expect(offene(r.arbeit).bloecke).toBe(1);
    expect(n.ct.lager.werte).toEqual([]);
  });
});

describe('aufFrischen und Speichern', () => {
  it('fremde Änderung an einer offenen Person wird beim Speichern als Stoß erkannt', async () => {
    const n = drei();
    const a = await alleNachBlau(n);
    n.ct.person(1)!.antwort = '802';
    const r = await speichern(n, aufFrischen(a, await n.gesehen()));
    expect(r.personenStoesse).toMatchObject([{ personId: 1, ihre: '802' }]);
    expect(stand(n)[1]).toBe('802');
  });

  it('Rückgängig danach stellt nichts Fremdes zurück', async () => {
    const n = drei();
    const start = await n.arbeit(() => ({}));
    const a = aendern(start, { ...start.jetzt, zu: { ...start.jetzt.zu, 1: '801' } });
    n.ct.person(1)!.antwort = '802';
    n.ct.person(2)!.antwort = '802';
    await speichern(n, rueckgaengig(aufFrischen(a, await n.gesehen())));
    expect(n.ct.schreibaufrufe()).toEqual([]);
    expect(stand(n)).toMatchObject({ 1: '802', 2: '802' });
  });
});

describe('Funde beim Gegenlesen', () => {
  it('jemand aus dem Block hat abgesagt, ich erweitere ihn → kein erfundener Stoß', async () => {
    const n = drei();
    await n.ct.wertSetzen((w) => ({ ...w, zusammen: [[1, 2, 9]] }));
    const a = await n.arbeit(() => ({ zusammen: [[1, 2, 3, 9]] }));
    const r = await speichern(n, a);
    fertig(r);
    expect(r.blockStoesse).toEqual([]);
    expect((await n.ct.wert())!.zusammen).toEqual([[1, 2, 3]]);
  });

  it('… auch dann nicht, wenn das Speichern vorher abbricht: die Änderung bleibt offen', async () => {
    const n = drei();
    await n.ct.wertSetzen((w) => ({ ...w, zusammen: [[1, 2, 9]] }));
    const a = await n.arbeit((b) => ({ zusammen: [[1, 2, 3, 9]], zu: { ...b.zu, 1: '801' } }));
    n.ct.vor = (x) => {
      if (x === 'person:1') throw new Fehler(403);
    };
    const r = await speichern(n, a);
    expect(r.blockStoesse).toEqual([]);
    expect(r.arbeit.jetzt.zusammen).toEqual([[1, 2, 3]]);
    expect(offene(r.arbeit)).toMatchObject({ personen: [1], bloecke: 1 });
  });

  it('eine Gruppe löschen und eine andere so nennen → geht in einem Speichern', async () => {
    const n = drei();
    const a = await n.arbeit((b) => ({
      gruppen: [b.gruppen[0], { ...b.gruppen[2], name: 'Rot' }],
    }));
    fertig(await speichern(n, a));
    expect(n.ct.optionen).toEqual([
      { id: '800', name: 'Blau' },
      { id: '802', name: 'Rot' },
    ]);
  });

  it('… ist die zu löschende inzwischen belegt, bleibt sie mit einem Zusatz am Namen', async () => {
    const n = drei();
    const a = await n.arbeit((b) => ({
      gruppen: [b.gruppen[0], { ...b.gruppen[2], name: 'Rot' }],
    }));
    n.ct.mitglieder.push({ id: 7, status: 'waiting', antwort: '801' });
    const r = await speichern(n, a);
    expect(r.nichtGeloescht).toEqual(['Rot (alt)']);
    expect(n.ct.optionen.map((o) => o.name).sort()).toEqual(['Blau', 'Rot', 'Rot (alt)']);
    expect(n.ct.person(7)!.antwort).toBe('801');
    fertig(await speichern(n, r.arbeit));
  });

  it('Nachlesen scheitert, danach nenne ich die neue Gruppe um → der neue Name gilt', async () => {
    const n = drei();
    let gescheitert = false;
    n.ct.vor = (x) => {
      if (x === 'lesen' && n.ct.aufrufe.includes('person:4') && !gescheitert) {
        gescheitert = true;
        throw new Fehler(500);
      }
    };
    const a = await n.arbeit((b) => ({
      gruppen: [...b.gruppen, gruppe('neu-1', 'Grün')],
      zu: { ...b.zu, 4: 'neu-1' },
    }));
    const r = await speichern(n, a);
    expect(r.fehler).not.toBeNull();
    const b = aendern(r.arbeit, {
      ...r.arbeit.jetzt,
      gruppen: r.arbeit.jetzt.gruppen.map((g) => (g.name === 'Grün' ? { ...g, name: 'Oliv' } : g)),
    });
    fertig(await speichern(n, b));
    expect(n.ct.optionen.map((o) => o.name)).toEqual(['Blau', 'Rot', 'Gelb', 'Oliv']);
  });

  it('nach einer Bremse wird neu gelesen: Fremdes an SPÄTEREN Personen wird nicht überschrieben', async () => {
    const n = drei();
    einmal(n, 'person:1', () => {
      n.ct.person(3)!.antwort = '802';
      throw new Fehler(429);
    });
    const r = await speichern(n, await alleNachBlau(n));
    expect(r.personenStoesse.map((s) => s.personId)).toEqual([3]);
    expect(stand(n)).toMatchObject({ 1: '801', 2: '801', 3: '802' });
    expect(n.ct.aufrufe).not.toContain('person:3');
  });

  it('viele Personen: zwischendurch wird neu gelesen, jede wird einmal geschrieben', async () => {
    const ids = Array.from({ length: 60 }, (_, i) => i + 1);
    const n = nachbau(['Blau', 'Rot', 'Gelb'], Object.fromEntries(ids.map((i) => [i, 0])));
    const a = await n.arbeit(() => ({ zu: Object.fromEntries(ids.map((i) => [i, '801'])) }));
    einmal(n, 'person:3', () => void (n.ct.person(60)!.antwort = '802'));
    const l = testLauf();
    const r = await speichern(n, a, l);
    expect(r.personenStoesse.map((s) => s.personId)).toEqual([60]);
    expect(n.ct.person(60)!.antwort).toBe('802');
    expect(n.ct.schreibaufrufe()).toHaveLength(59);
    expect(l.stand.fortschritt.at(-1)).toBe('59/59');
  });

  it('eine Person, die immer wieder scheitert, wird je Speichern nur einmal versucht', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => i + 1);
    const n = nachbau(['Blau', 'Rot'], Object.fromEntries(ids.map((i) => [i, 0])));
    const a = await n.arbeit(() => ({ zu: Object.fromEntries(ids.map((i) => [i, '801'])) }));
    n.ct.vor = (x) => {
      if (x === 'person:2') throw new Fehler(400);
    };
    const r = await speichern(n, a);
    expect(offene(r.arbeit).personen).toEqual([2]);
    expect(n.ct.schreibaufrufe().filter((x) => x === 'person:2')).toHaveLength(1);
  });
});

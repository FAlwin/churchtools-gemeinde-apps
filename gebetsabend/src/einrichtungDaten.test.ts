// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _vergissModul } from '@ui/ct/modulPort';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { demoStarten } from './demo';
import {
  auswahlLesen,
  auswahlSpeichern,
  einrichten,
  kalenderPunkt,
  ladeAssistent,
  ladePruefung,
  namenAus,
} from './einrichtungDaten';
import { punkteAus, type Auswahl } from '@shared/gebetsabend/einrichtungSoll';
import { einstellungenStand } from './einrichtungDaten';
import { ladeStart } from './start';

/** Gegen das nachgespielte ChurchTools der Demo – die Antworten in der gemessenen Form, mit echten Wegen. */
beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/gebetsabend/');
  vi.stubGlobal('location', new URL('https://ct.test/ccm/gebetsabend/'));
  window.settings = { base_url: 'https://ct.test/' };
});
const echt = window.fetch;
afterEach(() => {
  window.fetch = echt;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const auswahl = (teil: Partial<Auswahl> = {}): Auswahl => ({
  status: [1],
  gruppe: 7,
  rollen: [71, 72],
  weggelassen: [],
  fertig: false,
  ...teil,
});
const punkte = async (a: Auswahl) => {
  const start = await ladeStart();
  return {
    start,
    punkte: [
      ...punkteAus(a, namenAus([], [], 'Technik')),
      kalenderPunkt(start, 1, ' Gemeindeabend ', 'Sonstige Veranstaltung'),
    ],
  };
};

describe('Einrichtung gegen das nachgespielte ChurchTools', () => {
  it('neu: Vorschlag aus den Mitglied-Status, ohne Technik-Gruppe', async () => {
    demoStarten('');
    const s = await ladeAssistent(await ladeStart());
    expect(s.auswahl).toMatchObject({ status: [1], gruppe: null, fertig: false });
    expect(s.gruppen.map((g) => g.name)).toEqual(['Musik', 'Technik']);
  });

  it('ein ganzer Lauf: alles da, Auswahl fertig, Suchwort gestutzt, Prüfliste ohne Offenes', async () => {
    demoStarten('');
    const { start, punkte: p } = await punkte(auswahl());
    const fertig: string[] = [];
    await einrichten(start, auswahl(), p, [], (id) => fertig.push(id));
    expect(fertig).toHaveLength(p.length);
    expect((await auswahlLesen(start)).auswahl).toMatchObject({ fertig: true });
    expect((await einstellungenStand(start)).inhalt).toEqual({
      kalender: 1,
      suchwort: 'Gemeindeabend',
    });
    const stand = await ladePruefung(start);
    expect(stand.art === 'liste' && stand.befunde.map((b) => b.stand.art)).toEqual(
      Array(p.length).fill('ok'),
    );
  });

  it('Abbruch: die Auswahl bleibt „fertig: false“; der zweite Versuch bringt es zu Ende', async () => {
    demoStarten('stoerung');
    const { start, punkte: p } = await punkte(auswahl());
    await expect(einrichten(start, auswahl(), p, ['kalender'], () => {})).rejects.toThrow();
    expect((await auswahlLesen(start)).auswahl).toMatchObject({
      fertig: false,
      weggelassen: ['kalender'],
    });
    await einrichten(start, auswahl(), p, [], () => {});
    expect((await auswahlLesen(start)).auswahl).toMatchObject({ fertig: true });
  });

  it('Kalender: hat inzwischen ein anderer gespeichert, wird nichts überschrieben – Fehler', async () => {
    demoStarten('bestand');
    const start = await ladeStart();
    const punkt = kalenderPunkt(start, 2, 'Gemeindeabend', 'Gottesdienst');
    const original = window.fetch;
    window.fetch = async (input, init) => {
      // Zwischen Lesen und Schreiben speichert jemand anderes: die Version zählt hoch.
      const r = await original(input, init);
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if ((init?.method ?? 'GET') === 'GET' && url.includes('/75/customdatavalues')) {
        const body = (await r.json()) as { data: { value: string }[] };
        for (const w of body.data) w.value = w.value.replace(/"version":\d+/, `"version":${++n}`);
        return new Response(JSON.stringify(body), { status: 200 });
      }
      return r;
    };
    let n = 1;
    await expect(punkt.tun()).rejects.toThrow(/gerade geändert.*nichts überschrieben/);
  });

  it('die Auswahl wird mit der gerade gelesenen Version gespeichert', async () => {
    demoStarten('fehlt');
    const start = await ladeStart();
    await auswahlSpeichern(start, auswahl({ weggelassen: ['kalender'] }));
    expect(await auswahlLesen(start)).toMatchObject({
      version: 2,
      auswahl: { weggelassen: ['kalender'] },
    });
  });

  it('Weggelassenes bleibt gemerkt, wenn es nicht prüfbar war – aber nur, was noch zur Auswahl gehört', async () => {
    demoStarten('fehlt');
    const start = await ladeStart();
    const a = auswahl({ weggelassen: ['rolle:72', 'rolle:71', 'status:9'] });
    // `rolle:72` kam nicht prüfbar zurück (weder gewählt noch abgewählt), `rolle:71` wird jetzt eingerichtet.
    const leiter = punkteAus(a, namenAus([], [], null)).filter((p) => p.id === 'rolle:71');
    await einrichten(start, a, leiter, ['kalender'], () => {});
    expect((await auswahlLesen(start)).auswahl?.weggelassen).toEqual(['rolle:72', 'kalender']);
  });

  it('zweiter Durchlauf ohne Änderung: kein einziger Schreibaufruf', async () => {
    demoStarten('');
    const { start, punkte: p } = await punkte(auswahl());
    await einrichten(start, auswahl(), p, [], () => {});
    const original = window.fetch;
    const geschrieben: string[] = [];
    window.fetch = (input, init) => {
      if ((init?.method ?? 'GET') !== 'GET') geschrieben.push(init!.method!);
      return original(input, init);
    };
    await einrichten(start, auswahl({ fertig: true }), [], [], () => {});
    expect(geschrieben).toEqual([]);
  });

  /** Wer Berechtigungen verwaltet, aber die Ablage „Einstellungen“ nicht bearbeiten darf (Antwort gemessen 23.12.2026). */
  const ohneSchreibrecht = () => {
    const original = window.fetch;
    const geschrieben: string[] = [];
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if ((init?.method ?? 'GET') === 'GET') return original(input, init);
      if (url.includes('/customdatavalues'))
        return Promise.resolve(
          new Response(
            JSON.stringify({
              message: 'A server error occurred',
              messageKey: 'server.error',
              errors: [{ message: 'Keine ausreichende Berechtigung. (edit custom data)' }],
            }),
            { status: 403 },
          ),
        );
      geschrieben.push(url);
      return original(input, init);
    };
    return geschrieben;
  };

  it('Beheben ohne Schreibrecht an „Einstellungen“: das fehlende Recht wird gesetzt, die Auswahl bleibt', async () => {
    demoStarten('fehlt');
    const start = await ladeStart();
    const { auswahl: a, version } = await auswahlLesen(start);
    const vorher = await ladePruefung(start);
    const offen =
      vorher.art === 'liste' ? vorher.befunde.filter((b) => b.stand.art === 'fehlt') : [];
    expect(a?.fertig && offen.length).toBe(1);
    const geschrieben = ohneSchreibrecht();
    await einrichten(
      start,
      a!,
      offen.map((b) => b.punkt),
      [],
      () => {},
    );
    expect(geschrieben.length).toBeGreaterThan(0);
    const danach = await ladePruefung(start);
    expect(danach.art === 'liste' && danach.befunde.every((b) => b.stand.art === 'ok')).toBe(true);
    expect((await auswahlLesen(start)).version).toBe(version);
  });

  it('andere Auswahl ohne Schreibrecht: sagt, welches Recht fehlt, und setzt nichts', async () => {
    demoStarten('fehlt');
    const { start, punkte: p } = await punkte(auswahl({ rollen: [71] }));
    const geschrieben = ohneSchreibrecht();
    const fehler: unknown = await einrichten(
      start,
      auswahl({ rollen: [71] }),
      p,
      [],
      () => {},
    ).catch((e: unknown) => e);
    expect(einrichtungsMeldung(fehler).text).toMatch(
      /Kategorie „Gemeinde-Stream: Einstellungen“ der Erweiterung zu bearbeiten/,
    );
    expect(geschrieben).toEqual([]);
  });

  it('blieb etwas Ungeprüftes liegen, ist die Einrichtung danach nicht fertig', async () => {
    demoStarten('');
    const { start, punkte: p } = await punkte(auswahl());
    await einrichten(start, auswahl(), p.slice(0, 2), [], () => {}, false);
    expect((await auswahlLesen(start)).auswahl).toMatchObject({ fertig: false });
  });

  it.each([1, 2])(
    'Aussetzer beim %i. Speichern der Auswahl: „Erneut versuchen“ möglich, der zweite Lauf geht durch',
    async (wievieltes) => {
      demoStarten('');
      const { start, punkte: alle } = await punkte(auswahl());
      const p = alle.filter((x) => x.art !== 'eigen');
      const original = window.fetch;
      let n = 0;
      window.fetch = (input, init) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const schreibt = (init?.method ?? 'GET') !== 'GET' && url.includes('/customdatavalues');
        return schreibt && ++n === wievieltes
          ? Promise.resolve(new Response('', { status: 503 }))
          : original(input, init);
      };
      const fehler: unknown = await einrichten(start, auswahl(), p, [], () => {}).catch(
        (e: unknown) => e,
      );
      expect(fehler).toBeInstanceOf(Error);
      expect(einrichtungsMeldung(fehler).nochmal).toBe(true);
      await einrichten(start, auswahl(), p, [], () => {});
      expect((await auswahlLesen(start)).auswahl).toMatchObject({ fertig: true });
    },
  );

  it('„kein Termin“ nimmt den gespeicherten Kalender wirklich heraus', async () => {
    demoStarten('fehlt');
    const start = await ladeStart();
    const punkt = kalenderPunkt(start, null, 'Gemeindeabend', '');
    expect(await punkt.stimmt()).toBe(false);
    await einrichten(start, auswahl(), [punkt], [], () => {});
    expect((await einstellungenStand(start)).inhalt).toEqual({
      kalender: null,
      suchwort: 'Gemeindeabend',
    });
  });

  it('gespeicherte Gruppe gelöscht: Assistent und Prüfliste gehen trotzdem auf; ein Aussetzer wirft', async () => {
    demoStarten('fehlt');
    const start = await ladeStart();
    const original = window.fetch;
    let status = 404;
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      return url.includes('/groups/7/roles')
        ? Promise.resolve(new Response('{}', { status }))
        : original(input, init);
    };
    expect(await ladeAssistent(start)).toMatchObject({ rollen: [], auswahl: { gruppe: 7 } });
    expect((await ladePruefung(start)).art).toBe('liste');
    status = 503;
    await expect(ladeAssistent(start)).rejects.toThrow();
  });

  it('Prüfliste: ein fehlendes Recht ist offen; „bestand“ ohne Auswahl hat keine Liste', async () => {
    demoStarten('fehlt');
    const stand = await ladePruefung(await ladeStart());
    expect(stand.art).toBe('liste');
    if (stand.art !== 'liste') return;
    expect(stand.befunde.filter((b) => b.stand.art === 'fehlt').map((b) => b.punkt.id)).toEqual([
      'rolle:72',
    ]);
    _vergissModul();
    demoStarten('bestand');
    expect(await ladePruefung(await ladeStart())).toEqual({ art: 'keine' });
  });
});

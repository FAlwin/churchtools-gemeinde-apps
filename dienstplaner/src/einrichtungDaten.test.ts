// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import type { Auswahl } from '@shared/dienstplan/einrichtungSoll';
import {
  allePunkte,
  einrichten,
  ladeErstEinrichtung,
  ladePruefung,
  ladeStand,
  pruefen,
} from './einrichtungDaten';
import { _vergissModul } from './ladeEntwuerfe';
import { ladeStart, type Start } from './start';

/** Gegen das nachgespielte ChurchTools der Demo, mit den echten Wegen. */
let schreibend: { was: string; json: Record<string, unknown> }[];
let start: Start;
const echt = window.fetch;
async function demo(fall: string) {
  vi.resetModules();
  const { demoStarten } = await import('./demo');
  demoStarten(fall);
  const innen = window.fetch;
  window.fetch = (ziel, init) => {
    const url = new URL(typeof ziel === 'string' ? ziel : (ziel as Request).url, 'https://ct.test');
    const m = init?.method ?? 'GET';
    if (m !== 'GET' && url.pathname.startsWith('/api/'))
      schreibend.push({
        was: `${m} ${url.pathname}`,
        json: JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<
          string,
          unknown
        >,
      });
    return innen(url.href, init);
  };
  start = await ladeStart();
}
beforeEach(() => {
  schreibend = [];
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  window.fetch = echt;
});

/** Ein Lauf wie im Assistenten: laden, Punkte bilden, prüfen, nur Fehlendes einrichten. */
async function lauf(
  aendern: (a: Auswahl) => Auswahl = (a) => a,
  ohne: string[] = [],
  vollstaendig = true,
) {
  const s = await ladeStand(start);
  const auswahl = aendern(s.auswahl);
  const alle = allePunkte(s, auswahl);
  const offen = (await pruefen(alle, auswahl.weggelassen))
    .filter((b) => b.stand.art === 'fehlt')
    .map((b) => b.punkt)
    .filter((p) => !(p.art === 'eigen' && p.vonHand));
  await einrichten({
    start,
    auswahl,
    punkte: offen.filter((p) => !ohne.includes(p.id)),
    abgewaehlt: ohne,
    bekannt: alle.map((p) => p.id),
    merken: true,
    vollstaendig,
    onFertig: () => {},
  });
}
const nurTechnik = (a: Auswahl): Auswahl => ({
  ...a,
  dienstgruppen: a.dienstgruppen.filter((d) => d.id === 3),
});
const mitGruppe =
  (teil: Partial<Auswahl['dienstgruppen'][number]['gruppen'][number]>) =>
  (a: Auswahl): Auswahl => ({
    ...a,
    dienstgruppen: nurTechnik(a).dienstgruppen.map((d) => ({
      ...d,
      gruppen: d.gruppen.map((g) => ({ ...g, ...teil })),
    })),
  });
const offene = async () =>
  Object.fromEntries(
    (await ladePruefung(start)).befunde
      .filter((b) => b.stand.art !== 'ok')
      .map((b) => [b.punkt.id, b.stand.art]),
  );
const geschrieben = (authId: number) => schreibend.filter((x) => x.json.authId === authId);

describe('Einrichtung gegen das nachgespielte ChurchTools', () => {
  it('ganz neu: Laden und Prüfen schreiben nichts; danach bleibt nur, was die App nur prüft', async () => {
    await demo('einrichten');
    expect(await ladeErstEinrichtung()).toBe('neu');
    expect(await ladePruefung(start)).toMatchObject({ ohneAuswahl: true, neu: true });
    expect(schreibend).toEqual([]);

    await lauf(nurTechnik);
    expect(await offene()).toEqual({
      'grundrecht:events': 'fehlt',
      'grundrecht:kalender': 'fehlt',
    });
    expect(await ladeErstEinrichtung()).toBeNull();
    // Ohne ausdrücklichen Wunsch weder das Selbst-Eintragen noch ein Planungsrecht, und nie „Alle“.
    expect(geschrieben(10302)).toEqual([]);
    expect(geschrieben(305)).toEqual([]);
    expect(JSON.stringify(schreibend)).not.toContain('[-1]');
    // Nur an Rollen der Gruppe, nie am Gruppentyp.
    const rechte = schreibend.filter((x) => x.was.includes('/permissions/'));
    expect(rechte.every((x) => x.was.startsWith('PUT /api/permissions/group_role/7'))).toBe(true);
  });

  it('zweiter Durchlauf mit derselben Auswahl: kein Schreibaufruf', async () => {
    await demo('einrichten');
    await lauf(nurTechnik);
    schreibend = [];
    await lauf();
    expect(schreibend).toEqual([]);
  });

  it('blieb etwas ungeprüft liegen: bleibt „angefangen“, wiederholt schreibt es nichts', async () => {
    await demo('einrichten');
    await lauf(nurTechnik, [], false);
    expect(await ladeErstEinrichtung()).toBe('angefangen');
    schreibend = [];
    await lauf(undefined, [], false);
    expect(schreibend).toEqual([]);
  });

  it('von Hand am Gruppentyp eingerichtet: alles in Ordnung, keine Karte, nichts zu schreiben', async () => {
    await demo('');
    expect(await ladeErstEinrichtung()).toBeNull();
    const p = await ladePruefung(start);
    expect(p).toMatchObject({ ohneAuswahl: true, neu: false });
    // Geprüft werden nur die Dienstgruppen mit Ablage (Technik, Musik), nicht „Programm“.
    expect(p.auswahl.dienstgruppen.map((d) => d.id)).toEqual([3, 4]);
    expect(await offene()).toEqual({});
    expect(schreibend).toEqual([]);
  });

  it('Aussetzer mittendrin: „angefangen“, dann weiter ohne doppelte Ablage', async () => {
    await demo('einrichtenfehler');
    await expect(lauf(nurTechnik)).rejects.toMatchObject({ status: 503 });
    expect(await ladeErstEinrichtung()).toBe('angefangen');
    await lauf();
    expect(await ladeErstEinrichtung()).toBeNull();
    const angelegt = schreibend
      .filter((x) => x.was.endsWith('/customdatacategories'))
      .map((x) => x.json.shorty);
    expect(angelegt).toHaveLength(3);
    expect(new Set(angelegt).size).toBe(3);
  });

  it('Rolle ohne Leitung als Planer: Planungsrecht nur für diese Dienstgruppe', async () => {
    await demo('einrichten');
    await lauf(mitGruppe({ planer: [716, 719] }));
    expect(geschrieben(305)).toEqual([
      { was: 'PUT /api/permissions/group_role/719', json: { authId: 305, dataId: [3] } },
    ]);
  });

  it('Selbst-Eintragen gewünscht: nur für die Rollen, die mitmachen', async () => {
    await demo('einrichten');
    await lauf(mitGruppe({ mitarbeit: [715], planer: [716], frei: true }));
    expect(geschrieben(10302).map((x) => x.was)).toEqual(['PUT /api/permissions/group_role/715']);
  });

  it('in der Vorschau abgewählt: bleibt weggelassen und zählt nicht als offen', async () => {
    await demo('einrichten');
    await lauf(nurTechnik, ['mitmachen:719']);
    expect((await offene())['mitmachen:719']).toBe('weggelassen');
    expect(schreibend.some((x) => x.was.endsWith('/719'))).toBe(false);
  });

  it('nur geprüft: niemand kann „Programm“ planen; wem „Events“ fehlt, steht mit Rolle und Zahl da', async () => {
    await demo('einrichten');
    const { befunde } = await ladePruefung(start);
    const punkt = (id: string) => {
      const b = befunde.find((x) => x.punkt.id === id)!;
      return { art: b.stand.art, text: b.punkt.art === 'eigen' ? b.punkt.zeilen.join(' ') : '' };
    };
    expect(punkt('leitung:1').art).toBe('fehlt');
    expect(punkt('leitung:3').art).toBe('ok');
    expect(punkt('grundrecht:events').text).toContain(
      '„Mitarbeiter“ in „Technik“ (1 von 3 Personen)',
    );
  });
});

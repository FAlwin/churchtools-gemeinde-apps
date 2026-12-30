import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Befund } from '@shared/ct/einrichtung';
import { Angehalten, OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { ApiError } from '@ui/ct/fehler';
import { gruppeEinrichten, type Wahl } from './einrichten';
import { gruppenPruefen } from './einrichtungPruefen';
import {
  DEFINITIONEN,
  kategorieVon,
  LEITER,
  MODUL,
  N,
  nachbauEnde,
  nachbauStarten,
  schl,
  TEILNEHMER,
  type Nachbau,
} from './nachbau.testhilfe';

/** Die Prüfung über alle Gruppen (ER-7a) gegen die nachgestellte Instanz – nach echtem „Gruppe einrichten“. */
let ct: Nachbau;

const WAHL: Wahl = {
  rollen: [
    { rolle: LEITER, stufe: 'leitung' },
    { rolle: TEILNEHMER, stufe: 'mitglied' },
  ],
  punkte: 'vorschlagen',
  kalender: 4,
};
const GRUPPENRECHTE = {
  key: 'churchdb',
  permissions: [
    { authId: 10119, key: '+see hidden group' },
    { authId: 10111, key: '+do group meeting' },
    { authId: 10124, key: '+admin meetings' },
  ],
};

beforeEach(async () => {
  ct = nachbauStarten();
  ct.definitionen = { modules: [...DEFINITIONEN.modules, GRUPPENRECHTE] };
  await gruppeEinrichten(MODUL, { id: 194, name: 'Technik', versteckt: false }, WAHL);
  await gruppeEinrichten(MODUL, { id: 11, name: 'Gemeindeleitung', versteckt: true }, WAHL);
  ct.aufrufe.length = 0;
});
afterEach(nachbauEnde);

const offen = (befunde: readonly Befund[]) =>
  befunde.filter((b) => b.stand.art !== 'ok').map((b) => [b.punkt.id, b.stand.art]);

/** Antworten des Nachbaus für einzelne Adressen ersetzen. */
function statt(antworten: (pfad: string) => Response | null): void {
  const echt = vi.mocked(globalThis.fetch).getMockImplementation()!;
  vi.mocked(globalThis.fetch).mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const eigen = antworten(new URL(url).pathname.replace(/^\/api/, ''));
    return eigen ? Promise.resolve(eigen) : echt(input, init);
  });
}
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('gruppenPruefen', () => {
  it('nach dem Einrichten stimmt jede Gruppe – und geprüft wird nur lesend', async () => {
    const p = await gruppenPruefen(MODUL);
    expect(offen(p.befunde)).toEqual([]);
    expect(p.gruppen).toEqual([
      { id: 11, name: 'Gemeindeleitung', abweichungen: [], ungeprueft: [] },
      { id: 194, name: 'Technik', abweichungen: [], ungeprueft: [] },
    ]);
    expect(p.unbekannt).toEqual([]);
    expect(p.hinweise).toEqual([]);
    expect(p.versteckte).toBe(false);
    expect(ct.aufrufe.filter((a) => !a.startsWith('GET '))).toEqual([]);
  });

  it('ein Fehler bei einer Gruppe macht nur diese „nicht prüfbar“', async () => {
    ct.werteLesenFehlerFuer.set(kategorieVon(ct, 'protokolle-g194'), 500);
    const p = await gruppenPruefen(MODUL);
    expect(offen(p.befunde)).toEqual([['g194:lesen', 'nichtPruefbar']]);
    expect(p.befunde.some((b) => b.punkt.id.startsWith('g11:rolle:'))).toBe(true);
  });

  it('eine Gruppe, die ChurchTools nicht nennt, ist nicht prüfbar – „versteckt“ wird nicht geraten', async () => {
    statt((pfad) =>
      pfad === '/groups'
        ? json(200, {
            data: [{ id: 194, name: 'Technik', settings: { isHidden: false } }],
            meta: { pagination: { lastPage: 1 } },
          })
        : null,
    );
    const p = await gruppenPruefen(MODUL);
    expect(offen(p.befunde)).toEqual([['g11:lesen', 'nichtPruefbar']]);
    expect(p.gruppen[0]).toEqual({
      id: 11,
      name: 'Gemeindeleitung',
      abweichungen: [],
      ungeprueft: ['ChurchTools nennt dir diese Gruppe nicht.'],
    });
  });

  it('abgemeldet (401) bricht ganz ab, statt „nicht prüfbar“ zu nennen', async () => {
    statt((pfad) =>
      pfad.startsWith('/permissions/group_role/')
        ? json(401, { message: 'Session abgelaufen' })
        : pfad === '/whoami'
          ? json(200, { data: { id: -1, lastName: 'Anonymous' } })
          : null,
    );
    await expect(gruppenPruefen(MODUL)).rejects.toSatisfy(
      (e) => e instanceof ApiError && e.status === 401,
    );
  });

  it('„Kein Zugriff, hat aber noch Rechte“ wird genannt; lässt es sich nicht lesen, steht das da', async () => {
    await gruppeEinrichten(
      MODUL,
      { id: 194, name: 'Technik', versteckt: false },
      { ...WAHL, rollen: [WAHL.rollen[0], { rolle: TEILNEHMER, stufe: 'keine' }] },
    );
    ct.rechte.get(TEILNEHMER)!.add(schl(N.dat, kategorieVon(ct, 'protokolle-g194')));
    const p = await gruppenPruefen(MODUL);
    expect(p.hinweise).toEqual([
      {
        gruppe: 194,
        gruppenName: 'Technik',
        rolle: TEILNEHMER,
        rollenName: 'Teilnehmer',
        rechte: 1,
      },
    ]);
    // Ein Hinweis ist kein Urteil: Die Gruppe stimmt trotzdem.
    const technik = p.gruppen.find((g) => g.id === 194)!;
    expect([...technik.abweichungen, ...technik.ungeprueft]).toEqual([]);
    statt((pfad) =>
      pfad === `/permissions/group_role/${TEILNEHMER}` ? json(200, { data: {} }) : null,
    );
    expect((await gruppenPruefen(MODUL)).hinweise[0].rechte).toBeNull();
  });

  it('ein Fehler trifft nur seine Gruppe, mit Grund', async () => {
    ct.werteLesenFehlerFuer.set(kategorieVon(ct, 'protokolle-g194'), 500);
    const p = await gruppenPruefen(MODUL);
    expect(p.gruppen.map((g) => g.ungeprueft)).toEqual([
      [],
      ['ChurchTools hat Rollen oder Einstellung dieser Gruppe nicht geliefert.'],
    ]);
  });

  it('unbekannte Rechte stehen einmal oben, keine Gruppe wird deswegen „nicht prüfbar“', async () => {
    ct.definitionen = DEFINITIONEN;
    ct.rechte.get(LEITER)!.delete(schl(N.dat, kategorieVon(ct, 'protokolle-g194')));
    const p = await gruppenPruefen(MODUL);
    expect(p.unbekannt.sort()).toEqual([
      'Gruppentreffen durchführen',
      'Gruppentreffen pflegen',
      'Versteckte Gruppe sehen',
    ]);
    expect(p.gruppen.flatMap((g) => g.ungeprueft)).toEqual([]);
    // Die echte Abweichung bleibt sichtbar.
    expect(p.gruppen.find((g) => g.id === 194)!.abweichungen).toEqual([
      'Rolle „Leiter“ (Stufe „Leitung“): Es fehlt: Protokolle ansehen.',
    ]);
  });

  it('lässt sich die Liste der Gruppenrechte nicht lesen, steht auch das nur oben', async () => {
    const echt = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation((input, init) =>
      String(input instanceof Request ? input.url : input).includes('scope=internal')
        ? Promise.resolve(json(500, {}))
        : echt(input, init),
    );
    const p = await gruppenPruefen(MODUL);
    expect(p.unbekannt).toHaveLength(3);
    expect(p.gruppen.flatMap((g) => [...g.ungeprueft, ...g.abweichungen])).toEqual([]);
  });

  it('nur eine Gruppe: die andere wird nicht gelesen; auch mit Abweichung wird nichts geschrieben', async () => {
    ct.definitionen = DEFINITIONEN;
    ct.rechte.get(LEITER)!.delete(schl(N.dat, kategorieVon(ct, 'protokolle-g194')));
    ct.aufrufe.length = 0;
    const p = await gruppenPruefen(MODUL, undefined, 194);
    expect(p.gruppen.map((g) => g.id)).toEqual([194]);
    expect(p.gruppen[0].abweichungen).toHaveLength(1);
    expect(ct.aufrufe.filter((a) => a.includes('/groups/11/'))).toEqual([]);
    expect(ct.aufrufe.filter((a) => !a.startsWith('GET '))).toEqual([]);
  });

  it('meldet den Fortschritt in Gruppen und lässt sich schon bei der ersten anhalten', async () => {
    const schritte: string[] = [];
    let halt = false;
    const lauf: Lauf = {
      ...OHNE_WARTEN,
      fortschritt: (fertig, von) => schritte.push(`${fertig}/${von}`),
      pruefeHalt: () => {
        if (halt) throw new Angehalten();
      },
    };
    await gruppenPruefen(MODUL, lauf);
    expect(schritte).toEqual(['0/2', '1/2']);
    ct.aufrufe.length = 0;
    await expect(
      gruppenPruefen(MODUL, { ...lauf, fortschritt: () => (halt = true) }),
    ).rejects.toBeInstanceOf(Angehalten);
    expect(ct.aufrufe.filter((a) => a.includes('/roles'))).toEqual([]);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Befund } from '@shared/ct/einrichtung';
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
    expect(p.kacheln.liste).toEqual([
      { id: 'g11', titel: 'Gemeindeleitung' },
      { id: 'g194', titel: 'Technik' },
    ]);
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
    expect(p.kacheln.liste[0]).toEqual({ id: 'g11', titel: 'Gemeindeleitung' });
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
    statt((pfad) =>
      pfad === `/permissions/group_role/${TEILNEHMER}` ? json(200, { data: {} }) : null,
    );
    expect((await gruppenPruefen(MODUL)).hinweise[0].rechte).toBeNull();
  });
});

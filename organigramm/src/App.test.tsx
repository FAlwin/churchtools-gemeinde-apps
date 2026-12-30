// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { baumAus, elternAus, type Knoten, type OrgGruppe } from '@shared/organigramm/gruppen';
import { knotenAmPfad } from '@shared/organigramm/ansichten';
import { rollenAus } from '@shared/organigramm/mitglieder';
import type { OrgRechte } from '@shared/organigramm/rechte';
import { diensteAus } from '@shared/ct/dienste';
import { App } from './App';
import { ladeStart, type Start } from './start';
import { ladeAktivStatus } from './struktur';
import { ladeMitglieder, type MitgliederDaten } from './ladeMitglieder';
import { ladeEinsaetze } from './ladeEinsaetze';
import { ladePlan } from './plan';
import { ladeSichtbarkeit, speichereSichtbarkeit } from './sichtbarkeitSpeicher';
import { aendereGewolltImSpeicher, ladeGewollt } from './gewolltSpeicher';
import {
  aendereGewollt,
  gewolltSetzen,
  type Gewolltes,
  type GewolltSpeichern,
} from '@shared/organigramm/gewollt';
import type { SpeicherGrund, Versioniert } from '@shared/ct/versionierterWert';
import { ladeGruppenRechte, ladeTeilnehmerRolle } from './mitgliedschaft';
import { personenSuchen } from '@ui/ct/personen';
import type { PersonenStufe } from '@shared/organigramm/personen';
import { fensterKnoepfe } from '@ui/fenster/fenster.testutil';
import { heuteImKalender } from '@shared/ct/zeit';
import { plusTage, tagPunkt } from '@shared/ct/datum';
import { KEINE_GRUPPENRECHTE, type GruppenRechte } from '@shared/organigramm/rechte';
import type { Einsaetze, PersonEinsatz } from '@shared/organigramm/einsaetze';
import { GRUNDWERTE, sommerferienAus, wechseljahre } from '@shared/organigramm/gruppenwechsel';
import { einrichtungAus, type Einrichtung } from '@shared/organigramm/gruppenwechselEinrichtung';
import type { KjDaten } from '@shared/organigramm/gruppenwechselSicht';
import { ladeEinrichtung } from './gruppenwechselSpeicher';
import { ladeFerien, ladeKjDaten } from './ladeKinderJugend';
import {
  spitzenKnopf,
  spitzenName,
  spitzenOptionen,
  spitzenWert,
  waehleSpitze,
} from './spitzenAuswahl.testutil';

vi.mock('./start', () => ({ ladeStart: vi.fn() }));
vi.mock('./ladeMitglieder', async (original) => ({
  ...(await original<typeof import('./ladeMitglieder')>()),
  ladeMitglieder: vi.fn(),
}));
// Ein nachgebautes ChurchTools für Mitgliedschaften (O6): je Person Rolle/Status/Ende – und die Rechte je Gruppe.
const cm = vi.hoisted(() => {
  type M = { rolleId: number | null; status: string | null; ende: string | null };
  const m = new Map<number, M>();
  const log: string[] = [];
  const rechte = {
    wert: { aufnehmen: false, rolleAendern: false, beenden: false, statusAendern: false } as
      | { aufnehmen: boolean; rolleAendern: boolean; beenden: boolean; statusAendern: boolean }
      | Error,
  };
  return {
    m,
    log,
    rechte,
    zugriff: {
      lesen: (_g: number, p: number) => Promise.resolve(m.has(p) ? { ...m.get(p)! } : null),
      anlegen: (_g: number, p: number, f: Record<string, unknown>) => {
        log.push(`anlegen ${p} ${JSON.stringify(f)}`);
        if (m.has(p)) return Promise.reject(new Error('403 schon in der Gruppe'));
        m.set(p, {
          rolleId: f.groupTypeRoleId as number,
          status: f.groupMemberStatus as string,
          ende: null,
        });
        return Promise.resolve();
      },
      aendern: (_g: number, p: number, f: Record<string, unknown>) => {
        log.push(`aendern ${p} ${JSON.stringify(f)}`);
        const alt = m.get(p);
        if (!alt) return Promise.reject(new Error('404 nicht in der Gruppe'));
        m.set(p, {
          rolleId: 'groupTypeRoleId' in f ? (f.groupTypeRoleId as number) : alt.rolleId,
          status: 'groupMemberStatus' in f ? (f.groupMemberStatus as string) : alt.status,
          ende: 'memberEndDate' in f ? (f.memberEndDate as string | null) : alt.ende,
        });
        return Promise.resolve();
      },
      schonDabei: () => new Error('schon dabei'),
      entfernen: (_g: number, p: number) => {
        log.push(`entfernen ${p}`);
        m.delete(p);
        return Promise.resolve();
      },
      nichtUebernommen: (was: string) => new Error(`nicht übernommen: ${was}`),
    },
  };
});
vi.mock('./mitgliedschaft', () => ({
  mitgliedZugriff: cm.zugriff,
  ladeGruppenRechte: vi.fn(() =>
    cm.rechte.wert instanceof Error
      ? Promise.reject(cm.rechte.wert)
      : Promise.resolve(cm.rechte.wert),
  ),
  ladeTeilnehmerRolle: vi.fn(() => Promise.resolve(45)),
}));
vi.mock('@ui/ct/personen', () => ({ personenSuchen: vi.fn() }));
// Ein nachgebautes ChurchTools für die Struktur (O5): Obergruppen je Gruppe und ein Protokoll der Aufrufe.
const ct = vi.hoisted(() => {
  const eltern = new Map<number, number[]>();
  const gruppen = new Set<number>();
  const log: string[] = [];
  const panne: { setzen: Error | null } = { setzen: null };
  return {
    eltern,
    gruppen,
    log,
    panne,
    zugriff: {
      obergruppen: (id: number) => Promise.resolve([...(eltern.get(id) ?? [])]),
      setzen: (id: number, e: number) => {
        log.push(`setzen ${id}→${e}`);
        if (panne.setzen) return Promise.reject(panne.setzen);
        eltern.set(id, [...new Set([...(eltern.get(id) ?? []), e])]);
        return Promise.resolve();
      },
      loesen: (id: number, e: number) => {
        log.push(`loesen ${id}→${e}`);
        eltern.set(
          id,
          (eltern.get(id) ?? []).filter((x) => x !== e),
        );
        return Promise.resolve();
      },
      anlegen: (d: { name: string; typId: number; statusId: number; elternId: number }) => {
        log.push(`anlegen ${d.name} Typ ${d.typId} Status ${d.statusId} unter ${d.elternId}`);
        gruppen.add(300);
        eltern.set(300, [d.elternId]);
        return Promise.resolve(300);
      },
      gibtEs: (id: number) => Promise.resolve(gruppen.has(id)),
      istLeer: () => Promise.resolve(true),
      halt: (text: string) => new Error(text),
      loeschen: (id: number) => {
        log.push(`loeschen ${id}`);
        gruppen.delete(id);
        return Promise.resolve();
      },
      nichtUebernommen: (was: string) => new Error(`nicht übernommen: ${was}`),
    },
  };
});
vi.mock('./struktur', () => ({
  strukturZugriff: ct.zugriff,
  ladeAktivStatus: vi.fn((): Promise<number | null> => Promise.resolve(1)),
}));
vi.mock('./ladeEinsaetze', () => ({ ladeEinsaetze: vi.fn() }));
// jsdom hat keine Zeichenfläche zum Messen – geschätzt wie im Browser ohne Canvas.
vi.mock('./textBreite', () => ({ textBreite: (t: string) => t.length * 8 }));
// Die PDF entsteht im Browser (svg2pdf) – hier zählt nur, dass das Fenster sie anstößt. Das Logo ist Beiwerk.
vi.mock('@ui/teilen/svgSeitenPdf', () => ({ svgSeitenPdf: vi.fn(() => new Promise(() => {})) }));
vi.mock('@ui/ct/logo', () => ({ ladeGemeindeLogo: vi.fn(() => Promise.resolve(null)) }));
// Was der Baum-Reiter bei jedem Zeichnen bekommt (O7b-2) – der echte Reiter, nur mitgeschrieben.
const baumReiter = vi.hoisted((): { spitze: string | null; baum: readonly Knoten[] }[] => []);
vi.mock('./Organigramm', async (original) => {
  const { createElement } = await import('react');
  const echt = await original<typeof import('./Organigramm')>();
  return {
    Organigramm: (p: Parameters<typeof echt.Organigramm>[0]) => {
      baumReiter.push({ spitze: p.spitze, baum: p.baum });
      return createElement(echt.Organigramm, p);
    },
  };
});
// Der Plan (O7) – hier nur, ob der Reiter da ist; die Bedienung prüft NeueGliederung.test.tsx.
vi.mock('./plan', () => ({
  ladePlan: vi.fn(() => Promise.resolve({ ok: true, daten: null })),
  speicherePlan: vi.fn(),
  verwerfePlan: vi.fn(),
}));
// Was für alle ausgeblendet ist (O7b-7) – ohne Angabe nichts; die eigenen Tests stellen es ein.
vi.mock('./sichtbarkeitSpeicher', () => ({
  ladeSichtbarkeit: vi.fn(),
  speichereSichtbarkeit: vi.fn(),
}));
// Die Haken „gewollt“ (O10-3) – ohne Angabe nichts abgehakt; Lesen und Speichern stellt der Block „O10-3“ ein.
vi.mock('./gewolltSpeicher', async (original) => ({
  ...(await original<typeof import('./gewolltSpeicher')>()),
  ladeGewollt: vi.fn(),
  aendereGewolltImSpeicher: vi.fn(),
}));
const gewolltLaden = vi.mocked(ladeGewollt);
const gewolltAendern = vi.mocked(aendereGewolltImSpeicher);
// Gruppenwechsel der Kinder (O9-2) – ohne Angabe nicht eingerichtet; die eigenen Tests stellen es ein.
vi.mock('./gruppenwechselSpeicher', () => ({ ladeEinrichtung: vi.fn() }));
vi.mock('./ladeKinderJugend', () => ({ ladeFerien: vi.fn(), ladeKjDaten: vi.fn() }));
const einrichtungLaden = vi.mocked(ladeEinrichtung);
const ferienLaden = vi.mocked(ladeFerien);
const kjLaden = vi.mocked(ladeKjDaten);
const laden = vi.mocked(ladeStart);
const sichtbarkeitLaden = vi.mocked(ladeSichtbarkeit);
const sichtbarkeitSpeichern = vi.mocked(speichereSichtbarkeit);
const mitgliederLaden = vi.mocked(ladeMitglieder);
const einsaetzeLaden = vi.mocked(ladeEinsaetze);

const g = (id: number, name: string, typId = 2, farbe: string | null = null): OrgGruppe => ({
  id,
  name,
  typId,
  statusId: 1,
  farbe,
});
// Gottesdienst (10) → Technik (7) → Stream (12); Café (47); Verteiler „Infos“ (34, Typ 9)
const GRUPPEN = [
  g(10, 'Gottesdienst'),
  g(7, 'Technik'),
  g(12, 'Stream', 2, 'gray'),
  g(47, 'Café'),
  g(34, 'Infos', 9),
];
const ELTERN = elternAus([
  { groupId: 10, children: [7] },
  { groupId: 7, children: [12] },
]);

/**
 * Als Gruppen-Admin über „Einstellungen“ einen Typ für alle aus- oder wieder einblenden – seit die Typ-Schildchen weg
 * sind (30.10.2026) der einzige Weg. Gespeichert wird wie in ChurchTools: Der neue Stand gilt sofort.
 */
async function typFuerAlleUmschalten(typ: RegExp) {
  sichtbarkeitSpeichern.mockImplementation((inhalt) =>
    Promise.resolve({
      ok: true,
      daten: {
        version: 9,
        zeit: '2026-10-30T10:00:00Z',
        von: { personId: 1, name: 'Alwin' },
        inhalt,
      },
    }),
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Einstellungen' }));
  const d = within(screen.getByRole('dialog', { name: 'Was das Organigramm zeigt' }));
  fireEvent.click(d.getByRole('checkbox', { name: typ }));
  fireEvent.click(d.getByRole('button', { name: 'Speichern' }));
  await vi.waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Was das Organigramm zeigt' })).toBeNull(),
  );
}

/**
 * Die Werkzeugzeile des Reiters Organigramm (B5): Ansicht wählen = Auswahlknopf → Menü; „⋯“ → Eintrag; Filter öffnen →
 * „Personen“ und „Welche Rollen“. Jeder Griff ist ein Klick auf das, was ein Mensch anklickt – nicht auf den Zustand.
 */
const ansichtWaehlen = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: /^Ansicht: / }));
  fireEvent.click(
    within(screen.getByRole('menu', { name: 'Ansicht' })).getByRole('menuitem', { name }),
  );
};
const ansichtName = () =>
  screen
    .getByRole('button', { name: /^Ansicht: / })
    .getAttribute('aria-label')
    ?.slice('Ansicht: '.length);
const mehrKlick = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
  fireEvent.click(
    within(screen.getByRole('menu', { name: 'Mehr' })).getByRole('menuitem', { name }),
  );
};
const mehrEintraege = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
  const namen = within(screen.getByRole('menu', { name: 'Mehr' }))
    .getAllByRole('menuitem')
    .map((m) => m.textContent);
  fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
  return namen;
};
/** Den Filter aufklappen, falls er zu ist – und die Gruppe darin zurückgeben. */
const filterGruppe = (titel: string) => {
  if (!screen.queryByRole('dialog', { name: 'Filter' }))
    fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
  return within(screen.getByRole('group', { name: titel }));
};
const personenWahl = (name: 'Aus' | 'Nur Rollen' | 'Alle') =>
  fireEvent.click(filterGruppe('Personen').getByRole('radio', { name }));

/** Rechte ohne alles – Tests setzen nur, was sie brauchen (EINE Stelle, wenn ein Recht dazukommt). */
const rechte = (x: Partial<OrgRechte> = {}): OrgRechte => ({
  gruppenVerwalten: false,
  anlegbareTypen: [],
  bearbeitbareGruppen: [],
  bearbeitbareTypen: [],
  mitgliederAlle: false,
  mitgliederGruppen: [],
  mitgliederTypen: [],
  rechteVerwalten: false,
  ...x,
});

function start(extra: Partial<Start> = {}): Start {
  return {
    ichId: 1,
    vorname: 'Alwin',
    gemeinde: 'ECG',
    gruppen: GRUPPEN,
    baum: baumAus(GRUPPEN, ELTERN),
    eltern: ELTERN,
    typFarben: new Map([
      [2, 'lime'],
      [9, 'teal'],
    ]),
    ablagenAnlegen: false,
    typNamen: new Map([
      [2, 'Dienst'],
      [9, 'Verteiler'],
    ]),
    rollen: rollenAus([
      // Rollen der Dienst-Gruppen (Typ 2), wie gemessen – Mitarbeiter ist die Standardrolle
      { id: 15, name: 'Mitarbeiter', isLeader: false, sortKey: 0, groupTypeId: 2, isDefault: true },
      { id: 16, name: 'Leiter', isLeader: true, sortKey: 1, groupTypeId: 2 },
      { id: 17, name: 'Co-Leiter', isLeader: true, sortKey: 2, groupTypeId: 2 },
    ]),
    dienste: diensteAus([{ id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7] }]),
    rechte: rechte({ gruppenVerwalten: true }),
    geleitet: [],
    ...extra,
  };
}

const p = (id: number, name: string) => [id, { id, name, bild: null, initialen: name[0] }] as const;
const MITGLIEDER: MitgliederDaten = {
  je: new Map([
    [
      10,
      {
        art: 'sichtbar',
        mitglieder: [
          { personId: 2, rolleId: 15 },
          { personId: 1, rolleId: 16 },
        ],
        angefragt: [],
      },
    ],
    [
      7,
      {
        art: 'sichtbar',
        mitglieder: [
          { personId: 3, rolleId: 15 },
          { personId: 4, rolleId: 17 },
          { personId: 1, rolleId: 16 },
        ],
        angefragt: [],
      },
    ],
    [12, { art: 'verborgen' }],
    [47, { art: 'fehler' }],
    [34, { art: 'sichtbar', mitglieder: [], angefragt: [{ personId: 5, rolleId: 15 }] }],
  ]),
  personen: new Map([
    p(1, 'Alwin Friesen'),
    p(2, 'Bea Berg'),
    p(3, 'Carl Clau'),
    p(4, 'Dora Dorn'),
    p(5, 'Emil Ernst'),
  ]),
};

const zeile = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

const e = (vergangen: number, kommend = 0): PersonEinsatz => ({
  vergangen,
  kommend,
  letzter: '2026-10-18T08:00:00Z',
  jeDienst: new Map([[6, vergangen]]),
});
// Alwin dient fast jede Woche; Carl ist im Dienst-Team Technik, aber ohne Einsatz; Ton hat 3 freie Plätze
const EINSAETZE: Einsaetze = {
  jePerson: new Map([
    [1, e(30, 2)],
    [4, e(2)],
  ]),
  offenJeDienst: new Map([[6, 3]]),
};

beforeEach(() => {
  cm.m.clear();
  cm.m.set(3, { rolleId: 15, status: 'active', ende: null });
  cm.m.set(4, { rolleId: 17, status: 'active', ende: null });
  cm.m.set(1, { rolleId: 16, status: 'active', ende: null });
  cm.log.length = 0;
  cm.rechte.wert = { aufnehmen: false, rolleAendern: false, beenden: false, statusAendern: false };
  ct.eltern.clear();
  ct.eltern.set(7, [10]);
  ct.eltern.set(12, [7]);
  ct.gruppen.clear();
  ct.log.length = 0;
  ct.panne.setzen = null;
  localStorage.clear();
  // Die Tests bis O7b-2 sind für die Karten geschrieben – damals die Startansicht. Was ohne Wahl kommt, prüfen eigene
  // Tests (O7b-2/O7b-3), die diese Wahl wieder entfernen.
  localStorage.setItem('organigramm-ansicht', '"karten"');
  window.location.hash = '';
  laden.mockResolvedValue(start());
  sichtbarkeitLaden.mockReset();
  sichtbarkeitLaden.mockResolvedValue({ ok: true, daten: null });
  sichtbarkeitSpeichern.mockReset();
  mitgliederLaden.mockResolvedValue(MITGLIEDER);
  einsaetzeLaden.mockResolvedValue(EINSAETZE);
  einrichtungLaden.mockReset();
  einrichtungLaden.mockResolvedValue({ art: 'keine' });
  gewolltLaden.mockReset();
  gewolltLaden.mockResolvedValue({ art: 'keine' });
  gewolltAendern.mockReset();
});

describe('App des Organigramms (O2)', () => {
  it('Bereiche als Karten, Untergruppen als Zeilen – mit Personen, Leitung und Diensten', async () => {
    render(<App />);
    const gd = within(await screen.findByRole('region', { name: 'Gottesdienst' }));
    // Große Bereiche zuerst (die meisten Gruppen darunter), dann nach Name – nicht einfach alphabetisch
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Gottesdienst',
      'Café',
      'Infos',
    ]);
    // Kopf: Gruppen darunter, Personen im ganzen Bereich (jede einmal), Leitung der Gruppe selbst
    expect(await gd.findByText('1 Gruppe · 4 Personen · Leitung: Alwin Friesen')).toBeTruthy();
    // Technik: Leiter vor Co-Leiter (Reihenfolge aus ChurchTools), Dienst als Schildchen
    expect(gd.getByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn')).toBeTruthy();
    expect(gd.getByText('Ton')).toBeTruthy();
    // Stream: kein Leserecht → bleibt im Baum, ohne Namen
    expect(gd.getByText('Mitglieder nicht sichtbar')).toBeTruthy();
  });

  it('vorübergehender Fehler bei einer Gruppe → dort gesagt und „Erneut versuchen“ lädt nur nach', async () => {
    render(<App />);
    // Café ist ein Bereich: sein Kopf sagt es selbst (nicht nur der Hinweis oben)
    const cafe = within(await screen.findByRole('region', { name: 'Café' }));
    expect(cafe.getByText('Mitglieder gerade nicht ladbar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(mitgliederLaden).toHaveBeenCalledTimes(2);
    expect(mitgliederLaden).toHaveBeenLastCalledWith([47]);
    expect(laden).toHaveBeenCalledTimes(1);
  });

  it('Bereich MIT Untergruppen, selbst nicht lesbar → sein Kopf sagt es (nicht nur Zahlen der Untergruppen)', async () => {
    mitgliederLaden.mockResolvedValue({
      ...MITGLIEDER,
      je: new Map([...MITGLIEDER.je, [10, { art: 'verborgen' }]]),
    });
    render(<App />);
    const kopf = within(await screen.findByRole('region', { name: 'Gottesdienst' })).getAllByRole(
      'button',
    )[0];
    expect(kopf.textContent).toContain('1 Gruppe');
    expect(kopf.textContent).toContain('Mitglieder nicht sichtbar');
  });

  it('keine Typ-Schildchen mehr – ein früher im Gerät ausgeblendeter Typ ist wieder zu sehen (30.10.2026)', async () => {
    // Bis 30.10.2026 merkte sich jedes Gerät ausgeblendete Typen. Ohne Schildchen ließen sie sich nicht mehr einblenden.
    localStorage.setItem('organigramm-ausgeblendete-typen', '[9]');
    render(<App />);
    expect(await screen.findByRole('region', { name: 'Infos' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Gruppentypen' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Verteiler/ })).toBeNull();
  });

  it('Gruppenfenster: Rollen in ChurchTools-Reihenfolge, Ober-/Untergruppen zum Weiterklicken, Link nach ChurchTools', async () => {
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(zeile('Technik'));
    expect(screen.getByRole('region', { name: 'Leiter' }).textContent).toContain('Alwin Friesen');
    expect(screen.getByRole('region', { name: 'Co-Leiter' }).textContent).toContain('Dora Dorn');
    const titel = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titel.slice(0, 3)).toEqual(['Leiter · 1', 'Co-Leiter · 1', 'Mitarbeiter · 1']);
    // Dienste der Gruppe im Fenster (die Zeile im Baum zeigt „Ton“ ebenfalls)
    expect(screen.getByText('Dienste aus dieser Gruppe').parentElement?.textContent).toContain(
      'Ton',
    );
    expect(
      screen.getByRole('link', { name: 'In ChurchTools öffnen' }).getAttribute('href'),
    ).toMatch(/\/groups\/7\/dashboard$/);
    // weiter zur Untergruppe
    fireEvent.click(screen.getByRole('button', { name: 'Stream' }));
    expect(
      screen.getByText('Die Mitglieder dieser Gruppe darfst du in ChurchTools nicht sehen.'),
    ).toBeTruthy();
  });

  it('Fenster für Fenster zurück: Gruppe → Untergruppe → „‹“ → Gruppe; das X schließt und vergisst (02.11.2026)', async () => {
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(zeile('Technik'));
    // Aus dem Baum geöffnet: kein Vorgänger, kein Pfeil.
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Stream' }));
    expect(screen.getByRole('dialog', { name: 'Stream' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByRole('dialog', { name: 'Technik' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Stream' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    // Neu aus dem Baum geöffnet: der alte Verlauf ist vergessen.
    fireEvent.click(zeile('Technik'));
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
  });

  it('solange Mitglieder laden, steht der Baum schon', async () => {
    mitgliederLaden.mockReturnValue(new Promise(() => {}));
    render(<App />);
    expect((await screen.findAllByText('Mitglieder werden geladen …')).length).toBeGreaterThan(0);
  });

  it('abgemeldet beim Laden der Mitglieder → Hinweis statt halbem Baum', async () => {
    mitgliederLaden.mockRejectedValue(new ApiError(401, 'x'));
    render(<App />);
    expect(await screen.findByText(/nicht mehr angemeldet/)).toBeTruthy();
  });

  it('Start scheitert vorübergehend → „Erneut versuchen“ lädt neu', async () => {
    laden.mockRejectedValueOnce(new ApiError(502, 'x')).mockResolvedValueOnce(start());
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(laden).toHaveBeenCalledTimes(2);
  });
});

describe('O3: offene Plätze, Personen, Hinweise', () => {
  it('offene Plätze als Schildchen an der Gruppe des Dienstes', async () => {
    render(<App />);
    const technik = await screen.findByRole('button', { name: /^Technik/ });
    expect(await within(technik).findByText('3 offen')).toBeTruthy();
  });

  it('Admin: Reiter Organigramm · Personen · Hinweise', async () => {
    render(<App />);
    await screen.findByText('Hallo Alwin');
    expect(screen.getByRole('button', { name: 'Personen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hinweise' })).toBeTruthy();
  });

  it('„Neue Gliederung“ (O7, R13) nur für Gruppen-Admins – im ⋯ des Organigramms, kein Reiter; Leitung kommt auch über die Adresse nicht hin', async () => {
    window.location.hash = '#gliederung';
    const { unmount } = render(<App />);
    expect(await screen.findByRole('button', { name: 'Plan anlegen' })).toBeTruthy();
    // Kein Reiter mehr – der Reiter „Organigramm“ bleibt markiert, „‹ Organigramm“ führt zurück.
    expect(screen.queryByRole('button', { name: 'Neue Gliederung' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Organigramm', pressed: true })).toBeTruthy();
    expect(screen.queryByText('Hallo Alwin')).toBeNull();
    unmount();

    window.location.hash = '';
    laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [7] }));
    render(<App />);
    await screen.findByRole('button', { name: 'Personen' });
    expect(mehrEintraege()).not.toContain('Neue Gliederung');
    cleanup();
    window.location.hash = '#gliederung';
    render(<App />);
    await screen.findByRole('button', { name: 'Personen' });
    expect(screen.queryByRole('button', { name: 'Plan anlegen' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Gottesdienst' })).toBeTruthy();
  });

  it('Admin: ⋯ → „Neue Gliederung“ öffnet die Seite, „‹ Organigramm“ führt zurück (Adresse folgt)', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    // Es gibt keinen Reiter „Neue Gliederung“ – nur den Eintrag im Menü.
    expect(screen.queryByRole('button', { name: 'Neue Gliederung' })).toBeNull();
    mehrKlick('Neue Gliederung');
    expect(await screen.findByRole('button', { name: 'Plan anlegen' })).toBeTruthy();
    expect(window.location.hash).toBe('#gliederung');
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zu Organigramm' }));
    expect(await screen.findByRole('button', { name: 'Technik aufklappen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Plan anlegen' })).toBeNull();
    expect(window.location.hash).toBe('');
  });

  it('Tipp auf den markierten Reiter „Organigramm“ führt von der Gliederung zurück', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    window.location.hash = '#gliederung';
    render(<App />);
    await screen.findByRole('button', { name: 'Plan anlegen' });
    fireEvent.click(screen.getByRole('button', { name: 'Organigramm', pressed: true }));
    expect(await screen.findByRole('button', { name: 'Technik aufklappen' })).toBeTruthy();
  });

  it('wer nichts leitet und kein Admin ist: keine Reiter, auch nicht über die Adresse', async () => {
    window.location.hash = '#personen';
    laden.mockResolvedValue(
      start({
        rechte: rechte(),
      }),
    );
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    expect(screen.queryByRole('button', { name: 'Personen' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('Personen: Leitung von Technik sieht nur Technik samt Untergruppen – nicht Gottesdienst (Bea)', async () => {
    laden.mockResolvedValue(
      start({
        geleitet: [7],
        rechte: rechte(),
      }),
    );
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Personen' }));
    await screen.findByRole('table');
    const namen = screen
      .getAllByRole('row')
      .slice(1)
      .map((r) => r.querySelector('td')?.textContent);
    expect(namen).toEqual(['AAlwin Friesen', 'DDora Dorn', 'CCarl Clau']);
  });

  it('Personen-Filter „Fast jede Woche“ und „Ohne Einsatz“ – dieselben Regeln wie die Hinweise', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Personen' }));
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: /Fast jede Woche/ }));
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((r) => r.querySelector('td')?.textContent),
    ).toEqual(['AAlwin Friesen']);
    fireEvent.click(screen.getByRole('button', { name: /Ohne Einsatz/ }));
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((r) => r.querySelector('td')?.textContent),
    ).toEqual(['CCarl Clau']);
  });

  it('Personenfenster: Gruppen mit Rolle, Einsätze je Dienst', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Personen' }));
    await screen.findByRole('table');
    fireEvent.click(screen.getAllByRole('button', { name: /Alwin Friesen/ })[0]);
    expect(
      screen.getByText('30 Einsätze in 6 Monaten · 2 eingeteilt in den nächsten 3'),
    ).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Einsätze je Dienst' }).textContent).toContain('Ton');
    expect(screen.getByRole('region', { name: 'Gruppen' }).textContent).toContain(
      'Technik · Leiter',
    );
    // Fenster wie ChurchTools (E6-O F5): nur zum Ansehen – nur das X (seit 02.11.2026 ohne „Schließen“ unten).
    expect(fensterKnoepfe()[0]).toBe('Fenster schließen');
    expect(fensterKnoepfe()).not.toContain('Schließen');
  });

  it('Hinweise: ohne Leitung, fast jede Woche, ohne Einsatz, offene Anfrage', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Hinweise' }));
    const titel = (await screen.findAllByRole('heading', { level: 3 })).map((h) => h.textContent);
    expect(titel).toEqual([
      '1 Person dient fast jede Woche',
      '1 Person in einem Dienst-Team ohne Einsatz',
      '1 offene Mitgliedsanfrage',
    ]);
    // Klick auf eine Person im Hinweis öffnet ihr Fenster
    fireEvent.click(
      within(screen.getByRole('region', { name: '1 offene Mitgliedsanfrage' })).getByRole(
        'button',
        { name: 'Infos' },
      ),
    );
    expect(screen.getByRole('button', { name: 'Fenster schließen' })).toBeTruthy();
  });

  it('Einsätze gerade nicht ladbar → Personen sagen es, „Erneut versuchen“ lädt nur die Einsätze', async () => {
    einsaetzeLaden.mockRejectedValueOnce(new ApiError(503, 'x')).mockResolvedValueOnce(EINSAETZE);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Personen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    expect(einsaetzeLaden).toHaveBeenCalledTimes(2);
    expect(laden).toHaveBeenCalledTimes(1);
  });

  it('abgemeldet beim Laden der Einsätze → Hinweis für die ganze Seite', async () => {
    einsaetzeLaden.mockRejectedValue(new ApiError(401, 'x'));
    render(<App />);
    expect(await screen.findByText(/nicht mehr angemeldet/)).toBeTruthy();
  });
});

describe('O4: Präsentation', () => {
  const oeffnen = async () => {
    render(<App />);
    const knopf = await screen.findByRole('button', { name: /Präsentieren/ });
    await vi.waitFor(() => expect((knopf as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(knopf);
    // Für Gruppen-Admins liest „Präsentieren“ erst den Plan (O7-4) – die Präsentation kommt danach.
    return screen.findByRole('dialog', { name: 'Präsentation' });
  };
  const wo = (d: HTMLElement) => d.querySelector('[aria-live]')?.textContent;

  it('Kopf in zwei Zeilen: oben Name und Schließen, darunter die Bedienung (16.11.2026)', async () => {
    const d = await oeffnen();
    const oben = within(d).getByRole('button', { name: 'Schließen' }).parentElement!;
    expect(oben.textContent).toContain('ECG');
    expect(within(oben).queryByRole('group', { name: 'Ansicht' })).toBeNull();
    expect(
      oben.nextElementSibling?.contains(within(d).getByRole('group', { name: 'Ansicht' })),
    ).toBe(true);
  });

  it('„Präsentieren“ erst, wenn die Mitglieder geladen sind – auch für alle ohne Leitung', async () => {
    mitgliederLaden.mockReturnValue(new Promise(() => {}));
    laden.mockResolvedValue(
      start({
        rechte: rechte(),
      }),
    );
    render(<App />);
    const knopf = await screen.findByRole('button', { name: /Präsentieren/ });
    expect((knopf as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Übersicht: Bereiche wie im Baum, Summen, Leitung – „gesucht“ nur, wo man alles sieht', async () => {
    const d = await oeffnen();
    expect(within(d).getByRole('heading', { name: 'Unsere Bereiche' })).toBeTruthy();
    expect(
      within(d).getByText('3 Bereiche · 1 Gruppe · 4 Personen (nicht alle geladen)'),
    ).toBeTruthy();
    const kacheln = within(d)
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(kacheln).toEqual(['Gottesdienst', 'Café', 'Infos']);
    const kachel = (n: string) => within(d).getByRole('heading', { name: n }).closest('button')!;
    expect(within(kachel('Gottesdienst')).getByText('1 Gruppe · 4 Personen')).toBeTruthy();
    expect(within(kachel('Gottesdienst')).getByText('Alwin Friesen')).toBeTruthy();
    // Café gerade nicht ladbar → nicht „gesucht“ und nicht „nicht sichtbar“ (klänge nach fehlendem Recht), keine Leitungs-Zeile
    expect(within(kachel('Café')).getByText('Mitglieder gerade nicht geladen')).toBeTruthy();
    expect(within(kachel('Café')).queryByText(/gesucht/)).toBeNull();
    expect(within(kachel('Café')).queryByText('Leitung')).toBeNull();
    expect(within(kachel('Infos')).getByText('Leitung')).toBeTruthy();
    // Infos lesbar, aber leer → hier stimmt „gesucht“
    expect(within(kachel('Infos')).getByText('Mitarbeitende gesucht')).toBeTruthy();
    expect(within(kachel('Infos')).getByText('Leitung wird noch gesucht')).toBeTruthy();
    expect(wo(d)).toBe('Übersicht');
  });

  it('Bereich: Gruppen als Spalten, jede Person einmal mit Leitung zuerst, Untergruppen mit Stand', async () => {
    const d = await oeffnen();
    fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
    expect(wo(d)).toBe('1 von 3 · Gottesdienst');
    expect(within(d).getByRole('heading', { level: 1, name: 'Gottesdienst' })).toBeTruthy();
    const technik = within(d).getByRole('region', { name: 'Technik' });
    const namen = within(technik)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(namen).toEqual(['AAlwin FriesenLeiter', 'DDora DornCo-Leiter', 'CCarl Clau']);
    fireEvent.click(within(technik).getByText('1 Untergruppe'));
    expect(within(technik).getByText('Stream')).toBeTruthy();
    expect(within(technik).getByText('Mitglieder nicht sichtbar')).toBeTruthy();
  });

  it('„Welche Rollen“ (#915): Listen ohne die abgewählten Rollen, mit Hinweis – Zahlen und Leitung zählen alle', async () => {
    localStorage.setItem('organigramm-rollen-aus', '["Mitarbeiter"]');
    const d = await oeffnen();
    // In den Kacheln gibt es Listen – also auch den Filter, mit derselben gemerkten Wahl wie im Reiter.
    expect(within(d).getByRole('button', { name: 'Welche Rollen: 2 von 3' })).toBeTruthy();
    expect(
      within(d).getByText('3 Bereiche · 1 Gruppe · 4 Personen (nicht alle geladen)'),
    ).toBeTruthy();
    fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
    const technik = within(d).getByRole('region', { name: 'Technik' });
    expect(
      within(technik)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['AAlwin FriesenLeiter', 'DDora DornCo-Leiter']);
    expect(within(technik).getByText('1 Person ausgeblendet')).toBeTruthy();
    // Die Zahl an der Spalte zählt weiter alle drei.
    expect(within(technik).getByText('3')).toBeTruthy();

    fireEvent.click(within(d).getByRole('button', { name: 'Welche Rollen: 2 von 3' }));
    fireEvent.click(within(d).getByRole('checkbox', { name: 'Mitarbeiter' }));
    expect(within(technik).getAllByRole('listitem')).toHaveLength(3);
    expect(within(technik).queryByText(/ausgeblendet/)).toBeNull();
    expect(localStorage.getItem('organigramm-rollen-aus')).toBe('[]');
  });

  it('„Welche Rollen“ gilt auch in den Diagrammen der Präsentation', async () => {
    localStorage.setItem('organigramm-rollen-aus', '["Mitarbeiter"]');
    localStorage.setItem('organigramm-personen', '"alle"');
    const d = await oeffnen();
    fireEvent.click(
      within(within(d).getByRole('group', { name: 'Ansicht' })).getByRole('button', {
        name: 'Von oben',
      }),
    );
    fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
    const bild = within(d).getByRole('group', { name: 'Organigramm' }).textContent;
    expect(bild).toContain('Dora Dorn');
    expect(bild).not.toContain('Carl Clau');
  });

  it('Tastatur: Pfeile, Bild auf/ab, Pos1, Esc zurück zur Übersicht und dort schließen', async () => {
    const d = await oeffnen();
    const taste = (key: string) => fireEvent.keyDown(document.body, { key });
    taste('ArrowRight');
    expect(wo(d)).toBe('1 von 3 · Gottesdienst');
    taste('PageDown');
    taste(' ');
    expect(wo(d)).toBe('3 von 3 · Infos');
    taste('ArrowRight'); // am Ende bleibt es stehen
    expect(wo(d)).toBe('3 von 3 · Infos');
    taste('PageUp');
    expect(wo(d)).toBe('2 von 3 · Café');
    taste('Home');
    expect(wo(d)).toBe('Übersicht');
    taste('ArrowLeft'); // vor der Übersicht gibt es nichts
    expect(wo(d)).toBe('Übersicht');
    taste('ArrowRight');
    taste('Escape');
    expect(wo(d)).toBe('Übersicht');
    taste('Escape');
    expect(screen.queryByRole('dialog', { name: 'Präsentation' })).toBeNull();
  });

  it('ein Aussetzer heißt nicht „nicht sichtbar“: Café (gerade nicht geladen) sagt es, Stream (kein Recht) auch', async () => {
    const d = await oeffnen();
    expect(within(d).getByRole('button', { name: /Café/ }).textContent).toContain(
      'Mitglieder gerade nicht geladen',
    );
    fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
    fireEvent.click(d.querySelector('summary')!);
    expect(within(d).getByText('Mitglieder nicht sichtbar')).toBeTruthy();
    fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
    expect(within(d).getAllByText('Mitglieder gerade nicht geladen').length).toBeGreaterThan(0);
  });

  it('Esc bei offenem „Welche Rollen“ schließt nur das Menü, nicht die Präsentation', async () => {
    const d = await oeffnen();
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.click(within(d).getByRole('button', { name: /^Welche Rollen/ }));
    expect(within(d).getByRole('group', { name: 'Welche Rollen' })).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(within(d).queryByRole('group', { name: 'Welche Rollen' })).toBeNull();
    expect(wo(d)).toBe('1 von 3 · Gottesdienst');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(wo(d)).toBe('Übersicht');
  });

  it('die Leertaste bedient Häkchen und „Untergruppen“ selbst – auf „Weiter“ blättert sie', async () => {
    const d = await oeffnen();
    fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
    expect(wo(d)).toBe('1 von 3 · Gottesdienst');
    // `false` hieße: jemand hat die Taste abgefangen – dann schaltet der Browser das Häkchen nicht um.
    const leer = (el: Element) => fireEvent.keyDown(el, { key: ' ' });
    fireEvent.click(within(d).getByRole('button', { name: /^Welche Rollen/ }));
    expect(leer(within(d).getAllByRole('checkbox')[0])).toBe(true);
    expect(leer(d.querySelector('summary')!)).toBe(true);
    expect(wo(d)).toBe('1 von 3 · Gottesdienst');
    expect(leer(within(d).getByRole('button', { name: 'Weiter ›' }))).toBe(false);
    expect(wo(d)).toBe('2 von 3 · Café');
  });

  describe('O7b-6b: Personen in den Diagrammen', () => {
    const umschalter = (d: HTMLElement) => within(d).queryByRole('group', { name: 'Personen' });
    const waehle = (d: HTMLElement, gruppe: string, n: string) =>
      fireEvent.click(
        within(within(d).getByRole('group', { name: gruppe })).getByRole('button', { name: n }),
      );

    it('nur in den Diagrammen; dieselbe gemerkte Wahl wie im Reiter – hier geändert, dort auch', async () => {
      const d = await oeffnen();
      expect(umschalter(d)).toBeNull();
      waehle(d, 'Ansicht', 'Von oben');
      expect(
        within(umschalter(d)!).getByRole('button', { name: 'Aus' }).getAttribute('aria-pressed'),
      ).toBe('true');
      const kasten = () =>
        within(within(d).getByRole('group', { name: 'Organigramm' })).getByRole('button', {
          name: 'Gottesdienst',
        });
      expect(kasten().textContent).not.toContain('Alwin Friesen');
      waehle(d, 'Personen', 'Rollen');
      expect(kasten().textContent).toContain('LEITER');
      expect(kasten().textContent).toContain('Alwin Friesen');
      expect(kasten().textContent).toContain('1 Mitarbeiter');
      expect(localStorage.getItem('organigramm-personen')).toBe('"rollen"');
      // Auf der Seite eines Bereichs auch in den Untergruppen; ohne Leserecht ehrlich gesagt.
      fireEvent.click(kasten());
      expect(within(d).getByRole('group', { name: 'Organigramm' }).textContent).toContain(
        'Mitglieder nicht sichtbar',
      );
      fireEvent.click(within(d).getByRole('button', { name: 'Schließen' }));
      ansichtWaehlen('Liste');
      expect(
        filterGruppe('Personen').getByRole<HTMLInputElement>('radio', { name: 'Nur Rollen' })
          .checked,
      ).toBe(true);
    });
  });

  describe('O7b-5: Ansichten', () => {
    const ansicht = (d: HTMLElement, n: string) =>
      fireEvent.click(
        within(within(d).getByRole('group', { name: 'Ansicht' })).getByRole('button', { name: n }),
      );
    const diagramm = (d: HTMLElement) => within(d).getByRole('group', { name: 'Organigramm' });

    it('Kacheln vorgegeben; als Diagramm dieselbe Übersicht – nur die Bereiche öffnen ihre Seite, dort ist alles offen', async () => {
      const d = await oeffnen();
      const kacheln = within(within(d).getByRole('group', { name: 'Ansicht' })).getByRole(
        'button',
        {
          name: 'Kacheln',
        },
      );
      expect(kacheln.getAttribute('aria-pressed')).toBe('true');
      ansicht(d, 'Von oben');
      expect(wo(d)).toBe('Übersicht');
      expect(within(d).getByRole('heading', { name: 'Unsere Bereiche' })).toBeTruthy();
      const kaesten = within(diagramm(d))
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label'))
        .filter((n) => !/(auf|zu)klappen$/.test(n!));
      expect(kaesten).toEqual(['Gottesdienst', 'Café', 'Infos']);
      fireEvent.click(within(diagramm(d)).getByRole('button', { name: 'Gottesdienst' }));
      expect(wo(d)).toBe('1 von 3 · Gottesdienst');
      // Auf der Seite des Bereichs ist sein ganzer Baum offen – bis zur Untergruppe der Untergruppe.
      expect(diagramm(d).textContent).toContain('Stream');
      // Dort öffnet kein Kästchen etwas.
      expect(within(diagramm(d)).queryByRole('button', { name: 'Technik' })).toBeNull();
    });

    it('Weiter/Zurück blättert auch im Diagramm; „Kacheln“ zeigt dieselbe Seite mit den Personen', async () => {
      const d = await oeffnen();
      ansicht(d, 'Mindmap');
      fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
      fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
      expect(wo(d)).toBe('2 von 3 · Café');
      expect(within(d).getByRole('heading', { level: 1, name: 'Café' })).toBeTruthy();
      fireEvent.click(within(d).getByRole('button', { name: '‹ Zurück' }));
      ansicht(d, 'Kacheln');
      expect(wo(d)).toBe('1 von 3 · Gottesdienst');
      expect(within(d).getByRole('region', { name: 'Technik' })).toBeTruthy();
    });

    it('die gewählte Ansicht merkt sich das Gerät', async () => {
      const d = await oeffnen();
      ansicht(d, 'Von links');
      fireEvent.click(within(d).getByRole('button', { name: 'Schließen' }));
      fireEvent.click(screen.getByRole('button', { name: /Präsentieren/ }));
      const d2 = await screen.findByRole('dialog', { name: 'Präsentation' });
      expect(
        within(within(d2).getByRole('group', { name: 'Ansicht' }))
          .getByRole('button', { name: 'Von links' })
          .getAttribute('aria-pressed'),
      ).toBe('true');
      expect(diagramm(d2)).toBeTruthy();
    });

    it('Leertaste auf einem +/− klappt nur – sie blättert nicht weiter', async () => {
      const d = await oeffnen();
      ansicht(d, 'Von oben');
      const schalter = within(diagramm(d)).getByRole('button', { name: 'Gottesdienst zuklappen' });
      fireEvent.keyDown(schalter, { key: ' ' });
      expect(wo(d)).toBe('Übersicht');
      expect(
        within(diagramm(d)).getByRole('button', { name: 'Gottesdienst aufklappen' }),
      ).toBeTruthy();
    });
  });

  it('blendet dieselben Gruppentypen aus wie der Baum', async () => {
    render(<App />);
    await typFuerAlleUmschalten(/^Verteiler/);
    const knopf = screen.getByRole('button', { name: /Präsentieren/ });
    await vi.waitFor(() => expect((knopf as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(knopf);
    const d = await screen.findByRole('dialog', { name: 'Präsentation' });
    expect(
      within(d).getByText('2 Bereiche · 1 Gruppe · 4 Personen (nicht alle geladen)'),
    ).toBeTruthy();
    expect(within(d).queryByRole('heading', { name: 'Infos' })).toBeNull();
  });

  it('Vollbild nur, wo der Browser es kann – Knopf und Taste F', async () => {
    const d0 = await oeffnen();
    expect(within(d0).queryByRole('button', { name: /Vollbild/ })).toBeNull();
    fireEvent.click(within(d0).getByRole('button', { name: 'Schließen' }));

    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    const anfordern = vi.fn(() => Promise.resolve());
    HTMLElement.prototype.requestFullscreen = anfordern;
    try {
      fireEvent.click(screen.getByRole('button', { name: /Präsentieren/ }));
      const d = await screen.findByRole('dialog', { name: 'Präsentation' });
      fireEvent.click(within(d).getByRole('button', { name: 'Vollbild' }));
      expect(anfordern).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(window, { key: 'f' });
      expect(anfordern).toHaveBeenCalledTimes(2);
    } finally {
      Reflect.deleteProperty(document, 'fullscreenEnabled');
      Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen');
    }
  });
});

describe('O7-4: Präsentation „Neue Gliederung | Heute“', () => {
  // Plan: Bereich „Gemeinschaft“ neu mit Café darin, Technik heißt „Medien“, „Jugend“ neu und noch leer
  const PLAN = {
    neu: [
      { id: 'n1', name: 'Gemeinschaft', typId: 2, eltern: null },
      { id: 'n2', name: 'Jugend', typId: 2, eltern: null },
    ],
    eltern: { '47': 'n1' },
    namen: { '7': 'Medien' },
    archiv: [],
  };
  const mitPlan = () =>
    vi.mocked(ladePlan).mockResolvedValueOnce({
      ok: true,
      daten: { version: 1, zeit: 'z', von: { personId: 1, name: 'Alwin' }, inhalt: PLAN },
    });
  const oeffnen = async () => {
    render(<App />);
    const knopf = await screen.findByRole('button', { name: /Präsentieren/ });
    await vi.waitFor(() => expect((knopf as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(knopf);
    return screen.findByRole('dialog', { name: 'Präsentation' });
  };

  it('Gruppen-Admin mit Plan: beginnt mit „Neue Gliederung“ – neue Gruppen, neue Namen; „Heute“ zeigt ChurchTools', async () => {
    mitPlan();
    const d = await oeffnen();
    expect(within(d).getByText(/^Neue Gliederung · 4 Bereiche/)).toBeTruthy();
    expect(within(d).getByRole('heading', { name: 'Gemeinschaft' })).toBeTruthy();
    // eine neue, leere Gruppe ist „gesucht“ – nicht „nicht sichtbar“
    const jugend = within(d).getByRole('heading', { name: 'Jugend' }).closest('button')!;
    expect(within(jugend).getByText('Mitarbeitende gesucht')).toBeTruthy();
    expect(within(d).getAllByText('Medien').length).toBeGreaterThan(0);
    expect(within(d).queryByText('Technik')).toBeNull();

    // eine Seite weiter, dann umschalten → zurück zur Übersicht, Stand von heute
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.click(within(d).getByRole('button', { name: 'Heute' }));
    expect(within(d).getByText(/^Heute · 3 Bereiche/)).toBeTruthy();
    expect(within(d).queryByRole('heading', { name: 'Gemeinschaft' })).toBeNull();
    expect(within(d).getAllByText('Technik').length).toBeGreaterThan(0);
    expect(d.querySelector('[aria-live]')?.textContent).toBe('Übersicht');
  });

  it('Diagramm: nach dem Wechsel auf „Heute“ sind auch die Bereiche offen, die im Plan keine sind', async () => {
    // Im Plan hängt Gottesdienst unter dem neuen Bereich „Gemeinschaft“ – heute ist er selbst ein Bereich.
    vi.mocked(ladePlan).mockResolvedValueOnce({
      ok: true,
      daten: {
        version: 1,
        zeit: 'z',
        von: { personId: 1, name: 'Alwin' },
        inhalt: {
          neu: [{ id: 'n1', name: 'Gemeinschaft', typId: 2, eltern: null }],
          eltern: { '10': 'n1' },
          namen: {},
          archiv: [],
        },
      },
    });
    const d = await oeffnen();
    fireEvent.click(within(d).getByRole('button', { name: 'Von oben' }));
    const bild = () => within(within(d).getByRole('group', { name: 'Organigramm' }));
    expect(bild().queryByText('Technik')).toBeNull();
    fireEvent.click(within(d).getByRole('button', { name: 'Heute' }));
    expect(bild().getAllByText('Technik').length).toBeGreaterThan(0);
  });

  it('ohne Plan, ohne Admin-Recht oder wenn der Plan gerade nicht lesbar ist: nur „Heute“, ohne Umschalter', async () => {
    const plan = vi.mocked(ladePlan);
    let d = await oeffnen(); // kein Plan
    expect(within(d).queryByRole('button', { name: 'Neue Gliederung' })).toBeNull();
    cleanup();

    plan.mockClear();
    laden.mockResolvedValue(start({ rechte: rechte() }));
    mitPlan();
    d = await oeffnen();
    expect(within(d).queryByRole('button', { name: 'Neue Gliederung' })).toBeNull();
    expect(within(d).getByText(/^3 Bereiche/)).toBeTruthy();
    expect(plan).not.toHaveBeenCalled();
    plan.mockReset();
    plan.mockImplementation(() => Promise.resolve({ ok: true, daten: null }));
    cleanup();

    laden.mockResolvedValue(start());
    plan.mockRejectedValueOnce(new Error('Netz weg'));
    d = await oeffnen();
    expect(within(d).queryByRole('button', { name: 'Neue Gliederung' })).toBeNull();
    expect(within(d).getByText(/^3 Bereiche/)).toBeTruthy();
  });
});

describe('O5: Gruppen umhängen und anlegen', () => {
  const technikOeffnen = async () => {
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(zeile('Technik'));
  };
  const knopf = (name: string | RegExp) => screen.getByRole('button', { name });
  const ziel = (name: string) =>
    within(screen.getByRole('region', { name: /unter …$/ })).getByRole('button', {
      // Am Ende des Namens: „Gottesdienst“ soll nicht auch „Gottesdienst › Technik“ treffen.
      name: new RegExp(`${name}$`),
    });

  it('Gruppen-Admin: Ändern, Lösen, weitere Obergruppe, Untergruppe anlegen', async () => {
    await technikOeffnen();
    expect(knopf('Ändern')).toBeTruthy();
    expect(knopf('Lösen')).toBeTruthy();
    expect(knopf('＋ Weitere Obergruppe')).toBeTruthy();
    expect(knopf('＋ Untergruppe anlegen')).toBeTruthy();
    // Fenster wie ChurchTools (E6-O F5): die Gruppe nur zum Ansehen – nur das X (seit 02.11.2026 ohne „Schließen“ unten).
    expect(fensterKnoepfe()[0]).toBe('Fenster schließen');
    expect(fensterKnoepfe()).not.toContain('Schließen');
  });

  it('ein Schritt ersetzt den Inhalt; „Zurück“ führt zur Gruppe, ganz zu nur über das X (E6-O F5)', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('Ändern'));
    expect(screen.queryByRole('button', { name: '＋ Untergruppe anlegen' })).toBeNull();
    expect(fensterKnoepfe()[0]).toBe('Zurück');
    expect(fensterKnoepfe()).not.toContain('Schließen');
    fireEvent.click(knopf('Zurück'));
    expect(knopf('＋ Untergruppe anlegen')).toBeTruthy();
    expect(fensterKnoepfe()).not.toContain('Schließen');
  });

  it('ohne Recht (z. B. nur Leitung): keine Knöpfe zum Ändern', async () => {
    laden.mockResolvedValue(
      start({
        rechte: rechte(),
        geleitet: [7],
      }),
    );
    await technikOeffnen();
    expect(screen.queryByRole('button', { name: 'Ändern' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Untergruppe anlegen/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Weitere Obergruppe/ })).toBeNull();
  });

  it('Rückfrage „Umhängen?“: „‹“ und „Abbrechen“ führen zur Wahl des Ziels zurück, nichts geschrieben (02.11.2026)', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('Ändern'));
    fireEvent.click(ziel('Café'));
    fireEvent.click(knopf('Zurück'));
    expect(screen.getByRole('region', { name: /unter …$/ })).toBeTruthy();
    fireEvent.click(ziel('Café'));
    fireEvent.click(knopf('Abbrechen'));
    expect(screen.getByRole('region', { name: /unter …$/ })).toBeTruthy();
    // Von der Wahl zurück zur Gruppe.
    fireEvent.click(knopf('Zurück'));
    expect(knopf('Ändern')).toBeTruthy();
    expect(ct.log).toEqual([]);
  });

  it('Umhängen: Ziel ohne Kreis, Bestätigung mit Rechte-Folgen, erst neu dann alt – und Rückgängig im Fenster', async () => {
    await technikOeffnen();
    const vorher = laden.mock.calls.length;
    fireEvent.click(knopf('Ändern'));
    const ziele = within(screen.getByRole('region', { name: /unter …$/ }))
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    // nicht Technik selbst, nicht Stream (Untergruppe → Kreis), nicht Gottesdienst (ist schon Obergruppe)
    expect(ziele).toEqual(['CCafé', 'IInfos']);
    fireEvent.click(ziel('Café'));
    expect(
      screen.getByText('„Technik“ unter „Café“ hängen statt unter „Gottesdienst“?'),
    ).toBeTruthy();
    expect(fensterKnoepfe()).toEqual(['Zurück', 'Fenster schließen', 'Abbrechen', 'Umhängen']);
    expect(
      screen.getByText(/Wer in „Café“ ist, sieht danach auch „Technik“ samt Untergruppen/),
    ).toBeTruthy();
    fireEvent.click(knopf('Umhängen'));
    expect(await screen.findByText('„Technik“ hängt jetzt unter „Café“.')).toBeTruthy();
    expect(ct.log).toEqual(['setzen 7→47', 'loesen 7→10']);
    // danach neu geladen
    expect(laden.mock.calls.length).toBe(vorher + 1);

    fireEvent.click(knopf('Rückgängig'));
    expect(await screen.findByText('Rückgängig gemacht.')).toBeTruthy();
    expect(ct.log.slice(2)).toEqual(['setzen 7→10', 'loesen 7→47']);
    expect(ct.eltern.get(7)).toEqual([10]);
  });

  it('Lösen der letzten Obergruppe: „eigener Bereich“ – Rückgängig hängt wieder ein', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('Lösen'));
    expect(screen.getByText(/„Technik“ ist danach ein eigener Bereich/)).toBeTruthy();
    // Fenster wie ChurchTools (E6-O F5): Der Schritt ersetzt den Inhalt, unten nur „Zurück · Lösen“.
    expect(fensterKnoepfe()).toEqual(['Zurück', 'Fenster schließen', 'Abbrechen', 'Lösen']);
    fireEvent.click(knopf('Lösen'));
    expect(
      await screen.findByText('„Technik“ hängt nicht mehr unter „Gottesdienst“.'),
    ).toBeTruthy();
    expect(ct.eltern.get(7)).toEqual([]);
    fireEvent.click(knopf('Rückgängig'));
    await screen.findByText('Rückgängig gemacht.');
    expect(ct.eltern.get(7)).toEqual([10]);
    // Der nächste Schritt beginnt ohne die alte Meldung
    fireEvent.click(knopf('＋ Weitere Obergruppe'));
    expect(screen.queryByText('Rückgängig gemacht.')).toBeNull();
  });

  it('weitere Obergruppe dazu; Rückgängig löst sie wieder', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('＋ Weitere Obergruppe'));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Gruppe suchen' }), {
      target: { value: 'caf' },
    });
    fireEvent.click(ziel('Café'));
    expect(fensterKnoepfe()).toEqual(['Zurück', 'Fenster schließen', 'Abbrechen', 'Hinzufügen']);
    fireEvent.click(knopf('Hinzufügen'));
    expect(await screen.findByText('„Technik“ hängt jetzt auch unter „Café“.')).toBeTruthy();
    expect(ct.eltern.get(7)).toEqual([10, 47]);
    fireEvent.click(knopf('Rückgängig'));
    await screen.findByText('Rückgängig gemacht.');
    expect(ct.eltern.get(7)).toEqual([10]);
  });

  it('Untergruppe anlegen: Name nötig; Typ der Obergruppe, Status „aktiv“; Rückgängig löscht sie wieder', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('＋ Untergruppe anlegen'));
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Anlegen']);
    fireEvent.click(knopf('Anlegen'));
    expect(screen.getByText('Bitte einen Namen eingeben.')).toBeTruthy();
    expect(ct.log).toEqual([]);
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Gruppentyp' }).value).toBe('2');
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: ' Kamera ' },
    });
    fireEvent.click(knopf('Anlegen'));
    expect(await screen.findByText('„Kamera“ ist angelegt.')).toBeTruthy();
    expect(ct.log).toEqual(['anlegen Kamera Typ 2 Status 1 unter 7']);
    fireEvent.click(knopf('Rückgängig'));
    await screen.findByText('Rückgängig gemacht.');
    expect(ct.log).toContain('loeschen 300');
  });

  it('Untergruppe anlegen ohne Status „aktiv“ in ChurchTools: sagt das – nicht „ChurchTools antwortet gerade nicht“ (#1320)', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('＋ Untergruppe anlegen'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Kamera' },
    });
    vi.mocked(ladeAktivStatus).mockResolvedValueOnce(null);
    fireEvent.click(knopf('Anlegen'));
    expect(await screen.findByText('ChurchTools nennt keinen Status „aktiv“.')).toBeTruthy();
    expect(screen.queryByText(/antwortet gerade nicht/)).toBeNull();
    expect(ct.log).toEqual([]);
  });

  it('ohne Obergruppe: „unter …“ und „Einhängen“ statt „zusätzlich“/„auch“ (Abnahme 23.10.2026)', async () => {
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(screen.getByRole('button', { name: /^Café/ }));
    fireEvent.click(knopf('＋ Unter eine Gruppe hängen'));
    expect(screen.getByRole('region', { name: '„Café“ unter …' })).toBeTruthy();
    fireEvent.click(ziel('Gottesdienst'));
    expect(screen.getByText('„Café“ unter „Gottesdienst“ hängen?')).toBeTruthy();
    fireEvent.click(knopf('Einhängen'));
    expect(await screen.findByText('„Café“ hängt jetzt unter „Gottesdienst“.')).toBeTruthy();
  });

  it('neue Obergruppe liegt unter der alten → „sieht es weiterhin“ statt „nicht mehr“ (Abnahme 23.10.2026)', async () => {
    // Infos (34) hängt unter Gottesdienst (10); Technik (7) liegt ebenfalls unter Gottesdienst
    const eltern = elternAus([
      { groupId: 10, children: [7, 34] },
      { groupId: 7, children: [12] },
    ]);
    laden.mockResolvedValue(start({ eltern, baum: baumAus(GRUPPEN, eltern) }));
    ct.eltern.set(34, [10]);
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(zeile('Infos'));
    fireEvent.click(knopf('Ändern'));
    fireEvent.click(ziel('Technik'));
    expect(
      screen.getByText(/wer in „Gottesdienst“ ist, sieht es weiterhin – „Technik“ liegt darunter/),
    ).toBeTruthy();
    expect(screen.queryByText(/sieht es nicht mehr/)).toBeNull();
  });

  it('lösen, aber eine andere Obergruppe darunter bleibt → „sieht weiterhin“, kein „eigener Bereich“', async () => {
    // Infos (34) hängt unter Gottesdienst (10) UND Technik (7, liegt unter Gottesdienst)
    const eltern = elternAus([
      { groupId: 10, children: [7, 34] },
      { groupId: 7, children: [12, 34] },
    ]);
    laden.mockResolvedValue(start({ eltern, baum: baumAus(GRUPPEN, eltern) }));
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(screen.getAllByRole('button', { name: /^Infos/ })[0]);
    // der „Lösen“-Knopf neben „Gottesdienst“ (nicht neben „Technik“)
    const neben = screen
      .getAllByRole('button', { name: /Gottesdienst$/ })
      .map((b) => b.parentElement!)
      .find((span) => within(span).queryByRole('button', { name: 'Lösen' }))!;
    fireEvent.click(within(neben).getByRole('button', { name: 'Lösen' }));
    const frage = screen.getByRole('region', { name: 'Bestätigen' }).textContent;
    expect(frage).toContain('„Infos“ von „Gottesdienst“ lösen?');
    expect(frage).toContain('Wer in „Gottesdienst“ ist, sieht „Infos“ weiterhin');
    expect(frage).not.toContain('eigener Bereich');
  });

  it('eine unsichtbare Obergruppe bleibt → Lösen der sichtbaren macht KEINEN eigenen Bereich', async () => {
    // Technik (7) hängt unter Gottesdienst (10) und einer Gruppe 99, die man nicht sehen darf
    const eltern = new Map(ELTERN).set(7, [10, 99]);
    laden.mockResolvedValue(start({ eltern }));
    await technikOeffnen();
    fireEvent.click(knopf('Lösen'));
    expect(screen.getByRole('region', { name: 'Bestätigen' }).textContent).not.toContain(
      'eigener Bereich',
    );
  });

  it('ChurchTools lehnt ab → Meldung, kein Rückgängig; der Baum wird trotzdem neu gelesen', async () => {
    await technikOeffnen();
    const vorher = laden.mock.calls.length;
    ct.panne.setzen = new ApiError(400, 'Das würde eine zyklische Abhängigkeit erzeugen.');
    fireEvent.click(knopf('Ändern'));
    fireEvent.click(ziel('Café'));
    fireEvent.click(knopf('Umhängen'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
    expect(laden.mock.calls.length).toBe(vorher + 1);
    expect(ct.eltern.get(7)).toEqual([10]);
  });

  it('gespeichert, aber der Baum lädt gerade nicht neu → sagen, nicht abmelden', async () => {
    await technikOeffnen();
    laden.mockRejectedValueOnce(new ApiError(503, 'antwortet nicht'));
    fireEvent.click(knopf('Ändern'));
    fireEvent.click(ziel('Café'));
    fireEvent.click(knopf('Umhängen'));
    expect(await screen.findByText(/ließ sich gerade nicht neu laden/)).toBeTruthy();
    // Die Seite steht noch (kein Fehler für alles), und Rückgängig ist da
    expect(knopf('Rückgängig')).toBeTruthy();
  });

  it('Untergruppe angelegt, während die Mitglieder noch laden: Ihre Mitglieder werden danach geholt', async () => {
    let fertig: (d: MitgliederDaten) => void = () => {};
    mitgliederLaden.mockReturnValueOnce(new Promise((r) => (fertig = r)));
    const mitNeuer = start({ gruppen: [...GRUPPEN, g(300, 'Kamera')] });
    laden.mockResolvedValueOnce(start()).mockResolvedValue(mitNeuer);
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(zeile('Technik'));
    fireEvent.click(knopf('＋ Untergruppe anlegen'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Kamera' },
    });
    fireEvent.click(knopf('Anlegen'));
    await screen.findByText('„Kamera“ ist angelegt.');
    expect(mitgliederLaden).toHaveBeenCalledTimes(1);
    act(() => fertig(MITGLIEDER));
    await vi.waitFor(() => expect(mitgliederLaden).toHaveBeenLastCalledWith([300]));
  });

  it('… und auch, wenn das erste Laden fertig wird, während die Struktur gerade neu gelesen wird', async () => {
    let fertig: (d: MitgliederDaten) => void = () => {};
    mitgliederLaden.mockReturnValueOnce(new Promise((r) => (fertig = r)));
    let strukturDa: (s: Start) => void = () => {};
    laden.mockResolvedValueOnce(start()).mockReturnValueOnce(new Promise((r) => (strukturDa = r)));
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(zeile('Technik'));
    fireEvent.click(knopf('＋ Untergruppe anlegen'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Kamera' },
    });
    fireEvent.click(knopf('Anlegen'));
    await vi.waitFor(() => expect(laden).toHaveBeenCalledTimes(2));
    await act(async () => fertig(MITGLIEDER));
    expect(mitgliederLaden).toHaveBeenCalledTimes(1);
    await act(async () => strukturDa(start({ gruppen: [...GRUPPEN, g(300, 'Kamera')] })));
    await vi.waitFor(() => expect(mitgliederLaden).toHaveBeenLastCalledWith([300]));
  });
});

describe('O6: Leitung und Mitglieder', () => {
  const technikOeffnen = async () => {
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(zeile('Technik'));
  };
  const knopf = (name: string | RegExp) => screen.getByRole('button', { name });
  const suche = vi.mocked(personenSuchen);
  const nurLeitung = () => laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [7] }));

  it('Gruppen-Admin: Rolle und Austragen an jeder Person, „＋ Person aufnehmen“ – ohne Rechte je Gruppe zu laden', async () => {
    await technikOeffnen();
    expect(knopf('Rolle von Carl Clau')).toBeTruthy();
    expect(knopf('Carl Clau austragen')).toBeTruthy();
    expect(knopf('＋ Person aufnehmen')).toBeTruthy();
    expect(vi.mocked(ladeGruppenRechte)).not.toHaveBeenCalled();
  });

  it('Leitung (Rechte je Gruppe wie gemessen): aufnehmen und Rolle ja, austragen nein', async () => {
    nurLeitung();
    cm.rechte.wert = { aufnehmen: true, rolleAendern: true, beenden: false, statusAendern: false };
    await technikOeffnen();
    expect(await screen.findByRole('button', { name: '＋ Person aufnehmen' })).toBeTruthy();
    expect(knopf('Rolle von Carl Clau')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Carl Clau austragen' })).toBeNull();
    expect(vi.mocked(ladeGruppenRechte)).toHaveBeenCalledWith(7);
  });

  it('eine langsame Antwort von „Erneut versuchen“ stellt nicht die alte Liste wieder her', async () => {
    cm.m.set(3, { rolleId: 15, status: 'active', ende: null });
    await technikOeffnen();
    // „Erneut versuchen“ (Café) läuft noch …
    let spaet: (d: MitgliederDaten) => void = () => {};
    mitgliederLaden.mockReturnValueOnce(new Promise((r) => (spaet = r)));
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen', hidden: true }));
    // … währenddessen wird Carl aus Technik ausgetragen, ChurchTools liefert die Gruppe ohne ihn.
    const je = new Map(MITGLIEDER.je);
    const technik = je.get(7)!;
    if (technik.art !== 'sichtbar') throw new Error('Testdaten');
    mitgliederLaden.mockResolvedValueOnce({
      je: new Map([
        [7, { ...technik, mitglieder: technik.mitglieder.filter((m) => m.personId !== 3) }],
      ]),
      personen: new Map(),
    });
    fireEvent.click(knopf('Carl Clau austragen'));
    fireEvent.click(knopf('Austragen'));
    await screen.findByRole('button', { name: 'Rückgängig' });
    expect(screen.queryByRole('button', { name: 'Rolle von Carl Clau' })).toBeNull();
    await act(async () => {
      spaet({ je: new Map([[47, { art: 'verborgen' }]]), personen: new Map() });
      await Promise.resolve();
    });
    // Die übrigen stehen noch da, nur Carl nicht.
    expect(knopf('Rolle von Alwin Friesen')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Rolle von Carl Clau' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Erneut versuchen', hidden: true })).toBeNull();
  });

  it('nicht bekannte Rolle: das Feld zeigt sie als „(jetzt)“ statt der ersten der Liste', async () => {
    const je = new Map(MITGLIEDER.je);
    const technik = je.get(7)!;
    if (technik.art !== 'sichtbar') throw new Error('Testdaten');
    je.set(7, {
      ...technik,
      mitglieder: technik.mitglieder.map((m) => (m.personId === 3 ? { ...m, rolleId: 999 } : m)),
    });
    mitgliederLaden.mockResolvedValue({ ...MITGLIEDER, je });
    await technikOeffnen();
    fireEvent.click(knopf('Rolle von Carl Clau'));
    const feld = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Rolle' });
    expect(feld.selectedOptions[0].textContent).toBe('unbekannte Rolle (jetzt)');
    expect(feld.selectedOptions[0].disabled).toBe(true);
    expect((knopf('Ändern') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(feld, { target: { value: '16' } });
    expect((knopf('Ändern') as HTMLButtonElement).disabled).toBe(false);
  });

  it('nur Mitglied: keine Knöpfe; Rechte nicht ladbar → Hinweis, Knöpfe bleiben zu', async () => {
    nurLeitung();
    await technikOeffnen();
    await vi.waitFor(() => expect(vi.mocked(ladeGruppenRechte)).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /Person aufnehmen/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Rolle von/ })).toBeNull();
    cleanup();
    nurLeitung();
    cm.rechte.wert = new Error('antwortet nicht');
    await technikOeffnen();
    expect(
      await screen.findByText(/Rechte für diese Gruppe ließen sich gerade nicht laden/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Person aufnehmen/ })).toBeNull();
  });

  it('aufnehmen: Suche, „schon dabei“ gesperrt, Standardrolle, nachgelesen – Rückgängig löscht die neue Mitgliedschaft', async () => {
    suche.mockResolvedValue([
      {
        personId: 5,
        vor: 'Emil',
        nach: 'Ernst',
        geburtstag: null,
        email: null,
        adresse: null,
        bild: 'https://ct.test/emil.jpg',
      },
      { personId: 1, vor: 'Alwin', nach: 'Friesen', geburtstag: null, email: null, adresse: null },
    ]);
    await technikOeffnen();
    fireEvent.click(knopf('＋ Person aufnehmen'));
    // Erst suchen: nur „‹“ oben (02.11.2026); „Aufnehmen“ kommt mit der gewählten Person (E6-O F5).
    expect(fensterKnoepfe()[0]).toBe('Zurück');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), { target: { value: 'Em' } });
    fireEvent.click(knopf('Suchen'));
    const gefunden = await screen.findByRole('list', { name: 'Gefunden' });
    // Treffer zeigen das Profilbild aus ChurchTools, ohne Bild die Initialen.
    const emil = within(gefunden).getByRole('button', { name: /Emil Ernst/ });
    expect(emil.querySelector('img')?.getAttribute('src')).toBe('https://ct.test/emil.jpg');
    const alwin = within(gefunden).getByRole('button', { name: /Alwin Friesen/ });
    expect(alwin.querySelector('img')).toBeNull();
    expect((alwin as HTMLButtonElement).disabled).toBe(true);
    expect(alwin.textContent).toContain('schon dabei');
    fireEvent.click(within(gefunden).getByRole('button', { name: /Emil Ernst/ }));
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Rolle' }).value).toBe('15');
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Aufnehmen']);
    // „Zurück“ führt erst zur Suche (mit den Treffern), nicht gleich aus dem Schritt.
    fireEvent.click(knopf('Zurück'));
    expect(screen.getByRole('list', { name: 'Gefunden' })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole('list', { name: 'Gefunden' })).getByRole('button', {
        name: /Emil Ernst/,
      }),
    );
    fireEvent.click(knopf('Aufnehmen'));
    expect(
      await screen.findByText('„Emil Ernst“ ist jetzt in „Technik“ (Mitarbeiter).'),
    ).toBeTruthy();
    expect(cm.m.get(5)).toEqual({ rolleId: 15, status: 'active', ende: null });
    // nur DIESE Gruppe neu laden, nicht alle
    expect(mitgliederLaden).toHaveBeenLastCalledWith([7]);
    fireEvent.click(knopf('Rückgängig'));
    await screen.findByText('Rückgängig gemacht.');
    expect(cm.log.at(-1)).toBe('entfernen 5');
    expect(cm.m.has(5)).toBe(false);
  });

  it('Rolle ändern: Hinweis bei Leitung, nur die Rolle geschickt – Rückgängig setzt die alte', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('Rolle von Carl Clau'));
    const wahl = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Rolle' });
    expect(wahl.value).toBe('15');
    // Unverändert lässt sich nichts ändern (E6-O F5: „Ändern“ steht unten in der Fußzeile).
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Ändern']);
    expect(knopf('Ändern')).toHaveProperty('disabled', true);
    fireEvent.change(wahl, { target: { value: '16' } });
    expect(knopf('Ändern')).toHaveProperty('disabled', false);
    expect(screen.getByText(/Als Leitung bekommt „Carl Clau“/)).toBeTruthy();
    fireEvent.click(knopf('Ändern'));
    expect(await screen.findByText('„Carl Clau“ ist jetzt Leiter.')).toBeTruthy();
    expect(cm.log).toEqual(['aendern 3 {"groupTypeRoleId":16}']);
    fireEvent.click(knopf('Rückgängig'));
    await screen.findByText('Rückgängig gemacht.');
    expect(cm.m.get(3)?.rolleId).toBe(15);
  });

  it('während des Austragens: X und „Zurück“ gesperrt (E6-O F5)', async () => {
    await technikOeffnen();
    const haengt = vi.spyOn(cm.zugriff, 'lesen').mockReturnValue(new Promise(() => {}));
    fireEvent.click(knopf('Carl Clau austragen'));
    fireEvent.click(knopf('Austragen'));
    expect(await screen.findByRole('button', { name: 'Wird gespeichert …' })).toBeTruthy();
    for (const name of ['Fenster schließen', 'Zurück'])
      expect(knopf(name)).toHaveProperty('disabled', true);
    haengt.mockRestore();
  });

  it('austragen = beenden mit Datum heute (nicht löschen) – Rückgängig leert das Ende', async () => {
    await technikOeffnen();
    fireEvent.click(knopf('Carl Clau austragen'));
    expect(screen.getByText(/bleibt sie in der Historie stehen/)).toBeTruthy();
    expect(fensterKnoepfe()).toEqual(['Zurück', 'Fenster schließen', 'Abbrechen', 'Austragen']);
    fireEvent.click(knopf('Austragen'));
    expect(await screen.findByText(/„Carl Clau“ ist ausgetragen/)).toBeTruthy();
    expect(cm.m.get(3)?.ende).toBe(heuteImKalender());
    expect(cm.log.some((l) => l.startsWith('entfernen'))).toBe(false);
    fireEvent.click(knopf('Rückgängig'));
    await screen.findByText('Rückgängig gemacht.');
    expect(cm.m.get(3)?.ende).toBeNull();
  });
});

describe('O7b-2: Ansichten, Liste, „Bereich“', () => {
  /** Die Gemeinde und jede Gruppe des Test-Baums, wie im Baum (#915) – nicht mehr nur die Bereiche. */
  const OPTIONEN_ANFANGEN = [
    'Ganze Gemeinde',
    'Gottesdienst',
    'Technik',
    'Stream',
    'Café',
    'Infos',
  ];
  const ansicht = ansichtWaehlen;
  const bereiche = () => screen.queryAllByRole('region').map((r) => r.getAttribute('aria-label'));

  it('Liste: Gemeinde oben, Bereiche offen, darunter zu – Wahl im Gerät gemerkt', async () => {
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    ansicht('Liste');
    expect(bereiche()).toEqual([]);
    expect(screen.getByText('ECG')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Technik aufklappen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Stream' })).toBeNull();
    expect(localStorage.getItem('organigramm-ansicht')).toBe('"liste"');
    // Klick auf eine Gruppe öffnet wie in den Karten das Gruppenfenster.
    fireEvent.click(screen.getByRole('button', { name: 'Technik' }));
    expect(screen.getByRole('region', { name: 'Leiter' })).toBeTruthy();
  });

  it('auf- und zuklappen, „Alle aufklappen“ und „Alle zuklappen“ (im „⋯“-Menü, nur in Liste und Diagrammen)', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Technik aufklappen' }));
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
    mehrKlick('Alle zuklappen');
    // Die Gemeinde bleibt offen, alles darunter ist zu.
    expect(screen.queryByRole('button', { name: 'Technik' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Gottesdienst aufklappen' })).toBeTruthy();
    mehrKlick('Alle aufklappen');
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
    ansicht('Karten');
    // In den Karten gibt es nichts auf- oder zuzuklappen: das Menü hat nur noch das PDF.
    expect(mehrEintraege()).toEqual(['PDF / Drucken', 'Neue Gliederung']);
  });

  it('am Handy ohne Wahl die Liste; eine gewählte Ansicht gilt auch dort', async () => {
    localStorage.removeItem('organigramm-ansicht');
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('max-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      render(<App />);
      expect(await screen.findByRole('button', { name: 'Technik aufklappen' })).toBeTruthy();
      expect(bereiche()).toEqual([]);
      cleanup();
      localStorage.setItem('organigramm-ansicht', '"karten"');
      render(<App />);
      expect(await screen.findByRole('region', { name: 'Gottesdienst' })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('„Bereich“ einem Bereich: Karten und Liste zeigen nur ihn', async () => {
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    expect(spitzenOptionen('Bereich')).toEqual(OPTIONEN_ANFANGEN);
    waehleSpitze('Bereich', 'Gottesdienst');
    expect(bereiche()).toEqual(['Gottesdienst']);
    ansicht('Liste');
    expect(screen.queryByText('ECG')).toBeNull();
    expect(screen.getByRole('button', { name: 'Gottesdienst zuklappen' })).toBeTruthy();
    waehleSpitze('Bereich', 'Ganze Gemeinde');
    expect(screen.getByText('ECG')).toBeTruthy();
  });

  it('„Bereich“ eine tiefere Gruppe direkt aus der Auswahl – auch per Suche und Enter (#915)', async () => {
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    waehleSpitze('Bereich', 'Technik');
    expect(bereiche()).toEqual(['Technik']);
    expect(spitzenWert('Bereich')).toBe('10/7');
    // Suchen: nur Treffer, mit ihren Obergruppen darunter; Enter nimmt den ersten.
    fireEvent.click(spitzenKnopf('Bereich'));
    const suche = screen.getByRole('combobox', { name: 'Gruppe suchen' });
    fireEvent.change(suche, { target: { value: 'stre' } });
    expect(
      within(screen.getByRole('listbox', { name: 'Bereich' }))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['StreamGottesdienst › Technik']);
    fireEvent.keyDown(suche, { key: 'Enter' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(spitzenName('Bereich')).toBe('Stream');
    expect(spitzenWert('Bereich')).toBe('10/7/12');
  });

  it('„Im Organigramm hier anfangen“ im Gruppenfenster: Gruppe wird Spitze, offen, steht in der Auswahl', async () => {
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(zeile('Technik'));
    fireEvent.click(screen.getByRole('button', { name: 'Im Organigramm hier anfangen' }));
    expect(screen.queryByRole('region', { name: 'Leiter' })).toBeNull();
    expect(bereiche()).toEqual(['Technik']);
    expect(spitzenWert('Bereich')).toBe('10/7');
    expect(spitzenName('Bereich')).toBe('Technik');
    ansicht('Liste');
    // Technik war zu – als Spitze steht sie offen da.
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
  });

  it('„Hier anfangen“ nur bei Gruppen mit Untergruppen', async () => {
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    fireEvent.click(zeile('Stream'));
    expect(screen.queryByRole('button', { name: 'Im Organigramm hier anfangen' })).toBeNull();
  });

  it('„Hier anfangen“ aus dem Reiter Personen wechselt zurück ins Organigramm', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Personen' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Carl Clau/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Technik/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Im Organigramm hier anfangen' }));
    expect(window.location.hash).toBe('');
    expect(await screen.findByRole('region', { name: 'Technik' })).toBeTruthy();
  });

  it('Spitze für alle ausgeblendet → wieder die ganze Gemeinde, ohne Fehler', async () => {
    render(<App />);
    await screen.findByRole('region', { name: 'Infos' });
    waehleSpitze('Bereich', 'Infos');
    expect(bereiche()).toEqual(['Infos']);
    await typFuerAlleUmschalten(/^Verteiler/);
    expect(spitzenWert('Bereich')).toBe('');
    expect(bereiche()).toEqual(['Gottesdienst', 'Café']);
    // Wieder eingeblendet: Es bleibt bei der ganzen Gemeinde – die Ansicht springt nicht zurück.
    await typFuerAlleUmschalten(/^Verteiler/);
    expect(spitzenWert('Bereich')).toBe('');
    expect(bereiche()).toEqual(['Gottesdienst', 'Café', 'Infos']);
  });

  it('der Baum-Reiter bekommt nie eine Spitze, die es im Baum nicht gibt – auch nicht für ein Bild (Test-Instanz 26.10.2026)', async () => {
    // Im Browser kann ein zweiter Klick kommen, bevor ein Effekt nach dem Zeichnen läuft – deshalb muss die
    // verschwundene Spitze schon beim Zeichnen vergessen sein, nicht erst danach.
    render(<App />);
    await screen.findByRole('region', { name: 'Infos' });
    waehleSpitze('Bereich', 'Infos');
    baumReiter.length = 0;
    await typFuerAlleUmschalten(/^Verteiler/);
    expect(baumReiter.length).toBeGreaterThan(0);
    for (const r of baumReiter)
      expect(r.spitze === null || knotenAmPfad(r.baum, r.spitze) !== null, String(r.spitze)).toBe(
        true,
      );
  });
});

describe('O7b-3: Diagramme', () => {
  const ansicht = ansichtWaehlen;
  const diagramm = () => screen.getByRole('group', { name: 'Organigramm' });

  it('am Laptop ohne Wahl: von oben – mit der Gemeinde an der Spitze', async () => {
    localStorage.removeItem('organigramm-ansicht');
    render(<App />);
    expect((await screen.findByRole('group', { name: 'Organigramm' })).textContent).toContain(
      'ECG',
    );
    expect(ansichtName()).toBe('Von oben');
    expect(screen.queryByRole('region', { name: 'Gottesdienst' })).toBeNull();
  });

  it('Mindmap wählen: gemerkt; Klick auf ein Kästchen öffnet die Gruppe; „Alle aufklappen“ wirkt auch hier', async () => {
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    ansicht('Mindmap');
    expect(localStorage.getItem('organigramm-ansicht')).toBe('"mindmap"');
    expect(within(diagramm()).queryByRole('button', { name: 'Stream' })).toBeNull();
    mehrKlick('Alle aufklappen');
    expect(within(diagramm()).getByRole('button', { name: 'Stream' })).toBeTruthy();
    fireEvent.click(within(diagramm()).getByRole('button', { name: 'Technik' }));
    expect(screen.getByRole('region', { name: 'Leiter' })).toBeTruthy();
  });

  it('„Bereich“ gilt auch für die Diagramme', async () => {
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    ansicht('Von links');
    waehleSpitze('Bereich', 'Gottesdienst');
    expect(diagramm().textContent).not.toContain('ECG');
    expect(within(diagramm()).getByRole('button', { name: 'Technik' })).toBeTruthy();
    expect(within(diagramm()).queryByRole('button', { name: 'Café' })).toBeNull();
  });
});

describe('O7b-6: Personen in Diagramm und Liste', () => {
  const ansicht = ansichtWaehlen;
  const listenZeile = (name: string) =>
    screen.getByRole('button', { name }).closest('li')?.textContent ?? '';

  it('ohne Wahl „Aus“; „Rollen“ zeigt die Rollen wie ChurchTools, Leitung zuerst, die Standardrolle als Zahl – gemerkt', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    expect(
      filterGruppe('Personen').getByRole<HTMLInputElement>('radio', { name: 'Aus' }).checked,
    ).toBe(true);
    expect(listenZeile('Technik')).not.toContain('Alwin Friesen');
    personenWahl('Nur Rollen');
    expect(localStorage.getItem('organigramm-personen')).toBe('"rollen"');
    const technik = listenZeile('Technik');
    const stellen = [
      'Leiter Alwin Friesen',
      'Co-Leiter Dora Dorn',
      'Mitarbeiter 1 Mitarbeiter',
    ].map((t) => technik.indexOf(t));
    expect(stellen.every((i) => i >= 0)).toBe(true);
    expect(stellen).toEqual([...stellen].sort((a, b) => a - b));
    expect(technik).not.toContain('Carl Clau');
  });

  it('„Alle“ mit Namen; wo ChurchTools die Mitglieder nicht zeigt, steht es ehrlich da', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    localStorage.setItem('organigramm-personen', '"alle"');
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    expect(
      filterGruppe('Personen').getByRole<HTMLInputElement>('radio', { name: 'Alle' }).checked,
    ).toBe(true);
    expect(listenZeile('Technik')).toContain('Mitarbeiter Carl Clau');
    expect(listenZeile('Café')).toContain('Mitglieder gerade nicht ladbar');
    mehrKlick('Alle aufklappen');
    expect(listenZeile('Stream')).toContain('Mitglieder nicht sichtbar');
  });

  it('im Diagramm: die Kästchen werden höher und zeigen die Rollen; in den Karten gibt es den Umschalter nicht', async () => {
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    // In den Karten gibt es keine Personen-Wahl – der Filter fehlt dort ganz.
    expect(screen.queryByRole('button', { name: /^Filter/ })).toBeNull();
    ansicht('Von oben');
    const kasten = () =>
      within(screen.getByRole('group', { name: 'Organigramm' })).getByRole('button', {
        name: 'Gottesdienst',
      });
    expect(kasten().querySelector('rect')?.getAttribute('height')).toBe('36');
    personenWahl('Nur Rollen');
    expect(Number(kasten().querySelector('rect')?.getAttribute('height'))).toBeGreaterThan(36);
    expect(kasten().textContent).toContain('LEITER');
    expect(kasten().textContent).toContain('Alwin Friesen');
    expect(kasten().textContent).toContain('1 Mitarbeiter');
  });

  it('„Welche Rollen“ (#915): nur mit Personen; abgewählt fehlt die Rolle, darunter steht es – gemerkt', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    // Ohne Personen gibt es keine Rollen-Wahl: der Filter hat nur „Personen“.
    expect(screen.queryByRole('group', { name: 'Welche Rollen' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(screen.queryByRole('group', { name: 'Welche Rollen' })).toBeNull();
    personenWahl('Alle');
    const haken = filterGruppe('Welche Rollen');
    // Die Rollen wie in den Kästchen: Leitung zuerst, die Standardrolle zuletzt.
    expect(haken.getAllByRole('checkbox').map((c) => c.parentElement?.textContent)).toEqual([
      'Leiter',
      'Co-Leiter',
      'Mitarbeiter',
    ]);
    fireEvent.click(haken.getByRole('checkbox', { name: 'Mitarbeiter' }));
    expect(listenZeile('Technik')).not.toContain('Carl Clau');
    expect(listenZeile('Technik')).toContain('Leiter Alwin Friesen');
    expect(listenZeile('Technik')).toContain('Mitarbeiter (1) ausgeblendet');
    expect(localStorage.getItem('organigramm-rollen-aus')).toBe('["Mitarbeiter"]');
    // Die abgewählte Rolle steht als Zahl am Knopf: der Filter hat etwas ausgeblendet.
    expect(screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' })).toBeTruthy();

    fireEvent.click(haken.getByRole('button', { name: 'Alle' }));
    expect(listenZeile('Technik')).toContain('Carl Clau');
    expect(localStorage.getItem('organigramm-rollen-aus')).toBe('[]');
    fireEvent.click(haken.getByRole('button', { name: 'Nur Leitung' }));
    expect(listenZeile('Technik')).not.toContain('Carl Clau');
    expect(listenZeile('Technik')).toContain('Co-Leiter Dora Dorn');

    // Im Diagramm dieselbe Regel – der Hinweis steht im Kästchen (gemessen wie „Mitglieder nicht sichtbar“).
    ansicht('Von oben');
    const technik = within(screen.getByRole('group', { name: 'Organigramm' })).getByRole('button', {
      name: 'Technik',
    });
    expect(technik.textContent).toContain('Dora Dorn');
    expect(technik.textContent).not.toContain('Carl Clau');
    expect(technik.textContent).toMatch(/Mitarbeiter \(1\) aus/);
  });

  it('„Welche Rollen“ gemerkt: gilt nach dem Neuladen; Unlesbares im Speicher heißt „alle“', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    localStorage.setItem('organigramm-personen', '"alle"');
    localStorage.setItem('organigramm-rollen-aus', '["Leiter", 7]');
    const { unmount } = render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    expect(listenZeile('Technik')).not.toContain('Alwin Friesen');
    expect(listenZeile('Technik')).toContain('Leiter (1) ausgeblendet');
    expect(screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' })).toBeTruthy();
    unmount();
    localStorage.setItem('organigramm-rollen-aus', '{kaputt');
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    expect(listenZeile('Technik')).toContain('Alwin Friesen');
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
  });
});

describe('O7b-7: Was das Organigramm für alle zeigt', () => {
  type Inhalt = { typen: number[]; gruppen: number[]; personen?: PersonenStufe };
  const stand = (inhalt: Inhalt, version = 3, name = 'Alwin') => ({
    version,
    zeit: '2026-10-29T10:00:00Z',
    von: { personId: 1, name },
    inhalt: { personen: 'alle' as PersonenStufe, ...inhalt },
  });
  const fuerAlle = (inhalt: Inhalt) =>
    sichtbarkeitLaden.mockResolvedValue({ ok: true, daten: stand(inhalt) });

  it('Typ und Gruppe samt Untergruppen für alle aus – in Karten und PDF; Hinweis', async () => {
    fuerAlle({ typen: [9], gruppen: [7] });
    render(<App />);
    const gd = await screen.findByRole('region', { name: 'Gottesdienst' });
    expect(screen.queryByRole('region', { name: 'Infos' })).toBeNull();
    expect(gd.textContent).not.toContain('Technik');
    expect(screen.getByRole('note').textContent).toBe(
      'Für alle ausgeblendet: 1 Gruppentyp (Verteiler) und 1 Gruppe – eingestellt von Gruppen-Admins über „Einstellungen“.',
    );
    // PDF
    mehrKlick('PDF / Drucken');
    const vorschau = screen.getByRole('figure', { name: 'Vorschau' });
    expect(vorschau.textContent).toContain('Gottesdienst');
    expect(vorschau.textContent).not.toContain('Technik');
    expect(vorschau.textContent).not.toContain('Infos');
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Organigramm als PDF' })).getByRole('button', {
        name: 'Abbrechen',
      }),
    );
    // Präsentation
    const knopf = screen.getByRole('button', { name: /Präsentieren/ });
    await vi.waitFor(() => expect((knopf as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(knopf);
    const praes = await screen.findByRole('dialog', { name: 'Präsentation' });
    expect(praes.textContent).toContain('Gottesdienst');
    expect(praes.textContent).not.toContain('Infos');
    expect(praes.textContent).not.toContain('Technik');
  });

  it('der Baum kommt erst, wenn feststeht, was für alle aus ist – sonst blitzten diese Gruppen kurz auf', async () => {
    let freigeben: (v: Awaited<ReturnType<typeof ladeSichtbarkeit>>) => void = () => {};
    sichtbarkeitLaden.mockReturnValue(new Promise((r) => (freigeben = r)));
    render(<App />);
    await act(async () => {});
    expect(screen.queryByRole('region', { name: 'Infos' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Gottesdienst' })).toBeNull();
    freigeben({ ok: true, daten: stand({ typen: [9], gruppen: [] }) });
    expect(await screen.findByRole('region', { name: 'Gottesdienst' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Infos' })).toBeNull();
  });

  it('ohne Leserecht: alles zu sehen, kein Hinweis – das ist kein Fehler', async () => {
    sichtbarkeitLaden.mockResolvedValue({ ok: false, grund: 'kein-recht' });
    render(<App />);
    expect(await screen.findByRole('region', { name: 'Infos' })).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByText(/ließ sich gerade nicht laden/)).toBeNull();
  });

  it('vorübergehend nicht lesbar: alles zu sehen, mit Hinweis – „Erneut versuchen“ holt es nach', async () => {
    sichtbarkeitLaden.mockResolvedValueOnce({ ok: false, grund: 'voruebergehend' });
    render(<App />);
    expect(await screen.findByRole('region', { name: 'Infos' })).toBeTruthy();
    const hinweis = screen.getByText(
      /für alle zeigt, ließ sich gerade nicht laden – zu sehen ist alles/,
    );
    fuerAlle({ typen: [9], gruppen: [] });
    fireEvent.click(within(hinweis).getByRole('button', { name: 'Erneut versuchen' }));
    await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'Infos' })).toBeNull());
    expect(screen.queryByText(/ließ sich gerade nicht laden/)).toBeNull();
  });

  it('gespeichert, aber nicht lesbar: sagt genau das – und Personen bleiben für andere ohne Namen', async () => {
    sichtbarkeitLaden.mockResolvedValue({ ok: false, grund: 'unlesbar', version: 4 });
    const { unmount } = render(<App />);
    await screen.findByRole('region', { name: 'Infos' });
    expect(
      screen.getByText(/ist gespeichert, aber diese Fassung der Erweiterung kann es nicht lesen/)
        .textContent,
    ).toContain('Bitte die neueste Fassung der Erweiterung installieren');
    // Im Fenster: Speichern ersetzt den unlesbaren Wert – mit dessen Version, sonst käme ein falscher Konflikt.
    fireEvent.click(screen.getByRole('button', { name: 'Einstellungen' }));
    expect(screen.getByText(/lässt sich nicht lesen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await vi.waitFor(() =>
      expect(sichtbarkeitSpeichern).toHaveBeenCalledWith(expect.anything(), expect.anything(), 4),
    );
    unmount();
    laden.mockResolvedValue(start({ rechte: rechte() }));
    render(<App />);
    expect(await screen.findByText(/Personen vorsichtshalber ohne Namen/)).toBeTruthy();
  });

  it('„Einstellungen“ gibt es nur für Gruppen-Admins', async () => {
    laden.mockResolvedValue(start({ rechte: rechte() }));
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    expect(screen.queryByRole('button', { name: 'Einstellungen' })).toBeNull();
  });

  it('Fenster: abwählen, Untergruppen gehen mit; Speichern mit der gesehenen Version – danach gilt es sofort', async () => {
    fuerAlle({ typen: [], gruppen: [] });
    sichtbarkeitSpeichern.mockImplementation((inhalt) =>
      Promise.resolve({ ok: true, daten: stand(inhalt, 4) }),
    );
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Einstellungen' }));
    const d = within(screen.getByRole('dialog', { name: 'Was das Organigramm zeigt' }));
    fireEvent.click(d.getByRole('checkbox', { name: /^Verteiler/ }));
    fireEvent.click(d.getByRole('checkbox', { name: /^Technik/ }));
    const stream = d.getByRole<HTMLInputElement>('checkbox', { name: /^Stream/ });
    expect(stream.disabled).toBe(true);
    expect(stream.checked).toBe(false);
    expect(stream.closest('label')?.textContent).toContain('mit der Obergruppe');
    expect(d.getByRole<HTMLInputElement>('checkbox', { name: /^Infos/ }).disabled).toBe(true);
    expect(d.getByText('1 Gruppentyp und 1 Gruppe ausgeblendet')).toBeTruthy();
    fireEvent.click(d.getByRole('button', { name: 'Speichern' }));
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Was das Organigramm zeigt' })).toBeNull(),
    );
    expect(sichtbarkeitSpeichern).toHaveBeenCalledWith(
      { typen: [9], gruppen: [7], personen: 'alle' },
      { personId: 1, name: 'Alwin' },
      3,
    );
    expect(screen.queryByRole('region', { name: 'Infos' })).toBeNull();
    expect(screen.getByRole('note').textContent).toContain('1 Gruppentyp (Verteiler) und 1 Gruppe');
  });

  it('ein anderer war schneller: nichts überschrieben – das Fenster zeigt den neuen Stand, der gilt auch dahinter', async () => {
    fuerAlle({ typen: [], gruppen: [] });
    sichtbarkeitSpeichern.mockResolvedValue({
      ok: false,
      grund: 'konflikt',
      jetzt: stand({ typen: [], gruppen: [47], personen: 'zahl' }, 4, 'Bea'),
    });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Einstellungen' }));
    const d = within(screen.getByRole('dialog', { name: 'Was das Organigramm zeigt' }));
    fireEvent.click(d.getByRole('checkbox', { name: /^Verteiler/ }));
    fireEvent.click(d.getByRole('button', { name: 'Speichern' }));
    expect((await d.findByRole('alert')).textContent).toContain(
      'Bea hat das inzwischen geändert – nichts überschrieben',
    );
    expect(d.getByRole<HTMLInputElement>('checkbox', { name: /^Verteiler/ }).checked).toBe(true);
    expect(d.getByRole<HTMLInputElement>('checkbox', { name: /^Café/ }).checked).toBe(false);
    expect(d.getByRole<HTMLInputElement>('radio', { name: /^Nur Zahlen/ }).checked).toBe(true);
    expect(screen.queryByRole('region', { name: 'Café' })).toBeNull();
  });
});

describe('B5: „Präsentieren“ in der Werkzeugzeile', () => {
  it('steht in der Werkzeugzeile (E13: bleibt sichtbar), nicht mehr im Seitenkopf – und nur im Reiter Organigramm', async () => {
    render(<App />);
    const knopf = await screen.findByRole('button', { name: 'Präsentieren' });
    expect(knopf.closest('header')).toBeNull();
    expect(knopf.closest('[role="toolbar"]')).toBe(
      screen.getByRole('toolbar', { name: 'Werkzeuge' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Personen' }));
    expect(screen.queryByRole('button', { name: 'Präsentieren' })).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Werkzeuge' })).toBeNull();
  });

  it('„Einstellungen“ ist der letzte Reiter (E24, B8b) – nicht mehr ein Knopf im Kopf; „Präsentieren“ und PDF sind nicht dort', async () => {
    render(<App />);
    const einstellungen = await screen.findByRole('button', { name: 'Einstellungen' });
    const leiste = within(einstellungen.closest('nav')!);
    const namen = leiste.getAllByRole('button').map((b) => b.textContent);
    expect(namen[namen.length - 1]).toBe('Einstellungen');
    const kopf = within(einstellungen.closest('header')!);
    expect(kopf.queryByRole('button', { name: 'Präsentieren' })).toBeNull();
    expect(kopf.queryByRole('button', { name: /PDF/ })).toBeNull();
    // Der Reiter öffnet das Fenster; die Seite dahinter bleibt auf ihrem Reiter.
    fireEvent.click(einstellungen);
    expect(screen.getByRole('dialog', { name: 'Was das Organigramm zeigt' })).toBeTruthy();
  });

  it('„Hallo …“ steht nur auf dem Organigramm (Start), nicht auf den anderen Reitern (R8)', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: /^Hallo/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Personen' }));
    await vi.waitFor(() => expect(screen.queryByRole('heading', { name: /^Hallo/ })).toBeNull());
    expect(screen.getByRole('button', { name: 'Personen' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });
});

describe('B5: die Werkzeugzeile', () => {
  it('Rechner: Ansicht als Auswahlknopf links, „Bereich: …“ in der Mitte, rechts Filter · Präsentieren · „⋯“', async () => {
    localStorage.removeItem('organigramm-ansicht');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    const zeile = screen.getByRole('toolbar', { name: 'Werkzeuge' });
    expect(
      within(zeile)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ).toEqual(['Ansicht: Von oben', 'Bereich: Ganze Gemeinde', 'Filter', 'Präsentieren', 'Mehr']);
    // Kein Umschalter-Kasten mehr in der Zeile (R4: höchstens einer – und der nur am Handy-freien Rechner bei wenigen Ansichten).
    expect(within(zeile).queryByRole('group', { name: 'Ansicht' })).toBeNull();
    expect(within(zeile).queryByRole('group', { name: 'Personen' })).toBeNull();
    // „Anfangen bei“ heißt „Bereich“ (E13).
    expect(screen.queryByRole('button', { name: /^Anfangen bei/ })).toBeNull();
  });

  it('Ansichtsmenü: alle fünf, die gewählte markiert – jede Wahl wirkt und bleibt gemerkt', async () => {
    localStorage.removeItem('organigramm-ansicht');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(screen.getByRole('button', { name: /^Ansicht: / }));
    const menue = within(screen.getByRole('menu', { name: 'Ansicht' }));
    expect(menue.getAllByRole('menuitem').map((m) => m.textContent)).toEqual([
      'Karten',
      'Liste',
      'Von oben',
      'Von links',
      'Mindmap',
    ]);
    expect(menue.getByRole('menuitem', { name: 'Von oben' }).getAttribute('aria-current')).toBe(
      'true',
    );
    fireEvent.click(menue.getByRole('menuitem', { name: 'Karten' }));
    expect(screen.queryByRole('menu', { name: 'Ansicht' })).toBeNull();
    expect(await screen.findByRole('region', { name: 'Gottesdienst' })).toBeTruthy();
    expect(localStorage.getItem('organigramm-ansicht')).toBe('"karten"');
    for (const [name, wert] of [
      ['Liste', 'liste'],
      ['Von links', 'links'],
      ['Mindmap', 'mindmap'],
    ]) {
      ansichtWaehlen(name);
      expect(ansichtName()).toBe(name);
      expect(localStorage.getItem('organigramm-ansicht')).toBe(`"${wert}"`);
    }
  });

  it('„⋯“-Menü: in Diagrammen Auf-/Zuklappen und PDF, in den Karten nur das PDF', async () => {
    localStorage.removeItem('organigramm-ansicht');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    expect(mehrEintraege()).toEqual([
      'Alle aufklappen',
      'Alle zuklappen',
      'PDF / Drucken',
      'Neue Gliederung',
    ]);
    ansichtWaehlen('Karten');
    expect(mehrEintraege()).toEqual(['PDF / Drucken', 'Neue Gliederung']);
  });

  it('jeder Menüpunkt einzeln: die Aktion bleibt bestehen – das Schließen setzt sie nicht zurück (Lehre 05.08.2026)', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    mehrKlick('Alle zuklappen');
    expect(screen.queryByRole('button', { name: 'Technik' })).toBeNull();
    mehrKlick('Alle aufklappen');
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
    mehrKlick('PDF / Drucken');
    expect(screen.getByRole('dialog', { name: 'Organigramm als PDF' })).toBeTruthy();
    expect(screen.queryByRole('menu', { name: 'Mehr' })).toBeNull();
  });

  it('Handy: Ansicht als Knopf mit Blatt, „⋯“ als Blatt – jede Aktion läuft', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('max-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      render(<App />);
      await screen.findByRole('button', { name: 'Technik aufklappen' });
      fireEvent.click(screen.getByRole('button', { name: /^Ansicht: / }));
      const blatt = within(screen.getByRole('dialog', { name: 'Ansicht' }));
      expect(
        blatt
          .getAllByRole('button')
          .filter((b) => b.textContent)
          .map((b) => b.textContent),
      ).toEqual(['Karten', 'Liste', 'Von oben', 'Von links', 'Mindmap']);
      fireEvent.click(blatt.getByRole('button', { name: 'Von oben' }));
      expect(ansichtName()).toBe('Von oben');
      fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Mehr' })).getByRole('button', {
          name: 'PDF / Drucken',
        }),
      );
      expect(screen.getByRole('dialog', { name: 'Organigramm als PDF' })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('Filter: „Personen“ (Aus · Nur Rollen · Alle) gibt es nur in Liste und Diagrammen – die Wahl wirkt und bleibt gemerkt', async () => {
    localStorage.setItem('organigramm-ansicht', '"karten"');
    render(<App />);
    await screen.findByRole('region', { name: 'Gottesdienst' });
    expect(screen.queryByRole('button', { name: /^Filter/ })).toBeNull();
    ansichtWaehlen('Liste');
    const personen = filterGruppe('Personen');
    expect(personen.getAllByRole('radio').map((r) => r.parentElement?.textContent)).toEqual([
      'Aus',
      'Nur Rollen',
      'Alle',
    ]);
    personenWahl('Alle');
    expect(localStorage.getItem('organigramm-personen')).toBe('"alle"');
    // Eine Anzeige, kein Filter: die Zahl am Knopf zählt sie nicht.
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
  });
});

describe('B5: Reiter Personen – die Lupe', () => {
  const lupe = () => screen.getByRole('button', { name: 'Person suchen' });

  it('die Suche ist eine Lupe neben den Reitern (R7/E11); aufgeklappt filtert sie die Liste, ✕ leert und schließt', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Personen' }));
    await screen.findByText('Alwin Friesen');
    // Kein festes Suchfeld mehr über der Tabelle.
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(lupe().closest('header')).not.toBeNull();
    fireEvent.click(lupe());
    const feld = screen.getByRole('searchbox', { name: 'Person suchen' });
    fireEvent.change(feld, { target: { value: 'dora' } });
    expect(screen.queryByText('Alwin Friesen')).toBeNull();
    expect(screen.getByText('Dora Dorn')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Suche schließen' }));
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByText('Alwin Friesen')).toBeTruthy();
  });

  it('die Lupe gibt es in den Reitern Personen und Organigramm (eigener Name), nicht in Hinweise', async () => {
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    // Im Organigramm sucht sie Gruppen und Personen – nicht „Person suchen“ wie im Reiter Personen.
    expect(screen.getByRole('button', { name: 'Gruppe oder Person suchen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Person suchen' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hinweise' }));
    expect(screen.queryByRole('button', { name: 'Person suchen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Gruppe oder Person suchen' })).toBeNull();
  });
});

describe('O10-1: Suche im Organigramm', () => {
  const lupe = () => screen.getByRole('button', { name: 'Gruppe oder Person suchen' });
  const suchen = async (begriff: string) => {
    await screen.findByRole('button', { name: 'Präsentieren' });
    if (!screen.queryByRole('searchbox')) fireEvent.click(lupe());
    fireEvent.change(screen.getByRole('searchbox', { name: 'Gruppe oder Person suchen' }), {
      target: { value: begriff },
    });
  };
  const schliessen = () => fireEvent.click(screen.getByRole('button', { name: 'Suche schließen' }));
  const ohneLeitung = () => laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [] }));
  const personenStufe = (personen: PersonenStufe) =>
    sichtbarkeitLaden.mockResolvedValue({
      ok: true,
      daten: {
        version: 3,
        zeit: '2026-11-12T10:00:00Z',
        von: { personId: 1, name: 'Alwin' },
        inhalt: { typen: [], gruppen: [], personen },
      },
    });

  it('Karten: nur Treffer und ihr Weg; Treffer hervorgehoben, Obergruppen blass; ✕ stellt alles wieder her', async () => {
    render(<App />);
    await suchen('stream');
    expect(screen.queryByRole('region', { name: 'Café' })).toBeNull();
    const gd = within(screen.getByRole('region', { name: 'Gottesdienst' }));
    expect(gd.getByRole('button', { name: /^Technik/ }).className).toMatch(/weg/);
    expect(gd.getByRole('button', { name: /^Stream/ }).className).toMatch(/treffer/);
    // Der Kopf nennt weiter die ganze Gruppe, nicht nur den Rest der Suche.
    expect(gd.getByRole('button', { name: /^Gottesdienst/ }).textContent).toContain('1 Gruppe');
    schliessen();
    expect(screen.getByRole('region', { name: 'Café' })).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('eine Person findet ihre Gruppe – mit dem Namen als Hinweis; die Untergruppe ohne Treffer fehlt', async () => {
    render(<App />);
    await suchen('dora');
    const gd = within(await screen.findByRole('region', { name: 'Gottesdienst' }));
    expect(gd.getByText('Gefunden: Dora Dorn')).toBeTruthy();
    expect(gd.getByRole('button', { name: /^Technik/ }).className).toMatch(/treffer/);
    expect(gd.queryByRole('button', { name: /^Stream/ })).toBeNull();
  });

  it('Gegenprobe der Grenze: ohne Leitung und bei „Nur Zahlen“ findet die Suche keine Namen, aber die Gruppe', async () => {
    personenStufe('zahl');
    ohneLeitung();
    render(<App />);
    await suchen('dora');
    expect(screen.getByText('Nichts gefunden für „dora“.')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'technik' } });
    expect(screen.queryByText(/Nichts gefunden/)).toBeNull();
    expect(screen.getByRole('button', { name: /^Technik/ })).toBeTruthy();
  });

  it('„Nur Rollen“: die Standardrolle (Mitarbeiter) wird nicht gefunden, die Leitung schon', async () => {
    personenStufe('rollen');
    ohneLeitung();
    render(<App />);
    await suchen('carl');
    expect(screen.getByText('Nichts gefunden für „carl“.')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dora' } });
    expect(screen.getByText('Gefunden: Dora Dorn')).toBeTruthy();
  });

  it('Liste: der Weg steht offen; Auf-/Zuklappen in der Suche ändert die Auswahl davor nicht', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    // Vor der Suche: Technik aufklappen (die normale Auswahl).
    fireEvent.click(await screen.findByRole('button', { name: 'Technik aufklappen' }));
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
    await suchen('café');
    // Nur Café bleibt, Gottesdienst und Technik sind weg.
    expect(screen.queryByRole('button', { name: 'Technik zuklappen' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'stream' } });
    // Der Weg ist aufgeklappt, auch wenn Technik vorher zu gewesen wäre.
    fireEvent.click(screen.getByRole('button', { name: 'Technik zuklappen' }));
    expect(screen.queryByRole('button', { name: 'Stream' })).toBeNull();
    // Ein neuer Begriff öffnet den Weg wieder.
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'strea' } });
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
    // Nach ✕ gilt wieder, was vorher aufgeklappt war – hier: Technik offen.
    fireEvent.click(screen.getByRole('button', { name: 'Technik zuklappen' }));
    schliessen();
    expect(screen.getByRole('button', { name: 'Technik zuklappen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Café' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
  });

  it('Liste: war Technik vorher zu, bleibt es nach der Suche zu (Esc schließt die Lupe)', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    await suchen('stream');
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Technik zuklappen' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Technik aufklappen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Stream' })).toBeNull();
  });

  it('Diagramm (von oben): nur Treffer und Weg stehen im Bild', async () => {
    localStorage.setItem('organigramm-ansicht', '"oben"');
    render(<App />);
    await suchen('stream');
    const bild = within(screen.getByRole('group', { name: 'Organigramm' }));
    expect(bild.getByRole('button', { name: 'Stream' })).toBeTruthy();
    expect(bild.getByRole('button', { name: 'Technik' })).toBeTruthy();
    expect(bild.queryByRole('button', { name: 'Café' })).toBeNull();
    expect(bild.getByRole('button', { name: 'Stream' }).getAttribute('class')).toMatch(/treffer/);
    expect(bild.getByRole('button', { name: 'Technik' }).getAttribute('class')).toMatch(/weg/);
  });

  it('mit „Bereich“: gesucht wird nur darin; sonst steht es in der Meldung – die Spitze bleibt', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    waehleSpitze('Bereich', 'Café');
    await suchen('stream');
    expect(screen.getByText('Nichts gefunden für „stream“ im Bereich „Café“.')).toBeTruthy();
    // Die Suche hat die Spitze nicht verworfen.
    expect(spitzenName('Bereich')).toContain('Café');
    schliessen();
    expect(screen.getByRole('button', { name: 'Café' })).toBeTruthy();
    expect(spitzenName('Bereich')).toContain('Café');
  });

  it('nichts gefunden: eine klare Meldung; solange die Personen laden, steht das dabei', async () => {
    mitgliederLaden.mockReturnValue(new Promise(() => {}));
    render(<App />);
    await suchen('dora');
    expect(screen.getByText('Nichts gefunden für „dora“.')).toBeTruthy();
    expect(screen.getByText(/Die Personen werden noch geladen/)).toBeTruthy();
    // Gruppen werden trotzdem schon gefunden – mit demselben Hinweis.
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'café' } });
    expect(screen.getByRole('region', { name: 'Café' })).toBeTruthy();
    expect(screen.getByText(/Die Personen werden noch geladen/)).toBeTruthy();
  });

  it('Präsentation und PDF bekommen den vollen Baum, nicht die Treffer', async () => {
    render(<App />);
    await suchen('stream');
    mehrKlick('PDF / Drucken');
    // Das PDF-Fenster bietet als Ausschnitt weiter alle Gruppen an (nicht nur die gefundenen).
    const fenster = within(screen.getByRole('dialog', { name: 'Organigramm als PDF' }));
    expect(spitzenOptionen('Ausschnitt', fenster)).toContain('Café');
  });
});

describe('O10-2: „Auch unter …“', () => {
  // Stream (12) hängt unter Technik (7, unter Gottesdienst 10) UND unter Café (47): zwei direkte Obergruppen. Wie der
  // Baum entsteht, bestimmt `baumAus` – nicht ein handgeschriebener Baum.
  const ELTERN_ZWEI = elternAus([
    { groupId: 10, children: [7] },
    { groupId: 7, children: [12] },
    { groupId: 47, children: [12] },
  ]);
  const zwei = () =>
    laden.mockResolvedValue(start({ baum: baumAus(GRUPPEN, ELTERN_ZWEI), eltern: ELTERN_ZWEI }));
  const ZEICHEN = { name: 'steht unter 2 Obergruppen' };
  /** Die Zeile „Stream“ unter Café (in der Liste sichtbar, ohne etwas aufzuklappen). */
  const streamKlicken = async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(screen.getByRole('button', { name: 'Stream' }));
    return within(screen.getByRole('dialog', { name: 'Stream' }));
  };
  const auchUnter = (d: ReturnType<typeof within>) =>
    d.queryByRole('region', { name: 'Auch unter' });
  const zeileVon = (name: string, nr = 0) =>
    screen.getAllByRole('button', { name })[nr].closest('[data-stelle]') as HTMLElement;

  afterEach(() => vi.useRealTimers());

  it('Liste: „2×“ hinter jeder Stelle der Gruppe – an keiner anderen', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    // Unter Café steht Stream sofort; unter Technik erst nach dem Aufklappen – dann an BEIDEN Stellen.
    expect(screen.getAllByRole('img', ZEICHEN)).toHaveLength(1);
    expect(screen.getByRole('img', ZEICHEN).textContent).toBe('2×');
    fireEvent.click(screen.getByRole('button', { name: 'Technik aufklappen' }));
    expect(screen.getAllByRole('img', ZEICHEN)).toHaveLength(2);
    // Gottesdienst, Technik und Café haben nur eine (oder keine) Obergruppe – kein Zeichen.
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('Karten: „2×“ an beiden Stellen der Gruppe – an keiner anderen', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"karten"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    const zeichen = screen.getAllByRole('img', ZEICHEN);
    expect(zeichen).toHaveLength(2);
    expect(zeichen.map((z) => z.textContent)).toEqual(['2×', '2×']);
    expect(zeichen.every((z) => z.closest('[data-stelle]')?.textContent?.includes('Stream'))).toBe(
      true,
    );
  });

  it('Diagramm: das Zeichen steht im Bild; PDF und Präsentation zeigen es nicht', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"oben"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    mehrKlick('Alle aufklappen');
    const bild = within(screen.getByRole('group', { name: 'Organigramm' }));
    expect(bild.getAllByText('2×')).toHaveLength(2);
    expect(bild.getAllByText('steht unter 2 Obergruppen')).toHaveLength(2);
    mehrKlick('PDF / Drucken');
    expect(
      within(screen.getByRole('dialog', { name: 'Organigramm als PDF' })).queryByText('2×'),
    ).toBeNull();
  });

  it('Gegenprobe: ohne zweite Obergruppe – oder wenn sie ausgeblendet ist – kein Zeichen', async () => {
    render(<App />);
    localStorage.setItem('organigramm-ansicht', '"liste"');
    await screen.findByRole('button', { name: 'Präsentieren' });
    expect(screen.queryAllByRole('img', ZEICHEN)).toHaveLength(0);
  });

  it('nur indirekt doppelt (die Obergruppe hat zwei Eltern): kein Zeichen, kein „Auch unter“', async () => {
    // Technik (7) steht unter Gottesdienst (10) und Café (47); Stream (12) hängt nur unter Technik.
    const eltern = elternAus([
      { groupId: 10, children: [7] },
      { groupId: 47, children: [7] },
      { groupId: 7, children: [12] },
    ]);
    laden.mockResolvedValue(start({ baum: baumAus(GRUPPEN, eltern), eltern }));
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    mehrKlick('Alle aufklappen');
    // Stream steht zweimal im Baum – aber nur unter EINER Obergruppe. Technik selbst hat zwei.
    expect(screen.getAllByRole('button', { name: 'Stream' })).toHaveLength(2);
    expect(screen.getAllByRole('img', ZEICHEN)).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Stream' })[0]);
    const d = within(screen.getByRole('dialog', { name: 'Stream' }));
    expect(auchUnter(d)).toBeNull();
    expect(d.queryByRole('button', { name: /^Dorthin/ })).toBeNull();
  });

  it('das Fenster aus dem Baum nennt nur die ANDEREN Obergruppen, mit Weg von oben', async () => {
    const d = await streamKlicken();
    const abschnitt = within(auchUnter(d));
    expect(abschnitt.getByText('Gottesdienst › Technik')).toBeTruthy();
    // Café ist die Stelle, von der aus geöffnet wurde.
    expect(abschnitt.queryByText('Café')).toBeNull();
    expect(abschnitt.getAllByRole('button', { name: /^Dorthin/ })).toHaveLength(1);
  });

  it('Fenster nicht aus dem Baum (Weg über die Untergruppe im Fenster): „Steht im Organigramm unter“ mit allen Stellen', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(screen.getByRole('button', { name: 'Technik' }));
    const technik = within(screen.getByRole('dialog', { name: 'Technik' }));
    fireEvent.click(technik.getByRole('button', { name: 'Stream' }));
    const d = within(screen.getByRole('dialog', { name: 'Stream' }));
    expect(auchUnter(d)).toBeNull();
    const alle = within(d.getByRole('region', { name: 'Steht im Organigramm unter' }));
    expect(alle.getByText('Gottesdienst › Technik')).toBeTruthy();
    expect(alle.getByText('Café')).toBeTruthy();
    // Von hier gibt es kein „zurück“ – es ist keine Stelle im Baum, zu der man zurückkönnte.
    fireEvent.click(alle.getByRole('button', { name: 'Dorthin: Café' }));
    expect(screen.queryByRole('button', { name: 'zurück' })).toBeNull();
  });

  it('gibt es die Ausgangsstelle nicht mehr (im offenen Fenster umgehängt): alle Stellen unter „Steht im Organigramm unter“', async () => {
    // Stream ist zuerst ein eigener Bereich; währenddessen hängt ihn jemand unter Technik UND Café, die Seite lädt neu.
    const einzeln = elternAus([{ groupId: 10, children: [7] }]);
    const vorher = start({
      baum: baumAus(GRUPPEN, einzeln),
      eltern: einzeln,
      rechte: { ...start().rechte, gruppenVerwalten: true },
    });
    const nachher = { ...vorher, baum: baumAus(GRUPPEN, ELTERN_ZWEI), eltern: ELTERN_ZWEI };
    laden.mockResolvedValueOnce(vorher).mockResolvedValue(nachher);
    ct.eltern.set(12, []);
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(screen.getByRole('button', { name: 'Stream' }));
    const d = within(screen.getByRole('dialog', { name: 'Stream' }));
    fireEvent.click(d.getByRole('button', { name: '＋ Unter eine Gruppe hängen' }));
    fireEvent.click(d.getByRole('button', { name: /Café/ }));
    fireEvent.click(d.getByRole('button', { name: 'Einhängen' }));
    const alle = within(await d.findByRole('region', { name: 'Steht im Organigramm unter' }));
    expect(alle.getByText('Gottesdienst › Technik')).toBeTruthy();
    expect(alle.getByText('Café')).toBeTruthy();
    expect(auchUnter(d)).toBeNull();
  });

  it('„Dorthin“: Fenster zu, Vorfahren aufgeklappt, die Stelle blinkt kurz; „zurück“ führt zur Ausgangsstelle', async () => {
    const d = await streamKlicken();
    expect(screen.getByRole('button', { name: 'Technik aufklappen' })).toBeTruthy();
    vi.useFakeTimers();
    fireEvent.click(d.getByRole('button', { name: /^Dorthin/ }));
    expect(screen.queryByRole('dialog', { name: 'Stream' })).toBeNull();
    // Technik ist aufgeklappt, die Stelle darunter steht da und blinkt.
    expect(screen.getByRole('button', { name: 'Technik zuklappen' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Stream' })).toHaveLength(2);
    expect(zeileVon('Stream', 0).className).toMatch(/blinkt/);
    expect(zeileVon('Stream', 1).className).not.toMatch(/blinkt/);
    // „zurück“ führt zur Stelle unter Café.
    fireEvent.click(screen.getByRole('button', { name: 'zurück' }));
    expect(zeileVon('Stream', 1).className).toMatch(/blinkt/);
    expect(zeileVon('Stream', 0).className).not.toMatch(/blinkt/);
    expect(screen.queryByRole('button', { name: 'zurück' })).toBeNull();
    // Das Blinken endet von selbst (Fake-Timer – ein echter Timer ließe den Test ohne die Zeitgrenze grün).
    expect(zeileVon('Stream', 1).className).toMatch(/blinkt/);
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(zeileVon('Stream', 1).className).not.toMatch(/blinkt/);
  });

  it('Aufgeklapptes bleibt: was vorher offen war, bleibt es nach dem Sprung', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    // Café (47) hat Stream als Kind; Gottesdienst ist offen, Technik zu. Erst etwas anderes aufklappen: Stream hat nichts.
    fireEvent.click(screen.getByRole('button', { name: 'Stream' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Stream' })).getByRole('button', {
        name: /^Dorthin/,
      }),
    );
    // Die Bereiche (vorher von selbst offen) stehen weiter offen.
    expect(screen.getByRole('button', { name: 'Gottesdienst zuklappen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Café' })).toBeTruthy();
  });

  it('„zurück“ nimmt das ✕ weg – und Esc', async () => {
    const d = await streamKlicken();
    fireEvent.click(d.getByRole('button', { name: /^Dorthin/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurück-Knopf ausblenden' }));
    expect(screen.queryByRole('button', { name: 'zurück' })).toBeNull();
    // Ein neuer Sprung bringt ihn wieder – und Esc blendet ihn aus.
    fireEvent.click(screen.getAllByRole('button', { name: 'Stream' })[1]);
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Stream' })).getByRole('button', {
        name: /^Dorthin/,
      }),
    );
    expect(screen.getByRole('button', { name: 'zurück' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'zurück' })).toBeNull();
  });

  it('während einer Suche: die Stelle wird genannt, aber ohne „Dorthin“', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe oder Person suchen' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'stream' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Stream' })[0]);
    const d = within(screen.getByRole('dialog', { name: 'Stream' }));
    const abschnitt = within(auchUnter(d));
    expect(abschnitt.getByText('während der Suche nicht')).toBeTruthy();
    expect(abschnitt.queryByRole('button', { name: /^Dorthin/ })).toBeNull();
  });

  it('außerhalb von „Bereich“: genannt, mit Zusatz, ohne „Dorthin“ – innerhalb geht es', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"liste"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    waehleSpitze('Bereich', 'Café');
    fireEvent.click(screen.getByRole('button', { name: 'Stream' }));
    const d = within(screen.getByRole('dialog', { name: 'Stream' }));
    const abschnitt = within(auchUnter(d));
    expect(abschnitt.getByText('Gottesdienst › Technik')).toBeTruthy();
    expect(abschnitt.getByText('außerhalb des gewählten Bereichs')).toBeTruthy();
    expect(abschnitt.queryByRole('button', { name: /^Dorthin/ })).toBeNull();
  });

  it('Diagramm: „Dorthin“ klappt auf und blinkt; „zurück“ springt zurück', async () => {
    zwei();
    localStorage.setItem('organigramm-ansicht', '"oben"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    const bild = () => within(screen.getByRole('group', { name: 'Organigramm' }));
    fireEvent.click(bild().getByRole('button', { name: 'Stream' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Stream' })).getByRole('button', {
        name: /^Dorthin/,
      }),
    );
    // Technik ist aufgeklappt: Stream steht jetzt zweimal im Bild, die Stelle unter Technik blinkt.
    const streams = bild().getAllByRole('button', { name: 'Stream' });
    expect(streams).toHaveLength(2);
    expect(streams.filter((g) => /blinkt/.test(g.getAttribute('class') ?? ''))).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'zurück' }));
    const danach = bild().getAllByRole('button', { name: 'Stream' });
    expect(danach.filter((g) => /blinkt/.test(g.getAttribute('class') ?? ''))).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'zurück' })).toBeNull();
  });
});

describe('O7b-4: Organigramm als PDF', () => {
  it('„PDF / Drucken“ im „⋯“-Menü öffnet das Fenster mit Ansicht und Spitze des Reiters', async () => {
    localStorage.setItem('organigramm-ansicht', '"links"');
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    waehleSpitze('Bereich', 'Gottesdienst');
    mehrKlick('PDF / Drucken');
    const fenster = within(screen.getByRole('dialog', { name: 'Organigramm als PDF' }));
    expect(fenster.getByLabelText<HTMLSelectElement>('Ansicht').value).toBe('links');
    expect(spitzenWert('Ausschnitt', fenster)).toBe('10');
    expect(
      within(screen.getByRole('figure', { name: 'Vorschau' })).getByRole('img', {
        name: /^Organigramm · .+ · Gottesdienst, Seite 1 von 1$/,
      }),
    ).toBeTruthy();
  });
});

describe('#915 C: Personen für alle ohne Leitung', () => {
  const stufe = (personen: PersonenStufe) =>
    sichtbarkeitLaden.mockResolvedValue({
      ok: true,
      daten: {
        version: 3,
        zeit: '2026-11-12T10:00:00Z',
        von: { personId: 1, name: 'Alwin' },
        inhalt: { typen: [], gruppen: [], personen },
      },
    });
  const ohneLeitung = () => laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [] }));
  const listenZeile = (name: string) =>
    screen.getByRole('button', { name }).closest('li')?.textContent ?? '';

  it('„Nur Zahlen“: wer nichts leitet, sieht Karten, Liste und Gruppenfenster ohne Namen – die Leitung gezählt', async () => {
    stufe('zahl');
    ohneLeitung();
    render(<App />);
    await screen.findByText('3 Personen · Leitung: 1 Leiter, 1 Co-Leiter');
    const gd = screen.getByRole('region', { name: 'Gottesdienst' });
    expect(gd.textContent).toContain('Leitung: 1 Leiter');
    expect(gd.textContent).not.toContain('Alwin Friesen');
    // auch kein Bild der Leitung (es trägt den Namen als Titel)
    expect(gd.querySelector('[title="Alwin Friesen"]')).toBeNull();
    expect(screen.getByRole('note').textContent).toContain('die Namen von Personen');

    fireEvent.click(zeile('Technik'));
    const f = within(screen.getByRole('dialog', { name: 'Technik' }));
    expect(f.getByRole('heading', { name: 'Mitarbeiter · 1' })).toBeTruthy();
    expect(f.queryByText('Carl Clau')).toBeNull();
    expect(f.queryByText('Dora Dorn')).toBeNull();
    expect(f.getByText(/Namen sind hier ausgeblendet/)).toBeTruthy();
  });

  it('„Nur Zahlen“ begrenzt auch die eigene Wahl „Alle“ in der Liste', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    localStorage.setItem('organigramm-personen', '"alle"');
    stufe('zahl');
    ohneLeitung();
    render(<App />);
    await screen.findByRole('button', { name: 'Technik aufklappen' });
    expect(listenZeile('Technik')).not.toContain('Carl Clau');
    expect(listenZeile('Technik')).toContain('1 Mitarbeiter');
    expect(listenZeile('Technik')).toContain('1 Co-Leiter');
  });

  it('wer Technik leitet, sieht dort alle Namen – im Gottesdienst darüber nur die Zahl', async () => {
    stufe('zahl');
    laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [7] }));
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    expect(screen.getByRole('region', { name: 'Gottesdienst' }).textContent).toContain(
      'Leitung: 1 Leiter',
    );
  });

  it('„Keine Personen“: das Gruppenfenster zeigt keine Rollen, nur den Hinweis', async () => {
    stufe('aus');
    ohneLeitung();
    render(<App />);
    await screen.findByText('3 Personen · Leitung: 1 Leiter, 1 Co-Leiter');
    fireEvent.click(zeile('Technik'));
    const f = within(screen.getByRole('dialog', { name: 'Technik' }));
    expect(f.queryByRole('heading', { name: /Mitarbeiter/ })).toBeNull();
    expect(f.getByText(/Die Personen sind hier ausgeblendet/)).toBeTruthy();
  });

  it('Präsentation: Leitung auf der Kachel gezählt, Spalten ohne Namen – die Zahlen zählen alle', async () => {
    localStorage.setItem('organigramm-personen', '"alle"');
    stufe('zahl');
    ohneLeitung();
    render(<App />);
    const knopf = await screen.findByRole('button', { name: /Präsentieren/ });
    await vi.waitFor(() => expect((knopf as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(knopf);
    const d = await screen.findByRole('dialog', { name: 'Präsentation' });
    const kachel = within(d).getByRole('heading', { name: 'Gottesdienst' }).closest('button')!;
    expect(within(kachel).getByText('1 Leiter')).toBeTruthy();
    expect(kachel.textContent).not.toContain('Alwin Friesen');
    expect(within(kachel).getByText('1 Gruppe · 4 Personen')).toBeTruthy();
    fireEvent.click(kachel);
    expect(d.textContent).not.toContain('Carl Clau');
    expect(d.textContent).not.toContain('Dora Dorn');
    expect(within(d).getByText('3 Personen ausgeblendet')).toBeTruthy();
    // Im Diagramm der Präsentation dieselbe Grenze – trotz eigener Wahl „Alle“.
    fireEvent.click(
      within(within(d).getByRole('group', { name: 'Ansicht' })).getByRole('button', {
        name: 'Von oben',
      }),
    );
    expect(d.textContent).toContain('1 Mitarbeiter');
    expect(d.textContent).not.toContain('Carl Clau');
  });

  it('PDF: zeigt nie mehr als der Reiter', async () => {
    localStorage.setItem('organigramm-personen', '"alle"');
    stufe('zahl');
    ohneLeitung();
    render(<App />);
    await screen.findByText('3 Personen · Leitung: 1 Leiter, 1 Co-Leiter');
    mehrKlick('PDF / Drucken');
    const vorschau = screen.getByRole('figure', { name: 'Vorschau' });
    expect(vorschau.textContent).toContain('1 Mitarbeiter');
    expect(vorschau.textContent).not.toContain('Carl Clau');
    expect(vorschau.textContent).not.toContain('Alwin Friesen');
  });

  it('Gruppen-Admins sehen weiter alles', async () => {
    stufe('aus');
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
  });

  it('nicht lesbar: vorsichtshalber ohne Namen, mit Hinweis – Gruppen-Admins sehen alles', async () => {
    sichtbarkeitLaden.mockResolvedValue({ ok: false, grund: 'voruebergehend' });
    ohneLeitung();
    const { unmount } = render(<App />);
    await screen.findByText('3 Personen · Leitung: 1 Leiter, 1 Co-Leiter');
    expect(screen.getByText(/Personen vorsichtshalber ohne Namen/)).toBeTruthy();
    unmount();
    laden.mockResolvedValue(start());
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    expect(screen.getByText(/ließ sich gerade nicht laden – zu sehen ist alles/)).toBeTruthy();
  });

  it('kein Leserecht: es gilt nichts davon – ohne Hinweis (davor warnt das Fenster die Admins)', async () => {
    sichtbarkeitLaden.mockResolvedValue({ ok: false, grund: 'kein-recht' });
    ohneLeitung();
    render(<App />);
    await screen.findByText('3 Personen · Leitung: Alwin Friesen, Dora Dorn');
    expect(screen.queryByText(/Was das Organigramm für alle zeigt, ließ sich/)).toBeNull();
  });

  it('„Einstellungen“: Stufe wählen, Warnung zum Leserecht, gespeichert samt Gruppen', async () => {
    stufe('alle');
    sichtbarkeitSpeichern.mockImplementation((inhalt) =>
      Promise.resolve({
        ok: true,
        daten: {
          version: 4,
          zeit: '2026-11-12T10:00:00Z',
          von: { personId: 1, name: 'Alwin' },
          inhalt,
        },
      }),
    );
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Einstellungen' }));
    const d = within(screen.getByRole('dialog', { name: 'Was das Organigramm zeigt' }));
    expect(d.getByText('Das ist nur eine Anzeige-Regel.')).toBeTruthy();
    expect(d.queryByText(/Die Regel greift nur bei Personen/)).toBeNull();
    fireEvent.click(d.getByRole('radio', { name: /^Nur Zahlen/ }));
    expect(d.getByText(/Die Regel greift nur bei Personen/)).toBeTruthy();
    expect(d.getByText('Alle Gruppen sichtbar · Personen: Nur Zahlen')).toBeTruthy();
    fireEvent.click(d.getByRole('button', { name: 'Speichern' }));
    await vi.waitFor(() =>
      expect(sichtbarkeitSpeichern).toHaveBeenCalledWith(
        { typen: [], gruppen: [], personen: 'zahl' },
        { personId: 1, name: 'Alwin' },
        3,
      ),
    );
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Was das Organigramm zeigt' })).toBeNull(),
    );
    expect(screen.getByRole('note').textContent).toContain('die Namen von Personen');
  });
});

describe('O9-2: Reiter „Kinder & Jugend“', () => {
  const FISCHE = 50;
  const JUNGSCHAR = 51;
  const WECHSEL = 52;
  const BEREICH = 53;
  const EINRICHTUNG: Einrichtung = einrichtungAus({
    einstellung: {
      ...GRUNDWERTE,
      stufen: [
        { gruppeId: FISCHE, name: 'Fische', abAlter: 7 },
        { gruppeId: JUNGSCHAR, name: 'Jungschar', abAlter: 10 },
      ],
    },
    bereichGruppeId: BEREICH,
    wechselGruppen: [{ vonGruppeId: FISCHE, nachGruppeId: JUNGSCHAR, gruppeId: WECHSEL }],
  })!;
  // Die Sommerferien im nächsten Jahr: Heute ist dann immer vor der Ankündigung – egal, wann der Test läuft.
  const JAHR = Number(heuteImKalender().slice(0, 4)) + 1;
  const JAHRE = wechseljahre(
    sommerferienAus(
      [{ titel: `Sommerferien NRW ${JAHR}`, beginn: `${JAHR}-07-19`, ende: `${JAHR}-08-31` }],
      'Sommerferien',
    ),
    GRUNDWERTE,
  );
  const k = (personId: number, name: string, status: 'active' | 'to_delete' = 'active') => ({
    personId,
    name,
    leitung: false,
    status,
    statusGeaendert: null,
  });
  const DATEN: KjDaten = {
    gruppen: new Map([
      [
        FISCHE,
        {
          art: 'sichtbar',
          mitglieder: [
            {
              personId: 5,
              name: 'Jana Kiefer',
              leitung: true,
              status: 'active',
              statusGeaendert: null,
            },
            k(60, 'Lea Birke'),
            k(61, 'Tim Eiche'),
            k(62, 'Finn Hasel'),
          ],
        },
      ],
      [JUNGSCHAR, { art: 'sichtbar', mitglieder: [k(70, 'Ben Holunder')] }],
      [WECHSEL, { art: 'sichtbar', mitglieder: [k(61, 'Tim Eiche', 'to_delete')] }],
    ]),
    geburtstage: new Map([
      [60, `${JAHR - 10}-09-30`], // am Stichtag 10 → wechselt
      [61, `${JAHR - 11}-01-01`], // alt genug, aber Ausnahme
      [62, null], // ohne Geburtstag
      [70, `${JAHR - 11}-05-05`],
    ]),
  };

  beforeEach(() => {
    einrichtungLaden.mockResolvedValue({ art: 'da', einrichtung: EINRICHTUNG });
    ferienLaden.mockReset();
    ferienLaden.mockResolvedValue({ art: 'da', jahre: JAHRE, ferien: [] });
    kjLaden.mockReset();
    kjLaden.mockResolvedValue({ art: 'da', daten: DATEN, rechte: new Map() });
  });

  it('ohne Einrichtung gibt es den Reiter nicht – auch nicht für Admins', async () => {
    einrichtungLaden.mockResolvedValue({ art: 'keine' });
    window.location.hash = '#kinder';
    render(<App />);
    await screen.findByRole('button', { name: 'Personen' });
    expect(screen.queryByRole('button', { name: 'Kinder & Jugend' })).toBeNull();
    expect(kjLaden).not.toHaveBeenCalled();
  });

  describe('O9-5c: Reiter ohne (lesbare) Einrichtung – nur für „Berechtigungen verwalten“', () => {
    const verwalten = () =>
      laden.mockResolvedValue(start({ rechte: rechte({ rechteVerwalten: true }), geleitet: [] }));
    const ohneRecht = () =>
      laden.mockResolvedValue(
        start({ rechte: rechte({ gruppenVerwalten: true }), geleitet: [BEREICH] }),
      );
    const reiter = () => screen.queryByRole('button', { name: 'Kinder & Jugend' });
    const NICHT_EINGERICHTET = 'Gruppenwechsel noch nicht eingerichtet';

    it('keine Einrichtung: mit dem Recht Reiter und Seite „noch nicht eingerichtet“ – mit dem Knopf „Einrichten …“, der das Fenster öffnet (O9-5c-2)', async () => {
      einrichtungLaden.mockResolvedValue({ art: 'keine' });
      verwalten();
      window.location.hash = '#kinder';
      render(<App />);
      expect(await screen.findByRole('heading', { name: NICHT_EINGERICHTET })).toBeTruthy();
      expect(reiter()).toBeTruthy();
      expect(screen.queryByText(/Einrichten folgt/)).toBeNull();
      expect(kjLaden).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Einrichten …' }));
      expect(screen.getByRole('dialog', { name: 'Gruppenwechsel einrichten' })).toBeTruthy();
    });

    it('keine Einrichtung: ohne das Recht kein Reiter – auch nicht für Bereichsleitung und Gruppen-Admins', async () => {
      einrichtungLaden.mockResolvedValue({ art: 'keine' });
      ohneRecht();
      window.location.hash = '#kinder';
      render(<App />);
      await screen.findByRole('button', { name: 'Personen' });
      expect(reiter()).toBeNull();
      expect(screen.queryByText(NICHT_EINGERICHTET)).toBeNull();
    });

    it('unlesbar (ein Wert steht da, nur nicht in diesem Format): eigener Hinweis – NIE „noch nicht eingerichtet“', async () => {
      einrichtungLaden.mockResolvedValue({ art: 'unlesbar' });
      verwalten();
      window.location.hash = '#kinder';
      render(<App />);
      expect(
        await screen.findByText('Die gespeicherte Einrichtung ließ sich nicht lesen.'),
      ).toBeTruthy();
      expect(screen.getByText('Es wird nichts überschrieben.', { exact: false })).toBeTruthy();
      expect(screen.queryByText(NICHT_EINGERICHTET)).toBeNull();
      expect(screen.queryByText(/Einrichten folgt/)).toBeNull();
    });

    it('unlesbar: ohne das Recht kein Reiter', async () => {
      einrichtungLaden.mockResolvedValue({ art: 'unlesbar' });
      ohneRecht();
      window.location.hash = '#kinder';
      render(<App />);
      await screen.findByRole('button', { name: 'Personen' });
      expect(reiter()).toBeNull();
    });

    it('gerade nicht lesbar (vorübergehend): „nicht gelesen“ statt „noch nicht eingerichtet“; „Erneut versuchen“ fragt noch einmal', async () => {
      einrichtungLaden.mockResolvedValueOnce({ art: 'fehler', grund: 'voruebergehend' });
      verwalten();
      window.location.hash = '#kinder';
      render(<App />);
      expect(
        await screen.findByText(
          'Die Einrichtung ließ sich gerade nicht lesen. Es wird nichts verändert.',
        ),
      ).toBeTruthy();
      expect(screen.queryByText(NICHT_EINGERICHTET)).toBeNull();
      einrichtungLaden.mockResolvedValue({ art: 'keine' });
      fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
      expect(await screen.findByRole('heading', { name: NICHT_EINGERICHTET })).toBeTruthy();
      expect(einrichtungLaden).toHaveBeenCalledTimes(2);
    });

    it('wirft das Lesen sogar: derselbe Fehlerfall, nicht „noch nicht eingerichtet“', async () => {
      einrichtungLaden.mockRejectedValue(new Error('Netz weg'));
      verwalten();
      window.location.hash = '#kinder';
      render(<App />);
      expect(await screen.findByText(/ließ sich gerade nicht lesen/)).toBeTruthy();
      expect(screen.queryByText(NICHT_EINGERICHTET)).toBeNull();
    });

    it('Fehler: ohne das Recht kein Reiter, wie bisher', async () => {
      einrichtungLaden.mockResolvedValue({ art: 'fehler', grund: 'kein-recht' });
      ohneRecht();
      window.location.hash = '#kinder';
      render(<App />);
      await screen.findByRole('button', { name: 'Personen' });
      expect(reiter()).toBeNull();
    });

    it('eingerichtet: auch wer nur „Berechtigungen verwalten“ hat (keine Gruppe, kein Admin) sieht den Reiter samt „Einrichtung“', async () => {
      verwalten();
      render(<App />);
      fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
      expect(await screen.findByRole('button', { name: 'Einrichtung' })).toBeTruthy();
    });

    it('eingerichtet: Gruppen-Admin ohne „Berechtigungen verwalten“ sieht „Einrichtung“ nicht', async () => {
      render(<App />);
      fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
      await screen.findByRole('button', { name: 'Wechseltage' });
      expect(screen.queryByRole('button', { name: 'Einrichtung' })).toBeNull();
    });
  });

  it('Reiterleiste am Handy: „Kinder“ statt „Kinder & Jugend“, kein „Neue Gliederung“ – am Rechner der volle Name', async () => {
    const handy = (an: boolean) =>
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: an && q.includes('max-width'),
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    try {
      handy(true);
      render(<App />);
      const kinder = await screen.findByRole('button', { name: 'Kinder & Jugend' });
      expect(kinder.textContent).toBe('Kinder');
      expect(screen.queryByRole('button', { name: 'Neue Gliederung' })).toBeNull();
      cleanup();
      handy(false);
      render(<App />);
      expect((await screen.findByRole('button', { name: 'Kinder & Jugend' })).textContent).toBe(
        'Kinder & Jugend',
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('Admin: Übersicht mit Kacheln je Stufe, Kachel → Gruppe, Kind → Fenster nur zum Lesen', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
    expect(await screen.findByRole('heading', { name: 'Übersicht' })).toBeTruthy();
    expect(
      screen.getByText(`4 Kinder und Jugendliche · 1 wechselt · 1 ohne Geburtstag`, {
        exact: false,
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Fische/ }));
    expect(screen.getByRole('heading', { name: 'Fische' })).toBeTruthy();
    expect(screen.getByText('Leitung: Jana Kiefer · 3 Kinder')).toBeTruthy();
    expect(screen.getByText('wechselt → Jungschar')).toBeTruthy();
    expect(screen.getByText('bleibt noch ein Jahr')).toBeTruthy();
    expect(screen.getByText('Geburtstag fehlt')).toBeTruthy();
    // Bereichsleitung sieht schon vor der Ankündigung, wer neu dazukommt – hier bei der Jungschar.
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zur Übersicht' }));
    fireEvent.click(screen.getByRole('button', { name: /^Jungschar/ }));
    expect(screen.getByText('kommt aus Fische')).toBeTruthy();
    expect(screen.getByText('Lea Birke')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zur Übersicht' }));
    fireEvent.click(screen.getByRole('button', { name: /^Fische/ }));
    fireEvent.click(screen.getByRole('button', { name: /Tim Eiche/ }));
    const fenster = within(screen.getByRole('dialog', { name: 'Tim Eiche' }));
    expect(fenster.getByText('bleibt noch ein Jahr (Ausnahme)')).toBeTruthy();
    // Admin darf an der Wechsel-Gruppe alles – die Ausnahme lässt sich hier aufheben (O9-3).
    expect(fenster.getByRole('button', { name: 'Bleibt noch ein Jahr in Fische' })).toBeTruthy();
  });

  it('Daten pflegen: Admin sieht „Geburtstag fehlt“ und „Wird 18“, Leitung nur „Geburtstag fehlt“', async () => {
    const { unmount } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Daten pflegen' }));
    expect(screen.getByRole('heading', { name: /^Geburtstag fehlt\s*1$/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /^Wird bis zum Stichtag 18/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Finn Hasel/ }));
    const fenster = within(screen.getByRole('dialog', { name: 'Finn Hasel' }));
    expect(fenster.getByText('fehlt')).toBeTruthy();
    expect(fenster.getByText(/wechselt das Kind nie von selbst/)).toBeTruthy();
    unmount();

    laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [FISCHE] }));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Daten pflegen' }));
    expect(screen.getByRole('heading', { name: /^Geburtstag fehlt\s*1$/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Wird bis zum Stichtag 18/ })).toBeNull();
  });

  it('Leitung einer Stufe: „Meine Gruppe“, wer neu kommt erst ab der Ankündigung', async () => {
    laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [JUNGSCHAR] }));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
    expect(await screen.findByRole('heading', { name: 'Jungschar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Meine Gruppe' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Übersicht' })).toBeNull();
    expect(screen.getByText(/siehst du ab der Ankündigung/)).toBeTruthy();
    expect(screen.queryByText('Lea Birke')).toBeNull();
  });

  it('wer keine Stufe leitet: kein Reiter, auch nicht über die Adresse', async () => {
    window.location.hash = '#kinder';
    laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [7] }));
    render(<App />);
    await screen.findByRole('button', { name: 'Personen' });
    expect(screen.queryByRole('button', { name: 'Kinder & Jugend' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Übersicht' })).toBeNull();
  });

  it('Ferienkalender nicht freigegeben → sagt es, statt leere Listen zu zeigen', async () => {
    ferienLaden.mockResolvedValue({ art: 'keinKalender' });
    window.location.hash = '#kinder';
    render(<App />);
    expect(await screen.findByText(/ist für dich nicht sichtbar/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Übersicht' })).toBeNull();
  });

  it('vorübergehender Fehler → „Erneut versuchen“ lädt neu', async () => {
    kjLaden.mockResolvedValueOnce({ art: 'fehler' });
    window.location.hash = '#kinder';
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Erneut versuchen/ }));
    expect(await screen.findByRole('heading', { name: 'Übersicht' })).toBeTruthy();
  });
});

describe('O9-3: Ausnahme setzen', () => {
  const FISCHE = 50;
  const JUNGSCHAR = 51;
  const WECHSEL = 52;
  const BEREICH = 53;
  const LEA = 60;
  const TIM = 61;
  const EINRICHTUNG: Einrichtung = einrichtungAus({
    einstellung: {
      ...GRUNDWERTE,
      stufen: [
        { gruppeId: FISCHE, name: 'Fische', abAlter: 7 },
        { gruppeId: JUNGSCHAR, name: 'Jungschar', abAlter: 10 },
      ],
    },
    bereichGruppeId: BEREICH,
    wechselGruppen: [{ vonGruppeId: FISCHE, nachGruppeId: JUNGSCHAR, gruppeId: WECHSEL }],
  })!;

  /**
   * Ferien relativ zu heute – die Phase steht dann fest, egal wann der Test läuft: `ende` = so viele Tage ab heute.
   * Der Wechseltag ist der erste Montag danach; Ankündigung = 56 Tage davor, Aufnahme bis 14 Tage danach.
   */
  const ferien = (endeInTagen: number) => {
    const ende = plusTage(heuteImKalender(), endeInTagen);
    const vorjahrEnde = plusTage(ende, -364); // dieselben Ferien ein Jahr früher (Grenze für „vom Vorjahr“)
    return wechseljahre(
      sommerferienAus(
        [
          { titel: 'Sommerferien NRW', beginn: plusTage(vorjahrEnde, -40), ende: vorjahrEnde },
          { titel: 'Sommerferien NRW', beginn: plusTage(ende, -40), ende },
        ],
        'Sommerferien',
      ),
      GRUNDWERTE,
    );
  };
  /** Das laufende Wechseljahr (das Vorjahr steht davor). */
  const aktuell = () => zustand.jahre[zustand.jahre.length - 1];
  const RUHIG = 200; // Ankündigung noch weit weg
  const ANGEKUENDIGT = 14; // Wechseltag in 15–21 Tagen
  const WECHSELT = -9; // Wechseltag vor 2–8 Tagen, Aufnahme läuft noch

  const LEITUNG_RECHTE: GruppenRechte = {
    ...KEINE_GRUPPENRECHTE,
    rolleAendern: true,
    statusAendern: true,
  };
  const zustand: {
    jahre: ReturnType<typeof ferien>;
    tim: string | null;
    rechte: Map<number, GruppenRechte>;
  } = { jahre: [], tim: null, rechte: new Map() };

  /** Die Wechsel-Gruppe so, wie das nachgebaute ChurchTools (`cm.m`) sie gerade hat. */
  const daten = (): KjDaten => {
    const j = aktuell();
    const kind = (personId: number, name: string, status: 'active' | 'to_delete') => ({
      personId,
      name,
      leitung: false,
      status,
      statusGeaendert: personId === TIM ? zustand.tim : null,
    });
    const drin = (id: number, name: string) => {
      const m = cm.m.get(id);
      return m ? [kind(id, name, m.status as 'active' | 'to_delete')] : [];
    };
    return {
      gruppen: new Map([
        [
          FISCHE,
          {
            art: 'sichtbar',
            mitglieder: [
              {
                personId: 5,
                name: 'Jana Kiefer',
                leitung: true,
                status: 'active',
                statusGeaendert: null,
              },
              kind(LEA, 'Lea Birke', 'active'),
              kind(TIM, 'Tim Eiche', 'active'),
            ],
          },
        ],
        [JUNGSCHAR, { art: 'sichtbar', mitglieder: [] }],
        [
          WECHSEL,
          { art: 'sichtbar', mitglieder: [...drin(LEA, 'Lea Birke'), ...drin(TIM, 'Tim Eiche')] },
        ],
      ]),
      geburtstage: new Map([
        [LEA, `${j.jahr - 10}-09-30`], // am Stichtag 10 → wechselt
        [TIM, `${j.jahr - 11}-01-01`],
      ]),
    };
  };

  const original = { aendern: cm.zugriff.aendern, nichtUebernommen: cm.zugriff.nichtUebernommen };
  beforeEach(() => {
    zustand.jahre = ferien(RUHIG);
    zustand.tim = null;
    zustand.rechte = new Map();
    einrichtungLaden.mockResolvedValue({ art: 'da', einrichtung: EINRICHTUNG });
    ferienLaden.mockReset();
    ferienLaden.mockImplementation(() =>
      Promise.resolve({ art: 'da', jahre: zustand.jahre, ferien: [] }),
    );
    kjLaden.mockReset();
    kjLaden.mockImplementation(() =>
      Promise.resolve({ art: 'da', daten: daten(), rechte: zustand.rechte }),
    );
    vi.mocked(ladeTeilnehmerRolle).mockReset();
    vi.mocked(ladeTeilnehmerRolle).mockResolvedValue(45);
    // Wie in ChurchTools: Das Nachlesen, das nicht stimmt, ist ein `NichtUebernommen` (502 mit eigener Aussage).
    cm.zugriff.nichtUebernommen = (was) => new NichtUebernommen(was);
  });
  afterEach(() => {
    cleanup();
    cm.zugriff.aendern = original.aendern;
    cm.zugriff.nichtUebernommen = original.nichtUebernommen;
  });

  const leitung = () => start({ rechte: rechte(), geleitet: [FISCHE] });
  /** Das Fenster eines Kindes öffnen – als Leitung (eine Stufe, gleich die Gruppe) oder als Admin (über die Kachel). */
  const kindOeffnen = async (name: string, admin = false) => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
    if (admin) fireEvent.click(await screen.findByRole('button', { name: /^Fische/ }));
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
    return within(await screen.findByRole('dialog', { name }));
  };
  const schalter = (f: ReturnType<typeof within>) =>
    f.getByRole('button', { name: 'Bleibt noch ein Jahr in Fische' });
  const lea = () => cm.m.set(LEA, { rolleId: 45, status: 'active', ende: null });
  const tim = (geaendert: string | null) => {
    cm.m.set(TIM, { rolleId: 45, status: 'to_delete', ende: null });
    zustand.tim = geaendert;
  };

  it('Leitung nach der Ankündigung: setzt die Ausnahme (nur der Status), liest neu, „Rückgängig“ steht im Fenster', async () => {
    zustand.jahre = ferien(ANGEKUENDIGT);
    zustand.rechte = new Map([[WECHSEL, LEITUNG_RECHTE]]);
    laden.mockResolvedValue(leitung());
    lea();
    const f = await kindOeffnen('Lea Birke');
    expect(schalter(f).getAttribute('aria-pressed')).toBe('false');
    const ladungen = kjLaden.mock.calls.length;

    fireEvent.click(schalter(f));
    expect(await f.findByText(/Ausnahme eingetragen/)).toBeTruthy();
    expect(cm.log).toEqual(['aendern 60 {"groupMemberStatus":"to_delete"}']);
    expect(cm.m.get(LEA)?.status).toBe('to_delete');
    // neu gelesen (eine Quelle), das Fenster blieb offen und zeigt den neuen Stand
    expect(kjLaden.mock.calls.length).toBeGreaterThan(ladungen);
    await vi.waitFor(() => expect(schalter(f).getAttribute('aria-pressed')).toBe('true'));
    expect(f.getByText('bleibt noch ein Jahr (Ausnahme)')).toBeTruthy();

    fireEvent.click(f.getByRole('button', { name: 'Rückgängig' }));
    await vi.waitFor(() => expect(cm.m.get(LEA)?.status).toBe('active'));
    await vi.waitFor(() => expect(schalter(f).getAttribute('aria-pressed')).toBe('false'));
    expect(f.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Lea Birke' })).toBeTruthy();
  });

  it('Ausnahme aufheben (Status wieder aktiv) und wieder zurück', async () => {
    zustand.jahre = ferien(ANGEKUENDIGT);
    zustand.rechte = new Map([[WECHSEL, LEITUNG_RECHTE]]);
    laden.mockResolvedValue(leitung());
    tim(null);
    const f = await kindOeffnen('Tim Eiche');
    expect(schalter(f).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(schalter(f));
    expect(await f.findByText(/Ausnahme aufgehoben/)).toBeTruthy();
    expect(cm.log).toEqual(['aendern 61 {"groupMemberStatus":"active"}']);
    expect(cm.m.get(TIM)?.status).toBe('active');
    fireEvent.click(f.getByRole('button', { name: 'Rückgängig' }));
    await vi.waitFor(() => expect(cm.m.get(TIM)?.status).toBe('to_delete'));
  });

  it('Leitung vor der Ankündigung: Hinweis mit dem Tag statt Schalter, nichts geschrieben', async () => {
    zustand.rechte = new Map([[WECHSEL, LEITUNG_RECHTE]]);
    laden.mockResolvedValue(leitung());
    const f = await kindOeffnen('Lea Birke');
    expect(
      f.getByText(`Eine Ausnahme kannst du ab dem ${tagPunkt(aktuell().ankuendigung)} eintragen.`),
    ).toBeTruthy();
    expect(f.queryByRole('button', { name: /Bleibt noch ein Jahr/ })).toBeNull();
    expect(cm.log).toEqual([]);
  });

  it('Admin vor der Ankündigung: nimmt das Kind gleich als „zu löschen“ auf (Teilnehmer-Rolle) – Rückgängig trägt aus', async () => {
    const f = await kindOeffnen('Lea Birke', true);
    expect(cm.m.has(LEA)).toBe(false);
    fireEvent.click(schalter(f));
    expect(await f.findByText(/Ausnahme eingetragen/)).toBeTruthy();
    expect(cm.log).toEqual(['anlegen 60 {"groupTypeRoleId":45,"groupMemberStatus":"to_delete"}']);
    expect(vi.mocked(ladeTeilnehmerRolle)).toHaveBeenCalledWith(WECHSEL);
    expect(cm.m.get(LEA)).toEqual({ rolleId: 45, status: 'to_delete', ende: null });
    fireEvent.click(f.getByRole('button', { name: 'Rückgängig' }));
    await vi.waitFor(() => expect(cm.m.has(LEA)).toBe(false));
    expect(cm.log.at(-1)).toBe('entfernen 60');
  });

  it('nach dem Wechseltag kein Schalter mehr – auch für Admins; kurzer Hinweis', async () => {
    zustand.jahre = ferien(WECHSELT);
    lea();
    const f = await kindOeffnen('Lea Birke', true);
    expect(f.queryByRole('button', { name: /Bleibt noch ein Jahr/ })).toBeNull();
    expect(f.getByText(/käme jetzt zu spät/)).toBeTruthy();
  });

  it('Recht fehlt bzw. nicht lesbar: Hinweis statt Schalter', async () => {
    zustand.jahre = ferien(ANGEKUENDIGT);
    laden.mockResolvedValue(leitung());
    lea();
    zustand.rechte = new Map([[WECHSEL, KEINE_GRUPPENRECHTE]]);
    const f = await kindOeffnen('Lea Birke');
    expect(f.getByText(/fehlt dir in ChurchTools das Recht/)).toBeTruthy();
    expect(f.queryByRole('button', { name: /Bleibt noch ein Jahr/ })).toBeNull();
    cleanup();
    zustand.rechte = new Map(); // Rechte ließen sich nicht lesen – Listen stehen trotzdem
    const g = await kindOeffnen('Lea Birke');
    expect(g.getByText(/gerade nicht lesbar/)).toBeTruthy();
    expect(g.queryByRole('button', { name: /Bleibt noch ein Jahr/ })).toBeNull();
  });

  describe('Fehler: nichts geht verloren', () => {
    beforeEach(() => {
      zustand.jahre = ferien(ANGEKUENDIGT);
      zustand.rechte = new Map([[WECHSEL, LEITUNG_RECHTE]]);
      laden.mockResolvedValue(leitung());
      lea();
    });

    it('vorübergehend (503): „Gerade nicht gespeichert“, Zustand bleibt, kein „Rückgängig“, kein Wiederholen', async () => {
      const spy = vi.spyOn(cm.zugriff, 'aendern').mockRejectedValue(new ApiError(503, 'x'));
      const f = await kindOeffnen('Lea Birke');
      const ladungen = kjLaden.mock.calls.length;
      fireEvent.click(schalter(f));
      expect((await f.findByRole('alert')).textContent).toMatch(/^Gerade nicht gespeichert\./);
      // auch nach dem Fehler wird neu gelesen: Was ChurchTools jetzt hat, soll dastehen
      await vi.waitFor(() => expect(kjLaden.mock.calls.length).toBeGreaterThan(ladungen));
      expect(cm.m.get(LEA)?.status).toBe('active');
      expect(schalter(f).getAttribute('aria-pressed')).toBe('false');
      expect(f.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
      await vi.waitFor(() => expect((schalter(f) as HTMLButtonElement).disabled).toBe(false));
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('403: die Meldung von ChurchTools steht im Fenster, nichts verändert', async () => {
      vi.spyOn(cm.zugriff, 'aendern').mockRejectedValue(
        new ApiError(403, 'Du darfst die Mitglieder dieser Gruppe in ChurchTools nicht so ändern.'),
      );
      const f = await kindOeffnen('Lea Birke');
      fireEvent.click(schalter(f));
      expect((await f.findByRole('alert')).textContent).toMatch(/nicht so ändern/);
      expect(cm.m.get(LEA)?.status).toBe('active');
    });

    it('nicht übernommen (2xx, aber das Nachlesen stimmt nicht): genau diese Aussage', async () => {
      vi.spyOn(cm.zugriff, 'aendern').mockResolvedValue(undefined);
      const f = await kindOeffnen('Lea Birke');
      fireEvent.click(schalter(f));
      expect((await f.findByRole('alert')).textContent).toBe(
        'ChurchTools hat die Ausnahme nicht übernommen. Bitte noch einmal versuchen.',
      );
      expect(f.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
    });

    it('abgemeldet (401) → wie überall auf der Seite', async () => {
      vi.spyOn(cm.zugriff, 'aendern').mockRejectedValue(new ApiError(401, 'x'));
      const f = await kindOeffnen('Lea Birke');
      fireEvent.click(schalter(f));
      expect(await screen.findByText(/nicht mehr angemeldet/)).toBeTruthy();
      // die ganze Seite ist abgemeldet – das Fenster steht nicht mit einer eigenen Fehlerzeile weiter da
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('Neu laden scheitert nach dem Speichern: gesagt, das Fenster bleibt mit „Rückgängig“', async () => {
      const f = await kindOeffnen('Lea Birke');
      kjLaden.mockResolvedValue({ art: 'fehler' });
      fireEvent.click(schalter(f));
      expect(await f.findByRole('alert')).toBeTruthy();
      expect(f.getByRole('alert').textContent).toMatch(/Gespeichert – aber/);
      expect(cm.m.get(LEA)?.status).toBe('to_delete');
      expect(f.getByRole('button', { name: 'Rückgängig' })).toBeTruthy();
    });

    it('der Schalter ist gesperrt, solange geschrieben wird', async () => {
      let frei: () => void = () => undefined;
      const tor = new Promise<void>((r) => (frei = r));
      vi.spyOn(cm.zugriff, 'aendern').mockImplementationOnce((...a) =>
        tor.then(() => original.aendern(...a)),
      );
      const f = await kindOeffnen('Lea Birke');
      fireEvent.click(schalter(f));
      await vi.waitFor(() => expect((schalter(f) as HTMLButtonElement).disabled).toBe(true));
      frei();
      expect(await f.findByText(/Ausnahme eingetragen/)).toBeTruthy();
      await vi.waitFor(() => expect((schalter(f) as HTMLButtonElement).disabled).toBe(false));
    });

    it('Admin: die Teilnehmer-Rolle fehlt → Meldung, nichts geschrieben', async () => {
      cm.m.delete(LEA);
      zustand.jahre = ferien(RUHIG);
      laden.mockResolvedValue(start());
      vi.mocked(ladeTeilnehmerRolle).mockRejectedValue(
        new ApiError(404, 'Die Wechsel-Gruppe hat in ChurchTools keine Teilnehmer-Rolle.'),
      );
      const f = await kindOeffnen('Lea Birke', true);
      fireEvent.click(schalter(f));
      expect((await f.findByRole('alert')).textContent).toMatch(/keine Teilnehmer-Rolle/);
      expect(cm.log).toEqual([]);
    });
  });

  describe('Ausnahme vom letzten Jahr', () => {
    const vorVorjahresWechseltag = () => `${plusTage(zustand.jahre[0].wechseltag, -3)}T10:00:00Z`;
    const vorAnkuendigung = () => `${plusTage(aktuell().ankuendigung, -5)}T10:00:00Z`;
    beforeEach(() => {
      zustand.jahre = ferien(ANGEKUENDIGT);
      zustand.rechte = new Map([[WECHSEL, LEITUNG_RECHTE]]);
      laden.mockResolvedValue(leitung());
    });

    it('vor dem Wechseltag des Vorjahres gesetzt: gelber Chip, Hinweis, Satz im Fenster', async () => {
      tim(vorVorjahresWechseltag());
      render(<App />);
      fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
      await screen.findByRole('heading', { name: 'Fische' });
      expect(screen.getAllByText('Ausnahme vom letzten Jahr').length).toBe(1); // der Chip
      expect(screen.getByText(/Ausnahme vom letzten Jahr:/)).toBeTruthy(); // der Hinweis
      expect(screen.queryByText('bleibt noch ein Jahr')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /Tim Eiche/ }));
      const f = within(await screen.findByRole('dialog', { name: 'Tim Eiche' }));
      expect(
        f.getByText(/^Diese Ausnahme gilt seit letztem Jahr\. Hebst du sie auf, wechselt Tim am /),
      ).toBeTruthy();
    });

    it('dieses Jahr schon vor der Ankündigung gesetzt (Bereichsleitung): normale Ausnahme, kein gelb', async () => {
      tim(vorAnkuendigung());
      render(<App />);
      fireEvent.click(await screen.findByRole('button', { name: 'Kinder & Jugend' }));
      await screen.findByRole('heading', { name: 'Fische' });
      expect(screen.getByText('bleibt noch ein Jahr')).toBeTruthy();
      expect(screen.queryByText(/Ausnahme vom letzten Jahr/)).toBeNull();
    });
  });
});

describe('O10-3: „Gruppen unter mehreren Obergruppen“ im Reiter Hinweise', () => {
  // Stream (12): unter Technik (7, unter Gottesdienst 10) UND Café (47). Infos (34): unter Gottesdienst (10) UND Café (47).
  const ELTERN_DREI = elternAus([
    { groupId: 10, children: [7, 34] },
    { groupId: 7, children: [12] },
    { groupId: 47, children: [12, 34] },
  ]);
  const OBER_STREAM = [7, 47];
  const OBER_INFOS = [10, 47];
  const ueberschrift = (n: number) =>
    n === 1 ? '1 Gruppe unter mehreren Obergruppen' : `${n} Gruppen unter mehreren Obergruppen`;

  /** Ein nachgebauter Speicher von ChurchTools: Version, Konflikt – und Pannen, die ein Test auslöst. */
  const gw: {
    server: Versioniert<Gewolltes> | null;
    /** Kaputter Inhalt statt eines lesbaren (andere Fassung). */
    kaputt: boolean;
    lesen: { art: 'unlesbar' } | { art: 'fehler'; grund: SpeicherGrund } | null;
    panne: SpeicherGrund | null;
    /** Läuft vor dem nächsten Speichern (ein anderer war schneller). */
    vorSpeichern: (() => void) | null;
    aufschub: Promise<void> | null;
    gespeichert: number;
  } = {
    server: null,
    kaputt: false,
    lesen: null,
    panne: null,
    vorSpeichern: null,
    aufschub: null,
    gespeichert: 0,
  };
  const stand = (version: number, inhalt: Gewolltes, name = 'Bea'): Versioniert<Gewolltes> => ({
    version,
    zeit: `2026-12-03T10:0${version}:00Z`,
    von: { personId: 2, name },
    inhalt,
  });
  const fakeSpeichern =
    (von: { personId: number; name: string }): GewolltSpeichern =>
    async (inhalt, erwartet) => {
      if (gw.aufschub) await gw.aufschub;
      gw.vorSpeichern?.();
      gw.vorSpeichern = null;
      if (gw.panne) return { ok: false, grund: gw.panne };
      if ((gw.server?.version ?? null) !== erwartet) {
        return { ok: false, grund: 'konflikt', jetzt: gw.server };
      }
      gw.server = { ...stand((gw.server?.version ?? 0) + 1, inhalt), von };
      gw.gespeichert++;
      return { ok: true, daten: gw.server };
    };

  beforeEach(() => {
    Object.assign(gw, {
      server: null,
      kaputt: false,
      lesen: null,
      panne: null,
      vorSpeichern: null,
      aufschub: null,
      gespeichert: 0,
    });
    laden.mockResolvedValue(start({ baum: baumAus(GRUPPEN, ELTERN_DREI), eltern: ELTERN_DREI }));
    gewolltLaden.mockImplementation(
      async () => gw.lesen ?? (gw.server ? { art: 'da', daten: gw.server } : { art: 'keine' }),
    );
    gewolltAendern.mockImplementation((alt, aendern, von) =>
      aendereGewollt(alt, aendern, fakeSpeichern(von)),
    );
  });

  /** Leitung von Stream und Infos: sonst sind nur diese Hinweise da (die anderen brauchen lesbare Mitglieder). */
  const nurDieseGruppen = () => {
    mitgliederLaden.mockResolvedValue({ ...MITGLIEDER, je: new Map(), personen: new Map() });
    laden.mockResolvedValue(
      start({
        baum: baumAus(GRUPPEN, ELTERN_DREI),
        eltern: ELTERN_DREI,
        rechte: rechte(),
        geleitet: [12, 34],
      }),
    );
  };
  const hinweiseOeffnen = async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Hinweise' }));
    await screen.findAllByRole('heading', { level: 3 });
  };
  const karte = () => screen.queryByRole('region', { name: /unter mehreren Obergruppen$/ });
  const haken = (name: string) =>
    screen.getByRole<HTMLInputElement>('checkbox', { name: `„${name}“ ist gewollt` });
  const leise = () => screen.queryByRole('button', { name: /als gewollt markiert$/ });
  const inhaltDer = (v: Versioniert<Gewolltes> | null) => v?.inhalt.gruppen.map((x) => x.gruppeId);

  it('Karte: je Gruppe eine Zeile mit allen Wegen und einem Haken – der Name öffnet das Gruppenfenster', async () => {
    await hinweiseOeffnen();
    const k = within(screen.getByRole('region', { name: ueberschrift(2) }));
    expect(
      k.getByText('Gewollt? Dann abhaken. Sonst in ChurchTools eine Obergruppe entfernen.'),
    ).toBeTruthy();
    expect(k.getByText('unter Gottesdienst › Technik · Café')).toBeTruthy();
    expect(k.getByText('unter Gottesdienst · Café')).toBeTruthy();
    expect(haken('Stream').checked).toBe(false);
    expect(haken('Stream').disabled).toBe(false);
    fireEvent.click(k.getByRole('button', { name: 'Stream' }));
    expect(screen.getByRole('dialog', { name: 'Stream' })).toBeTruthy();
  });

  it('Abhaken: gespeichert für alle (mit Obergruppen und Person), die Karte schrumpft – und bleibt dieselbe, der Fokus bleibt', async () => {
    await hinweiseOeffnen();
    const vorher = screen.getByRole('region', { name: ueberschrift(2) });
    haken('Stream').focus();
    fireEvent.click(haken('Stream'));
    await screen.findByRole('region', { name: ueberschrift(1) });
    expect(screen.getByRole('region', { name: ueberschrift(1) })).toBe(vorher); // fester Schlüssel: nicht neu montiert
    expect(gw.server?.inhalt).toEqual({ gruppen: [{ gruppeId: 12, obergruppen: OBER_STREAM }] });
    expect(gw.server?.von).toEqual({ personId: 1, name: 'Alwin' });
    expect(screen.queryByRole('checkbox', { name: '„Stream“ ist gewollt' })).toBeNull();
    expect(
      (await screen.findByRole('button', { name: '1 Gruppe als gewollt markiert' })).getAttribute(
        'aria-expanded',
      ),
    ).toBe('false');
  });

  it('Abgehaktes bleibt erreichbar: aufklappen, Haken zurücknehmen – die Gruppe ist wieder in der Karte', async () => {
    gw.server = stand(3, gewolltSetzen(null, 12, OBER_STREAM));
    await hinweiseOeffnen();
    expect(screen.getByRole('region', { name: ueberschrift(1) })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: '1 Gruppe als gewollt markiert' }));
    expect(haken('Stream').checked).toBe(true);
    fireEvent.click(haken('Stream'));
    await screen.findByRole('region', { name: ueberschrift(2) });
    expect(gw.server?.inhalt.gruppen).toEqual([]);
    expect(gw.server?.version).toBe(4);
    expect(leise()).toBeNull();
  });

  it('alles abgehakt: „Keine Hinweise“ UND die leise Zeile zum Zurücknehmen', async () => {
    nurDieseGruppen();
    gw.server = stand(3, gewolltSetzen(gewolltSetzen(null, 12, OBER_STREAM), 34, OBER_INFOS));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Hinweise' }));
    expect(await screen.findByText('Keine Hinweise in deinem Bereich.')).toBeTruthy();
    expect(karte()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '2 Gruppen als gewollt markiert' }));
    expect(haken('Stream').checked).toBe(true);
    expect(haken('Infos').checked).toBe(true);
  });

  it('hängt die Gruppe inzwischen anders (andere Obergruppen), taucht sie wieder auf', async () => {
    gw.server = stand(3, gewolltSetzen(null, 12, [7])); // damals nur unter Technik
    await hinweiseOeffnen();
    expect(screen.getByRole('region', { name: ueberschrift(2) })).toBeTruthy();
    expect(haken('Stream').checked).toBe(false);
    expect(leise()).toBeNull();
    // Ein neuer Haken ERSETZT den veralteten Eintrag, statt einen zweiten anzulegen.
    fireEvent.click(haken('Stream'));
    await screen.findByRole('region', { name: ueberschrift(1) });
    expect(gw.server?.inhalt.gruppen).toEqual([{ gruppeId: 12, obergruppen: OBER_STREAM }]);
  });

  describe('Lesen', () => {
    it('noch nie gespeichert (keine Kategorie): nichts abgehakt, Haken bedienbar', async () => {
      await hinweiseOeffnen();
      expect(haken('Stream').disabled).toBe(false);
      expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).toBeNull();
    });

    it('nicht lesbar: alles zeigen, Haken gesperrt, „Erneut versuchen“ – nichts wird geschrieben', async () => {
      gw.lesen = { art: 'unlesbar' };
      await hinweiseOeffnen();
      expect(haken('Stream').disabled).toBe(true);
      expect(screen.getByText(/ließ sich nicht lesen/)).toBeTruthy();
      fireEvent.click(haken('Stream'));
      expect(gewolltAendern).not.toHaveBeenCalled();
      gw.lesen = null;
      fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
      await vi.waitFor(() => expect(haken('Stream').disabled).toBe(false));
    });

    it('vorübergehender Fehler (auch eine Ausnahme): gesperrt, „Erneut versuchen“ – nicht „nichts abgehakt“', async () => {
      gw.lesen = { art: 'fehler', grund: 'voruebergehend' };
      await hinweiseOeffnen();
      expect(haken('Stream').disabled).toBe(true);
      expect(screen.getByText(/antwortet gerade nicht/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Erneut versuchen' })).toBeTruthy();
      cleanup();
      gewolltLaden.mockRejectedValue(new Error('Netz'));
      await hinweiseOeffnen();
      expect(haken('Stream').disabled).toBe(true);
    });

    it('kein Leserecht: alles zeigen, Haken gesperrt mit kurzem Satz, kein „Erneut versuchen“', async () => {
      gw.lesen = { art: 'fehler', grund: 'kein-recht' };
      await hinweiseOeffnen();
      expect(haken('Stream').disabled).toBe(true);
      expect(
        screen.getByText(
          /Dir fehlt in ChurchTools das Recht, die Kategorie „Geprüfte Hinweise“ zu lesen/,
        ),
      ).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).toBeNull();
    });

    it('abgemeldet beim Lesen: gesperrt, Seite neu laden', async () => {
      gw.lesen = { art: 'fehler', grund: 'abgemeldet' };
      await hinweiseOeffnen();
      expect(haken('Stream').disabled).toBe(true);
      expect(screen.getByText(/nicht mehr bei ChurchTools angemeldet/i)).toBeTruthy();
    });

    it('geladen wird nur, wenn es den Reiter Hinweise gibt', async () => {
      laden.mockResolvedValue(start({ rechte: rechte(), geleitet: [] }));
      render(<App />);
      await screen.findByRole('button', { name: 'Organigramm' }).catch(() => undefined);
      await vi.waitFor(() => expect(laden).toHaveBeenCalled());
      expect(gewolltLaden).not.toHaveBeenCalled();
    });
  });

  describe('Speichern', () => {
    it('kein Recht beim Speichern: klare Meldung, NICHT abgehakt, danach gesperrt', async () => {
      gw.panne = 'kein-recht';
      await hinweiseOeffnen();
      fireEvent.click(haken('Stream'));
      expect(
        await screen.findByText(
          /Abhaken dürfen Leitungen, denen in ChurchTools die Kategorie „Geprüfte Hinweise“ zum Bearbeiten freigegeben ist/,
        ),
      ).toBeTruthy();
      expect(haken('Stream').checked).toBe(false);
      expect(haken('Stream').disabled).toBe(true);
      expect(screen.getByRole('region', { name: ueberschrift(2) })).toBeTruthy();
    });

    it('abgemeldet beim Speichern: Meldung, nicht abgehakt, gesperrt', async () => {
      gw.panne = 'abgemeldet';
      await hinweiseOeffnen();
      fireEvent.click(haken('Stream'));
      expect(await screen.findByText(/nicht mehr bei ChurchTools angemeldet/i)).toBeTruthy();
      expect(haken('Stream').checked).toBe(false);
      expect(haken('Stream').disabled).toBe(true);
    });

    it('vorübergehender Fehler: Meldung, der Haken bleibt NICHT stehen, man kann es noch einmal versuchen', async () => {
      gw.panne = 'voruebergehend';
      await hinweiseOeffnen();
      fireEvent.click(haken('Stream'));
      expect(await screen.findByText(/antwortet gerade nicht – nicht gespeichert/)).toBeTruthy();
      expect(haken('Stream').checked).toBe(false);
      expect(haken('Stream').disabled).toBe(false);
      expect(screen.getByRole('region', { name: ueberschrift(2) })).toBeTruthy();
      gw.panne = null;
      fireEvent.click(haken('Stream'));
      await screen.findByRole('region', { name: ueberschrift(1) });
    });

    it('während des Speicherns sind ALLE Haken gesperrt und keiner steht – danach geht es weiter', async () => {
      let frei!: () => void;
      gw.aufschub = new Promise<void>((r) => (frei = r));
      await hinweiseOeffnen();
      fireEvent.click(haken('Stream'));
      await vi.waitFor(() => expect(haken('Infos').disabled).toBe(true));
      expect(haken('Stream').disabled).toBe(true);
      expect(haken('Stream').checked).toBe(false); // kein optimistischer Haken
      fireEvent.click(haken('Infos')); // ein zweiter Klick tut nichts
      frei();
      await screen.findByRole('region', { name: ueberschrift(1) });
      expect(gewolltAendern).toHaveBeenCalledTimes(1);
      expect(haken('Infos').disabled).toBe(false);
    });

    it('zwei Leitungen haken verschiedene Gruppen ab: beide kommen an (Konflikt → auf den frischen Stand gelegt)', async () => {
      nurDieseGruppen();
      render(<App />);
      fireEvent.click(await screen.findByRole('button', { name: 'Hinweise' }));
      await screen.findByRole('checkbox', { name: '„Stream“ ist gewollt' });
      // Bea war schneller und hat Infos abgehakt – wir haben „noch nichts“ gesehen.
      gw.vorSpeichern = () => (gw.server = stand(5, gewolltSetzen(null, 34, OBER_INFOS)));
      fireEvent.click(haken('Stream'));
      await screen.findByText('Keine Hinweise in deinem Bereich.');
      expect(inhaltDer(gw.server)).toEqual([12, 34]);
      expect(gw.server?.version).toBe(6);
      expect(gw.gespeichert).toBe(1);
      expect(screen.getByRole('button', { name: '2 Gruppen als gewollt markiert' })).toBeTruthy();
    });

    it('zweiter Konflikt: gemeldet, nichts überschrieben, der neue Stand gilt', async () => {
      await hinweiseOeffnen();
      let n = 5;
      gewolltAendern.mockImplementation((alt, aendern) =>
        aendereGewollt(alt, aendern, async () => ({
          ok: false,
          grund: 'konflikt',
          jetzt: stand(n++, gewolltSetzen(null, 34, OBER_INFOS)),
        })),
      );
      fireEvent.click(haken('Stream'));
      expect(
        await screen.findByText(/Bea hat gerade ebenfalls geändert – nichts überschrieben/),
      ).toBeTruthy();
      // Was dasteht (Infos abgehakt) gilt jetzt; Stream ist NICHT abgehakt.
      expect(screen.getByRole('region', { name: ueberschrift(1) })).toBeTruthy();
      expect(haken('Stream').checked).toBe(false);
      expect(haken('Stream').disabled).toBe(false);
    });

    it('Konflikt, und was dasteht ist unlesbar: nichts geschrieben, gesperrt mit „Erneut versuchen“', async () => {
      await hinweiseOeffnen();
      gw.vorSpeichern = () =>
        (gw.server = {
          ...stand(5, { gruppen: [] }),
          inhalt: { gruppen: 'x' } as unknown as Gewolltes,
        });
      fireEvent.click(haken('Stream'));
      expect(await screen.findAllByText(/ließ sich nicht lesen/)).not.toHaveLength(0);
      expect(gw.gespeichert).toBe(0);
      expect(haken('Stream').disabled).toBe(true);
      expect(screen.getByRole('button', { name: 'Erneut versuchen' })).toBeTruthy();
    });
  });

  it('Leitung eines Bereichs: nur Gruppen im eigenen Bereich – Karte, Zeile und leise Zeile', async () => {
    laden.mockResolvedValue(
      start({
        baum: baumAus(GRUPPEN, ELTERN_DREI),
        eltern: ELTERN_DREI,
        rechte: rechte(),
        geleitet: [7],
      }),
    );
    gw.server = stand(3, gewolltSetzen(null, 34, OBER_INFOS)); // Infos liegt außerhalb von Technik
    await hinweiseOeffnen();
    expect(screen.getByRole('region', { name: ueberschrift(1) })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: '„Stream“ ist gewollt' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: '„Infos“ ist gewollt' })).toBeNull();
    expect(leise()).toBeNull(); // Infos ist abgehakt, aber nicht im Bereich
  });

  it('Gruppenfenster und Karte schreiben den Weg gleich', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    await hinweiseOeffnen();
    fireEvent.click(
      within(screen.getByRole('region', { name: ueberschrift(2) })).getByRole('button', {
        name: 'Stream',
      }),
    );
    const d = within(screen.getByRole('dialog', { name: 'Stream' }));
    expect(d.getByText('Gottesdienst › Technik')).toBeTruthy();
    expect(screen.getByText('unter Gottesdienst › Technik · Café')).toBeTruthy();
  });
});

describe('O10-4: Obergruppen, die man nicht sehen darf (#1263)', () => {
  // Gruppe 900 steht nur in der Hierarchie, nicht in `/groups`: Hauskreis Nord (80) und Süd (81) hängen darunter. Dazu
  // hängt eine zweite unsichtbare Gruppe (901) unter Gottesdienst (10) und trägt „Gast“ (82). Den Baum baut `baumAus` –
  // nicht ein handgeschriebener.
  const NAME = 'Gruppe, die du nicht sehen kannst';
  const GRUPPEN_U = [...GRUPPEN, g(80, 'Hauskreis Nord'), g(81, 'Hauskreis Süd'), g(82, 'Gast')];
  const ELTERN_U = elternAus([
    { groupId: 10, children: [7, 901] },
    { groupId: 7, children: [12] },
    { groupId: 900, children: [80, 81] },
    { groupId: 901, children: [82] },
  ]);
  const mitUnsichtbaren = () =>
    laden.mockResolvedValue(
      start({ gruppen: GRUPPEN_U, baum: baumAus(GRUPPEN_U, ELTERN_U), eltern: ELTERN_U }),
    );
  const bereit = async () => {
    mitUnsichtbaren();
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
  };
  /** Die grauen Kästen „Gruppe, die du nicht sehen kannst“ auf der Seite. */
  const kaesten = () => [...document.querySelectorAll('[data-verborgen]')];

  it('Karten: eine eigene Karte mit dem Kasten statt zwei einzelner Bereiche – und der Kasten ist kein Knopf', async () => {
    await bereit();
    const karte = within(screen.getByRole('region', { name: NAME }));
    expect(karte.queryByRole('button', { name: NAME })).toBeNull();
    // Beide Hauskreise stehen zusammen darunter und lassen sich öffnen.
    expect(karte.getByRole('button', { name: /^Hauskreis Nord/ })).toBeTruthy();
    expect(karte.getByRole('button', { name: /^Hauskreis Süd/ })).toBeTruthy();
    // Kein eigener Bereich mehr für die Hauskreise.
    expect(screen.queryByRole('region', { name: 'Hauskreis Nord' })).toBeNull();
    // Ein Klick auf den Kasten öffnet nichts.
    fireEvent.click(karte.getByText(NAME));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Karten: der Kasten steht HINTER den echten Bereichen, auch wenn er mehr Gruppen hat (Reihenfolge der Bereiche)', async () => {
    await bereit();
    const regionen = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(regionen.slice(0, 3)).toEqual(['Gottesdienst', 'Café', 'Infos']);
    expect(regionen[3]).toBe(NAME);
  });

  it('Gruppenfenster ohne Recht zum Ändern: „Gehört zu“ nennt die unsichtbare Obergruppe trotzdem – ohne Knöpfe, ohne „Weitere Obergruppe“', async () => {
    laden.mockResolvedValue(
      start({
        gruppen: GRUPPEN_U,
        baum: baumAus(GRUPPEN_U, ELTERN_U),
        eltern: ELTERN_U,
        rechte: rechte(),
      }),
    );
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(screen.getByRole('button', { name: /^Hauskreis Nord/ }));
    const d = within(screen.getByRole('dialog', { name: 'Hauskreis Nord' }));
    expect(d.getByRole('heading', { name: 'Gehört zu' })).toBeTruthy();
    expect(d.getByText(NAME)).toBeTruthy();
    expect(d.queryByRole('button', { name: /Obergruppe|hängen/ })).toBeNull();
  });

  it('Karten: der Kasten unter Gottesdienst (Gruppe 901) steht in dessen Karte – ohne Knopf, mit „Gast“ darunter', async () => {
    await bereit();
    const gd = within(screen.getByRole('region', { name: 'Gottesdienst' }));
    expect(gd.queryByRole('button', { name: NAME })).toBeNull();
    expect(gd.getByText(NAME)).toBeTruthy();
    expect(gd.getByRole('button', { name: /^Gast/ })).toBeTruthy();
    fireEvent.click(gd.getByText(NAME));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Liste: der Kasten ist eine Zeile ohne Knopf, seine Untergruppen darunter sind Knöpfe', async () => {
    localStorage.setItem('organigramm-ansicht', '"liste"');
    await bereit();
    expect(screen.queryByRole('button', { name: NAME })).toBeNull();
    expect(screen.getAllByText(NAME).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getAllByText(NAME)[0]);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hauskreis Nord' }));
    expect(screen.getByRole('dialog', { name: 'Hauskreis Nord' })).toBeTruthy();
  });

  it('Diagramm: der Kasten ist grau und gestrichelt gezeichnet, mit Schloss, ohne Knopf – die Gruppen darunter sind Knöpfe', async () => {
    localStorage.setItem('organigramm-ansicht', '"oben"');
    await bereit();
    const bild = screen.getByRole('group', { name: 'Organigramm' });
    const grau = [...bild.querySelectorAll('g')].filter(
      (x) => x.querySelector(':scope > title')?.textContent === NAME,
    );
    expect(grau.length).toBeGreaterThanOrEqual(1);
    for (const k of grau) {
      expect(k.getAttribute('role')).toBeNull();
      expect(k.className.baseVal).toMatch(/verborgen/);
      expect(k.querySelectorAll('path')).toHaveLength(2); // Schloss: Körper und Bügel
      fireEvent.click(k);
    }
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(bild).getByRole('button', { name: 'Hauskreis Nord' })).toBeTruthy();
  });

  it('„Bereich“: die Hauskreise bleiben wählbar (kein Rückschritt), der Kasten ist keine Wahl', async () => {
    await bereit();
    const optionen = spitzenOptionen('Bereich');
    expect(optionen).toContain('Hauskreis Nord');
    expect(optionen).toContain('Hauskreis Süd');
    expect(optionen).toContain('Gast');
    expect(optionen.some((o) => o.includes(NAME))).toBe(false);
    waehleSpitze('Bereich', 'Hauskreis Süd');
    expect(spitzenName('Bereich')).toBe('Hauskreis Süd');
    expect(spitzenWert('Bereich')).toBe('900/81');
    expect(screen.getByRole('region', { name: 'Hauskreis Süd' })).toBeTruthy();
  });

  it('Gruppenfenster: „Gehört zu“ nennt die unsichtbare Obergruppe grau – ohne Ändern/Lösen, „Weitere Obergruppe“, nicht „eigener Bereich“', async () => {
    await bereit();
    fireEvent.click(screen.getByRole('button', { name: /^Hauskreis Nord/ }));
    const d = within(screen.getByRole('dialog', { name: 'Hauskreis Nord' }));
    expect(d.getByRole('heading', { name: 'Gehört zu' })).toBeTruthy();
    expect(d.getByText(NAME)).toBeTruthy();
    expect(d.queryByRole('button', { name: NAME })).toBeNull();
    expect(d.queryByRole('button', { name: 'Ändern' })).toBeNull();
    expect(d.queryByRole('button', { name: 'Lösen' })).toBeNull();
    expect(d.queryByText(/ist ein eigener Bereich/)).toBeNull();
    expect(d.getByRole('button', { name: '＋ Weitere Obergruppe' })).toBeTruthy();
    expect(d.queryByRole('button', { name: '＋ Unter eine Gruppe hängen' })).toBeNull();
  });

  it('Gruppenfenster: eine Gruppe mit sichtbarer UND unsichtbarer Obergruppe zeigt beide – nur die sichtbare mit Knöpfen', async () => {
    const eltern = elternAus([
      { groupId: 10, children: [7] },
      { groupId: 7, children: [12] },
      { groupId: 900, children: [12] },
    ]);
    laden.mockResolvedValue(start({ baum: baumAus(GRUPPEN, eltern), eltern }));
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    fireEvent.click(screen.getByRole('button', { name: /^Stream/ }));
    const d = within(screen.getByRole('dialog', { name: 'Stream' }));
    expect(d.getByText(NAME)).toBeTruthy();
    expect(d.getByRole('button', { name: 'Technik' })).toBeTruthy();
    expect(d.getAllByRole('button', { name: 'Ändern' })).toHaveLength(1);
    expect(d.getAllByRole('button', { name: 'Lösen' })).toHaveLength(1);
  });

  it('Gruppenfenster: der Kasten unter der Gruppe steht unter „Untergruppen“ – grau, ohne Knopf', async () => {
    await bereit();
    fireEvent.click(screen.getByRole('button', { name: /^Gottesdienst/ }));
    const d = within(screen.getByRole('dialog', { name: 'Gottesdienst' }));
    expect(d.getByRole('heading', { name: 'Untergruppen' })).toBeTruthy();
    expect(d.getByText(NAME)).toBeTruthy();
    expect(d.queryByRole('button', { name: NAME })).toBeNull();
  });

  it('Gegenprobe: ohne unsichtbare Obergruppen gibt es keinen Kasten, und „eigener Bereich“ gilt wie bisher', async () => {
    render(<App />);
    await screen.findByRole('button', { name: 'Präsentieren' });
    expect(kaesten()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /^Café/ }));
    const d = within(screen.getByRole('dialog', { name: 'Café' }));
    expect(d.getByText(/ist ein eigener Bereich/)).toBeTruthy();
    expect(d.getByRole('button', { name: '＋ Unter eine Gruppe hängen' })).toBeTruthy();
  });

  it('Suche: der Kasten ist nie Treffer – auch nicht bei „gruppe“ –, bleibt aber als blasser Weg stehen', async () => {
    await bereit();
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe oder Person suchen' }));
    const suche = screen.getByRole('searchbox', { name: 'Gruppe oder Person suchen' });
    fireEvent.change(suche, { target: { value: 'sehen' } });
    expect(screen.getByText('Nichts gefunden für „sehen“.')).toBeTruthy();
    fireEvent.change(suche, { target: { value: 'süd' } });
    const karte = within(screen.getByRole('region', { name: NAME }));
    expect(karte.getByRole('button', { name: /^Hauskreis Süd/ }).className).toMatch(/treffer/);
    expect(karte.queryByRole('button', { name: /^Hauskreis Nord/ })).toBeNull();
    // Der Kasten steht blass als Weg, nicht als Treffer.
    expect(karte.getByText(NAME).closest('[data-stelle]')!.className).toMatch(/weg/);
  });

  it('Einstellungen: der Kasten hat kein Häkchen zum Ausblenden – seine Untergruppen schon', async () => {
    await bereit();
    fireEvent.click(screen.getByRole('button', { name: 'Einstellungen' }));
    const d = within(screen.getByRole('dialog', { name: 'Was das Organigramm zeigt' }));
    expect(d.getAllByText(NAME).length).toBeGreaterThanOrEqual(1);
    expect(d.queryByRole('checkbox', { name: new RegExp(NAME) })).toBeNull();
    expect(d.getByRole('checkbox', { name: /Hauskreis Nord/ })).toBeTruthy();
  });

  it('Typ-Filter leert den Kasten: sind beide Hauskreise für alle ausgeblendet, verschwindet auch er', async () => {
    const GRUPPEN_T = GRUPPEN_U.map((x) => (x.id === 80 || x.id === 81 ? { ...x, typId: 9 } : x));
    laden.mockResolvedValue(
      start({ gruppen: GRUPPEN_T, baum: baumAus(GRUPPEN_T, ELTERN_U), eltern: ELTERN_U }),
    );
    render(<App />);
    await screen.findByRole('region', { name: NAME });
    await typFuerAlleUmschalten(/^Verteiler/);
    expect(screen.queryByRole('region', { name: NAME })).toBeNull();
    expect(screen.queryByText(NAME, { selector: '[data-verborgen]' })).toBeTruthy(); // der Kasten unter Gottesdienst
  });

  describe('Präsentation', () => {
    const oeffnen = async () => {
      await bereit();
      const knopf = screen.getByRole('button', { name: /Präsentieren/ });
      await vi.waitFor(() => expect((knopf as HTMLButtonElement).disabled).toBe(false));
      fireEvent.click(knopf);
      return screen.findByRole('dialog', { name: 'Präsentation' });
    };

    it('Übersicht: der Kasten steht ZULETZT, ist kein Knopf, hat ein Schloss und keine Leitung; „Weiter“ führt zu seiner Seite mit den Hauskreisen als Spalten', async () => {
      const d = await oeffnen();
      // Hinter den echten Bereichen – obwohl er mit 2 Gruppen größer ist als Café (0) und Infos (0).
      expect(
        within(d)
          .getAllByRole('heading', { level: 2 })
          .map((h) => h.textContent),
      ).toEqual(['Gottesdienst', 'Café', 'Infos', NAME]);
      const h2 = within(d).getByRole('heading', { name: NAME });
      expect(h2.closest('button')).toBeNull();
      const kachel = h2.closest<HTMLElement>('[data-verborgen]')!;
      expect(kachel.querySelector('svg')).not.toBeNull(); // das Schloss
      expect(within(kachel).queryByText('Leitung')).toBeNull();
      expect(within(kachel).getByText('2 Gruppen')).toBeTruthy(); // nur die Zahl, keine Aussage über Personen
      fireEvent.click(kachel);
      expect(within(d).queryByRole('heading', { level: 1, name: NAME })).toBeNull();
      for (let i = 0; i < 4; i++)
        fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
      expect(within(d).getByRole('heading', { level: 1, name: NAME })).toBeTruthy();
      expect(within(d).queryByText(/von \d/)).toBeNull(); // „4 von 3“ gibt es nicht
      expect(within(d).getByRole('region', { name: 'Hauskreis Nord' })).toBeTruthy();
      expect(within(d).getByRole('region', { name: 'Hauskreis Süd' })).toBeTruthy();
    });

    it('die Zahl der Gruppen zählt den Kasten unter Gottesdienst als Untergruppe, die Personen nur die echten', async () => {
      const d = await oeffnen();
      // 3 Bereiche: Gottesdienst, Café und Infos – der Kasten (900) ist keiner (Alwin 29.12.2026).
      expect(within(d).getByText(/^3 Bereiche/)).toBeTruthy();
      fireEvent.click(within(d).getByRole('button', { name: 'Weiter ›' }));
      expect(within(d).getByText('1 von 3 · Gottesdienst')).toBeTruthy();
    });
  });
});

// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  breiteSpaltenUmschalten,
  mehrEintrag,
  oeffneFilter,
  zeitraumDazu,
} from './mehrMenue.testutil';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { diensteAus } from '@shared/ct/dienste';
import { planAus, type Plan } from '@shared/dienstplan/plan';
import type { Fehlermeldung } from '@ui/ct/fehlerMeldung';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { Entwurf, EntwurfEingabe, EntwurfErgebnis } from '@shared/dienstplan/entwuerfe';
import type { SendeErgebnis } from '@shared/dienstplan/senden';
import type { TerminStand } from './terminStand';
import type { EntwuerfeDaten, EntwurfAnschluss, Schublade } from './ladeEntwuerfe';
import { ALWIN, TECHNIK, daten, entwurf, gesendet, nachgebaut } from './entwurfAnschluss.testutil';
import { Planen } from './Planen';
import { keineRegel } from './zielLage.testutil';
import type { TermineZustand } from './Termine';
import { ladeWerKann } from './ladeWerKann';
import type { AntwortenLader } from './ladeAntworten';
import { antwortBereinigt } from '@shared/dienstplan/verfuegbarkeit';

vi.mock('./ladeWerKann', () => ({ ladeWerKann: vi.fn(), vergissWerKann: vi.fn() }));

const DIENSTE = diensteAus([
  { id: 1, name: 'Predigt', serviceGroupId: 1 },
  { id: 6, name: 'Ton', serviceGroupId: 3 },
  { id: 7, name: 'Licht', serviceGroupId: 3 },
]);
const GRUPPEN = [
  { id: 1, name: 'Programm', fuerAlle: false },
  { id: 3, name: 'Technik', fuerAlle: false },
];

const ROH = [
  {
    id: 10,
    name: 'Gottesdienst',
    startDate: '2026-10-18T08:00:00Z',
    endDate: '2026-10-18T09:30:00Z',
    eventServices: [
      { serviceId: 6, personId: 5, name: 'Anna Test', isAccepted: true },
      { serviceId: 7, personId: null, name: null },
      { serviceId: 1, personId: null, name: 'Gastprediger', isAccepted: true },
    ],
  },
  {
    id: 11,
    name: 'Gebetsabend',
    startDate: '2026-10-21T17:00:00Z',
    endDate: '2026-10-21T18:30:00Z',
    isCanceled: true,
    eventServices: [{ serviceId: 6, personId: -2, name: 'Echter Name', isAccepted: false }],
  },
] as RohTermin[];

// Technik plant man, Programm nicht.
const PLAN = planAus(ROH, {
  ichId: 1,
  dienste: DIENSTE,
  dienstgruppen: GRUPPEN,
  zeitzone: 'Europe/Berlin',
  planbar: (d) => d.dienstgruppeId === 3,
  ganzSichtbar: () => true,
});

/** Was jeder Aufruf braucht: „ab heute“ ist ausgeschöpft, ein gewählter Zeitraum lädt nie fertig. */
const ZUSATZ = {
  mehrMoeglich: false,
  ladeZeitraum: () => new Promise<never>(() => {}),
  heute: '2026-10-14',
};

function zeige(handy = false, onTermin?: (id: number) => void) {
  const onMehr = vi.fn();
  render(
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
      handy={handy}
      onNochmal={() => {}}
      onMehr={onMehr}
      onTermin={onTermin}
      {...ZUSATZ}
    />,
  );
  return { onMehr };
}

const tabelle = () => within(screen.getByRole('table'));
const zeileVon = (dienst: string) => screen.getByRole('rowheader', { name: dienst }).closest('tr')!;

describe('Planen – Tabelle (E3-4)', () => {
  it('Hilfe „?“ statt Absatz unter der Seite: Knopf da, Fenster öffnet, nennt den Reiter mit den eigenen Diensten so, wie er heißt („Dienste“, 28.10.2026)', () => {
    zeige();
    // Der lange Erklär-Absatz steht nicht mehr unter der Tabelle (Alwin, 17.11.2026).
    expect(screen.queryByText(/Welche Dienste du siehst, entscheidet ChurchTools/)).toBeNull();
    mehrEintrag('Hilfe');
    expect(screen.getByRole('dialog', { name: 'Hilfe · Planen' })).toBeTruthy();
    expect(
      screen.getByText(/Deine eigenen Dienste findest du immer unter Start und Dienste\./),
    ).toBeTruthy();
  });

  it('Spalten: Name, Wochentag · Uhrzeit, Stand („1 frei“ / „abgesagt“)', () => {
    zeige();
    const koepfe = screen.getAllByRole('columnheader').slice(1);
    expect(koepfe.map((k) => k.textContent)).toEqual([
      '18OKTSo · 10:00Gottesdienst1 frei',
      '21OKTMi · 19:00Gebetsabendabgesagt',
    ]);
  });

  it('was man plant, ist aufgeklappt (Technik), der Rest zu (Programm) – „nur ansehen“ nur am Rest', () => {
    zeige();
    expect(
      tabelle()
        .getByRole('button', { name: /Technik/ })
        .getAttribute('aria-expanded'),
    ).toBe('true');
    expect(tabelle().getByRole('button', { name: /Technik/ }).textContent).not.toContain(
      'nur ansehen',
    );
    expect(tabelle().getByRole('button', { name: /Programm/ }).textContent).toContain(
      'nur ansehen',
    );
    expect(screen.queryByText('du planst')).toBeNull();
    expect(
      tabelle()
        .getByRole('button', { name: /Programm/ })
        .getAttribute('aria-expanded'),
    ).toBe('false');
    expect(screen.queryByRole('rowheader', { name: 'Predigt' })).toBeNull();
  });

  it('Aufklappen zeigt die Dienste; Gast als „Gast“', () => {
    zeige();
    fireEvent.click(tabelle().getByRole('button', { name: /Programm/ }));
    expect(within(zeileVon('Predigt')).getByText('Gast')).toBeTruthy();
    expect(within(zeileVon('Predigt')).getByText('Gastprediger')).toBeTruthy();
  });

  it('Zellen: Name mit Zusage, „frei“, „–“ wo nicht vorgesehen; verborgene Person ohne Namen', () => {
    zeige();
    const ton = within(zeileVon('Ton'));
    expect(ton.getByText('Anna Test')).toBeTruthy();
    expect(ton.getByText('Nicht sichtbar')).toBeTruthy();
    expect(screen.queryByText('Echter Name')).toBeNull();
    const licht = within(zeileVon('Licht'));
    expect(licht.getByText('frei')).toBeTruthy();
    expect(licht.getByLabelText('nicht vorgesehen')).toBeTruthy();
  });

  it('Gruppenzeile: freie Plätze je Termin, Haken wenn besetzt, „—“ wo die Gruppe nichts hat', () => {
    zeige();
    const technik = tabelle()
      .getByRole('button', { name: /Technik/ })
      .closest('tr')!;
    const zellen = within(technik)
      .getAllByRole('cell')
      .map((c) => c.textContent || c.querySelector('[aria-label]')?.getAttribute('aria-label'));
    expect(zellen).toEqual(['1 frei', 'alles besetzt']);
    const programm = tabelle()
      .getByRole('button', { name: /Programm/ })
      .closest('tr')!;
    expect(
      within(programm)
        .getAllByRole('cell')
        .map((c) => c.textContent || c.querySelector('[aria-label]')?.getAttribute('aria-label')),
    ).toEqual(['alles besetzt', '—']);
  });

  it('Kopf und Füllbalken zählen nur die gezeigten Gruppen (L2, 12.11.2026)', () => {
    // Alle Gruppen: 18.10. hat 3 Plätze, 1 frei (Licht) → „1 frei“, Balken 67 %.
    zeige();
    const kopf = () => screen.getAllByRole('columnheader')[1];
    const balken = () =>
      (kopf().querySelector('[aria-hidden="true"] > i') as HTMLElement).style.width;
    expect(kopf().textContent).toMatch(/1 frei$/);
    expect(balken()).toBe('67%');
    cleanup();
    // Technik ausgeblendet: nur Programm (Predigt, Gast) → „alles besetzt“, Balken voll.
    localStorage.setItem(
      'dienstplaner.planen.ansicht',
      JSON.stringify({ ausgeblendeteGruppen: ['3'] }),
    );
    try {
      zeige();
      expect(kopf().textContent).toMatch(/alles besetzt$/);
      expect(balken()).toBe('100%');
    } finally {
      // Auch wenn der Test fällt – sonst bliebe Technik für die folgenden Tests ausgeblendet.
      localStorage.clear();
    }
  });

  it('kein „Weitere Termine laden“ mehr – das macht ＋ bzw. › am Ende (14.10.2026)', () => {
    zeige();
    expect(screen.queryByRole('button', { name: 'Weitere Termine laden' })).toBeNull();
  });
});

describe('Planen – Handy (E3-4)', () => {
  it('Datumsleiste; der gewählte Termin zeigt nur seine Dienste', () => {
    zeige(true);
    const leiste = within(screen.getByRole('group', { name: 'Termine' }));
    expect(leiste.getAllByRole('button').map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
    ]);
    expect(screen.getByText('Anna Test')).toBeTruthy();
    fireEvent.click(leiste.getAllByRole('button')[1]);
    expect(screen.queryByText('Anna Test')).toBeNull();
    expect(screen.getByText('Nicht sichtbar')).toBeTruthy();
    // Am Gebetsabend gibt es keinen Licht-Dienst – also keine Zeile dafür.
    expect(screen.queryByText('Licht')).toBeNull();
  });

  it('Titel und Datum des Termins öffnen die Termin-Ansicht (Wunsch 8) – wie „Ablauf & Dienste“', () => {
    const onTermin = vi.fn();
    zeige(true, onTermin);
    const karte = within(screen.getByRole('region', { name: /^Gottesdienst, / }));
    fireEvent.click(karte.getByRole('button', { name: 'Gottesdienst' }));
    expect(onTermin).toHaveBeenLastCalledWith(10);
    const kachel = karte.getByText('18').closest('button')!;
    expect(kachel.getAttribute('tabindex')).toBe('-1');
    fireEvent.click(kachel);
    expect(onTermin).toHaveBeenCalledTimes(2);
  });
});

describe('Planen – Tabelle: Datum öffnet den Termin (Wunsch 8)', () => {
  it('die Kachel im Spaltenkopf führt wie der Name in die Termin-Ansicht', () => {
    const onTermin = vi.fn();
    zeige(false, onTermin);
    const kopf = screen.getAllByRole('columnheader')[1];
    fireEvent.click(within(kopf).getByText('18').closest('button')!);
    expect(onTermin).toHaveBeenCalledWith(10);
  });
});

describe('Planen – Zustände', () => {
  it('keine Termine → sagt es; Ladefehler → Fehlerkasten', () => {
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: { spalten: [], gruppen: [] }, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
      />,
    );
    expect(screen.getByText('In den nächsten 8 Wochen stehen keine Termine an.')).toBeTruthy();
  });
});

// ── E3-5: Terminleiste, Filter, Breite, „Auswertung“ ──────────────────────
const t = (id: number, name: string, startDate: string, eventServices: object[] = []) =>
  ({ id, name, startDate, endDate: startDate, eventServices }) as RohTermin;

/** Drei Gottesdienste und ein Gebetsabend – die Gottesdienste sind die „Hauptveranstaltung“. */
const ROH2 = [
  t(1, 'Gottesdienst', '2026-10-18T08:00:00Z', [
    { serviceId: 6, personId: 5, name: 'Anna Test', isAccepted: true },
  ]),
  t(2, 'Gebetsabend', '2026-10-21T17:00:00Z', [
    { serviceId: 6, personId: 5, name: 'Anna Test', isAccepted: true },
  ]),
  t(3, 'Gottesdienst', '2026-10-25T09:00:00Z', [
    { serviceId: 6, personId: 8, name: 'Ben Test', isAccepted: false },
  ]),
  t(4, 'Gottesdienst', '2026-11-01T09:00:00Z', [{ serviceId: 1, personId: null, name: null }]),
];
const OPT2 = {
  ichId: 1,
  dienste: DIENSTE,
  dienstgruppen: GRUPPEN,
  zeitzone: 'Europe/Berlin',
  planbar: () => true,
  ganzSichtbar: () => true,
};
const PLAN2 = planAus(ROH2, OPT2);

/** So breit, dass genau eine Spalte (M = 176 px) neben die Dienst-Spalte passt. */
function schmal(breite = 400) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private cb: () => void) {}
      observe() {
        this.cb();
      }
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(breite);
}

function zeige2() {
  render(
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan: PLAN2, wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      {...ZUSATZ}
    />,
  );
}

const spaltenNamen = () =>
  screen
    .getAllByRole('columnheader')
    .slice(1)
    .map((k) => k.querySelector('span[title]')?.textContent);

describe('Planen – Terminleiste (E3-5)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('„passend“ ist nie breiter als der Platz – feste Breiten statt vom Inhalt gedehnter Spalten', () => {
    // 14.10.2026: Der Inhalt dehnte die Spalten, „passend“ ragte heraus; beim Wischen rutschte der erste
    // Termin unter die Dienst-Spalte. Die Tabelle trägt jetzt ihre Breite selbst.
    for (const platz of [400, 640, 1086]) {
      schmal(platz);
      const { unmount } = render(
        <Planen
          ladeZauberRegeln={keineRegel}
          zustand={{ art: 'fertig', zeilen: [], plan: PLAN2, wochen: 8 }}
          handy={false}
          onNochmal={() => {}}
          onMehr={() => {}}
          {...ZUSATZ}
        />,
      );
      const breite = parseInt(screen.getByRole('table').style.width, 10);
      expect(breite).toBeGreaterThan(178);
      expect(breite).toBeLessThanOrEqual(platz);
      unmount();
      vi.restoreAllMocks();
    }
  });

  it('passend zur Fensterbreite; weiter/zurück verschiebt um einen Termin', () => {
    schmal();
    zeige2();
    const leiste = within(screen.getByRole('group', { name: 'Zeitraum' }));
    expect(spaltenNamen()).toEqual(['Gottesdienst']);
    expect(leiste.getByText('1 Termin · passend zur Fensterbreite')).toBeTruthy();
    expect(leiste.getByRole('button', { name: 'Einen Termin zurück' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(leiste.getByRole('button', { name: 'Einen Termin weiter' }));
    expect(spaltenNamen()).toEqual(['Gebetsabend']);
    fireEvent.click(leiste.getByRole('button', { name: 'Einen Termin zurück' }));
    expect(spaltenNamen()).toEqual(['Gottesdienst']);
  });

  it('späteren dazunehmen → feste Anzahl; „Ab heute“ im Zeitraum-Menü führt zurück zu „passend“', () => {
    schmal();
    zeige2();
    const leiste = within(screen.getByRole('group', { name: 'Zeitraum' }));
    zeitraumDazu('Späteren Termin dazunehmen');
    expect(spaltenNamen()).toEqual(['Gottesdienst', 'Gebetsabend']);
    const knopf = leiste.getByRole('button', { name: /^Zeitraum:/ });
    expect(knopf.textContent).toBe('18.10. – 21.10.20262 Termine');
    // Das Fenster ist nach ＋ noch offen.
    fireEvent.click(screen.getByRole('button', { name: /^Ab heute/ }));
    expect(spaltenNamen()).toEqual(['Gottesdienst']);
    expect(knopf.textContent).toBe('18.10.20261 Termin · passend zur Fensterbreite');
  });

  it('am Handy zählt der Zeitraum-Knopf alle geladenen Termine – nicht nur die im Fenster (dieselben teilt „Plan teilen“)', () => {
    schmal(); // nur eine Spalte passt
    zeige(true);
    const knopf = screen.getByRole('button', { name: /^Zeitraum:/ });
    expect(PLAN.spalten.length).toBeGreaterThan(1);
    expect(knopf.getAttribute('aria-label')).toBe(
      `Zeitraum: Ab heute, ${PLAN.spalten.length} Termine`,
    );
  });
});

describe('Planen – Filter, Breite, abgesetzt (E3-5)', () => {
  afterEach(() => localStorage.clear());

  it('Termine einer anderen Veranstaltung als der häufigsten sind abgesetzt', () => {
    zeige2();
    const koepfe = screen.getAllByRole('columnheader').slice(1);
    expect(koepfe.map((k) => k.hasAttribute('data-neben'))).toEqual([false, true, false, false]);
  });

  it('Filter nach Veranstaltung blendet Spalten aus – „Weitere“ = die Einzeltermine', () => {
    zeige2();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const arten = within(screen.getByRole('group', { name: 'Veranstaltungen' }));
    fireEvent.click(arten.getByRole('checkbox', { name: 'Weitere' }));
    expect(spaltenNamen()).toEqual(['Gottesdienst', 'Gottesdienst', 'Gottesdienst']);
  });

  it('Gruppenfilter blendet eine Gruppe aus – und bleibt im Gerät gemerkt', () => {
    const { unmount } = render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN2, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const gruppen = within(screen.getByRole('group', { name: 'Gruppen' }));
    fireEvent.click(gruppen.getByRole('checkbox', { name: 'Programm' }));
    expect(tabelle().queryByRole('button', { name: /Programm/ })).toBeNull();
    unmount();
    zeige2();
    expect(tabelle().queryByRole('button', { name: /Programm/ })).toBeNull();
    expect(tabelle().getByRole('button', { name: /Technik/ })).toBeTruthy();
  });

  it('Filter nach Kalender (Wunsch 6): eigener Abschnitt vor „Veranstaltungen“, blendet Spalten aus, gemerkt', () => {
    const GV = { domainIdentifier: '2', title: 'Gemeindeveranstaltungen' };
    const GD = { domainIdentifier: '1', title: 'Gottesdienste' };
    const roh = ROH2.map((r) => ({ ...r, calendar: r.name === 'Gebetsabend' ? GV : GD }));
    const plan = planAus(roh, OPT2);
    const zeigeMit = () =>
      render(
        <Planen
          ladeZauberRegeln={keineRegel}
          zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
          handy={false}
          onNochmal={() => {}}
          onMehr={() => {}}
          {...ZUSATZ}
        />,
      );
    const { unmount } = zeigeMit();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(
      within(screen.getByRole('dialog', { name: 'Filter' }))
        .getAllByRole('group')
        .map((g) => g.querySelector('legend')?.textContent),
    ).toEqual(['Kalender', 'Veranstaltungen', 'Gruppen', 'Anzeige']);
    const kalender = within(screen.getByRole('group', { name: 'Kalender' }));
    fireEvent.click(kalender.getByRole('checkbox', { name: 'Gemeindeveranstaltungen' }));
    expect(spaltenNamen()).toEqual(['Gottesdienst', 'Gottesdienst', 'Gottesdienst']);
    unmount();
    zeigeMit();
    expect(spaltenNamen()).toEqual(['Gottesdienst', 'Gottesdienst', 'Gottesdienst']);
  });

  it('nur ein Kalender → kein Abschnitt „Kalender“', () => {
    zeige2();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(screen.queryByRole('group', { name: 'Kalender' })).toBeNull();
  });

  it('alles ausgeblendet → sagt, wie man wieder einblendet', () => {
    zeige2();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const gruppen = within(screen.getByRole('group', { name: 'Gruppen' }));
    fireEvent.click(gruppen.getByRole('checkbox', { name: 'Programm' }));
    fireEvent.click(gruppen.getByRole('checkbox', { name: 'Technik' }));
    expect(screen.getByText(/Nichts eingeblendet – über „Filter“/)).toBeTruthy();
  });

  it('Spaltenbreite: kein Umschalter mehr in der Zeile, sondern „Breite Spalten“ im Filter unter „Anzeige“ – gemerkt, und ohne die Zahl am Knopf zu ändern (B3)', () => {
    zeige2();
    expect(screen.queryByRole('group', { name: 'Spaltenbreite' })).toBeNull();
    const filter = within(oeffneFilter());
    const haken = filter.getByRole<HTMLInputElement>('checkbox', { name: 'Breite Spalten' });
    expect(haken.checked).toBe(false);
    expect(filter.getByText('Anzeige')).toBeTruthy();
    fireEvent.click(haken);
    expect(JSON.parse(localStorage.getItem('dienstplaner.planen.ansicht')!)).toMatchObject({
      breite: 'breit',
    });
    expect(haken.checked).toBe(true);
    // Eine Anzeige blendet nichts aus: der Knopf zählt sie nicht.
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
    fireEvent.click(haken);
    expect(JSON.parse(localStorage.getItem('dienstplaner.planen.ansicht')!)).toMatchObject({
      breite: 'schmal',
    });
  });
});

describe('Planen – Auswertung (E3-5)', () => {
  afterEach(() => localStorage.clear());

  const umschalten = (name: 'Matrix' | 'Auswertung') =>
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Ansicht' })).getByRole('button', { name }),
    );

  it('Einsätze je Person im eigenen Zeitraum – ohne Wahl die nächsten 3 Monate (Z6) –, nach Namen, mit Schnitt', async () => {
    const laden = vi.fn(() => Promise.resolve({ zeilen: [] as [], plan: PLAN2 }));
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        ladeZeitraum={laden}
      />,
    );
    umschalten('Auswertung');
    expect(laden).toHaveBeenLastCalledWith('2026-10-14', '2027-01-14');
    // Vorn steht „Programm“ – dort ist niemand eingeteilt.
    expect(await screen.findByText(/noch niemand eingeteilt/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Gruppe wählen/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Technik' }));
    const zeilen = within(await screen.findByRole('table'))
      .getAllByRole('rowheader')
      .map((r) => r.textContent);
    expect(zeilen).toEqual(['Anna Test', 'Ben Test']);
    expect(screen.getByText('Ø 1,5')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Zeitraum:/ }).getAttribute('aria-label')).toBe(
      'Zeitraum: 14.10.2026 – 14.01.2027, Nächste 3 Monate · 4 Termine',
    );
    // Im Menü die Vergangenheit statt „Ab heute“.
    fireEvent.click(screen.getByRole('button', { name: /^Zeitraum:/ }));
    expect(screen.queryByRole('button', { name: /^Ab heute/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Letzte 6 Monate/ }));
    expect(laden).toHaveBeenLastCalledWith('2026-04-14', '2026-10-14');
    // Die Matrix behält ihren eigenen Zeitraum (ab heute) – getrennt gemerkt.
    umschalten('Matrix');
    expect(screen.getByRole('button', { name: /^Zeitraum:/ }).getAttribute('aria-label')).toMatch(
      /passend zur Fensterbreite$/,
    );
    expect(JSON.parse(localStorage.getItem('dienstplaner.planen.ansicht')!)).toMatchObject({
      zeitraum: { art: 'abHeute' },
      zeitraumAuswertung: { art: 'letzte', monate: 6 },
    });
  });

  it('der Zeitraum von „Auswertung“ kommt beim nächsten Öffnen aus dem Gerät zurück', () => {
    localStorage.setItem(
      'dienstplaner.planen.ansicht',
      JSON.stringify({
        unteransicht: 'werWieOft',
        zeitraumAuswertung: { art: 'letzte', monate: 12 },
      }),
    );
    const laden = vi.fn(() => new Promise<never>(() => {}));
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        ladeZeitraum={laden}
      />,
    );
    expect(laden).toHaveBeenLastCalledWith('2025-10-14', '2026-10-14');
  });
});

describe('Planen – freien Platz antippen → „Wer kann?“ (E4-2)', () => {
  const laden = vi.mocked(ladeWerKann);
  afterEach(() => laden.mockReset());

  // Licht (Technik, planbar) ist frei; Predigt (Programm, nicht planbar) ist an Termin 21 frei, und an
  // Termin 22 ist man Admin.
  const ROH3 = [
    {
      id: 20,
      name: 'Gottesdienst',
      startDate: '2026-11-08T09:00:00Z',
      endDate: '2026-11-08T10:30:00Z',
      eventServices: [
        { serviceId: 7, personId: 5, name: 'Anna Test', isAccepted: true, index: 1 },
        { serviceId: 7, personId: null, name: null, index: 2 },
        { serviceId: 1, personId: null, name: null },
      ],
    },
    {
      id: 22,
      name: 'Gottesdienst',
      startDate: '2026-11-15T09:00:00Z',
      endDate: '2026-11-15T10:30:00Z',
      adminIds: [1],
      eventServices: [{ serviceId: 1, personId: null, name: null }],
    },
  ] as RohTermin[];
  const PLAN3 = planAus(ROH3, {
    ichId: 1,
    dienste: DIENSTE,
    dienstgruppen: GRUPPEN,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => d.dienstgruppeId === 3,
    ganzSichtbar: () => true,
  });
  const zeige3 = (handy = false) =>
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN3, wochen: 8 }}
        handy={handy}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
      />,
    );

  it('nur wo man planen darf, ist ein freier Platz ein Knopf – oder als Admin des Termins', () => {
    zeige3();
    fireEvent.click(screen.getByRole('button', { name: /Programm/, expanded: false })); // zu → auf
    const licht = within(zeileVon('Licht'));
    expect(licht.getAllByRole('button', { name: /Wer kann\?/ })).toHaveLength(1);
    const predigt = zeileVon('Predigt').querySelectorAll('td');
    expect(within(predigt[0] as HTMLElement).queryByRole('button')).toBeNull();
    expect(within(predigt[0] as HTMLElement).getByText('frei')).toBeTruthy();
    expect(
      within(predigt[1] as HTMLElement).getByRole('button', { name: /Wer kann\?/ }),
    ).toBeTruthy();
  });

  // PL-1: Die Personenliste der Dienstgruppe (aus den geladenen Entwurfs-Daten) geht bis in „Wer kann?“.
  it('mit einer Personenliste der Dienstgruppe: Überschrift, Reihenfolge und Kürzel in „Wer kann?“', async () => {
    const { BEGLEITUNG, liste } = await import('@shared/dienstplan/personenliste.testutil');
    laden.mockResolvedValue([
      { person: { domainIdentifier: '6', title: 'Ben Test' }, score: -2 },
      { person: { domainIdentifier: '8', title: 'Carla Test' }, score: 0 },
    ]);
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN3, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        entwuerfe={nachgebaut({
          laden: vi.fn(() =>
            Promise.resolve(
              daten([], {}, [
                [3, liste({ reihe: [6, 8], tags: [BEGLEITUNG], tagsVon: { '7|6': ['b'] } })],
              ]),
            ),
          ),
        })}
      />,
    );
    fireEvent.click(
      within(zeileVon('Licht')).getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }),
    );
    const liste3 = await screen.findByRole('list', { name: 'Wer kann?' });
    await screen.findByRole('heading', { name: 'Wer kann? In der Reihenfolge der Personenliste' });
    expect(
      within(liste3)
        .getAllByRole('listitem')
        .map((li) => li.querySelector('b')?.textContent),
    ).toEqual(['Ben Test', 'Carla Test']);
    expect(screen.getByTitle('Begleitung').textContent).toBe('B');
  });

  it('Antippen öffnet das Fach für genau diesen Platz; wer schon dort ist, steht nicht zur Wahl', async () => {
    laden.mockResolvedValue([
      { person: { domainIdentifier: '5', title: 'Anna Test' }, score: 0 },
      { person: { domainIdentifier: '6', title: 'Ben Test' }, score: 0 },
    ]);
    zeige3();
    fireEvent.click(
      within(zeileVon('Licht')).getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }),
    );
    expect(screen.getByText('Licht · So, 08.11.')).toBeTruthy();
    expect(screen.getByText('Gottesdienst um 10:00 Uhr · Platz 2 von 2')).toBeTruthy();
    // Vom freien Platz aus gibt es keinen Vorgänger – also kein „‹“ (02.11.2026).
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
    const liste = await screen.findByRole('list', { name: 'Wer kann?' });
    expect(
      within(liste)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
      // Mit Fokus-Modus (Wunsch 11): dazu die Mini-Zeile mit den Einsätzen rund um den Termin.
    ).toEqual(['Ben TestfreiIm Plan, ±7 Tage: noch nichts0× im November']);
    expect(laden).toHaveBeenCalledWith(20, 7);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('list', { name: 'Wer kann?' })).toBeNull();
  });

  // E5c-4: Der Lader aus „Personen“ (`ladeAntworten`) geht bis in „Wer kann?“ – für die Dienstgruppe des Platzes, mit dem Dienstnamen.
  it('mit den Antworten aus „Verfügbarkeit“ zeigt „Wer kann?“ Abschnitte (Lader aus Planen)', async () => {
    laden.mockResolvedValue([
      { person: { domainIdentifier: '5', title: 'Anna Test' }, score: 0 },
      { person: { domainIdentifier: '6', title: 'Ben Test' }, score: 0 },
      { person: { domainIdentifier: '7', title: 'Clara Test' }, score: 0 },
    ]);
    const lader = vi.fn<AntwortenLader>(() =>
      Promise.resolve({
        jePerson: new Map([
          [7, { '20': antwortBereinigt({ a: 'ja', tag: '2026-11-08', dienste: [1] }) }],
          [6, { '20': antwortBereinigt({ a: 'vielleicht', tag: '2026-11-08', notiz: 'ab 10' }) }],
        ]),
        sichtbar: new Set([3]),
      }),
    );
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN3, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        ladeAntworten={lader}
      />,
    );
    fireEvent.click(
      within(zeileVon('Licht')).getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }),
    );
    const vielleicht = await screen.findByRole('region', { name: 'Vielleicht' });
    expect(within(vielleicht).getByText('Vielleicht: „ab 10“')).toBeTruthy();
    const kannNicht = screen.getByRole('button', { name: /Kann nicht \/ abwesend 1/ });
    fireEvent.click(kannNicht);
    expect(screen.getByText('Ja – nur für Predigt')).toBeTruthy(); // Clara: nur Predigt, hier Licht
    expect(lader).toHaveBeenCalledWith([3]);
  });

  // Alwin, 16.10.2026: „nur ansehen“ folgt derselben Regel wie die Knöpfe – Admin eines Termins zählt mit.
  it('„nur ansehen“: in der Tabelle nicht, sobald man an einem gezeigten Termin Admin ist', () => {
    zeige3();
    expect(screen.queryByText('nur ansehen')).toBeNull();
  });

  it('„nur ansehen“ am Handy je Termin: am Termin ohne Admin ja, am Termin mit Admin nein', () => {
    zeige3(true);
    const programm = () => screen.getByRole('button', { name: /Programm/ });
    expect(programm().textContent).toContain('nur ansehen');
    expect(screen.getByRole('button', { name: /Technik/ }).textContent).not.toContain(
      'nur ansehen',
    );
    const leiste = within(screen.getByRole('group', { name: 'Termine' }));
    fireEvent.click(leiste.getAllByRole('button')[1]);
    expect(programm().textContent).not.toContain('nur ansehen');
  });

  it('Stift (E5-3) in „Wer kann?“ nur, wo man die Gruppe plant – nicht als bloßer Termin-Admin', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '6', title: 'Ben Test' }, score: 0 }]);
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN3, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        entwuerfe={{
          ich: { personId: 1, name: 'Alwin' },
          laden: () => new Promise<never>(() => {}),
          speichern: vi.fn(),
          entfernen: vi.fn(),
          einrichten: vi.fn(),
          personenliste: vi.fn(),
          sperren: vi.fn(),
          senden: vi.fn(),
          hinweise: vi.fn(),
          anzahl: vi.fn(),
          termine: vi.fn(() => Promise.resolve(new Map())),
          vorlieben: { lesen: vi.fn(), speichern: vi.fn() },
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Programm/, expanded: false }));
    fireEvent.click(
      within(zeileVon('Licht')).getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }),
    );
    expect(await screen.findByRole('button', { name: 'Vorlieben von Ben Test' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    // Predigt an Termin 22: nur als Admin des Termins planbar → „Wer kann?“ ja, Stift nein.
    const predigt = zeileVon('Predigt').querySelectorAll('td');
    fireEvent.click(within(predigt[1] as HTMLElement).getByRole('button', { name: /Wer kann\?/ }));
    await screen.findByText('Ben Test');
    expect(screen.queryByRole('button', { name: /^Vorlieben von/ })).toBeNull();
  });

  it('am Handy genauso', async () => {
    laden.mockResolvedValue([]);
    zeige3(true);
    fireEvent.click(screen.getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }));
    expect(await screen.findByText(/schlägt ChurchTools niemanden vor/)).toBeTruthy();
    expect(laden).toHaveBeenCalledWith(20, 7);
  });
});

// ── Zeitraum-Knopf (14.10.2026) ──────────────────────────────────────────────
const knopf = () => screen.getByRole('button', { name: /^Zeitraum:/ });

describe('Planen – Zeitraum-Knopf (14.10.2026)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  type Daten = { zeilen: []; plan: Plan };
  const daten = (plan = PLAN2): Daten => ({ zeilen: [], plan });
  const waehle = (option: RegExp | string) => {
    fireEvent.click(knopf());
    fireEvent.click(screen.getByRole('button', { name: option }));
  };
  const zeigeZ = (ladeZeitraum: (von: string, bis: string) => Promise<Daten>) =>
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN2, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        ladeZeitraum={ladeZeitraum}
      />,
    );

  it('Monat: lädt genau den Monat und zeigt ALLE seine Termine; ‹ › springen um einen Monat; gemerkt', async () => {
    schmal(); // nur eine Spalte passt – im Monat stehen trotzdem alle
    const laden = vi.fn(() => Promise.resolve(daten()));
    zeigeZ(laden);
    waehle('Oktober 2026');
    expect(laden).toHaveBeenLastCalledWith('2026-10-01', '2026-10-31');
    expect(
      await screen.findByRole('button', { name: 'Zeitraum: Oktober 2026, 4 Termine' }),
    ).toBeTruthy();
    expect(spaltenNamen()).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Zeitraum danach' }));
    expect(laden).toHaveBeenLastCalledWith('2026-11-01', '2026-11-30');
    expect(JSON.parse(localStorage.getItem('dienstplaner.planen.ansicht')!).zeitraum).toEqual({
      art: 'monat',
      monat: '2026-11',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Zeitraum davor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zeitraum davor' }));
    expect(laden).toHaveBeenLastCalledWith('2026-09-01', '2026-09-30');
  });

  // Lädt wie ChurchTools: nur, was im Bereich liegt – dazu ein Gottesdienst am 08.11.
  const ROH_MEHR = [
    ...ROH2,
    t(5, 'Gottesdienst', '2026-11-08T09:00:00Z', [{ serviceId: 6, personId: null, name: null }]),
  ];
  const wieCt = (von: string, bis: string) =>
    Promise.resolve(
      daten(
        planAus(
          ROH_MEHR.filter(
            (x) => x.startDate.slice(0, 10) >= von && x.startDate.slice(0, 10) <= bis,
          ),
          OPT2,
        ),
      ),
    );

  it('＋ im Monat nimmt eine einzelne Veranstaltung danach dazu – nicht alles, was dafür vorgeladen wurde (E9-3)', async () => {
    const laden = vi.fn(wieCt);
    zeigeZ(laden);
    waehle('Oktober 2026');
    expect(
      await screen.findByRole('button', { name: 'Zeitraum: Oktober 2026, 3 Termine' }),
    ).toBeTruthy();
    zeitraumDazu('Späteren Termin dazunehmen');
    // Neun Wochen Vorlauf – darin liegen der 01.11. und der 08.11.; gezeigt wird nur der erste.
    expect(laden).toHaveBeenLastCalledWith('2026-10-01', '2027-01-02');
    expect(
      await screen.findByRole('button', {
        name: 'Zeitraum: 01.10. – 01.11.2026, Oktober 2026 + 1 Termin · 4 Termine',
      }),
    ).toBeTruthy();
    expect(spaltenNamen()).toHaveLength(4);
    // Gemerkt – mit dem ＋; und im Menü ist der Oktober weiter gewählt.
    expect(JSON.parse(localStorage.getItem('dienstplaner.planen.ansicht')!).zeitraum).toEqual({
      art: 'monat',
      monat: '2026-10',
      dazu: { davor: 0, danach: 1 },
    });
    // Das Fenster blieb nach ＋ offen (man holt mehrere hintereinander).
    expect(screen.getByRole('button', { name: 'Oktober 2026' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(knopf());
    // › springt um den Monat – das ＋ fällt weg.
    fireEvent.click(screen.getByRole('button', { name: 'Zeitraum danach' }));
    expect(laden).toHaveBeenLastCalledWith('2026-11-01', '2026-11-30');
  });

  it('＋ zählt nur Termine aus eingeblendeten Kalendern – ein Gebetsabend im ausgeblendeten Kalender wird übersprungen (Wunsch 6)', async () => {
    const GV = { domainIdentifier: '2', title: 'Gemeindeveranstaltungen' };
    const GD = { domainIdentifier: '1', title: 'Gottesdienste' };
    const roh = [
      ...ROH2.filter((x) => x.id !== 4),
      t(7, 'Gebetsabend', '2026-11-04T18:00:00Z'),
      t(5, 'Gottesdienst', '2026-11-08T09:00:00Z', [{ serviceId: 6, personId: null, name: null }]),
    ].map((r) => ({ ...r, calendar: r.name === 'Gebetsabend' ? GV : GD }));
    localStorage.setItem(
      'dienstplaner.planen.ansicht',
      JSON.stringify({ ausgeblendeteKalender: [2] }),
    );
    const laden = vi.fn((von: string, bis: string) =>
      Promise.resolve(
        daten(
          planAus(
            roh.filter((x) => x.startDate.slice(0, 10) >= von && x.startDate.slice(0, 10) <= bis),
            OPT2,
          ),
        ),
      ),
    );
    zeigeZ(laden);
    waehle('Oktober 2026');
    await screen.findByRole('button', { name: /^Zeitraum: Oktober 2026/ });
    zeitraumDazu('Späteren Termin dazunehmen');
    expect(
      await screen.findByRole('button', { name: /^Zeitraum: 01\.10\. – 08\.11\.2026/ }),
    ).toBeTruthy();
    expect(spaltenNamen()).toEqual(['Gottesdienst', 'Gottesdienst', 'Gottesdienst']);
  });

  it('während ＋ nachlädt, bleibt die Matrix stehen – kein „wird geladen“', async () => {
    let fertig: (d: Daten) => void = () => {};
    const laden = vi.fn((von: string, bis: string) =>
      bis === '2026-10-31' ? wieCt(von, bis) : new Promise<Daten>((r) => (fertig = r)),
    );
    zeigeZ(laden);
    waehle('Oktober 2026');
    await screen.findByRole('button', { name: 'Zeitraum: Oktober 2026, 3 Termine' });
    zeitraumDazu('Späteren Termin dazunehmen');
    expect(screen.queryByText('Termine werden geladen …')).toBeNull();
    expect(spaltenNamen()).toHaveLength(3);
    await act(async () => fertig(await wieCt('2026-10-01', '2027-01-02')));
    expect(spaltenNamen()).toHaveLength(4);
  });

  it('scheitert ＋, bleibt die Matrix stehen – darüber der Fehler wie bei „ab heute“; „Erneut versuchen“ lädt leise', async () => {
    let n = 0;
    const laden = vi.fn((von: string, bis: string) => {
      if (bis === '2026-10-31') return wieCt(von, bis);
      n += 1;
      return n === 1 ? Promise.reject(new TypeError('Failed to fetch')) : wieCt(von, bis);
    });
    zeigeZ(laden);
    waehle('Oktober 2026');
    await screen.findByRole('button', { name: 'Zeitraum: Oktober 2026, 3 Termine' });
    zeitraumDazu('Späteren Termin dazunehmen');
    expect(await screen.findByText(/antwortet gerade nicht/)).toBeTruthy();
    expect(spaltenNamen()).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(screen.queryByText('Termine werden geladen …')).toBeNull();
    await waitFor(() => expect(spaltenNamen()).toHaveLength(4));
    expect(screen.queryByText(/antwortet gerade nicht/)).toBeNull();
  });

  it('＋ davor ohne frühere Veranstaltung ändert nichts an der Spanne', async () => {
    const laden = vi.fn(wieCt);
    zeigeZ(laden);
    waehle('Oktober 2026');
    await screen.findByRole('button', { name: 'Zeitraum: Oktober 2026, 3 Termine' });
    zeitraumDazu('Früheren Termin dazunehmen');
    expect(laden).toHaveBeenLastCalledWith('2026-07-30', '2026-10-31');
    await waitFor(() =>
      expect(knopf().getAttribute('aria-label')).toBe('Zeitraum: Oktober 2026, 3 Termine'),
    );
  });

  it('eigener Zeitraum: „Anzeigen“ erst bei gültigen Tagen; › schiebt um die eigene Länge', async () => {
    const laden = vi.fn(() => Promise.resolve(daten()));
    zeigeZ(laden);
    fireEvent.click(knopf());
    const anzeigen = screen.getByRole('button', { name: 'Anzeigen' });
    fireEvent.change(screen.getByLabelText('von'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText('bis'), { target: { value: '2026-10-20' } });
    expect(anzeigen).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('bis'), { target: { value: '2026-11-30' } });
    expect(anzeigen).toHaveProperty('disabled', false);
    fireEvent.click(anzeigen);
    expect(laden).toHaveBeenLastCalledWith('2026-11-10', '2026-11-30');
    expect(
      await screen.findByRole('button', { name: /^Zeitraum: 10\.11\. – 30\.11\.2026,/ }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zeitraum danach' }));
    expect(laden).toHaveBeenLastCalledWith('2026-12-01', '2026-12-21');
  });

  it('eine späte Antwort für einen schon verlassenen Zeitraum zählt nicht', async () => {
    const offen: Record<string, (d: Daten) => void> = {};
    zeigeZ((von) => new Promise<Daten>((r) => (offen[von] = r)));
    waehle('Oktober 2026');
    fireEvent.click(screen.getByRole('button', { name: 'Zeitraum danach' }));
    await act(async () => offen['2026-11-01'](daten()));
    expect(spaltenNamen()).toHaveLength(4);
    await act(async () => offen['2026-10-01'](daten(planAus(ROH2.slice(1, 2), OPT2))));
    expect(spaltenNamen()).toHaveLength(4);
    expect(knopf().getAttribute('aria-label')).toBe('Zeitraum: November 2026, 4 Termine');
  });

  it('Ladefehler → Fehlerkasten, „Erneut versuchen“ lädt denselben Zeitraum noch einmal', async () => {
    const laden = vi
      .fn<(von: string, bis: string) => Promise<Daten>>()
      .mockRejectedValueOnce(new Error('weg'))
      .mockResolvedValue(daten());
    zeigeZ(laden);
    waehle('Oktober 2026');
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    expect(laden).toHaveBeenCalledTimes(2);
    expect(laden).toHaveBeenLastCalledWith('2026-10-01', '2026-10-31');
    expect(await screen.findByRole('table')).toBeTruthy();
  });

  it('leerer Monat bzw. Zeitraum → sagt es mit dem Zeitraum', async () => {
    zeigeZ(() => Promise.resolve(daten({ spalten: [], gruppen: [] })));
    waehle('November 2026');
    expect(await screen.findByText('Im November 2026 stehen keine Termine an.')).toBeTruthy();
  });
});

describe('Planen – „ab heute“ lädt am Ende selbst nach (14.10.2026)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const ZWEI = planAus(ROH2.slice(0, 2), OPT2);
  const fertig = (plan: Plan, wochen: number, nachladeFehler?: Fehlermeldung): TermineZustand => ({
    art: 'fertig',
    zeilen: [],
    plan,
    wochen,
    nachladeFehler,
  });
  function zeigeN(handy = false) {
    const onMehr = vi.fn();
    const el = (zustand: TermineZustand, mehrMoeglich = true) => (
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={zustand}
        handy={handy}
        onNochmal={() => {}}
        onMehr={onMehr}
        {...ZUSATZ}
        mehrMoeglich={mehrMoeglich}
      />
    );
    const r = render(el(fertig(ZWEI, 8)));
    return { onMehr, neu: (z: TermineZustand, m = true) => r.rerender(el(z, m)) };
  }
  const weiter = () => screen.getByRole('button', { name: 'Einen Termin weiter' });

  it('› am letzten Termin lädt nach und geht dann einen weiter; solange steht „wird geladen“ da', () => {
    schmal();
    const { onMehr, neu } = zeigeN();
    fireEvent.click(weiter());
    expect(onMehr).not.toHaveBeenCalled(); // noch nicht am Ende
    fireEvent.click(weiter());
    expect(onMehr).toHaveBeenCalledTimes(1);
    expect(spaltenNamen()).toEqual(['Gebetsabend']);
    expect(knopf().textContent).toContain('weitere Termine werden geladen …');
    expect(weiter()).toHaveProperty('disabled', true);
    neu(fertig(PLAN2, 16));
    expect(spaltenNamen()).toEqual(['Gottesdienst']);
    expect(knopf().getAttribute('aria-label')).toBe(
      'Zeitraum: 25.10.2026, 1 Termin · passend zur Fensterbreite',
    );
  });

  it('kommt nichts dazu, wird weitergeladen (lange Lücke) – Schluss erst an der Ladegrenze', () => {
    schmal();
    const { onMehr, neu } = zeigeN();
    fireEvent.click(weiter());
    fireEvent.click(weiter());
    expect(onMehr).toHaveBeenCalledTimes(1);
    neu(fertig(ZWEI, 16)); // acht Wochen ohne Termin
    expect(onMehr).toHaveBeenCalledTimes(2);
    neu(fertig(ZWEI, 52), false); // Grenze erreicht, immer noch nichts
    expect(onMehr).toHaveBeenCalledTimes(2);
    expect(weiter()).toHaveProperty('disabled', true);
    expect(knopf().textContent).not.toContain('wird geladen');
  });

  it('Nachladefehler ist kein Ende: Fehlerkasten, › bleibt, „Erneut versuchen“ lädt wieder', () => {
    schmal();
    const { onMehr, neu } = zeigeN();
    fireEvent.click(weiter());
    fireEvent.click(weiter());
    neu(fertig(ZWEI, 8, { text: 'ChurchTools antwortet gerade nicht.', nochmal: true }));
    expect(onMehr).toHaveBeenCalledTimes(1); // kein stilles Wiederholen nach einem Fehler
    expect(screen.getByText('ChurchTools antwortet gerade nicht.')).toBeTruthy();
    expect(weiter()).toHaveProperty('disabled', false);
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(onMehr).toHaveBeenCalledTimes(2);
  });

  it('am Handy lädt der letzte Datums-Chip nach', () => {
    const { onMehr } = zeigeN(true);
    const chips = within(screen.getByRole('group', { name: 'Termine' })).getAllByRole('button');
    expect(onMehr).not.toHaveBeenCalled();
    fireEvent.click(chips[chips.length - 1]);
    expect(onMehr).toHaveBeenCalledTimes(1);
  });
});

// ── Eintragen als Entwurf (E4-3-2) ───────────────────────────────────────────
describe('Planen – Entwürfe (E4-3-2)', () => {
  const laden = vi.mocked(ladeWerKann);
  afterEach(() => {
    laden.mockReset();
    localStorage.clear();
  });

  // Licht: Platz 1 belegt (Anna), Platz 2 frei; Ton: ein freier Platz ohne index.
  const PLAN4 = planAus(
    [
      {
        id: 20,
        name: 'Gottesdienst',
        startDate: '2026-11-08T09:00:00Z',
        endDate: '2026-11-08T10:30:00Z',
        eventServices: [
          { serviceId: 7, personId: 5, name: 'Anna Test', isAccepted: true, index: 1 },
          { serviceId: 7, personId: null, name: null, index: 2 },
          { serviceId: 6, personId: null, name: null },
        ],
      },
    ] as RohTermin[],
    {
      ichId: 1,
      dienste: DIENSTE,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: (d) => d.dienstgruppeId === 3,
      ganzSichtbar: () => true,
    },
  );
  function zeige4(
    a: Partial<EntwurfAnschluss>,
    props: Partial<ComponentProps<typeof Planen>> = {},
  ) {
    const anschluss = nachgebaut(a);
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN4, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        entwuerfe={anschluss}
        {...props}
      />,
    );
    return anschluss;
  }
  const entwuerfeInMatrix = () =>
    screen.queryAllByTitle(/^Entwurf von/).map((e) => `${e.title}: ${e.textContent}`);

  it('Entwurf am freien Platz statt „frei“: eigener ohne Namen, fremder mit „von“, Gast und direkt als Schild', async () => {
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([
            entwurf({ von: { personId: 19, name: 'Spike' }, modus: 'direkt' }),
            entwurf({
              ort: { eventId: 20, serviceId: 6, index: null },
              ziel: { art: 'gast', name: 'Max' },
            }),
            // An Platz 1 steht in ChurchTools Anna – dort zeigt die Matrix ChurchTools, nie einen Entwurf.
            entwurf({
              ort: { eventId: 20, serviceId: 7, index: 1 },
              ziel: { art: 'gast', name: 'Zoe' },
            }),
          ]),
        ),
    });
    await waitFor(() => expect(entwuerfeInMatrix()).toHaveLength(2));
    expect(entwuerfeInMatrix()).toEqual([
      'Entwurf von Spike – noch nicht gesendet: Ben TestdirektSpike',
      'Entwurf von Alwin – noch nicht gesendet: MaxGast',
    ]);
    // Platz 1 (in ChurchTools belegt) bleibt, wie er ist.
    expect(screen.getByText('Anna Test')).toBeTruthy();
  });

  it('ein veralteter Entwurf (beim Eintragen stand dort jemand) wird nicht gezeigt – ChurchTools gilt', async () => {
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([
            entwurf({ gesehen: { art: 'anfrage', personId: 9 } }),
            // Ein gültiger daneben – erst wenn er dasteht, ist fertig geladen (sonst wäre [] geschenkt).
            entwurf({
              ort: { eventId: 20, serviceId: 6, index: null },
              ziel: { art: 'gast', name: 'Max' },
            }),
          ]),
        ),
    });
    await waitFor(() => expect(entwuerfeInMatrix()).toHaveLength(1));
    expect(entwuerfeInMatrix()).toEqual(['Entwurf von Alwin – noch nicht gesendet: MaxGast']);
    expect(
      within(zeileVon('Licht')).getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }),
    ).toBeTruthy();
  });

  it('Eintragen: richtiger Platz (Termin, Dienst, index), Anfrage, „gesehen: frei“, von mir – dann Fach zu, Hinweis, Entwurf im Plan', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const speichern = vi.fn(
      (_d: EntwuerfeDaten, _g: number, eingabe: Omit<Entwurf, 'zeit' | 'version'>) =>
        Promise.resolve({ ok: true as const, entwurf: { ...eingabe, zeit: 'jetzt', version: 1 } }),
    );
    zeige4({ speichern });
    const licht = within(zeileVon('Licht'));
    fireEvent.click(await licht.findByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Ben Test/ }));
    await waitFor(() => expect(speichern).toHaveBeenCalled());
    expect(speichern.mock.calls[0].slice(1)).toEqual([
      3,
      {
        ort: { eventId: 20, serviceId: 7, index: 2 },
        ziel: { art: 'person', personId: 46, name: 'Ben Test' },
        modus: 'anfrage',
        gesehen: { art: 'frei' },
        von: ALWIN,
      },
      null,
    ]);
    expect(await screen.findByText('Ben Test eingetragen – noch nicht gesendet.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Wer kann?' })).toBeNull();
    expect(entwuerfeInMatrix()).toEqual(['Entwurf von Alwin – noch nicht gesendet: Ben Test']);
  });

  it('Konflikt: Was jetzt dasteht, zeigt die Matrix sofort; das Fach bleibt offen', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const spike = entwurf({
      von: { personId: 19, name: 'Spike' },
      ziel: { art: 'gast', name: 'Max' },
      version: 2,
    });
    zeige4({ speichern: () => Promise.resolve({ ok: false, grund: 'konflikt', jetzt: spike }) });
    fireEvent.click(
      await within(zeileVon('Licht')).findByRole('button', {
        name: 'frei – Wer kann? (Platz 2 von 2)',
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Ben Test/ }));
    expect(await screen.findByRole('button', { name: 'Entwurf von Spike lassen' })).toBeTruthy();
    expect(entwuerfeInMatrix()).toEqual(['Entwurf von Spike – noch nicht gesendet: MaxGastSpike']);
  });

  it('Schublade einrichtbar: „Einrichten“ legt sie für DIESE Gruppe an und lädt danach neu', async () => {
    laden.mockResolvedValue([]);
    const a = zeige4({
      laden: vi.fn(() => Promise.resolve(daten([], { kategorie: null, stand: 'einrichtbar' }))),
    });
    await waitFor(() => expect(a.laden).toHaveBeenCalledTimes(1));
    fireEvent.click(
      await within(zeileVon('Ton')).findByRole('button', { name: /frei – Wer kann/ }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Einrichten' }));
    await waitFor(() => expect(a.laden).toHaveBeenCalledTimes(2));
    expect(a.einrichten).toHaveBeenCalledWith(TECHNIK);
  });

  it('fehlt / nur lesen / Laden gescheitert → eigener Text, keine Knöpfe an den Personen; „Erneut versuchen“ lädt neu', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const oeffne = async () =>
      fireEvent.click(
        await within(zeileVon('Ton')).findByRole('button', { name: /frei – Wer kann/ }),
      );
    for (const [s, text] of [
      [
        { kategorie: null, stand: 'fehlt' },
        /noch keinen Platz für Entwürfe – oder dir fehlt das Recht/,
      ],
      [{ stand: 'nur-lesen' }, /ansehen, aber nicht ändern/],
      [{ fehler: 'voruebergehend' }, /antwortet gerade nicht/],
    ] as const) {
      zeige4({ laden: () => Promise.resolve(daten([], s as Partial<Schublade>)) });
      await oeffne();
      expect(await screen.findByText(text)).toBeTruthy();
      await screen.findByRole('list', { name: 'Wer kann?' });
      expect(screen.queryByRole('button', { name: /^Ben Test/ })).toBeNull();
      cleanup();
    }
    const nochmal = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(503, 'weg'))
      .mockResolvedValueOnce(daten());
    zeige4({ laden: nochmal });
    await oeffne();
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    await waitFor(() => expect(nochmal).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: /^Ben Test/ })).toBeTruthy();
  });
  // ── E4-3-3: Entwürfe ändern, entfernen, Leiste, veraltet ──────────────────
  const SPIKE = { personId: 19, name: 'Spike' };
  const offenTexte = () =>
    screen.queryByRole('status', { name: 'Noch nicht gesendet' })?.textContent ?? null;

  it('der Rollbereich endet über dem Fensterrand – mit offenen Entwürfen auch über der Senden-Leiste (E9-3)', async () => {
    // Wie in ChurchTools gemessen: die Matrix beginnt bei 224 px, das Fenster ist 1260 px hoch, die Leiste 54 px.
    vi.stubGlobal('innerHeight', 1260);
    const oben = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 224 } as DOMRect);
    const leiste = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(54);
    try {
      const rahmen = () => screen.getByRole('table').parentElement!.style.maxHeight;
      zeige4({ laden: () => Promise.resolve(daten([])) });
      await waitFor(() => expect(rahmen()).toBe('1020px')); // 1260 − 224 − 16
      cleanup();
      zeige4({ laden: () => Promise.resolve(daten([entwurf({ von: SPIKE })])) });
      await waitFor(() => expect(offenTexte()).not.toBeNull());
      // Die Leiste kommt nach dem ersten Messen – neu gemessen wird bei jeder Größenänderung der Seite.
      fireEvent(window, new Event('resize'));
      expect(rahmen()).toBe('942px'); // 1260 − 224 − 16 − (54 + 24)
    } finally {
      oben.mockRestore();
      leiste.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('Entwurf antippen öffnet das Fach – nur wo man die Schublade ändern darf', async () => {
    zeige4({ laden: () => Promise.resolve(daten([entwurf({ von: SPIKE })])) });
    fireEvent.click(await screen.findByRole('button', { name: /^Entwurf von Spike/ }));
    expect(screen.getByText(/^Eingetragen von Spike, /)).toBeTruthy();
    cleanup();
    zeige4({
      laden: () => Promise.resolve(daten([entwurf({ von: SPIKE })], { stand: 'nur-lesen' })),
    });
    await waitFor(() => expect(entwuerfeInMatrix()).toHaveLength(1));
    expect(screen.queryByRole('button', { name: /^Entwurf von Spike/ })).toBeNull();
  });

  it('veraltet: ChurchTools steht da, darunter das Schild; antippen → „Entwurf verwerfen“ mit Version, danach weg', async () => {
    const entfernen = vi.fn(() => Promise.resolve({ ok: true as const, entwurf: null }));
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([entwurf({ ort: { eventId: 20, serviceId: 7, index: 1 }, version: 4 })]),
        ),
      entfernen,
    });
    const schild = await screen.findByRole('button', {
      name: 'Entwurf veraltet: „Ben Test“ von Alwin',
    });
    expect(screen.getByText('Anna Test')).toBeTruthy();
    fireEvent.click(schild);
    expect(screen.getByText(/Anna Test hat dort zugesagt\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entwurf verwerfen' }));
    await waitFor(() =>
      expect(entfernen).toHaveBeenCalledWith(
        expect.anything(),
        3,
        { eventId: 20, serviceId: 7, index: 1 },
        4,
      ),
    );
    expect(await screen.findByText('Entwurf verworfen.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Entwurf veraltet/ })).toBeNull();
  });

  it('auch veraltet: Beim Eintragen stand dort jemand, inzwischen ist der Platz frei – Schild statt Entwurf', async () => {
    zeige4({
      laden: () => Promise.resolve(daten([entwurf({ gesehen: { art: 'anfrage', personId: 9 } })])),
    });
    expect(await screen.findByRole('button', { name: /^Entwurf veraltet/ })).toBeTruthy();
    expect(
      within(zeileVon('Licht')).getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }),
    ).toBeTruthy();
  });

  it('„Direkt zuteilen“ im Fach speichert denselben Entwurf mit neuem Modus und seiner Version', async () => {
    const speichern = vi.fn(
      (
        _d: EntwuerfeDaten,
        _g: number,
        e: Omit<Entwurf, 'zeit' | 'version'>,
        _erwartet: number | null,
      ) => Promise.resolve({ ok: true as const, entwurf: { ...e, zeit: 'jetzt', version: 2 } }),
    );
    zeige4({ laden: () => Promise.resolve(daten([entwurf({ von: SPIKE })])), speichern });
    fireEvent.click(await screen.findByRole('button', { name: /^Entwurf von Spike/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Direkt zuteilen' }));
    await waitFor(() => expect(speichern).toHaveBeenCalled());
    expect(speichern.mock.calls[0].slice(1)).toEqual([
      3,
      {
        ort: { eventId: 20, serviceId: 7, index: 2 },
        ziel: { art: 'person', personId: 46, name: 'Ben Test' },
        modus: 'direkt',
        gesehen: { art: 'frei' },
        von: ALWIN,
      },
      1,
    ]);
    expect(await screen.findByText('Ben Test wird beim Senden direkt zugeteilt.')).toBeTruthy();
    expect(entwuerfeInMatrix()).toEqual([
      'Entwurf von Alwin – noch nicht gesendet: Ben Testdirekt',
    ]);
  });

  it('„Andere Person wählen“: „Wer kann?“ ersetzt mit der Version und behält „direkt“; danach ist ein neues Eintragen wieder ohne Version', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '47', title: 'Finn Test' }, score: 0 }]);
    const speichern = vi.fn(
      (
        _d: EntwuerfeDaten,
        _g: number,
        e: Omit<Entwurf, 'zeit' | 'version'>,
        _erwartet: number | null,
      ) => Promise.resolve({ ok: true as const, entwurf: { ...e, zeit: 'jetzt', version: 8 } }),
    );
    zeige4({
      laden: () => Promise.resolve(daten([entwurf({ modus: 'direkt', version: 7 })])),
      speichern,
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Entwurf von Alwin/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Andere Person wählen' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Finn Test/ }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][2]).toMatchObject({
      ziel: { art: 'person', personId: 47, name: 'Finn Test' },
      modus: 'direkt',
    });
    expect(speichern.mock.calls[0][3]).toBe(7);
    // Ein anderer freier Platz danach: wieder neu (ohne Version), nicht „ersetzen“.
    fireEvent.click(
      await within(zeileVon('Ton')).findByRole('button', { name: /frei – Wer kann/ }),
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Finn Test/ }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(2));
    expect(speichern.mock.calls[1][3]).toBeNull();
    expect(speichern.mock.calls[1][2]).toMatchObject({ modus: 'anfrage' });
  });

  it('„Wer kann?“ zum Ersetzen geschlossen → das nächste Eintragen ist wieder neu', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '47', title: 'Finn Test' }, score: 0 }]);
    const speichern = vi.fn(() => Promise.resolve({ ok: true as const, entwurf: null }));
    zeige4({ laden: () => Promise.resolve(daten([entwurf({ version: 7 })])), speichern });
    fireEvent.click(await screen.findByRole('button', { name: /^Entwurf von Alwin/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Andere Person wählen' }));
    await screen.findByRole('button', { name: /^Finn Test/ });
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    fireEvent.click(
      await within(zeileVon('Ton')).findByRole('button', { name: /frei – Wer kann/ }),
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Finn Test/ }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect((speichern.mock.calls[0] as unknown[])[3]).toBeNull();
  });

  it('Leiste: zählt nur gültige Entwürfe, Einzahl/Mehrzahl, am Handy kurz; ohne Entwürfe keine Leiste', async () => {
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([
            entwurf(),
            entwurf({
              ort: { eventId: 20, serviceId: 6, index: null },
              ziel: { art: 'gast', name: 'Max' },
            }),
            entwurf({ ort: { eventId: 20, serviceId: 7, index: 1 } }), // veraltet – zählt nicht
          ]),
        ),
    });
    await waitFor(() =>
      expect(offenTexte()).toBe('2 Entwürfe noch nicht gesendetAlle verwerfenAnsehen und senden'),
    );
    cleanup();
    zeige4({ laden: () => Promise.resolve(daten([entwurf()])) });
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf noch nicht gesendet/));
    cleanup();
    const a = nachgebaut({ laden: () => Promise.resolve(daten([entwurf()])) });
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN4, wochen: 8 }}
        handy
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        entwuerfe={a}
      />,
    );
    await waitFor(() => expect(offenTexte()).toBe('1 EntwurfVerwerfenAnsehen & senden'));
    cleanup();
    const leer = zeige4({});
    await waitFor(() => expect(leer.laden).toHaveBeenCalled());
    await screen.findAllByRole('button', { name: /frei – Wer kann/ });
    expect(offenTexte()).toBeNull();
  });

  // ── „Alle verwerfen“ (18.11.2026) ────────────────────────────────────────
  it('„Alle verwerfen“: Rückfrage, dann jeden gezählten Entwurf entfernen (auch fremde), neu laden, Bescheid', async () => {
    const entfernen = vi.fn(() => Promise.resolve({ ok: true as const, entwurf: null }));
    const laden = vi.fn(() =>
      Promise.resolve(
        daten([
          entwurf({ version: 4 }),
          entwurf({
            ort: { eventId: 20, serviceId: 6, index: null },
            ziel: { art: 'gast', name: 'Max' },
            von: { personId: 19, name: 'Spike' },
            version: 9,
          }),
          entwurf({ ort: { eventId: 20, serviceId: 7, index: 1 } }), // veraltet – zählt nicht, bleibt
        ]),
      ),
    );
    zeige4({ laden, entfernen });
    await waitFor(() => expect(offenTexte()).toMatch(/^2 Entwürfe/));
    fireEvent.click(screen.getByRole('button', { name: 'Alle verwerfen' }));
    const frage = screen.getByRole('alertdialog');
    expect(within(frage).getByText('Alle 2 Entwürfe verwerfen?')).toBeTruthy();
    expect(frage.textContent).toMatch(/1 davon stammt von anderen Planern/);
    expect(entfernen).not.toHaveBeenCalled();
    fireEvent.click(within(frage).getByRole('button', { name: 'Verwerfen' }));
    expect(await screen.findByText('2 Entwürfe verworfen.')).toBeTruthy();
    expect(
      entfernen.mock.calls.map((c) => [
        (c as unknown[])[1],
        (c as unknown[])[2],
        (c as unknown[])[3],
      ]),
    ).toEqual([
      [3, { eventId: 20, serviceId: 7, index: 2 }, 4],
      [3, { eventId: 20, serviceId: 6, index: null }, 9],
    ]);
    expect(laden).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('„Alle verwerfen“ abgebrochen: nichts entfernt, nichts neu geladen', async () => {
    const entfernen = vi.fn();
    const laden = vi.fn(() => Promise.resolve(daten([entwurf()])));
    zeige4({ laden, entfernen });
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Alle verwerfen' }));
    expect(within(screen.getByRole('alertdialog')).getByText('Entwurf verwerfen?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(entfernen).not.toHaveBeenCalled();
    expect(laden).toHaveBeenCalledTimes(1);
  });

  it('„Alle verwerfen“ mit Konflikt: die anderen gehen weiter, der Bescheid nennt, was liegen blieb', async () => {
    const entfernen = vi
      .fn<EntwurfAnschluss['entfernen']>()
      .mockResolvedValueOnce({ ok: false, grund: 'konflikt', jetzt: entwurf({ version: 5 }) })
      .mockResolvedValueOnce({ ok: true, entwurf: null });
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([
            entwurf(),
            entwurf({
              ort: { eventId: 20, serviceId: 6, index: null },
              ziel: { art: 'gast', name: 'Max' },
            }),
          ]),
        ),
      entfernen,
    });
    await waitFor(() => expect(offenTexte()).toMatch(/^2 Entwürfe/));
    fireEvent.click(screen.getByRole('button', { name: 'Alle verwerfen' }));
    expect(screen.getByRole('alertdialog').textContent).not.toMatch(/anderen Planern/);
    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));
    expect(
      await screen.findByText(
        '1 verworfen, 1 nicht – inzwischen geändert oder gerade nicht erreichbar.',
      ),
    ).toBeTruthy();
    expect(entfernen).toHaveBeenCalledTimes(2);
  });

  it('„Alle verwerfen“ nimmt auch Entwürfe, die erst nach dem Laden angelegt wurden (Fund Test-Instanz 18.11.2026)', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const speichern = vi.fn(
      (_d: EntwuerfeDaten, _g: number, eingabe: Omit<Entwurf, 'zeit' | 'version'>) =>
        Promise.resolve({ ok: true as const, entwurf: { ...eingabe, zeit: 'jetzt', version: 1 } }),
    );
    const entfernen = vi.fn(() => Promise.resolve({ ok: true as const, entwurf: null }));
    zeige4({ speichern, entfernen });
    const licht = within(zeileVon('Licht'));
    fireEvent.click(await licht.findByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Ben Test/ }));
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Alle verwerfen' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Verwerfen' }),
    );
    expect(await screen.findByText('Entwurf verworfen.')).toBeTruthy();
    expect((entfernen.mock.calls as unknown[][]).map((c) => c.slice(1))).toEqual([
      [3, { eventId: 20, serviceId: 7, index: 2 }, 1],
    ]);
  });

  it('„Alle verwerfen“ nimmt die Gruppe aus der Zeile der Leiste – nicht aus `gruppeJe`', async () => {
    const d = daten([entwurf({ version: 2 })]);
    d.gruppeJe.clear();
    const entfernen = vi.fn(() => Promise.resolve({ ok: true as const, entwurf: null }));
    zeige4({ laden: () => Promise.resolve(d), entfernen });
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Alle verwerfen' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Verwerfen' }),
    );
    expect(await screen.findByText('Entwurf verworfen.')).toBeTruthy();
    expect((entfernen.mock.calls as unknown[][]).map((c) => c.slice(1))).toEqual([
      [3, { eventId: 20, serviceId: 7, index: 2 }, 2],
    ]);
  });

  // ── E4-4-2: Senden-Fach ──────────────────────────────────────────────────
  it('„Ansehen und senden“ öffnet das Fach mit genau den gezählten Entwürfen (eine Regel), samt Kategorie', async () => {
    const senden = gesendet();
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([entwurf(), entwurf({ ort: { eventId: 20, serviceId: 7, index: 1 } })]), // 2. veraltet
        ),
      senden,
    });
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen und senden' }));
    expect(screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))).toEqual([
      'Anfrage an Ben Test – Licht',
    ]);
    fireEvent.click(await screen.findByRole('button', { name: 'Jetzt senden (1)' }));
    await screen.findByText('Gesendet');
    expect(senden.mock.calls[0][1]).toEqual([{ entwurf: entwurf(), kategorie: 30 }]);
  });

  it('ohne Änderungsrecht auf die Schublade: keine Leiste – ein Entwurf ließe sich nach dem Senden nicht entfernen', async () => {
    const a = zeige4({
      laden: vi.fn(() => Promise.resolve(daten([entwurf()], { stand: 'nur-lesen' }))),
    });
    await waitFor(() => expect(a.laden).toHaveBeenCalled());
    await screen.findAllByRole('button', { name: /frei – Wer kann/ });
    expect(offenTexte()).toBeNull();
  });

  it('nach dem Senden: Entwürfe und Termine neu (ab heute über den Aufrufer); Abbrechen lädt nichts', async () => {
    const onAktualisieren = vi.fn();
    const laden = vi.fn(() => Promise.resolve(daten([entwurf()])));
    zeige4({ laden, senden: gesendet() }, { onAktualisieren });
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen und senden' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Abbrechen' }));
    expect(laden).toHaveBeenCalledTimes(1);
    expect(onAktualisieren).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen und senden' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Jetzt senden (1)' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fenster schließen' }));
    await waitFor(() => expect(laden).toHaveBeenCalledTimes(2));
    expect(onAktualisieren).toHaveBeenCalledTimes(1);
  });

  it('nach dem Senden im gewählten Monat: denselben Zeitraum neu laden – leise, die Matrix bleibt stehen', async () => {
    localStorage.setItem(
      'dienstplaner.planen.ansicht',
      JSON.stringify({ zeitraum: { art: 'monat', monat: '2026-11' } }),
    );
    let antwort: ((d: { zeilen: []; plan: Plan }) => void) | null = null;
    const ladeZeitraum = vi
      .fn<(von: string, bis: string) => Promise<{ zeilen: []; plan: Plan }>>()
      .mockResolvedValueOnce({ zeilen: [], plan: PLAN4 })
      .mockImplementation(() => new Promise((r) => (antwort = r)));
    const onAktualisieren = vi.fn();
    zeige4(
      { laden: () => Promise.resolve(daten([entwurf()])), senden: gesendet() },
      { ladeZeitraum, onAktualisieren },
    );
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen und senden' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Jetzt senden (1)' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fenster schließen' }));
    await waitFor(() => expect(ladeZeitraum).toHaveBeenCalledTimes(2));
    expect(ladeZeitraum).toHaveBeenLastCalledWith('2026-11-01', '2026-11-30');
    expect(onAktualisieren).not.toHaveBeenCalled();
    // Noch keine Antwort – die Matrix steht weiter da (kein „wird geladen“).
    expect(screen.getAllByRole('button', { name: /frei – Wer kann/ }).length).toBeGreaterThan(0);
    await act(async () => antwort!({ zeilen: [], plan: PLAN4 }));
  });

  // ── E4-5-2: belegter Platz – zurückziehen oder ersetzen ─────────────────────
  const ANNA_KNOPF = 'Anna Test – zugesagt: zurückziehen oder ersetzen';
  const gespeichert = () =>
    vi.fn((_d: EntwuerfeDaten, _g: number, e: Omit<Entwurf, 'version' | 'zeit'>) =>
      Promise.resolve({
        ok: true as const,
        entwurf: { ...e, zeit: '2026-10-15T10:00:00.000Z', version: 1 },
      }),
    );

  it('Belegten Platz antippen → Fenster; „Zurückziehen“ speichert „frei“ mit dem, was jetzt dort steht', async () => {
    const speichern = gespeichert();
    zeige4({ speichern });
    fireEvent.click(await screen.findByRole('button', { name: ANNA_KNOPF }));
    expect(screen.getByText(/– hat zugesagt\./)).toBeTruthy();
    expect(screen.getByText(/ChurchTools sagt Anna Test nicht Bescheid/)).toBeTruthy();
    expect(
      screen.getByText(/Anna Test bekommt von ChurchTools „Du wurdest … ausgetragen“/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurückziehen' }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0].slice(1)).toEqual([
      3,
      {
        ort: { eventId: 20, serviceId: 7, index: 1 },
        ziel: { art: 'frei' },
        modus: 'anfrage',
        gesehen: { art: 'zusage', personId: 5 },
        von: ALWIN,
      },
      null,
    ]);
    expect(
      await screen.findByText('Anna Test wird beim Senden zurückgezogen – noch nicht gesendet.'),
    ).toBeTruthy();
    // Danach steht dort der Entwurf (rot, durchgestrichen) statt des Knopfs.
    expect(
      screen.getByRole('button', { name: 'Entwurf von Alwin: Anna Test zurückziehen' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: ANNA_KNOPF })).toBeNull();
  });

  it('„Andere Person wählen“ → „Wer kann?“ mit „statt“; der Entwurf merkt sich, wer dort stand', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const speichern = gespeichert();
    zeige4({ speichern });
    fireEvent.click(await screen.findByRole('button', { name: ANNA_KNOPF }));
    fireEvent.click(screen.getByRole('button', { name: 'Andere Person wählen' }));
    expect(await screen.findByText(/· statt Anna Test/)).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: /^Ben Test/ }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect((speichern.mock.calls[0][2] as Entwurf).gesehen).toEqual({ art: 'zusage', personId: 5 });
    expect(
      await screen.findByText('Ben Test statt Anna Test eingetragen – noch nicht gesendet.'),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Entwurf von Alwin: Ben Test statt Anna Test' }),
    ).toBeTruthy();
  });

  it('„Wer kann?“ vom belegten Platz: „‹“ führt dorthin zurück, das X schließt (02.11.2026)', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    zeige4({ speichern: gespeichert() });
    fireEvent.click(await screen.findByRole('button', { name: ANNA_KNOPF }));
    fireEvent.click(screen.getByRole('button', { name: 'Andere Person wählen' }));
    expect(await screen.findByText(/· statt Anna Test/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.queryByText(/· statt Anna Test/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Zurückziehen' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Andere Person wählen' }));
    await screen.findByText(/· statt Anna Test/);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('nach dem Eintragen ist die Herkunft vergessen: „Wer kann?“ am freien Platz hat kein „‹“', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const speichern = gespeichert();
    zeige4({ speichern });
    fireEvent.click(await screen.findByRole('button', { name: ANNA_KNOPF }));
    fireEvent.click(screen.getByRole('button', { name: 'Andere Person wählen' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Ben Test/ }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(
      within(zeileVon('Licht')).getByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }),
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
  });

  it('„Wer kann?“ aus dem Entwurf: „‹“ öffnet den Entwurf wieder (02.11.2026)', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '47', title: 'Finn Test' }, score: 0 }]);
    zeige4({ laden: () => Promise.resolve(daten([entwurf({ modus: 'direkt', version: 7 })])) });
    fireEvent.click(await screen.findByRole('button', { name: /^Entwurf von Alwin/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Andere Person wählen' }));
    await screen.findByRole('button', { name: /^Finn Test/ });
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.queryByRole('button', { name: /^Finn Test/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Andere Person wählen' })).toBeTruthy();
  });

  it('liegt dort ein veralteter Entwurf, ist der Platz kein Knopf – erst den Entwurf verwerfen (Schild)', async () => {
    zeige4({
      laden: () =>
        Promise.resolve(daten([entwurf({ ort: { eventId: 20, serviceId: 7, index: 1 } })])),
    });
    expect(await screen.findByRole('button', { name: /^Entwurf veraltet/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: ANNA_KNOPF })).toBeNull();
  });

  it('Konflikt beim Zurückziehen (eben hat jemand einen Entwurf angelegt) → sagt es, Fenster bleibt', async () => {
    const speichern = vi.fn(() =>
      Promise.resolve({ ok: false as const, grund: 'konflikt' as const, jetzt: null }),
    );
    zeige4({ speichern });
    fireEvent.click(await screen.findByRole('button', { name: ANNA_KNOPF }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurückziehen' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/eben jemand einen Entwurf/);
    expect(screen.getByRole('button', { name: 'Zurückziehen' })).toBeTruthy();
  });

  it('nicht antippbar: wo man nicht plant, bei verborgenem Namen – und ohne Änderungsrecht nur der Hinweis', async () => {
    const roh = (personId: number, name: string) =>
      [
        {
          id: 20,
          name: 'Gottesdienst',
          startDate: '2026-11-08T09:00:00Z',
          endDate: '2026-11-08T10:30:00Z',
          eventServices: [{ serviceId: 7, personId, name, isAccepted: true, index: null }],
        },
      ] as RohTermin[];
    const opt = (planbar: boolean) => ({
      ichId: 1,
      dienste: DIENSTE,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: () => planbar,
      ganzSichtbar: () => true,
    });
    const anzeigen = (plan: Plan, laden = () => Promise.resolve(daten()), handy = false) =>
      render(
        <Planen
          ladeZauberRegeln={keineRegel}
          zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
          handy={handy}
          onNochmal={() => {}}
          onMehr={() => {}}
          {...ZUSATZ}
          entwuerfe={nachgebaut({ laden })}
        />,
      );
    anzeigen(planAus(roh(5, 'Anna Test'), opt(false)));
    // Was man nicht plant, ist zugeklappt – aufklappen, dann steht Anna da, aber nicht antippbar.
    fireEvent.click(await screen.findByRole('button', { name: /Technik/, expanded: false }));
    expect(await screen.findByText('Anna Test')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /zurückziehen oder ersetzen/ })).toBeNull();
    cleanup();
    // Am Handy dieselbe Regel (eigene Stelle im Code) – erst mit Planrecht antippbar.
    anzeigen(planAus(roh(5, 'Anna Test'), opt(true)), undefined, true);
    expect(await screen.findByRole('button', { name: /^Anna Test – zugesagt/ })).toBeTruthy();
    cleanup();
    anzeigen(planAus(roh(5, 'Anna Test'), opt(false)), undefined, true);
    fireEvent.click(await screen.findByRole('button', { name: /Technik/, expanded: false }));
    expect(await screen.findByText('Anna Test')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /zurückziehen oder ersetzen/ })).toBeNull();
    cleanup();
    anzeigen(planAus(roh(-2, 'Geheim'), opt(true)));
    expect(await screen.findByText('Nicht sichtbar')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /zurückziehen oder ersetzen/ })).toBeNull();
    cleanup();
    anzeigen(planAus(roh(5, 'Anna Test'), opt(true)), () =>
      Promise.resolve(daten([], { stand: 'nur-lesen' })),
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Anna Test – zugesagt/ }));
    await waitFor(() => expect(screen.getByText(/ansehen, aber nicht ändern/)).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Zurückziehen' })).toBeNull();
  });

  it('Senden-Fach: wer dort steht, kommt mit (aus derselben Matrix)', async () => {
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([
            entwurf({
              ort: { eventId: 20, serviceId: 7, index: 1 },
              ziel: { art: 'frei' },
              gesehen: { art: 'zusage', personId: 5 },
            }),
          ]),
        ),
    });
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen und senden' }));
    expect(screen.getByRole('checkbox', { name: 'Zurückziehen: Anna Test – Licht' })).toBeTruthy();
    expect(screen.getByText(/1 zurückgezogen/)).toBeTruthy();
  });

  // ── E4-5-3: Anzahl der Plätze (Regler) ───────────────────────────────────────
  it('Regler in der Gruppenzeile → Plätze-Fach; Entwürfe auf freien Plätzen halten die Zahl fest („−“), „+“ geht immer', async () => {
    zeige4({ laden: () => Promise.resolve(daten([entwurf()])) }); // Entwurf an Licht Platz 2
    await waitFor(() => expect(entwuerfeInMatrix()).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Plätze Technik am So, 08.11. ändern' }));
    expect(screen.getByText('Technik · Plätze')).toBeTruthy();
    expect(screen.getByText('Gottesdienst · So, 08.11.')).toBeTruthy();
    expect(screen.getByLabelText('Licht: 2 Plätze')).toBeTruthy();
    expect(screen.getByLabelText('Ton: 1 Plätze')).toBeTruthy();
    // Licht: Anna belegt Platz 1, der Entwurf liegt auf dem freien Platz 2 → „−“ stoppt dort; „+“ geht (19.11.2026: der
    // Dienstplaner trägt die Entwürfe nach der Änderung selbst um).
    expect(screen.getByRole('button', { name: 'Licht: ein Platz weniger' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'Licht: ein Platz mehr' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(screen.getByText(/Auf den freien Plätzen liegen Entwürfe/)).toBeTruthy();
    cleanup();
    // Ein Entwurf an einem BELEGTEN Platz (zurückziehen) hält die Zahl nicht fest: Anna steht schon dort.
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([
            entwurf({
              ort: { eventId: 20, serviceId: 7, index: 1 },
              ziel: { art: 'frei' },
              gesehen: { art: 'zusage', personId: 5 },
            }),
          ]),
        ),
    });
    expect(
      await screen.findByRole('button', { name: 'Entwurf von Alwin: Anna Test zurückziehen' }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Plätze Technik am So, 08.11. ändern' }));
    expect(screen.getByRole('button', { name: 'Licht: ein Platz mehr' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(screen.getByRole('button', { name: 'Licht: ein Platz weniger' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(screen.getByRole('button', { name: 'Ton: ein Platz weniger' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('„+“ speichert über den Anschluss (Termin, Dienst, gesehen, neu) und lädt die Termine SOFORT leise neu (19.11.2026)', async () => {
    const onAktualisieren = vi.fn();
    const anzahl = vi.fn(() => Promise.resolve({ ok: true as const, anzahl: 2 }));
    zeige4({ anzahl }, { onAktualisieren });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Plätze Technik am So, 08.11. ändern' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ton: ein Platz mehr' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalledWith(20, 6, 1, 2));
    expect(await screen.findByText('Ton: jetzt 2 Plätze.')).toBeTruthy();
    // Nicht erst beim Schließen: sonst rechnet das offene Fach mit neuen Entwürfen auf alten Plätzen (`usePlaetzeFrisch`).
    expect(onAktualisieren).toHaveBeenCalledTimes(1);
    // Bis der neue Plan da ist (hier kommt keiner), sind die Knöpfe aus – Schließen geht trotzdem.
    expect(screen.getByRole('button', { name: 'Ton: ein Platz mehr' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'Ton: ein Platz weniger' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(screen.queryByRole('button', { name: 'Ton: ein Platz mehr' })).toBeNull();
    expect(onAktualisieren).toHaveBeenCalledTimes(2);
  });

  it('im Plätze-Fach nur die Dienste, die man plant (Planrecht je Dienst)', async () => {
    const plan = planAus(
      [
        {
          id: 20,
          name: 'Gottesdienst',
          startDate: '2026-11-08T09:00:00Z',
          endDate: '2026-11-08T10:30:00Z',
          eventServices: [
            { serviceId: 7, personId: null, name: null, index: null },
            { serviceId: 6, personId: null, name: null, index: null },
          ],
        },
      ] as RohTermin[],
      {
        ichId: 1,
        dienste: DIENSTE,
        dienstgruppen: GRUPPEN,
        zeitzone: 'Europe/Berlin',
        planbar: (d) => d.id === 7,
        ganzSichtbar: () => true,
      },
    );
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        entwuerfe={nachgebaut()}
      />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Plätze Technik am So, 08.11. ändern' }),
    );
    expect(screen.getByLabelText('Licht: 1 Plätze')).toBeTruthy();
    expect(screen.queryByLabelText('Ton: 1 Plätze')).toBeNull();
  });

  it('kein Regler, wo man nicht plant und an abgesagten Terminen; ohne Änderung kein Neuladen', async () => {
    const roh = (abgesagt: boolean) =>
      [
        {
          id: 20,
          name: 'Gottesdienst',
          startDate: '2026-11-08T09:00:00Z',
          endDate: '2026-11-08T10:30:00Z',
          isCanceled: abgesagt,
          eventServices: [{ serviceId: 7, personId: null, name: null, index: null }],
        },
      ] as RohTermin[];
    const opt = (planbar: boolean) => ({
      ichId: 1,
      dienste: DIENSTE,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: () => planbar,
      ganzSichtbar: () => true,
    });
    const anzeigen = (plan: Plan, handy = false, onAktualisieren = vi.fn()) => {
      render(
        <Planen
          ladeZauberRegeln={keineRegel}
          zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
          handy={handy}
          onNochmal={() => {}}
          onMehr={() => {}}
          {...ZUSATZ}
          entwuerfe={nachgebaut()}
          onAktualisieren={onAktualisieren}
        />,
      );
      return onAktualisieren;
    };
    const regler = () => screen.queryAllByRole('button', { name: /^Plätze .* ändern$/ });
    anzeigen(planAus(roh(false), opt(false)));
    await screen.findAllByText('Gottesdienst');
    expect(regler()).toEqual([]);
    cleanup();
    anzeigen(planAus(roh(true), opt(true)));
    await screen.findAllByText('Gottesdienst');
    expect(regler()).toEqual([]);
    cleanup();
    // Am Handy dieselbe Regel (eigene Stelle im Code); Öffnen und ohne Änderung schließen lädt nichts neu.
    const neu = anzeigen(planAus(roh(false), opt(true)), true);
    fireEvent.click(await screen.findByRole('button', { name: /^Plätze Technik am .* ändern$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(neu).not.toHaveBeenCalled();
  });

  // ── #582: Entwürfe ohne Platz und alte Entwürfe ─────────────────────────────
  it('Platznummer passt nicht mehr → Schild „Entwurf ohne Platz“; antippen → Grund, verwerfen mit der Gruppe', async () => {
    const entfernen = vi.fn(() => Promise.resolve({ ok: true as const, entwurf: null }));
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([
            entwurf({ ort: { eventId: 20, serviceId: 7, index: 3 } }), // Licht hat nur 1 und 2
            entwurf({ ort: { eventId: 20, serviceId: 6, index: 1 } }), // Ton: ein Platz ohne Nummer
            entwurf(), // Licht Platz 2 – den gibt es: kein Schild, sondern der Entwurf selbst
          ]),
        ),
      entfernen,
    });
    const schilder = await screen.findAllByRole('button', { name: /^Entwurf ohne Platz/ });
    expect(schilder).toHaveLength(2);
    expect(
      within(zeileVon('Licht')).getAllByRole('button', { name: /^Entwurf ohne Platz/ }),
    ).toHaveLength(1);
    fireEvent.click(schilder[0]);
    expect(screen.getByText(/Diesen Platz gibt es so nicht mehr/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entwurf verwerfen' }));
    await waitFor(() => expect(entfernen).toHaveBeenCalledTimes(1));
    expect((entfernen.mock.calls[0] as unknown[]).slice(1)).toEqual([
      3,
      { eventId: 20, serviceId: 7, index: 3 },
      1,
    ]);
    // Ohne passenden Platz zählt er nicht als „noch nicht gesendet“ (wird nie gesendet) – nur der gültige.
    expect(offenTexte()).toMatch(/^1 Entwurf/);
  });

  it('Termin nicht geladen → nachfragen: gelöscht und vorbei sind „alt“, künftig und unbekannt nicht', async () => {
    const termine = vi.fn(() =>
      Promise.resolve(
        new Map<number, TerminStand>([
          [90, { art: 'da', name: 'Gottesdienst', tag: '2026-10-04' }],
          [91, { art: 'weg' }],
          [92, { art: 'da', name: 'Gottesdienst', tag: '2026-12-06' }],
          [93, { art: 'unbekannt' }],
        ]),
      ),
    );
    zeige4({
      laden: () =>
        Promise.resolve(
          daten(
            [90, 91, 92, 93].map((ev) =>
              entwurf({ ort: { eventId: ev, serviceId: 7, index: null } }),
            ),
          ),
        ),
      termine,
    });
    expect((await screen.findByRole('status', { name: 'Alte Entwürfe' })).textContent).toMatch(
      /^2 alte Entwürfe/,
    );
    expect(termine).toHaveBeenCalledWith([90, 91, 92, 93]);
    expect(termine).toHaveBeenCalledTimes(1);
  });

  it('kommen die Termine in zwei Runden, bleibt die erste bekannt – kein Hin und Her beim Nachfragen', async () => {
    // Erst nur 90 (91 fehlt in der Antwort), dann 91 – danach ist nichts mehr „fremd“.
    const termine = vi.fn((ids: number[]) =>
      Promise.resolve(
        new Map<number, TerminStand>(
          ids.includes(90)
            ? [[90, { art: 'weg' }]]
            : [[91, { art: 'da', name: 'Gottesdienst', tag: '2026-10-04' }]],
        ),
      ),
    );
    zeige4({
      laden: () =>
        Promise.resolve(
          daten([90, 91].map((ev) => entwurf({ ort: { eventId: ev, serviceId: 7, index: null } }))),
        ),
      termine,
    });
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Alte Entwürfe' }).textContent).toMatch(
        /^2 alte Entwürfe/,
      ),
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(termine.mock.calls).toEqual([[[90, 91]], [[91]]]);
  });

  it('Dienst gehört nicht mehr zum Termin → alt; „Alle verwerfen“ mit der Gruppe der Schublade, danach neu laden', async () => {
    const plan = planAus(
      [
        {
          id: 20,
          name: 'Gottesdienst',
          startDate: '2026-11-08T09:00:00Z',
          endDate: '2026-11-08T10:30:00Z',
          eventServices: [{ serviceId: 6, personId: null, name: null, index: null }],
        },
        {
          id: 21,
          name: 'Gebetsabend',
          startDate: '2026-11-12T17:00:00Z',
          endDate: '2026-11-12T18:00:00Z',
          eventServices: [{ serviceId: 7, personId: null, name: null, index: null }],
        },
      ] as RohTermin[],
      {
        ichId: 1,
        dienste: DIENSTE,
        dienstgruppen: GRUPPEN,
        zeitzone: 'Europe/Berlin',
        planbar: (d) => d.dienstgruppeId === 3,
        ganzSichtbar: () => true,
      },
    );
    const laden = vi.fn(() =>
      Promise.resolve(daten([entwurf({ ort: { eventId: 21, serviceId: 6, index: null } })])),
    );
    const entfernen = vi.fn(() => Promise.resolve({ ok: true as const, entwurf: null }));
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        entwuerfe={nachgebaut({ laden, entfernen })}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Ansehen' }));
    expect(
      screen.getByText(/Gebetsabend, Do, 12\.11\. – Dienst gehört nicht mehr zum Termin/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));
    await waitFor(() => expect(entfernen).toHaveBeenCalledTimes(1));
    expect((entfernen.mock.calls[0] as unknown[]).slice(1)).toEqual([
      3,
      { eventId: 21, serviceId: 6, index: null },
      1,
    ]);
    fireEvent.click(await screen.findByRole('button', { name: 'Fenster schließen' }));
    await waitFor(() => expect(laden).toHaveBeenCalledTimes(2));
  });

  it('alte Entwürfe nur aus Schubladen, die man ändern darf', async () => {
    const termine = vi.fn(() =>
      Promise.resolve(new Map<number, TerminStand>([[91, { art: 'weg' }]])),
    );
    const a = zeige4({
      laden: vi.fn(() =>
        Promise.resolve(
          daten([entwurf({ ort: { eventId: 91, serviceId: 7, index: null } })], {
            stand: 'nur-lesen',
          }),
        ),
      ),
      termine,
    });
    await waitFor(() => expect(termine).toHaveBeenCalled());
    await waitFor(() => expect(a.laden).toHaveBeenCalled());
    expect(screen.queryByRole('status', { name: 'Alte Entwürfe' })).toBeNull();
  });

  // ── Prüfung mit zwei Planern (16.10.2026): Funde a und b ─────────────────────
  it('a) Konflikt im Entwurfs-Fach → das Fach zeigt die neue Fassung, der Hinweis nennt sie', async () => {
    const SPIKE_X = { personId: 19, name: 'Spike' };
    const neu = entwurf({ von: SPIKE_X, modus: 'direkt', version: 2 });
    const entfernen = vi.fn(() =>
      Promise.resolve({ ok: false as const, grund: 'konflikt' as const, jetzt: neu }),
    );
    zeige4({ laden: () => Promise.resolve(daten([entwurf({ von: SPIKE_X })])), entfernen });
    fireEvent.click(await screen.findByRole('button', { name: /^Entwurf von Spike/ }));
    expect(
      screen.getByRole('button', { name: 'Anfrage senden' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Entfernen' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Spike hat diesen Entwurf eben geändert: Direkt zuteilen: Ben Test.',
    );
    expect(
      screen.getByRole('button', { name: 'Direkt zuteilen' }).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('b) Senden ohne Erfolg, aber mit Konflikt → Entwürfe und Termine laden trotzdem neu', async () => {
    const onAktualisieren = vi.fn();
    const laden = vi.fn(() => Promise.resolve(daten([entwurf()])));
    const senden = vi.fn(
      (_d: EntwuerfeDaten, e: readonly unknown[], melde: (i: number, r: SendeErgebnis) => void) => {
        const r: SendeErgebnis = { art: 'nicht-gesendet', grund: 'konflikt' };
        e.forEach((_, i) => melde(i, r));
        return Promise.resolve(e.map(() => r));
      },
    );
    zeige4({ laden, senden }, { onAktualisieren });
    await waitFor(() => expect(offenTexte()).toMatch(/^1 Entwurf/));
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen und senden' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Jetzt senden (1)' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fenster schließen' }));
    await waitFor(() => expect(laden).toHaveBeenCalledTimes(2));
    expect(onAktualisieren).toHaveBeenCalledTimes(1);
  });

  // ── Zauberstab (E5-2) ──────────────────────────────────────────────────────
  const zauberKnoepfe = () =>
    screen
      .queryAllByRole('button', { name: /^Automatische Planung/ })
      .map((b) => b.getAttribute('aria-label'));

  it('Zauberstab (E5-2): in der Gruppenzeile, wo etwas frei ist und man eintragen darf – nicht bei „nur ansehen“', async () => {
    zeige4({});
    await waitFor(() =>
      expect(zauberKnoepfe()).toEqual(['Automatische Planung Technik am So, 08.11.']),
    );
  });

  it('Zauberstab: nicht, wenn alle freien Plätze einen Entwurf haben, die Schublade nur lesbar ist oder der Termin vorbei ist', async () => {
    const zweiEntwuerfe = daten([
      entwurf(),
      entwurf({ ort: { eventId: 20, serviceId: 6, index: null } }),
    ]);
    zeige4({ laden: () => Promise.resolve(zweiEntwuerfe) });
    await waitFor(() => expect(entwuerfeInMatrix()).toHaveLength(2));
    expect(zauberKnoepfe()).toEqual([]);
    cleanup();

    zeige4({ laden: () => Promise.resolve(daten([], { stand: 'nur-lesen' })) });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Plätze Technik/ })).toBeTruthy(),
    );
    expect(zauberKnoepfe()).toEqual([]);
    cleanup();

    zeige4({}, { heute: '2026-11-09' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Plätze Technik/ })).toBeTruthy(),
    );
    expect(zauberKnoepfe()).toEqual([]);
    cleanup();

    // Abgesagt: dort plant niemand – auf die geladenen Entwürfe warten, dann zählen.
    const anschluss = zeige4(
      {},
      {
        zustand: {
          art: 'fertig',
          zeilen: [],
          plan: { ...PLAN4, spalten: PLAN4.spalten.map((x) => ({ ...x, abgesagt: true })) },
          wochen: 8,
        },
      },
    );
    await waitFor(() => expect(anschluss.laden).toHaveBeenCalled());
    await act(async () => {});
    expect(zauberKnoepfe()).toEqual([]);
  });

  it('Zauberstab übernehmen: je Vorschlag ein Entwurf (Anfrage, „gesehen“ = frei, neu) – danach in der Matrix', async () => {
    laden.mockResolvedValue([
      { person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 },
      { person: { domainIdentifier: '47', title: 'Clara Test' }, score: -5 },
    ]);
    const speichern = vi.fn(
      (_d: EntwuerfeDaten, _g: number, e: EntwurfEingabe, _v: number | null) =>
        Promise.resolve<EntwurfErgebnis>({
          ok: true,
          entwurf: { ...e, zeit: '2026-10-16T12:00:00.000Z', version: 1 },
        }),
    );
    zeige4({ speichern });
    fireEvent.click(
      await screen.findByRole('button', { name: /^Automatische Planung Technik am/ }),
    );
    // In der Reihenfolge der Matrix: Licht Platz 2, dann Ton. Ben ist der Beste, aber nur einmal am Tag – Ton bekommt Clara.
    fireEvent.click(await screen.findByRole('button', { name: '2 als Entwurf übernehmen' }));
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(2));
    expect(speichern.mock.calls.map((c) => [c[1], c[2], c[3]])).toEqual([
      [
        3,
        {
          ort: { eventId: 20, serviceId: 7, index: 2 },
          ziel: { art: 'person', personId: 46, name: 'Ben Test' },
          modus: 'anfrage',
          gesehen: { art: 'frei' },
          von: ALWIN,
        },
        null,
      ],
      [
        3,
        {
          ort: { eventId: 20, serviceId: 6, index: null },
          ziel: { art: 'person', personId: 47, name: 'Clara Test' },
          modus: 'anfrage',
          gesehen: { art: 'frei' },
          von: ALWIN,
        },
        null,
      ],
    ]);
    await screen.findByText('2 Vorschläge als Entwurf eingetragen – noch nicht gesendet.');
    expect(entwuerfeInMatrix()).toHaveLength(2);
    expect(zauberKnoepfe()).toEqual([]);
  });

  it('Zauberstab im Gruppenkopf für alle gezeigten Termine (ab zwei) – am Handy nur je Termin', async () => {
    const zwei = planAus(
      [20, 21].map((id, n) => ({
        id,
        name: 'Gottesdienst',
        startDate: `2026-11-${String(8 + 7 * n).padStart(2, '0')}T09:00:00Z`,
        endDate: `2026-11-${String(8 + 7 * n).padStart(2, '0')}T10:30:00Z`,
        eventServices: [{ serviceId: 6, personId: null, name: null }],
      })),
      {
        ichId: 1,
        dienste: DIENSTE,
        dienstgruppen: GRUPPEN,
        zeitzone: 'Europe/Berlin',
        planbar: (d) => d.dienstgruppeId === 3,
        ganzSichtbar: () => true,
      },
    );
    const zeige2 = (handy: boolean) =>
      render(
        <Planen
          ladeZauberRegeln={keineRegel}
          zustand={{ art: 'fertig', zeilen: [], plan: zwei, wochen: 8 }}
          handy={handy}
          onNochmal={() => {}}
          onMehr={() => {}}
          {...ZUSATZ}
          entwuerfe={nachgebaut()}
        />,
      );
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    zeige2(false);
    await waitFor(() =>
      expect(zauberKnoepfe()).toEqual([
        'Automatische Planung Technik für alle gezeigten Termine',
        'Automatische Planung Technik am So, 08.11.',
        'Automatische Planung Technik am So, 15.11.',
      ]),
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Automatische Planung Technik für alle gezeigten Termine',
      }),
    );
    expect(await screen.findByText('So, 08.11. – So, 15.11. · 2 Termine')).toBeTruthy();
    await screen.findByText('2 Vorschläge'); // Ben an beiden Sonntagen (andere Tage, eine Woche Abstand)
    cleanup();

    zeige2(true);
    await waitFor(() =>
      expect(zauberKnoepfe()).toEqual(['Automatische Planung Technik am So, 08.11.']),
    );
  });

  it('Zauberstab: Entwürfe anderer Gruppen zählen nicht mit (ChurchTools zählt je Dienstgruppe)', async () => {
    laden.mockResolvedValue([
      { person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 },
      { person: { domainIdentifier: '47', title: 'Clara Test' }, score: -5 },
    ]);
    const fremd = entwurf({ ort: { eventId: 20, serviceId: 1, index: null } }); // Ben, Predigt (Programm)
    const d = daten([fremd]);
    d.gruppeJe.set('20|1|-', 1);
    zeige4({ laden: () => Promise.resolve(d) });
    fireEvent.click(
      await screen.findByRole('button', { name: /^Automatische Planung Technik am/ }),
    );
    await screen.findByText('2 Vorschläge');
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: /^Licht/ }).selectedOptions[0]
        .textContent,
    ).toBe('Ben Test (0×)');
  });

  it('Zauberstab: Konflikt beim Übernehmen → was der andere eingetragen hat, steht sofort in der Matrix', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const anderer = entwurf({
      ort: { eventId: 20, serviceId: 7, index: 2 },
      ziel: { art: 'gast', name: 'Max' },
      von: { personId: 19, name: 'Spike' },
    });
    const speichern = vi.fn(() =>
      Promise.resolve<EntwurfErgebnis>({ ok: false, grund: 'konflikt', jetzt: anderer }),
    );
    zeige4({ speichern });
    fireEvent.click(
      await screen.findByRole('button', { name: /^Automatische Planung Technik am/ }),
    );
    fireEvent.click(await screen.findByRole('button', { name: '1 als Entwurf übernehmen' }));
    await screen.findByText(/0 eingetragen/);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    await waitFor(() =>
      expect(entwuerfeInMatrix()).toEqual([
        'Entwurf von Spike – noch nicht gesendet: MaxGastSpike',
      ]),
    );
  });

  it('Zauberstab am Termin, an dem man nur Admin ist: Vorschläge ja, Stift nein (Vorlieben gehören zur Gruppe)', async () => {
    laden.mockResolvedValue([{ person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 }]);
    const nurAdmin = planAus(
      [
        {
          id: 22,
          name: 'Gottesdienst',
          startDate: '2026-11-15T09:00:00Z',
          endDate: '2026-11-15T10:30:00Z',
          adminIds: [1],
          eventServices: [{ serviceId: 1, personId: null, name: null }],
        },
      ] as RohTermin[],
      {
        ichId: 1,
        dienste: DIENSTE,
        dienstgruppen: GRUPPEN,
        zeitzone: 'Europe/Berlin',
        planbar: (d) => d.dienstgruppeId === 3,
        ganzSichtbar: () => true,
      },
    );
    const d = daten();
    d.schubladen.set(1, {
      gruppe: { id: 1, name: 'Programm', fuerAlle: false },
      kategorie: 31,
      stand: 'bereit',
    });
    zeige4(
      { laden: () => Promise.resolve(d) },
      { zustand: { art: 'fertig', zeilen: [], plan: nurAdmin, wochen: 8 } },
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /^Automatische Planung Programm am/ }),
    );
    await screen.findByText('1 Vorschlag');
    expect(screen.queryByRole('button', { name: /^Vorlieben von/ })).toBeNull();
  });

  it('Zauberstab: vorhandene Entwürfe der Gruppe zählen mit – Ben hat am Tag schon einen', async () => {
    laden.mockResolvedValue([
      { person: { domainIdentifier: '46', title: 'Ben Test' }, score: 0 },
      { person: { domainIdentifier: '47', title: 'Clara Test' }, score: -5 },
    ]);
    zeige4({ laden: () => Promise.resolve(daten([entwurf()])) }); // Ben auf Licht Platz 2
    fireEvent.click(
      await screen.findByRole('button', { name: /^Automatische Planung Technik am/ }),
    );
    await screen.findByText('1 Vorschlag');
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: /^Ton/ }).selectedOptions[0]
        .textContent,
    ).toBe('Clara Test (0×)');
    expect(screen.getByText(/1 Platz mit Entwurf bleibt|1 Platz mit Entwurf bleiben/)).toBeTruthy();
  });
});

describe('Planen → Termin-Ansicht (E6-1b)', () => {
  it('Computer: der Name im Spaltenkopf öffnet den Termin', () => {
    const onTermin = vi.fn();
    zeige(false, onTermin);
    fireEvent.click(screen.getByRole('button', { name: 'Gebetsabend' }));
    expect(onTermin).toHaveBeenCalledWith(11);
    expect(screen.getByRole('button', { name: 'Gottesdienst' }).title).toBe(
      'Gottesdienst öffnen – Ablauf und Dienste',
    );
  });

  it('Handy: „Ablauf & Dienste“ im Kopf des gewählten Termins', () => {
    const onTermin = vi.fn();
    zeige(true, onTermin);
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf & Dienste' }));
    expect(onTermin).toHaveBeenCalledWith(10);
    const leiste = within(screen.getByRole('group', { name: 'Termine' }));
    fireEvent.click(leiste.getAllByRole('button')[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Ablauf & Dienste' }));
    expect(onTermin).toHaveBeenLastCalledWith(11);
  });
});

describe('Planen – von der Startseite: eine Gruppe, nächste 6 Wochen (Wunsch 7, 11.11.2026)', () => {
  afterEach(() => localStorage.clear());
  const ANSICHT = 'dienstplaner.planen.ansicht';
  function zeigeF(fokusGruppe: number | null = 3, handy = false) {
    const laden = vi.fn(() => Promise.resolve({ zeilen: [] as [], plan: PLAN2 }));
    const onFokusEnde = vi.fn();
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN2, wochen: 8 }}
        handy={handy}
        onNochmal={() => {}}
        onMehr={() => {}}
        {...ZUSATZ}
        ladeZeitraum={laden}
        fokusGruppe={fokusGruppe}
        onFokusEnde={onFokusEnde}
      />,
    );
    return { laden, onFokusEnde };
  }
  const hinweis = () => screen.findByRole('status', { name: 'Von der Startseite' });

  it('lädt genau die Tage der Karte „Planen“ und zeigt nur diese Gruppe – oben steht es', async () => {
    const { laden } = zeigeF();
    expect(laden).toHaveBeenCalledWith('2026-10-14', '2026-11-24');
    expect((await hinweis()).textContent).toMatch(/^Nur Technik · nächste 6 Wochen/);
    expect(tabelle().getByRole('button', { name: /Technik/ })).toBeTruthy();
    expect(tabelle().queryByRole('button', { name: /Programm/ })).toBeNull();
  });

  it('nur für diesen Besuch: gemerkter Zeitraum und Filter bleiben; andere Einstellungen (Breite) werden gemerkt', async () => {
    localStorage.setItem(
      ANSICHT,
      JSON.stringify({ zeitraum: { art: 'monat', monat: '2026-12' }, ausgeblendeteGruppen: [] }),
    );
    zeigeF();
    await hinweis();
    breiteSpaltenUmschalten();
    const g = JSON.parse(localStorage.getItem(ANSICHT)!);
    expect(g.breite).toBe('breit');
    expect(g.zeitraum).toEqual({ art: 'monat', monat: '2026-12' });
    expect(g.ausgeblendeteGruppen).toEqual([]);
    // Breite ist keine Gruppenwahl – es bleibt bei „nur Technik“.
    expect((await hinweis()).textContent).toMatch(/^Nur Technik/);
  });

  it('eine Gruppe im Filter dazunehmen → „Eigene Auswahl“; „Gewohnte Ansicht“ beendet den Besuch', async () => {
    const { onFokusEnde } = zeigeF();
    await hinweis();
    fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
    const gruppen = within(screen.getByRole('group', { name: 'Gruppen' }));
    fireEvent.click(gruppen.getByRole('checkbox', { name: 'Programm' }));
    expect((await hinweis()).textContent).toMatch(/^Eigene Auswahl/);
    expect(tabelle().getByRole('button', { name: /Programm/ })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(ANSICHT) ?? '{}').ausgeblendeteGruppen ?? []).toEqual(
      [],
    );
    fireEvent.click(screen.getByRole('button', { name: 'Gewohnte Ansicht' }));
    expect(onFokusEnde).toHaveBeenCalled();
  });

  it('Kopf zählt nur die gezeigte Gruppe (L2): wo Technik nichts hat, „—“ statt Programms „1 frei“', async () => {
    zeigeF();
    await hinweis();
    const koepfe = screen.getAllByRole('columnheader').slice(1);
    // 18.10./21.10./25.10. hat Technik einen (besetzten oder angefragten) Platz; am 01.11. nur Programm.
    expect(koepfe.map((k) => k.textContent?.match(/(\d+ frei|alles besetzt|—)$/)?.[1])).toEqual([
      'alles besetzt',
      'alles besetzt',
      'alles besetzt',
      '—',
    ]);
  });

  it('am Handy zählen die Datumszettel nur die gezeigte Gruppe (L2)', async () => {
    zeigeF(3, true);
    await hinweis();
    const zettel = within(screen.getByRole('group', { name: 'Termine' })).getAllByRole('button');
    expect(zettel.map((z) => z.lastElementChild?.textContent)).toEqual([
      'alles besetzt',
      'alles besetzt',
      'alles besetzt',
      '—',
    ]);
    // Der Kopf des gewählten Termins zählt genauso.
    fireEvent.click(zettel[3]);
    expect(screen.getByRole('region', { name: /^Gottesdienst, So, 01\.11\./ }).textContent).toMatch(
      /10:00 Uhr · —/,
    );
  });

  it('ohne Gruppe von der Startseite: kein Hinweis, der gemerkte Zeitraum gilt', () => {
    const { laden } = zeigeF(null);
    expect(screen.queryByRole('status', { name: 'Von der Startseite' })).toBeNull();
    expect(laden).not.toHaveBeenCalled();
  });
});

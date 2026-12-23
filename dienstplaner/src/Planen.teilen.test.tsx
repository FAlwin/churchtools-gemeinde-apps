// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mehrEintrag } from './mehrMenue.testutil';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { diensteAus } from '@shared/ct/dienste';
import { planAus } from '@shared/dienstplan/plan';
import type { PlanBlatt } from '@shared/dienstplan/planBlatt';
import type { RohTermin } from '@shared/dienstplan/termine';

/**
 * **Plan teilen** (E8-2): „Teilen“ in der Werkzeugleiste von „Planen“ öffnet „Plan teilen“ – ganzer Plan oder eine Gruppe
 * (E8-4a: zwei Segment-Reihen, „Wir suchen noch …“ gibt es nicht mehr), für die gezeigten Termine und eingeblendeten Gruppen. Das Blatt wird festgehalten statt
 * gezeichnet – geprüft wird, was aus dem echten Plan (`planAus`) entsteht.
 */
vi.mock('./ladeWerKann', () => ({ ladeWerKann: vi.fn(), vergissWerKann: vi.fn() }));
const blaetter = vi.hoisted(() => [] as unknown[]);
vi.mock('@ui/teilen/planBlattPdf', () => ({
  planBlattPdf: vi.fn(async (b: unknown) => {
    blaetter.push(b);
    const { jsPDF } = await import('jspdf');
    return new jsPDF();
  }),
}));
vi.mock('@ui/teilen/pdfSeiten', () => ({
  renderPdfToCanvases: vi.fn(() => Promise.resolve([])),
  renderPdfSeite: vi.fn(() => Promise.reject(new Error('jsdom'))),
}));

const { Planen } = await import('./Planen');
const { keineRegel } = await import('./zielLage.testutil');
const { PlanTeilenFenster } = await import('./PlanTeilenFenster');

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
    eventServices: [{ serviceId: 6, personId: -2, name: 'Echter Name', isAccepted: true }],
  },
] as RohTermin[];
const PLAN = planAus(ROH, {
  ichId: 1,
  dienste: DIENSTE,
  dienstgruppen: GRUPPEN,
  zeitzone: 'Europe/Berlin',
  planbar: (d) => d.dienstgruppeId === 3,
  ganzSichtbar: () => true,
});

function zeige() {
  render(
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      ladeZeitraum={() => new Promise<never>(() => {})}
      heute="2026-10-14"
    />,
  );
}
const letztesBlatt = () => blaetter.at(-1) as PlanBlatt;
const oeffnen = async () => {
  mehrEintrag('Teilen');
  return screen.findByRole('dialog', { name: 'Plan teilen' });
};

beforeEach(() => {
  blaetter.length = 0;
  localStorage.clear();
});
afterEach(cleanup);

describe('Plan teilen (E8-2)', () => {
  // Nur im Fenster – „Planen“ dahinter hat selbst Knöpfe „Technik“ & Co.
  const knopf = (name: string) =>
    within(screen.getByRole('dialog', { name: 'Plan teilen' })).getByRole('button', { name });
  const an = (name: string) => knopf(name).getAttribute('aria-pressed') === 'true';

  it('„Teilen“ in der Werkzeugleiste öffnet „Plan teilen“ – Reihe „Was“, bei „Eine Gruppe“ die Gruppen', async () => {
    zeige();
    await oeffnen();
    const was = screen.getByRole('group', { name: 'Was teilen' });
    expect(Array.from(was.querySelectorAll('button')).map((b) => b.textContent)).toEqual([
      'Ganzer Plan',
      'Eine Gruppe',
    ]);
    expect(an('Ganzer Plan')).toBe(true);
    // Beim ganzen Plan keine Gruppenzeile und kein „Wir suchen noch …“; dafür die Reihe „Ansicht“ (E8-4b).
    expect(screen.queryByRole('group', { name: 'Welche Gruppe' })).toBeNull();
    const ansicht = within(screen.getByRole('dialog', { name: 'Plan teilen' })).getByRole('group', {
      name: 'Ansicht',
    });
    expect(Array.from(ansicht.querySelectorAll('button')).map((x) => x.textContent)).toEqual([
      'Termine',
      'Personen',
      'Je Person',
    ]);
    expect(an('Termine')).toBe(true);
    // Die Reihe „Seiten“ gibt es nur bei „Je Person“.
    expect(screen.queryByRole('group', { name: 'Seiten' })).toBeNull();
    expect(screen.queryByText(/Wir suchen/)).toBeNull();
    await waitFor(() => expect(letztesBlatt()?.titel).toBe('Dienstplan'));
    expect(letztesBlatt().abschnitte.map((a) => a.titel)).toEqual(['Programm', 'Technik']);
    expect(screen.getByText(/18\. Oktober – 21\. Oktober 2026 · 2 Termine/)).toBeTruthy();

    fireEvent.click(knopf('Eine Gruppe'));
    const gruppen = await screen.findByRole('group', { name: 'Welche Gruppe' });
    expect(Array.from(gruppen.querySelectorAll('button')).map((b) => b.textContent)).toEqual([
      'Programm',
      'Technik',
    ]);
    // Zuerst die erste eingeblendete Gruppe.
    expect(an('Programm')).toBe(true);
    await waitFor(() => expect(letztesBlatt().titel).toBe('Dienstplan Programm'));
  });

  it('„Technik“ – das Blatt nur mit Technik, das Gerät merkt sich die Wahl', async () => {
    zeige();
    await oeffnen();
    fireEvent.click(knopf('Eine Gruppe'));
    fireEvent.click(knopf('Technik'));
    await waitFor(() => expect(letztesBlatt().titel).toBe('Dienstplan Technik'));
    expect(JSON.stringify(letztesBlatt())).not.toContain('Gastprediger');
    // „Eine Gruppe“ noch einmal angetippt: Technik bleibt.
    fireEvent.click(knopf('Eine Gruppe'));
    expect(an('Technik')).toBe(true);
    cleanup();
    zeige();
    await oeffnen();
    expect(an('Eine Gruppe')).toBe(true);
    expect(an('Technik')).toBe(true);
    // Zurück zum ganzen Plan.
    fireEvent.click(knopf('Ganzer Plan'));
    await waitFor(() => expect(letztesBlatt().titel).toBe('Dienstplan'));
    expect(JSON.stringify(letztesBlatt())).not.toContain('Echter Name');
  });

  it('eine alte gemerkte Wahl („Wir suchen noch“) ist der ganze Plan, eine alte Gruppe bleibt', async () => {
    localStorage.setItem('teilen.planBlatt', JSON.stringify({ art: 'suchen' }));
    zeige();
    await oeffnen();
    expect(an('Ganzer Plan')).toBe(true);
    await waitFor(() => expect(letztesBlatt()?.titel).toBe('Dienstplan'));
    cleanup();
    localStorage.setItem('teilen.planBlatt', JSON.stringify({ art: 'gruppe', gruppe: 3 }));
    zeige();
    await oeffnen();
    expect(an('Eine Gruppe')).toBe(true);
    expect(an('Technik')).toBe(true);
    await waitFor(() => expect(letztesBlatt()?.titel).toBe('Dienstplan Technik'));
  });

  it('ein ausgeblendeter Dienst steht nicht im Blatt (Wunsch 10)', async () => {
    zeige();
    await oeffnen();
    await waitFor(() => expect(letztesBlatt()?.titel).toBe('Dienstplan'));
    // Ohne Filter steht Licht (freier Platz) im Blatt.
    expect(JSON.stringify(letztesBlatt())).toContain('Licht');
    cleanup();
    localStorage.setItem(
      'dienstplaner.planen.ansicht',
      JSON.stringify({ ausgeblendeteDienste: [7] }),
    );
    zeige();
    await oeffnen();
    await waitFor(() => expect(letztesBlatt()?.titel).toBe('Dienstplan'));
    expect(JSON.stringify(letztesBlatt())).not.toContain('Licht');
    expect(JSON.stringify(letztesBlatt())).toContain('Ton');
  });

  it('eine gemerkte Gruppe, die gerade ausgeblendet ist, wird zum ganzen Plan', async () => {
    localStorage.setItem('teilen.planBlatt', JSON.stringify({ art: 'gruppe', gruppe: 3 }));
    render(
      <PlanTeilenFenster
        quelle={{
          plan: PLAN,
          spalten: [0, 1],
          gruppen: PLAN.gruppen.filter((g) => g.gruppe?.id === 1),
          gemeinde: null,
          app: 'Dienstplaner',
        }}
        onClose={vi.fn()}
      />,
    );
    expect(an('Ganzer Plan')).toBe(true);
    expect(screen.queryByRole('group', { name: 'Welche Gruppe' })).toBeNull();
    await waitFor(() => expect(letztesBlatt()?.titel).toBe('Dienstplan'));
  });

  it('Ansicht „Personen“ (E8-4b): Blatt, Dateiname, Merken, bleibt beim Wechsel von Was und Gruppe', async () => {
    zeige();
    await oeffnen();
    await waitFor(() => expect(letztesBlatt()?.titel).toBe('Dienstplan'));
    expect(letztesBlatt().personen).toBeUndefined();
    expect(letztesBlatt().dateiname).toBe('Dienstplan 18.10.-21.10.2026');

    fireEvent.click(knopf('Personen'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Personen 18.10.-21.10.2026'),
    );
    expect(an('Personen')).toBe(true);
    // Je Monat eine Seite, je Dienst ein Block; Gast als eigene Zeile, nicht der verborgene Platz.
    expect(letztesBlatt().abschnitte).toEqual([]);
    expect(letztesBlatt().personen!.map((x) => x.monat)).toEqual(['Oktober 2026']);
    // Vorgabe „Alle zusammen“: eine Liste ohne Blockköpfe; „Nach Dienst“ bringt die Blöcke.
    const bloecke = () =>
      letztesBlatt().personen![0].bloecke.map((b) => [b.dienst, b.zeilen.map((z) => z.name)]);
    expect(bloecke()).toEqual([[null, ['Anna Test', 'Gastprediger']]]);
    fireEvent.click(knopf('Nach Dienst'));
    await waitFor(() => expect(letztesBlatt().personen![0].bloecke).toHaveLength(3));
    expect(bloecke()).toEqual([
      ['Predigt', ['Gastprediger']],
      ['Licht', []],
      ['Ton', ['Anna Test']],
    ]);
    expect(JSON.stringify(letztesBlatt())).not.toContain('Echter Name');

    // Was und Gruppe wechseln – die Ansicht bleibt.
    fireEvent.click(knopf('Eine Gruppe'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Programm Personen 18.10.-21.10.2026'),
    );
    expect(an('Personen')).toBe(true);
    fireEvent.click(knopf('Technik'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik Personen 18.10.-21.10.2026'),
    );
    expect(an('Personen')).toBe(true);
    expect(JSON.stringify(letztesBlatt())).not.toContain('Gastprediger');
    // Umgekehrt: die Ansicht wechseln – Was und Gruppe bleiben.
    fireEvent.click(knopf('Termine'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik 18.10.-21.10.2026'),
    );
    expect(an('Technik')).toBe(true);
    fireEvent.click(knopf('Personen'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik Personen 18.10.-21.10.2026'),
    );

    // Zurück zum ganzen Plan: die Ansicht bleibt.
    fireEvent.click(knopf('Ganzer Plan'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Personen 18.10.-21.10.2026'),
    );
    expect(an('Personen')).toBe(true);
    fireEvent.click(knopf('Eine Gruppe'));
    fireEvent.click(knopf('Technik'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik Personen 18.10.-21.10.2026'),
    );

    // Das Gerät merkt sich alles unter einem Schlüssel und stellt es beim erneuten Öffnen her.
    expect(JSON.parse(localStorage.getItem('teilen.planBlatt') ?? '{}')).toEqual({
      was: 'gruppe',
      gruppe: 3,
      ansicht: 'personen',
      seiten: 'seite',
      abwesenheiten: true,
      liste: 'dienst',
    });
    cleanup();
    zeige();
    await oeffnen();
    expect(an('Eine Gruppe')).toBe(true);
    expect(an('Technik')).toBe(true);
    expect(an('Personen')).toBe(true);
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik Personen 18.10.-21.10.2026'),
    );
  });

  it('die Ansicht allein wird gemerkt – ohne dass Was oder Gruppe angefasst werden (E8-4b)', async () => {
    zeige();
    await oeffnen();
    fireEvent.click(knopf('Personen'));
    expect(JSON.parse(localStorage.getItem('teilen.planBlatt') ?? '{}')).toEqual({
      was: 'plan',
      ansicht: 'personen',
      seiten: 'seite',
      abwesenheiten: true,
      liste: 'alle',
    });
    cleanup();
    zeige();
    await oeffnen();
    expect(an('Ganzer Plan')).toBe(true);
    expect(an('Personen')).toBe(true);
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Personen 18.10.-21.10.2026'),
    );
  });

  it('Ansicht „Je Person“ (E8-4c): drei kurze Knöpfe, Reihe „Seiten“ nur hier, Seiten-Wahl bleibt und wird gemerkt', async () => {
    zeige();
    await oeffnen();
    fireEvent.click(knopf('Je Person'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan je Person 18.10.-21.10.2026'),
    );
    expect(an('Je Person')).toBe(true);
    const seiten = within(screen.getByRole('dialog', { name: 'Plan teilen' })).getByRole('group', {
      name: 'Seiten',
    });
    expect(Array.from(seiten.querySelectorAll('button')).map((x) => x.textContent)).toEqual([
      'Seite je Person',
      'Untereinander',
    ]);
    // Standard: jede Person auf einer eigenen Seite.
    expect(an('Seite je Person')).toBe(true);
    expect(letztesBlatt().abschnitte.map((a) => a.titel)).toEqual(['Anna Test', 'Gastprediger']);
    expect(letztesBlatt().abschnitte[1].neueSeite).toBe(true);

    fireEvent.click(knopf('Untereinander'));
    await waitFor(() => expect(letztesBlatt().abschnitte[0].zusammen).toBe(true));
    expect(an('Untereinander')).toBe(true);

    // Die Ansicht wechseln und zurück: die Seiten-Wahl bleibt, die Reihe verschwindet dazwischen.
    fireEvent.click(knopf('Personen'));
    expect(screen.queryByRole('group', { name: 'Seiten' })).toBeNull();
    fireEvent.click(knopf('Je Person'));
    expect(an('Untereinander')).toBe(true);
    // Was und Gruppe wechseln: Seiten bleiben.
    fireEvent.click(knopf('Eine Gruppe'));
    fireEvent.click(knopf('Technik'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik je Person 18.10.-21.10.2026'),
    );
    expect(an('Untereinander')).toBe(true);
    expect(letztesBlatt().abschnitte[0].zusammen).toBe(true);
    // Zurück zum ganzen Plan: die Seiten bleiben.
    fireEvent.click(knopf('Ganzer Plan'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan je Person 18.10.-21.10.2026'),
    );
    expect(an('Untereinander')).toBe(true);
    fireEvent.click(knopf('Eine Gruppe'));
    fireEvent.click(knopf('Technik'));
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik je Person 18.10.-21.10.2026'),
    );

    expect(JSON.parse(localStorage.getItem('teilen.planBlatt') ?? '{}')).toEqual({
      was: 'gruppe',
      gruppe: 3,
      ansicht: 'person',
      seiten: 'alle',
      abwesenheiten: true,
      liste: 'alle',
    });
    cleanup();
    zeige();
    await oeffnen();
    expect(an('Je Person')).toBe(true);
    expect(an('Untereinander')).toBe(true);
    await waitFor(() =>
      expect(letztesBlatt().dateiname).toBe('Dienstplan Technik je Person 18.10.-21.10.2026'),
    );
  });
});

describe('Plan teilen mit Personenliste (PL-1)', () => {
  it('die Tags der Personenliste (aus den geladenen Entwurfs-Daten) stehen im PDF „Personen“', async () => {
    const { BEGLEITUNG, liste } = await import('@shared/dienstplan/personenliste.testutil');
    const { daten, nachgebaut } = await import('./entwurfAnschluss.testutil');
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        mehrMoeglich={false}
        ladeZeitraum={() => new Promise<never>(() => {})}
        heute="2026-10-14"
        entwuerfe={nachgebaut({
          laden: vi.fn(() =>
            Promise.resolve(
              daten([], {}, [[3, liste({ tags: [BEGLEITUNG], tagsVon: { '6|5': ['b'] } })]]),
            ),
          ),
        })}
      />,
    );
    await oeffnen();
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Plan teilen' })).getByRole('button', {
        name: 'Personen',
      }),
    );
    await waitFor(() => {
      expect(JSON.stringify(letztesBlatt().personen)).toContain('"tags":"Begleitung"');
    });
  });
});

describe('Plan teilen → nur Gesendetes (E8-5)', () => {
  it('ein offener Entwurf steht in der Matrix, aber nicht im PDF „Personen“', async () => {
    const { daten, entwurf, nachgebaut } = await import('./entwurfAnschluss.testutil');
    const offen = entwurf({
      ort: { eventId: 10, serviceId: 7, index: null },
      ziel: { art: 'person', personId: 46, name: 'Ben Entwurf' },
    });
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        mehrMoeglich={false}
        ladeZeitraum={() => new Promise<never>(() => {})}
        heute="2026-10-14"
        entwuerfe={nachgebaut({ laden: vi.fn(() => Promise.resolve(daten([offen]))) })}
      />,
    );
    expect((await screen.findAllByText(/Ben Entwurf/)).length).toBeGreaterThan(0);
    await oeffnen();
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Plan teilen' })).getByRole('button', {
        name: 'Personen',
      }),
    );
    await waitFor(() => expect(JSON.stringify(letztesBlatt().personen)).toContain('Anna Test'));
    expect(JSON.stringify(letztesBlatt())).not.toContain('Ben Entwurf');
  });
});

describe('Plan teilen → „Personen“ aus der Matrix (E8-5)', () => {
  const zeigeMitLader = (x: Record<string, unknown> = {}) => {
    const lader = vi.fn(() =>
      Promise.resolve(
        new Map([
          [
            7,
            {
              art: 'da' as const,
              mitglieder: [{ id: 99, name: 'Mira Mitglied', initialen: 'MM', bild: null }],
              abwesenheiten: [],
            },
          ],
        ]),
      ),
    );
    const dienste = diensteAus([{ id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7] }]);
    const plan = planAus(ROH, {
      ichId: 1,
      dienste,
      dienstgruppen: GRUPPEN,
      zeitzone: 'Europe/Berlin',
      planbar: () => true,
      ganzSichtbar: () => true,
    });
    render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan, wochen: 8 }}
        handy={false}
        onNochmal={() => {}}
        onMehr={() => {}}
        mehrMoeglich={false}
        ladeZeitraum={() => new Promise<never>(() => {})}
        heute="2026-10-14"
        ladePersonen={lader}
        {...x}
      />,
    );
    return lader;
  };
  const personen = () =>
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Plan teilen' })).getByRole('button', {
        name: 'Personen',
      }),
    );

  it('„Planen“ zeigt die Matrix – das Fenster lädt die Mitglieder selbst', async () => {
    const lader = zeigeMitLader();
    await oeffnen();
    expect(lader).not.toHaveBeenCalled();
    personen();
    await waitFor(() => expect(JSON.stringify(letztesBlatt().personen)).toContain('Mira Mitglied'));
    expect(lader).toHaveBeenCalledTimes(1);
  });

  it('solange die Entwurfs-Daten (Pause) fehlen oder gescheitert sind, gibt es kein Blatt', async () => {
    const { nachgebaut } = await import('./entwurfAnschluss.testutil');
    zeigeMitLader({
      entwuerfe: nachgebaut({ laden: vi.fn(() => Promise.reject(new Error('Netz'))) }),
    });
    await oeffnen();
    blaetter.length = 0;
    personen();
    const d = within(screen.getByRole('dialog', { name: 'Plan teilen' }));
    expect(await d.findByRole('alert')).toBeTruthy();
    expect(d.getByRole('button', { name: 'Erneut versuchen' })).toBeTruthy();
    expect(blaetter).toHaveLength(0);
  });
});

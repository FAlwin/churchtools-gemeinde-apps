// @vitest-environment jsdom
import { mehrEintrag, mehrEintragOder } from './mehrMenue.testutil';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { GruppenStand } from '@shared/dienstplan/personenDaten';
import type { PersonenAntworten } from '@shared/dienstplan/personenAntworten';
import { antwortBereinigt, type Antworten } from '@shared/dienstplan/verfuegbarkeit';
import { standardInhalt, type AbfragenStand } from '@shared/dienstplan/abfragenSpeicher';
import { diensteAus } from '@shared/ct/dienste';
import { ApiError } from '@ui/ct/fehler';
import { downloadFile } from '@ui/teilen/shareFile';
import type { AbfrageAnschluss } from './AbfrageFenster';
import type { AntwortenLader } from './ladeAntworten';
import type { PersonenLader } from './ladePersonen';
import { Planen } from './Planen';
import { ganzSichtbar, planbar } from './start';
import { startFuer } from './start.testutil';
import { keineRegel } from './zielLage.testutil';

vi.mock('@ui/teilen/shareFile', () => ({ downloadFile: vi.fn(), shareOrDownload: vi.fn() }));

/** Z3 „Als CSV exportieren“: Eintrag nach Planungsrecht, Fenster, Fehlerfälle. Die Regeln: `verfuegbarkeitCsv.test.ts`. */
const START = startFuer({
  dienste: diensteAus([
    { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7], sortKey: 1 },
    { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [9], sortKey: 2 },
  ]),
});
const frei = (serviceId: number) => ({ serviceId, personId: null, name: null, index: null });
function plan(start = START) {
  return planAus(
    [
      {
        id: 20,
        name: 'Gottesdienst',
        startDate: '2026-10-18T08:00:00Z',
        endDate: '2026-10-18T09:30:00Z',
        eventServices: [frei(6), frei(9)],
      },
    ] as RohTermin[],
    {
      ichId: start.ichId,
      dienste: start.dienste,
      dienstgruppen: start.dienstgruppen,
      zeitzone: 'Europe/Berlin',
      planbar: (d) => planbar(start, d),
      ganzSichtbar: (d) => ganzSichtbar(start, d),
    },
  );
}
const da: GruppenStand = {
  art: 'da',
  mitglieder: [{ id: 8, name: 'Ben Test', bild: null, initialen: 'BT' }],
  abwesenheiten: [],
};
const personen: PersonenLader = () =>
  Promise.resolve(
    new Map([
      [7, da],
      [9, da],
    ]),
  );
const ANTWORTEN: PersonenAntworten = {
  jePerson: new Map<number, Antworten>([
    [8, { '20': antwortBereinigt({ a: 'ja', tag: '2026-10-18' }) }],
  ]),
  sichtbar: new Set([3, 4]),
};

function zeige(
  o: {
    start?: ReturnType<typeof startFuer>;
    personen?: PersonenLader;
    antworten?: AntwortenLader;
    abfragen?: AbfrageAnschluss;
  } = {},
) {
  localStorage.setItem('dienstplaner.planen.ansicht', JSON.stringify({ unteransicht: 'matrix' }));
  render(
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan: plan(o.start), wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      ladeZeitraum={vi.fn(() => new Promise<never>(() => {}))}
      heute="2026-10-14"
      ladePersonen={o.personen ?? personen}
      ladeAntworten={o.antworten ?? (() => Promise.resolve(ANTWORTEN))}
      abfragen={o.abfragen}
    />,
  );
}
function oeffnen(o: Parameters<typeof zeige>[0] = {}) {
  zeige(o);
  mehrEintrag('Als CSV exportieren …');
  return screen.getByRole('dialog', { name: 'Als CSV exportieren' });
}
/** jsdom kennt `Blob.text()` nicht. */
const inhalt = () =>
  new Promise<string>((fertig) => {
    const r = new FileReader();
    r.onload = () => fertig(r.result as string);
    r.readAsText(vi.mocked(downloadFile).mock.calls[0][0]);
  });
const knopf = (f: HTMLElement) =>
  within(f).getByRole<HTMLButtonElement>('button', { name: 'Herunterladen' });
const waehle = (f: HTMLElement, name: string) =>
  fireEvent.click(within(f).getByRole('button', { name }));
const nurMusik = () =>
  startFuer({
    dienste: START.dienste,
    rechte: { ...START.rechte, planbareDienstgruppen: [4], sichtbareDienstgruppen: null },
  });

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('Als CSV exportieren', () => {
  it('ohne planbare Dienstgruppe gibt es den Eintrag nicht', () => {
    zeige({
      start: startFuer({
        dienste: START.dienste,
        rechte: { ...START.rechte, planbareDienstgruppen: [], sichtbareDienstgruppen: null },
      }),
    });
    expect(mehrEintragOder('Als CSV exportieren …')).toBeNull();
  });

  it('mehrere Gruppen: erst wählen, dann lädt die Datei herunter', async () => {
    const f = oeffnen();
    expect(knopf(f).disabled).toBe(true);
    within(f).getByText('Wähle eine Dienstgruppe.');
    waehle(f, 'Musik');
    await vi.waitFor(() => expect(knopf(f).disabled).toBe(false));
    fireEvent.click(knopf(f));
    const [, name] = vi.mocked(downloadFile).mock.calls[0];
    expect(name).toBe('Verfügbarkeit Musik 18.10.-18.10.2026.csv');
    expect(await inhalt()).toContain('Ben Test;Ja\r\n');
  });

  it('nur planbare Gruppen; „eine Zeile je Person und Termin“', async () => {
    const f = oeffnen({ start: nurMusik() });
    expect(within(f).queryByRole('button', { name: 'Technik' })).toBeNull();
    waehle(f, 'Eine Zeile je Person und Termin');
    await vi.waitFor(() => expect(knopf(f).disabled).toBe(false));
    fireEvent.click(knopf(f));
    expect(await inhalt()).toContain('Ben Test;18.10.2026;10:00;Gottesdienst;Ja');
  });

  it('Antworten nicht lesbar: Meldung, keine Datei, erneut versuchen', async () => {
    let mal = 0;
    const antworten: AntwortenLader = () =>
      mal++ === 0
        ? Promise.reject(new ApiError(503, 'ChurchTools antwortet gerade nicht.'))
        : Promise.resolve(ANTWORTEN);
    const f = oeffnen({ start: nurMusik(), antworten });
    const nochmal = await within(f).findByRole('button', { name: /Erneut versuchen/ });
    expect(knopf(f).disabled).toBe(true);
    fireEvent.click(nochmal);
    await vi.waitFor(() => expect(knopf(f).disabled).toBe(false));
  });

  it('Abwesenheiten nicht lesbar: keine Datei', async () => {
    const f = oeffnen({
      start: nurMusik(),
      personen: () =>
        Promise.resolve(new Map([[9, { art: 'fehler', text: 'Gerade weg.', nochmal: true }]])),
    });
    await within(f).findByText(/Gerade weg\./);
    expect(knopf(f).disabled).toBe(true);
  });

  it('Art der Abfrage nicht lesbar: keine Datei', async () => {
    const f = oeffnen({
      start: nurMusik(),
      abfragen: {
        lesen: () => Promise.reject(new Error('Netz')),
      } as unknown as AbfrageAnschluss,
    });
    await within(f).findByText(/Art der Abfrage konnte nicht geladen werden/);
    expect(knopf(f).disabled).toBe(true);
  });

  it('„Nur abwesend“ und nicht sichtbare Abwesenheiten werden gesagt', async () => {
    const stand: AbfragenStand = {
      fehler: null,
      unlesbar: false,
      inhalt: { ...standardInhalt(), verfuegbarkeit: 'abwesend' },
    } as AbfragenStand;
    const f = oeffnen({
      start: nurMusik(),
      abfragen: { lesen: () => Promise.resolve(stand) } as unknown as AbfrageAnschluss,
      personen: () =>
        Promise.resolve(new Map([[9, { ...da, abwesenheiten: 'nichtSichtbar' as const }]])),
    });
    await within(f).findByText(/fragt nur nach Abwesenheiten/);
    within(f).getByText(/Du siehst nicht alle Abwesenheiten/);
    fireEvent.click(knopf(f));
    expect(await inhalt()).toContain('Ben Test;\r\n');
  });

  it('Neuladen gescheitert: die alten Antworten reichen nicht für eine Datei', async () => {
    let mal = 0;
    const antworten: AntwortenLader = () =>
      mal++ === 0
        ? Promise.resolve(ANTWORTEN)
        : Promise.reject(new ApiError(503, 'ChurchTools antwortet gerade nicht.'));
    let gelesen = 0;
    const f = oeffnen({
      start: nurMusik(),
      antworten,
      abfragen: {
        lesen: () =>
          gelesen++ === 0
            ? Promise.reject(new Error('Netz'))
            : Promise.resolve({ fehler: null, unlesbar: true }),
      } as unknown as AbfrageAnschluss,
    });
    fireEvent.click(await within(f).findByRole('button', { name: /Erneut versuchen/ }));
    await within(f).findByText(/ChurchTools antwortet gerade nicht/);
    expect(knopf(f).disabled).toBe(true);
  });
});

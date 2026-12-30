// @vitest-environment jsdom
import { mehrEintrag, mehrEintragOder } from './mehrMenue.testutil';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { GruppenStand } from '@shared/dienstplan/personenDaten';
import type { PersonenAntworten } from '@shared/dienstplan/personenAntworten';
import { antwortBereinigt, type Antworten } from '@shared/dienstplan/verfuegbarkeit';
import type { ImportErgebnis } from '@shared/dienstplan/csvImportSchreiben';
import { CSV_MAX_ZEICHEN } from '@shared/dienstplan/csvLesen';
import { diensteAus } from '@shared/ct/dienste';
import type { CsvImportAnschluss } from './csvImportAnschluss';
import type { AntwortenLader } from './ladeAntworten';
import { Planen } from './Planen';
import { ganzSichtbar, planbar } from './start';
import { startFuer } from './start.testutil';
import { keineRegel } from './zielLage.testutil';

/** Z4 „Aus CSV einlesen“: das Fenster in Schritten. Lesen, Vergleichen und Schreiben prüfen die Tests in `shared/dienstplan`. */
const START = startFuer({
  dienste: diensteAus([
    { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7], sortKey: 1 },
    { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [9], sortKey: 2 },
  ]),
});
const nurMusik = startFuer({
  dienste: START.dienste,
  rechte: { ...START.rechte, planbareDienstgruppen: [4], sichtbareDienstgruppen: null },
});
const frei = (serviceId: number) => ({ serviceId, personId: null, name: null, index: null });
const event = (id: number, tag: string) => ({
  id,
  name: 'Gottesdienst',
  startDate: `${tag}T08:00:00Z`,
  endDate: `${tag}T09:30:00Z`,
  eventServices: [frei(6), frei(9)],
});
const plan = (start: typeof START) =>
  planAus([event(20, '2026-10-18'), event(21, '2026-11-15')] as RohTermin[], {
    ichId: start.ichId,
    dienste: start.dienste,
    dienstgruppen: start.dienstgruppen,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => planbar(start, d),
    ganzSichtbar: (d) => ganzSichtbar(start, d),
  });
const person = (id: number, name: string) => ({ id, name, bild: null, initialen: '' });
const da: GruppenStand = {
  art: 'da',
  mitglieder: [person(8, 'Ben Test'), person(9, 'Anna Beispiel')],
  abwesenheiten: [],
};
const ANTWORTEN: PersonenAntworten = {
  jePerson: new Map<number, Antworten>([
    [8, { '20': antwortBereinigt({ a: 'ja', tag: '2026-10-18' }) }],
  ]),
  sichtbar: new Set([3, 4]),
};

type Schreiben = CsvImportAnschluss['schreiben'];
const alles: Schreiben = (_g, auftraege) =>
  Promise.resolve(auftraege.map((auftrag): ImportErgebnis => ({ auftrag, ok: true })));

function oeffnen(
  o: Partial<CsvImportAnschluss> & { start?: typeof START; antworten?: AntwortenLader } = {},
) {
  const { start = nurMusik, antworten = () => Promise.resolve(ANTWORTEN), ...mehr } = o;
  localStorage.setItem('dienstplaner.planen.ansicht', JSON.stringify({ unteransicht: 'matrix' }));
  const anschluss: CsvImportAnschluss = {
    ladeAntworten: antworten,
    darfAbwesenheiten: true,
    ablageStand: () => Promise.resolve('bereit'),
    schreiben: alles,
    ...mehr,
  };
  render(
    <Planen
      ladeZauberRegeln={keineRegel}
      zustand={{ art: 'fertig', zeilen: [], plan: plan(start), wochen: 8 }}
      handy={false}
      onNochmal={() => {}}
      onMehr={() => {}}
      mehrMoeglich={false}
      ladeZeitraum={vi.fn(() => new Promise<never>(() => {}))}
      heute="2026-10-14"
      ladePersonen={() =>
        Promise.resolve(
          new Map([
            [7, da],
            [9, da],
          ]),
        )
      }
      ladeAntworten={antworten}
      csvImport={anschluss}
    />,
  );
  if (!mehrEintragOder('Aus CSV einlesen …')) return null as never;
  mehrEintrag('Aus CSV einlesen …');
  return screen.getByRole('dialog', { name: /Antworten einlesen/ });
}
const wahlKnopf = (f: HTMLElement) =>
  within(f).getByRole<HTMLButtonElement>('button', { name: 'Datei wählen …' });
async function lade(f: HTMLElement, inhalt: string | Uint8Array<ArrayBuffer>, groesse?: number) {
  await vi.waitFor(() => expect(wahlKnopf(f).disabled).toBe(false));
  const datei = new File([inhalt], 'antworten.csv');
  if (groesse) Object.defineProperty(datei, 'size', { value: groesse });
  fireEvent.change(within(f).getByLabelText('CSV-Datei'), { target: { files: [datei] } });
}
const uebernehmen = (f: HTMLElement) =>
  within(f).findByRole<HTMLButtonElement>('button', { name: /übernehmen$/ });

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const DATEI = 'Name;18.10.2026;15.11.2026;Bemerkung\nBen Test;Vielleicht;Kann nicht;x\nAnna Beispiel;Ja;;\n'; // prettier-ignore

describe('Aus CSV einlesen', () => {
  it('Datei, Prüfen, Fertig: Zahlen, Abwesenheit, nicht gelesene Spalte, Aufträge mit der alten Antwort', async () => {
    const schreiben = vi.fn(alles);
    const f = oeffnen({ schreiben });
    await lade(f, DATEI);
    await within(f).findByText('3 Antworten werden übernommen.');
    expect(f.textContent).toContain('1× „Kann nicht“ wird als Abwesenheit in ChurchTools');
    within(f).getByText('Nicht gelesen: Bemerkung');
    fireEvent.click(within(f).getByRole('button', { name: /Ändert sich/ }));
    expect(f.textContent).toContain('Ben Test, So, 18.10. 10:00 Gottesdienst: Ja → Vielleicht');

    fireEvent.click(await uebernehmen(f));
    await within(f).findByText('3 Antworten übernommen.');
    expect(schreiben.mock.calls[0][0]).toBe(4);
    expect(
      schreiben.mock.calls[0][1].map((a) => [a.personId, a.termin.id, a.neu, a.gesehen]),
    ).toEqual([
      [8, 20, 'vielleicht', 'ja'],
      [8, 21, 'nein', null],
      [9, 20, 'ja', null],
    ]);
    fireEvent.click(within(f).getByRole('button', { name: 'Fertig' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leeres Feld, obwohl etwas eingetragen ist: Hinweis und Liste, nichts zu übernehmen', async () => {
    const f = oeffnen();
    await lade(f, 'Name;18.10.2026;15.11.2026\nBen Test;;\nAnna Beispiel;;\n');
    await within(f).findByText('In der Datei stehen keine Antworten.');
    expect(f.textContent).toContain('1 Feld ist leer, obwohl dort etwas eingetragen ist.');
    fireEvent.click(within(f).getByRole('button', { name: /Leer in der Datei/ }));
    expect(f.textContent).toContain('Ben Test, So, 18.10. 10:00 Gottesdienst: Ja');
    expect((await uebernehmen(f)).disabled).toBe(true);
  });

  it('Schreibfehler: Zahl, Grund und Betroffene stehen da', async () => {
    const f = oeffnen({
      schreiben: (_g, a) =>
        Promise.resolve([
          { auftrag: a[0], ok: true },
          { auftrag: a[1], ok: false, grund: 'unklar' },
          { auftrag: a[2], ok: false, grund: 'geaendert' },
        ]),
    });
    await lade(f, DATEI);
    fireEvent.click(await uebernehmen(f));
    await within(f).findByText('1 Antwort übernommen, 2 nicht.');
    fireEvent.click(within(f).getByRole('button', { name: /Nicht übernommen/ }));
    within(f).getByText('ChurchTools hat die Abwesenheit nicht bestätigt');
    within(f).getByText('Ben Test, So, 15.11. 09:00 Gottesdienst');
    within(f).getByText(/eine andere Antwort oder eine Abwesenheit, und die bleibt/);
  });

  it('das alte Ja ließ sich nicht entfernen: gesagt, was das heißt und wen es betrifft', async () => {
    const f = oeffnen({
      schreiben: (_g, a) =>
        Promise.resolve(
          a.map((auftrag, i) => ({
            auftrag,
            ok: true,
            ...(i === 1 && { alteAntwortBleibt: true }),
          })),
        ),
    });
    await lade(f, DATEI);
    fireEvent.click(await uebernehmen(f));
    const satz = await within(f).findByText(/noch gespeichert/);
    expect(satz.textContent).toMatch(/zählt es wieder.*Ben Test, So, 15\.11\./);
  });

  it('während des Schreibens lässt sich das Fenster nicht schließen; scheitert der Anfang, steht es da', async () => {
    let scheitern = (_: Error) => {};
    const f = oeffnen({ schreiben: () => new Promise((_, nein) => (scheitern = nein)) });
    await lade(f, DATEI);
    fireEvent.click(await uebernehmen(f));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      within(f).getByRole<HTMLButtonElement>('button', { name: 'Fenster schließen' }).disabled,
    ).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeNull();
    scheitern(new Error('weg'));
    await within(f).findByText(/Es wurde nichts übernommen/);
    expect((await uebernehmen(f)).disabled).toBe(false);
  });

  it('unklarer Name: Auswahl, „Nicht übernehmen“ und zurück', async () => {
    const f = oeffnen();
    await lade(f, 'Name;18.10.2026\nAnna B.;Ja\n');
    const wahl = await within(f).findByRole('combobox', { name: /„Anna B.“ gehört nicht/ });
    expect((await uebernehmen(f)).disabled).toBe(true);
    fireEvent.change(wahl, { target: { value: '9' } });
    within(f).getByText('1 Antwort wird übernommen.');
    fireEvent.change(wahl, { target: { value: 'weg' } });
    within(f).getByText('0 Antworten werden übernommen, 1 nicht.');
    fireEvent.click(within(f).getByRole('button', { name: /Nicht übernehmbar/ }));
    within(f).getByText('Von dir weggelassen');
  });

  it('ohne Recht: Hinweis, der Rest geht', async () => {
    const f = oeffnen({ darfAbwesenheiten: false });
    await lade(f, DATEI);
    await within(f).findByText('2 Antworten werden übernommen, 1 nicht.');
    expect(f.textContent).toContain('dafür fehlt dir das Recht');
  });

  it('Termin außerhalb: der Grund nennt den geladenen Zeitraum', async () => {
    const f = oeffnen();
    await lade(f, 'Name;20.12.2026\nBen Test;Ja\n');
    fireEvent.click(await within(f).findByRole('button', { name: /Nicht übernehmbar/ }));
    expect(f.textContent).toContain('(18. Oktober – 15. November 2026)');
  });

  it('Spalten nicht erkannt: die Zuordnung ist gleich offen', async () => {
    const f = oeffnen();
    await lade(f, 'Wer;Wann;Was\nBen Test;18.10.2026;Vielleicht\n');
    await within(f).findByText(/Sag noch, was in welcher Spalte steht/);
    fireEvent.click(within(f).getByRole('button', { name: 'Eine Zeile je Person und Termin' }));
    for (const [
      name,
      value,
    ] of [['Name steht in', '0'], ['Datum steht in', '1'], ['Antwort steht in', '2']]) // prettier-ignore
      fireEvent.change(within(f).getByRole('combobox', { name }), { target: { value } });
    within(f).getByText('1 Antwort wird übernommen.');
  });

  it.each([
    ['beschädigt', 'Name;18.10.2026\n"Ben;Ja\n', undefined, /beschädigt.*CSV UTF-8/],
    [
      'kein UTF-8',
      new Uint8Array([78, 97, 109, 101, 59, 0xfc, 10, 66, 59, 74, 97, 10]),
      undefined,
      /Umlaute.*CSV UTF-8/,
    ],
    ['nur Überschrift', 'Name;18.10.2026\n', undefined, /nur die Überschrift/],
    ['zu groß', 'Name', CSV_MAX_ZEICHEN + 1, /zu groß/],
  ] as const)(
    'Datei %s: Satz, nichts eingelesen, neu wählen geht',
    async (_n, inhalt, groesse, satz) => {
      const f = oeffnen();
      await lade(f, inhalt, groesse);
      expect((await within(f).findByRole('alert')).textContent).toMatch(satz);
      await lade(f, DATEI);
      await within(f).findByText('3 Antworten werden übernommen.');
    },
  );

  it('Ablage nur lesbar oder Antworten nicht geladen: gesagt, bevor man wählt', async () => {
    const f = oeffnen({ ablageStand: () => Promise.resolve('nur-lesen') });
    await within(f).findByText(/nur ansehen/);
    expect(wahlKnopf(f).disabled).toBe(true);
    cleanup();
    const g = oeffnen({ antworten: () => Promise.reject(new Error('weg')) });
    await within(g).findByRole('button', { name: 'Erneut versuchen' });
    expect(wahlKnopf(g).disabled).toBe(true);
  });

  it('mehrere Dienstgruppen: erst wählen; ohne planbare gibt es den Eintrag nicht', () => {
    const f = oeffnen({ start: START });
    within(f).getByText('Wähle eine Dienstgruppe.');
    expect(wahlKnopf(f).disabled).toBe(true);
    cleanup();
    const ohne = startFuer({
      dienste: START.dienste,
      rechte: { ...START.rechte, planbareDienstgruppen: [], sichtbareDienstgruppen: null },
    });
    expect(oeffnen({ start: ohne })).toBeNull();
  });
});

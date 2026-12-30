// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AnmeldungenReiter } from './AnmeldungenReiter';
import { FELDER, PERSONEN, STICHTAG, dazu, e, mitglieder } from '@shared/anmeldung/liste.testdaten';
import { mitgliederstandAus, type CtGruppenfeld } from '@shared/anmeldung/liste';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { vorgabeWahl, spaltenWahl } from '@shared/anmeldung/tabelle';
import * as E from './einrichten';

vi.mock('./mitglieder', () => ({ gruppenfelderLaden: vi.fn() }));
vi.mock('@ui/teilen/listenPdf', () => ({ listenPdf: vi.fn(() => new Promise(() => {})) }));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  aendereEinstellungen: vi.fn(),
}));
const em = vi.mocked(E);

/**
 * Eigene Felder der Gemeinde im Reiter „Anmeldungen“ (H2): „Stamm“ hat jemand in ChurchTools von Hand angelegt. Die Regeln
 * stehen in `shared/anmeldung/eigeneFelder.test.ts` – hier, was man sieht, anklickt und was davon gespeichert wird.
 */
const STAMM: CtGruppenfeld = {
  id: 9001,
  name: 'Stamm',
  fieldTypeCode: 'select',
  options: [
    { id: 1, name: 'Füchse' },
    { id: 2, name: 'Adler' },
  ],
};
const SPALTE = 'frage:ct-9001';
const zustand = (lesbar = true) => {
  const felder = new Map([...FELDER, [STAMM.id, STAMM] as const]);
  return {
    art: 'fertig',
    stand: {
      ...mitgliederstandAus(
        mitglieder('AAAAAA', [true, true], 10).map((m, i) => ({
          ...m,
          fields: [...(m.fields ?? []), ...(i === 0 ? [{ id: STAMM.id, value: '1' }] : [])],
        })),
        [dazu(10, '2026-10-17')],
        felder,
        new Set([35]),
        PERSONEN,
      ),
      verlaufGekuerzt: false,
      felder: lesbar ? felder : new Map<number, CtGruppenfeld>(),
    },
  } as const;
};

function zeigen(x: OeffentlicheEinstellungen = e(), z = zustand()) {
  render(
    <AnmeldungenReiter
      id={165}
      veranstaltung="Zeltlager"
      e={x}
      maxPlaetze={20}
      warteliste
      anmeldeschluss={null}
      entwurf={false}
      zustand={z}
      stichtag={STICHTAG}
      heute="2026-10-19"
      darf
      zahlarten={['Bar']}
      onNeuLaden={vi.fn()}
      onGespeichert={vi.fn()}
    />,
  );
}
const jePerson = () => fireEvent.click(screen.getByRole('button', { name: 'Je Person' }));
const menuPunkt = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
};
const stammSpalte = () => screen.queryByRole('columnheader', { name: /^Stamm/ });
const fenster = () => within(screen.getByRole('dialog'));
const gespeichert = (frisch: OeffentlicheEinstellungen, nr = 0) =>
  em.aendereEinstellungen.mock.calls[nr][1](frisch);

beforeEach(() => {
  em.aendereEinstellungen.mockReset();
  em.aendereEinstellungen.mockResolvedValue(e());
});
afterEach(cleanup);

describe('Eigene Felder der Gemeinde', () => {
  it('zuerst ausgeblendet; über „Spalten“ angehakt steht „Stamm“ in der Tabelle und ist fürs Team gemerkt', async () => {
    zeigen();
    jePerson();
    expect(stammSpalte()).toBeNull();
    menuPunkt('Spalten');
    const haken = fenster().getByRole<HTMLInputElement>('checkbox', { name: 'Stamm' });
    expect(haken.checked).toBe(false);
    fireEvent.click(haken);
    fireEvent.click(fenster().getByRole('button', { name: 'Übernehmen' }));
    expect(stammSpalte()).toBeTruthy();
    expect(screen.getAllByRole('cell', { name: 'Füchse' })).toHaveLength(1);
    await waitFor(() => expect(em.aendereEinstellungen).toHaveBeenCalledTimes(1));
    // Auf den frisch gelesenen Einstellungen: der Schlüssel mit der Nummer, kein Name, keine Laufzeit-Angabe.
    const neu = gespeichert(e());
    expect(neu.tabelle?.person?.reihe).toContain(SPALTE);
    expect(JSON.stringify(neu)).not.toContain('Stamm');
    expect('eigeneFelder' in neu).toBe(false);
  });

  it('Felder nicht lesbar (403): die Spalte fehlt, die Liste steht da – auch mit gemerkter Spalte', () => {
    const v = vorgabeWahl(e(), 'person');
    zeigen({ ...e(), tabelle: { person: { ...v, reihe: [...v.reihe, SPALTE] } } }, zustand(false));
    jePerson();
    expect(stammSpalte()).toBeNull();
    expect(screen.getByRole('button', { name: 'Jonas' })).toBeTruthy();
  });

  it('eine Ansicht ohne „Stamm“, obwohl das Team ihn zeigt: so wird sie auch gespeichert', async () => {
    const v = vorgabeWahl(e(), 'person');
    const team: OeffentlicheEinstellungen = {
      ...e(),
      tabelle: { person: { ...v, reihe: [...v.reihe, SPALTE] } },
      ansichten: [{ id: 'a', name: 'Küche', filter: [], jePerson: true }],
    };
    zeigen(team);
    fireEvent.click(screen.getByRole('button', { name: /Küche/ }));
    expect(stammSpalte()).toBeTruthy();
    menuPunkt('Spalten dieser Ansicht');
    fireEvent.click(fenster().getByRole('checkbox', { name: 'Stamm' }));
    fireEvent.click(fenster().getByRole('button', { name: 'Übernehmen' }));
    expect(stammSpalte()).toBeNull();
    await waitFor(() => expect(em.aendereEinstellungen).toHaveBeenCalledTimes(1));
    const neu = gespeichert(team);
    expect(neu.ansichten![0].tabelle?.person?.reihe).toEqual(spaltenWahl(e(), 'person').reihe);
    expect('eigeneFelder' in neu).toBe(false);
  });

  it('Druckliste und „Neue Ansicht“: eine eigene Gruppe, nicht angehakt', () => {
    zeigen();
    jePerson();
    const pruefen = () => {
      const gruppe = within(
        screen.getByRole('region', { name: 'Eigene Felder aus ChurchTools' }),
      ).getAllByRole<HTMLInputElement>('checkbox');
      expect(gruppe.map((c) => [c.parentElement?.textContent, c.checked])).toEqual([
        ['Stamm', false],
      ]);
    };
    menuPunkt('Druckliste');
    pruefen();
    fireEvent.click(fenster().getByRole('checkbox', { name: 'Stamm' }));
    expect(within(fenster().getByLabelText('Vorschau')).getByText('Füchse')).toBeTruthy();
    fireEvent.click(fenster().getByRole('button', { name: 'Abbrechen' }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Ansicht' }));
    pruefen();
  });

  it('im Fenster der Anmeldung steht „Stamm“ bei der Person – nur, wo er ausgefüllt ist', () => {
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Maria Beispiel' }));
    expect(fenster().getAllByText('Stamm')).toHaveLength(1);
    expect(fenster().getByText('Füchse')).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';
import * as P from './einteilungPdf';
import { EinteilungReiter, type Verlassen } from './EinteilungReiter';

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);
// Die Vorschau zeichnet mit pdf.js – hier zählt, was aufs Blatt kommt.
vi.mock('@ui/teilen/PdfSeitenVorschau', () => ({ PdfSeitenVorschau: () => null }));
vi.mock('./einteilungPdf', () => ({ einteilungPdf: vi.fn() }));
const pdf = vi.mocked(P.einteilungPdf);

const FELD = 50;
let n: ReturnType<typeof nachbau>;
beforeEach(() => {
  sessionStorage.clear();
  pdf.mockResolvedValue({ getNumberOfPages: () => 1 } as never);
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  n.ct.feld(FELD, 'Zimmer', 'select', ['Rot', 'Blau']);
  const rot = n.ct.felder.get(FELD)!.options![0].id;
  n.ct.mitglieder = [
    mitglied(1, { [FELD]: rot }, { vor: 'Mia', nach: 'Berg' }),
    mitglied(2, {}, { vor: 'Leon', nach: 'Ernst' }),
    mitglied(9, { [FELD]: rot }, { vor: 'Anna', nach: 'Lang', groupTypeRoleId: 35 }),
  ];
});

const element = (verlassen?: Verlassen) => (
  <EinteilungReiter
    veranstaltung={VERANSTALTUNG}
    titel="Sommerlager"
    gemeinde="Testgemeinde"
    feld={FELD}
    einteilungen={[{ feld: FELD, name: 'Zimmer' }]}
    onWechsel={() => {}}
    e={neueEinstellungen('einfach')}
    stichtag="2027-07-01"
    onGespeichert={() => {}}
    verlassen={verlassen}
  />
);
async function zeigen(verlassen?: Verlassen) {
  const r = render(element(verlassen));
  await screen.findByRole('heading', { name: 'Zimmer' });
  return r;
}
const drucken = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Drucken …' }));
};
const druckFenster = () => screen.findByRole('dialog', { name: 'Drucken' });
const blatt = () => pdf.mock.lastCall![0];
const einteilen = () => {
  fireEvent.click(screen.getByRole('button', { name: /Leon Ernst/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Blau/ }));
};

describe('„Drucken …“', () => {
  it('Vorgabe: Übersicht, Nachnamen gekürzt, mit Mitarbeitern; sagt, wer fehlt', async () => {
    await zeigen();
    drucken();
    const f = await druckFenster();
    await waitFor(() => expect(pdf).toHaveBeenCalled());
    expect(blatt()).toMatchObject({
      art: 'uebersicht',
      titel: 'Sommerlager',
      untertitel: 'Zimmer',
      gemeinde: 'Testgemeinde',
      gruppen: [
        { name: 'Rot', teilnehmer: ['Mia B.'], mitarbeiter: ['Anna L.'] },
        { name: 'Blau', teilnehmer: [], mitarbeiter: [] },
      ],
    });
    expect(within(f).getByText(/^1 Teilnehmer hat noch keine Gruppe/)).toBeTruthy();
    expect(await within(f).findByText(/Sommerlager – Zimmer\.pdf/)).toBeTruthy();
  });

  it('umschalten: je Gruppe ein Blatt, ganze Nachnamen, ohne Mitarbeiter', async () => {
    await zeigen();
    drucken();
    const f = await druckFenster();
    expect(within(f).getByText('2 Blätter zum Aushängen')).toBeTruthy();
    fireEvent.click(within(f).getByRole('radio', { name: /Je Gruppe ein Blatt/ }));
    fireEvent.click(within(f).getByRole('button', { name: 'Nachnamen abkürzen' }));
    fireEvent.click(within(f).getByRole('button', { name: 'Mitarbeiter mit drucken' }));
    await waitFor(() => expect(blatt().art).toBe('je'));
    expect(blatt().gruppen[0]).toMatchObject({ teilnehmer: ['Mia Berg'], mitarbeiter: [] });
  });

  it('kein Mitarbeiter eingeteilt: kein Schalter dafür', async () => {
    n.ct.mitglieder[2] = mitglied(9, {}, { vor: 'Anna', nach: 'Lang', groupTypeRoleId: 35 });
    await zeigen();
    drucken();
    const f = await druckFenster();
    expect(within(f).queryByRole('button', { name: 'Mitarbeiter mit drucken' })).toBeNull();
  });

  it('ohne Gruppen gibt es nichts zu drucken', async () => {
    n.ct.felder.get(FELD)!.options = [];
    await zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    expect(screen.getByRole('menuitem', { name: 'Drucken …' })).toHaveProperty('disabled', true);
  });
});

describe('Drucken mit offenen Änderungen', () => {
  const frage = () => screen.findByRole('alertdialog');

  it('fragt erst; nach „Speichern“ steht das Gespeicherte auf dem Blatt', async () => {
    await zeigen();
    einteilen();
    drucken();
    const f = await frage();
    expect(f.textContent).toContain('Gedruckt wird nur, was gespeichert ist.');
    expect(pdf).not.toHaveBeenCalled();
    fireEvent.click(within(f).getByRole('button', { name: 'Speichern' }));
    await druckFenster();
    await waitFor(() => expect(pdf).toHaveBeenCalled());
    expect(blatt().gruppen[1].teilnehmer).toEqual(['Leon E.']);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('„Verwerfen“: druckt den Stand davor', async () => {
    await zeigen();
    einteilen();
    drucken();
    fireEvent.click(within(await frage()).getByRole('button', { name: 'Verwerfen' }));
    await druckFenster();
    await waitFor(() => expect(pdf).toHaveBeenCalled());
    expect(blatt().gruppen[1].teilnehmer).toEqual([]);
  });

  it('„Hier bleiben“: kein Druckfenster, die Änderung ist noch da', async () => {
    await zeigen();
    einteilen();
    drucken();
    fireEvent.click(within(await frage()).getByRole('button', { name: 'Hier bleiben' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: /^Blau.*Leon/ })).toBeTruthy();
  });

  it('Speichern scheitert: kein Druckfenster, die Meldung steht in der Leiste', async () => {
    await zeigen();
    einteilen();
    drucken();
    n.ct.vor = (x) => {
      if (x.startsWith('PATCH /groups/')) throw new ApiError(403, 'Nein.');
    };
    fireEvent.click(within(await frage()).getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText('Nein.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(pdf).not.toHaveBeenCalled();
  });
});

describe('Weggehen', () => {
  const verlassen = (frage: boolean) => ({
    frage,
    onGeaendert: vi.fn(),
    onWeiter: vi.fn(),
    onBleiben: vi.fn(),
  });

  it('während schon gespeichert wird: geht weiter, sobald es fertig ist', async () => {
    const { rerender } = await zeigen(verlassen(false));
    einteilen();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    const v = verlassen(true);
    rerender(element(v));
    await waitFor(() => expect(v.onWeiter).toHaveBeenCalledTimes(1));
    expect(v.onBleiben).not.toHaveBeenCalled();
    await act(async () => {});
  });

  it('schon beim Öffnen gefragt, nichts offen: nur weiter, nie „bleiben“', async () => {
    const v = verlassen(true);
    await zeigen(v);
    expect(v.onWeiter).toHaveBeenCalled();
    expect(v.onBleiben).not.toHaveBeenCalled();
  });
});

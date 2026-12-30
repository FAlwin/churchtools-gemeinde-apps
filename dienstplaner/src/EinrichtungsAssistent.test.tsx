// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { Befund } from '@shared/ct/einrichtung';
import type { Auswahl } from '@shared/dienstplan/einrichtungSoll';
import { EinrichtungsAssistent, FRAGE_MEHR, type Einstieg } from './EinrichtungsAssistent';
import { einrichten, ladeStand, pruefen, type EinrichtungsStand } from './einrichtungDaten';
import type { Start } from './start';

vi.mock('./einrichtungDaten', async (echt) => ({
  ...(await echt<typeof import('./einrichtungDaten')>()),
  ladeStand: vi.fn(),
  pruefen: vi.fn(),
  einrichten: vi.fn(),
}));

const ROLLEN = [
  { id: 71, name: 'Leiter', leitung: true },
  { id: 72, name: 'Mitarbeiter', leitung: false },
];
/** Gruppe 7 besetzt beide Dienstgruppen; nur der Leiter plant. */
const stand = (teil: Partial<Auswahl> = {}, kalender = true): EinrichtungsStand => ({
  dienstgruppen: [
    { id: 3, name: 'Gebet', gruppen: [7] },
    { id: 4, name: 'Moderation', gruppen: [7] },
  ],
  gruppen: new Map([[7, { name: 'Fürbitte', rollen: ROLLEN, typRolle: new Map() }]]),
  auswahl: {
    dienstgruppen: [3, 4].map((id) => ({
      id,
      gruppen: [{ id: 7, mitarbeit: [71, 72], planer: [71], frei: false }],
    })),
    weggelassen: [],
    fertig: true,
    ...teil,
  },
  gespeichert: true,
  kalender: kalender ? [{ id: 1, name: 'Gottesdienste' }] : null,
});
const oeffnen = async (s: EinrichtungsStand, schritt: Einstieg = FRAGE_MEHR) => {
  vi.mocked(ladeStand).mockResolvedValue(s);
  render(
    <EinrichtungsAssistent
      start={{} as Start}
      schritt={schritt}
      aendern
      fertigKnopf="Fertig"
      onSchliessen={vi.fn()}
      onFertig={vi.fn()}
    />,
  );
  await act(async () => {});
};
const haken = (name: RegExp | string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const teil = (name: string) => within(screen.getByRole('region', { name }));
const weiter = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Weiter' });
const klick = (e: HTMLElement) => act(async () => void fireEvent.click(e));
const ABLAUF = 'Abläufe schreiben';
const ABWESEND = 'Abwesenheiten aller sehen und pflegen';

beforeEach(() => {
  vi.mocked(pruefen).mockImplementation((punkte) =>
    Promise.resolve(punkte.map((punkt): Befund => ({ punkt, stand: { art: 'ok' } }))),
  );
  vi.mocked(einrichten).mockResolvedValue();
});

describe('„Wer darf noch mehr?“', () => {
  it('nichts vorausgewählt, die Warnungen stehen da; gewählt wird nur aus „Wer plant?“, je Gruppe einmal', async () => {
    await oeffnen(stand());
    // Nur diese Frage braucht die Kalender.
    expect(vi.mocked(ladeStand).mock.calls[0][1]).toBe(true);
    expect(screen.getAllByRole('checkbox').map((c) => (c as HTMLInputElement).checked)).toEqual([
      false,
      false,
      false,
    ]);
    expect(screen.getByText(/^Achtung: Diese Personen sehen und ändern/)).toBeTruthy();
    expect(screen.getByText(/umfasst dort mehr als Infos und Dateien/)).toBeTruthy();
    await klick(haken(/^Abläufe schreiben/));
    const t = teil(ABLAUF);
    expect(t.getAllByRole('group', { name: 'Rollen in „Fürbitte“' })).toHaveLength(1);
    expect(t.queryByRole('checkbox', { name: 'Mitarbeiter' })).toBeNull();
    for (const n of ['Leiter', 'Gottesdienste'])
      expect(t.getByRole<HTMLInputElement>('checkbox', { name: n }).checked).toBe(false);
  });

  it('„Weiter“ erst mit Rolle und Kalender', async () => {
    await oeffnen(stand());
    expect(weiter().disabled).toBe(false);
    await klick(haken(/^Abläufe schreiben/));
    expect(weiter().disabled).toBe(true);
    await klick(teil(ABLAUF).getByRole('checkbox', { name: 'Leiter' }));
    expect(weiter().disabled).toBe(true);
    expect(screen.getByText('Wähle mindestens eine Rolle und einen Kalender.')).toBeTruthy();
    await klick(teil(ABLAUF).getByRole('checkbox', { name: 'Gottesdienste' }));
    expect(weiter().disabled).toBe(false);
    await klick(haken(/^Abwesenheiten aller/));
    expect(weiter().disabled).toBe(true);
  });

  it('eine gespeicherte Rolle, die nicht mehr plant, gibt „Weiter“ nicht frei', async () => {
    await oeffnen(stand({ mehr: { abwesenheiten: { rollen: [72] } } }));
    expect(haken(/^Abwesenheiten aller/).checked).toBe(true);
    expect(weiter().disabled).toBe(true);
  });

  it('Kalender nicht zu sehen: Abläufe und Infos gesperrt und unverändert, Abwesenheiten wählbar', async () => {
    const ablauf = { rollen: [71], kalender: [5], vorlagen: false };
    await oeffnen(stand({ mehr: { ablauf } }, false));
    expect(haken(/^Abläufe schreiben/).disabled).toBe(true);
    expect(haken(/^Infos und Dateien/).disabled).toBe(true);
    expect(screen.getAllByText(/^ChurchTools zeigt dir die Kalender nicht/)).toHaveLength(2);
    await klick(haken(/^Abwesenheiten aller/));
    await klick(teil(ABWESEND).getByRole('checkbox', { name: 'Leiter' }));
    await klick(weiter());
    await klick(screen.getByRole('button', { name: 'Fertig' }));
    expect(vi.mocked(einrichten).mock.calls[0][0].auswahl.mehr).toEqual({
      ablauf,
      abwesenheiten: { rollen: [71] },
    });
  });

  it('Rollen gerade nicht lesbar: Die gespeicherte Wahl geht beim Speichern nicht verloren', async () => {
    const mehr = { abwesenheiten: { rollen: [71] } };
    const s = stand({ mehr });
    s.gruppen.get(7)!.rollen = [];
    await oeffnen(s);
    expect(
      teil(ABWESEND).getByRole<HTMLInputElement>('checkbox', { name: 'Rolle 71' }).checked,
    ).toBe(true);
    await klick(weiter());
    await klick(screen.getByRole('button', { name: 'Fertig' }));
    expect(vi.mocked(einrichten).mock.calls[0][0].auswahl.mehr).toEqual(mehr);
  });

  it('niemand gewählt: speichert „niemand“ und prüft trotzdem alle Punkte', async () => {
    await oeffnen(stand());
    await klick(weiter());
    const ids = vi.mocked(pruefen).mock.calls[0][0].map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['mitmachen:72', 'planen:71', 'leitung:3']));
    await klick(screen.getByRole('button', { name: 'Fertig' }));
    expect(vi.mocked(einrichten).mock.calls[0][0]).toMatchObject({
      auswahl: { mehr: {} },
      merken: true,
    });
  });

  it.each([
    ['die drei anderen Fragen', 0, 3],
    ['„Beheben …“', null, 0],
  ])('%s: erfinden keine Antwort', async (_, schritt, fragen) => {
    await oeffnen(stand(), schritt);
    expect(vi.mocked(ladeStand).mock.calls[0][1]).toBe(false);
    for (let i = 0; i < fragen; i++) await klick(weiter());
    await klick(screen.getByRole('button', { name: 'Fertig' }));
    expect('mehr' in vi.mocked(einrichten).mock.calls[0][0].auswahl).toBe(false);
  });
});

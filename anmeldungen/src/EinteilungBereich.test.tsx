// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import type { Ladestand } from '@ui/ct/useLaden';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { einteilungNeu } from './einteilungAnlegen';
import { VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';
import { EinteilenStart, EinteilungBereich } from './EinteilungBereich';
import { einteilungsFeld } from './einteilungsFeld';

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

// Mitglieder samt Verlauf liest `mitglieder.ts` – dort getestet; hier reicht „niemand hat geantwortet“.
vi.mock('./mitglieder', () => ({
  ladeMitglieder: vi
    .fn()
    .mockResolvedValue({ mitglieder: [], absagen: [], verlaufGekuerzt: false }),
}));

const E = neueEinstellungen('einfach');
let n: ReturnType<typeof nachbau>;
beforeEach(() => {
  sessionStorage.clear();
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  n.ct.mitglieder = [mitglied(1, {}, { vor: 'Mia', nach: 'Berg' })];
});

describe('Welches Feld die Einteilung hat', () => {
  it('keine → null; angelegt → ihr Feld; Feld in ChurchTools gelöscht → null', async () => {
    expect(await einteilungsFeld(VERANSTALTUNG)).toEqual({ feld: null });
    await einteilungNeu(VERANSTALTUNG, 'Zimmer');
    const feld = n.ct.wert()[0].feld;
    expect(await einteilungsFeld(VERANSTALTUNG)).toEqual({ feld });
    n.ct.felder.delete(feld);
    expect(await einteilungsFeld(VERANSTALTUNG)).toEqual({ feld: null });
  });

  it('nicht mehr lesbar → Fehler, nie „keine“ (sonst finge jemand neu an)', async () => {
    await einteilungNeu(VERANSTALTUNG, 'Zimmer');
    const wert = JSON.parse(n.ct.werte[0].value) as Record<string, unknown>;
    n.ct.werte[0].value = JSON.stringify({ ...wert, inhalt: 'kaputt' });
    await expect(einteilungsFeld(VERANSTALTUNG)).rejects.toThrow();
  });
});

describe('Bereich „Einteilung“', () => {
  function zeigen(lage: Ladestand<{ feld: number | null }>, darf = true) {
    const onEinteilen = vi.fn();
    const onNochmal = vi.fn();
    render(
      <EinteilungBereich
        lage={lage}
        darf={darf}
        onEinteilen={onEinteilen}
        onNochmal={onNochmal}
        veranstaltung={VERANSTALTUNG}
        e={E}
        stichtag="2027-07-01"
        onGespeichert={() => {}}
      />,
    );
    return { onEinteilen, onNochmal };
  }

  it('noch keine: sagt es; anfangen kann nur, wer einrichten darf', () => {
    const { onEinteilen } = zeigen({ art: 'fertig', daten: { feld: null } });
    expect(screen.getByText(/noch keine Einteilung/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Einteilen …' }));
    expect(onEinteilen).toHaveBeenCalledTimes(1);
  });

  it('noch keine, ohne Recht: kein Knopf', () => {
    zeigen({ art: 'fertig', daten: { feld: null } }, false);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('Laden scheitert: „Erneut versuchen“', () => {
    const { onNochmal } = zeigen({
      art: 'fehler',
      fehler: { text: 'Geht gerade nicht.', nochmal: true },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(onNochmal).toHaveBeenCalledTimes(1);
  });

  it('mit Feld: die Einteilung', async () => {
    n.ct.feld(50, 'Zimmer', 'select', ['Rot']);
    zeigen({ art: 'fertig', daten: { feld: 50 } });
    expect(await screen.findByRole('heading', { name: 'Zimmer' })).toBeTruthy();
  });
});

describe('Fenster „Einteilen“ öffnen', () => {
  it('Laden scheitert: Meldung im Fenster, danach geht es', async () => {
    n.ct.vor = () => {
      throw new ApiError(502, 'x');
    };
    render(<EinteilenStart id={VERANSTALTUNG} e={E} onClose={() => {}} onFertig={() => {}} />);
    const nochmal = await screen.findByRole('button', { name: 'Erneut versuchen' });
    n.ct.vor = null;
    fireEvent.click(nochmal);
    expect(await screen.findByText('Wie heißt die Einteilung?')).toBeTruthy();
  });
});

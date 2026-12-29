// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as E from './einrichten';
import * as G from './gemeinde';
import { GemeindeFenster } from './GemeindeFenster';
import type { EinrichtungsLage } from '@shared/anmeldung/einrichtungSoll';
import { knopfFolge } from '@ui/fenster/fenster.testutil';

vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  stammdaten: vi.fn(),
}));
vi.mock('./gemeinde', () => ({
  gemeindeVorgaben: vi.fn(),
  gemeindeEinstellungen: vi.fn(),
  pruefeFormularSeite: vi.fn(),
  speichereGemeindeEinstellungen: vi.fn(),
}));
const ei = vi.mocked(E);
const gm = vi.mocked(G);

/** Eingerichtet, aber ohne „Berechtigungen verwalten“. */
const LAGE: EinrichtungsLage = {
  einstellungen: true,
  alleAblagen: true,
  darfAnlegen: false,
  verwalten: false,
  angefangen: false,
};
vi.mock('./einladung', () => ({ einladungLesen: async () => ({ art: 'fehlt' }) }));
vi.mock('./Pruefung', () => ({ Pruefung: () => <p>Prüfliste</p> }));

beforeEach(() => {
  ei.stammdaten.mockResolvedValue({
    status: [
      { id: 2, name: 'status.potential', nameTranslated: 'Interessent', isMember: false },
      { id: 3, name: 'status.member', nameTranslated: 'Mitglied', isMember: true },
    ],
    standorte: [
      { id: 0, name: 'Zentrale' },
      { id: 5, name: 'Nord' },
    ],
    bereiche: [{ id: 1, name: 'Gemeindeliste' }],
  });
  gm.gemeindeVorgaben.mockResolvedValue({ statusId: 2, departmentId: 1 });
  gm.gemeindeEinstellungen.mockResolvedValue({
    neuePersonen: null,
    formularAdresse: null,
    zahlarten: ['Überweisung', 'Bar', 'PayPal'],
  });
  gm.pruefeFormularSeite.mockResolvedValue({
    erreichbar: true,
    erlaubt: false,
    herkunft: 'https://anmeldung.beispiel.de',
  });
  gm.speichereGemeindeEinstellungen.mockResolvedValue();
});

describe('Einstellungen der Gemeinde (A6-2)', () => {
  it('lässt sich nichts laden: Fehler statt der Felder', async () => {
    ei.stammdaten.mockRejectedValue(new TypeError('Failed to fetch'));
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={() => {}}
      />,
    );
    expect((await screen.findByRole('alert')).textContent).toMatch(/antwortet gerade nicht/);
    expect(screen.queryByLabelText('Status')).toBeNull();
  });

  it('Vorschlag vorbelegt; „Mitglied“ nicht wählbar; ohne Adresse und Standort kein Speichern', async () => {
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={() => {}}
      />,
    );
    const status = await screen.findByLabelText<HTMLSelectElement>('Status');
    expect(status.value).toBe('2');
    expect([...status.options].map((o) => o.textContent)).toEqual([
      'Bitte wählen …',
      'Interessent',
    ]);
    expect(screen.getByText(/Noch nicht gespeichert – das ist der Vorschlag/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Standort'), { target: { value: '5' } });
    // Standort gewählt, aber noch keine Adresse.
    expect(screen.getByRole('button', { name: 'Speichern' })).toHaveProperty('disabled', true);
  });

  it('Adresse: geprüft (antwortet, erlaubte Herkunft) – und normalisiert gespeichert', async () => {
    const gespeichert = vi.fn();
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={gespeichert}
      />,
    );
    fireEvent.change(await screen.findByLabelText('Standort'), { target: { value: '0' } });
    const feld = screen.getByLabelText('Adresse des Anmeldeformulars');
    fireEvent.change(feld, { target: { value: 'http://kaputt' } });
    expect(screen.getByText(/https-Adresse/)).toBeTruthy();
    fireEvent.change(feld, { target: { value: 'anmeldung.beispiel.de' } });
    fireEvent.blur(feld);
    await waitFor(() =>
      expect(gm.pruefeFormularSeite).toHaveBeenCalledWith('https://anmeldung.beispiel.de/'),
    );
    expect(await screen.findByText(/Die Seite antwortet/)).toBeTruthy();
    // Mit dem Klickweg dorthin – sonst findet den Punkt niemand (Rückmeldung 29.12.2026).
    expect(
      screen.getByText(
        /fehlt in ChurchTools bei den erlaubten Herkünften.*Integrationen → Cross-Origin Resource Sharing/,
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() =>
      expect(gm.speichereGemeindeEinstellungen).toHaveBeenCalledWith({
        neuePersonen: { statusId: 2, campusId: 0, departmentId: 1 },
        formularAdresse: 'https://anmeldung.beispiel.de/',
        zahlarten: ['Überweisung', 'Bar', 'PayPal'],
        links: {},
      }),
    );
    expect(gespeichert).toHaveBeenCalledWith('Einstellungen der Gemeinde gespeichert.');
  });

  it('Impressum und Datenschutzerklärung: kaputt sperrt, gut wird gespeichert – mit Hinweis auf vorhandene Veranstaltungen', async () => {
    gm.gemeindeEinstellungen.mockResolvedValue({
      neuePersonen: { statusId: 2, campusId: 0, departmentId: 1 },
      formularAdresse: 'https://anmeldung.beispiel.de/',
      zahlarten: ['Bar'],
      links: { datenschutz: 'https://beispiel.de/datenschutz' },
    });
    gm.gemeindeVorgaben.mockResolvedValue({ statusId: 2, campusId: 0, departmentId: 1 });
    const gespeichert = vi.fn();
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={gespeichert}
      />,
    );
    const feld = await screen.findByLabelText(/Impressum \(Link\)/);
    fireEvent.change(feld, { target: { value: 'impressum' } });
    expect(screen.getByRole('button', { name: 'Speichern' })).toHaveProperty('disabled', true);
    fireEvent.change(feld, { target: { value: 'beispiel.de/impressum' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() =>
      expect(gm.speichereGemeindeEinstellungen).toHaveBeenCalledWith(
        expect.objectContaining({
          links: {
            impressum: 'https://beispiel.de/impressum',
            datenschutz: 'https://beispiel.de/datenschutz',
          },
        }),
      ),
    );
    expect(gespeichert).toHaveBeenCalledWith(
      expect.stringMatching(/Bitte jede offene Veranstaltung einmal öffnen und speichern\./),
    );
  });

  it('ein geleerter Link wird als „keiner“ gespeichert – mit demselben Hinweis', async () => {
    gm.gemeindeEinstellungen.mockResolvedValue({
      neuePersonen: { statusId: 2, campusId: 0, departmentId: 1 },
      formularAdresse: 'https://anmeldung.beispiel.de/',
      zahlarten: ['Bar'],
      links: { datenschutz: 'https://beispiel.de/datenschutz' },
    });
    gm.gemeindeVorgaben.mockResolvedValue({ statusId: 2, campusId: 0, departmentId: 1 });
    const gespeichert = vi.fn();
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={gespeichert}
      />,
    );
    fireEvent.change(await screen.findByLabelText(/Datenschutzerklärung \(Link\)/), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() =>
      expect(gm.speichereGemeindeEinstellungen).toHaveBeenCalledWith(
        expect.objectContaining({ links: {} }),
      ),
    );
    expect(gespeichert).toHaveBeenCalledWith(expect.stringMatching(/jede offene Veranstaltung/));
  });

  it('gespeicherte Adresse steht vorne drin', async () => {
    gm.gemeindeEinstellungen.mockResolvedValue({
      neuePersonen: { statusId: 2, campusId: 0, departmentId: 1 },
      formularAdresse: 'https://anmeldung.beispiel.de/',
      zahlarten: ['Bar'],
    });
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={() => {}}
      />,
    );
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLInputElement>('Adresse des Anmeldeformulars').value).toBe(
        'https://anmeldung.beispiel.de/',
      ),
    );
    expect(screen.queryByText(/das ist der Vorschlag/)).toBeNull();
  });

  it('Zahlarten (A7-2): hinzufügen, entfernen – die letzte bleibt', async () => {
    gm.gemeindeEinstellungen.mockResolvedValue({
      neuePersonen: { statusId: 2, campusId: 0, departmentId: 1 },
      formularAdresse: 'https://anmeldung.beispiel.de/',
      zahlarten: ['Überweisung', 'Bar'],
    });
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={() => {}}
      />,
    );
    fireEvent.change(await screen.findByLabelText('Standort'), { target: { value: '0' } });
    const neu = await screen.findByLabelText('Neue Zahlart');
    fireEvent.change(neu, { target: { value: ' Kartenzahlung ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Überweisung entfernen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bar entfernen' }));
    expect(screen.getByRole('button', { name: 'Kartenzahlung entfernen' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() =>
      expect(gm.speichereGemeindeEinstellungen).toHaveBeenCalledWith(
        expect.objectContaining({ zahlarten: ['Kartenzahlung'] }),
      ),
    );
  });
});

/** Fenster wie ChurchTools (E6-O F4): X oben rechts, „Speichern“ unten rechts. */
describe('Einstellungen der Gemeinde im ChurchTools-Aufbau', () => {
  it('unten „Abbrechen · Speichern“', async () => {
    render(
      <GemeindeFenster
        lage={LAGE}
        onAssistent={() => {}}
        onClose={() => {}}
        onGespeichert={() => {}}
      />,
    );
    await screen.findByLabelText('Status');
    expect(knopfFolge()[0]).toBe('Fenster schließen');
    expect(knopfFolge().slice(-2)).toEqual(['Abbrechen', 'Speichern']);
  });
});

describe('Einrichtung in den Einstellungen (ER-6a)', () => {
  const zeigen = (teil: Partial<EinrichtungsLage>, onAssistent = vi.fn()) =>
    render(
      <GemeindeFenster
        lage={{ ...LAGE, ...teil }}
        onAssistent={onAssistent}
        onClose={() => {}}
        onGespeichert={() => {}}
      />,
    );

  it('nur mit „Berechtigungen verwalten“ gibt es die Zeile „Einrichtung“; sie führt zur Prüfliste und zurück', async () => {
    const { unmount } = zeigen({});
    await screen.findByLabelText('Status');
    expect(screen.queryByRole('button', { name: /Einrichtung/ })).toBeNull();
    unmount();
    zeigen({ verwalten: true });
    fireEvent.click(await screen.findByRole('button', { name: /Einrichtung/ }));
    expect(screen.getByText('Prüfliste')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Zurück/ }));
    expect(await screen.findByLabelText('Status')).toBeTruthy();
  });

  it.each([
    ['Einrichtung', /Einrichtung/],
    ['Einladung „Einrichten …“', /Einrichten …/],
  ])(
    '%s mit ungespeicherter Eingabe: bleibt hier und sagt es, statt sie zu verwerfen',
    async (_, name) => {
      const onAssistent = vi.fn();
      zeigen({ verwalten: true }, onAssistent);
      const adresse = await screen.findByLabelText<HTMLInputElement>(
        'Adresse des Anmeldeformulars',
      );
      await screen.findByLabelText('Status');
      const knopf = await screen.findByRole('button', { name });
      fireEvent.change(adresse, { target: { value: 'anmeldung.neu.de' } });
      fireEvent.click(knopf);
      expect(screen.getByText(/Speichere es zuerst/)).toBeTruthy();
      expect(adresse.value).toBe('anmeldung.neu.de');
      expect(onAssistent).not.toHaveBeenCalled();
      // Zurück auf den gespeicherten Stand: Es geht weiter.
      fireEvent.change(adresse, { target: { value: '' } });
      fireEvent.click(knopf);
      expect(onAssistent.mock.calls.length + screen.queryAllByText('Prüfliste').length).toBe(1);
    },
  );

  it('auch ein halb getippter Link zählt als ungespeicherte Eingabe', async () => {
    zeigen({ verwalten: true });
    const link = await screen.findByLabelText<HTMLInputElement>('Impressum (Link)');
    fireEvent.change(link, { target: { value: 'kein link' } });
    fireEvent.click(screen.getByRole('button', { name: /Einrichtung/ }));
    expect(screen.getByText(/Speichere es zuerst/)).toBeTruthy();
    fireEvent.change(link, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Einrichtung/ }));
    expect(screen.getByText('Prüfliste')).toBeTruthy();
  });

  it('ohne Ablage: keine Felder, die niemand speichern könnte – Prüfliste oder der Weg dorthin', () => {
    const { unmount } = zeigen({ einstellungen: false, verwalten: true });
    expect(screen.getByText('Prüfliste')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull();
    unmount();
    zeigen({ einstellungen: false });
    expect(screen.getByText(/noch nicht eingerichtet, oder dir fehlt/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull();
  });
});

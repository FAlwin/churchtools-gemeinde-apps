// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { _vergissModul } from '@ui/ct/modulPort';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import { App } from './App';
import { demoStarten } from './demo';

vi.mock('./naechsterTermin', () => ({ useNaechsterTermin: () => null }));
vi.mock('./Zuhoeren', () => ({ Zuhoeren: () => <p>Zuhören</p> }));
vi.mock('./Technik', () => ({ Technik: () => <p>Technik</p> }));

/** Die Seite vom ersten Öffnen bis „startklar“, gegen das nachgespielte ChurchTools der Demo. */
const echt = window.fetch;
beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/gebetsabend/');
  vi.stubGlobal('location', new URL('https://ct.test/ccm/gebetsabend/'));
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  vi.useRealTimers();
  window.fetch = echt;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const knopf = (name: string | RegExp) => screen.findByRole('button', { name });

describe('Gemeinde-Stream einrichten', () => {
  it('Karte → drei Fragen → Vorschau → eingerichtet → die Seite läuft', async () => {
    demoStarten('');
    render(<App />);
    fireEvent.click(await knopf('Einrichten'));
    expect(await screen.findByText('Wer darf zuhören?')).toBeTruthy();
    fireEvent.click(await knopf('Weiter'));
    fireEvent.change(await screen.findByLabelText('Gruppe'), { target: { value: '7' } });
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Leiter' }));
    fireEvent.click(await knopf('Weiter'));
    fireEvent.change(await screen.findByLabelText('Kalender'), { target: { value: '1' } });
    fireEvent.click(await knopf('Weiter'));
    fireEvent.click(await knopf('5 Punkte einrichten'));
    expect(await screen.findByText('Gemeinde-Stream ist startklar')).toBeTruthy();
    fireEvent.click(await knopf('Übertragung öffnen'));
    expect(await screen.findByText('Zuhören')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Einstellungen → Einrichtung → „Beheben“ ergänzt das fehlende Recht und prüft neu', async () => {
    demoStarten('fehlt');
    render(<App />);
    fireEvent.click(await knopf('Einstellungen'));
    fireEvent.click(await knopf(/Ablagen und Rechte/));
    expect(await screen.findByText('1 Punkt offen')).toBeTruthy();
    fireEvent.click(await knopf('Beheben …'));
    // Die Vorschau nennt die Rolle beim Namen, nicht bei der Nummer.
    expect(
      await screen.findByRole('checkbox', { name: /Rechte für „Mitarbeiter“ in „Technik“/ }),
    ).toBeTruthy();
    fireEvent.click(await knopf('1 Punkt einrichten'));
    await screen.findByText('Gemeinde-Stream ist startklar');
    fireEvent.click(await knopf('Fenster schließen'));
    expect(await screen.findByText('Eingerichtet')).toBeTruthy();
  });

  it('läuft schon ohne Auswahl: nie gesperrt; in der Prüfliste „Auswahl festlegen“', async () => {
    demoStarten('bestand');
    render(<App />);
    expect(await screen.findByText('Zuhören')).toBeTruthy();
    expect(screen.queryByText('Die Einrichtung ist noch nicht fertig.')).toBeNull();
    fireEvent.click(await knopf('Einstellungen'));
    fireEvent.click(await knopf(/Ablagen und Rechte/));
    fireEvent.click(await knopf('Auswahl festlegen'));
    expect(await screen.findByText('Wer darf zuhören?')).toBeTruthy();
    expect(screen.getByText(/bleiben die Rechte in ChurchTools bestehen/)).toBeTruthy();
  });

  it('„Ändern“ beim Kalender auf „kein Termin“: steht als Änderung in der Vorschau', async () => {
    demoStarten('fehlt');
    render(<App />);
    fireEvent.click(await knopf('Einstellungen'));
    fireEvent.click(await knopf(/Ablagen und Rechte/));
    fireEvent.click(await knopf('Wann wird übertragen? ändern'));
    fireEvent.change(await screen.findByLabelText('Kalender'), { target: { value: '' } });
    fireEvent.click(await knopf('Weiter'));
    expect(await screen.findByRole('checkbox', { name: /Kein Termin auf der Seite/ })).toBeTruthy();
  });

  it('„Neu prüfen“ bei einem Ausfall: kein altes „Eingerichtet“ bleibt stehen', async () => {
    demoStarten('fehlt');
    render(<App />);
    fireEvent.click(await knopf('Einstellungen'));
    fireEvent.click(await knopf(/Ablagen und Rechte/));
    await screen.findByText('1 Punkt offen');
    const original = window.fetch;
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      return url.includes('/permissions/definitions')
        ? Promise.resolve(new Response('', { status: 503 }))
        : original(input, init);
    };
    const neuPruefen = await knopf('Neu prüfen');
    // Erst wird ein paar Mal gewartet, dann steht es da.
    vi.useFakeTimers();
    fireEvent.click(neuPruefen);
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByText('ChurchTools antwortet gerade nicht.')).toBeTruthy();
    expect(screen.queryByText('1 Punkt offen')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(25_000));
    vi.useRealTimers();
    expect(screen.getByText(/Nicht prüfbar/)).toBeTruthy();
    expect(screen.queryByText('1 Punkt offen')).toBeNull();
    expect(screen.queryByText('in Ordnung')).toBeNull();
  });

  it('Abbruch mittendrin, Fenster zu: die Karte „noch nicht fertig“ führt weiter', async () => {
    demoStarten('stoerung');
    render(<App />);
    fireEvent.click(await knopf('Einrichten'));
    fireEvent.click(await knopf('Weiter'));
    fireEvent.change(await screen.findByLabelText('Gruppe'), { target: { value: '7' } });
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Leiter' }));
    fireEvent.click(await knopf('Weiter'));
    fireEvent.click(await knopf('Weiter'));
    fireEvent.click(await knopf(/Punkte einrichten/));
    // Die Demo setzt einmal aus: Es ginge nach zwei Sekunden von selbst weiter – hier hält jemand an.
    fireEvent.click(await knopf('Anhalten'));
    expect(await screen.findByText('Angehalten')).toBeTruthy();
    fireEvent.click(await knopf('Fenster schließen'));
    expect(await screen.findByText('Die Einrichtung ist noch nicht fertig.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Weiter einrichten' })).toBeTruthy();
  });

  it('In einer Pause von ChurchTools geschlossen: Die Karte kommt danach von selbst wieder', async () => {
    demoStarten('');
    render(<App />);
    fireEvent.click(await knopf('Einrichten'));
    fireEvent.click(await knopf('Weiter'));
    fireEvent.change(await screen.findByLabelText('Gruppe'), { target: { value: '7' } });
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Leiter' }));
    fireEvent.click(await knopf('Weiter'));
    fireEvent.click(await knopf('Weiter'));
    const los = await knopf(/Punkte einrichten/);
    vi.useFakeTimers();
    const original = window.fetch;
    window.fetch = (input, init) => {
      if (init?.method !== 'PUT') return original(input, init);
      window.fetch = original;
      return Promise.resolve(new Response('', { status: 429, headers: { 'Retry-After': '20' } }));
    };
    fireEvent.click(los);
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getByText('ChurchTools macht kurz Pause.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.queryByRole('alert')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(25_000));
    vi.useRealTimers();
    expect(screen.getByText('Die Einrichtung ist noch nicht fertig.')).toBeTruthy();
  });
});

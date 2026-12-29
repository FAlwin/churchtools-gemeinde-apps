// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { _vergissModul } from '@ui/ct/modulPort';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import { Assistent, FRAGE_ANMELDEN } from './Assistent';

/** Die Frage „Wer darf sich mit eigenem Zugang anmelden?“ (ER-6c) – gegen das nachgespielte ChurchTools der Demo. */
let schreibend: string[];
const echt = window.fetch;
async function zeige(fall: string, a: { schritt?: number | null; einladung?: boolean } = {}) {
  vi.resetModules();
  const { demoStarten } = await import('./demo');
  demoStarten(fall);
  const innen = window.fetch;
  window.fetch = (ziel, init) => {
    if ((init?.method ?? 'GET') !== 'GET' && !String(ziel).includes('index.php'))
      schreibend.push(String(ziel));
    return innen(ziel, init);
  };
  render(
    <Assistent
      schritt={a.schritt === undefined ? FRAGE_ANMELDEN : a.schritt}
      aendern
      einladung={a.einladung}
      fertigKnopf="Zur Prüfliste"
      onSchliessen={() => {}}
      onFertig={() => {}}
    />,
  );
}
beforeEach(() => {
  schreibend = [];
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/anmeldungen/');
  vi.stubGlobal('location', new URL('https://ct.test/ccm/anmeldungen/'));
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  window.fetch = echt;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const an = (name: RegExp) => screen.getByRole<HTMLInputElement>('checkbox', { name }).checked;
const EINLADUNG = /Im Anmeldeformular einen Zugang/;
const vorschau = () => screen.findByText(/Noch ist nichts gespeichert/);

describe('Assistent: „Wer darf sich mit eigenem Zugang anmelden?“', () => {
  it('Vorschlag vorgewählt, die Einladung nicht; die Vorschau zeigt beides erst nach der Wahl und schreibt nichts', async () => {
    await zeige('einrichten');
    await screen.findByText('Wer darf sich mit eigenem Zugang anmelden?');
    expect([an(/Interessent/), an(/Mitglied/), an(EINLADUNG)]).toEqual([true, true, false]);
    fireEvent.click(screen.getByRole('checkbox', { name: /Interessent/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    await vorschau();
    expect(screen.getByText('Status „Mitglied“: Seite „Anmelden“ sehen')).toBeTruthy();
    expect(screen.queryByText('Status „Interessent“: Seite „Anmelden“ sehen')).toBeNull();
    expect(screen.queryByText('Einladung zu ChurchTools')).toBeNull();
    expect(schreibend).toEqual([]);
  });

  it('von „Einstellungen“ kommend ist die Einladung vorgewählt; ihre Folgen stehen offen in der Vorschau', async () => {
    await zeige('einrichten', { einladung: true });
    await screen.findByText('Wer darf sich mit eigenem Zugang anmelden?');
    expect(an(EINLADUNG)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    await vorschau();
    expect(screen.getByText(/Du wirst dort Leitung/)).toBeTruthy();
    expect(schreibend).toEqual([]);
  });

  it('„Beheben …“ (nur die Vorschau) schlägt „Anmelden“ nicht von selbst vor', async () => {
    await zeige('einrichten', { schritt: null });
    await vorschau();
    expect(screen.queryByText(/Seite „Anmelden“ sehen/)).toBeNull();
  });

  it('„Anmelden“ nicht installiert: gesagt, was gebraucht wird, keine Status zur Wahl', async () => {
    await zeige('ohneanmelden');
    expect(await screen.findByText(/braucht ihr die zweite Erweiterung „Anmelden“/)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /Mitglied/ })).toBeNull();
    expect(an(EINLADUNG)).toBe(false);
  });

  it('am Ende mit neuer Einladung: der Hinweis, offene Veranstaltungen einmal zu speichern', async () => {
    await zeige('admin', { einladung: true });
    await screen.findByText('Wer darf sich mit eigenem Zugang anmelden?');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    await vorschau();
    fireEvent.click(screen.getByRole('button', { name: /einrichten$/ }));
    await screen.findByText('Die Grundeinrichtung ist fertig', {}, { timeout: 4000 });
    expect(screen.getByText(/an jeder offenen Veranstaltung eine Kleinigkeit/)).toBeTruthy();
  });

  it('ohne Einladung kein solcher Hinweis', async () => {
    await zeige('admin');
    await screen.findByText('Wer darf sich mit eigenem Zugang anmelden?');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    await vorschau();
    fireEvent.click(screen.getByRole('button', { name: /einrichten$/ }));
    await screen.findByText('Die Grundeinrichtung ist fertig', {}, { timeout: 4000 });
    expect(screen.queryByText(/an jeder offenen Veranstaltung/)).toBeNull();
  });
});

// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { RechtsLinks } from '@shared/anmeldung/rechtsLinks';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import * as E from './einrichten';
import * as G from './gemeinde';
import { RechtsLinksKarte } from './RechtsLinksKarte';

vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  aendereEinstellungen: vi.fn(),
}));
vi.mock('./gemeinde', () => ({ gemeindeEinstellungen: vi.fn() }));
const aendern = vi.mocked(E.aendereEinstellungen);

const ALT = { impressum: 'https://alt.de/impressum' };
const NEU = { impressum: 'https://neu.de/impressum' };
const e = (x: Partial<OeffentlicheEinstellungen> = {}) => ({
  ...neueEinstellungen('einfach'),
  gemeindeLinks: ALT,
  ...x,
});
const gemeinde = (links?: RechtsLinks) =>
  vi.mocked(G.gemeindeEinstellungen).mockResolvedValue({
    neuePersonen: null,
    formularAdresse: null,
    zahlarten: [],
    ...(links ? { links } : {}),
  });
const zeigen = (x: OeffentlicheEinstellungen, darf = true, onGespeichert = () => {}) =>
  render(<RechtsLinksKarte id={7} e={x} darf={darf} onGespeichert={onGespeichert} />);

beforeEach(() => {
  gemeinde(ALT);
  aendern.mockResolvedValue(e());
});

describe('Karte „Links in der Fußzeile“', () => {
  it('zeigt, was im Formular steht und woher es kommt; aktuell: kein Hinweis', async () => {
    zeigen(e({ eigeneLinks: { datenschutz: 'https://camp.de/ds' } }));
    await waitFor(() => expect(G.gemeindeEinstellungen).toHaveBeenCalled());
    expect(screen.getByText('https://alt.de/impressum')).toBeTruthy();
    expect(screen.getByText('aus den Einstellungen der Gemeinde')).toBeTruthy();
    expect(screen.getByText('nur für diese Veranstaltung')).toBeTruthy();
    expect(screen.queryByText(/noch nicht übernommen/)).toBeNull();
  });

  it('Gemeinde geändert: Hinweis; Speichern ohne Eingabe übernimmt, ohne eigene Links zu setzen', async () => {
    gemeinde(NEU);
    const fertig = vi.fn();
    zeigen(e(), true, fertig);
    expect(await screen.findByText(/noch nicht übernommen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(fertig).toHaveBeenCalled());
    expect(aendern.mock.calls[0][0]).toBe(7);
    expect('eigeneLinks' in aendern.mock.calls[0][1](e())).toBe(false);
  });

  it('eigener Link: kaputte Eingabe sperrt, eine gute wird mit https gespeichert', async () => {
    zeigen(e());
    fireEvent.click(screen.getByRole('button', { name: 'Bearbeiten' }));
    const feld = screen.getByLabelText(/Impressum \(Link\)/);
    fireEvent.change(feld, { target: { value: 'kein link' } });
    expect(screen.getByRole('button', { name: 'Speichern' })).toHaveProperty('disabled', true);
    fireEvent.change(feld, { target: { value: 'camp.de/impressum' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(aendern).toHaveBeenCalled());
    expect(aendern.mock.calls[0][1](e()).eigeneLinks).toEqual({
      impressum: 'https://camp.de/impressum',
    });
  });

  it('ohne Recht: kein „Bearbeiten“; Gemeinde nicht lesbar: kein Hinweis, die Links stehen trotzdem da', async () => {
    vi.mocked(G.gemeindeEinstellungen).mockRejectedValue(new TypeError('Failed to fetch'));
    zeigen(e(), false);
    await waitFor(() => expect(G.gemeindeEinstellungen).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    expect(screen.getByText('https://alt.de/impressum')).toBeTruthy();
    expect(screen.queryByText(/noch nicht übernommen/)).toBeNull();
  });
});

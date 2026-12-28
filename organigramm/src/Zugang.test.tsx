// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _vergissModul } from '@ui/ct/modulPort';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import { App } from './App';

// Die ganze App samt Demo braucht auf einem beschäftigten Rechner länger als die üblichen 5 s.
vi.setConfig({ testTimeout: 20000 });
vi.mock('./textBreite', () => ({ textBreite: (t: string) => t.length * 8 }));

/** Die ganze App gegen das nachgespielte ChurchTools der Demo (ER-5b). */
let schreibend: string[];
const echt = window.fetch;
async function oeffne(
  fall: string,
  stoere?: (pfad: string) => Response | Promise<Response> | null,
) {
  vi.resetModules();
  const { demoStarten } = await import('./demo');
  demoStarten(fall);
  const innen = window.fetch;
  window.fetch = (ziel, init) => {
    const pfad = new URL(typeof ziel === 'string' ? ziel : (ziel as Request).url, 'https://ct.test')
      .pathname;
    if ((init?.method ?? 'GET') !== 'GET') schreibend.push(`${init?.method} ${pfad}`);
    const s = stoere?.(pfad);
    return s ? Promise.resolve(s) : innen(ziel, init);
  };
  render(<App />);
  await screen.findByText('Hallo Alex', {}, { timeout: 5000 });
}
beforeEach(() => {
  schreibend = [];
  localStorage.clear();
  window.location.hash = '';
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  vi.stubEnv('BASE_URL', '/ccm/organigramm/');
  window.settings = { base_url: window.location.origin + '/' };
});
afterEach(() => {
  cleanup();
  window.fetch = echt;
  vi.unstubAllEnvs();
});

const NEU = /noch nicht eingerichtet/;
const einstellungen = () => screen.queryByRole('button', { name: 'Einstellungen' });
const fenster = (name: string) => screen.findByRole('dialog', { name }, { timeout: 5000 });
/** Der Assistent, wenn er geladen hat – davor steht unter demselben Namen ein anderes Fenster („Wird geladen …“). */
const geladen = async (name: string) => {
  await screen.findByRole('combobox', { name: /Gruppentyp/ }, { timeout: 5000 });
  return screen.getByRole('dialog', { name });
};
/** Bis alles nachgeladen ist, was die Seite neben dem Baum holt. */
const ruhe = () => new Promise((r) => setTimeout(r, 300));

describe('Hinweis über dem Organigramm', () => {
  it('wer einrichten kann, bekommt „Einrichten …“; das Organigramm läuft darunter', async () => {
    await oeffne('zugangneu');
    expect(await screen.findByRole('button', { name: 'Einrichten …' })).toBeTruthy();
    expect(screen.getAllByText('Gottesdienst').length).toBeGreaterThan(0);
    expect(schreibend).toEqual([]);
  });

  it.each([
    ['zugangrecht', '„Kategorien erstellen“', '„Berechtigungen verwalten“'],
    ['zugangnurkat', '„Berechtigungen verwalten“', '„Kategorien erstellen“'],
  ])('%s: nennt genau das fehlende Recht', async (fall, fehlt, da) => {
    await oeffne(fall);
    expect((await screen.findByText(fehlt)).tagName).toBe('B');
    expect(screen.queryByText(da)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Einrichten …' })).toBeNull();
  });

  it('sagt den Weg mit dem Namen, der im Menü von ChurchTools steht', async () => {
    await oeffne('zugangrecht');
    expect(await screen.findByText(/in der Rechteverwaltung von ChurchTools/)).toBeTruthy();
  });

  it.each(['mitglied', 'zugangfertig', 'zugangunklar'])('%s: kein Hinweis', async (fall) => {
    await oeffne(fall);
    await ruhe();
    expect(screen.queryByText(NEU)).toBeNull();
  });

  it('hängt die Frage nach der Ablage, steht das Organigramm trotzdem da', async () => {
    await oeffne('zugangneu', (p) =>
      p === '/api/permissions/definitions' ? new Promise<Response>(() => {}) : null,
    );
    expect(screen.getAllByText('Gottesdienst').length).toBeGreaterThan(0);
    expect(screen.queryByText(NEU)).toBeNull();
  });
});

describe('Wer kommt an „Einstellungen“?', () => {
  it('ohne eines der Rechte: niemand', async () => {
    await oeffne('mitglied');
    expect(einstellungen()).toBeNull();
  });

  it('nur „Berechtigungen verwalten“: gleich die Einrichtung, keine Haken zum Ausblenden', async () => {
    await oeffne('zugangohnegruppen');
    fireEvent.click(einstellungen()!);
    const d = within(await fenster('Einrichtung'));
    expect(await d.findByText('Eingerichtet')).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Was das Organigramm zeigt' })).toBeNull();
    expect(d.queryByRole('checkbox')).toBeNull();
  });

  it('nur „Gruppen verwalten“: die Haken, aber keine Einrichtung', async () => {
    await oeffne('zugangnurkat');
    fireEvent.click(einstellungen()!);
    const d = within(await fenster('Was das Organigramm zeigt'));
    expect(d.queryByRole('button', { name: /^Einrichtung/ })).toBeNull();
  });

  it('beide: ein ungespeicherter Haken übersteht den Weg zur Einrichtung und zurück', async () => {
    await oeffne('zugangfertig');
    fireEvent.click(einstellungen()!);
    const d = within(await fenster('Was das Organigramm zeigt'));
    const haken = d.getAllByRole<HTMLInputElement>('checkbox')[0];
    const vorher = haken.checked;
    fireEvent.click(haken);
    fireEvent.click(d.getByRole('button', { name: /^Einrichtung/ }));
    const e = within(await fenster('Einrichtung'));
    await e.findByText('Eingerichtet');
    fireEvent.click(e.getByRole('button', { name: 'Zurück' }));
    const wieder = within(await fenster('Was das Organigramm zeigt'));
    expect(wieder.getAllByRole<HTMLInputElement>('checkbox')[0].checked).toBe(!vorher);
  });
});

describe('Assistent', () => {
  it('eine Gruppentyp-Rolle neu wählen, einrichten – danach ist der Hinweis weg', async () => {
    await oeffne('zugangneu');
    fireEvent.click(await screen.findByRole('button', { name: 'Einrichten …' }));
    const d = within(await geladen('Organigramm einrichten'));
    const typ = await d.findByRole('combobox', { name: /Gruppentyp/ }, { timeout: 5000 });
    // In einer neuen Gemeinde ist nichts vorausgewählt.
    expect(d.getAllByRole<HTMLInputElement>('checkbox').some((c) => c.checked)).toBe(false);
    fireEvent.change(typ, { target: { value: '2' } });
    const rollen = within(d.getByRole('group', { name: 'Gruppentyp „Dienst“' }));
    fireEvent.click(rollen.getByRole('checkbox', { name: 'Leiter' }));
    fireEvent.click(d.getByRole('button', { name: 'Weiter' }));
    expect(await d.findByText('Rechte für „Leiter“ in jeder Gruppe vom Typ „Dienst“')).toBeTruthy();
    expect(schreibend).toEqual([]);
    fireEvent.click(d.getByRole('button', { name: /einrichten$/ }));
    await d.findByText('Das Organigramm ist eingerichtet', {}, { timeout: 5000 });
    expect(schreibend.some((x) => x.includes('/permissions/group_type_role/16'))).toBe(true);
    fireEvent.click(d.getByRole('button', { name: 'Fertig' }));
    await waitFor(() => expect(screen.queryByText(NEU)).toBeNull());
  });

  it('Abwählen nimmt nichts weg und sagt das; ohne Änderung steht nicht „gespeichert“', async () => {
    await oeffne('zugangfertig');
    fireEvent.click(einstellungen()!);
    fireEvent.click(
      within(await fenster('Was das Organigramm zeigt')).getByRole('button', {
        name: /^Einrichtung/,
      }),
    );
    const p = within(await fenster('Einrichtung'));
    fireEvent.click(await p.findByRole('button', { name: /ändern$/ }));
    const d = within(await geladen('Einrichtung ergänzen'));
    const mitglied = await d.findByRole<HTMLInputElement>('checkbox', { name: /^Mitglied/ });
    expect(mitglied.checked).toBe(true);
    fireEvent.click(mitglied);
    expect(d.getByRole('note').textContent).toContain('Der Zugang bleibt in ChurchTools bestehen');
    fireEvent.click(d.getByRole('button', { name: 'Weiter' }));
    expect(await d.findByText('Nichts zu ändern')).toBeTruthy();
    fireEvent.click(d.getByRole('button', { name: 'Fertig' }));
    expect(await d.findByText(/Es wurde nichts geändert/)).toBeTruthy();
    expect(schreibend).toEqual([]);
  });
});

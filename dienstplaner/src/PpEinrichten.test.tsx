// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import type { Wert } from '@shared/ct/modulDaten';
import { rechnerText } from '@shared/propresenter/ablage';
import { BRUECKE_AKTUELL, EINRICHT_ZEILE } from '@shared/propresenter/einrichten';
import type { PpAblage } from './ladePropresenter';
import { ProPresenterAbschnitt } from './ProPresenterAbschnitt';
import { ppEtikett, ppLage, ppZeigen } from './ppLage';
import { usePpAblage } from './usePpAblage';
import {
  ABLAGE_NICHT_PRUEFBAR,
  AKTUALISIEREN_OHNE_RECHT,
  EINRICHTEN_OHNE_RECHT,
  neueVersionSatz,
  SCHRITT_ABLAGE,
} from './propresenterTexte';

vi.mock('./ladeEntwuerfe', () => ({ port: {}, modulId: () => Promise.resolve(16) }));

/**
 * **Brücke einrichten (A17-6d, Variante A)** – so verdrahtet wie in der Einstellungen-Seite: Ablage einmal lesen (`usePpAblage`),
 * Lage, Etikett, Zeile der Übersicht und der Abschnitt mit `einrichten` nur, wer Kategorien anlegen darf.
 */
const JETZT = Date.parse('2026-12-21T09:30:00Z');
const rechner = (bruecke: string): Wert => ({
  id: 1,
  dataCategoryId: 148,
  value: rechnerText({
    kennung: '3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e51',
    name: 'Mac-mini-von-ECG',
    zeit: JETZT - 20_000,
    version: { bruecke, pp: 'ProPresenter 22' },
    termin: null,
    abgleich: null,
    pause: [],
    offen: [],
    quittung: null,
  }),
});
const ablage = (werte: Wert[], kategorie: number | null = 148): PpAblage => ({
  kategorie,
  werte,
  jetzt: JETZT,
});

function Probe({
  lesen,
  darf,
  pruefbar = true,
  anlegen,
  offen = true,
}: {
  /** Arbeitet die Brücke mit der Instanz? */
  offen?: boolean;
  lesen: () => Promise<PpAblage>;
  darf: boolean;
  pruefbar?: boolean;
  anlegen?: () => Promise<PpAblage>;
}) {
  const z = usePpAblage(true, 30_000, lesen);
  const lage = ppLage(z.ablage, z.fehler);
  return (
    <>
      <p data-testid="etikett">{ppEtikett(lage, darf, pruefbar)?.text ?? '-'}</p>
      <p data-testid="zeile">{ppZeigen(lage, darf) ? 'ja' : 'nein'}</p>
      <ProPresenterAbschnitt
        lage={lage}
        zeitzone="Europe/Berlin"
        brueckeOffen={offen}
        einrichten={
          darf
            ? {
                anlegen: anlegen ?? (() => Promise.reject(new Error('nicht erwartet'))),
                angelegt: z.uebernehmen,
                pruefbar,
              }
            : undefined
        }
      />
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(JETZT);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const knopf = (name: string | RegExp) => screen.queryByRole('button', { name });

describe('Brücke einrichten – keine Ablage', () => {
  it('mit Recht: drei Schritte, Knopf „Ablage anlegen“, Zeile + Anleitung; Zeile in der Übersicht mit „Nicht eingerichtet“', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([], null))} darf />);
    expect(await screen.findByRole('button', { name: SCHRITT_ABLAGE.knopf })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(EINRICHT_ZEILE.mac);
    expect(screen.getByRole('link', { name: /Anleitung/ })).toBeTruthy();
    expect(screen.getByTestId('zeile').textContent).toBe('ja');
    expect(screen.getByTestId('etikett').textContent).toBe('Nicht eingerichtet');
  });

  it('ohne Recht: kein Knopf, keine Zeile zum Kopieren, der Satz, wer helfen kann; keine Zeile in der Übersicht', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([], null))} darf={false} />);
    expect(await screen.findByText(EINRICHTEN_OHNE_RECHT)).toBeTruthy();
    expect(knopf(SCHRITT_ABLAGE.knopf)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByTestId('zeile').textContent).toBe('nein');
    expect(screen.getByTestId('etikett').textContent).toBe('-');
  });

  it('Mac/Windows schaltet die Zeile um – wörtlich wie in der Anleitung', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([], null))} darf />);
    await screen.findByRole('button', { name: SCHRITT_ABLAGE.knopf });
    fireEvent.click(screen.getByRole('button', { name: 'Windows' }));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(EINRICHT_ZEILE.windows);
    expect(screen.getByRole('status').textContent).toContain('PowerShell');
  });

  it('„Ablage anlegen“: sperrt während des Anlegens, danach Schritt 1 erledigt mit dem nachgelesenen Stand', async () => {
    let fertig: (a: PpAblage) => void = () => {};
    const anlegen = vi.fn(() => new Promise<PpAblage>((r) => (fertig = r)));
    // Wie ChurchTools: erst keine Ablage, nach dem Anlegen ist sie da (der Takt läuft danach wieder an und liest sie).
    const lesen = vi
      .fn<() => Promise<PpAblage>>()
      .mockResolvedValueOnce(ablage([], null))
      .mockResolvedValue(ablage([]));
    render(<Probe lesen={lesen} darf anlegen={anlegen} />);
    fireEvent.click(await screen.findByRole('button', { name: SCHRITT_ABLAGE.knopf }));
    const laeuft = screen.getByRole<HTMLButtonElement>('button', { name: SCHRITT_ABLAGE.laeuft });
    expect(laeuft.disabled).toBe(true);
    await act(async () => fertig(ablage([])));
    expect(screen.getByText(SCHRITT_ABLAGE.erledigt)).toBeTruthy();
    expect(knopf(SCHRITT_ABLAGE.knopf)).toBeNull();
    expect(anlegen).toHaveBeenCalledTimes(1);
    // Der Takt läuft wieder (A17-6d): gleich nach dem Anlegen wird frisch gelesen.
    expect(lesen).toHaveBeenCalledTimes(2);
  });

  it('abgelehnt (403): „Nicht angelegt“, Knopf „Nochmal versuchen“', async () => {
    const anlegen = vi.fn(() => Promise.reject(new ApiError(403, 'Keine Berechtigung.')));
    render(<Probe lesen={() => Promise.resolve(ablage([], null))} darf anlegen={anlegen} />);
    fireEvent.click(await screen.findByRole('button', { name: SCHRITT_ABLAGE.knopf }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/^Nicht angelegt/);
    expect(knopf(SCHRITT_ABLAGE.nochmal)).toBeTruthy();
  });

  it('keine Antwort (503): „unklar“ statt „nicht angelegt“ – sie kann entstanden sein', async () => {
    const anlegen = vi.fn(() => Promise.reject(new ApiError(503, 'weg')));
    render(<Probe lesen={() => Promise.resolve(ablage([], null))} darf anlegen={anlegen} />);
    fireEvent.click(await screen.findByRole('button', { name: SCHRITT_ABLAGE.knopf }));
    const t = (await screen.findByRole('alert')).textContent ?? '';
    expect(t).toContain('ist unklar');
    expect(t).not.toMatch(/^Nicht angelegt/);
  });
});

describe('Brücke einrichten – ohne „Berechtigungen verwalten“ (Regel 3)', () => {
  it('keine Ablage zu sehen: „Nicht prüfbar“, kein Knopf – angelegt wird nichts; Zeile und Anleitung bleiben', async () => {
    const anlegen = vi.fn(() => Promise.resolve(ablage([])));
    render(
      <Probe
        lesen={() => Promise.resolve(ablage([], null))}
        darf
        pruefbar={false}
        anlegen={anlegen}
      />,
    );
    expect(await screen.findByText(ABLAGE_NICHT_PRUEFBAR)).toBeTruthy();
    expect(screen.queryByRole('button', { name: SCHRITT_ABLAGE.knopf })).toBeNull();
    expect(screen.getByTestId('etikett').textContent).toBe('Nicht prüfbar');
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(EINRICHT_ZEILE.mac);
    expect(screen.getByRole('link', { name: /Anleitung/ })).toBeTruthy();
    expect(anlegen).not.toHaveBeenCalled();
  });

  it('Ablage zu sehen: Schritt 1 erledigt, „Nicht eingerichtet“ – die Ablage ist ja belegt da', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([]))} darf pruefbar={false} />);
    expect(await screen.findByText(SCHRITT_ABLAGE.erledigt)).toBeTruthy();
    expect(screen.queryByText(ABLAGE_NICHT_PRUEFBAR)).toBeNull();
    expect(screen.getByTestId('etikett').textContent).toBe('Nicht eingerichtet');
  });
});

describe('Brücke einrichten – Lesefehler', () => {
  it('nicht prüfbar: kein Knopf zum Anlegen, auch mit Recht', async () => {
    render(<Probe lesen={() => Promise.reject(new ApiError(503, 'weg'))} darf />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(knopf(SCHRITT_ABLAGE.knopf)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('Brücke einrichten – Rechner melden sich', () => {
  it('aktuelle Brücke, mit Recht: kein „Neue Version“, „Brücke einrichten oder aktualisieren“ zugeklappt', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([rechner(BRUECKE_AKTUELL)]))} darf />);
    const klapp = await screen.findByRole('button', {
      name: /Brücke einrichten oder aktualisieren/,
    });
    expect(screen.queryByText('Neue Version')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(klapp);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBeTruthy();
  });

  it('ältere Brücke, mit Recht: Etikett „Neue Version“, Satz und die Zeile offen', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([rechner('0.9.0')]))} darf />);
    const karte = await screen.findByRole('list', { name: /ProPresenter-Rechner/ });
    expect(within(karte).getByText('Neue Version')).toBeTruthy();
    expect(within(karte).getByText(neueVersionSatz(BRUECKE_AKTUELL))).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Brücke aktualisieren/ }).getAttribute('aria-expanded'),
    ).toBe('true');
    expect(screen.getByRole('textbox')).toBeTruthy();
  });

  it('ältere Brücke, ohne Recht: Etikett und Satz, wer helfen kann – keine Zeile', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([rechner('0.9.0')]))} darf={false} />);
    const karte = await screen.findByRole('list', { name: /ProPresenter-Rechner/ });
    expect(within(karte).getByText('Neue Version')).toBeTruthy();
    expect(within(karte).getByText(AKTUALISIEREN_OHNE_RECHT)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(knopf(/Brücke/)).toBeNull();
  });

  it('Vorabversion gilt als älter, neuere Brücke nicht', async () => {
    render(<Probe lesen={() => Promise.resolve(ablage([rechner('1.0.0-rc1')]))} darf={false} />);
    expect(await screen.findByText('Neue Version')).toBeTruthy();
    cleanup();
    render(<Probe lesen={() => Promise.resolve(ablage([rechner('9.0.0')]))} darf={false} />);
    await screen.findByRole('list', { name: /ProPresenter-Rechner/ });
    expect(screen.queryByText('Neue Version')).toBeNull();
  });
});

// Die Brücke arbeitet mit dieser Instanz nicht (23.12.2026): nirgends etwas zum Einrichten. `darf` bleibt absichtlich an –
// der Bereich darf sich nicht darauf verlassen, dass der Aufrufer `einrichten` weglässt.
describe('Brücke einrichten – die Instanz ist nicht freigegeben', () => {
  const nichtsZumEinrichten = () => {
    expect(knopf(SCHRITT_ABLAGE.knopf)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('link', { name: /Anleitung/ })).toBeNull();
    expect(screen.queryByText(EINRICHTEN_OHNE_RECHT)).toBeNull();
    expect(screen.queryByText(AKTUALISIEREN_OHNE_RECHT)).toBeNull();
    expect(screen.queryByText(neueVersionSatz(BRUECKE_AKTUELL))).toBeNull();
    expect(screen.queryByText('Neue Version')).toBeNull();
    expect(screen.queryByText(/Brücke (aktualisieren|einrichten)/)).toBeNull();
  };

  for (const darf of [true, false]) {
    const wer = darf ? 'mit Recht' : 'ohne Recht';

    it(`ohne Ablage und ohne Rechner, ${wer}: nur „hier nicht eingerichtet“`, async () => {
      for (const kategorie of [null, 148]) {
        render(
          <Probe lesen={() => Promise.resolve(ablage([], kategorie))} darf={darf} offen={false} />,
        );
        expect(await screen.findByText('ProPresenter ist hier nicht eingerichtet.')).toBeTruthy();
        nichtsZumEinrichten();
        cleanup();
      }
    });

    it(`ältere Brücke, ${wer}: die Karte bleibt, ohne „Neue Version“ und Klapp-Teil`, async () => {
      render(
        <Probe
          lesen={() => Promise.resolve(ablage([rechner('0.9.0')]))}
          darf={darf}
          offen={false}
        />,
      );
      const karte = await screen.findByRole('list', { name: /Mac-mini-von-ECG/ });
      expect(karte.textContent).toContain('Brücke 0.9.0');
      nichtsZumEinrichten();
    });
  }
});

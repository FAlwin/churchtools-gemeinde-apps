// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SpeicherErgebnis, Versioniert } from '@shared/ct/versionierterWert';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import { standardInhalt } from '@shared/dienstplan/abfragenSpeicher';
import {
  standardRegeln,
  zauberRegelnAus,
  type ZauberRegeln,
} from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import { EinstellungenSeite } from './EinstellungenSeite';
import type { EinstellungenBereich } from './reiter';
import type { ZauberMitglied } from './useZauberRegeln';

vi.mock('./ladePropresenter', () => ({
  ladePpAblage: () => Promise.resolve({ kategorie: null, werte: [], jetzt: 0 }),
  ladePpEinstellung: () =>
    Promise.resolve({
      inhalt: { mitschalten: true },
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    }),
  speicherePpEinstellung: () => Promise.resolve({ ok: true, daten: null }),
}));

/**
 * **Der zweite Schalter „Nicht zu oft hintereinander“ im Abschnitt „Zauberstab“** (Z1-2): unabhängig vom Ziel, mit Zahlfeld
 * 1–12 und Fehlertext am Feld; „Speichern“ schreibt beide Teile. Das Rechnen prüft `zauberRegeln.folge.test.ts`.
 */
const ICH = { personId: 1, name: 'Alwin Friesen' };
const BEA = { personId: 2, name: 'Bea' };
const MUSIK: Dienstgruppe = { id: 4, name: 'Musik', fuerAlle: false };
const TECHNIK: Dienstgruppe = { id: 5, name: 'Technik', fuerAlle: false };
const LEUTE: ZauberMitglied[] = [
  { id: 8, name: 'Ben Test' },
  { id: 11, name: 'Carla Test' },
];

const version = (inhalt: ZauberRegeln, v: number, von = BEA): Versioniert<ZauberRegeln> => ({
  version: v,
  zeit: 'z',
  von,
  inhalt,
});
const stand = (
  inhalt: ZauberRegeln = standardRegeln(),
  v: number | null = null,
): ZauberRegelnStand => ({
  inhalt,
  gespeichert: v === null ? null : version(inhalt, v),
  unlesbar: false,
  fehler: null,
});

type Speichern = (
  g: number,
  neu: ZauberRegeln,
  von: { personId: number; name: string },
  erwartet: number | null,
) => Promise<SpeicherErgebnis<ZauberRegeln>>;

function zeige(
  o: {
    bereich?: EinstellungenBereich | null;
    darfAendern?: boolean;
    zauber?: boolean;
    gruppen?: Dienstgruppe[];
    lesen?: (id: number) => Promise<ZauberRegelnStand>;
    speichern?: Speichern;
    mitglieder?: ((id: number) => Promise<ZauberMitglied[]>) | null;
    namen?: (ids: readonly number[]) => Promise<Map<number, string>>;
  } = {},
) {
  const lesen = vi.fn(o.lesen ?? (() => Promise.resolve(stand())));
  const speichern = vi.fn<Speichern>(
    o.speichern ?? ((_g, neu) => Promise.resolve({ ok: true, daten: version(neu, 1, ICH) })),
  );
  const mitglieder = vi.fn(
    o.mitglieder === null ? undefined : (o.mitglieder ?? (() => Promise.resolve(LEUTE))),
  );
  render(
    <EinstellungenSeite
      bereich={o.bereich === undefined ? 'zauberstab' : o.bereich}
      darfAendern={o.darfAendern ?? true}
      ich={{ personId: 1, name: 'Alwin' }}
      abfragen={{
        anschluss: {
          lesen: () =>
            Promise.resolve({
              inhalt: standardInhalt(),
              gespeichert: null,
              unlesbar: false,
              fehler: null,
            }),
          speichern: () => Promise.resolve({ ok: true, daten: null }),
          ich: ICH,
        },
        gruppen: o.gruppen ?? [MUSIK, TECHNIK],
        heute: '2026-12-01',
      }}
      zauber={
        o.zauber === false
          ? undefined
          : {
              lesen: lesen,
              speichern: speichern,
              mitglieder: o.mitglieder === null ? undefined : (mitglieder as never),
              namen: o.namen,
            }
      }
      lesen={() =>
        Promise.resolve({
          betriebsart: STANDARD_BETRIEBSART,
          gespeichert: null,
          unlesbar: false,
          fehler: null,
        })
      }
    />,
  );
  return { lesen, speichern, mitglieder };
}

const abschnitt = () => screen.findByRole('region', { name: 'Zauberstab' });
const schalter = () => screen.getByRole('button', { name: 'Ziel je Person und Zeitraum' });
const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
const speichernKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
const standardFeld = (wort: 'mindestens' | 'höchstens') =>
  screen.getByLabelText<HTMLInputElement>(wort);
const tippe = (el: HTMLElement, text: string) => fireEvent.change(el, { target: { value: text } });
/** Der Abschnitt ist gelesen und aufgeklappt (Ziel an). */
const aufgeklappt = async () => {
  await abschnitt();
  await screen.findByRole('radiogroup', { name: 'Zeitraum' });
};

afterEach(() => {
  cleanup();
  window.matchMedia = undefined as never;
});

const folgeSchalter = () => screen.getByRole('button', { name: 'Nicht zu oft hintereinander' });
const folgeFeld = () => screen.getByRole<HTMLInputElement>('textbox', { name: /^Höchstens/ });

describe('„Nicht zu oft hintereinander“ in den Einstellungen', () => {
  it('aus: ein Satz, was es tut – unabhängig vom Ziel (auch bei ausgeschaltetem Ziel zu sehen)', async () => {
    zeige();
    await abschnitt();
    await waitFor(() => expect(folgeSchalter().getAttribute('aria-pressed')).toBe('false'));
    expect(schalter().getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(/^Aus: Der Zauberstab schlägt auch jemanden vor/)).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: /^Höchstens/ })).toBeNull();
  });

  it('an: „Höchstens [2] Termine in Folge“ und wie gezählt wird – mit dem Namen der Dienstgruppe', async () => {
    zeige();
    await abschnitt();
    await waitFor(() => expect(folgeSchalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(folgeSchalter());
    expect(folgeFeld().value).toBe('2');
    expect(
      screen.getByText(
        'Gezählt wird über die Termine, an denen Musik Dienste hat – auch die vor dem gezeigten Zeitraum. Mehrere Termine am selben Tag zählen als einer.',
      ),
    ).toBeTruthy();
    // Das Ziel bleibt dabei aus.
    expect(schalter().getAttribute('aria-pressed')).toBe('false');
  });

  it('nur die Folge einschalten und ändern: ein Aufruf mit beiden Teilen – das Ziel unverändert aus', async () => {
    const { speichern } = zeige();
    await abschnitt();
    await waitFor(() => expect(folgeSchalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(folgeSchalter());
    tippe(folgeFeld(), '3');
    expect(within(leiste()!).getByRole('status').textContent).toBe('1 Änderung nicht gespeichert');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(leiste()).toBeNull());
    expect(speichern).toHaveBeenCalledTimes(1);
    const neu = speichern.mock.calls[0][1];
    expect(neu).toEqual({ ...standardRegeln(), folge: { an: true, max: 3 } });
    expect(zauberRegelnAus(neu)).toEqual(neu);
  });

  it('ungültige Zahl (0, 13, Text, leer): Fehlertext am Feld, Speichern gesperrt, nichts geschrieben', async () => {
    const { speichern } = zeige();
    await abschnitt();
    await waitFor(() => expect(folgeSchalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(folgeSchalter());
    for (const t of ['0', '13', 'x', '']) {
      tippe(folgeFeld(), t);
      expect(screen.getByRole('alert').textContent).toBe('Eine ganze Zahl von 1 bis 12.');
      expect(folgeFeld().getAttribute('aria-invalid')).toBe('true');
      expect(speichernKnopf().disabled).toBe(true);
    }
    expect(speichern).not.toHaveBeenCalled();
    // Wieder gut: der Fehler verschwindet, Speichern geht.
    tippe(folgeFeld(), '2');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ausgeschaltet und halb getippt: kein Fehler – es gilt der Standard', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand({ ...standardRegeln(), folge: { an: true, max: 4 } }, 1)),
    });
    await abschnitt();
    await waitFor(() => expect(folgeSchalter().getAttribute('aria-pressed')).toBe('true'));
    expect(folgeFeld().value).toBe('4');
    tippe(folgeFeld(), 'x');
    fireEvent.click(folgeSchalter());
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][1]).toEqual(standardRegeln());
  });

  it('Speichern erhält beide Teile: Ziel an und Folge an', async () => {
    const { speichern } = zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    tippe(standardFeld('höchstens'), '3');
    fireEvent.click(folgeSchalter());
    tippe(folgeFeld(), '5');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    const neu = speichern.mock.calls[0][1];
    expect(neu.ziel).toMatchObject({ an: true, max: 3 });
    expect(neu.folge).toEqual({ an: true, max: 5 });
  });
});

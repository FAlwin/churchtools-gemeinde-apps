// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import {
  FEHLER_WORT_DOPPELT,
  FEHLER_WORT_KURZ,
  FEHLER_WORT_LANG,
  FEHLER_WORT_ZU_VIELE,
} from '@shared/dienstplan/vorrang';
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
 * **Der dritte Schalter „Wichtige Termine zuerst planen“ im Abschnitt „Zauberstab“** (Z1-3): Stichwörter als entfernbare
 * Reihe, ein Feld mit „Hinzufügen“ und Fehlertexten; die Wahlen der Termine aus dem Zauberstab-Fenster gehen unverändert
 * durch. Das Rechnen prüft `vorrang.test.ts`.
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
const speichernKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
const tippe = (el: HTMLElement, text: string) => fireEvent.change(el, { target: { value: text } });

afterEach(() => {
  cleanup();
  window.matchMedia = undefined as never;
});

const folgeSchalter = () => screen.getByRole('button', { name: 'Nicht zu oft hintereinander' });
const folgeFeld = () => screen.getByRole<HTMLInputElement>('textbox', { name: /^Höchstens/ });

const vorrangSchalter = () =>
  screen.getByRole('button', { name: 'Wichtige Termine zuerst planen' });
const wortFeld = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Neues Stichwort' });
const hinzufuegen = () => fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
const bereit = async () => {
  await abschnitt();
  await waitFor(() => expect(vorrangSchalter().getAttribute('aria-pressed')).toBe('false'));
};
const mitVorrang = (v: Partial<ZauberRegeln['vorrang']>): ZauberRegeln => ({
  ...standardRegeln(),
  vorrang: { ...standardRegeln().vorrang, ...v },
});

describe('„Wichtige Termine zuerst planen“ in den Einstellungen', () => {
  it('aus: ein Satz, was es tut – unabhängig von Ziel und Folge', async () => {
    zeige();
    await bereit();
    expect(
      screen.getByText(
        'Aus: Bestimmte Termine bekommen ihre Leute, bevor das Ziel oder die Folge-Grenze erreicht ist.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Neues Stichwort' })).toBeNull();
  });

  it('an: Erklärung, Stichwort-Feld mit Platzhalter, Hinweis aufs Fenster', async () => {
    zeige();
    await bereit();
    fireEvent.click(vorrangSchalter());
    expect(
      screen.getByText(
        'Ändert nur die Reihenfolge, in der der Zauberstab die Termine füllt – sonst früher zuerst.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Zuerst, wenn der Name enthält:')).toBeTruthy();
    expect(wortFeld().placeholder).toBe('z. B. Weihnachten');
    expect(
      screen.getByText(
        'Einzelne Termine stellst du im Zauberstab-Fenster am Kopf des Termins ein.',
      ),
    ).toBeTruthy();
    // Ziel und Folge bleiben aus.
    expect(schalter().getAttribute('aria-pressed')).toBe('false');
  });

  it('Stichwort hinzufügen (Knopf und Enter), entfernen (✕ mit Namen) – gespeichert wird genau das, was der Leser wieder annimmt', async () => {
    const { speichern } = zeige();
    await bereit();
    fireEvent.click(vorrangSchalter());
    tippe(wortFeld(), '  Weihnachten ');
    hinzufuegen();
    expect(wortFeld().value).toBe('');
    tippe(wortFeld(), 'Ostern');
    fireEvent.keyDown(wortFeld(), { key: 'Enter' });
    tippe(wortFeld(), 'Advent');
    hinzufuegen();
    fireEvent.click(screen.getByRole('button', { name: 'Ostern entfernen' }));
    expect(screen.queryByRole('button', { name: 'Ostern entfernen' })).toBeNull();
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    const neu = speichern.mock.calls[0][1];
    expect(neu.vorrang).toEqual({ an: true, woerter: ['Weihnachten', 'Advent'], termine: {} });
    expect(zauberRegelnAus(neu)).toEqual(neu);
  });

  it('Enter im Feld fügt hinzu und schickt nichts ab', async () => {
    const { speichern } = zeige();
    await bereit();
    fireEvent.click(vorrangSchalter());
    tippe(wortFeld(), 'Ostern');
    fireEvent.keyDown(wortFeld(), { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Ostern entfernen' })).toBeTruthy();
    expect(speichern).not.toHaveBeenCalled();
  });

  it.each([
    ['zu kurz', ['x'], FEHLER_WORT_KURZ],
    ['zu lang', ['x'.repeat(41)], FEHLER_WORT_LANG],
    ['doppelt (Groß/Klein egal)', ['Ostern', 'OSTERN'], FEHLER_WORT_DOPPELT],
  ])('%s: Fehlertext am Feld, nichts hinzugefügt', async (_n, eingaben, text) => {
    zeige();
    await bereit();
    fireEvent.click(vorrangSchalter());
    for (const t of eingaben) {
      tippe(wortFeld(), t);
      hinzufuegen();
    }
    expect(screen.getByRole('alert').textContent).toBe(text);
    expect(wortFeld().getAttribute('aria-invalid')).toBe('true');
    // Tippen nimmt den Fehler wieder weg.
    tippe(wortFeld(), 'Neu');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('getippt und gleich das Feld verlassen (z. B. um zu speichern): das Wort ist aufgenommen, nicht verloren', async () => {
    const { speichern } = zeige();
    await bereit();
    fireEvent.click(vorrangSchalter());
    tippe(wortFeld(), 'Taufe');
    fireEvent.blur(wortFeld());
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][1].vorrang.woerter).toEqual(['Taufe']);
  });

  it('zu viele Stichwörter: Fehlertext', async () => {
    const woerter = Array.from({ length: 20 }, (_, i) => `wort${i}`);
    zeige({ lesen: () => Promise.resolve(stand(mitVorrang({ an: true, woerter }), 1)) });
    await abschnitt();
    await waitFor(() => expect(vorrangSchalter().getAttribute('aria-pressed')).toBe('true'));
    tippe(wortFeld(), 'noch eins');
    hinzufuegen();
    expect(screen.getByRole('alert').textContent).toBe(FEHLER_WORT_ZU_VIELE);
  });

  it('gespeicherte Stichwörter stehen als Reihe da', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(stand(mitVorrang({ an: true, woerter: ['Weihnachten', 'Ostern'] }), 2)),
    });
    await abschnitt();
    await waitFor(() => expect(vorrangSchalter().getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByRole('button', { name: 'Weihnachten entfernen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ostern entfernen' })).toBeTruthy();
  });
});

describe('Einstellungen und Zauberstab-Fenster löschen einander nichts (Z1-3)', () => {
  const TERMINE: ZauberRegeln['vorrang']['termine'] = {
    '7': ['2026-12-24', 'spaeter'],
    '9': ['2026-12-27', 'zuerst'],
  };
  const MIT_WAHLEN = (): ZauberRegeln => ({
    ziel: { ...standardRegeln().ziel, an: true, min: 1, max: 3, personen: { '8': [2, null] } },
    folge: { an: true, max: 3 },
    vorrang: { an: true, woerter: ['Weihnacht'], termine: { ...TERMINE } },
    sperren: standardRegeln().sperren,
  });

  it('Einstellungen speichern (hier: Folge ändern) lässt die Wahlen der Termine und die Wörter stehen', async () => {
    const { speichern } = zeige({ lesen: () => Promise.resolve(stand(MIT_WAHLEN(), 4)) });
    await abschnitt();
    await waitFor(() => expect(folgeSchalter().getAttribute('aria-pressed')).toBe('true'));
    tippe(folgeFeld(), '5');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    const neu = speichern.mock.calls[0][1];
    expect(neu.vorrang.termine).toEqual(TERMINE);
    expect(neu.vorrang.woerter).toEqual(['Weihnacht']);
    expect(neu.folge).toEqual({ an: true, max: 5 });
    expect(neu.ziel).toEqual(MIT_WAHLEN().ziel);
  });

  it('Vorrang aus- und wieder einschalten in den Einstellungen verliert die Wahlen nicht', async () => {
    const { speichern } = zeige({ lesen: () => Promise.resolve(stand(MIT_WAHLEN(), 4)) });
    await abschnitt();
    await waitFor(() => expect(vorrangSchalter().getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(vorrangSchalter());
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][1].vorrang).toEqual({
      an: false,
      woerter: ['Weihnacht'],
      termine: TERMINE,
    });
  });
});

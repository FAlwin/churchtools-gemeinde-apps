// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  cleanup,
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { EMPFOHLEN } from '@shared/anmeldung/baukasten';
import { fensterKnoepfe } from '@ui/fenster/fenster.testutil';
import { vorlageVon } from '@shared/anmeldung/gestaltung';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { kurznameVorschlag, type Bedingung } from '@shared/anmeldung/bedingungen';
import * as FF from './formularFelder';
import * as EI from './einrichten';
import { ApiError } from '@ui/ct/fehler';
import { Baukasten } from './Baukasten';
import { _blickVergessen } from './baukastenBlick';
import { RegelListe } from './RegelListe';
import { PAUSE_DESIGN_MS, PAUSE_FELD_MS } from './useEntwurf';
import { HERVOR_MS } from './baukastenEntwurf';
import { GEBURTSDATUM_KINDER_TEXT } from './anzeige';
import { fehlerMeldung } from './zustand';

vi.mock('./formularFelder', () => ({
  feldSpeichern: vi.fn(),
  feldTypAendern: vi.fn(),
  feldEntfernen: vi.fn(),
  feldEinordnen: vi.fn(),
  kastenSpeichern: vi.fn(),
  regelSpeichern: vi.fn(),
  ctFelderLesen: vi.fn(),
  antwortenZaehlen: vi.fn(),
}));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  aendereEinstellungen: vi.fn(),
  bildHochladen: vi.fn(),
  bildEntfernen: vi.fn(),
  umbenennen: vi.fn(),
  gemeindeLogo: vi.fn(),
  logoListe: vi.fn(),
  logoHochladen: vi.fn(),
  logoEntfernen: vi.fn(),
  istGruppenAdmin: vi.fn(),
}));
// B3: Lieblingsfarben des Teams – hier nur durchgereicht (Ablage und Tafel haben eigene Tests).
const FAVORITEN = vi.hoisted(() => ({
  favoriten: { art: 'bereit', farben: ['#e4003a'] } satisfies import('./farbFavoriten').Favoriten,
  merken: vi.fn(),
  aktiv: [] as boolean[],
}));
vi.mock('./farbFavoriten', () => ({
  useFarbFavoriten: (aktiv: boolean) => {
    FAVORITEN.aktiv.push(aktiv);
    return { favoriten: FAVORITEN.favoriten, merken: FAVORITEN.merken };
  },
}));
const ff = vi.mocked(FF);
const ei = vi.mocked(EI);

/** Kinder-Event mit einer eigenen Auswahl „Gruppe“ (Spalte 501, Antworten mit IDs 11/12). */
function einstellungen(): OeffentlicheEinstellungen {
  const e = neueEinstellungen('kinder');
  e.formular.person.push({
    id: 'f1',
    art: 'eigen',
    typ: 'radio',
    frage: 'Gruppe',
    hilfe: '',
    zustand: 'freiwillig',
    antworten: ['Minis', 'Kids'],
  });
  e.ctFelder = { ...e.ctFelder, f1: 501 };
  return e;
}

function zeigen(e = einstellungen(), darf = true, anmeldungen: number | null = 0) {
  const gespeichert = vi.fn();
  const r = render(
    <Baukasten
      id={91}
      name="Kindertag"
      gemeinde="ECG Donrath"
      einstellungen={e}
      bildUrl={null}
      anfragen={{ an: false, haelt: false }}
      darf={darf}
      anmeldungen={anmeldungen}
      heute="2026-10-13"
      onZurueck={() => {}}
      onGespeichert={gespeichert}
    />,
  );
  const huelle = (feldId: string) => r.container.querySelector(`[data-feld="${feldId}"]`)!;
  return { gespeichert, huelle, ...r };
}

const dt = () => ({ setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: '' });

/** jsdom gibt `clientY` an Zieh-Ereignisse nicht weiter (kein DragEvent) – hier von Hand. */
function mitY(typ: 'dragOver' | 'drop' | 'dragEnter', el: Element, y: number) {
  const ev = createEvent[typ](el);
  Object.defineProperty(ev, 'clientY', { value: y });
  fireEvent(el, ev);
}

/**
 * jsdom kennt keine Maße: Jedes Feld bekommt einen Platz (100 px hoch, untereinander), die Bühne beginnt bei 0.
 * Gibt zurück, wo die obere bzw. untere Hälfte eines Felds liegt.
 */
function lage(container: HTMLElement) {
  const felder = [...container.querySelectorAll<HTMLElement>('[data-feld]')];
  felder.forEach((el, i) => {
    el.getBoundingClientRect = () =>
      ({ top: 100 + i * 100, bottom: 180 + i * 100, height: 80 }) as DOMRect;
  });
  return (id: string, wo: 'oben' | 'unten') => {
    const i = felder.findIndex((el) => el.dataset.feld === id);
    return 100 + i * 100 + (wo === 'oben' ? 10 : 70);
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  _blickVergessen();
  ff.feldSpeichern.mockResolvedValue({} as never);
  ff.feldEntfernen.mockResolvedValue({ art: 'geloescht' });
  ff.feldEinordnen.mockResolvedValue(undefined);
  ff.regelSpeichern.mockResolvedValue(undefined);
  ff.ctFelderLesen.mockResolvedValue(
    new Map([
      [
        501,
        {
          id: 501,
          name: 'Gruppe',
          options: [
            { id: 11, name: 'Minis' },
            { id: 12, name: 'Kids' },
          ],
        },
      ],
    ]),
  );
  ff.antwortenZaehlen.mockResolvedValue(new Map());
  ei.aendereEinstellungen.mockResolvedValue({} as never);
  ei.gemeindeLogo.mockResolvedValue(null);
  ei.logoListe.mockResolvedValue([]);
  ei.istGruppenAdmin.mockResolvedValue(false);
});
afterEach(() => vi.useRealTimers());

describe('Baukasten (A5): Bausteine ins Formular', () => {
  it('antippen ohne gewähltes Feld → ans Ende von „Jedes Kind“, neue Kennung, gleich bearbeitbar', async () => {
    const { gespeichert } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Kurzer Text' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [id, bereich, feld, antworten, vorId] = ff.feldSpeichern.mock.calls[0];
    expect([id, bereich, antworten, vorId]).toEqual([91, 'person', undefined, null]);
    expect(feld).toMatchObject({ id: 'f2', art: 'eigen', typ: 'text', frage: 'Neue Frage' });
    expect(screen.getByLabelText('Frage')).toHaveProperty('value', 'Neue Frage');
    await waitFor(() =>
      expect(gespeichert).toHaveBeenCalledWith('„Kurzer Text“ hinzugefügt.', true),
    );
  });

  it('antippen mit gewähltem Feld → gleich darunter', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('allergy'));
    fireEvent.click(screen.getByRole('button', { name: 'Ja / Nein' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, , , vorId] = ff.feldSpeichern.mock.calls[0];
    expect([bereich, vorId]).toEqual(['person', 'foto']);
  });

  it('empfohlene Bausteine: was schon im Formular ist, steht nicht mehr bei den Bausteinen; die Adresse kommt in den Kontakt', async () => {
    zeigen();
    // Telefon ist schon im Formular – es steht unter „Schon im Formular“ (zugeklappt), nicht in der Gruppe.
    expect(screen.queryByRole('button', { name: 'Telefon' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Adresse' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    const [, bereich, feld] = ff.feldSpeichern.mock.calls[0];
    expect(bereich).toBe('anmeldung');
    expect(feld).toMatchObject({
      id: 'adresse',
      typ: 'adresse',
      art: 'standard',
      zustand: 'freiwillig',
    });
  });

  it('F4: Adresse „einmal je Anmeldung“ ↔ „je Person“ – an der Feldkarte umsetzen', async () => {
    const e = einstellungen();
    e.formular.anmeldung.splice(2, 0, {
      ...EMPFOHLEN.find((x) => x.id === 'adresse')!.feld,
    });
    const { huelle } = zeigen(e);
    fireEvent.click(huelle('adresse'));
    const karte = within(huelle('adresse') as HTMLElement);
    expect(
      karte.getByText('Steht bei den Kontaktdaten und gilt für alle angemeldeten Personen.'),
    ).toBeTruthy();
    fireEvent.click(karte.getByRole('button', { name: 'je Person' }));
    await waitFor(() =>
      expect(ff.feldEinordnen).toHaveBeenCalledWith(91, 'adresse', 'person', null),
    );
    expect(huelle('adresse').getAttribute('data-bereich')).toBe('person');
    // Andere Felder haben die Wahl nicht.
    fireEvent.click(huelle('f1'));
    expect(screen.queryByRole('group', { name: 'Wo gefragt' })).toBeNull();
  });

  it('ziehen: über der oberen Hälfte eines Felds → davor, über der unteren → danach', async () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Datum' }), { dataTransfer: dt() });
    mitY('dragOver', huelle('allergy'), y('allergy', 'unten'));
    mitY('drop', huelle('allergy'), y('allergy', 'unten'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, feld, , vorId] = ff.feldSpeichern.mock.calls[0];
    expect([bereich, vorId]).toEqual(['person', 'foto']);
    expect(feld).toMatchObject({ typ: 'date' });
  });

  it('die Lücke öffnet sich an der Stelle; dort loslassen legt dort ab', async () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    mitY('dragOver', huelle('foto'), y('foto', 'oben'));
    const luecke = screen.getByText('Hier loslassen');
    expect(luecke.nextElementSibling?.getAttribute('data-feld')).toBe('foto');
    mitY('drop', luecke, y('foto', 'oben'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][4]).toBe('foto');
    expect(screen.queryByText('Hier loslassen')).toBeNull();
  });

  it('die Lücke springt nicht: gerechnet wird mit den Plätzen vom Start, nicht mit verschobenen Feldern', () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    // Jetzt stehen die Felder im Browser woanders (die Lücke schiebt sie) – die Stelle bleibt dieselbe.
    for (const el of container.querySelectorAll<HTMLElement>('[data-feld]'))
      el.getBoundingClientRect = () => ({ top: 5000, bottom: 5080, height: 80 }) as DOMRect;
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    expect(screen.getByText('Hier loslassen').nextElementSibling?.getAttribute('data-feld')).toBe(
      'allergy',
    );
  });

  it('zwischen zwei Bereichen entscheidet die Nähe; unten im Kontakt = vor die Stelle des Kastens (A2-3a)', async () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    // Knapp unter dem letzten Feld des Kontakts (Bemerkungen) → ganz unten im Kontakt.
    mitY('dragOver', huelle('note'), y('note', 'unten') + 15);
    mitY('drop', huelle('note'), y('note', 'unten') + 15);
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    // Über den Personen endet die Anmeldung am Kasten: vor dessen Stelle (der Preis) – `null` hieße seit A2-3a „ganz
    // unten, unter dem Kasten“.
    expect(ff.feldSpeichern.mock.calls[0].slice(1, 2)).toEqual(['anmeldung']);
    expect(ff.feldSpeichern.mock.calls[0][4]).toBe('price');
  });

  it('ein vorhandenes Feld ist ganz greifbar; beim Ziehen steht an seiner Stelle nur die Lücke – erst nach dem Start', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle, container } = zeigen();
    lage(container);
    expect(huelle('allergy').getAttribute('draggable')).toBe('true');
    fireEvent.dragStart(huelle('allergy'), { dataTransfer: dt() });
    // Während `dragstart` ändert sich nichts – Ausblenden in dem Moment bricht das Ziehen in Chrome ab.
    expect(huelle('allergy').className).not.toMatch(/wirdGezogen/);
    expect(screen.queryByText('Hier loslassen')).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    expect(huelle('allergy').className).toMatch(/wirdGezogen/);
    expect(screen.getByText('Hier loslassen').nextElementSibling?.getAttribute('data-feld')).toBe(
      'allergy',
    );
    // Dort losgelassen → nichts verschoben.
    fireEvent.drop(huelle('allergy'));
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
  });

  it('abgelegt wird, wo losgelassen wird – auch ohne vorheriges „dragover“', async () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    mitY('drop', huelle('birth'), y('birth', 'unten'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][4]).toBe('allergy');
  });

  it('vorhandenes Feld in den anderen Bereich ziehen → nur verschoben; beim Start springt nichts', async () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    const vorher = container.innerHTML.length;
    fireEvent.dragStart(huelle('f1'), { dataTransfer: dt() });
    expect(screen.queryByText('Hier loslassen')).toBeNull();
    expect(Math.abs(container.innerHTML.length - vorher)).toBeLessThan(80);
    // Obere Hälfte der Bemerkungen = vor die Bemerkungen.
    mitY('dragOver', huelle('note'), y('note', 'oben'));
    mitY('drop', huelle('note'), y('note', 'oben'));
    await waitFor(() =>
      expect(ff.feldEinordnen).toHaveBeenCalledWith(91, 'f1', 'anmeldung', 'note'),
    );
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });

  it('am Rand der Bühne wird beim Ziehen mitgescrollt', () => {
    const { huelle, container } = zeigen();
    lage(container);
    const scroll = vi.fn();
    (document.scrollingElement ?? document.documentElement).scrollBy = scroll;
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    mitY('dragOver', huelle('name'), window.innerHeight - 10);
    expect(scroll).toHaveBeenCalledWith(0, expect.any(Number));
    expect(scroll.mock.calls[0][1]).toBeGreaterThan(0);
  });

  it('Pfeile verschieben ohne Ziehen (Handy, Tastatur) – nur am gewählten Feld, nicht schon beim Darüberfahren', async () => {
    const { huelle } = zeigen();
    expect(screen.queryByRole('button', { name: 'Gruppe nach oben' })).toBeNull();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach oben' }));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalledWith(91, 'f1', 'person', 'foto'));
    expect(screen.getByRole('button', { name: 'Gruppe nach unten' })).toHaveProperty(
      'disabled',
      false,
    );
  });
});

describe('Baukasten (A2-2): wohin darf ein Baustein – „Nicht hier: …“', () => {
  const einfach = () => neueEinstellungen('einfach');
  const meldung = () => screen.queryByRole('alert')?.textContent ?? '';

  it('Unterschrift nicht zu den Personen: keine Lücke, der Grund steht da, Loslassen ändert nichts', () => {
    const { huelle, container } = zeigen(einfach());
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Unterschrift' }), {
      dataTransfer: dt(),
    });
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    expect(screen.queryByText('Hier loslassen')).toBeNull();
    expect(meldung()).toMatch(/^Nicht hier: „Unterschrift“ gehört zu den Fragen der Anmeldung/);
    mitY('drop', huelle('allergy'), y('allergy', 'oben'));
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
  });

  it('bei den Fragen der Anmeldung dagegen: Lücke da, kein Grund; Loslassen legt sie dort ab', async () => {
    const { huelle, container } = zeigen(einfach());
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Unterschrift' }), {
      dataTransfer: dt(),
    });
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    expect(screen.queryByText('Hier loslassen')).toBeNull();
    mitY('dragOver', huelle('tel'), y('tel', 'oben'));
    expect(screen.getByText('Hier loslassen').nextElementSibling?.getAttribute('data-feld')).toBe(
      'tel',
    );
    expect(meldung()).not.toMatch(/Nicht hier/);
    mitY('drop', huelle('tel'), y('tel', 'oben'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0].slice(1, 2)).toEqual(['anmeldung']);
    expect(ff.feldSpeichern.mock.calls[0][4]).toBe('tel');
  });

  it('Telefon lässt sich frei zwischen den Fragen der Anmeldung ziehen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle, container } = zeigen(einfach());
    const y = lage(container);
    fireEvent.dragStart(huelle('tel'), { dataTransfer: dt() });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    mitY('dragOver', huelle('name'), y('name', 'oben'));
    mitY('drop', huelle('name'), y('name', 'oben'));
    await waitFor(() =>
      expect(ff.feldEinordnen).toHaveBeenCalledWith(91, 'tel', 'anmeldung', 'name'),
    );
  });

  it('Telefon lässt sich nicht zu den Personen ziehen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle, container } = zeigen(einfach());
    const y = lage(container);
    fireEvent.dragStart(huelle('tel'), { dataTransfer: dt() });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    expect(meldung()).toMatch(/^Nicht hier: „Telefon“ gehört zu den Fragen der Anmeldung/);
    mitY('drop', huelle('allergy'), y('allergy', 'oben'));
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
  });

  it('eine Frage mit Antworten behält ihren Bereich – innerhalb des Bereichs darf sie wandern', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const e = einstellungen();
    e.ctFelder = { ...e.ctFelder, f1: 501 };
    ff.antwortenZaehlen.mockResolvedValue(new Map([[501, { gesamt: 3, jeOption: new Map() }]]));
    const { huelle, container } = zeigen(e);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    const y = lage(container);
    fireEvent.dragStart(huelle('f1'), { dataTransfer: dt() });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    mitY('dragOver', huelle('tel'), y('tel', 'oben'));
    expect(screen.queryByText('Hier loslassen')).toBeNull();
    expect(meldung()).toMatch(/^Nicht hier: „Gruppe“ hat schon Antworten/);
    // Bei den Personen bleibt sie frei beweglich – die Lücke ist wieder da, der Grund weg.
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    expect(screen.getByText('Hier loslassen').nextElementSibling?.getAttribute('data-feld')).toBe(
      'allergy',
    );
    expect(meldung()).not.toMatch(/Nicht hier/);
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
    mitY('drop', huelle('allergy'), y('allergy', 'oben'));
    await waitFor(() =>
      expect(ff.feldEinordnen).toHaveBeenCalledWith(91, 'f1', 'person', 'allergy'),
    );
  });

  it('Antworten, die erst NACH dem Ziehen-Start geladen sind: beim Loslassen gilt die Regel trotzdem', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const e = einstellungen();
    e.ctFelder = { ...e.ctFelder, f1: 501 };
    let fertig!: (z: Map<number, { gesamt: number; jeOption: Map<string, number> }>) => void;
    ff.antwortenZaehlen.mockReturnValue(new Promise((r) => (fertig = r)));
    const { huelle, container } = zeigen(e);
    const y = lage(container);
    fireEvent.dragStart(huelle('f1'), { dataTransfer: dt() });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    mitY('dragOver', huelle('tel'), y('tel', 'oben'));
    expect(screen.getByText('Hier loslassen')).toBeTruthy();
    await act(async () => {
      fertig(new Map([[501, { gesamt: 3, jeOption: new Map() }]]));
      await vi.advanceTimersByTimeAsync(10);
    });
    mitY('drop', huelle('tel'), y('tel', 'oben'));
    expect(meldung()).toMatch(/^Nicht hier: „Gruppe“ hat schon Antworten/);
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
  });

  it('A2-3a: der Datenschutz ist greifbar; unter ihm (ganz unten) heißt wirklich ganz unten, unter dem Kasten', async () => {
    const { huelle, container } = zeigen(einfach());
    expect(huelle('priv').getAttribute('draggable')).toBe('true');
    expect(huelle('priv').hasAttribute('data-ende')).toBe(false);
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    mitY('dragOver', huelle('priv'), y('priv', 'unten') + 15);
    // Die Lücke steht unter dem Datenschutz.
    expect(
      screen.getByText('Hier loslassen').previousElementSibling?.getAttribute('data-feld'),
    ).toBe('priv');
    mitY('drop', huelle('priv'), y('priv', 'unten') + 15);
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, , , vorId] = ff.feldSpeichern.mock.calls[0];
    expect([bereich, vorId]).toEqual(['anmeldung', null]);
  });

  it('A2-3a: über den Personen steht die Lücke unter der letzten oberen Frage (vor dem Preis, der keine Hülle hat)', () => {
    const { huelle, container } = zeigen(einfach());
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    mitY('dragOver', huelle('note'), y('note', 'unten') + 15);
    expect(
      screen.getByText('Hier loslassen').previousElementSibling?.getAttribute('data-feld'),
    ).toBe('note');
  });

  it('antippen: Unterschrift kommt zu den Fragen der Anmeldung – auch wenn eine Personenfrage gewählt ist', async () => {
    const { huelle } = zeigen(einfach());
    fireEvent.click(huelle('allergy'));
    fireEvent.click(screen.getByRole('button', { name: 'Unterschrift' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, feld, , vorId] = ff.feldSpeichern.mock.calls[0];
    // Standardstelle: vor die Bemerkungen.
    expect([bereich, feld.id, vorId]).toEqual(['anmeldung', 'sign', 'note']);
  });

  it('Pfeil nach unten bei der vorletzten Frage: sie rutscht unter die Bemerkungen, nicht hinter den Preis', async () => {
    const { huelle } = zeigen(einfach());
    fireEvent.click(huelle('tel'));
    // „tel“ steht vor „note“: einen Platz nach unten = vor den Preis.
    fireEvent.click(
      within(huelle('tel') as HTMLElement).getByRole('button', { name: /nach unten/i }),
    );
    await waitFor(() =>
      expect(ff.feldEinordnen).toHaveBeenCalledWith(91, 'tel', 'anmeldung', 'price'),
    );
  });
});

describe('Baukasten (#845, 4b-1): Ziehen abbrechen, Gleiten, Knöpfe am Feld', () => {
  it('Ziehen abgebrochen (Esc, außerhalb losgelassen) → die Lücke verschwindet, nichts wird abgelegt', () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    expect(screen.getByText('Hier loslassen')).toBeTruthy();
    fireEvent.dragEnd(screen.getByRole('button', { name: 'Zahl' }));
    expect(screen.queryByText('Hier loslassen')).toBeNull();
    mitY('drop', huelle('allergy'), y('allergy', 'oben'));
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });

  it('wandert die Lücke, gleiten die Felder von ihrem alten Platz zum neuen', () => {
    const animate = vi.fn();
    Element.prototype.animate = animate;
    try {
      const { huelle, container } = zeigen();
      const y = lage(container);
      fireEvent.dragStart(screen.getByRole('button', { name: 'Zahl' }), { dataTransfer: dt() });
      // Die Lücke über „allergy“ schiebt die Felder darunter um 50 px nach unten.
      const alt = huelle('note').getBoundingClientRect();
      huelle('note').getBoundingClientRect = () =>
        ({ top: alt.top + 50, bottom: alt.bottom + 50, height: 80 }) as DOMRect;
      mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
      const fuerNote = animate.mock.contexts.indexOf(huelle('note'));
      expect(fuerNote).toBeGreaterThanOrEqual(0);
      expect(animate.mock.calls[fuerNote][0]).toEqual([
        { transform: 'translateY(-50px)' },
        { transform: 'none' },
      ]);
      // Was nicht gewandert ist, gleitet nicht.
      expect(animate.mock.contexts).not.toContain(huelle('allergy'));
    } finally {
      delete (Element.prototype as Partial<Element>).animate;
    }
  });

  it('Pfeile am Rand gesperrt: das erste Feld nicht nach oben, das letzte nicht nach unten', () => {
    const { huelle, container } = zeigen();
    fireEvent.click(huelle('f1'));
    // Grau, aber antippbar: An der Grenze des Blocks nennt er den Grund, statt zu verschieben (G2).
    const unten = screen.getByRole('button', { name: 'Gruppe nach unten' });
    expect(unten.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(unten);
    expect(screen.getByRole('alert').textContent).toMatch(
      /^Nicht hier: „Gruppe“ wird für jedes Kind gefragt\./,
    );
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
    // Die Kopfzeile klebt, solange die Meldung steht – am Handy wäre sie beim Scrollen sonst außer Sicht.
    const klebt = () => container.querySelector('[class*="kopfleisteKlebt"]');
    expect(klebt()?.textContent).toMatch(/Nicht hier/);
    fireEvent.click(huelle('f1'));
    expect(klebt()).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Gruppe nach oben' }).getAttribute('aria-disabled'),
    ).toBeNull();
    const erstes = container.querySelector<HTMLElement>('[data-bereich="person"]')!;
    fireEvent.click(erstes);
    const oben = within(erstes).getByRole('button', { name: / nach oben$/ });
    expect(oben.getAttribute('aria-disabled')).toBe('true');
    expect(within(erstes).getByRole('button', { name: / nach unten$/ })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('nach unten: ans Ende des Bereichs, wenn es das vorletzte Feld war', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach oben' }));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach unten' }));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalledTimes(2));
    expect(ff.feldEinordnen.mock.calls[1]).toEqual([91, 'f1', 'person', null]);
  });

  it('kopieren: ein eigenes Feld als „(Kopie)“ gleich darunter', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe kopieren' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, feld] = ff.feldSpeichern.mock.calls[0];
    expect(bereich).toBe('person');
    expect(feld).toMatchObject({
      art: 'eigen',
      typ: 'radio',
      frage: 'Gruppe (Kopie)',
      antworten: ['Minis', 'Kids'],
    });
    expect(feld.id).not.toBe('f1');
  });
});

describe('Baukasten (A5): direkt im Feld bearbeiten', () => {
  it('nach einer Pause beim Tippen gespeichert – vorher nicht; die IDs der Antworten gehen mit', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    await waitFor(() => expect(ff.ctFelderLesen).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: 'Welche Gruppe?' } });
    fireEvent.change(screen.getByLabelText('Antwort 1'), { target: { value: 'Kleine' } });
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_FELD_MS - 1);
    });
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, feld, antworten] = ff.feldSpeichern.mock.calls[0];
    expect(bereich).toBe('person');
    expect(feld).toMatchObject({ frage: 'Welche Gruppe?', antworten: ['Kleine', 'Kids'] });
    expect(antworten).toEqual([
      // `von`: der Name beim Laden – daran ziehen die Bedingungen mit (F1c).
      { text: 'Kleine', altId: '11', von: 'Minis' },
      { text: 'Kids', altId: '12', von: 'Kids' },
    ]);
  });

  it('umbenannt, bevor die IDs da sind → die ID kommt trotzdem an die richtige Antwort', async () => {
    let laden!: (m: Awaited<ReturnType<typeof FF.ctFelderLesen>>) => void;
    ff.ctFelderLesen.mockReturnValue(new Promise((r) => (laden = r)));
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Antwort 2'), { target: { value: 'Große' } });
    await act(async () =>
      laden(
        new Map([
          [
            501,
            {
              id: 501,
              name: 'Gruppe',
              options: [
                { id: 11, name: 'Minis' },
                { id: 12, name: 'Kids' },
              ],
            },
          ],
        ]),
      ),
    );
    fireEvent.click(huelle('allergy'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][3]).toEqual([
      { text: 'Minis', altId: '11', von: 'Minis' },
      { text: 'Große', altId: '12', von: 'Kids' },
    ]);
  });

  it('ein anderes Feld wählen speichert sofort', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('tel'));
    fireEvent.change(screen.getByLabelText('Hilfetext'), { target: { value: 'für Notfälle' } });
    fireEvent.click(huelle('f1'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({ id: 'tel', hilfe: 'für Notfälle' });
  });

  it('ohne Frage wird nicht gespeichert – mit Hinweis, der beim Verlassen das Feld nennt', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: '  ' } });
    fireEvent.click(huelle('allergy'));
    expect(
      await screen.findByText('„Gruppe“ nicht gespeichert: Bitte eine Frage eintragen.'),
    ).toBeTruthy();
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });

  /** Frage leeren und die Tipp-Pause abwarten – das Feld bleibt gewählt. */
  async function frageLeerenUndWarten(huelle: (id: string) => Element) {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: '' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_FELD_MS);
    });
  }

  it('solange das Feld gewählt bleibt: Hinweis ohne Feldname – auch ein anderes Speichern lässt ihn stehen', async () => {
    const { huelle } = zeigen();
    await frageLeerenUndWarten(huelle);
    expect(screen.getByText('Nicht gespeichert: Bitte eine Frage eintragen.')).toBeTruthy();
    // Das Design speichern fasst das Feld nicht an – der Hinweis gilt weiter dem gewählten Feld.
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Farben' }));
    fireEvent.click(screen.getByRole('button', { name: 'Beere' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_DESIGN_MS);
    });
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalled());
    expect(screen.getByText('Nicht gespeichert: Bitte eine Frage eintragen.')).toBeTruthy();
  });

  it('das gewählte Feld mit dem Fehler entfernen → Hinweis weg', async () => {
    const { huelle } = zeigen();
    await frageLeerenUndWarten(huelle);
    expect(screen.getByText('Nicht gespeichert: Bitte eine Frage eintragen.')).toBeTruthy();
    // Mit leerer Frage heißt der Knopf wie bei einer Trennlinie.
    fireEvent.click(
      within(huelle('f1') as HTMLElement).getByRole('button', { name: 'Trennlinie entfernen' }),
    );
    await waitFor(() => expect(ff.feldEntfernen).toHaveBeenCalledWith(91, 'f1'));
    expect(screen.queryByText(/nicht gespeichert/i)).toBeNull();
  });

  it('verlassenes Feld: der Hinweis geht, sobald danach das Design gespeichert wird', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: '' } });
    fireEvent.click(huelle('allergy'));
    const text = '„Gruppe“ nicht gespeichert: Bitte eine Frage eintragen.';
    expect(screen.getByText(text)).toBeTruthy();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Farben' }));
    fireEvent.click(screen.getByRole('button', { name: 'Beere' }));
    expect(ei.aendereEinstellungen).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_DESIGN_MS);
    });
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText(text)).toBeNull());
  });

  it('fügt derselbe Klick ein neues Feld ein, bleibt der Hinweis – bis danach etwas gespeichert wird', async () => {
    const { gespeichert, huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kurzer Text' }));
    await waitFor(() =>
      expect(gespeichert).toHaveBeenCalledWith('„Kurzer Text“ hinzugefügt.', true),
    );
    const text = '„Gruppe“ nicht gespeichert: Bitte eine Frage eintragen.';
    expect(screen.getByText(text)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ja / Nein' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(text)).toBeNull();
  });

  it('gespeichert wird ohne Leerzeichen am Rand – Frage und Antworten', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: '  Welche Gruppe?  ' } });
    fireEvent.change(screen.getByLabelText('Antwort 1'), { target: { value: ' Kleine ' } });
    fireEvent.click(huelle('allergy'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({
      frage: 'Welche Gruppe?',
      antworten: ['Kleine', 'Kids'],
    });
  });

  it('beim Verlassen des Baukastens wird das angefangene Feld gleich gespeichert', async () => {
    vi.useFakeTimers();
    const { huelle, unmount } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: 'Welche Gruppe?' } });
    unmount();
    // Vor Ablauf der Pause – gespeichert hat das Verlassen, nicht die Uhr.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_FELD_MS - 1);
    });
    expect(ff.feldSpeichern).toHaveBeenCalledTimes(1);
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({ frage: 'Welche Gruppe?' });
  });

  it('ein gewähltes Vorlagen-Feld entfernen → weg und nicht mehr gewählt (taucht nicht wieder auf)', async () => {
    ff.feldEntfernen.mockResolvedValue({ art: 'ausgeblendet', antworten: 0 });
    const { huelle } = zeigen();
    fireEvent.click(huelle('allergy'));
    expect(screen.getByLabelText('Frage')).toBeTruthy();
    fireEvent.click(
      within(huelle('allergy') as HTMLElement).getByRole('button', { name: / entfernen$/ }),
    );
    await waitFor(() => expect(ff.feldEntfernen).toHaveBeenCalledWith(91, 'allergy'));
    expect(huelle('allergy')).toBeNull();
    expect(screen.queryByLabelText('Frage')).toBeNull();
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });

  it('entfernen: die Meldung sagt, was passiert ist (Antworten bleiben)', async () => {
    ff.feldEntfernen.mockResolvedValue({ art: 'ausgeblendet', antworten: 3 });
    const { gespeichert, huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe entfernen' }));
    await waitFor(() => expect(ff.feldEntfernen).toHaveBeenCalledWith(91, 'f1'));
    await waitFor(() =>
      expect(gespeichert).toHaveBeenCalledWith(
        '„Gruppe“ ausgeblendet – die 3 Antworten bleiben in ChurchTools.',
        true,
      ),
    );
  });

  it('gewähltes Feld: Werkzeug unten im Feld statt über dem Text', () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    const knopf = screen.getByRole('button', { name: 'Gruppe entfernen' });
    expect(knopf.closest('[class*="werkzeugUnten"]')).toBeTruthy();
  });

  it('Name und E-Mail: verschieben ja, entfernen und bearbeiten nein; Datenschutz verschieben ja (A2-3a), sonst nichts', () => {
    const { huelle } = zeigen();
    expect(screen.queryByRole('button', { name: 'E-Mail nach oben' })).toBeNull();
    // Gewählt: nur verschieben – nicht bearbeiten, nicht entfernen.
    fireEvent.click(huelle('mail'));
    expect(screen.getByRole('button', { name: 'E-Mail nach oben' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'E-Mail entfernen' })).toBeNull();
    expect(screen.queryByLabelText('Frage')).toBeNull();
    expect(huelle('mail').textContent).toContain('gehört immer dazu');
    // Keine Werkzeuge – nur das ⓘ „Woher kommt das?“.
    expect(
      [...huelle('priv').querySelectorAll('button')].map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Woher kommt das?']);
    expect(huelle('priv').getAttribute('draggable')).toBe('true');
  });
});

describe('Baukasten: Woher kommt was (Entwurf v5, 14.10.2026)', () => {
  it('ⓘ nur an Pflicht- und Herkunfts-Stellen; Antippen klappt den Grund auf und wieder zu, ohne das Feld zu wählen', () => {
    const { huelle, container } = zeigen();
    const orte = [...container.querySelectorAll<HTMLElement>('[data-hinweis]')].map(
      (el) => el.dataset.hinweis,
    );
    // Die Kinder-Vorlage fragt das Geburtsdatum ab.
    expect(orte).toEqual(['kontakt', 'name', 'mail', 'teil', 'pname', 'birth', 'preis', 'priv']);
    // Ein ⓘ im (inerten) Feld: Der Tipp landet bei der Hülle.
    fireEvent.click(huelle('mail').querySelector('[data-hinweis]')!);
    expect(screen.getByRole('note').textContent).toMatch(/schickt ChurchTools die Bestätigung/);
    expect(screen.queryByLabelText('Frage')).toBeNull();
    fireEvent.click(huelle('mail').querySelector('[data-hinweis]')!);
    expect(screen.queryByRole('note')).toBeNull();
    // Am Bereich: nennt die Einstellung und den Knopf „+ Weiteres Kind“.
    fireEvent.click(container.querySelector('[data-hinweis="teil"]')!);
    expect(screen.getByRole('note').textContent).toMatch(
      /Baustein „Kinder anmelden“.*Weiteres Kind/,
    );
  });

  it('im Browser ist der Feldinhalt inert: Der Tipp landet bei der Hülle und trifft das ⓘ an seiner Stelle', () => {
    const { huelle } = zeigen();
    const i = huelle('mail').querySelector<HTMLElement>('[data-hinweis]')!;
    i.getBoundingClientRect = () =>
      ({ left: 100, right: 120, top: 50, bottom: 70, width: 20, height: 20 }) as DOMRect;
    fireEvent.click(huelle('mail'), { clientX: 300, clientY: 60 });
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(huelle('mail'), { clientX: 110, clientY: 60 });
    expect(screen.getByRole('note').textContent).toMatch(/schickt ChurchTools die Bestätigung/);
  });

  it('das ⓘ hängt am letzten Wort der Überschrift (rutscht am Handy nicht allein in eine neue Zeile)', () => {
    const { container } = zeigen();
    expect(container.querySelector('[data-hinweis="teil"]')!.parentElement!.textContent).toBe(
      'an?',
    );
  });

  it('der Personen-Teil sagt im Baukasten, dass er sich wiederholt', () => {
    zeigen();
    expect(screen.getByText('wiederholt sich für jedes Kind')).toBeTruthy();
  });

  it('ein normales Feld antippen wählt es weiter aus (kein ⓘ dort)', () => {
    const { huelle } = zeigen();
    expect(huelle('allergy').querySelector('[data-hinweis]')).toBeNull();
    fireEvent.click(huelle('allergy'));
    expect(screen.getByLabelText('Frage')).toBeTruthy();
  });

  it('A2-4: der Kasten ist ein Baustein – ✕ nimmt ihn heraus (wer wird nur über kastenSpeichern gesetzt), Geburtsdatum bleibt', async () => {
    const { container } = zeigen();
    expect(container.querySelector('[data-kasten="kinder"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Baustein entfernen: Kinder anmelden' }));
    expect(container.querySelector('[data-kasten]')).toBeNull();
    expect(screen.queryByText(/Weiteres Kind|Weitere Person$/)).toBeNull();
    // Die Kinder-Vorlage fragt das Geburtsdatum ab – das Herausnehmen rührt es nicht an (A1, Fund 11).
    expect(container.querySelector('[data-feld="birth"]')).toBeTruthy();
    await waitFor(() => expect(ff.kastenSpeichern).toHaveBeenCalledTimes(1));
    expect(ff.kastenSpeichern).toHaveBeenCalledWith(91, null, undefined);
    expect(ei.aendereEinstellungen).not.toHaveBeenCalled();
  });

  it('A2-4: in der Leiste steht der andere Baustein; Antippen tauscht (ein Kasten höchstens)', async () => {
    const { container } = zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    // Der vorhandene Baustein steht nicht noch einmal in der Leiste.
    expect(within(leiste).queryByRole('button', { name: /^Kinder anmelden/ })).toBeNull();
    fireEvent.click(within(leiste).getByRole('button', { name: /^Weitere Personen/ }));
    expect(container.querySelectorAll('[data-kasten]')).toHaveLength(1);
    expect(container.querySelector('[data-kasten="weitere"]')).toBeTruthy();
    await waitFor(() => expect(ff.kastenSpeichern).toHaveBeenCalledWith(91, 'weitere', undefined));
    expect(within(leiste).getByRole('button', { name: /^Kinder anmelden/ })).toBeTruthy();
  });

  it('A2-4: mit Anmeldungen sind Hinzufügen, Entfernen und Tauschen gesperrt – der Grund steht da, geschrieben wird nichts', () => {
    const { container } = zeigen(einstellungen(), true, 3);
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    expect(
      within(leiste)
        .getByRole('button', { name: /^Weitere Personen/ })
        .getAttribute('aria-disabled'),
    ).toBe('true');
    expect(within(leiste).getByText(/schon Anmeldungen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Baustein entfernen: Kinder anmelden' }));
    expect(screen.getByRole('alert').textContent).toMatch(/schon Anmeldungen/);
    expect(container.querySelector('[data-kasten="kinder"]')).toBeTruthy();
    expect(ff.kastenSpeichern).not.toHaveBeenCalled();
  });

  it('A2-4: jede Kennung steht für alle drei Teilnehmenden-Arten genau einmal als data-feld da (die Vorschau trägt keins)', () => {
    for (const wer of ['einzeln', 'familie', 'kinder'] as const) {
      const e = einstellungen();
      e.wer = wer;
      const { container, unmount } = zeigen(e);
      const ids = [...container.querySelectorAll('[data-feld]')].map((x) =>
        x.getAttribute('data-feld'),
      );
      expect(new Set(ids).size, `${wer}: ${ids.join(',')}`).toBe(ids.length);
      expect(ids).toContain('priv');
      unmount();
    }
  });

  it('Preise nach Alter, Geburtsdatum nicht im Formular → Hinweis am Preis mit Knopf; der Knopf fügt den Baustein ein', async () => {
    const e = einstellungen();
    e.preis = { ...e.preis, alter: [{ von: 0, bis: 2, art: 'frei', wert: 0 }] };
    zeigen(e);
    expect(screen.queryByRole('alert')).toBeNull();
    // Nimmt man das Geburtsdatum heraus, erscheint der Hinweis – von selbst ändert sich nichts.
    fireEvent.click(screen.getByRole('button', { name: 'Frage entfernen: Geburtsdatum' }));
    const hinweis = screen.getByRole('alert');
    expect(hinweis.textContent).toMatch(/Es gibt Preise nach Alter/);
    fireEvent.click(within(hinweis).getByRole('button', { name: 'Geburtsdatum hinzufügen' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls.at(-1)![2]).toMatchObject({
      id: 'birth',
      zustand: 'pflicht',
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Baukasten (A1): Hinweis „Geburtsdatum“ bei „Nur Kinder“ und für ein nicht-Pflicht-Geburtsdatum', () => {
  it('„Nur Kinder“ ohne Geburtsdatum → Hinweis im Teil „Welche Kinder“; Knopf fügt es ein; von selbst ändert sich nichts', async () => {
    const { container } = zeigen();
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Frage entfernen: Geburtsdatum' }));
    const hinweis = screen.getByRole('alert');
    expect(hinweis.textContent).toContain(GEBURTSDATUM_KINDER_TEXT);
    // Der Hinweis steht beim Teil „Welche Kinder“, nicht am Preis.
    expect(
      container.querySelector('[data-hinweis="teil"]')!.closest('section')!.contains(hinweis),
    ).toBe(true);
    // Nichts wurde still gesetzt: nur das ✕ hat gespeichert (Geburtsdatum ausgeschaltet), sonst nichts.
    await waitFor(() => expect(ff.feldEntfernen).toHaveBeenCalledTimes(1));
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
    fireEvent.click(within(hinweis).getByRole('button', { name: 'Geburtsdatum hinzufügen' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({ id: 'birth', zustand: 'pflicht' });
  });

  it('Altersstaffel und ein Geburtsdatum, das nicht Pflicht ist → „als Pflicht“ ändert nur den Zustand, am selben Platz', async () => {
    const e = einstellungen();
    e.preis = { ...e.preis, alter: [{ von: 0, bis: 2, art: 'frei', wert: 0 }] };
    e.formular.person.find((f) => f.id === 'birth')!.zustand = 'freiwillig';
    zeigen(e);
    const hinweis = screen.getByRole('alert');
    fireEvent.click(within(hinweis).getByRole('button', { name: 'als Pflicht' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    const [, bereich, feld, , vorId] = ff.feldSpeichern.mock.calls[0];
    expect(bereich).toBe('person');
    expect(feld).toMatchObject({ id: 'birth', zustand: 'pflicht' });
    // Der Platz bleibt: vor dem Feld, das darauf folgt.
    const person = e.formular.person;
    expect(vorId).toBe(person[person.findIndex((f) => f.id === 'birth') + 1].id);
  });

  it('ist das Geburtsdatum Pflicht, gibt es keinen Hinweis – auch mit Altersstaffel', () => {
    const e = einstellungen();
    e.preis = { ...e.preis, alter: [{ von: 0, bis: 2, art: 'frei', wert: 0 }] };
    zeigen(e);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Baukasten am Handy (Entwurf v6, 14.10.2026): antippen statt ziehen', () => {
  const finger = (an: boolean) =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: an && q === '(pointer: coarse)' }));
  afterEach(() => vi.unstubAllGlobals());

  it('mit dem Finger lässt sich nichts ziehen – weder Felder noch Bausteine; Antippen setzt unter das gewählte Feld', async () => {
    finger(true);
    const { huelle } = zeigen();
    expect(huelle('allergy').getAttribute('draggable')).toBe('false');
    expect(screen.getByRole('button', { name: 'Ja / Nein' }).getAttribute('draggable')).toBe(
      'false',
    );
    fireEvent.click(huelle('allergy'));
    fireEvent.click(screen.getByRole('button', { name: 'Ja / Nein' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][4]).toBe('foto');
  });

  it('mit Maus bleibt Ziehen', () => {
    finger(false);
    const { huelle } = zeigen();
    expect(huelle('allergy').getAttribute('draggable')).toBe('true');
    expect(screen.getByRole('button', { name: 'Ja / Nein' }).getAttribute('draggable')).toBe(
      'true',
    );
  });
});

describe('Baukasten (A5): Speichern eins nach dem anderen', () => {
  it('das zweite Speichern beginnt erst, wenn das erste fertig ist', async () => {
    let fertig!: () => void;
    ff.feldSpeichern.mockReturnValueOnce(new Promise((r) => (fertig = () => r({} as never))));
    const { huelle } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Kurzer Text' }));
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach oben' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
    expect(screen.getByText('Wird gespeichert …')).toBeTruthy();
    await act(async () => fertig());
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalled());
  });

  it('ein Fehler wird gezeigt; „Nochmal“ wiederholt genau diese Aufgabe', async () => {
    const fehler = new ApiError(504, 'Zeitüberschreitung');
    ff.feldEinordnen.mockRejectedValueOnce(fehler);
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach oben' }));
    const meldung = await screen.findByRole('alert');
    expect(meldung.textContent).toContain(fehlerMeldung(fehler).text);
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal' }));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalledTimes(2));
    expect(ff.feldEinordnen.mock.calls[1]).toEqual(ff.feldEinordnen.mock.calls[0]);
  });
});

describe('Baukasten (E82): Speicherfehler dort zeigen, wo gearbeitet wird', () => {
  const fehler400 = () => new ApiError(400, 'Die eingegebenen Daten waren nicht korrekt.');

  /** Die Frage „Gruppe“ ändern und die Tipp-Pause abwarten – das Speichern geht an `feldSpeichern`. */
  async function frageAendern(huelle: (id: string) => Element, neu = 'Welche Gruppe?') {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: neu } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_FELD_MS);
    });
  }

  it('scheitert das Speichern der offenen Frage → Meldung mit Fragetext IN der Frage (und oben)', async () => {
    ff.feldSpeichern.mockRejectedValueOnce(fehler400());
    const { huelle } = zeigen();
    await frageAendern(huelle);
    await waitFor(() =>
      expect(within(huelle('f1') as HTMLElement).getByRole('alert')).toBeTruthy(),
    );
    const imFeld = within(huelle('f1') as HTMLElement).getByRole('alert');
    expect(imFeld.textContent).toContain(
      '„Welche Gruppe?“ wurde nicht gespeichert: ' + fehlerMeldung(fehler400()).text,
    );
    expect(within(imFeld).getByRole('button', { name: 'Nochmal' })).toBeTruthy();
    // Die Kopfleiste zeigt sie weiterhin.
    expect(screen.getAllByRole('alert')).toHaveLength(2);
  });

  it('lange Fragen werden in der Meldung gekürzt', async () => {
    ff.feldSpeichern.mockRejectedValueOnce(fehler400());
    const { huelle } = zeigen();
    await frageAendern(huelle, 'Aufgrund der Tätigkeit '.repeat(4));
    const imFeld = await waitFor(() => within(huelle('f1') as HTMLElement).getByRole('alert'));
    expect(imFeld.textContent).toContain('Aufgrund der Tätigkeit');
    expect(imFeld.textContent).toContain(' …“ wurde nicht gespeichert');
    expect(imFeld.textContent.length).toBeLessThan(200);
  });

  it('„Nochmal“ klappt → die Meldung ist überall weg', async () => {
    ff.feldSpeichern.mockRejectedValueOnce(fehler400());
    const { huelle } = zeigen();
    await frageAendern(huelle);
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    fireEvent.click(within(huelle('f1') as HTMLElement).getByRole('button', { name: 'Nochmal' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(2));
    expect(ff.feldSpeichern.mock.calls[1]).toEqual(ff.feldSpeichern.mock.calls[0]);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('die Meldung bleibt, wenn danach etwas ANDERES gespeichert wird – die Frage ist ja nicht gespeichert', async () => {
    ff.feldSpeichern.mockRejectedValueOnce(fehler400());
    const { huelle } = zeigen();
    await frageAendern(huelle);
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    // Etwas anderes speichern (Name im Kopf) – gelingt.
    fireEvent.change(screen.getByLabelText('Name der Veranstaltung'), {
      target: { value: 'Kindertag 2' },
    });
    fireEvent.blur(screen.getByLabelText('Name der Veranstaltung'));
    await waitFor(() => expect(ei.umbenennen).toHaveBeenCalled());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(within(huelle('f1') as HTMLElement).getByRole('alert').textContent).toContain(
      'wurde nicht gespeichert',
    );
  });

  it('wird die Frage danach erneut gespeichert und es klappt → Meldung weg', async () => {
    ff.feldSpeichern.mockRejectedValueOnce(fehler400());
    const { huelle } = zeigen();
    await frageAendern(huelle);
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: 'Kürzer?' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_FELD_MS);
    });
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('die Frage entfernen räumt ihren Fehler weg („Nochmal“ brächte sie sonst zurück)', async () => {
    ff.feldSpeichern.mockRejectedValueOnce(fehler400());
    const { huelle } = zeigen();
    await frageAendern(huelle);
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    fireEvent.click(
      within(huelle('f1') as HTMLElement).getByRole('button', { name: 'Welche Gruppe? entfernen' }),
    );
    await waitFor(() => expect(ff.feldEntfernen).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});

describe('Baukasten (A5): Design', () => {
  it('mehrere Änderungen kurz hintereinander → EIN Speichern mit allen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: /^Klassisch.*Kopfband/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Farben' }));
    fireEvent.click(screen.getByRole('button', { name: 'Beere' }));
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_DESIGN_MS - 1);
    });
    expect(ei.aendereEinstellungen).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalledTimes(1));
    const aendern = ei.aendereEinstellungen.mock.calls[0][1];
    const neu = aendern(neueEinstellungen('kinder'));
    expect(neu.gestaltung).toMatchObject({
      ...vorlageVon('klassisch').werte,
      vorlage: 'klassisch',
      farbe: '#a3245c',
    });
  });

  it('Begrüßungstext direkt im Formular; beim Verlassen sofort gespeichert', async () => {
    zeigen();
    const text = screen.getByLabelText('Begrüßungstext');
    fireEvent.change(text, { target: { value: 'Herzlich willkommen!' } });
    fireEvent.blur(text);
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalledTimes(1));
    expect(
      ei.aendereEinstellungen.mock.calls[0][1](neueEinstellungen('kinder')).gestaltung.text,
    ).toBe('Herzlich willkommen!');
  });

  it('beim Verlassen des Baukastens wird ein wartendes Design gleich gespeichert', async () => {
    vi.useFakeTimers();
    const { unmount } = zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Farben' }));
    fireEvent.click(screen.getByRole('button', { name: 'Beere' }));
    expect(ei.aendereEinstellungen).not.toHaveBeenCalled();
    unmount();
    // Vor Ablauf der Pause – gespeichert hat das Verlassen, nicht die Uhr.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_DESIGN_MS - 1);
    });
    expect(ei.aendereEinstellungen).toHaveBeenCalledTimes(1);
    expect(
      ei.aendereEinstellungen.mock.calls[0][1](neueEinstellungen('kinder')).gestaltung.farbe,
    ).toBe('#a3245c');
  });

  it('kommt ein neuer Stand, während das Design noch wartet, bleibt der Zwischenstand stehen', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { rerender } = zeigen();
    fireEvent.change(screen.getByLabelText('Begrüßungstext'), { target: { value: 'Hallo!' } });
    rerender(
      <Baukasten
        id={91}
        name="Kindertag"
        gemeinde="ECG Donrath"
        einstellungen={einstellungen()}
        bildUrl={null}
        anfragen={{ an: false, haelt: false }}
        darf
        anmeldungen={0}
        heute="2026-10-13"
        onZurueck={() => {}}
        onGespeichert={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Begrüßungstext')).toHaveProperty('value', 'Hallo!');
  });

  it('Name direkt im Kopf ändern → umbenannt', async () => {
    ei.umbenennen.mockResolvedValue(undefined);
    zeigen();
    const name = screen.getByLabelText('Name der Veranstaltung');
    fireEvent.change(name, { target: { value: 'Kinderfest' } });
    fireEvent.blur(name);
    await waitFor(() => expect(ei.umbenennen).toHaveBeenCalledWith(91, 'Kinderfest'));
    // Mehrzeilig, damit lange Namen umbrechen; Enter speichert statt eine neue Zeile zu machen.
    expect(name.tagName).toBe('TEXTAREA');
    fireEvent.change(name, { target: { value: 'Kinder\nfest' } });
    expect(name).toHaveProperty('value', 'Kinder fest');
  });

  it('Titelbild ist nicht umkehrbar (kein „Rückgängig“)', async () => {
    ei.bildHochladen.mockResolvedValue('https://ct.test/bild.png');
    const { gespeichert } = zeigen();
    const datei = new File(['x'], 'b.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Titelbild hochladen'), { target: { files: [datei] } });
    await waitFor(() => expect(gespeichert).toHaveBeenCalledWith('Titelbild hochgeladen.', false));
  });
});

describe('Baukasten (A5): Ansichten', () => {
  it('ohne Recht: nur das Formular, keine Bausteine, keine Hüllen', () => {
    const { container } = zeigen(einstellungen(), false);
    expect(screen.queryByRole('button', { name: 'Kurzer Text' })).toBeNull();
    expect(container.querySelector('[data-feld]')).toBeNull();
    expect(screen.getByText('Nur die Leitung kann das Formular ändern.')).toBeTruthy();
  });

  it('Vorschau: ohne Leiste, Formular zum Ausprobieren', () => {
    const { container } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Vorschau' }));
    expect(screen.queryByRole('complementary', { name: 'Bausteine und Design' })).toBeNull();
    expect(container.querySelector('[data-feld]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Verbindlich anmelden' })).toBeTruthy();
  });
});

describe('Baukasten (A2-4): Kasten als Element, Haken, Preis', () => {
  /** Freizeit: „Weitere Personen“ mit Anrede/Allergie je Person; Bemerkung etc. oben. */
  const weitere = () => {
    const e = neueEinstellungen('freizeit');
    e.wer = 'familie';
    return e;
  };
  const kastenOeffnen = (container: HTMLElement) => {
    fireEvent.click(container.querySelector('[data-kasten="weitere"]')!);
  };
  const kastenIds = (container: HTMLElement) =>
    [...container.querySelectorAll('[data-feld][data-bereich="anmeldung"], [data-kasten]')].map(
      (x) => x.getAttribute('data-feld') ?? `kasten:${x.getAttribute('data-kasten')}`,
    );

  it('der Kasten steht in der Reihenfolge von reihe(): zwischen den oberen und den unteren Anmeldungsfragen; seine Vorschau trägt kein data-feld', () => {
    const e = weitere();
    const { container } = zeigen(e);
    const ids = kastenIds(container);
    const i = ids.indexOf('kasten:weitere');
    expect(i).toBeGreaterThan(0);
    // Die Vorschau von Person 2 im Kasten: kein Feld darin.
    expect(container.querySelector('[data-kasten="weitere"] [data-feld]')).toBeNull();
    // Der Preis steht darunter und hat eine Hülle.
    const preis = container.querySelector('[data-feld="price"]');
    expect(preis).toBeTruthy();
    expect(ids.indexOf('price')).toBeGreaterThan(i);
  });

  it('der Preis ist greifbar (Hülle, ziehbar) und läuft mit ↑↓ – nie vor den Kasten', async () => {
    const e = weitere();
    const { container, huelle } = zeigen(e);
    expect(huelle('price').getAttribute('draggable')).toBe('true');
    fireEvent.click(huelle('price'));
    // Direkt unter dem Kasten: höher geht es nicht.
    const hoch = screen.getByRole('button', { name: /nach oben$/ });
    const ids = kastenIds(container);
    const davor = ids[ids.indexOf('price') - 1];
    if (davor === 'kasten:weitere') expect(hoch.getAttribute('aria-disabled')).toBe('true');
  });

  it('Kasten wählen → Bearbeitung mit dem Haken je Personenfrage; abhaken speichert nurErste: true, anhaken wieder ohne den Schlüssel', async () => {
    const e = weitere();
    const { container, gespeichert } = zeigen(e);
    kastenOeffnen(container);
    const box = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Allergien oder Unverträglichkeiten',
    });
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    const [id1, bereich1, f1] = ff.feldSpeichern.mock.calls[0];
    expect([id1, bereich1]).toEqual([91, 'person']);
    expect(f1).toMatchObject({ id: 'allergy', nurErste: true });
    // Der Haken ist aus; die Vorschau (Person 2) zeigt die Frage nicht mehr.
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLInputElement>('checkbox', {
          name: 'Allergien oder Unverträglichkeiten',
        }).checked,
      ).toBe(false),
    );
    expect(container.querySelector('[data-kasten="weitere"] > div')!.textContent).not.toMatch(
      /Allergien oder/,
    );
    // Die Meldung nennt die Frage in EINEM Paar Anführungszeichen (feldName setzt sie schon).
    await waitFor(() =>
      expect(gespeichert).toHaveBeenCalledWith(
        '„Allergien oder Unverträglichkeiten“ wird nur der ersten Person gefragt.',
        true,
      ),
    );
    fireEvent.click(
      screen.getByRole<HTMLInputElement>('checkbox', {
        name: 'Allergien oder Unverträglichkeiten',
      }),
    );
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(2));
    const f2 = ff.feldSpeichern.mock.calls[1][2];
    expect('nurErste' in f2).toBe(false);
  });

  it('hakenSperre: ein Feld mit Antworten lässt den Haken nicht umschalten – der Grund steht da', async () => {
    const e = weitere();
    e.ctFelder = { ...e.ctFelder, allergy: 777 };
    ff.antwortenZaehlen.mockResolvedValue(new Map([[777, { gesamt: 4, jeOption: new Map() }]]));
    const { container } = zeigen(e);
    kastenOeffnen(container);
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLInputElement>('checkbox', {
          name: 'Allergien oder Unverträglichkeiten',
        }).disabled,
      ).toBe(true),
    );
    expect(screen.getByText(/hat schon Antworten – der Haken bleibt/)).toBeTruthy();
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });

  it('Ziehen: der Kasten lässt sich zwischen die Anmeldungsfragen ablegen – nicht hinter den Preis', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { container, huelle } = zeigen(weitere());
    const y = lage(container);
    const kasten = container.querySelector<HTMLElement>('[data-kasten="weitere"]')!;
    expect(kasten.getAttribute('draggable')).toBe('true');
    fireEvent.dragStart(kasten, { dataTransfer: dt() });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    // Hinter den Preis (untere Hälfte des Datenschutzes darunter): gesperrt, mit Satz – Loslassen ändert nichts.
    mitY('dragOver', huelle('priv'), y('priv', 'unten'));
    expect(screen.getByRole('alert').textContent).toMatch(
      /Der Preis rechnet aus den Personen darüber/,
    );
    mitY('drop', huelle('priv'), y('priv', 'unten'));
    expect(ff.kastenSpeichern).not.toHaveBeenCalled();
    // Vor das Telefon: geht – der Kasten wird ohne Baustein-Wechsel verschoben.
    fireEvent.dragStart(kasten, { dataTransfer: dt() });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    mitY('dragOver', huelle('tel'), y('tel', 'oben'));
    mitY('drop', huelle('tel'), y('tel', 'oben'));
    await waitFor(() => expect(ff.kastenSpeichern).toHaveBeenCalledWith(91, 'weitere', 'tel'));
  });

  it('der Kasten lässt sich mit ↑ vor das letzte Feld darüber rücken (Handy statt Ziehen)', async () => {
    const e = weitere();
    const { container } = zeigen(e);
    const ids = kastenIds(container);
    const davor = ids[ids.indexOf('kasten:weitere') - 1];
    kastenOeffnen(container);
    fireEvent.click(screen.getByRole('button', { name: 'Weitere Personen nach oben' }));
    await waitFor(() => expect(ff.kastenSpeichern).toHaveBeenCalledWith(91, 'weitere', davor));
    // Sofort im Bild: Der Kasten steht über dem Feld.
    const neu = kastenIds(container);
    expect(neu.indexOf('kasten:weitere')).toBeLessThan(neu.indexOf(davor));
  });

  it('der Kasten lässt sich nicht hinter den Preis rücken – ↓ hört beim Preis auf', async () => {
    const e = weitere();
    const { container } = zeigen(e);
    kastenOeffnen(container);
    // Unter dem Kasten steht der Preis: ↓ setzt den Kasten hinter das nächste Feld, nie hinter den Preis.
    const runter = screen.getByRole('button', { name: 'Weitere Personen nach unten' });
    fireEvent.click(runter);
    for (let i = 0; i < 6; i++) {
      const b = screen.queryByRole('button', { name: 'Weitere Personen nach unten' });
      if (!b || (b as HTMLButtonElement).getAttribute('aria-disabled') === 'true') break;
      fireEvent.click(b);
    }
    const ids = kastenIds(container);
    expect(ids.indexOf('kasten:weitere')).toBeLessThan(ids.indexOf('price'));
  });

  it('kopieren: eine Personenfrage „nur für die erste Person“ gibt das an die Kopie weiter', async () => {
    const e = weitere();
    e.formular.person.push({
      id: 'p9',
      art: 'eigen',
      typ: 'text',
      frage: 'Beruf',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      nurErste: true,
    });
    const { huelle } = zeigen(e);
    fireEvent.click(huelle('p9'));
    fireEvent.click(screen.getByRole('button', { name: 'Beruf kopieren' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, kopie] = ff.feldSpeichern.mock.calls[0];
    expect(bereich).toBe('person');
    expect(kopie).toMatchObject({ frage: 'Beruf (Kopie)', nurErste: true });
  });

  it('kopieren: die Kopie erbt „nur für die erste Person“, aber nicht die Stelle unter dem Kasten', async () => {
    const e = weitere();
    const f = e.formular.anmeldung.find((x) => x.art === 'eigen') ?? null;
    // Ein eigenes Anmeldungsfeld unter dem Kasten mit nurErste-Marke.
    e.formular.anmeldung.splice(e.formular.anmeldung.length - 1, 0, {
      id: 'u1',
      art: 'eigen',
      typ: 'text',
      frage: 'Unten',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      unterKasten: true,
    });
    void f;
    const { huelle } = zeigen(e);
    fireEvent.click(huelle('u1'));
    fireEvent.click(screen.getByRole('button', { name: 'Unten kopieren' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const kopie = ff.feldSpeichern.mock.calls[0][2];
    expect(kopie.frage).toBe('Unten (Kopie)');
    expect('unterKasten' in kopie).toBe(false);
  });
});

describe('Baukasten (Feinheiten): Leiste, Fragetyp, Design', () => {
  it('Bausteine in Gruppen: Personen · Häufig · Eigene Frage · Gestaltung; „Schon im Formular“ ist beim Öffnen zugeklappt', () => {
    zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    expect(
      within(leiste)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Personen', 'Häufig', 'Eigene Frage', 'Gestaltung']);
    const kopf = within(leiste).getByRole('button', { name: /^Schon im Formular \(\d+\)$/ });
    expect(kopf.getAttribute('aria-expanded')).toBe('false');
    // Zugeklappt: Telefon (schon im Formular) ist nirgends zu sehen.
    expect(within(leiste).queryByRole('button', { name: 'Telefon' })).toBeNull();
    fireEvent.click(kopf);
    expect(kopf.getAttribute('aria-expanded')).toBe('true');
    expect(within(leiste).getByRole('button', { name: 'Telefon' })).toBeTruthy();
    // Die eigene Frage „Gruppe“ steht auch dort.
    expect(within(leiste).getByRole('button', { name: 'Gruppe' })).toBeTruthy();
  });

  it('„Schon im Formular“: ein Tipp springt zur Frage und hebt sie kurz hervor', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const sprung = vi.fn();
    Element.prototype.scrollIntoView = sprung;
    const { huelle } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: /^Schon im Formular/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Telefon' }));
    expect(sprung).toHaveBeenCalled();
    expect(sprung.mock.contexts.at(-1)).toBe(huelle('tel'));
    expect(huelle('tel').className).toMatch(/hervor/);
    expect(huelle('allergy').className).not.toMatch(/hervor/);
    act(() => void vi.advanceTimersByTime(HERVOR_MS + 50));
    expect(huelle('tel').className).not.toMatch(/hervor/);
    // Springen wählt die Frage nicht aus (nichts wird gespeichert, kein Entwurf).
    expect(screen.queryByLabelText('Frage')).toBeNull();
    // @ts-expect-error – nur im Test wieder aufräumen
    delete Element.prototype.scrollIntoView;
  });

  it('✕ an jeder Frage – nicht an den festen (Name, E-Mail, Datenschutz); es nimmt den Weg des Papierkorbs, „Rückgängig“ kommt von der App', async () => {
    const { gespeichert, huelle } = zeigen();
    const kreuz = (id: string) =>
      huelle(id).querySelector<HTMLButtonElement>('button[aria-label^="Frage entfernen"]');
    expect(kreuz('allergy')!.getAttribute('aria-label')).toBe(
      'Frage entfernen: Allergien oder Unverträglichkeiten',
    );
    for (const fest of ['name', 'mail', 'pname', 'priv']) expect(kreuz(fest)).toBeNull();
    // Die Regel steht an EINER Stelle – jede Frage, die der Papierkorb im Werkzeug löschen darf, bekommt ein ✕.
    fireEvent.click(kreuz('f1')!);
    await waitFor(() => expect(ff.feldEntfernen).toHaveBeenCalledWith(91, 'f1'));
    await waitFor(() => expect(gespeichert).toHaveBeenCalledWith('„Gruppe“ entfernt.', true));
    // Das ✕ wählt die Frage nicht aus.
    expect(screen.queryByLabelText('Frage')).toBeNull();
  });

  it('Fragetyp ändern: mit allem, was gerade am Feld steht; Antworten bleiben', async () => {
    ff.feldTypAendern.mockResolvedValue({} as never);
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    await waitFor(() => expect(ff.antwortenZaehlen).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Frage'), { target: { value: 'Gruppe?' } });
    fireEvent.change(screen.getByLabelText('Fragetyp'), { target: { value: 'select' } });
    await waitFor(() => expect(ff.feldTypAendern).toHaveBeenCalled());
    expect(ff.feldTypAendern.mock.calls[0][1]).toMatchObject({
      id: 'f1',
      typ: 'select',
      frage: 'Gruppe?',
      antworten: ['Minis', 'Kids'],
    });
    // Das Tippen davor wird nicht zusätzlich gespeichert – der Typwechsel nimmt es mit.
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });

  it('Fragetyp: aus einem Textfeld wird eine Auswahl mit zwei Antworten zum Ausfüllen', async () => {
    ff.feldTypAendern.mockResolvedValue({} as never);
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Kurzer Text' }));
    fireEvent.change(await screen.findByLabelText('Fragetyp'), { target: { value: 'radio' } });
    await waitFor(() => expect(ff.feldTypAendern).toHaveBeenCalled());
    expect(ff.feldTypAendern.mock.calls[0][1]).toMatchObject({
      typ: 'radio',
      antworten: ['Antwort 1', 'Antwort 2'],
    });
  });

  it('Fragetyp gesperrt, wenn schon jemand geantwortet hat', async () => {
    ff.antwortenZaehlen.mockResolvedValue(
      new Map([[501, { gesamt: 2, jeOption: new Map([['11', 2]]) }]]),
    );
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    await waitFor(() => expect(screen.getByLabelText('Fragetyp')).toHaveProperty('disabled', true));
  });

  it('Design einzeln ändern: Muster, Logo-Platz, Schrift – „seitdem geändert“ zählt mit', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    // Kinder-Event startet bei „Bunt“ mit Konfetti – umstellbar auf Sterne (Alwin: „andere Hintergründe“).
    fireEvent.click(screen.getByRole('button', { name: 'Farben' }));
    fireEvent.click(screen.getByRole('button', { name: /^Sterne/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Kopf' }));
    fireEvent.click(screen.getByRole('button', { name: 'Links neben dem Titel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Schrift' }));
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Schrift: Text' })).getByRole('button', {
        name: 'Lesbar',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByText(/seitdem geändert: Muster, Text/)).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_DESIGN_MS);
    });
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalledTimes(1));
    const g = ei.aendereEinstellungen.mock.calls[0][1](neueEinstellungen('kinder')).gestaltung;
    expect(g).toMatchObject({ muster: 'sterne', logoOrt: 'links', textSchrift: 'lesbar' });
  });

  it('Gemeindelogo aus ChurchTools: wird übernommen, sobald es bekannt ist (nur mit Recht)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    ei.gemeindeLogo.mockResolvedValue('https://ct.test/images/558/logo');
    zeigen();
    await waitFor(() => expect(ei.gemeindeLogo).toHaveBeenCalled());
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_DESIGN_MS + 10);
    });
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalled());
    const g = ei.aendereEinstellungen.mock.calls[0][1](neueEinstellungen('kinder')).gestaltung;
    expect(g).toMatchObject({ logo: 'ct', logoUrl: 'https://ct.test/images/558/logo' });
  });

  it('Eigenes Logo: bisherige zur Auswahl, Neues hochladen wählt es gleich; Formular bleibt, bis eins gewählt ist', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // Logos zeigt die Tafel nur aus der eigenen Instanz (`logoAnzeige`, Sicherheit 15.12.2026) – hier ist das ct.test.
    window.settings = { base_url: 'https://ct.test' };
    onTestFinished(() => {
      delete window.settings;
    });
    const alt = { id: 300, name: 'Jugend', url: 'https://ct.test/images/9/alt' };
    const neu = { id: 301, name: 'Kinder', url: 'https://ct.test/images/10/neu' };
    ei.logoListe.mockResolvedValue([alt]);
    ei.logoHochladen.mockResolvedValue(neu);
    zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kopf' }));
    fireEvent.click(screen.getByRole('button', { name: /Eigenes/ }));
    // Nur „Eigenes“ ist markiert, solange man eins aussucht – nicht zusätzlich das Gemeindelogo.
    expect(screen.getByRole('button', { name: /Gemeindelogo/ }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_DESIGN_MS + 10);
    });
    expect(ei.aendereEinstellungen).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Jugend' }));
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_DESIGN_MS + 10);
    });
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalledTimes(1));
    const g = ei.aendereEinstellungen.mock.calls[0][1](neueEinstellungen('kinder')).gestaltung;
    expect(g).toMatchObject({ logo: 'eigen', logoUrl: alt.url });

    const d = new File(['x'], 'Kinder.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Eigenes Logo hochladen'), { target: { files: [d] } });
    await waitFor(() => expect(ei.logoHochladen).toHaveBeenCalledWith(91, d));
    expect(
      (await screen.findByRole('button', { name: 'Kinder' })).getAttribute('aria-pressed'),
    ).toBe('true');
    // Entfernen nur für Gruppen-Admins.
    expect(screen.queryByLabelText('Logo entfernen')).toBeNull();
  });

  it('Eigenes Logo entfernen (Gruppen-Admin): erst Warnung; das gewählte → „Kein Logo“', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const l = { id: 300, name: 'Jugend', url: 'https://ct.test/images/9/alt' };
    ei.logoListe.mockResolvedValue([l]);
    ei.istGruppenAdmin.mockResolvedValue(true);
    ei.logoEntfernen.mockResolvedValue(undefined);
    const e = einstellungen();
    e.gestaltung = { ...e.gestaltung, logo: 'eigen', logoUrl: l.url };
    zeigen(e);
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kopf' }));
    fireEvent.change(await screen.findByLabelText('Logo entfernen'), { target: { value: '300' } });
    expect(ei.logoEntfernen).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/hat danach keins mehr/);
    fireEvent.click(screen.getByRole('button', { name: 'Entfernen' }));
    await waitFor(() => expect(ei.logoEntfernen).toHaveBeenCalledWith(300));
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_DESIGN_MS + 10);
    });
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalled());
    const g = ei.aendereEinstellungen.mock.calls.at(-1)![1](neueEinstellungen('kinder')).gestaltung;
    expect(g).toMatchObject({ logo: 'keins', logoUrl: null });
  });

  it('Lieblingsfarben (B3): geladen wird erst mit dem Design; der Reiter „Farben“ zeigt sie vorn', () => {
    FAVORITEN.aktiv.length = 0;
    zeigen();
    expect(FAVORITEN.aktiv.at(-1)).toBe(false);
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    expect(FAVORITEN.aktiv.at(-1)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Farben' }));
    expect(screen.getByRole('button', { name: 'Lieblingsfarbe #e4003a' })).toBeTruthy();
  });

  it('Gemeindelogo lässt sich nicht holen: wie „keins hinterlegt“ – nicht wählbar statt ewig „lädt“', async () => {
    ei.gemeindeLogo.mockRejectedValue(new TypeError('Failed to fetch'));
    zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kopf' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Gemeindelogo/ })).toHaveProperty('disabled', true),
    );
  });

  it('eigene Logos lassen sich nicht laden: Fehler, „Neues hochladen“ geht trotzdem', async () => {
    ei.logoListe.mockRejectedValue(new TypeError('Failed to fetch'));
    zeigen();
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kopf' }));
    fireEvent.click(screen.getByRole('button', { name: /Eigenes/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/antwortet gerade nicht/);
    expect(screen.queryByText('Logos werden geladen …')).toBeNull();
    expect(screen.getByRole('button', { name: '+ Neues hochladen' })).toBeTruthy();
  });

  it('ein anderes eigenes Logo entfernen: verschwindet aus der Auswahl, ohne neu zu laden', async () => {
    const jugend = { id: 300, name: 'Jugend', url: 'https://ct.test/images/9/alt' };
    const kinder = { id: 301, name: 'Kinder', url: 'https://ct.test/images/10/neu' };
    ei.logoListe.mockResolvedValue([jugend, kinder]);
    ei.istGruppenAdmin.mockResolvedValue(true);
    ei.logoEntfernen.mockResolvedValue(undefined);
    const e = einstellungen();
    e.gestaltung = { ...e.gestaltung, logo: 'eigen', logoUrl: kinder.url };
    zeigen(e);
    const leiste = screen.getByRole('complementary', { name: 'Bausteine und Design' });
    fireEvent.click(within(leiste).getByRole('button', { name: 'Design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kopf' }));
    fireEvent.change(await screen.findByLabelText('Logo entfernen'), { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entfernen' }));
    await waitFor(() => expect(ei.logoEntfernen).toHaveBeenCalledWith(300));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Jugend' })).toBeNull());
    expect(screen.getByRole('button', { name: 'Kinder' })).toBeTruthy();
    expect(ei.logoListe).toHaveBeenCalledTimes(1);
  });

  it('ohne Recht wird das Logo nicht übernommen (kein Schreiben)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    ei.gemeindeLogo.mockResolvedValue('https://ct.test/images/558/logo');
    zeigen(einstellungen(), false);
    await waitFor(() => expect(ei.gemeindeLogo).toHaveBeenCalled());
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_DESIGN_MS + 50);
    });
    expect(ei.aendereEinstellungen).not.toHaveBeenCalled();
  });
});

/** Fenster wie ChurchTools (E6-O F4): die Blätter am Handy – X oben rechts, unten nur „Fertig“. */
describe('Baukasten-Blätter im ChurchTools-Aufbau', () => {
  it('„Baustein“ und „Design“ öffnen ein Fenster zum Wählen – nur mit X (seit 02.11.2026 ohne „Fertig“)', () => {
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Baustein' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(fensterKnoepfe()[0]).toBe('Fenster schließen');
    expect(fensterKnoepfe()).not.toContain('Fertig');
  });
});

// ── F1c: Bedingungen im Baukasten (Entwurf f1-bedingungen-nachweise-v1, Ansicht 1; Alwin 12.11.2026) ──
describe('Baukasten (F1c): Bedingungen einstellen', () => {
  /** Kinder-Event mit „Gruppe“ (f1: Minis/Kids) und „Welche Kids-Gruppe?“ (f2) nur, wenn Gruppe „Kids“. */
  function mitZiel(bed = true): OeffentlicheEinstellungen {
    const e = einstellungen();
    e.formular.person.push({
      id: 'f2',
      art: 'eigen',
      typ: 'text',
      frage: 'Welche Kids-Gruppe?',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      ...(bed ? { bed: { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'Kids' }] } } : {}),
    });
    e.ctFelder = { ...e.ctFelder, f2: 502 };
    return e;
  }
  const dialog = () => screen.getByRole('dialog');

  it('Knopf „Nur zeigen, wenn …“ → Fenster → Speichern speichert gleich (nicht erst nach der Pause)', async () => {
    const { huelle } = zeigen(mitZiel(false));
    fireEvent.click(huelle('f2'));
    fireEvent.click(screen.getByRole('button', { name: 'Nur zeigen, wenn …' }));
    expect(within(dialog()).getByText('Bedingung: Welche Kids-Gruppe?')).toBeTruthy();
    // Vorgabe: die letzte Frage davor mit Antworten – hier „Gruppe“, „ist“, die erste Antwort.
    expect(within(dialog()).getByLabelText<HTMLSelectElement>('Frage 1').value).toBe('f1');
    fireEvent.change(within(dialog()).getByLabelText('Antwort 1'), { target: { value: 'Kids' } });
    expect(
      within(dialog()).getByText(
        'Die Frage erscheint nur, wenn „Gruppe“ ist Kids. Pflicht gilt nur, solange sie zu sehen ist.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({
      id: 'f2',
      bed: { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'Kids' }] },
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Bedingung ändern' })).toBeTruthy();
  });

  it('mehrere Bedingungen: „eine reicht / alle müssen“, Vergleich ohne Wert, „Bedingung entfernen“', async () => {
    const { huelle } = zeigen(mitZiel());
    fireEvent.click(huelle('f2'));
    fireEvent.click(screen.getByRole('button', { name: 'Bedingung ändern' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: '+ Bedingung' }));
    fireEvent.change(within(dialog()).getByLabelText('Vergleich 2'), {
      target: { value: 'ausgefuellt' },
    });
    expect(within(dialog()).queryByLabelText('Antwort 2')).toBeNull();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'alle müssen' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    expect(ff.feldSpeichern.mock.calls[0][2].bed).toEqual({
      modus: 'alle',
      regeln: [
        { feld: 'f1', op: 'ist', wert: 'Kids' },
        { feld: 'f1', op: 'ausgefuellt' },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Bedingung ändern' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Bedingung entfernen' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(2));
    expect(ff.feldSpeichern.mock.calls[1][2].bed).toBeUndefined();
  });

  it('Pfeil an einer Antwort → „nur wählbar, wenn …“ mit Ausgrauen und Hinweis', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: '„Kids“ nur wählbar, wenn …' }));
    expect(within(dialog()).getByText('Antwort „Kids“')).toBeTruthy();
    fireEvent.change(within(dialog()).getByLabelText('Hinweis'), {
      target: { value: 'nur mit Telefon' },
    });
    fireEvent.change(within(dialog()).getByLabelText('Frage 1'), { target: { value: 'tel' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2].antwortBed).toEqual({
      Kids: {
        modus: 'eine',
        regeln: [{ feld: 'tel', op: 'ausgefuellt' }],
        art: 'grau',
        grund: 'nur mit Telefon',
      },
    });
    expect(
      screen
        .getByRole('button', { name: '„Kids“ nur wählbar, wenn …' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('ausblenden: ohne Hinweis gespeichert', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: '„Minis“ nur wählbar, wenn …' }));
    fireEvent.change(within(dialog()).getByLabelText('Hinweis'), { target: { value: 'egal' } });
    fireEvent.change(within(dialog()).getByLabelText('Darstellung'), { target: { value: 'weg' } });
    expect(within(dialog()).queryByLabelText('Hinweis')).toBeNull();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2].antwortBed?.Minis).toEqual({
      modus: 'eine',
      regeln: [expect.any(Object)],
      art: 'weg',
    });
  });

  it('Hinweis am Feld: „Nur wenn …“ unter dem nicht gewählten Feld, mit Kurzname', () => {
    const e = mitZiel();
    e.formular.person.find((f) => f.id === 'f1')!.kurz = 'Gruppe kurz';
    const { huelle } = zeigen(e);
    expect(
      within(huelle('f2') as HTMLElement).getByText('Nur wenn „Gruppe kurz“ ist Kids'),
    ).toBeTruthy();
  });

  it('Kurzname an jeder Frage (Paket D): Spalte, Druckliste, Team-Mail – mit dem Namen der Frage als Platzhalter', async () => {
    const { huelle } = zeigen(mitZiel());
    // Auch f2, auf die keine Bedingung schaut, hat das Feld.
    fireEvent.click(huelle('f2'));
    expect(screen.getByLabelText('Kurzname · Spalte, Druckliste, Team-Mail')).toBeTruthy();
    fireEvent.click(huelle('f1'));
    const kurz = screen.getByLabelText<HTMLInputElement>(
      'Kurzname · Spalte, Druckliste, Team-Mail',
    );
    expect(kurz.placeholder).toBe('Kurzname · Spalte, Druckliste, Team-Mail (freiwillig): Gruppe');
    fireEvent.change(kurz, { target: { value: 'Gr.' } });
    fireEvent.click(huelle('f2'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({ id: 'f1', kurz: 'Gr.' });
  });

  it('Kurzname: leeres Feld zeigt „Vorschlag: X · Übernehmen“, Übernehmen füllt es; gespeichert wird, was drinsteht', async () => {
    const { huelle } = zeigen(mitZiel());
    fireEvent.click(huelle('f2'));
    // Der Vorschlag kommt aus derselben Funktion wie die Regeln (`kurznameVorschlag`), nicht aus einem Literal.
    const vorschlag = kurznameVorschlag('Welche Kids-Gruppe?');
    expect(vorschlag).toBe('Kids-Gruppe');
    expect(screen.getByText(vorschlag!)).toBeTruthy();
    const kurz = screen.getByLabelText<HTMLInputElement>(
      'Kurzname · Spalte, Druckliste, Team-Mail',
    );
    expect(kurz.value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }));
    expect(kurz.value).toBe(vorschlag);
    expect(screen.queryByRole('button', { name: 'Übernehmen' })).toBeNull();
    fireEvent.click(huelle('f1'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({ id: 'f2', kurz: vorschlag });
  });

  it('Kurzname: ohne Übernehmen wird nichts gespeichert (kein stiller Vorschlag)', async () => {
    const { huelle } = zeigen(mitZiel());
    fireEvent.click(huelle('f2'));
    fireEvent.change(screen.getByLabelText('Hilfetext'), { target: { value: 'x' } });
    fireEvent.click(huelle('f1'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2].kurz).toBeUndefined();
  });

  it('Verschieben, das eine Bedingung kaputt machte, wird gesperrt – mit Satz', async () => {
    const { huelle } = zeigen(mitZiel());
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach unten' }));
    expect(
      await screen.findByText(
        '„Gruppe“ muss vor „Welche Kids-Gruppe?“ bleiben – dort ist sie Bedingung.',
      ),
    ).toBeTruthy();
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
  });

  it('eben getippt, gleich verschoben: die Sperre kennt schon den neuen Kurznamen', async () => {
    const { huelle } = zeigen(mitZiel());
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Kurzname · Spalte, Druckliste, Team-Mail'), {
      target: { value: 'Gr.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach unten' }));
    expect(
      await screen.findByText(
        '„Gr.“ muss vor „Welche Kids-Gruppe?“ bleiben – dort ist sie Bedingung.',
      ),
    ).toBeTruthy();
  });

  it('eben getippt, gleich verschoben: die Änderung bleibt in der Anzeige', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Hilfetext'), {
      target: { value: 'bitte eine wählen' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe nach oben' }));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalled());
    fireEvent.click(huelle('allergy'));
    expect(within(huelle('f1') as HTMLElement).getByText('bitte eine wählen')).toBeTruthy();
  });

  it('Quelle entfernt → die Bedingung fällt mit weg, die Meldung sagt es', async () => {
    const { huelle, gespeichert } = zeigen(mitZiel());
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe entfernen' }));
    await waitFor(() =>
      expect(gespeichert).toHaveBeenCalledWith(
        '„Gruppe“ entfernt. Die Bedingung bei „Welche Kids-Gruppe?“ fällt mit weg.',
        true,
      ),
    );
    expect(within(huelle('f2') as HTMLElement).queryByText(/Nur wenn/)).toBeNull();
  });

  it('Antwort umbenannt → die Bedingung, die darauf schaut, zeigt gleich den neuen Namen', async () => {
    const { huelle, gespeichert } = zeigen(mitZiel());
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Antwort 2'), { target: { value: 'Große' } });
    fireEvent.click(huelle('f2'));
    await waitFor(() => expect(gespeichert).toHaveBeenCalledWith('„Gruppe“ gespeichert.', true));
    fireEvent.click(huelle('allergy'));
    expect(
      within(huelle('f2') as HTMLElement).getByText('Nur wenn „Gruppe“ ist Große'),
    ).toBeTruthy();
  });

  it('zweimal umbenannt: das zweite Mal zieht vom gespeicherten Namen aus mit, nicht vom Namen beim Laden', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle } = zeigen(mitZiel());
    fireEvent.click(huelle('f1'));
    await waitFor(() => expect(ff.ctFelderLesen).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Antwort 2'), { target: { value: 'Große' } });
    // Gespeichert nach der Pause beim Tippen – das Feld bleibt gewählt.
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_FELD_MS);
    });
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText('Antwort 2'), { target: { value: 'Riesen' } });
    fireEvent.click(huelle('f2'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(2));
    expect(ff.feldSpeichern.mock.calls[1][3]).toEqual([
      { text: 'Minis', altId: '11', von: 'Minis' },
      { text: 'Riesen', altId: '12', von: 'Große' },
    ]);
    fireEvent.click(huelle('allergy'));
    expect(
      within(huelle('f2') as HTMLElement).getByText('Nur wenn „Gruppe“ ist Riesen'),
    ).toBeTruthy();
  });

  it('eigene Antwort mit Bedingung umbenannt: beim nächsten Speichern bleibt die Bedingung am neuen Namen', async () => {
    const e = einstellungen();
    e.formular.person.find((f) => f.id === 'f1')!.antwortBed = {
      Kids: { modus: 'eine', regeln: [{ feld: 'tel', op: 'ausgefuellt' }], art: 'grau' },
    };
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle } = zeigen(e);
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Antwort 2'), { target: { value: 'Große' } });
    await act(async () => {
      vi.advanceTimersByTime(PAUSE_FELD_MS);
    });
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText('Hilfetext'), { target: { value: 'bitte wählen' } });
    fireEvent.click(huelle('allergy'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(2));
    expect(Object.keys(ff.feldSpeichern.mock.calls[1][2].antwortBed ?? {})).toEqual(['Große']);
  });

  it('Geburtsdatum entfernt, während ein Feld mit Bedingung darauf gewählt ist → der Entwurf übernimmt das', async () => {
    const e = einstellungen();
    e.formular.person.push({
      id: 'f3',
      art: 'eigen',
      typ: 'text',
      frage: 'Welcher Kurs?',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      bed: { modus: 'eine', regeln: [{ feld: 'birth', op: 'ausgefuellt' }] },
    });
    const { huelle } = zeigen(e);
    fireEvent.click(huelle('f3'));
    expect(screen.getByRole('button', { name: 'Bedingung ändern' })).toBeTruthy();
    // Das ✕ am Geburtsdatum, während f3 offen ist: Die Bedingung darauf fällt weg, der Entwurf von f3 übernimmt das.
    fireEvent.click(screen.getByRole('button', { name: 'Frage entfernen: Geburtsdatum' }));
    expect(screen.getByRole('button', { name: 'Nur zeigen, wenn …' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Hilfetext'), { target: { value: 'x' } });
    fireEvent.click(huelle('allergy'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({ id: 'f3' });
    expect(ff.feldSpeichern.mock.calls[0][2].bed).toBeUndefined();
  });

  it('Feldgrenze je Teil: angezeigt; ist ein Teil voll, kommt kein Baustein mehr hinein', () => {
    const e = einstellungen();
    for (let i = e.formular.person.length; i < 60; i++)
      e.formular.person.push({
        id: `v${i}`,
        art: 'eigen',
        typ: 'text',
        frage: `Voll ${i}`,
        hilfe: '',
        zustand: 'aus',
        antworten: [],
      });
    zeigen(e);
    expect(
      screen.getByText(`Kontakt ${e.formular.anmeldung.length} von 60 · je Person 60 von 60`),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kurzer Text' }));
    expect(
      screen.getByText(
        'Hier passen höchstens 60 Felder hinein (ausgeblendete zählen mit). Erst ein Feld entfernen.',
      ),
    ).toBeTruthy();
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });
});

// ── F1d: Reiter „Formular | Bedingungen“ (Entwurf F1 Ansicht 1; Alwin 12.11.2026: Reiter über dem Formular) ──
describe('Baukasten (F1d): Reiter „Bedingungen“', () => {
  const KIDS: Bedingung = { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'Kids' }] };
  /** „Gruppe“ (f1: Minis/Kids), danach f2 und f3 – mit `bed2`/`bed3` als Bedingung. */
  function mitZielen(bed2?: Bedingung, bed3?: Bedingung): OeffentlicheEinstellungen {
    const e = einstellungen();
    for (const [id, frage, bed] of [
      ['f2', 'Welche Kids-Gruppe?', bed2],
      ['f3', 'Wer holt ab?', bed3],
    ] as const)
      e.formular.person.push({
        id,
        art: 'eigen',
        typ: 'text',
        frage,
        hilfe: '',
        zustand: 'freiwillig',
        antworten: [],
        ...(bed ? { bed } : {}),
      });
    return e;
  }
  const dialog = () => screen.getByRole('dialog');
  const reiter = (name: RegExp) => screen.getByRole('button', { name });
  const karten = () =>
    screen.getAllByRole('listitem').filter((li) => li.textContent?.startsWith('wenn'));

  it('Reiter über dem Formular, mit Zahl; „Bedingungen“ zeigt die Liste ohne Leiste, „Formular“ wieder das Formular', () => {
    const { huelle } = zeigen(mitZielen(KIDS));
    expect(reiter(/^Bedingungen 1$/).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(reiter(/^Bedingungen/));
    expect(reiter(/^Bedingungen/).getAttribute('aria-pressed')).toBe('true');
    expect(karten()).toHaveLength(1);
    expect(karten()[0].textContent).toContain('„Gruppe“ ist Kids');
    expect(karten()[0].textContent).toContain('zeige Welche Kids-Gruppe?');
    // Ohne Bausteine-Leiste, ohne Computer/Handy und ohne „+ Baustein“ unten.
    expect(screen.queryByRole('complementary', { name: 'Bausteine und Design' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Größe der Ansicht' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Baustein' })).toBeNull();
    expect(huelle('f2')).toBeNull();
    fireEvent.click(reiter(/^Formular$/));
    expect(huelle('f2')).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'Bausteine und Design' })).toBeTruthy();
  });

  it('der Reiter bleibt, wenn der Baukasten neu aufgebaut wird („Rückgängig“ lädt die Veranstaltung neu)', () => {
    const erst = zeigen(mitZielen(KIDS));
    fireEvent.click(reiter(/^Bedingungen/));
    erst.unmount();
    const dann = zeigen(mitZielen(KIDS));
    expect(reiter(/^Bedingungen/).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(reiter(/^Formular$/));
    dann.unmount();
    zeigen(mitZielen(KIDS));
    expect(reiter(/^Formular$/).getAttribute('aria-pressed')).toBe('true');
  });

  it('gleiche Bedingungen stehen als EINE Regel mit beiden Zielen', () => {
    zeigen(mitZielen(KIDS, KIDS));
    expect(reiter(/^Bedingungen 1$/)).toBeTruthy();
    fireEvent.click(reiter(/^Bedingungen/));
    expect(karten()).toHaveLength(1);
    expect(karten()[0].textContent).toContain('zeige Welche Kids-Gruppe?Wer holt ab?');
  });

  it('ohne Regeln: der Hinweis, wie man eine anlegt', () => {
    zeigen(mitZielen());
    fireEvent.click(reiter(/^Bedingungen 0$/));
    expect(screen.getByText(/Noch keine Bedingungen/)).toBeTruthy();
  });

  it('„Neue Regel“ mit mehreren Zielen → EIN Speichern für alle, gleich in der Liste', async () => {
    const { gespeichert } = zeigen(mitZielen());
    fireEvent.click(reiter(/^Bedingungen/));
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel' }));
    expect(within(dialog()).getByText('Neue Regel')).toBeTruthy();
    fireEvent.change(within(dialog()).getByLabelText('Frage 1'), { target: { value: 'f1' } });
    fireEvent.change(within(dialog()).getByLabelText('Antwort 1'), { target: { value: 'Kids' } });
    // Ohne Ziel lässt sich nichts speichern.
    expect(
      within(dialog()).getByRole<HTMLButtonElement>('button', { name: 'Speichern' }).disabled,
    ).toBe(true);
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /Wer holt ab\?/ }));
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /Welche Kids-Gruppe\?/ }));
    expect(
      within(dialog()).getByText(
        'Diese 2 Felder erscheinen nur, wenn „Gruppe“ ist Kids. Pflicht gilt nur, solange sie zu sehen ist.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.regelSpeichern).toHaveBeenCalledTimes(1));
    // Die Ziele in der Reihenfolge des Formulars.
    expect(ff.regelSpeichern).toHaveBeenCalledWith(91, [], [{ id: 'f2' }, { id: 'f3' }], KIDS);
    await waitFor(() => expect(gespeichert).toHaveBeenCalledWith('Regel gespeichert.', true));
    expect(karten()).toHaveLength(1);
    expect(reiter(/^Bedingungen 1$/)).toBeTruthy();
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });

  it('keine Kreise: Ziele nur nach der Quelle, Quellen nur vor allen gewählten Zielen', () => {
    zeigen(mitZielen());
    fireEvent.click(reiter(/^Bedingungen/));
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel' }));
    fireEvent.change(within(dialog()).getByLabelText('Frage 1'), { target: { value: 'f1' } });
    const ziele = () =>
      within(dialog())
        .getAllByRole('checkbox')
        .map((c) => c.closest('label')!.textContent);
    expect(ziele()).toContain('Welche Kids-Gruppe?');
    expect(ziele()).not.toContain('Gruppe'); // nicht auf sich selbst
    // „Wer holt ab?“ gewählt → „Welche Kids-Gruppe?“ (davor) ist Quelle, „Wer holt ab?“ selbst nicht.
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /Wer holt ab\?/ }));
    const quellen = [...within(dialog()).getByLabelText<HTMLSelectElement>('Frage 1').options].map(
      (o) => o.textContent,
    );
    expect(quellen).toContain('Welche Kids-Gruppe?');
    expect(quellen).not.toContain('Wer holt ab?');
    // Quelle „Welche Kids-Gruppe?“ → als Ziel bleibt nur, was danach steht.
    fireEvent.change(within(dialog()).getByLabelText('Frage 1'), { target: { value: 'f2' } });
    expect(ziele()).not.toContain('Welche Kids-Gruppe?');
    expect(ziele()).toContain('Wer holt ab?');
  });

  it('„Bearbeiten“ ändert die Regel für alle Ziele; ein abgewähltes Ziel verliert sie', async () => {
    zeigen(mitZielen(KIDS, KIDS));
    fireEvent.click(reiter(/^Bedingungen/));
    fireEvent.click(screen.getByRole('button', { name: /^Regel bearbeiten/ }));
    expect(within(dialog()).getByText('Regel bearbeiten')).toBeTruthy();
    fireEvent.change(within(dialog()).getByLabelText('Antwort 1'), { target: { value: 'Minis' } });
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /Wer holt ab\?/ }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.regelSpeichern).toHaveBeenCalledTimes(1));
    const MINIS = { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'Minis' }] };
    expect(ff.regelSpeichern).toHaveBeenCalledWith(
      91,
      [{ id: 'f2' }, { id: 'f3' }],
      [{ id: 'f2' }],
      MINIS,
    );
    // Gleich zu sehen: Die Liste hat jetzt nur noch „Welche Kids-Gruppe?“ an dieser Regel.
    expect(karten()[0].textContent).toContain('„Gruppe“ ist Minis');
    expect(karten()[0].textContent).not.toContain('Wer holt ab?');
  });

  it('„Regel entfernen“ nimmt sie von allen Zielen', async () => {
    const { gespeichert } = zeigen(mitZielen(KIDS, KIDS));
    fireEvent.click(reiter(/^Bedingungen/));
    fireEvent.click(screen.getByRole('button', { name: /^Regel bearbeiten/ }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Regel entfernen' }));
    await waitFor(() => expect(ff.regelSpeichern).toHaveBeenCalledTimes(1));
    const beide = [{ id: 'f2' }, { id: 'f3' }];
    expect(ff.regelSpeichern).toHaveBeenCalledWith(91, beide, beide, null);
    await waitFor(() => expect(gespeichert).toHaveBeenCalledWith('Regel entfernt.', true));
    expect(screen.getByText(/Noch keine Bedingungen/)).toBeTruthy();
  });

  it('ein Feld mit anderer Bedingung: das Fenster sagt vorher, dass sie ersetzt wird', () => {
    zeigen(mitZielen(undefined, { ...KIDS, regeln: [{ feld: 'f1', op: 'ist', wert: 'Minis' }] }));
    fireEvent.click(reiter(/^Bedingungen/));
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel' }));
    fireEvent.change(within(dialog()).getByLabelText('Frage 1'), { target: { value: 'f1' } });
    expect(
      within(dialog()).getByRole('checkbox', {
        name: /Wer holt ab\? \(hat schon eine andere Bedingung – wird ersetzt\)/,
      }),
    ).toBeTruthy();
    expect(within(dialog()).getByRole('checkbox', { name: 'Welche Kids-Gruppe?' })).toBeTruthy();
  });

  it('Antwort-Regel: „nur wählbar in“ mit Darstellung, Ziele bleiben', async () => {
    const e = mitZielen();
    e.formular.person.push({
      id: 'f4',
      art: 'eigen',
      typ: 'radio',
      frage: 'Dienst',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: ['Küche', 'Leitung'],
      antwortBed: { Leitung: { ...KIDS, art: 'grau', grund: 'nur für Kids' } },
    });
    zeigen(e);
    fireEvent.click(reiter(/^Bedingungen 1$/));
    expect(karten()[0].textContent).toContain(
      '„Leitung“ nur wählbar in Dienst · sonst ausgegraut („nur für Kids“)',
    );
    fireEvent.click(screen.getByRole('button', { name: /^Regel bearbeiten/ }));
    expect(within(dialog()).queryAllByRole('checkbox')).toHaveLength(0);
    fireEvent.change(within(dialog()).getByLabelText('Darstellung'), { target: { value: 'weg' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.regelSpeichern).toHaveBeenCalledTimes(1));
    const ziel = [{ id: 'f4', antwort: 'Leitung' }];
    expect(ff.regelSpeichern).toHaveBeenCalledWith(91, ziel, ziel, { ...KIDS, art: 'weg' });
  });

  it('eine kaputte Regel steht rot in der Liste', () => {
    zeigen(mitZielen({ ...KIDS, regeln: [{ feld: 'f1', op: 'ist', wert: 'Teens' }] }));
    fireEvent.click(reiter(/^Bedingungen/));
    expect(within(karten()[0]).getByRole('alert').textContent).toContain(
      'Die Antwort „Teens“ gibt es bei „Gruppe“ nicht mehr.',
    );
  });

  it('Reiter wechseln speichert das angefangene Feld zuerst', async () => {
    const { huelle } = zeigen(mitZielen());
    fireEvent.click(huelle('f2'));
    fireEvent.change(screen.getByLabelText('Hilfetext'), { target: { value: 'z. B. Löwen' } });
    fireEvent.click(reiter(/^Bedingungen/));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalledTimes(1));
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({ id: 'f2', hilfe: 'z. B. Löwen' });
  });

  it('Fenster am Feld: teilen sich mehrere Felder die Bedingung, sagt es das', () => {
    const { huelle } = zeigen(mitZielen(KIDS, KIDS));
    fireEvent.click(huelle('f2'));
    fireEvent.click(screen.getByRole('button', { name: 'Bedingung ändern' }));
    expect(
      within(dialog()).getByText(
        'Dieselbe Bedingung haben auch: „Wer holt ab?“. Hier änderst du sie nur für diese Frage; gemeinsam geht es im Reiter „Bedingungen“.',
      ),
    ).toBeTruthy();
  });

  it('eine Regel, deren Quelle hinter dem Ziel steht: erst eine gültige Quelle wählen, dann speichern', () => {
    // Altbestand: „Welche Kids-Gruppe?“ schaut auf „Wer holt ab?“ – das steht dahinter.
    zeigen(mitZielen({ ...KIDS, regeln: [{ feld: 'f3', op: 'ausgefuellt' }] }));
    fireEvent.click(reiter(/^Bedingungen/));
    fireEvent.click(screen.getByRole('button', { name: /^Regel bearbeiten/ }));
    const speichern = () =>
      within(dialog()).getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
    expect(within(dialog()).getByLabelText<HTMLSelectElement>('Frage 1').value).toBe('');
    expect(speichern().disabled).toBe(true);
    fireEvent.change(within(dialog()).getByLabelText('Frage 1'), { target: { value: 'f1' } });
    expect(speichern().disabled).toBe(false);
  });

  it('„Neue Regel“ am Handy (R3): das schwebende Plus statt des grünen Quadrats – am Rechner der grüne Knopf', () => {
    const fo = { anmeldung: [], person: [] };
    const auf = vi.fn();
    const r = render(
      <RegelListe formular={fo} lage={{ wer: 'einzeln' }} darf onBearbeiten={auf} />,
    );
    expect(screen.getByRole('button', { name: 'Neue Regel' }).className).toMatch(
      /(^|[\s_])neu([\s_]|$)/,
    );
    r.unmount();
    try {
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: q.includes('max-width'),
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      render(<RegelListe formular={fo} lage={{ wer: 'einzeln' }} darf onBearbeiten={auf} />);
      const plus = screen.getByRole('button', { name: 'Neue Regel' });
      expect(plus.className).toMatch(/plus/);
      expect(plus.className).not.toMatch(/(^|[\s_])neu([\s_]|$)/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('ohne mögliche Quelle lässt sich keine neue Regel anlegen', () => {
    const fo = { anmeldung: [], person: [] };
    render(<RegelListe formular={fo} lage={{ wer: 'einzeln' }} darf onBearbeiten={vi.fn()} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Neue Regel' }).disabled).toBe(
      true,
    );
  });
});

// ── F2c: Schritte im Baukasten (Entwurf f2-schritte-v1, Ansicht Baukasten; Klick-Runden 7 und 8) ──
describe('Baukasten (F2c): Schritte', () => {
  const KIDS: Bedingung = { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'Kids' }] };
  /**
   * „Gruppe“ (f1), dann Schritt „Kids“ (s2, nur wenn Gruppe „Kids“) mit „Welche Kids-Gruppe?“ (f2, dieselbe
   * Bedingung), dann Schritt „Abschluss“ (s3) ohne Fragen und Schritt „Ende“ (s4): Auf seiner Seite stehen seit A2-3a
   * Preis und Datenschutz (unter dem Kasten) – er ist nicht leer.
   */
  function mitSchritten(ersterSchritt?: string): OeffentlicheEinstellungen {
    const e = einstellungen();
    const feld = (id: string, typ: 'schritt' | 'text', frage: string, bed?: Bedingung) => ({
      id,
      art: 'eigen' as const,
      typ,
      frage,
      hilfe: '',
      zustand: 'freiwillig' as const,
      antworten: [],
      ...(bed ? { bed } : {}),
    });
    e.formular.person.push(
      feld('s2', 'schritt', 'Kids', KIDS),
      feld('f2', 'text', 'Welche Kids-Gruppe?', KIDS),
      feld('s3', 'schritt', 'Abschluss'),
      feld('s4', 'schritt', 'Ende'),
    );
    if (ersterSchritt) e.ersterSchritt = ersterSchritt;
    return e;
  }
  const dialog = () => screen.getByRole('dialog');
  const erster = () => screen.getByLabelText<HTMLInputElement>('Name von Schritt 1');

  it('ohne Schritt kein fester Balken „Schritt 1“', () => {
    zeigen();
    expect(screen.queryByLabelText('Name von Schritt 1')).toBeNull();
  });

  it('Balken: „Schritt 2 · Kids“ mit „Nur wenn …“, ein leerer Schritt sagt es', () => {
    const { huelle } = zeigen(mitSchritten());
    expect(erster().value).toBe('Deine Angaben');
    expect(screen.getByText('steht immer oben')).toBeTruthy();
    const s2 = huelle('s2') as HTMLElement;
    expect(within(s2).getByText('Schritt 2')).toBeTruthy();
    expect(within(s2).getByText('Kids')).toBeTruthy();
    expect(within(s2).getByText('Nur wenn „Gruppe“ ist Kids')).toBeTruthy();
    expect(within(s2).queryByText('Noch keine Fragen in diesem Schritt')).toBeNull();
    const s3 = huelle('s3') as HTMLElement;
    expect(within(s3).getByText('Schritt 3')).toBeTruthy();
    expect(within(s3).getByText('Noch keine Fragen in diesem Schritt')).toBeTruthy();
    expect(
      within(huelle('s4') as HTMLElement).queryByText('Noch keine Fragen in diesem Schritt'),
    ).toBeNull();
  });

  it('Schritt 1 umbenennen speichert `ersterSchritt`; leer gilt nicht, der Standardname wird nicht gespeichert', async () => {
    const { gespeichert } = zeigen(mitSchritten());
    fireEvent.change(erster(), { target: { value: '   ' } });
    fireEvent.blur(erster());
    expect(erster().value).toBe('Deine Angaben');
    expect(ei.aendereEinstellungen).not.toHaveBeenCalled();

    fireEvent.change(erster(), { target: { value: ' Kontakt ' } });
    fireEvent.blur(erster());
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalledTimes(1));
    const aendern = ei.aendereEinstellungen.mock.calls[0][1];
    expect(aendern(neueEinstellungen('kinder')).ersterSchritt).toBe('Kontakt');
    await waitFor(() =>
      expect(gespeichert).toHaveBeenCalledWith('Schritt 1 heißt jetzt „Kontakt“.', true),
    );
  });

  it('zurück auf den Standardnamen: `ersterSchritt` fällt weg', async () => {
    zeigen(mitSchritten('Kontakt'));
    expect(erster().value).toBe('Kontakt');
    fireEvent.change(erster(), { target: { value: 'Deine Angaben' } });
    fireEvent.blur(erster());
    await waitFor(() => expect(ei.aendereEinstellungen).toHaveBeenCalledTimes(1));
    const frisch = { ...neueEinstellungen('kinder'), ersterSchritt: 'Kontakt' };
    expect('ersterSchritt' in ei.aendereEinstellungen.mock.calls[0][1](frisch)).toBe(false);
  });

  it('„Neuer Schritt“ aus der Leiste: Name vorbelegt und Pflicht, ohne Hilfetext, „Schritt 2 · neue Seite“', async () => {
    const { huelle } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Neuer Schritt' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({
      typ: 'schritt',
      frage: 'Neuer Schritt',
    });
    const name = screen.getByLabelText<HTMLInputElement>('Name des Schritts');
    expect(name.value).toBe('Neuer Schritt');
    // So lang wie der Name von Schritt 1 (`ersterSchritt`) – er steht oben im Formular.
    expect(name.maxLength).toBe(60);
    expect(screen.queryByLabelText('Hilfetext')).toBeNull();
    expect(
      within(huelle('f2') as HTMLElement).queryByRole('button', { name: /Pflicht/ }),
    ).toBeNull();
    expect(screen.getByText('Schritt 2 · neue Seite im Formular')).toBeTruthy();
    // Jetzt gibt es einen Schritt – also auch den festen Balken oben.
    expect(erster().value).toBe('Deine Angaben');
    fireEvent.change(name, { target: { value: '' } });
    expect(screen.getByText('Bitte einen Namen für den Schritt eintragen.')).toBeTruthy();
  });

  it('Bedingung am Schritt: das Fenster nennt Schritt „Kids“ und sagt, dass er übersprungen wird', () => {
    const { huelle } = zeigen(mitSchritten());
    fireEvent.click(huelle('s2'));
    fireEvent.click(screen.getByRole('button', { name: 'Bedingung ändern' }));
    expect(within(dialog()).getByText('Bedingung: Schritt „Kids“')).toBeTruthy();
    expect(
      within(dialog()).getByText(
        'Der Schritt „Kids“ erscheint nur, wenn „Gruppe“ ist Kids. Sonst wird er übersprungen – mit allen Fragen darin.',
      ),
    ).toBeTruthy();
    expect(
      within(dialog()).getByText(
        'Dieselbe Bedingung haben auch: „Welche Kids-Gruppe?“. Hier änderst du sie nur für diesen Schritt; gemeinsam geht es im Reiter „Bedingungen“.',
      ),
    ).toBeTruthy();
  });

  it('Regel-Liste und Fenster am Feld nennen den Schritt als Schritt „Kids“', () => {
    const { huelle } = zeigen(mitSchritten());
    fireEvent.click(huelle('f2'));
    fireEvent.click(screen.getByRole('button', { name: 'Bedingung ändern' }));
    expect(
      within(dialog()).getByText(
        'Dieselbe Bedingung haben auch: Schritt „Kids“. Hier änderst du sie nur für diese Frage; gemeinsam geht es im Reiter „Bedingungen“.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Abbrechen' }));
    fireEvent.click(screen.getByRole('button', { name: /^Bedingungen/ }));
    const karte = screen.getAllByRole('listitem').find((li) => li.textContent?.startsWith('wenn'))!;
    expect(karte.textContent).toContain('zeige Schritt „Kids“Welche Kids-Gruppe?');
  });

  it('Verschieben hinter den eigenen Schritt ist gesperrt – der Satz nennt den Schritt', () => {
    const { huelle } = zeigen(mitSchritten());
    fireEvent.click(huelle('f1'));
    fireEvent.click(
      within(huelle('f1') as HTMLElement).getByRole('button', { name: 'Gruppe nach unten' }),
    );
    expect(
      screen.getByText('„Gruppe“ muss vor Schritt „Kids“ bleiben – dort ist sie Bedingung.'),
    ).toBeTruthy();
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
  });

  it('Schritt entfernen: die Meldung nennt ihn Schritt „…“', async () => {
    const { huelle, gespeichert } = zeigen(mitSchritten());
    fireEvent.click(huelle('s3'));
    fireEvent.click(
      within(huelle('s3') as HTMLElement).getByRole('button', { name: 'Abschluss entfernen' }),
    );
    await waitFor(() => expect(ff.feldEntfernen).toHaveBeenCalledWith(91, 's3'));
    await waitFor(() =>
      expect(gespeichert).toHaveBeenCalledWith('Schritt „Abschluss“ entfernt.', true),
    );
  });
});

// ── F3c: freie Antwort im Baukasten (Entwurf f3-freie-antwort-v1, Ansicht Baukasten) ──
describe('Baukasten (F3c): freie Antwort', () => {
  const beschriftung = () =>
    screen.getByLabelText<HTMLInputElement>('Beschriftung der freien Antwort');
  const textfeld = () => screen.getByLabelText<HTMLSelectElement>('Textfeld der freien Antwort');
  /** „Gruppe“ (f1) mit freier Antwort „Sonstiges“; „Welche?“ (f2) nur, wenn Gruppe „Sonstiges“. */
  function mitFrei(): OeffentlicheEinstellungen {
    const e = einstellungen();
    e.formular.person.find((f) => f.id === 'f1')!.frei = { name: 'Sonstiges', textfeld: 'auf' };
    e.formular.person.push({
      id: 'f2',
      art: 'eigen',
      typ: 'text',
      frage: 'Welche?',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      bed: { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'Sonstiges' }] },
    });
    return e;
  }

  it('„+ Freie Antwort“: vorbelegt „Sonstiges“ und zum Überschreiben markiert; gespeichert beim Verlassen', async () => {
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: '+ Freie Antwort' }));
    expect(beschriftung().value).toBe('Sonstiges');
    expect(document.activeElement).toBe(beschriftung());
    expect(textfeld().value).toBe('auf');
    expect(screen.queryByRole('button', { name: '+ Freie Antwort' })).toBeNull();
    fireEvent.click(huelle('allergy'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({
      id: 'f1',
      frei: { name: 'Sonstiges', textfeld: 'auf' },
    });
  });

  it('Textfeld wählen: der Satz daneben sagt, was gilt – auch zur Pflicht', () => {
    const { huelle } = zeigen(mitFrei());
    fireEvent.click(huelle('f1'));
    expect(screen.getByText('Der Text ist freiwillig (die Frage ist freiwillig).')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Pflicht/ }));
    expect(
      screen.getByText('Gewählt → der Text ist Pflicht (die Frage ist Pflicht).'),
    ).toBeTruthy();
    fireEvent.change(textfeld(), { target: { value: 'ohne' } });
    expect(screen.getByText('Nur eine Antwort am Ende, ohne Eingabe.')).toBeTruthy();
  });

  it('✕ entfernt die freie Antwort – der Link ist wieder da', async () => {
    const { huelle } = zeigen(mitFrei());
    fireEvent.click(huelle('f1'));
    fireEvent.click(screen.getByRole('button', { name: 'Freie Antwort entfernen' }));
    expect(screen.queryByLabelText('Beschriftung der freien Antwort')).toBeNull();
    expect(screen.getByRole('button', { name: '+ Freie Antwort' })).toBeTruthy();
    fireEvent.click(huelle('allergy'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).not.toHaveProperty('frei');
  });

  it('nur bei eigenen Auswahlfragen – nicht bei Text oder einem empfohlenen Baustein', () => {
    const e = mitFrei();
    e.formular.person.find((f) => f.id === 'foto')!.zustand = 'freiwillig';
    const { huelle } = zeigen(e);
    fireEvent.click(huelle('f2'));
    expect(screen.queryByRole('button', { name: '+ Freie Antwort' })).toBeNull();
    fireEvent.click(huelle('foto'));
    expect(screen.queryByRole('button', { name: '+ Freie Antwort' })).toBeNull();
  });

  it('eigene Ja-/Nein-Frage: auch dort „+ Freie Antwort“ (Klick-Runde 9)', () => {
    const e = einstellungen();
    e.formular.person.push({
      id: 'f3',
      art: 'eigen',
      typ: 'janein',
      frage: 'Getauft?',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
    });
    const { huelle } = zeigen(e);
    fireEvent.click(huelle('f3'));
    fireEvent.click(screen.getByRole('button', { name: '+ Freie Antwort' }));
    expect(beschriftung().value).toBe('Sonstiges');
  });

  it('Beschriftung wie eine feste Antwort: die Meldung steht am Feld', () => {
    const { huelle } = zeigen(mitFrei());
    fireEvent.click(huelle('f1'));
    fireEvent.change(beschriftung(), { target: { value: 'Kids' } });
    expect(
      screen.getByText(
        '„Kids“ gibt es schon als Antwort – die freie Antwort braucht eine eigene Beschriftung.',
      ),
    ).toBeTruthy();
  });

  it('Fragetyp zu „Kurzer Text“: die freie Antwort fällt weg', async () => {
    const { huelle } = zeigen(mitFrei());
    fireEvent.click(huelle('f1'));
    fireEvent.change(screen.getByLabelText('Fragetyp'), { target: { value: 'text' } });
    await waitFor(() => expect(ff.feldTypAendern).toHaveBeenCalled());
    expect(ff.feldTypAendern.mock.calls[0][1]).not.toHaveProperty('frei');
  });

  it('umbenannt: die Bedingung, die darauf schaut, zieht im Baukasten gleich mit', () => {
    const { huelle } = zeigen(mitFrei());
    fireEvent.click(huelle('f1'));
    fireEvent.change(beschriftung(), { target: { value: 'Andere' } });
    fireEvent.click(huelle('allergy'));
    expect(
      within(huelle('f2') as HTMLElement).getByText('Nur wenn „Gruppe“ ist Andere'),
    ).toBeTruthy();
  });

  it('schon gewählt: kein Hinweis „ausgeblendet“ für die freie Antwort selbst', async () => {
    ff.ctFelderLesen.mockResolvedValue(
      new Map([
        [
          501,
          {
            id: 501,
            name: 'Gruppe',
            options: [
              { id: 11, name: 'Minis' },
              { id: 12, name: 'Kids' },
              { id: 13, name: 'Sonstiges' },
            ],
          },
        ],
      ]),
    );
    ff.antwortenZaehlen.mockResolvedValue(
      new Map([[501, { gesamt: 1, jeOption: new Map([['13', 1]]) }]]),
    );
    const { huelle } = zeigen(mitFrei());
    fireEvent.click(huelle('f1'));
    await screen.findByText(/hier schon geantwortet/);
    expect(screen.queryByText(/hat schon jemand gewählt/)).toBeNull();
  });
});

// ── F5b: Links im Hinweistext (Entwurf f5b-links-v1, Variante A) ──
describe('Baukasten (F5b): Links im Hinweistext', () => {
  function mitHinweis(hilfe = 'Bitte lies die Anmeldebedingungen.'): OeffentlicheEinstellungen {
    const e = einstellungen();
    e.formular.person.push({
      id: 'h1',
      art: 'eigen',
      typ: 'info',
      frage: 'Wichtig',
      hilfe,
      zustand: 'freiwillig',
      antworten: [],
    });
    return e;
  }
  const feld = () => screen.getByLabelText<HTMLTextAreaElement>('Hinweistext');
  const linkKnopf = () => screen.getByRole('button', { name: 'Link' });
  /** Wie eine Markierung mit der Maus: Auswahl setzen, Maustaste loslassen. */
  const markieren = (wort: string) => {
    const i = feld().value.indexOf(wort);
    feld().setSelectionRange(i, i + wort.length);
    fireEvent.mouseUp(feld());
  };
  const dialog = () => screen.getByRole('dialog');

  it('Link: erst markieren, dann „Link“ – nur https; gespeichert als [Text](https://…)', async () => {
    const { huelle } = zeigen(mitHinweis());
    fireEvent.click(huelle('h1'));
    expect(linkKnopf()).toHaveProperty('disabled', true);
    markieren('Anmeldebedingungen');
    expect(linkKnopf()).toHaveProperty('disabled', false);
    fireEvent.click(linkKnopf());
    expect(within(dialog()).getByLabelText<HTMLInputElement>('Angezeigter Text').value).toBe(
      'Anmeldebedingungen',
    );
    fireEvent.change(within(dialog()).getByLabelText('Adresse'), {
      target: { value: 'http://unsicher.de' },
    });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Übernehmen' }));
    expect(within(dialog()).getByRole('alert').textContent).toMatch(/https:\/\//);
    fireEvent.change(within(dialog()).getByLabelText('Adresse'), {
      target: { value: 'https://ac-zeltlager.de/b' },
    });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Übernehmen' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(feld().value).toBe('Bitte lies die [Anmeldebedingungen](https://ac-zeltlager.de/b).');
    fireEvent.click(huelle('allergy'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][2]).toMatchObject({
      id: 'h1',
      hilfe: 'Bitte lies die [Anmeldebedingungen](https://ac-zeltlager.de/b).',
    });
  });

  it('die Liste: „ändern“ öffnet das Fenster mit dem Link, „entfernen“ lässt den Text stehen', () => {
    const { huelle } = zeigen(mitHinweis('Siehe [hier](https://a.de) bitte.'));
    fireEvent.click(huelle('h1'));
    fireEvent.click(screen.getByRole('button', { name: 'ändern' }));
    expect(within(dialog()).getByLabelText<HTMLInputElement>('Adresse').value).toBe('https://a.de');
    fireEvent.change(within(dialog()).getByLabelText('Adresse'), {
      target: { value: 'https://b.de' },
    });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Übernehmen' }));
    expect(feld().value).toBe('Siehe [hier](https://b.de) bitte.');
    fireEvent.click(screen.getByRole('button', { name: 'entfernen' }));
    expect(feld().value).toBe('Siehe hier bitte.');
    expect(screen.queryByText('Links in diesem Hinweis')).toBeNull();
  });

  it('„Link entfernen“ im Fenster eines vorhandenen Links', () => {
    const { huelle } = zeigen(mitHinweis('Siehe [hier](https://a.de) bitte.'));
    fireEvent.click(huelle('h1'));
    fireEvent.click(screen.getByRole('button', { name: 'ändern' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Link entfernen' }));
    expect(feld().value).toBe('Siehe hier bitte.');
  });

  it('Hilfetexte unter Fragen bleiben ohne Link-Knopf', () => {
    const { huelle } = zeigen(mitHinweis());
    fireEvent.click(huelle('f1'));
    expect(screen.getByLabelText('Hilfetext')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Link' })).toBeNull();
  });
});

// ── F6a: Liste mit Zeilen im Baukasten (Entwurf `f6-liste-v1`) ──
describe('Baukasten (F6a): Liste mit Zeilen', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('in der Entwicklung: Kachel antippen → Liste mit „Was“ und „Anzahl“, Spalten im Feld bearbeitbar', async () => {
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Liste mit Zeilen' }));
    expect(await screen.findByLabelText('Name der Spalte 1')).toHaveProperty('value', 'Was');
    expect(screen.getByLabelText('Art der Spalte 2')).toHaveProperty('value', 'zahl');
    expect(screen.getByLabelText('Höchstzahl Zeilen')).toHaveProperty('value', '10');
    expect(screen.getByText('Vorschau – so sieht es im Formular aus:')).toBeTruthy();
  });

  it('gebaute Erweiterung (Test-ZIP, Release): Kachel und Fragetyp „Liste mit Zeilen“ sind da (F6b)', async () => {
    vi.stubEnv('DEV', false);
    const { huelle } = zeigen();
    expect(screen.getByRole('button', { name: 'Liste mit Zeilen' })).toBeTruthy();
    fireEvent.click(huelle('f1'));
    const typ = await screen.findByLabelText('Fragetyp');
    const werte = [...typ.querySelectorAll('option')].map((o) => o.getAttribute('value'));
    expect(werte).toContain('liste');
  });

  it('Hinweis, wenn eine volle Liste nicht in ChurchTools passen könnte (F6b, E52) – erst bei 5 Texten × 50', async () => {
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Liste mit Zeilen' }));
    await screen.findByLabelText('Name der Spalte 1');
    const hinweis = () => screen.queryByText(/passen mit längeren Einträgen nicht in ChurchTools/);
    fireEvent.change(screen.getByLabelText('Höchstzahl Zeilen'), { target: { value: '50' } });
    expect(hinweis()).toBeNull();
    for (let i = 0; i < 3; i++)
      fireEvent.click(screen.getByRole('button', { name: '+ Spalte hinzufügen' }));
    fireEvent.change(screen.getByLabelText('Art der Spalte 2'), { target: { value: 'text' } });
    expect(hinweis()).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Höchstzahl Zeilen'), { target: { value: '20' } });
    expect(hinweis()).toBeNull();
  });

  it('Fragetyp → Liste bekommt Spalten, zurück zu Text fallen sie weg', async () => {
    ff.feldTypAendern.mockResolvedValue({} as never);
    const { huelle } = zeigen();
    fireEvent.click(huelle('f1'));
    fireEvent.change(await screen.findByLabelText('Fragetyp'), { target: { value: 'liste' } });
    await waitFor(() => expect(ff.feldTypAendern).toHaveBeenCalledTimes(1));
    expect(ff.feldTypAendern.mock.calls[0][1]).toMatchObject({
      typ: 'liste',
      antworten: [],
      liste: { spalten: [{ name: 'Was' }, { name: 'Anzahl' }], max: 10 },
    });
    fireEvent.change(screen.getByLabelText('Fragetyp'), { target: { value: 'text' } });
    await waitFor(() => expect(ff.feldTypAendern).toHaveBeenCalledTimes(2));
    expect(ff.feldTypAendern.mock.calls[1][1].liste).toBeUndefined();
  });

  it('Summe nur an einer Spalte, Spalte dazu bis 5, gespeichert nach der Pause mit den Spalten', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Liste mit Zeilen' }));
    await screen.findByLabelText('Name der Spalte 1');
    // Spalte 1 wird Zahl → zwei Zahl-Spalten; die Summe springt von einer zur anderen.
    fireEvent.change(screen.getByLabelText('Art der Spalte 1'), { target: { value: 'zahl' } });
    const summen = () => screen.getAllByLabelText<HTMLInputElement>('Summe zeigen');
    fireEvent.click(summen()[0]);
    fireEvent.click(summen()[1]);
    expect(summen().map((x) => x.checked)).toEqual([false, true]);
    for (let i = 0; i < 3; i++)
      fireEvent.click(screen.getByRole('button', { name: '+ Spalte hinzufügen' }));
    expect(screen.getByRole('button', { name: 'höchstens 5 Spalten' })).toHaveProperty(
      'disabled',
      true,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_FELD_MS);
    });
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const feld = ff.feldSpeichern.mock.calls.at(-1)![2];
    expect(feld.typ).toBe('liste');
    expect(feld.liste!.spalten.map((s) => [s.name, s.art, !!s.summe])).toEqual([
      ['Was', 'zahl', false],
      ['Anzahl', 'zahl', true],
      // Neue Spalten heißen verschieden – sonst hielte „zwei Spalten heißen gleich“ das Speichern auf.
      ['Neue Spalte', 'text', false],
      ['Neue Spalte 2', 'text', false],
      ['Neue Spalte 3', 'text', false],
    ]);
    // Neue Spalten haben eigene Kennungen (Daten in ChurchTools hängen daran).
    expect(new Set(feld.liste!.spalten.map((s) => s.id)).size).toBe(5);
  });

  it('kaputte Einstellung (zwei gleiche Spaltennamen) → Hinweis am Feld, nichts gespeichert', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Liste mit Zeilen' }));
    fireEvent.change(await screen.findByLabelText('Name der Spalte 2'), {
      target: { value: 'was' },
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Zwei Spalten heißen „was“/);
    ff.feldSpeichern.mockClear();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_FELD_MS);
    });
    expect(ff.feldSpeichern).not.toHaveBeenCalled();
  });
});

describe('Baukasten (G2): eine Person – alle Felder frei mischen', () => {
  function eine() {
    const e = einstellungen();
    e.wer = 'einzeln';
    return e;
  }
  const reihenfolge = (container: HTMLElement) =>
    [...container.querySelectorAll('[data-feld]')].map((x) => x.getAttribute('data-feld'));

  it('Anmeldungsfrage zwischen Personenfragen ziehen: steht dort, bleibt „einmal je Anmeldung“', async () => {
    const { huelle, container } = zeigen(eine());
    const y = lage(container);
    fireEvent.dragStart(huelle('note'), { dataTransfer: dt() });
    mitY('dragOver', huelle('allergy'), y('allergy', 'oben'));
    expect(screen.queryByText(/^Nicht hier/)).toBeNull();
    mitY('drop', huelle('allergy'), y('allergy', 'oben'));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalled());
    expect(ff.feldEinordnen.mock.calls[0]).toEqual([91, 'note', 'anmeldung', 'allergy']);
    const r = reihenfolge(container);
    expect(r.indexOf('note')).toBe(r.indexOf('allergy') - 1);
    expect(huelle('note').getAttribute('data-bereich')).toBe('anmeldung');
  });

  it('„Geburtsdatum“ aus der Leiste zwischen Kontaktfragen ziehen – auch wenn es noch nie im Formular stand', async () => {
    const e = eine();
    e.formular.person = e.formular.person.filter((f) => f.id !== 'birth');
    const { huelle, container } = zeigen(e);
    const y = lage(container);
    fireEvent.dragStart(screen.getByRole('button', { name: 'Geburtsdatum' }), {
      dataTransfer: dt(),
    });
    mitY('dragOver', huelle('tel'), y('tel', 'oben'));
    mitY('drop', huelle('tel'), y('tel', 'oben'));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, feld, , vorId] = ff.feldSpeichern.mock.calls[0];
    expect([bereich, feld.id, vorId]).toEqual(['person', 'birth', 'tel']);
    const r = reihenfolge(container);
    expect(r.indexOf('birth')).toBe(r.indexOf('tel') - 1);
  });

  it('Antippen setzt unter das gewählte Feld, auch in den Personenfragen', async () => {
    const { huelle, container } = zeigen(eine());
    fireEvent.click(huelle('birth'));
    fireEvent.click(screen.getByRole('button', { name: 'Zahl' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    const [, bereich, feld] = ff.feldSpeichern.mock.calls.at(-1)!;
    expect(bereich).toBe('anmeldung');
    const r = reihenfolge(container);
    expect(r.indexOf(feld.id)).toBe(r.indexOf('birth') + 1);
  });

  it('Pfeile gehen über die frühere Grenze; nur ganz oben und ganz unten ist Schluss', async () => {
    const { huelle, container } = zeigen(eine());
    const davor = reihenfolge(container);
    const i = davor.indexOf('birth');
    fireEvent.click(huelle('birth'));
    fireEvent.click(screen.getByRole('button', { name: /nach oben/i }));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalled());
    expect(reihenfolge(container).indexOf('birth')).toBe(i - 1);
    expect(screen.queryByText(/^Nicht hier/)).toBeNull();
  });

  it('Personenfrage zwischen Kontaktfragen ziehen: gespeichert wird sie weiter als Personenfrage', async () => {
    const { huelle, container } = zeigen(eine());
    const y = lage(container);
    fireEvent.dragStart(huelle('f1'), { dataTransfer: dt() });
    mitY('drop', huelle('tel'), y('tel', 'oben'));
    await waitFor(() => expect(ff.feldEinordnen).toHaveBeenCalled());
    expect(ff.feldEinordnen.mock.calls[0]).toEqual([91, 'f1', 'person', 'tel']);
  });

  it('eine Quelle lässt sich nicht hinter ihre Bedingung ziehen – der Grund steht da', () => {
    const e = eine();
    const allergy = e.formular.person.find((f) => f.id === 'allergy')!;
    allergy.bed = { modus: 'eine', regeln: [{ feld: 'tel', op: 'ausgefuellt' }] };
    const { huelle, container } = zeigen(e);
    const y = lage(container);
    const vorher = reihenfolge(container);
    fireEvent.dragStart(huelle('tel'), { dataTransfer: dt() });
    mitY('drop', huelle('allergy'), y('allergy', 'unten'));
    expect(screen.getByText(/„Telefon“ muss vor .* bleiben/)).toBeTruthy();
    expect(ff.feldEinordnen).not.toHaveBeenCalled();
    expect(reihenfolge(container)).toEqual(vorher);
  });

  it('eine Bedingung auf „Allergien“ macht die eigene Frage zur Personenfrage – Zwischenstand und Speichern gleich, die Stelle bleibt', async () => {
    const e = eine();
    e.formular.anmeldung.push({
      ...e.formular.person.find((f) => f.id === 'f1')!,
      id: 'f9',
      typ: 'text',
      frage: 'Welche genau?',
      antworten: [],
    });
    // Hinter den Personenfragen, vor Preis und Datenschutz.
    for (const f of e.formular.anmeldung)
      if (['price', 'priv', 'f9'].includes(f.id)) f.unterKasten = true;
    const { huelle, container } = zeigen(e);
    const vorher = reihenfolge(container);
    expect(huelle('f9').getAttribute('data-bereich')).toBe('anmeldung');
    fireEvent.click(huelle('f9'));
    fireEvent.click(screen.getByRole('button', { name: 'Nur zeigen, wenn …' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Frage 1'), { target: { value: 'allergy' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    expect(ff.feldSpeichern.mock.calls[0][1]).toBe('person');
    expect(huelle('f9').getAttribute('data-bereich')).toBe('person');
    expect(reihenfolge(container)).toEqual(vorher);
  });

  it('mit Kasten: eine Personenfrage über den Block gezogen nennt denselben Grund wie der Pfeil', () => {
    const { huelle, container } = zeigen();
    const y = lage(container);
    fireEvent.dragStart(huelle('birth'), { dataTransfer: dt() });
    mitY('dragOver', huelle('tel'), y('tel', 'oben'));
    expect(screen.getByText(/wird für jedes Kind gefragt/)).toBeTruthy();
  });
});

describe('Baukasten: Anrede / Geschlecht', () => {
  function mitAnrede(frage = 'Anrede') {
    const e = einstellungen();
    e.formular.person.push({ ...EMPFOHLEN.find((x) => x.id === 'anrede')!.feld, frage });
    return e;
  }

  async function umstellen(frage?: string) {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { huelle } = zeigen(mitAnrede(frage));
    fireEvent.click(huelle('anrede'));
    const wahl = screen.getByRole('group', { name: 'Antworten' });
    fireEvent.click(within(wahl).getByRole('button', { name: 'weiblich / männlich' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAUSE_FELD_MS);
    });
    expect(within(huelle('anrede') as HTMLElement).getByText(/weiblich · männlich/)).toBeTruthy();
    await waitFor(() => expect(ff.feldSpeichern).toHaveBeenCalled());
    return ff.feldSpeichern.mock.calls.at(-1)!;
  }

  it('„weiblich / männlich“ wählen: Frage zieht mit, beides wird gespeichert', async () => {
    const aufruf = await umstellen();
    expect(aufruf).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ typ: 'anrede', worte: 'geschlecht', frage: 'Geschlecht' }),
      ]),
    );
  });

  it('eine selbst geschriebene Frage bleibt', async () => {
    const aufruf = await umstellen('Junge oder Mädchen?');
    expect(aufruf).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ worte: 'geschlecht', frage: 'Junge oder Mädchen?' }),
      ]),
    );
  });
});

describe('Leitung bestätigt jede Anmeldung (H3)', () => {
  const baukasten = (an: boolean) =>
    render(
      <Baukasten
        id={91}
        name="Kindertag"
        gemeinde="ECG Donrath"
        einstellungen={einstellungen()}
        bildUrl={null}
        anfragen={{ an, haelt: true }}
        darf
        anmeldungen={0}
        heute="2026-10-13"
        onZurueck={() => {}}
        onGespeichert={() => {}}
      />,
    );
  it('die Vorschau zeigt „Anfrage abschicken“ – ohne bleibt der Knopf, wie er ist', () => {
    baukasten(true);
    fireEvent.click(screen.getByRole('button', { name: /Vorschau/ }));
    expect(screen.getByRole('button', { name: 'Anfrage abschicken' })).toBeTruthy();
    expect(screen.getByText('So geht es weiter')).toBeTruthy();
    cleanup();
    baukasten(false);
    fireEvent.click(screen.getByRole('button', { name: /Vorschau/ }));
    expect(screen.queryByRole('button', { name: 'Anfrage abschicken' })).toBeNull();
  });
});

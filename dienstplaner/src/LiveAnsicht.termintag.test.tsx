// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ablaufZeileAus } from '@shared/ct/ablaufZeile';
import {
  liveListe,
  kontoText,
  liveStandAus,
  type Betriebsart,
  type LiveGrund,
  type LiveStand,
} from '@shared/ct/liveAgenda';
import { termintagBeginn, wechselAus, zusammenfuehren, type Wechsel } from '@shared/ct/liveVerlauf';
import type { CtAgendaItem } from '@shared/ct/typen';
import type { VerlaufLesen, VerlaufSchreiben } from '@shared/dienstplan/liveVerlaufSpeicher';
import { LiveAnsicht } from './LiveAnsicht';

/**
 * **Start nur am Termintag, Zurücksetzen, Hinweis bei altem Start** (Alwin 03.12.2026, nach dem 29.11.): Der Termin ist am
 * So 07.03.2027 (Ortszeit Berlin, also ab Sa 23:00 UTC). ChurchTools und der Speicher sind nachgebaut, die Wechsel entstehen aus den
 * Erzeugern (`wechselAus`, `liveStandAus`, `liveListe`, `termintagBeginn`). **Fake-Timer und feste Uhr** – `Date.now()` bestimmt, ob
 * schon Termintag ist.
 */
const T = 216;
const ISO = (t: number) => new Date(t).toISOString();
const T0 = Date.parse('2027-03-07T09:00:00Z');
const AB = termintagBeginn('2027-03-07', 'Europe/Berlin');
const MIN = 60_000;
const DONNERSTAG = Date.parse('2027-03-04T19:18:54Z'); // 20:18 Ortszeit

const TITEL = ['Begrüßung', 'Lobpreis', 'Predigt', 'Ansagen', 'Segen'];
const ITEMS: CtAgendaItem[] = TITEL.map((titel, i) => ({
  id: 100 + i,
  title: titel,
  type: 'text',
  duration: 300,
  startTimes: { [String(T)]: ISO(T0 + i * 5 * MIN) },
}));
const ZEILEN = ITEMS.map((i) => ablaufZeileAus(i, T, 'Europe/Berlin'));
const LISTE = liveListe(ITEMS, T);

function stand(stelle: number | null, seit: number | null, zusatz = 0): LiveStand {
  return liveStandAus({
    pos_id: stelle === null ? null : String(stelle),
    switchdate: seit === null ? null : ISO(seit),
    addseconds: String(zusatz),
    category_id: '2',
    currentTime: Date.now(),
  }) as LiveStand;
}

function zeige(
  start: { stelle: number | null; seit: number | null },
  o: {
    steuern?: boolean;
    verlauf?: Wechsel[];
    schreibeFehler?: LiveGrund;
    betriebsart?: Betriebsart;
    /** Plan-Dauer des Lobpreis (Sekunden), statt der 5 Minuten. */
    lobpreisSek?: number;
  } = {},
) {
  const items = ITEMS.map((i) =>
    i.id === 101 ? { ...i, duration: o.lobpreisSek ?? i.duration } : i,
  );
  const ct = { ...start, zusatz: 0 };
  const lesen = vi.fn(() =>
    Promise.resolve({ ok: true, stand: stand(ct.stelle, ct.seit, ct.zusatz) } as const),
  );
  const schreiben = vi.fn((_t: number, _a: number, ziel: { stelle: number; zusatzSek: number }) => {
    if (o.schreibeFehler) return Promise.resolve({ ok: false, grund: o.schreibeFehler } as const);
    if (ziel.stelle !== ct.stelle) ct.seit = Date.now();
    ct.stelle = ziel.stelle;
    ct.zusatz = ziel.zusatzSek;
    return Promise.resolve({ ok: true, stand: stand(ct.stelle, ct.seit, ct.zusatz) } as const);
  });
  const speicher = { wechsel: [...(o.verlauf ?? [])] };
  const verlaufLesen = vi.fn(
    (): Promise<VerlaufLesen> =>
      Promise.resolve({
        ok: true,
        wechsel: [...speicher.wechsel],
        ausnahmen: [],
        korrekturen: [],
        vorhanden: speicher.wechsel.length > 0,
      }),
  );
  const verlaufSchreiben = vi.fn(
    (_t: number, neue: readonly Wechsel[]): Promise<VerlaufSchreiben> => {
      speicher.wechsel = zusammenfuehren(speicher.wechsel, neue);
      return Promise.resolve({
        ok: true,
        wechsel: [...speicher.wechsel],
        ausnahmen: [],
        korrekturen: [],
      });
    },
  );
  render(
    <LiveAnsicht
      titel="Gottesdienst"
      tag="2027-03-07"
      beginn="10:00"
      terminId={T}
      agendaId={126}
      items={items}
      zeilen={ZEILEN}
      infoGruppen={[]}
      zeitzone="Europe/Berlin"
      onSchliessen={() => {}}
      steuern={o.steuern ?? true}
      lesen={lesen}
      schreiben={schreiben}
      ablaufLesen={() => Promise.resolve({ id: 126, items })}
      betriebsartLesen={() =>
        Promise.resolve({
          betriebsart: o.betriebsart ?? 'klicken',
          leitungSteuert: true,
          gespeichert: null,
          unlesbar: false,
          fehler: null,
        })
      }
      verlaufLesen={verlaufLesen}
      verlaufSchreiben={verlaufSchreiben}
    />,
  );
  return { ct, schreiben, speicher };
}

const fertig = () => act(() => vi.advanceTimersByTimeAsync(0));
const knopf = (name: string) => screen.getByRole('button', { name });
const leiste = () => screen.queryByRole('group', { name: 'Live-Agenda steuern' });
const hinweisAltStart = () => screen.queryByText(/Live läuft seit/);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0 - 60 * MIN);
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('„Starten“ erst am Termintag', () => {
  it('vor 0:00 des Termintags: kein Knopf, statt dessen „Starten ab So, 07.03.“', async () => {
    vi.setSystemTime(AB - MIN);
    zeige({ stelle: null, seit: null });
    await fertig();
    expect(screen.queryByRole('button', { name: 'Live-Agenda starten' })).toBeNull();
    expect(screen.getByText('Starten ab So, 07.03.')).toBeTruthy();
    // Der Satz unter „Jetzt“ fordert nicht zum Drücken eines Knopfs auf, den es noch nicht gibt.
    expect(screen.queryByText(/drück „Starten“/)).toBeNull();
    expect(screen.getByText(/„Starten“ gibt es ab So, 07\.03\./)).toBeTruthy();
  });

  it('ab 0:00 des Termintags gibt es „Starten“, der Satz verschwindet – auch genau um 0:00', async () => {
    vi.setSystemTime(AB);
    const { schreiben } = zeige({ stelle: null, seit: null });
    await fertig();
    expect(screen.queryByText(/Starten ab/)).toBeNull();
    fireEvent.click(knopf('Live-Agenda starten'));
    await fertig();
    expect(schreiben).toHaveBeenCalledWith(T, 126, { stelle: 1, zusatzSek: 0 });
  });

  it('die Uhr läuft weiter: Wird es 0:00, erscheint „Starten“ von selbst', async () => {
    vi.setSystemTime(AB - 5_000);
    zeige({ stelle: null, seit: null });
    await fertig();
    expect(screen.queryByRole('button', { name: 'Live-Agenda starten' })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.getByRole('button', { name: 'Live-Agenda starten' })).toBeTruthy();
  });

  it('auch in der Betriebsart „bis Beginn“ (dort stehen Zurück/Weiter) gibt es vorher kein Weiter', async () => {
    vi.setSystemTime(AB - MIN);
    zeige({ stelle: null, seit: null }, { betriebsart: 'bis-beginn' });
    await fertig();
    expect(screen.getByText('Starten ab So, 07.03.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zum nächsten Punkt' })).toBeNull();
  });

  it('läuft Live schon (in CT gestartet), sperrt nichts – Zurück/Weiter bleiben', async () => {
    vi.setSystemTime(AB - MIN);
    zeige({ stelle: 2, seit: AB - 5 * MIN });
    await fertig();
    expect(screen.queryByText(/Starten ab/)).toBeNull();
    expect(knopf('Zum nächsten Punkt')).toBeTruthy();
  });

  it('ohne Steuer-Recht gibt es weder Knopf noch Satz', async () => {
    vi.setSystemTime(AB - MIN);
    zeige({ stelle: null, seit: null }, { steuern: false });
    await fertig();
    expect(leiste()).toBeNull();
    expect(screen.queryByText(/Starten ab/)).toBeNull();
  });
});

describe('Hinweis bei altem Start', () => {
  const alt = { stelle: 3, seit: DONNERSTAG };

  it('Live läuft in CT seit vor dem Termintag: Hinweis mit Tag und Uhrzeit (Ortszeit) und „zurücksetzen?“', async () => {
    vi.setSystemTime(T0);
    zeige(alt);
    await fertig();
    expect(hinweisAltStart()?.textContent).toBe('Live läuft seit Do, 04.03. 20:18 – zurücksetzen?');
    expect(screen.getByRole('button', { name: 'zurücksetzen?' })).toBeTruthy();
  });

  it('ohne Steuer-Recht nur der Satz, ohne Knopf', async () => {
    vi.setSystemTime(T0);
    zeige(alt, { steuern: false });
    await fertig();
    expect(hinweisAltStart()?.textContent).toBe('Live läuft seit Do, 04.03. 20:18.');
    expect(screen.queryByRole('button', { name: 'zurücksetzen?' })).toBeNull();
  });

  it('kein Hinweis, wenn der Start am Termintag war – auch nicht kurz nach 0:00', async () => {
    vi.setSystemTime(T0);
    zeige({ stelle: 3, seit: AB });
    await fertig();
    expect(hinweisAltStart()).toBeNull();
  });

  it('kein Hinweis, wenn nichts läuft (Stelle 0 oder nie gestartet)', async () => {
    vi.setSystemTime(T0);
    zeige({ stelle: 0, seit: DONNERSTAG });
    await fertig();
    expect(hinweisAltStart()).toBeNull();
  });

  // Alwin, 07.12.2026: Die hohe Zahl im Zeitkonto bleibt stehen, aber mit dem Grund darunter.
  const grund = () => screen.getByLabelText('Zeitkonto').querySelector('small');

  it('Zeitkonto nennt den Grund für die hohe Zahl – auch ohne Steuer-Recht', async () => {
    vi.setSystemTime(T0);
    zeige(alt, { steuern: false });
    await fertig();
    expect(grund()?.textContent).toBe(
      'Zählt seit dem Start am Do, 04.03. 20:18 – Live wurde vor dem Termintag gestartet.',
    );
  });

  it('alter Start: die lange Restzeit im Ring bekommt die kleinste Schrift (Fund 07.12.2026)', async () => {
    vi.setSystemTime(T0);
    zeige(alt, { steuern: false });
    await fertig();
    const zahl = screen.getByLabelText('Restzeit').querySelector('b');
    expect(zahl?.textContent?.length).toBeGreaterThan(7);
    expect(zahl?.getAttribute('data-laenge')).toBe('sehr-lang');
  });

  it('Start am Termintag: Zeitkonto ohne Grund', async () => {
    vi.setSystemTime(T0);
    zeige({ stelle: 3, seit: AB });
    await fertig();
    expect(screen.getByLabelText('Zeitkonto')).toBeTruthy();
    expect(grund()).toBeNull();
  });
});

describe('Zurücksetzen', () => {
  const alt = { stelle: 3, seit: DONNERSTAG };
  const dialog = () => screen.getByRole('alertdialog');

  it('das ⋯-Menü bietet „Zurücksetzen“ nur mit Steuer-Recht und nur, wenn Live läuft', async () => {
    vi.setSystemTime(T0);
    zeige({ stelle: 3, seit: T0 - 5 * MIN });
    await fertig();
    fireEvent.click(knopf('Mehr – Live'));
    expect(screen.getByRole('menuitem', { name: 'Zurücksetzen' })).toBeTruthy();
    cleanup();
    zeige({ stelle: 3, seit: T0 - 5 * MIN }, { steuern: false });
    await fertig();
    expect(screen.queryByRole('button', { name: 'Mehr – Live' })).toBeNull();
    cleanup();
    zeige({ stelle: 0, seit: T0 - 5 * MIN });
    await fertig();
    expect(screen.queryByRole('button', { name: 'Mehr – Live' })).toBeNull();
  });

  it('fragt nach: Abbrechen schreibt nichts, weder in ChurchTools noch in den Verlauf', async () => {
    vi.setSystemTime(T0);
    const { schreiben, speicher } = zeige(alt);
    await fertig();
    fireEvent.click(knopf('zurücksetzen?'));
    expect(within(dialog()).getByText('Live zurücksetzen?')).toBeTruthy();
    expect(dialog().textContent).toContain('nicht gestartet');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Abbrechen' }));
    await fertig();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(schreiben).not.toHaveBeenCalled();
    expect(speicher.wechsel).toEqual([]);
    expect(hinweisAltStart()).toBeTruthy();
  });

  it('bestätigt (Hinweis): CT bekommt Stelle 0 und Zusatzzeit 0, der Verlauf einen Wechsel mit reset – Ansicht und Hinweis stehen danach zurück', async () => {
    vi.setSystemTime(T0);
    const v = [wechselAus(LISTE, 3, DONNERSTAG)];
    const { schreiben, speicher } = zeige(alt, { verlauf: v });
    await fertig();
    fireEvent.click(knopf('zurücksetzen?'));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Zurücksetzen' }));
    await fertig();
    expect(schreiben).toHaveBeenCalledTimes(1);
    expect(schreiben).toHaveBeenCalledWith(T, 126, { stelle: 0, zusatzSek: 0 });
    const reset = speicher.wechsel.find((w) => w.reset === true);
    expect(reset).toMatchObject({ stelle: 0, punktId: null });
    expect(reset!.zeit).toBeGreaterThan(DONNERSTAG);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(hinweisAltStart()).toBeNull();
    expect(screen.getByRole('button', { name: 'Live-Agenda starten' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mehr – Live' })).toBeNull();
  });

  it('die Nachfrage liegt über der Live-Ansicht: an `body`, nicht in `#root` (der ist in der Erweiterung ein Stapel darunter)', async () => {
    const wurzel = document.body.appendChild(document.createElement('div'));
    wurzel.id = 'root';
    try {
      vi.setSystemTime(T0);
      zeige(alt);
      await fertig();
      fireEvent.click(knopf('zurücksetzen?'));
      expect(wurzel.contains(dialog())).toBe(false);
      expect(screen.getByRole('dialog', { name: /^Live:/ })).toBeTruthy();
    } finally {
      wurzel.remove();
    }
  });

  it('bestätigt (⋯-Menü) – dieselbe Funktion, dasselbe Fenster', async () => {
    vi.setSystemTime(T0);
    const { schreiben, speicher } = zeige({ stelle: 2, seit: T0 - 5 * MIN });
    await fertig();
    fireEvent.click(knopf('Mehr – Live'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Zurücksetzen' }));
    expect(dialog()).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Zurücksetzen' }));
    await fertig();
    expect(schreiben).toHaveBeenCalledWith(T, 126, { stelle: 0, zusatzSek: 0 });
    expect(speicher.wechsel.filter((w) => w.reset === true)).toHaveLength(1);
  });

  it('scheitert das Schreiben in CT, bleibt alles, wie es war – Fehler wie beim Schalten, nichts im Verlauf', async () => {
    vi.setSystemTime(T0);
    const { speicher } = zeige(alt, { schreibeFehler: 'voruebergehend' });
    await fertig();
    fireEvent.click(knopf('zurücksetzen?'));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Zurücksetzen' }));
    await fertig();
    expect(
      screen.getByText(
        'Nicht gespeichert – ChurchTools antwortet gerade nicht. Bitte noch einmal tippen.',
      ),
    ).toBeTruthy();
    expect(speicher.wechsel.some((w) => w.reset === true)).toBe(false);
    expect(hinweisAltStart()).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('der Verlauf rechnet mit dem Termintag', () => {
  it('ein Punkt, der vor 0:00 des Termintags begann, hat kein ± – auch wenn er nur 2 Stunden dran war; der nächste schon', async () => {
    vi.setSystemTime(AB + 100 * MIN);
    // Begrüßung ab 23:30 Ortszeit am Vortag, 2 h dran → weder überlang noch durchgeklickt, nur „vor dem Termintag“.
    // Lobpreis danach 6 Minuten bei 5 Minuten Plan: ganz normal gemessen, 1:00 zu lang.
    const v = [
      wechselAus(LISTE, 1, AB - 30 * MIN),
      wechselAus(LISTE, 2, AB + 90 * MIN),
      wechselAus(LISTE, 3, AB + 96 * MIN),
    ];
    zeige({ stelle: 3, seit: AB + 96 * MIN }, { verlauf: v });
    await fertig();
    const zeilen = within(screen.getByRole('list', { name: 'Ablauf' })).getAllByRole('listitem');
    expect(zeilen[0].textContent).toContain('Begrüßung');
    expect(zeilen[0].querySelector('[aria-label^="Plus/Minus"]')).toBeNull();
    expect(zeilen[1].textContent).toContain('Lobpreis');
    expect(zeilen[1].querySelector('[aria-label="Plus/Minus −1:00"]')).toBeTruthy();
  });

  it('„überlang“ kennt die Plan-Dauer: 3,5 Stunden bei 1 Stunde Plan sind noch gemessen, bei 5 Minuten Plan nicht', async () => {
    vi.setSystemTime(AB + 5 * 60 * MIN);
    const v = [
      wechselAus(LISTE, 1, AB + 10 * MIN), // Begrüßung: Plan 5 min, 3,5 h dran → überlang
      wechselAus(LISTE, 2, AB + 10 * MIN + 3.5 * 60 * MIN), // Lobpreis: Plan 1 h (unten überschrieben)
      wechselAus(LISTE, 3, AB + 10 * MIN + 7 * 60 * MIN),
    ];
    zeige({ stelle: 3, seit: AB + 10 * MIN + 7 * 60 * MIN }, { verlauf: v, lobpreisSek: 3600 });
    await fertig();
    const zeilen = within(screen.getByRole('list', { name: 'Ablauf' })).getAllByRole('listitem');
    expect(zeilen[0].querySelector('[aria-label^="Plus/Minus"]')).toBeNull();
    expect(zeilen[1].textContent).toContain('Lobpreis');
    expect(
      zeilen[1].querySelector(`[aria-label="Plus/Minus ${kontoText(3600 - 3.5 * 3600)}"]`),
    ).toBeTruthy();
  });
});

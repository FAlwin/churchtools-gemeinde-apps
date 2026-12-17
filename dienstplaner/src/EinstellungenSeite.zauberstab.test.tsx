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
import { ZAUBER_UNLESBAR } from './useZauberRegeln';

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
 * **Abschnitt „Zauberstab“ in den Einstellungen** (Z1-1): wer ihn sieht, was „Speichern“ schreibt (genau ein Aufruf mit den Regeln
 * im Speicherformat), die Prüfung vor dem Speichern und die Fehlerzweige – jeder einzeln. Das Rechnen prüfen
 * `zauberRegelnFormular.test.ts` und `zauberRegeln.test.ts`.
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
const regeln = (teil: Partial<ZauberRegeln['ziel']> = {}): ZauberRegeln => ({
  ...standardRegeln(),
  ziel: { ...standardRegeln().ziel, ...teil },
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

const betriebsartLesen = () =>
  Promise.resolve({
    betriebsart: STANDARD_BETRIEBSART,
    gespeichert: null,
    unlesbar: false,
    fehler: null,
  });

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
  // Stabile `lesen` über alle Zeichnungen (wie die Vorgabe in der App) – sonst lädt jeder Wechsel der Unterseite neu.
  const seite = (bereich: EinstellungenBereich | null) => (
    <EinstellungenSeite
      bereich={bereich}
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
              mitglieder: o.mitglieder === null ? undefined : mitglieder,
              namen: o.namen,
            }
      }
      lesen={betriebsartLesen}
    />
  );
  const ansicht = render(seite(o.bereich === undefined ? 'zauberstab' : o.bereich));
  /** Eine andere Unterseite öffnen – die Seite bleibt dieselbe (wie beim Wechsel der Adresse). */
  const gehe = (bereich: EinstellungenBereich | null) => ansicht.rerender(seite(bereich));
  return { lesen, speichern, mitglieder, gehe };
}

/** In der einen Wahl der Dienstgruppe (Überschrift mit Knopf) eine andere Gruppe wählen. */
const gruppeWaehlen = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: /Dienstgruppe wählen/ }));
  fireEvent.click(screen.getByRole('option', { name }));
};
const abschnitt = () => screen.findByRole('region', { name: 'Zauberstab' });
const schalter = () => screen.getByRole('button', { name: 'Ziel je Person' });
const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
const speichernKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
const feld = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const standardFeld = (wort: 'mindestens' | 'höchstens') =>
  screen.getByLabelText<HTMLInputElement>(wort);
const tippe = (el: HTMLElement, text: string) => fireEvent.change(el, { target: { value: text } });
const zeitraum = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Zeitraum' });
const zweiDienste = () =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: 'Zwei Dienste am Tag' });
const personenListe = () => screen.queryByRole('list', { name: 'Andere Werte je Person' });
/** „+ Andere Werte für eine Person“ → im Fenster eine Person wählen. */
const personDazu = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name: '+ Andere Werte für eine Person' }));
  fireEvent.click(
    within(await screen.findByRole('dialog', { name: 'Andere Werte für …' })).getByRole('button', {
      name,
    }),
  );
};
/** Der Abschnitt ist gelesen und aufgeklappt (Ziel an). */
const aufgeklappt = async () => {
  await abschnitt();
  await screen.findByRole('combobox', { name: 'Zeitraum' });
};

afterEach(() => {
  cleanup();
  window.matchMedia = undefined as never;
});

describe('Wer den Bereich sieht', () => {
  it('Planer sehen „Zauberstab“ in der Übersicht – unter „Erinnerungen per Mail“, in der Dienstgruppe', async () => {
    zeige({ bereich: null });
    await screen.findByRole('button', { name: /Zauberstab/ });
    const zeilen = screen.getAllByRole('button').map((k) => k.textContent ?? '');
    const eri = zeilen.findIndex((t) => t.startsWith('Erinnerungen per Mail'));
    const zau = zeilen.findIndex((t) => t.startsWith('Zauberstab'));
    expect(eri).toBeGreaterThanOrEqual(0);
    expect(zau).toBe(eri + 1);
  });

  it('Unterseite: Überschrift „Zauberstab“, darunter die Wahl der Dienstgruppe', async () => {
    zeige();
    await abschnitt();
    expect(screen.getByRole('heading', { level: 2, name: 'Zauberstab' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Musik' })).toBeTruthy();
  });

  it('Nicht-Planer, ohne Anschluss und ohne planbare Dienstgruppe: kein Bereich (die Adresse führt in die Übersicht), nichts gelesen', async () => {
    for (const o of [{ darfAendern: false }, { zauber: false }, { gruppen: [] }]) {
      const { lesen } = zeige(o);
      await screen.findByRole('heading', { name: 'Einstellungen' });
      expect(screen.queryByRole('region', { name: 'Zauberstab' })).toBeNull();
      expect(screen.queryByRole('button', { name: /Zauberstab/ })).toBeNull();
      expect(lesen).not.toHaveBeenCalled();
      cleanup();
    }
  });
});

describe('Lesen und Einstellen', () => {
  it('aus (kein Wert): nur der Schalter; an: für alle, Zeitraum und Zählart – und keine Liste der ganzen Dienstgruppe', async () => {
    zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(schalter());
    await aufgeklappt();
    expect(zeitraum().value).toBe('3');
    expect(zeitraum().selectedOptions[0].textContent).toBe('3 Monate (Jan–Mär …)');
    expect(zweiDienste().selectedOptions[0].textContent).toBe('zählen einmal');
    expect(standardFeld('mindestens').placeholder).toBe('0');
    expect(standardFeld('höchstens').placeholder).toBe('–');
    await screen.findByRole('button', { name: '+ Andere Werte für eine Person' });
    expect(personenListe()).toBeNull();
    expect(screen.queryByText('Ben Test')).toBeNull();
  });

  it('gespeicherte Regeln stehen in den Feldern – eine Person mit eigenen Werten steht da, ihr leeres Feld zeigt den Wert für alle; die anderen fehlen', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(
          stand(regeln({ an: true, monate: 6, min: 1, max: 3, personen: { '8': [2, null] } }), 4),
        ),
    });
    await aufgeklappt();
    expect(zeitraum().value).toBe('6');
    expect(standardFeld('mindestens').value).toBe('1');
    expect(standardFeld('höchstens').value).toBe('3');
    await screen.findByRole('list', { name: 'Andere Werte je Person' });
    expect(feld('Ben Test: mindestens').value).toBe('2');
    expect(feld('Ben Test: höchstens').value).toBe('');
    expect(feld('Ben Test: höchstens').placeholder).toBe('3');
    expect(screen.queryByText('Carla Test')).toBeNull();
  });

  it('ohne Mitglieder-Lader (Tests, alte Einbindung): nur die Werte für alle, keine Personen', async () => {
    zeige({ mitglieder: null, lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    expect(personenListe()).toBeNull();
    expect(screen.queryByRole('button', { name: /Andere Werte/ })).toBeNull();
    expect(standardFeld('mindestens')).toBeTruthy();
  });

  it('Mitglieder nicht ladbar: Hinweis mit „Nochmal versuchen“, der Standard bleibt bedienbar', async () => {
    const mitglieder = vi
      .fn<(id: number) => Promise<ZauberMitglied[]>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(LEUTE);
    zeige({
      mitglieder,
      lesen: () => Promise.resolve(stand(regeln({ an: true, personen: { '8': [2, null] } }), 1)),
    });
    await aufgeklappt();
    await screen.findByText(/Personen der Dienstgruppe konnten nicht geladen werden/);
    expect(screen.queryByRole('button', { name: /Andere Werte/ })).toBeNull();
    tippe(standardFeld('mindestens'), '1');
    expect(standardFeld('mindestens').value).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal versuchen' }));
    await screen.findByRole('list', { name: 'Andere Werte je Person' });
  });
});

describe('Speichern – genau ein Aufruf mit den Regeln', () => {
  it('Ziel einschalten und einstellen: ein Aufruf mit der gelesenen Version; die Leiste zählt eine Änderung und verschwindet danach', async () => {
    const { speichern } = zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    tippe(zeitraum(), '6');
    tippe(zweiDienste(), 'dienst');
    tippe(standardFeld('mindestens'), '1');
    tippe(standardFeld('höchstens'), '3');
    await personDazu('Ben Test');
    tippe(feld('Ben Test: mindestens'), '2');
    expect(within(leiste()!).getByRole('status').textContent).toBe('1 Änderung nicht gespeichert');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(leiste()).toBeNull());
    expect(speichern).toHaveBeenCalledTimes(1);
    const [gruppe, neu, von, erwartet] = speichern.mock.calls[0];
    expect(gruppe).toBe(4);
    expect(neu).toEqual({
      ziel: {
        an: true,
        monate: 6,
        zaehlen: 'dienst',
        min: 1,
        max: 3,
        personen: { '8': [2, null] },
      },
      // „Nicht zu oft hintereinander“ (Z1-2) bleibt aus und wird mit dem Standard geschrieben.
      folge: { an: false, max: 2 },
      // „Wichtige Termine zuerst“ (Z1-3) bleibt aus und wird mit dem Standard geschrieben.
      vorrang: { an: false, woerter: [], termine: {} },
      sperren: { bleibt: true },
    });
    // Das Gespeicherte ist genau das, was der Leser wieder annimmt.
    expect(zauberRegelnAus(neu)).toEqual(neu);
    expect(von).toEqual({ personId: 1, name: 'Alwin' });
    expect(erwartet).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('✕ nimmt die Person heraus; ohne Änderung gegenüber dem Gespeicherten keine Leiste', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, personen: { '8': [2, 3] } }), 3)),
    });
    await aufgeklappt();
    await screen.findByRole('list', { name: 'Andere Werte je Person' });
    expect(leiste()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ben Test: wieder wie alle' }));
    expect(personenListe()).toBeNull();
    expect(leiste()).toBeTruthy();
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(leiste()).toBeNull());
    expect(speichern.mock.calls[0][1].ziel.personen).toEqual({});
    expect(speichern.mock.calls[0][3]).toBe(3);
  });

  describe('Abweichung von einer Person, die nicht (mehr) in der Gruppe ist', () => {
    // Anna (46) steht in den gespeicherten Regeln, aber nicht unter den Mitgliedern.
    const MIT_ANNA = () =>
      Promise.resolve(stand(regeln({ an: true, personen: { '8': [2, 3], '46': [2, null] } }), 3));

    it('steht unten in der Liste, mit Namen aus ChurchTools und dem Zusatz', async () => {
      const namen = vi.fn((ids: readonly number[]) =>
        Promise.resolve(new Map(ids.map((id) => [id, `Anna Test ${id}`]))),
      );
      zeige({ lesen: MIT_ANNA, namen });
      await aufgeklappt();
      const liste = await screen.findByRole('list', { name: 'Andere Werte je Person' });
      expect(await within(liste).findByText('Anna Test 46')).toBeTruthy();
      expect(within(liste).getAllByText(/nicht in der Gruppe/)).toHaveLength(1);
      expect(feld('Anna Test 46: mindestens').value).toBe('2');
      // Nur die Person, die nicht Mitglied ist, wird nachgefragt.
      expect(namen).toHaveBeenCalledWith([46]);
      // Mitglieder stehen vorn, die Person unten.
      const zeilen = within(liste).getAllByRole('listitem');
      expect(zeilen[zeilen.length - 1].textContent).toMatch(/Anna Test 46/);
    });

    it('lässt sich zurücksetzen; gespeichert fällt die Abweichung weg', async () => {
      const { speichern } = zeige({
        lesen: MIT_ANNA,
        namen: (ids) => Promise.resolve(new Map(ids.map((id) => [id, 'Anna Test']))),
      });
      await aufgeklappt();
      await screen.findByText('Anna Test');
      fireEvent.click(screen.getByRole('button', { name: 'Anna Test: wieder wie alle' }));
      expect(screen.queryByText('Anna Test')).toBeNull();
      fireEvent.click(speichernKnopf());
      await waitFor(() => expect(speichern).toHaveBeenCalled());
      expect(speichern.mock.calls[0][1].ziel.personen).toEqual({ '8': [2, 3] });
    });

    it('kommt kein Name (Fehler beim Laden), heißt sie „Person 46“ – die Tabelle bleibt bedienbar', async () => {
      zeige({ lesen: MIT_ANNA, namen: () => Promise.reject(new Error('Netz')) });
      await aufgeklappt();
      await screen.findByText('Person 46');
      expect(screen.queryByRole('alert')).toBeNull();
      expect(feld('Person 46: mindestens').value).toBe('2');
      expect(feld('Ben Test: mindestens').value).toBe('2');
    });

    it('ohne Namen-Lader steht sie trotzdem da', async () => {
      zeige({ lesen: MIT_ANNA });
      await aufgeklappt();
      await screen.findByText('Person 46');
    });

    it('wer Mitglied ist, bekommt den Zusatz nicht', async () => {
      zeige({
        lesen: () => Promise.resolve(stand(regeln({ an: true, personen: { '8': [2, null] } }), 3)),
      });
      await aufgeklappt();
      await screen.findByRole('list', { name: 'Andere Werte je Person' });
      expect(screen.queryByText(/nicht in der Gruppe/)).toBeNull();
    });
  });

  it('der Schalter zählt zusammen mit der Live-Ansicht als zwei Änderungen', async () => {
    const { gehe } = zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    gehe('live');
    fireEvent.click(await screen.findByRole('radio', { name: /Immer nach der Uhr/ }));
    expect(within(leiste()!).getByRole('status').textContent).toBe(
      '2 Änderungen nicht gespeichert',
    );
  });
});

describe('Prüfung vor dem Speichern', () => {
  it('Mindestwert über Höchstwert (Standard): Hinweis am Feld, „Speichern“ gesperrt, kein Aufruf; korrigiert geht es', async () => {
    const { speichern } = zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    tippe(standardFeld('mindestens'), '3');
    tippe(standardFeld('höchstens'), '2');
    expect(
      (await screen.findAllByText('Der Mindestwert ist größer als der Höchstwert.')).length,
    ).toBeGreaterThan(0);
    expect(speichernKnopf().disabled).toBe(true);
    fireEvent.click(speichernKnopf());
    expect(speichern).not.toHaveBeenCalled();
    tippe(standardFeld('höchstens'), '4');
    expect(speichernKnopf().disabled).toBe(false);
  });

  it('wirksam geprüft: Person mit Mindestwert 3 gegen den Standard-Höchstwert 2 – Fehler in ihrer Zeile', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, max: 2 }), 1)),
    });
    await aufgeklappt();
    await personDazu('Ben Test');
    tippe(feld('Ben Test: mindestens'), '3');
    const zeile = feld('Ben Test: mindestens').closest('li')!;
    expect(within(zeile).getByRole('alert').textContent).toBe(
      'Der Mindestwert ist größer als der Höchstwert.',
    );
    expect(speichernKnopf().disabled).toBe(true);
    expect(speichern).not.toHaveBeenCalled();
  });

  it('keine Zahl oder über 99: Hinweis, gesperrt', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    for (const falsch of ['abc', '100', '1,5']) {
      tippe(standardFeld('mindestens'), falsch);
      expect(await screen.findByText('Eine ganze Zahl von 0 bis 99.')).toBeTruthy();
      expect(speichernKnopf().disabled).toBe(true);
    }
  });
});

describe('Fehlerzweige – jeder einzeln', () => {
  it('Lesefehler: Abschnitt gesperrt (kein Schalter), „Nochmal versuchen“ liest neu; nichts wird geschrieben', async () => {
    const lesen = vi
      .fn<(id: number) => Promise<ZauberRegelnStand>>()
      .mockResolvedValueOnce({ ...stand(), fehler: 'voruebergehend' })
      .mockResolvedValue(stand(regeln({ an: true }), 2));
    const { speichern } = zeige({ lesen });
    const a = await abschnitt();
    await within(a).findByText(/ChurchTools antwortet gerade nicht/);
    expect(within(a).queryByRole('button', { name: 'Ziel je Person' })).toBeNull();
    expect(leiste()).toBeNull();
    fireEvent.click(within(a).getByRole('button', { name: 'Nochmal versuchen' }));
    await aufgeklappt();
    expect(speichern).not.toHaveBeenCalled();
  });

  it('unlesbarer Wert (vielleicht aus einer neueren Fassung): gesperrt, wird nie überschrieben', async () => {
    const { speichern } = zeige({
      lesen: () =>
        Promise.resolve({ ...stand(), gespeichert: version(standardRegeln(), 7), unlesbar: true }),
    });
    await screen.findByText(ZAUBER_UNLESBAR);
    expect(screen.queryByRole('button', { name: 'Ziel je Person' })).toBeNull();
    expect(speichern).not.toHaveBeenCalled();
  });

  it('Konflikt: nichts überschrieben, der neue Stand erscheint mit Namen des anderen', async () => {
    const fremd = regeln({ an: true, min: 5, max: 6 });
    const { speichern } = zeige({
      speichern: () => Promise.resolve({ ok: false, grund: 'konflikt', jetzt: version(fremd, 9) }),
    });
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    fireEvent.click(speichernKnopf());
    await screen.findByText(/Bea hat das inzwischen geändert – nichts überschrieben/);
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(standardFeld('mindestens').value).toBe('5');
    expect(standardFeld('höchstens').value).toBe('6');
    // Nichts wird von selbst wiederholt.
    await Promise.resolve();
    expect(speichern).toHaveBeenCalledTimes(1);
  });

  it('Konflikt, aber es steht schon genau das da (früherer Versuch kam an): fertig, keine Meldung', async () => {
    zeige({
      speichern: (_g, neu) =>
        Promise.resolve({ ok: false, grund: 'konflikt', jetzt: version(neu, 2) }),
    });
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(leiste()).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('zu groß für einen Wert: klare Meldung, die Leiste bleibt; kein Wiederholen', async () => {
    const { speichern } = zeige({
      speichern: () => Promise.resolve({ ok: false, grund: 'zu-gross' }),
    });
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    fireEvent.click(speichernKnopf());
    await screen.findByText(
      /Zauberstab für Musik: Das ist zu groß für einen Wert in ChurchTools\./,
    );
    expect(leiste()).toBeTruthy();
    expect(speichern).toHaveBeenCalledTimes(1);
  });

  it('vorübergehender Fehler beim Speichern: Meldung nennt den Zauberstab, die Änderung bleibt', async () => {
    zeige({ speichern: () => Promise.resolve({ ok: false, grund: 'voruebergehend' }) });
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    fireEvent.click(speichernKnopf());
    await screen.findByText(/Zauberstab für Musik: ChurchTools antwortet gerade nicht/);
    expect(schalter().getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Gruppenwechsel', () => {
  it('mit ungespeicherten Änderungen erst die Rückfrage; „Verwerfen und wechseln“ liest die andere Gruppe, „Abbrechen“ bleibt', async () => {
    const { lesen } = zeige({
      lesen: (id) =>
        Promise.resolve(stand(id === 5 ? regeln({ an: true, min: 7 }) : regeln({ an: true }), 1)),
    });
    await aufgeklappt();
    tippe(standardFeld('mindestens'), '2');
    gruppeWaehlen('Technik');
    await screen.findByRole('button', { name: 'Verwerfen und wechseln' });
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(standardFeld('mindestens').value).toBe('2');
    expect(lesen).toHaveBeenCalledTimes(1);
    gruppeWaehlen('Technik');
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() => expect(standardFeld('mindestens').value).toBe('7'));
    expect(lesen).toHaveBeenLastCalledWith(5);
  });

  it('ohne Änderungen wechselt es ohne Rückfrage', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    gruppeWaehlen('Technik');
    expect(screen.queryByRole('button', { name: 'Verwerfen und wechseln' })).toBeNull();
  });
});

describe('Andere Werte für eine Person', () => {
  const MIT_BEN = () =>
    Promise.resolve(stand(regeln({ an: true, min: 1, max: 3, personen: { '8': [2, 3] } }), 2));

  it('„+“ bietet nur Mitglieder ohne eigene Zeile an; die neue Zeile ist leer mit den Werten für alle als Vorgabe und hat den Fokus', async () => {
    zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    fireEvent.click(await screen.findByRole('button', { name: '+ Andere Werte für eine Person' }));
    const fenster = await screen.findByRole('dialog', { name: 'Andere Werte für …' });
    expect(within(fenster).queryByRole('button', { name: 'Ben Test' })).toBeNull();
    fireEvent.click(within(fenster).getByRole('button', { name: 'Carla Test' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(feld('Carla Test: mindestens').value).toBe('');
    expect(feld('Carla Test: mindestens').placeholder).toBe('1');
    expect(feld('Carla Test: höchstens').placeholder).toBe('3');
    expect(document.activeElement).toBe(feld('Carla Test: mindestens'));
    // Alle haben jetzt eine Zeile: nichts mehr zu wählen.
    expect(screen.queryByRole('button', { name: '+ Andere Werte für eine Person' })).toBeNull();
  });

  it('eine Zeile ohne Werte ist keine Änderung (keine Leiste) und wird nicht gespeichert', async () => {
    const { speichern } = zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    await personDazu('Carla Test');
    expect(leiste()).toBeNull();
    tippe(standardFeld('mindestens'), '0');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][1].ziel.personen).toEqual({ '8': [2, 3] });
  });

  it('beide Felder geleert: die Zeile bleibt beim Tippen stehen, gespeichert fällt die Person weg', async () => {
    const { speichern } = zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    await screen.findByText('Ben Test');
    tippe(feld('Ben Test: mindestens'), '');
    tippe(feld('Ben Test: höchstens'), '');
    expect(feld('Ben Test: mindestens').value).toBe('');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(leiste()).toBeNull());
    expect(speichern.mock.calls[0][1].ziel.personen).toEqual({});
    await waitFor(() => expect(personenListe()).toBeNull());
  });

  it('wer nicht in der Gruppe ist, wird nach dem ✕ nicht wieder angeboten', async () => {
    zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, personen: { '46': [2, null] } }), 3)),
    });
    await aufgeklappt();
    fireEvent.click(await screen.findByRole('button', { name: 'Person 46: wieder wie alle' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Andere Werte für eine Person' }));
    const fenster = await screen.findByRole('dialog', { name: 'Andere Werte für …' });
    expect(within(fenster).getByRole('button', { name: 'Ben Test' })).toBeTruthy();
    expect(within(fenster).queryByRole('button', { name: 'Person 46' })).toBeNull();
  });
});

describe('„Wie funktioniert das?“', () => {
  it('die Erklärungen sind zugeklappt und gehen mit einem Tipp auf und zu', async () => {
    zeige();
    await abschnitt();
    const knopf = await screen.findByRole('button', { name: 'Wie funktioniert das?' });
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(/rechnet wie ChurchTools/)).toBeNull();
    fireEvent.click(knopf);
    expect(screen.getByText(/rechnet wie ChurchTools/)).toBeTruthy();
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual([
      'Ohne Regeln',
      'Ziel',
      'In Folge',
      'Zuerst planen',
      'Gesperrte Plätze',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Erklärung verbergen' }));
    expect(screen.queryByText(/rechnet wie ChurchTools/)).toBeNull();
  });

  it('Fehler bleiben bei zugeklappter Erklärung sichtbar – auch wenn das Ziel mit einem ungültigen Wert ausgeschaltet wird', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    tippe(standardFeld('mindestens'), 'abc');
    expect(screen.getByRole('alert').textContent).toBe('Eine ganze Zahl von 0 bis 99.');
    fireEvent.click(schalter());
    // „Speichern“ ist gesperrt – der Grund muss zu sehen sein, obwohl die Felder weg sind.
    expect(speichernKnopf().disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toMatch(/noch ein Wert ungültig/);
    fireEvent.click(schalter());
    tippe(standardFeld('mindestens'), '1');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

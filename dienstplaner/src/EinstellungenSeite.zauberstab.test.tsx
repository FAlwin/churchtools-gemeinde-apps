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
import { HANDY_BREITE } from '@ui/bedienung/useMedienAbfrage';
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
const schalter = () => screen.getByRole('button', { name: 'Ziel je Person und Zeitraum' });
const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
const speichernKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
const feld = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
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
  it('aus (kein Wert): Schalter aus, der Zauberstab rechnet wie ChurchTools; an: Zeitraum, Zählart, Standard und Tabelle', async () => {
    zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    expect(screen.getByText(/rechnet wie ChurchTools/)).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: 'Zeitraum' })).toBeNull();
    fireEvent.click(schalter());
    await aufgeklappt();
    expect(screen.getByRole('radio', { name: /3 Monate/ })).toHaveProperty('checked', true);
    expect(screen.getByRole('radio', { name: /Je Tag einmal/ })).toHaveProperty('checked', true);
    expect(screen.getByText(/Jan–Mär, Apr–Jun, Jul–Sep, Okt–Dez\./)).toBeTruthy();
    const tabelle = await screen.findByRole('list', { name: 'Ziele je Person' });
    expect(
      within(tabelle)
        .getAllByRole('listitem')
        .map((li) => li.textContent?.slice(0, 8)),
    ).toEqual(['Ben Test', 'Carla Te']);
  });

  it('gespeicherte Regeln stehen in den Feldern – Person ohne eigene Werte zeigt den Standard als graue Vorgabe', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(
          stand(regeln({ an: true, monate: 6, min: 1, max: 3, personen: { '8': [2, null] } }), 4),
        ),
    });
    await aufgeklappt();
    expect(screen.getByRole('radio', { name: /6 Monate/ })).toHaveProperty('checked', true);
    expect(standardFeld('mindestens').value).toBe('1');
    expect(standardFeld('höchstens').value).toBe('3');
    await screen.findByRole('list', { name: 'Ziele je Person' });
    expect(feld('Ben Test: mindestens').value).toBe('2');
    expect(feld('Ben Test: höchstens').value).toBe('');
    expect(feld('Ben Test: höchstens').placeholder).toBe('3');
    expect(feld('Carla Test: mindestens').placeholder).toBe('1');
  });

  it('ohne Mitglieder-Lader (Tests, alte Einbindung): nur der Standard, keine Tabelle', async () => {
    zeige({ mitglieder: null, lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    expect(screen.queryByRole('list', { name: 'Ziele je Person' })).toBeNull();
    expect(standardFeld('mindestens')).toBeTruthy();
  });

  it('Mitglieder nicht ladbar: Hinweis mit „Nochmal versuchen“, der Standard bleibt bedienbar', async () => {
    const mitglieder = vi
      .fn<(id: number) => Promise<ZauberMitglied[]>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(LEUTE);
    zeige({ mitglieder, lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    await screen.findByText(/Personen der Dienstgruppe konnten nicht geladen werden/);
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal versuchen' }));
    await screen.findByRole('list', { name: 'Ziele je Person' });
  });
});

describe('Speichern – genau ein Aufruf mit den Regeln', () => {
  it('Ziel einschalten und einstellen: ein Aufruf mit der gelesenen Version; die Leiste zählt eine Änderung und verschwindet danach', async () => {
    const { speichern } = zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    fireEvent.click(screen.getByRole('radio', { name: /6 Monate/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Je Dienst/ }));
    tippe(standardFeld('mindestens'), '1');
    tippe(standardFeld('höchstens'), '3');
    await screen.findByRole('list', { name: 'Ziele je Person' });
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

  it('„Standard“ setzt eine Person zurück; ohne Änderung gegenüber dem Gespeicherten keine Leiste', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, personen: { '8': [2, 3] } }), 3)),
    });
    await aufgeklappt();
    await screen.findByRole('list', { name: 'Ziele je Person' });
    expect(leiste()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ben Test: wieder Standard' }));
    expect(feld('Ben Test: mindestens').value).toBe('');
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

    it('steht unten in der Tabelle, mit Namen aus ChurchTools und dem Zusatz', async () => {
      const namen = vi.fn((ids: readonly number[]) =>
        Promise.resolve(new Map(ids.map((id) => [id, `Anna Test ${id}`]))),
      );
      zeige({ lesen: MIT_ANNA, namen });
      await aufgeklappt();
      const liste = await screen.findByRole('list', { name: 'Ziele je Person' });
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
      fireEvent.click(screen.getByRole('button', { name: 'Anna Test: wieder Standard' }));
      expect(feld('Anna Test: mindestens').value).toBe('');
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
      await screen.findByRole('list', { name: 'Ziele je Person' });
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
    await screen.findByRole('list', { name: 'Ziele je Person' });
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
    expect(within(a).queryByRole('button', { name: 'Ziel je Person und Zeitraum' })).toBeNull();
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
    expect(screen.queryByRole('button', { name: 'Ziel je Person und Zeitraum' })).toBeNull();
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

describe('Am Handy', () => {
  it('je Person eine Zeile mit „1–3“; ein Tipp öffnet ein kleines Fenster mit den zwei Feldern', async () => {
    window.matchMedia = ((abfrage: string) => ({
      matches: abfrage === HANDY_BREITE,
      media: abfrage,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    })) as unknown as typeof window.matchMedia;
    const { speichern } = zeige({
      lesen: () =>
        Promise.resolve(
          stand(regeln({ an: true, min: 1, max: 3, personen: { '8': [2, null] } }), 1),
        ),
    });
    await aufgeklappt();
    const tabelle = await screen.findByRole('list', { name: 'Ziele je Person' });
    expect(within(tabelle).getByRole('button', { name: 'Ben Test: Ziel ändern' }).textContent).toBe(
      '2–3',
    );
    expect(
      within(tabelle).getByRole('button', { name: 'Carla Test: Ziel ändern' }).textContent,
    ).toBe('Standard');
    fireEvent.click(within(tabelle).getByRole('button', { name: 'Carla Test: Ziel ändern' }));
    const dialog = await screen.findByRole('dialog');
    tippe(within(dialog).getByLabelText('Carla Test: höchstens'), '5');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fertig' }));
    expect(
      within(tabelle).getByRole('button', { name: 'Carla Test: Ziel ändern' }).textContent,
    ).toBe('1–5');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(leiste()).toBeNull());
    expect(speichern.mock.calls[0][1].ziel.personen).toEqual({ '8': [2, null], '11': [null, 5] });
  });
});

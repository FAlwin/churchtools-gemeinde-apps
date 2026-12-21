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
 * **Abschnitt „Zauberstab“ in den Einstellungen** (Z1-1, „Wie oft je Person“ seit EO-2b): wer ihn sieht, was „Speichern“
 * schreibt (genau ein Aufruf mit den Regeln im Speicherformat), die Prüfung vor dem Speichern, die Ausnahmen je Person
 * und die Fehlerzweige – jeder einzeln. Das Rechnen prüfen `zauberRegelnFormular.test.ts` und `zauberRegeln.test.ts`.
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
    leitungSteuert: true,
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
const schalter = () => screen.getByRole('button', { name: 'Wie oft je Person' });
const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
const speichernKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
/** Ein − Wert + der Seite: die Knöpfe („{label} weniger/mehr“) und der Text dazwischen. */
const knopf = (label: string, richtung: 'weniger' | 'mehr') =>
  screen.getByRole<HTMLButtonElement>('button', { name: `${label} ${richtung}` });
const mehr = (label: string, mal = 1) => {
  for (let i = 0; i < mal; i++) fireEvent.click(knopf(label, 'mehr'));
};
const weniger = (label: string, mal = 1) => {
  for (let i = 0; i < mal; i++) fireEvent.click(knopf(label, 'weniger'));
};
const wert = (label: string) =>
  screen.getByRole('group', { name: label }).textContent?.replace(/[−+]/g, '');
const zweiDienste = () =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: 'Zwei Dienste am selben Tag' });
const startmonat = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Startmonat' });
const startjahr = () => screen.queryByRole<HTMLSelectElement>('combobox', { name: 'Startjahr' });
const tippe = (el: HTMLElement, text: string) => fireEvent.change(el, { target: { value: text } });
const personenListe = () => screen.queryByRole('list', { name: 'Ausnahmen je Person' });
/** Die Zeile einer Person in der Liste der Ausnahmen. */
const zeileVon = (name: string) =>
  within(screen.getByRole('list', { name: 'Ausnahmen je Person' }))
    .getByText(name)
    .closest('li')!;
/** „+ Ausnahme für eine Person“ → im Fenster eine Person wählen (danach ist das Fenster der Person offen). */
const personDazu = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name: '+ Ausnahme für eine Person' }));
  fireEvent.click(
    within(await screen.findByRole('dialog', { name: 'Ausnahme für …' })).getByRole('button', {
      name,
    }),
  );
  return screen.findByRole('dialog', { name });
};
const fertig = (fenster: HTMLElement) =>
  fireEvent.click(within(fenster).getByRole('button', { name: 'Fertig' }));
/** Der Abschnitt ist gelesen und aufgeklappt („Wie oft je Person“ an). */
const aufgeklappt = async () => {
  await abschnitt();
  await screen.findByRole('group', { name: 'Länge' });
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
  it('aus (kein Wert): nur der Schalter; an: Länge, ab, Mindestens, Höchstens und Zählart – und keine Liste der ganzen Dienstgruppe', async () => {
    zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Länge' })).toBeNull();
    fireEvent.click(schalter());
    await aufgeklappt();
    expect(wert('Länge')).toBe('3 Monate');
    expect(startmonat().selectedOptions[0].textContent).toBe('Januar');
    expect(startjahr()).toBeNull();
    expect(wert('Mindestens')).toBe('0-mal');
    expect(wert('Höchstens')).toBe('keine Grenze');
    expect(screen.getByText('Mindestens in 3 Monaten')).toBeTruthy();
    expect(screen.getByText('Höchstens in 3 Monaten')).toBeTruthy();
    expect(zweiDienste().selectedOptions[0].textContent).toBe('zählen einmal');
    await screen.findByRole('button', { name: '+ Ausnahme für eine Person' });
    expect(personenListe()).toBeNull();
    expect(screen.queryByText('Ben Test')).toBeNull();
  });

  it('gespeicherte Regeln stehen da – eine Person mit eigenen Werten mit ihren WIRKSAMEN Werten (der Gruppenwert für die nicht gesetzte Hälfte); die anderen fehlen', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(
          stand(
            regeln({
              an: true,
              monate: 6,
              start: 7,
              min: 1,
              max: 3,
              personen: { '8': [2, null], '11': [null, 0] },
            }),
            4,
          ),
        ),
    });
    await aufgeklappt();
    expect(wert('Länge')).toBe('6 Monate');
    expect(startmonat().value).toBe('7');
    expect(wert('Mindestens')).toBe('1-mal');
    expect(wert('Höchstens')).toBe('3-mal');
    await screen.findByRole('list', { name: 'Ausnahmen je Person' });
    expect(zeileVon('Ben Test').textContent).toContain('mind. 2-mal · max. 3-mal');
    expect(zeileVon('Carla Test').textContent).toContain('mind. 1-mal · max. 0-mal');
  });

  it('ohne Höchstwert für alle zeigt die Ausnahme „keine Grenze“', async () => {
    zeige({
      lesen: () =>
        Promise.resolve(stand(regeln({ an: true, min: 1, personen: { '8': [2, null] } }), 4)),
    });
    await aufgeklappt();
    await screen.findByRole('list', { name: 'Ausnahmen je Person' });
    expect(zeileVon('Ben Test').textContent).toContain('mind. 2-mal · keine Grenze');
  });

  it('ohne Mitglieder-Lader (Tests, alte Einbindung): nur die Werte für alle, keine Personen', async () => {
    zeige({ mitglieder: null, lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    expect(personenListe()).toBeNull();
    expect(screen.queryByRole('button', { name: /Ausnahme/ })).toBeNull();
    expect(screen.queryByText('Ausnahmen')).toBeNull();
    expect(knopf('Mindestens', 'mehr')).toBeTruthy();
  });

  it('Mitglieder nicht ladbar: Hinweis mit „Nochmal versuchen“, die Werte für alle bleiben bedienbar', async () => {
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
    expect(screen.queryByRole('button', { name: /Ausnahme für/ })).toBeNull();
    mehr('Mindestens');
    expect(wert('Mindestens')).toBe('1-mal');
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal versuchen' }));
    await screen.findByRole('list', { name: 'Ausnahmen je Person' });
  });
});

describe('Länge, Startmonat und Startjahr', () => {
  it('Länge geht von 1 bis 12 Monate; an den Grenzen sperrt der Knopf; der Text sagt „1 Monat“ und „im Monat“', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true, monate: 2 }), 1)) });
    await aufgeklappt();
    weniger('Länge');
    expect(wert('Länge')).toBe('1 Monat');
    expect(knopf('Länge', 'weniger').disabled).toBe(true);
    expect(screen.getByText('Mindestens im Monat')).toBeTruthy();
    mehr('Länge', 11);
    expect(wert('Länge')).toBe('12 Monate');
    expect(knopf('Länge', 'mehr').disabled).toBe(true);
    expect(screen.getByText('Mindestens in 12 Monaten')).toBeTruthy();
  });

  it('das Startjahr gibt es nur, wenn die Länge die 12 nicht teilt; es bietet heute −1 bis +1 und den gespeicherten Wert', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true, monate: 4 }), 1)) });
    await aufgeklappt();
    expect(startjahr()).toBeNull();
    mehr('Länge'); // 5 Monate
    const jahr = startjahr()!;
    expect(jahr).toBeTruthy();
    expect(Array.from(jahr.options, (o) => o.value)).toEqual(['2025', '2026', '2027']);
    expect(jahr.value).toBe('2026');
    mehr('Länge', 2); // 7 Monate – auch kein Teiler
    expect(startjahr()).toBeTruthy();
    weniger('Länge', 3); // 4 Monate – teilt wieder
    expect(startjahr()).toBeNull();
  });

  it('ein gespeichertes Startjahr außerhalb von heute ±1 bleibt wählbar', async () => {
    zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, monate: 5, start: 9, jahr: 2031 }), 1)),
    });
    await aufgeklappt();
    expect(Array.from(startjahr()!.options, (o) => o.value)).toEqual([
      '2025',
      '2026',
      '2027',
      '2031',
    ]);
    expect(startjahr()!.value).toBe('2031');
  });

  it('„jetzt … dann …“ rechnet mit dem heute der Gemeinde (hier 01.12.2026) und folgt jeder Änderung', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    const vorschau = () => screen.getByText(/^jetzt/).textContent;
    expect(vorschau()).toBe('jetzt Okt–Dez, dann Jan–Mär, Apr–Jun …');
    tippe(startmonat(), '9');
    // Sep–Nov, Dez–Feb (über den Jahreswechsel, mit Jahren), Mär–Mai, Jun–Aug.
    expect(vorschau()).toBe('jetzt Dez 2026–Feb 2027, dann Mär–Mai, Jun–Aug …');
    mehr('Länge'); // 4 Monate ab September: Sep–Dez
    expect(vorschau()).toBe('jetzt Sep–Dez, dann Jan–Apr, Mai–Aug …');
  });

  it('liegt heute vor dem ersten Abschnitt eines wandernden Zeitraums: „beginnt …“', async () => {
    zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, monate: 5, start: 1, jahr: 2027 }), 1)),
    });
    await aufgeklappt();
    expect(screen.getByText('beginnt Jan–Mai 2027')).toBeTruthy();
  });
});

describe('Mindestens und Höchstens', () => {
  it('der Satz zur Wirkung folgt dem Wert', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    expect(screen.getByText('Kein Mindestwert.')).toBeTruthy();
    expect(screen.getByText('Der Zauberstab schlägt so oft vor, wie es passt.')).toBeTruthy();
    mehr('Mindestens');
    expect(
      screen.getByText('Wer in 3 Monaten weniger als 1-mal dran war, kommt zuerst dran.'),
    ).toBeTruthy();
    mehr('Höchstens'); // keine Grenze → 1
    mehr('Höchstens'); // 2
    expect(
      screen.getByText('Nach 2-mal in 3 Monaten wird niemand mehr vorgeschlagen.'),
    ).toBeTruthy();
    weniger('Höchstens', 2); // 0
    expect(screen.getByText('Wird nie vorgeschlagen.')).toBeTruthy();
  });

  it('Höchstens: − von 0 geht auf „keine Grenze“, + von dort auf den Mindestwert (mindestens 1)', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true, min: 3, max: 4 }), 1)) });
    await aufgeklappt();
    weniger('Höchstens', 4); // 0
    expect(wert('Höchstens')).toBe('0-mal');
    weniger('Höchstens');
    expect(wert('Höchstens')).toBe('keine Grenze');
    expect(knopf('Höchstens', 'weniger').disabled).toBe(true);
    mehr('Höchstens');
    expect(wert('Höchstens')).toBe('3-mal');
    weniger('Höchstens', 4);
    mehr('Höchstens');
    mehr('Höchstens'); // ohne Mindestwert gilt 1
    cleanup();
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    mehr('Höchstens');
    expect(wert('Höchstens')).toBe('1-mal');
  });

  it('Mindestens sperrt bei 0 und 99', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true, min: 99 }), 1)) });
    await aufgeklappt();
    expect(knopf('Mindestens', 'mehr').disabled).toBe(true);
    weniger('Mindestens', 99);
    expect(wert('Mindestens')).toBe('0-mal');
    expect(knopf('Mindestens', 'weniger').disabled).toBe(true);
  });
});

describe('Speichern – genau ein Aufruf mit den Regeln', () => {
  it('einschalten und einstellen: ein Aufruf mit der gelesenen Version; die Leiste zählt eine Änderung und verschwindet danach', async () => {
    const { speichern } = zeige();
    await abschnitt();
    await waitFor(() => expect(schalter().getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(schalter());
    await aufgeklappt();
    mehr('Länge'); // 4 Monate
    tippe(startmonat(), '9');
    tippe(zweiDienste(), 'dienst');
    mehr('Mindestens');
    mehr('Höchstens', 3); // keine Grenze → 1 → 2 → 3
    const fenster = await personDazu('Ben Test');
    mehr('Ben Test: mindestens'); // wirksam 1 → 2
    fertig(fenster);
    expect(within(leiste()!).getByRole('status').textContent).toBe('1 Änderung nicht gespeichert');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(leiste()).toBeNull());
    expect(speichern).toHaveBeenCalledTimes(1);
    const [gruppe, neu, von, erwartet] = speichern.mock.calls[0];
    expect(gruppe).toBe(4);
    expect(neu).toEqual({
      ziel: {
        an: true,
        monate: 4,
        start: 9,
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

  it('eine Länge, die die 12 nicht teilt, schreibt Startmonat UND Startjahr', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)),
    });
    await aufgeklappt();
    mehr('Länge', 2); // 5 Monate
    tippe(startmonat(), '9');
    tippe(startjahr()!, '2027');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][1].ziel).toMatchObject({ monate: 5, start: 9, jahr: 2027 });
    expect(zauberRegelnAus(speichern.mock.calls[0][1])).toEqual(speichern.mock.calls[0][1]);
  });

  it('✕ nimmt die Person heraus; ohne Änderung gegenüber dem Gespeicherten keine Leiste', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, personen: { '8': [2, 3] } }), 3)),
    });
    await aufgeklappt();
    await screen.findByRole('list', { name: 'Ausnahmen je Person' });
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
      const liste = await screen.findByRole('list', { name: 'Ausnahmen je Person' });
      expect(await within(liste).findByText('Anna Test 46')).toBeTruthy();
      expect(within(liste).getAllByText(/nicht in der Gruppe/)).toHaveLength(1);
      expect(zeileVon('Anna Test 46').textContent).toContain('mind. 2-mal · keine Grenze');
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

    it('kommt kein Name (Fehler beim Laden), heißt sie „Person 46“ – die Liste bleibt bedienbar', async () => {
      zeige({ lesen: MIT_ANNA, namen: () => Promise.reject(new Error('Netz')) });
      await aufgeklappt();
      await screen.findByText('Person 46');
      expect(screen.queryByRole('alert')).toBeNull();
      expect(zeileVon('Person 46').textContent).toContain('mind. 2-mal');
      expect(zeileVon('Ben Test').textContent).toContain('mind. 2-mal · max. 3-mal');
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
      await screen.findByRole('list', { name: 'Ausnahmen je Person' });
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
  it('Mindestwert über Höchstwert (alle): Hinweis an der Zeile, nichts wird still geradegerückt, „Speichern“ gesperrt; korrigiert geht es', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, min: 2, max: 2 }), 1)),
    });
    await aufgeklappt();
    mehr('Mindestens'); // 3 gegen höchstens 2
    expect(
      (await screen.findAllByText('Der Mindestwert ist größer als der Höchstwert.')).length,
    ).toBeGreaterThan(0);
    // Beide Werte stehen so da, wie sie gesetzt wurden.
    expect(wert('Mindestens')).toBe('3-mal');
    expect(wert('Höchstens')).toBe('2-mal');
    expect(speichernKnopf().disabled).toBe(true);
    fireEvent.click(speichernKnopf());
    expect(speichern).not.toHaveBeenCalled();
    mehr('Höchstens');
    expect(screen.queryByText('Der Mindestwert ist größer als der Höchstwert.')).toBeNull();
    expect(speichernKnopf().disabled).toBe(false);
  });

  it('wirksam geprüft: Person mit Mindestwert 3 gegen den Höchstwert 2 für alle – Fehler in ihrer Zeile UND im Fenster', async () => {
    const { speichern } = zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, max: 2 }), 1)),
    });
    await aufgeklappt();
    const fenster = await personDazu('Ben Test');
    mehr('Ben Test: mindestens', 3);
    expect(within(fenster).getByRole('alert').textContent).toBe(
      'Der Mindestwert ist größer als der Höchstwert.',
    );
    fertig(fenster);
    expect(within(zeileVon('Ben Test')).getByRole('alert').textContent).toBe(
      'Der Mindestwert ist größer als der Höchstwert.',
    );
    expect(speichernKnopf().disabled).toBe(true);
    expect(speichern).not.toHaveBeenCalled();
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
    expect(within(a).queryByRole('button', { name: 'Wie oft je Person' })).toBeNull();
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
    expect(screen.queryByRole('button', { name: 'Wie oft je Person' })).toBeNull();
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
    expect(wert('Mindestens')).toBe('5-mal');
    expect(wert('Höchstens')).toBe('6-mal');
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
    mehr('Mindestens', 2);
    gruppeWaehlen('Technik');
    await screen.findByRole('button', { name: 'Verwerfen und wechseln' });
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(wert('Mindestens')).toBe('2-mal');
    expect(lesen).toHaveBeenCalledTimes(1);
    gruppeWaehlen('Technik');
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() => expect(wert('Mindestens')).toBe('7-mal'));
    expect(lesen).toHaveBeenLastCalledWith(5);
  });

  it('ohne Änderungen wechselt es ohne Rückfrage', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    gruppeWaehlen('Technik');
    expect(screen.queryByRole('button', { name: 'Verwerfen und wechseln' })).toBeNull();
  });
});

describe('Ausnahmen für eine Person', () => {
  const MIT_BEN = () =>
    Promise.resolve(stand(regeln({ an: true, min: 1, max: 3, personen: { '8': [2, 3] } }), 2));

  it('„+“ bietet nur Mitglieder ohne eigene Zeile an; danach öffnet das Fenster der Person mit dem Satz zu den Werten für alle', async () => {
    zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    fireEvent.click(await screen.findByRole('button', { name: '+ Ausnahme für eine Person' }));
    const wahl = await screen.findByRole('dialog', { name: 'Ausnahme für …' });
    expect(within(wahl).queryByRole('button', { name: 'Ben Test' })).toBeNull();
    fireEvent.click(within(wahl).getByRole('button', { name: 'Carla Test' }));
    const fenster = await screen.findByRole('dialog', { name: 'Carla Test' });
    expect(
      within(fenster).getByText('Andere Werte als für alle (mind. 1-mal · max. 3-mal)'),
    ).toBeTruthy();
    // Die Anzeige ist der wirksame Wert: der für alle.
    expect(wert('Carla Test: mindestens')).toBe('1-mal');
    expect(wert('Carla Test: höchstens')).toBe('3-mal');
    fertig(fenster);
    // Alle haben jetzt (vorübergehend) eine Zeile – nach „Fertig“ ohne Änderung ist Carla wieder frei.
    await screen.findByRole('button', { name: '+ Ausnahme für eine Person' });
  });

  it('neue Person, Fenster ohne jede Änderung geschlossen: die Zeile verschwindet wieder, es gibt keine Änderung', async () => {
    const { speichern } = zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    const fenster = await personDazu('Carla Test');
    expect(leiste()).toBeNull();
    fertig(fenster);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Carla Test')).toBeNull();
    expect(personenListe()).toBeTruthy(); // Ben bleibt
    expect(leiste()).toBeNull();
    expect(speichern).not.toHaveBeenCalled();
  });

  it('neue Person mit einer Änderung: die Zeile bleibt und zeigt „mind. … · max. …“ mit den wirksamen Werten', async () => {
    const { speichern } = zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    const fenster = await personDazu('Carla Test');
    mehr('Carla Test: mindestens'); // 1 → 2, eigener Wert
    fertig(fenster);
    expect(zeileVon('Carla Test').textContent).toContain('mind. 2-mal · max. 3-mal');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][1].ziel.personen).toEqual({ '8': [2, 3], '11': [2, null] });
  });

  it('„Ändern“ öffnet das Fenster der Person; ein Druck setzt ihren eigenen Wert, der Gruppenwert bleibt', async () => {
    const { speichern } = zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    fireEvent.click(await screen.findByRole('button', { name: 'Ben Test: Werte ändern' }));
    const fenster = await screen.findByRole('dialog', { name: 'Ben Test' });
    expect(wert('Ben Test: mindestens')).toBe('2-mal');
    weniger('Ben Test: höchstens'); // 3 → 2
    fertig(fenster);
    expect(zeileVon('Ben Test').textContent).toContain('mind. 2-mal · max. 2-mal');
    expect(wert('Höchstens')).toBe('3-mal');
    fireEvent.click(speichernKnopf());
    await waitFor(() => expect(speichern).toHaveBeenCalledTimes(1));
    expect(speichern.mock.calls[0][1].ziel).toMatchObject({
      max: 3,
      personen: { '8': [2, 2] },
    });
  });

  it('bei einem Höchstwert für alle gibt es für eine Person kein „keine Grenze“ – − hört bei 0 auf', async () => {
    zeige({ lesen: MIT_BEN });
    await aufgeklappt();
    const fenster = await personDazu('Carla Test');
    expect(wert('Carla Test: höchstens')).toBe('3-mal');
    weniger('Carla Test: höchstens', 3);
    expect(wert('Carla Test: höchstens')).toBe('0-mal');
    expect(knopf('Carla Test: höchstens', 'weniger').disabled).toBe(true);
    fertig(fenster);
  });

  it('gilt für alle „keine Grenze“, zeigt die Person „keine Grenze“; + setzt dann 1 und − geht nicht zurück', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true }), 1)) });
    await aufgeklappt();
    const fenster = await personDazu('Carla Test');
    expect(wert('Carla Test: höchstens')).toBe('keine Grenze');
    expect(knopf('Carla Test: höchstens', 'weniger').disabled).toBe(true);
    mehr('Carla Test: höchstens');
    expect(wert('Carla Test: höchstens')).toBe('1-mal');
    weniger('Carla Test: höchstens');
    weniger('Carla Test: höchstens');
    expect(wert('Carla Test: höchstens')).toBe('0-mal');
    expect(knopf('Carla Test: höchstens', 'weniger').disabled).toBe(true);
    fertig(fenster);
  });

  it('wer nicht in der Gruppe ist, wird nach dem ✕ nicht wieder angeboten', async () => {
    zeige({
      lesen: () => Promise.resolve(stand(regeln({ an: true, personen: { '46': [2, null] } }), 3)),
    });
    await aufgeklappt();
    fireEvent.click(await screen.findByRole('button', { name: 'Person 46: wieder wie alle' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Ausnahme für eine Person' }));
    const fenster = await screen.findByRole('dialog', { name: 'Ausnahme für …' });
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
      'Wie oft je Person',
      'In Folge',
      'Zuerst planen',
      'Gesperrte Plätze',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Erklärung verbergen' }));
    expect(screen.queryByText(/rechnet wie ChurchTools/)).toBeNull();
  });

  it('Fehler bleiben bei zugeklappter Erklärung sichtbar – auch wenn die Regel mit einem ungültigen Wert ausgeschaltet wird', async () => {
    zeige({ lesen: () => Promise.resolve(stand(regeln({ an: true, min: 2, max: 2 }), 1)) });
    await aufgeklappt();
    mehr('Mindestens');
    expect(screen.getByRole('alert').textContent).toBe(
      'Der Mindestwert ist größer als der Höchstwert.',
    );
    fireEvent.click(schalter());
    // „Speichern“ ist gesperrt – der Grund muss zu sehen sein, obwohl die Zeilen weg sind.
    expect(speichernKnopf().disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toMatch(/noch ein Wert ungültig/);
    fireEvent.click(schalter());
    mehr('Höchstens');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

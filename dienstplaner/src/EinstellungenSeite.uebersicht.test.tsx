// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import type { Versioniert } from '@shared/ct/versionierterWert';
import { standardInhalt, type AbfragenStand } from '@shared/dienstplan/abfragenSpeicher';
import { standardRegeln, type ZauberRegeln } from '@shared/dienstplan/zauberRegeln';
import type { ZauberRegelnStand } from '@shared/dienstplan/zauberRegelnSpeicher';
import { rechnerText } from '@shared/propresenter/ablage';
import { EinstellungenSeite } from './EinstellungenSeite';
import type { PpAblage } from './ladePropresenter';
import type { EinstellungenBereich } from './reiter';
import { EINRICHTEN_OHNE_RECHT } from './propresenterTexte';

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
 * **Übersicht und Unterseiten der Einstellungen** (EO-1): wer welche Zeilen sieht, was beim Wechsel der Unterseite bestehen
 * bleibt, die EINE Gruppenwahl samt EINER Rückfrage, die Leiste auf jeder Seite, die einmal gelesene ProPresenter-Ablage und der
 * Rollbereich oben. Die Texte der Stand-Zeilen prüft `einstellungenStand.test.ts`, die Inhalte der Bereiche die anderen
 * `EinstellungenSeite.*.test.tsx`.
 */
const ICH = { personId: 1, name: 'Alwin' };
const MUSIK: Dienstgruppe = { id: 4, name: 'Musik', fuerAlle: false };
const TECHNIK: Dienstgruppe = { id: 5, name: 'Technik', fuerAlle: false };

const version = <T,>(inhalt: T, v: number): Versioniert<T> => ({
  version: v,
  zeit: 'z',
  von: { personId: 2, name: 'Bea' },
  inhalt,
});
const abfragenStand = (): AbfragenStand => ({
  inhalt: standardInhalt(),
  gespeichert: null,
  unlesbar: false,
  fehler: null,
});
const zauberStand = (inhalt: ZauberRegeln = standardRegeln()): ZauberRegelnStand => ({
  inhalt,
  gespeichert: version(inhalt, 1),
  unlesbar: false,
  fehler: null,
});
const betriebsartLesen = () =>
  Promise.resolve({
    betriebsart: STANDARD_BETRIEBSART,
    leitungSteuert: true,
    gespeichert: null,
    unlesbar: false,
    fehler: null,
  });

const JETZT = Date.now();
const eineBruecke: PpAblage = {
  kategorie: 148,
  jetzt: JETZT,
  werte: [
    {
      id: 1,
      dataCategoryId: 148,
      value: rechnerText({
        kennung: '3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e51',
        name: 'Mac-mini-von-ECG',
        zeit: JETZT - 20_000,
        version: { bruecke: '0.1.0', pp: 'ProPresenter 22' },
        termin: null,
        abgleich: null,
        pause: [],
        offen: [],
        quittung: null,
      }),
    },
  ],
};

interface Optionen {
  bereich?: EinstellungenBereich | null;
  darfAendern?: boolean;
  gruppen?: Dienstgruppe[];
  ppLesen?: () => Promise<PpAblage>;
  zauber?: boolean;
  zauberLesen?: (id: number) => Promise<ZauberRegelnStand>;
  onBereich?: (b: EinstellungenBereich | null) => void;
  /** Je Gruppe immer dasselbe Stand-Objekt liefern (wie ein Zwischenspeicher) – dann verrät nur `verwerfen()`, ob ein Entwurf noch lebt. */
  stabil?: boolean;
}

function zeige(o: Optionen = {}) {
  const abfrageStaende = new Map<number, AbfragenStand>();
  const zauberStaende = new Map<number, ZauberRegelnStand>();
  const abfrageLesen = vi.fn((id: number) => {
    if (!o.stabil) return Promise.resolve(abfragenStand());
    if (!abfrageStaende.has(id)) abfrageStaende.set(id, abfragenStand());
    return Promise.resolve(abfrageStaende.get(id)!);
  });
  const zauberLesen = vi.fn(
    o.zauberLesen ??
      ((id: number) => {
        if (!o.stabil) return Promise.resolve(zauberStand());
        if (!zauberStaende.has(id)) zauberStaende.set(id, zauberStand());
        return Promise.resolve(zauberStaende.get(id)!);
      }),
  );
  const ppLesen = vi.fn(
    o.ppLesen ?? (() => Promise.resolve({ kategorie: null, werte: [], jetzt: 0 })),
  );
  const onBereich = o.onBereich ?? vi.fn();
  const seite = (bereich: EinstellungenBereich | null) => (
    <EinstellungenSeite
      bereich={bereich}
      onBereich={onBereich}
      darfAendern={o.darfAendern ?? true}
      ich={ICH}
      abfragen={{
        anschluss: {
          lesen: abfrageLesen,
          speichern: () => Promise.resolve({ ok: true, daten: null }),
          ich: ICH,
        },
        gruppen: o.gruppen ?? [MUSIK, TECHNIK],
        heute: '2026-12-01',
      }}
      zauber={
        o.zauber === false
          ? undefined
          : { lesen: zauberLesen, speichern: () => Promise.resolve({ ok: true, daten: null }) }
      }
      lesen={betriebsartLesen}
      ppLesen={ppLesen}
      brueckeOffen
    />
  );
  const ansicht = render(seite(o.bereich === undefined ? null : o.bereich));
  const gehe = (b: EinstellungenBereich | null) => ansicht.rerender(seite(b));
  return { abfrageLesen, zauberLesen, ppLesen, onBereich, gehe, ansicht };
}

const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
const zeile = (name: RegExp) => screen.findByRole('button', { name });
const gruppeWaehlen = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: /Dienstgruppe wählen/ }));
  fireEvent.click(screen.getByRole('option', { name }));
};
const zeilenNamen = () =>
  screen
    .getAllByRole('button')
    .map((k) => within(k).queryByText(/./, { selector: 'b' })?.textContent)
    .filter((t): t is string => !!t);

afterEach(cleanup);

describe('Übersicht', () => {
  it('Planer: drei Blöcke – „Für mich“, die Dienstgruppe (die Überschrift ist die Wahl), „Für alle“ – in der Reihenfolge der Bereiche', async () => {
    zeige({ ppLesen: () => Promise.resolve(eineBruecke) });
    await zeile(/Bildschirme/);
    await zeile(/^ProPresenter/);
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Einstellungen',
      'Für mich',
      'Musik',
      'Für alle',
    ]);
    expect(zeilenNamen()).toEqual([
      'Meine Anzeige',
      'Verfügbarkeit fragen',
      'Erinnerungen per Mail',
      'Zauberstab',
      'Live-Ansicht',
      'ProPresenter',
      'Bildschirme',
    ]);
    expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Musik' })).toBeTruthy();
  });

  it('Planer ohne Brücke: keine Zeile „ProPresenter“; ohne Zauberstab-Anschluss keine Zeile „Zauberstab“', async () => {
    zeige({ zauber: false });
    await zeile(/Bildschirme/);
    expect(zeilenNamen()).toEqual([
      'Meine Anzeige',
      'Verfügbarkeit fragen',
      'Erinnerungen per Mail',
      'Live-Ansicht',
      'Bildschirme',
    ]);
  });

  it('Mitglied: nur „Meine Anzeige“ und „Live-Ansicht“ – und ProPresenter, wenn es Rechner gibt', async () => {
    zeige({ darfAendern: false });
    await zeile(/Live-Ansicht/);
    expect(zeilenNamen()).toEqual(['Meine Anzeige', 'Live-Ansicht']);
    expect(screen.queryByRole('heading', { name: 'Musik' })).toBeNull();
    cleanup();
    zeige({ darfAendern: false, ppLesen: () => Promise.resolve(eineBruecke) });
    await zeile(/^ProPresenter/);
    expect(zeilenNamen()).toEqual(['Meine Anzeige', 'Live-Ansicht', 'ProPresenter']);
  });

  it('eine Dienstgruppe: ihr Name ohne Knopf', async () => {
    zeige({ gruppen: [MUSIK] });
    await zeile(/Zauberstab/);
    expect(screen.getByRole('heading', { level: 3, name: 'Musik' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Dienstgruppe wählen/ })).toBeNull();
  });

  it('ein Tipp auf eine Zeile meldet den Bereich, „Zurück zu Einstellungen“ die Übersicht', async () => {
    const onBereich = vi.fn();
    const { gehe } = zeige({ onBereich });
    fireEvent.click(await zeile(/Zauberstab/));
    expect(onBereich).toHaveBeenLastCalledWith('zauberstab');
    gehe('zauberstab');
    fireEvent.click(await screen.findByRole('button', { name: 'Zurück zu Einstellungen' }));
    expect(onBereich).toHaveBeenLastCalledWith(null);
  });

  it('die Stand-Zeilen zeigen den gelesenen Stand – und „Wird geladen …“ davor, nie einen Standard als gelesen', async () => {
    const offen: { weiter: (s: ZauberRegelnStand) => void } = { weiter: () => {} };
    zeige({
      zauberLesen: () =>
        new Promise<ZauberRegelnStand>((r) => {
          offen.weiter = r;
        }),
    });
    const z = await zeile(/Zauberstab/);
    await waitFor(() => expect(z.textContent).toContain('Wird geladen …'));
    offen.weiter(zauberStand());
    await waitFor(() => expect(z.textContent).toContain('Ohne eigene Regeln'));
    expect((await zeile(/Erinnerungen per Mail/)).textContent).toContain('Aus');
    expect((await zeile(/Verfügbarkeit fragen/)).textContent).toContain('Ja · Vielleicht · Nein');
    expect((await zeile(/Live-Ansicht/)).textContent).toContain(
      'Bis Beginn nach der Uhr, ab Beginn klicken',
    );
    expect((await zeile(/Meine Anzeige/)).textContent).toContain('Alles wird gezeigt');
  });
});

describe('Wechsel der Unterseite', () => {
  it('eine Änderung bleibt: Live-Ansicht ändern → Übersicht → andere Unterseite → zurück; Punkt in der Zeile, die Leiste auf jeder Seite', async () => {
    const { gehe } = zeige({ bereich: 'live' });
    fireEvent.click(await screen.findByRole('radio', { name: /Von Anfang an klicken/ }));
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    gehe(null);
    expect(leiste()).not.toBeNull();
    const live = await zeile(/Live-Ansicht/);
    expect(within(live).getByRole('img', { name: 'nicht gespeichert' })).toBeTruthy();
    expect(live.textContent).toContain('Von Anfang an klicken');
    gehe('anzeige');
    expect(leiste()).not.toBeNull();
    gehe('live');
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /Von Anfang an klicken/ }))
        .checked,
    ).toBe(true);
  });

  it('das noch nicht übernommene Stichwort im Zauberstab geht beim Zurück nicht verloren – ohne dass das Feld verlassen wurde', async () => {
    const { gehe } = zeige({ bereich: 'zauberstab' });
    fireEvent.click(await screen.findByRole('button', { name: 'Wichtige Termine zuerst planen' }));
    const feld = screen.getByRole<HTMLInputElement>('textbox', { name: 'Neues Stichwort' });
    fireEvent.change(feld, { target: { value: 'Abendmahl' } });
    // kein Blur, kein Enter: die Unterseite wird einfach verlassen
    gehe(null);
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
    gehe('zauberstab');
    expect(await screen.findByText('Abendmahl')).toBeTruthy();
  });

  it('ein ungültiges Stichwort bleibt im Feld stehen, samt Fehler', async () => {
    const { gehe } = zeige({ bereich: 'zauberstab' });
    fireEvent.click(await screen.findByRole('button', { name: 'Wichtige Termine zuerst planen' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Neues Stichwort' }), {
      target: { value: 'x' },
    });
    gehe(null);
    gehe('zauberstab');
    expect(
      (await screen.findByRole<HTMLInputElement>('textbox', { name: 'Neues Stichwort' })).value,
    ).toBe('x');
  });

  it('der Rollbereich steht nach dem Wechsel oben', async () => {
    const stand = zeige();
    stand.ansicht.unmount();
    const huelle = document.createElement('div');
    huelle.style.overflowY = 'auto';
    document.body.appendChild(huelle);
    const seite = (b: EinstellungenBereich | null) => (
      <EinstellungenSeite
        bereich={b}
        darfAendern={false}
        ich={ICH}
        lesen={betriebsartLesen}
        ppLesen={() => Promise.resolve({ kategorie: null, werte: [], jetzt: 0 })}
      />
    );
    const ansicht = render(seite(null), {
      container: huelle.appendChild(document.createElement('div')),
    });
    await screen.findByRole('button', { name: /Live-Ansicht/ });
    huelle.scrollTop = 240;
    ansicht.rerender(seite('anzeige'));
    expect(huelle.scrollTop).toBe(0);
    huelle.scrollTop = 240;
    ansicht.rerender(seite(null));
    expect(huelle.scrollTop).toBe(0);
    ansicht.unmount();
    huelle.remove();
  });
});

describe('EINE Gruppenwahl', () => {
  it('ohne Ungespeichertes: sofort, beide Bereiche lesen die neue Gruppe – keine Rückfrage', async () => {
    const { abfrageLesen, zauberLesen } = zeige();
    await zeile(/Zauberstab/);
    await waitFor(() => expect(zauberLesen).toHaveBeenCalledWith(4));
    gruppeWaehlen('Technik');
    await waitFor(() => expect(abfrageLesen).toHaveBeenLastCalledWith(5));
    await waitFor(() => expect(zauberLesen).toHaveBeenLastCalledWith(5));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Technik' })).toBeTruthy();
  });

  it('ein angefangenes, ungültiges Stichwort wandert nicht in die neue Gruppe mit (es zählt nicht als Änderung, also ohne Rückfrage)', async () => {
    const mitVorrang: ZauberRegeln = {
      ...standardRegeln(),
      vorrang: { ...standardRegeln().vorrang, an: true, woerter: ['Gebetsabend'] },
    };
    const { zauberLesen } = zeige({
      bereich: 'zauberstab',
      zauberLesen: () => Promise.resolve(zauberStand(mitVorrang)),
    });
    const feld = () => screen.findByRole<HTMLInputElement>('textbox', { name: 'Neues Stichwort' });
    fireEvent.change(await feld(), { target: { value: 'x' } });
    gruppeWaehlen('Technik');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await waitFor(() => expect(zauberLesen).toHaveBeenLastCalledWith(5));
    expect((await feld()).value).toBe('');
  });

  it('Ungespeichertes in den Erinnerungen: EINE Frage mit dem Gruppennamen; „Verwerfen“ setzt BEIDE Bereiche zurück und liest die neue Gruppe', async () => {
    const { abfrageLesen, zauberLesen, gehe } = zeige({ bereich: 'verfuegbarkeit' });
    fireEvent.click(await screen.findByRole('radio', { name: /Nur abwesend/ }));
    gehe(null);
    gruppeWaehlen('Technik');
    const frage = await screen.findAllByRole('alertdialog', { name: 'Änderungen verwerfen?' });
    expect(frage).toHaveLength(1);
    expect(frage[0].textContent).toContain('Musik');
    expect(frage[0].textContent).toContain('Technik');
    // Abbrechen: alles bleibt
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Musik' })).toBeTruthy();
    expect(leiste()).not.toBeNull();
    // Verwerfen
    gruppeWaehlen('Technik');
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() => expect(abfrageLesen).toHaveBeenLastCalledWith(5));
    await waitFor(() => expect(zauberLesen).toHaveBeenLastCalledWith(5));
    expect(leiste()).toBeNull();
    expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Technik' })).toBeTruthy();
  });

  it('Ungespeichertes NUR im Zauberstab: ebenfalls eine Frage; danach sind beide Bereiche auf der neuen Gruppe und ohne Änderung', async () => {
    const { abfrageLesen, zauberLesen, gehe } = zeige({ bereich: 'zauberstab' });
    fireEvent.click(await screen.findByRole('button', { name: 'Nicht zu oft hintereinander' }));
    expect(leiste()).not.toBeNull();
    gehe(null);
    gruppeWaehlen('Technik');
    expect(
      await screen.findAllByRole('alertdialog', { name: 'Änderungen verwerfen?' }),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() => expect(zauberLesen).toHaveBeenLastCalledWith(5));
    await waitFor(() => expect(abfrageLesen).toHaveBeenLastCalledWith(5));
    expect(leiste()).toBeNull();
  });

  it('„Verwerfen“ wirft den Entwurf der alten Gruppe wirklich weg – auch bei der Rückkehr zu ihr (Erinnerungen)', async () => {
    const { gehe } = zeige({ bereich: 'verfuegbarkeit', stabil: true });
    const nurAbwesend = await screen.findByRole('radio', { name: /Nur abwesend/ });
    fireEvent.click(nurAbwesend);
    expect(leiste()).not.toBeNull();
    gehe(null);
    gruppeWaehlen('Technik');
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Technik' })).toBeTruthy(),
    );
    gruppeWaehlen('Musik');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Musik' })).toBeTruthy(),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(leiste()).toBeNull();
  });

  it('„Verwerfen“ wirft den Entwurf der alten Gruppe wirklich weg – auch bei der Rückkehr zu ihr (Zauberstab)', async () => {
    const { gehe } = zeige({ bereich: 'zauberstab', stabil: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Nicht zu oft hintereinander' }));
    expect(leiste()).not.toBeNull();
    gehe(null);
    gruppeWaehlen('Technik');
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Technik' })).toBeTruthy(),
    );
    gruppeWaehlen('Musik');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Musik' })).toBeTruthy(),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(leiste()).toBeNull();
  });

  it('Änderungen an der Live-Ansicht lösen keine Frage aus und bleiben beim Gruppenwechsel stehen', async () => {
    const { gehe } = zeige({ bereich: 'live' });
    fireEvent.click(await screen.findByRole('radio', { name: /Von Anfang an klicken/ }));
    gehe(null);
    gruppeWaehlen('Technik');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Dienstgruppe wählen: Technik' })).toBeTruthy(),
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(leiste()?.textContent).toContain('1 Änderung nicht gespeichert');
  });

  it('die Wahl steht auch auf den Unterseiten der drei Bereiche – und bei Live-Ansicht ein leiser Satz „Für alle“', async () => {
    const { gehe } = zeige({ bereich: 'erinnerungen' });
    expect(await screen.findByRole('button', { name: 'Dienstgruppe wählen: Musik' })).toBeTruthy();
    gehe('live');
    expect(await screen.findByText('Für alle')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Dienstgruppe wählen/ })).toBeNull();
    gehe('anzeige');
    expect(await screen.findByText('Nur für mich')).toBeTruthy();
  });
});

describe('Leiste', () => {
  it('ungültige Zauberstab-Felder: Speichern gesperrt – und die Leiste sagt es auch auf einer anderen Seite', async () => {
    const { gehe } = zeige({
      bereich: 'zauberstab',
      zauberLesen: () =>
        Promise.resolve(
          zauberStand({ ...standardRegeln(), ziel: { ...standardRegeln().ziel, an: true } }),
        ),
    });
    await screen.findByRole('group', { name: 'Länge' });
    // Höchstens 1, Mindestens 2: der Mindestwert liegt über dem Höchstwert.
    for (const [label, mal] of [
      ['Höchstens', 1],
      ['Mindestens', 2],
    ] as const)
      for (let i = 0; i < mal; i++)
        fireEvent.click(screen.getByRole('button', { name: `${label} mehr` }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' }).disabled).toBe(
      true,
    );
    // auf der Zauberstab-Seite nennen die Felder selbst den Fehler – kein Hinweis in der Leiste
    expect(leiste()?.textContent).not.toContain('bitte die markierten Felder prüfen');
    gehe(null);
    expect(leiste()?.textContent).toContain('Zauberstab: bitte die markierten Felder prüfen');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' }).disabled).toBe(
      true,
    );
    gehe('live');
    expect(leiste()?.textContent).toContain('Zauberstab: bitte die markierten Felder prüfen');
  });
});

describe('ProPresenter', () => {
  it('die Ablage wird einmal gelesen – Übersicht → Unterseite → Übersicht liest nicht noch einmal', async () => {
    const { ppLesen, gehe } = zeige({ ppLesen: () => Promise.resolve(eineBruecke) });
    await zeile(/^ProPresenter/);
    expect(ppLesen).toHaveBeenCalledTimes(1);
    gehe('propresenter');
    await screen.findByRole('list', { name: /Mac-mini-von-ECG/ });
    gehe(null);
    await zeile(/^ProPresenter/);
    expect(ppLesen).toHaveBeenCalledTimes(1);
  });

  it('Adresse ohne Brücke: erst „Wird geladen …“, dann der Satz, wer einrichten kann (A17-6d)', async () => {
    let fertig: (a: PpAblage) => void = () => {};
    zeige({
      bereich: 'propresenter',
      ppLesen: () =>
        new Promise<PpAblage>((r) => {
          fertig = r;
        }),
    });
    expect(await screen.findByText('Wird geladen …')).toBeTruthy();
    fertig({ kategorie: null, werte: [], jetzt: 0 });
    expect(await screen.findByText(EINRICHTEN_OHNE_RECHT)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'ProPresenter' })).toBeTruthy();
  });
});

describe('Unterseite, die man nicht sehen darf', () => {
  it('Mitglied auf „zauberstab“, „bildschirme“, „erinnerungen“: die Übersicht', async () => {
    for (const b of ['zauberstab', 'bildschirme', 'erinnerungen', 'verfuegbarkeit'] as const) {
      zeige({ darfAendern: false, bereich: b });
      await screen.findByRole('heading', { level: 2, name: 'Einstellungen' });
      expect(screen.queryByRole('button', { name: 'Zurück zu Einstellungen' })).toBeNull();
      cleanup();
    }
  });
});

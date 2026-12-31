// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { einstellungenAlsText, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import {
  aufmerksamkeit,
  einteilen,
  veranstaltungAus,
  type Belegung,
  type Veranstaltung,
  type VeranstaltungRoh,
} from '@shared/anmeldung/uebersicht';
import type { MeineGruppe } from '@shared/ct/gruppen';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { plusTage } from '@shared/ct/datum';
import type { NachweisEinstellungen } from '@shared/anmeldung/nachweise';
import { plusJahre } from '@shared/anmeldung/nachweisStand';
import type { NachweisEinstiegDaten } from './nachweisArten';
import type { NachweisArtMitPersonen, NachweisPerson } from './nachweisPersonen';
import { offeneAufgabe } from './nachweisArten.testutil';
import { Startseite } from './Startseite';
import * as E from './einrichten';
import * as A from './archiv';
import * as AB from './ablaeufe';
import type { Aenderung } from './Rueckgaengig';
import type { Start } from './start';
import type { ReiterId } from './reiter';
import type { Uebersicht } from './veranstaltungen';

/**
 * Die Startseite (A2, #480). Die Übersicht entsteht mit denselben Regeln wie im Betrieb
 * (`veranstaltungAus`, `einteilen`, `aufmerksamkeit`) – nicht als handgeschriebenes Ergebnis.
 */
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  loeschenEndgueltig: vi.fn(),
  einstellungenVon: vi.fn(),
  anmeldungenIn: vi.fn(),
  anfrageRegelVon: vi.fn(async () => ({ an: false, haelt: false })),
}));
vi.mock('./archiv', () => ({ insArchiv: vi.fn() }));
vi.mock('./ablaeufe', async (original) => ({
  ...(await original<typeof import('./ablaeufe')>()),
  ablaeufeNachholen: vi.fn(),
}));
const ei = vi.mocked(E);
const ar = vi.mocked(A);
const ab = vi.mocked(AB);

const HEUTE = '2026-10-12';
const JETZT = new Date('2026-10-12T10:00:00Z');

function beschreibung(beginn: string, betragCent = 0, bezahlt?: number): string {
  const e: OeffentlicheEinstellungen = {
    ...neueEinstellungen('einfach'),
    termin: { beginn, ende: null, ort: 'Gemeindesaal', terminId: null },
    preis: {
      ...neueEinstellungen('einfach').preis,
      grundpreis: { art: 'fest', betragCent, gilt: 'person', auswahlName: '', optionen: [] },
    },
    ctFelder: bezahlt ? { bezahlt } : {},
  };
  return einstellungenAlsText(e);
}

function v(
  roh: Omit<VeranstaltungRoh, 'beschreibung'> & { beginn: string; betragCent?: number },
  belegung: Belegung | null,
  max: number | null = 20,
): Veranstaltung {
  const x = veranstaltungAus(
    { ...roh, beschreibung: beschreibung(roh.beginn, roh.betragCent, 73) },
    {
      maxPlaetze: max,
      anmeldungAb: '2026-10-01T00:00:00Z',
      anmeldungBis: '2026-10-30T22:00:00Z',
      warteliste: true,
    },
    belegung,
    HEUTE,
    JETZT,
  );
  if (!x) throw new Error('keine Veranstaltung');
  return x;
}

const GRUPPEN: MeineGruppe[] = [
  { id: 9, name: 'Lobpreisteam', leitung: true },
  { id: 7, name: 'Technik', leitung: false },
];
const START: Start = { vorname: 'Alwin', gemeinde: 'ECG', gruppen: GRUPPEN };

function uebersicht(
  verborgen = new Map([
    [9, 0],
    [7, 0],
  ]),
): Uebersicht {
  const liste = [
    v(
      { id: 40, name: 'Lobpreisabend', gruppeId: 9, statusId: 1, beginn: '2026-11-01T19:00' },
      { aktiv: 5, wartend: 2, unbezahlt: null },
      6,
    ),
    v(
      {
        id: 46,
        name: 'Freizeit',
        gruppeId: 9,
        statusId: 1,
        beginn: '2026-11-20T18:00',
        betragCent: 6552,
      },
      { aktiv: 4, wartend: 0, angefragt: 3, unbezahlt: 3 },
    ),
    v({ id: 43, name: 'Workshop', gruppeId: 9, statusId: 2, beginn: '2026-12-05T10:00' }, null),
    v(
      {
        id: 52,
        name: 'Grundkurs',
        gruppeId: 7,
        statusId: 1,
        beginn: '2026-11-14T09:30',
        betragCent: 1200,
      },
      { aktiv: 2, wartend: 0, unbezahlt: 2 },
      12,
    ),
    v({ id: 49, name: 'Schulung', gruppeId: 7, statusId: 1, beginn: '2026-09-19T10:00' }, null),
  ];
  return {
    einteilung: einteilen(liste),
    hinweise: aufmerksamkeit(liste, [], new Set([9])),
    offen: new Map([
      [9, 3],
      [7, 1],
    ]),
    verborgen,
  };
}

/** Der Reiter, den `zeigen` gerade zeichnet, und das Umschalten auf einen anderen – für Tests, die zwei Reiter brauchen. */
let wechseln: (r: ReiterId) => void = () => {};

function zeigen(u = uebersicht(), reiter: ReiterId = 'start') {
  const oeffnen = vi.fn();
  const seite = (r: ReiterId) => (
    <Startseite
      start={START}
      uebersicht={u}
      heute={HEUTE}
      zeitzone="Europe/Berlin"
      reiter={r}
      onReiter={vi.fn()}
      onOeffnen={oeffnen}
    />
  );
  const { rerender } = render(seite(reiter));
  wechseln = (r) => rerender(seite(r));
  return oeffnen;
}

const abschnitt = (name: string) => screen.getByRole('region', { name });

/** Seit A3b stehen die Hinweise zugeklappt nach Art: Ein Klick auf jede Art zeigt ihre Einträge (für Tests der Einträge). */
function aufklappen() {
  for (const b of within(abschnitt('Braucht deine Aufmerksamkeit')).queryAllByRole('button', {
    expanded: false,
  }))
    fireEvent.click(b);
}

describe('Startseite (A2, #480)', () => {
  it('„Braucht deine Aufmerksamkeit“: nachrücken, Zahlungen (nur Leitung), Freigabe', () => {
    zeigen();
    aufklappen();
    const texte = within(abschnitt('Braucht deine Aufmerksamkeit'))
      .getAllByText(/frei$|\d Zahlungen? offen$|wartet auf Freigabe$/)
      .map((e) => e.textContent);
    // Grundkurs (Technik, nicht Leitung) hat auch offene Zahlungen – erscheint aber nicht.
    // Reihenfolge nach Dringlichkeit (A3b): Freigabe, Warteliste, Zahlungen.
    expect(texte).toEqual(['wartet auf Freigabe', '1 Platz frei', '3 Zahlungen offen']);
    // Der Name steht über dem Etikett in derselben Zeile (E24).
    const zeilen = within(abschnitt('Braucht deine Aufmerksamkeit'));
    const namen = [...zeilen.getAllByRole('button'), ...zeilen.getAllByRole('link')].map(
      (z) => z.querySelector('div > b')?.textContent,
    );
    expect(namen).toEqual(expect.arrayContaining(['Lobpreisabend', 'Freizeit', 'Workshop']));
  });

  it('E120: „n Anmeldungen ohne Anmeldeformular“ – auch ohne Leitung, ein Klick öffnet die Veranstaltung', () => {
    const grundkurs = v(
      { id: 52, name: 'Grundkurs', gruppeId: 7, statusId: 1, beginn: '2026-11-14T09:30' },
      { aktiv: 2, wartend: 0, unbezahlt: null, ohneFormular: 2 },
      12,
    );
    const oeffnen = zeigen({
      ...uebersicht(),
      hinweise: aufmerksamkeit([grundkurs], [], new Set([9])),
    });
    const karte = within(abschnitt('Braucht deine Aufmerksamkeit'));
    expect(karte.getByText('Ohne Anmeldeformular')).toBeTruthy();
    aufklappen();
    fireEvent.click(karte.getByText('2 Anmeldungen ohne Anmeldeformular'));
    expect(oeffnen).toHaveBeenCalledWith(52);
  });

  it('N3d: „n Personen ohne gültigen Nachweis“ – eine Zeile je Veranstaltung der Leitung, ein Klick öffnet sie', () => {
    const u = uebersicht();
    const liste = [...u.einteilung.anstehend];
    const frei = liste.find((x) => x.id === 40)!;
    const freizeit = liste.find((x) => x.id === 46)!;
    const grundkurs = liste.find((x) => x.id === 52)!; // Technik: keine Leitung
    const oeffnen = zeigen({
      ...u,
      hinweise: aufmerksamkeit(
        [frei, freizeit, grundkurs],
        [],
        new Set([9]),
        HEUTE,
        new Set(),
        new Map(),
        new Map([
          [40, 1],
          [46, 3],
          [52, 4],
        ]),
      ),
    });
    aufklappen();
    const bereich = within(abschnitt('Braucht deine Aufmerksamkeit'));
    expect(bereich.getByText('1 Person ohne gültigen Nachweis')).toBeTruthy();
    expect(bereich.getByText('3 Personen ohne gültigen Nachweis')).toBeTruthy();
    expect(bereich.queryByText('4 Personen ohne gültigen Nachweis')).toBeNull();
    fireEvent.click(bereich.getByText('3 Personen ohne gültigen Nachweis'));
    expect(oeffnen).toHaveBeenCalledWith(46);
  });

  it('nachrücken ohne Platzgrenze: „Plätze frei“ ohne Zahl; gezählt werden wartende Personen', () => {
    const liste = [
      v(
        { id: 61, name: 'Gemeindeabend', gruppeId: 9, statusId: 1, beginn: '2026-11-08T19:00' },
        { aktiv: 40, wartend: 1, unbezahlt: null },
        null,
      ),
      v(
        { id: 40, name: 'Lobpreisabend', gruppeId: 9, statusId: 1, beginn: '2026-11-01T19:00' },
        { aktiv: 5, wartend: 2, unbezahlt: null },
        6,
      ),
    ];
    zeigen({
      einteilung: einteilen(liste),
      hinweise: aufmerksamkeit(liste, [], new Set([9])),
      offen: new Map([[9, 0]]),
      verborgen: new Map([[9, 0]]),
    });
    aufklappen();
    const bereich = within(abschnitt('Braucht deine Aufmerksamkeit'));
    expect(bereich.getAllByText(/frei$/).map((e) => e.textContent)).toEqual([
      '1 Platz frei',
      'Plätze frei',
    ]);
    expect(bereich.getByText('1 Person wartet auf der Warteliste. Wer rückt nach?')).toBeTruthy();
    expect(bereich.getByText('2 Personen warten auf der Warteliste. Wer rückt nach?')).toBeTruthy();
  });

  it('Anstehend mit Monatsüberschriften; Zähler an den Reitern; Entwürfe und Vorbei auf Klick', () => {
    zeigen(undefined, 'veranstaltungen');
    const liste = abschnitt('Veranstaltungen');
    expect(within(liste).getByRole('button', { name: 'Anstehend, 3' })).toBeTruthy();
    expect(within(liste).getByRole('button', { name: 'Entwürfe, 1' })).toBeTruthy();
    expect(within(liste).getByText('November 2026')).toBeTruthy();
    expect(
      within(liste)
        .getAllByText(/^(Lobpreisabend|Grundkurs|Freizeit)$/)
        .map((e) => e.textContent),
    ).toEqual(['Lobpreisabend', 'Grundkurs', 'Freizeit']);
    fireEvent.click(within(liste).getByRole('button', { name: /Entwürfe/ }));
    expect(within(liste).getByText('Workshop')).toBeTruthy();
    expect(within(liste).queryByText('Lobpreisabend')).toBeNull();
    fireEvent.click(within(liste).getByRole('button', { name: /Vorbei/ }));
    expect(within(liste).getByText('Schulung')).toBeTruthy();
  });

  it('eine Zeile: Datum · Gruppe · Preis, Stand, Anmeldeschluss, Belegung', () => {
    zeigen(undefined, 'veranstaltungen');
    const liste = abschnitt('Veranstaltungen');
    expect(within(liste).getByText('Sa, 14.11.2026 · Technik · 12,00 € p. P.')).toBeTruthy();
    expect(within(liste).getAllByText('Anmeldung offen').length).toBeGreaterThan(0);
    expect(
      within(liste).getAllByText('Anmeldeschluss 30.10. (noch 18 Tage)').length,
    ).toBeGreaterThan(0);
    expect(within(liste).getByText('2 auf der Warteliste')).toBeTruthy();
    // H3: Angefragte stehen extra.
    expect(within(liste).getByText('3 angefragt')).toBeTruthy();
  });

  it('Gruppen-Filter blendet die Veranstaltungen einer Gruppe aus und wieder ein', () => {
    zeigen(undefined, 'veranstaltungen');
    const liste = abschnitt('Veranstaltungen');
    // Die Gruppen stehen im Filter (R6, B7): angehakt heißt „wird gezeigt“, die Zahl am Knopf sagt, wie viel fehlt.
    fireEvent.click(within(liste).getByRole('button', { name: 'Filter' }));
    const technik = within(liste).getByRole('checkbox', { name: 'Technik' });
    fireEvent.click(technik);
    expect((technik as HTMLInputElement).checked).toBe(false);
    expect(within(liste).queryByText('Grundkurs')).toBeNull();
    expect(within(liste).getByRole('button', { name: 'Filter, 1 ausgeblendet' })).toBeTruthy();
    fireEvent.click(technik);
    expect(within(liste).getByText('Grundkurs')).toBeTruthy();
  });

  it('„Deine Gruppen“: Anzahl, Rolle und „nicht freigegeben“, wenn es Verborgenes gibt', () => {
    zeigen(
      uebersicht(
        new Map([
          [9, 0],
          [7, 2],
        ]),
      ),
      'veranstaltungen',
    );
    const zeilen = within(abschnitt('Deine Gruppen'))
      .getAllByRole('listitem')
      .map((z) => z.textContent);
    expect(zeilen).toEqual([
      'Lobpreisteam3 VeranstaltungenLeitung',
      'Technik1 Veranstaltung · Untergruppen für dich nicht freigegebenMitglied',
    ]);
  });

  it('die ganze Zeile öffnet die Veranstaltung (E24); beim Entwurf in „Braucht deine Aufmerksamkeit“ ebenso (A3)', () => {
    const oeffnen = zeigen(undefined, 'veranstaltungen');
    fireEvent.click(
      within(abschnitt('Veranstaltungen')).getByRole('button', { name: /^Grundkurs/ }),
    );
    expect(oeffnen).toHaveBeenLastCalledWith(52);
    wechseln('start');
    aufklappen();
    fireEvent.click(
      within(abschnitt('Braucht deine Aufmerksamkeit')).getByRole('button', {
        name: /^Workshop wartet auf Freigabe/,
      }),
    );
    expect(oeffnen).toHaveBeenLastCalledWith(43);
  });

  it('keine Zeile hat mehr einen eigenen Knopf daneben: jede ist EIN Knopf oder Link mit „›“', () => {
    zeigen(undefined, 'veranstaltungen');
    const liste = [...within(abschnitt('Veranstaltungen')).getAllByRole('button')];
    wechseln('start');
    aufklappen();
    const zeilen = [
      ...liste,
      ...within(abschnitt('Braucht deine Aufmerksamkeit')).getAllByRole('button'),
      ...within(abschnitt('Braucht deine Aufmerksamkeit')).getAllByRole('link'),
    ].filter((z) => z.querySelector('svg:last-child') && z.textContent !== 'Filter');
    expect(zeilen.length).toBeGreaterThan(5);
    for (const z of zeilen) expect(z.querySelector('button, a')).toBeNull();
  });

  it('Hinweise, die nach ChurchTools führen, sind Links mit „in ChurchTools“; die Veranstaltungszeile nicht (der Weg steht im Kopf der Veranstaltung)', () => {
    zeigen();
    aufklappen();
    const link = within(abschnitt('Braucht deine Aufmerksamkeit')).getByRole('link', {
      name: /^Lobpreisabend.*in ChurchTools/,
    });
    expect(link.getAttribute('href')).toMatch(/\/groups\/40$/);
    wechseln('veranstaltungen');
    expect(within(abschnitt('Veranstaltungen')).queryByRole('link')).toBeNull();
  });
});

describe('„Braucht deine Aufmerksamkeit“ nach Art gebündelt (A3b, Fund 25)', () => {
  const karte = () => within(abschnitt('Braucht deine Aufmerksamkeit'));

  it('je Art EINE Zeile mit Zahl, in der Reihenfolge der Dringlichkeit; standardmäßig alles zugeklappt', () => {
    zeigen();
    const zeilen = karte().getAllByRole('button');
    expect(zeilen.map((z) => z.querySelector('b')?.textContent)).toEqual([
      'Freigabe',
      'Warteliste',
      'Zahlungen offen',
    ]);
    // Die Zahl steht als Kapsel daneben, die Hinweiszeile darunter.
    expect(zeilen.map((z) => z.querySelector('[title$="Veranstaltung"]')?.textContent)).toEqual([
      '1',
      '1',
      '1',
    ]);
    expect(karte().getByText('2 Personen warten – wer rückt nach?')).toBeTruthy();
    for (const z of zeilen) expect(z.getAttribute('aria-expanded')).toBe('false');
    // Zugeklappt: nur die Namen, kein Eintrag mit Etikett und kein Link nach ChurchTools.
    expect(karte().queryByText('wartet auf Freigabe')).toBeNull();
    expect(karte().queryAllByRole('link')).toEqual([]);
    expect(karte().queryByRole('group')).toBeNull();
  });

  it('Gegenprobe „Art mit Symbol“: je Art ein Symbol (nicht die graue Datums-Kachel), aufgeklappt Kasten mit Linie der Art', () => {
    zeigen();
    const frei = karte().getByRole('button', { name: /^Freigabe/ });
    // Symbol im getönten Kreis, kein Kalender-Symbol und keine Datums-Kachel in der Art-Zeile.
    expect(frei.querySelector('svg')).toBeTruthy();
    fireEvent.click(frei);
    // Der Kasten gehört zur Art (Rolle „group“ mit dem Namen der Art) und enthält die Veranstaltung samt Datums-Kachel.
    const kasten = karte().getByRole('group', { name: 'Freigabe' });
    expect(kasten.className).toMatch(/kasten/);
    expect(kasten.className).toMatch(/linieBlau/);
    expect(within(kasten).getByText('wartet auf Freigabe')).toBeTruthy();
    expect(within(kasten).getByText('Workshop')).toBeTruthy();
    // Die anderen Arten bleiben zu: ihr Kasten gibt es nicht.
    expect(karte().queryByRole('group', { name: 'Warteliste' })).toBeNull();
  });

  it('antippen klappt die Einträge auf, ein zweiter Tipp wieder zu; jede Art für sich', () => {
    const oeffnen = zeigen();
    const frei = karte().getByRole('button', { name: /^Freigabe/ });
    fireEvent.click(frei);
    expect(frei.getAttribute('aria-expanded')).toBe('true');
    expect(karte().getByText('wartet auf Freigabe')).toBeTruthy();
    expect(karte().queryByText('3 Zahlungen offen')).toBeNull();
    // Der Eintrag führt wie bisher an seine Stelle.
    fireEvent.click(karte().getByRole('button', { name: /^Workshop wartet auf Freigabe/ }));
    expect(oeffnen).toHaveBeenLastCalledWith(43);
    fireEvent.click(frei);
    expect(frei.getAttribute('aria-expanded')).toBe('false');
    expect(karte().queryByText('wartet auf Freigabe')).toBeNull();
  });

  it('Freigabe nennt in der Hinweiszeile den nächsten Termin (das Etikett der Zeile ist die Zahl)', () => {
    zeigen();
    expect(karte().getByRole('button', { name: /^Freigabe/ }).textContent).toContain('nächste: ');
    expect(karte().getByRole('button', { name: /^Zahlungen/ }).textContent).not.toContain(
      'nächste',
    );
  });

  it('Nachweis-Hinweis der Veranstaltung: mit Reiter „Nachweise“ dort unter „In Veranstaltungen“, nicht auf Start', () => {
    const u = uebersicht();
    const frei = u.einteilung.anstehend.find((x) => x.id === 40)!;
    const mitHinweis = {
      ...u,
      hinweise: aufmerksamkeit(
        [frei],
        [],
        new Set([9]),
        HEUTE,
        new Set(),
        new Map(),
        new Map([[40, 3]]),
      ),
    };
    const nachweise = { darfEinrichten: false, arten: [] };
    const oeffnen = vi.fn();
    const seite = (r: ReiterId) => (
      <Startseite
        start={START}
        uebersicht={mitHinweis}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter={r}
        onReiter={vi.fn()}
        onOeffnen={oeffnen}
        nachweise={nachweise}
        onNachweise={vi.fn()}
      />
    );
    const { rerender } = render(seite('start'));
    expect(karte().queryByText('3 Personen ohne gültigen Nachweis')).toBeNull();
    expect(karte().getByRole('button', { name: /^Nachweise: 1 braucht dich/ })).toBeTruthy();
    rerender(seite('nachweise'));
    const dort = within(abschnitt('In Veranstaltungen'));
    fireEvent.click(dort.getByText('3 Personen ohne gültigen Nachweis'));
    expect(oeffnen).toHaveBeenCalledWith(40);
  });
});

describe('Reiter der Startseite (Paket A3, Fund 8)', () => {
  it('Start: nur „Braucht deine Aufmerksamkeit“ und „Als Nächstes“ – weder Liste noch „Deine Gruppen“ noch „Nachweise“', () => {
    zeigen(undefined, 'start');
    expect(abschnitt('Braucht deine Aufmerksamkeit')).toBeTruthy();
    expect(abschnitt('Als Nächstes')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Veranstaltungen' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Deine Gruppen' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Nachweise' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Entwürfe/ })).toBeNull();
  });

  it('„Als Nächstes“: die nächsten drei anstehenden Veranstaltungen; ein Klick öffnet, „Alle Veranstaltungen ansehen“ wechselt den Reiter', () => {
    const u = uebersicht();
    const onReiter = vi.fn();
    const oeffnen = vi.fn();
    render(
      <Startseite
        start={START}
        uebersicht={{
          ...u,
          einteilung: {
            ...u.einteilung,
            anstehend: [...u.einteilung.anstehend, ...u.einteilung.anstehend].map((x, i) => ({
              ...x,
              id: x.id + 1000 * i,
              name: `${x.name} ${i}`,
            })),
          },
        }}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter="start"
        onReiter={onReiter}
        onOeffnen={oeffnen}
      />,
    );
    const karte = within(abschnitt('Als Nächstes'));
    // sechs anstehende vorhanden, drei gezeigt
    expect(karte.getAllByRole('button').filter((b) => b.querySelector('div > b'))).toHaveLength(3);
    fireEvent.click(karte.getAllByRole('button')[0]);
    expect(oeffnen).toHaveBeenCalledTimes(1);
    fireEvent.click(karte.getByRole('button', { name: 'Alle Veranstaltungen ansehen' }));
    expect(onReiter).toHaveBeenCalledWith('veranstaltungen');
  });

  it('Start ohne Gruppen: „Als Nächstes“ erklärt, warum nichts da ist', () => {
    const onReiter = vi.fn();
    render(
      <Startseite
        start={{ ...START, gruppen: [] }}
        uebersicht={{ ...uebersicht(), einteilung: { anstehend: [], entwuerfe: [], vorbei: [] } }}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter="start"
        onReiter={onReiter}
        onOeffnen={vi.fn()}
      />,
    );
    expect(within(abschnitt('Als Nächstes')).getByText(/Du bist in keiner Gruppe/)).toBeTruthy();
  });

  it('Veranstaltungen: Liste, „Deine Gruppen“ und der Archiv-Link; „Braucht deine Aufmerksamkeit“ steht dort nicht', () => {
    const onArchiv = vi.fn();
    render(
      <Startseite
        start={START}
        uebersicht={uebersicht()}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter="veranstaltungen"
        onReiter={vi.fn()}
        onOeffnen={vi.fn()}
        onArchiv={onArchiv}
      />,
    );
    expect(abschnitt('Veranstaltungen')).toBeTruthy();
    expect(abschnitt('Deine Gruppen')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Braucht deine Aufmerksamkeit' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Als Nächstes' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Gelöschte Veranstaltungen (Archiv)' }));
    expect(onArchiv).toHaveBeenCalled();
  });

  it('Veranstaltungen: „Neue Veranstaltung“ steht im Kopf der Liste (am Rechner), nicht nur auf Start', () => {
    render(
      <Startseite
        start={START}
        uebersicht={uebersicht()}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter="veranstaltungen"
        onReiter={vi.fn()}
        neu={<button type="button">Neue Veranstaltung</button>}
        onOeffnen={vi.fn()}
      />,
    );
    expect(
      within(abschnitt('Veranstaltungen')).getByRole('button', { name: 'Neue Veranstaltung' }),
    ).toBeTruthy();
  });
});

describe('Freigabe-Hinweis für Admins (A5, aus der A3-Abnahme)', () => {
  // Ein Entwurf in einem Team, in dem man keine Leitung ist.
  const technikEntwurf = (): Uebersicht => {
    const liste = [
      v(
        { id: 61, name: 'Gemeindecamp', gruppeId: 7, statusId: 2, beginn: '2027-06-01T10:00' },
        null,
      ),
    ];
    return {
      einteilung: einteilen(liste),
      hinweise: aufmerksamkeit(liste, [], new Set([9])),
      offen: new Map(),
      verborgen: new Map(),
    };
  };

  it('ohne Admin-Recht: „Freigeben kann die Leitung der Gruppe.“', () => {
    zeigen(technikEntwurf());
    aufklappen();
    expect(screen.getByText('Technik · Freigeben kann die Leitung der Gruppe.')).toBeTruthy();
  });

  it('als Admin: „Freigeben kannst du als Admin.“', () => {
    render(
      <Startseite
        start={START}
        uebersicht={technikEntwurf()}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter="start"
        onReiter={vi.fn()}
        onOeffnen={() => {}}
        admin
      />,
    );
    aufklappen();
    expect(screen.getByText('Technik · Freigeben kannst du als Admin.')).toBeTruthy();
  });
});

describe('Abgelaufen: endgültig löschen (A9-4, D3/D4/D6–D8)', () => {
  /** Sommerfest am 01.06.2026 → Löschdatum 01.09.2026; ChurchTools hat schon alle entfernt. */
  function mitSommerfest(gruppeId: number, loeschbar: number[], admin = false) {
    const x = v(
      { id: 55, name: 'Sommerfest', gruppeId, statusId: 1, beginn: '2026-06-01T10:00' },
      { aktiv: 0, wartend: 0, unbezahlt: null },
    );
    const geaendert = vi.fn<(a: Aenderung) => void>();
    render(
      <Startseite
        start={START}
        uebersicht={{
          einteilung: einteilen([x]),
          hinweise: aufmerksamkeit([x], [], new Set([9]), HEUTE, new Set(loeschbar)),
          offen: new Map(),
          verborgen: new Map(),
        }}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter="start"
        onReiter={vi.fn()}
        onOeffnen={() => {}}
        admin={admin}
        onGeaendert={geaendert}
      />,
    );
    aufklappen();
    return geaendert;
  }
  const bereich = () => within(abschnitt('Braucht deine Aufmerksamkeit'));

  it('wer darf (Probelauf): „Endgültig löschen“ mit Namen eintippen, danach gemeldet – ohne Rückgängig', async () => {
    ei.loeschenEndgueltig.mockResolvedValue();
    const geaendert = mitSommerfest(9, [55]);
    // Nur die Art als Überschrift – die Zeile darunter wiederholt es nicht als Etikett.
    expect(bereich().getAllByText('Anmeldungen gelöscht')).toHaveLength(1);
    expect(
      bereich().getByText(/Seit dem Di, 01\.09\.2026 – die Antworten stehen aber noch im Verlauf/),
    ).toBeTruthy();
    // Die ganze Zeile öffnet die Rückfrage – gelöscht wird erst dort, nach dem Eintippen des Namens.
    fireEvent.click(bereich().getByRole('button', { name: /^Sommerfest/ }));
    const fenster = screen.getByRole('dialog', { name: 'Endgültig löschen?' });
    // M16: Im Verlauf der Personen bleiben die Antworten – der Text darf nicht „samt Verlauf“ versprechen.
    expect(
      within(fenster).getByText(/Im Verlauf der Personen bleiben die früheren Antworten/),
    ).toBeTruthy();
    expect(within(fenster).queryByText(/samt dem/)).toBeNull();
    const los = within(fenster).getByRole<HTMLButtonElement>('button', {
      name: 'Endgültig löschen',
    });
    expect(los.disabled).toBe(true);
    fireEvent.change(within(fenster).getByRole('textbox'), { target: { value: 'Sommerfest' } });
    fireEvent.click(los);
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(ei.loeschenEndgueltig).toHaveBeenCalledWith(55);
    expect(geaendert.mock.calls[0][0]).toEqual({
      text: '„Sommerfest“ wurde endgültig gelöscht.',
      rueckgaengig: null,
    });
  });

  it('D8: Leitung ohne Löschrecht → „Ins Archiv“ und der Satz; danach gemeldet mit Rückgängig', async () => {
    const meldung: Aenderung = {
      text: '„Sommerfest“ ist im Archiv.',
      rueckgaengig: async () => {},
    };
    ar.insArchiv.mockResolvedValue(meldung);
    const geaendert = mitSommerfest(9, []);
    expect(bereich().getByText(/Endgültig löschen kann ein Admin – im Archiv/)).toBeTruthy();
    expect(bereich().queryByRole('button', { name: /^Sommerfest/ })).toBeNull();
    fireEvent.click(bereich().getByRole('button', { name: 'Ins Archiv' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalledWith(meldung));
    expect(ar.insArchiv).toHaveBeenCalledWith(55, 'Sommerfest', E.STATUS.freigegeben);
  });

  it('D6: Mitglied ohne Leitung sieht den Hinweis, aber weder Löschen noch Archiv', () => {
    mitSommerfest(7, []);
    expect(bereich().getAllByText('Anmeldungen gelöscht')).toHaveLength(1);
    expect(bereich().queryByRole('button', { name: 'Ins Archiv' })).toBeNull();
    expect(bereich().queryByRole('button', { name: /^Sommerfest/ })).toBeNull();
    // Er führt nur nach ChurchTools.
    expect(bereich().getByRole('link', { name: /^Sommerfest/ })).toBeTruthy();
  });
});

describe('Ohne Abläufe: „Mails und Löschen einrichten“ (A9-5, F1–F3)', () => {
  /** Grundkurs (14.11.2026, 12 €) ist freigegeben, hat aber keine Abläufe – 2 sind angemeldet. */
  function mitGrundkurs(darf: boolean) {
    const x = v(
      {
        id: 52,
        name: 'Grundkurs',
        gruppeId: 7,
        statusId: 1,
        beginn: '2026-11-14T09:30',
        betragCent: 1200,
      },
      { aktiv: 2, wartend: 0, unbezahlt: null },
    );
    ei.einstellungenVon.mockResolvedValue(x.einstellungen);
    ei.anmeldungenIn.mockResolvedValue(2);
    const geaendert = vi.fn<(a: Aenderung) => void>();
    const oeffnen = vi.fn();
    render(
      <Startseite
        start={START}
        uebersicht={{
          einteilung: einteilen([x]),
          hinweise: aufmerksamkeit([x], [], new Set(), HEUTE, new Set(), new Map([[52, darf]])),
          offen: new Map(),
          verborgen: new Map(),
        }}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter="veranstaltungen"
        onReiter={vi.fn()}
        onOeffnen={oeffnen}
        onGeaendert={geaendert}
      />,
    );
    // A3b: Der Hinweis steht zugeklappt über der Liste im Reiter „Veranstaltungen“.
    fireEvent.click(bereich().getByRole('button', { name: /^1 Veranstaltung: Mails/ }));
    return { geaendert, oeffnen };
  }
  const bereich = () => within(abschnitt('Mails und Löschen einrichten'));

  it('wer darf: „Einrichten“ öffnet gleich die Rückfrage; danach gemeldet, ohne Rückgängig', async () => {
    ab.ablaeufeNachholen.mockResolvedValue();
    const { geaendert } = mitGrundkurs(true);
    expect(bereich().getByText('Grundkurs: Mails und Löschen einrichten')).toBeTruthy();
    expect(bereich().getByText('Bisher löscht ChurchTools die Anmeldungen nie.')).toBeTruthy();
    // Die ganze Zeile öffnet die Rückfrage.
    fireEvent.click(
      bereich().getByRole('button', { name: /^Grundkurs: Mails und Löschen einrichten/ }),
    );
    const fenster = screen.getByRole('dialog', { name: 'Mails und Löschen einrichten?' });
    await waitFor(() =>
      expect(
        within(fenster).getByText(
          'Die 2 schon Angemeldeten bekommen keine neue Mail, für sie gilt das Löschdatum (So, 14.02.2027).',
        ),
      ).toBeTruthy(),
    );
    expect(within(fenster).getByText(/mit Betrag, Bankdaten und Link/)).toBeTruthy();
    // Von der Startseite aus muss klar sein, welche Veranstaltung (Fund der echten Prüfung).
    expect(within(fenster).getByText(/Für „Grundkurs“ schickt ChurchTools ab jetzt/)).toBeTruthy();
    fireEvent.click(within(fenster).getByRole('button', { name: 'Jetzt einrichten' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(ab.ablaeufeNachholen).toHaveBeenCalledWith(52, { loeschenBestaetigt: false });
    expect(geaendert.mock.calls[0][0]).toEqual({
      text: '„Grundkurs“: Mails und Löschen eingerichtet.',
      rueckgaengig: null,
    });
  });

  it('Löschdatum schon erreicht und noch Anmeldungen → erst „Sofort löschen?“, dann mit Bestätigung', async () => {
    ab.ablaeufeNachholen
      .mockRejectedValueOnce(new AB.LoeschdatumVorbei('2026-09-01', 2))
      .mockResolvedValueOnce();
    const { geaendert } = mitGrundkurs(true);
    fireEvent.click(
      bereich().getByRole('button', { name: /^Grundkurs: Mails und Löschen einrichten/ }),
    );
    const fenster = screen.getByRole('dialog', { name: 'Mails und Löschen einrichten?' });
    await waitFor(() =>
      expect(
        within(fenster).getByRole<HTMLButtonElement>('button', { name: 'Jetzt einrichten' })
          .disabled,
      ).toBe(false),
    );
    fireEvent.click(within(fenster).getByRole('button', { name: 'Jetzt einrichten' }));
    const frage = await screen.findByRole('dialog', { name: 'Sofort löschen?' });
    expect(within(frage).getByText(/Beim Einrichten entfernt ChurchTools/)).toBeTruthy();
    expect(within(frage).getByText(/alle 2 Anmeldungen/)).toBeTruthy();
    fireEvent.click(within(frage).getByRole('button', { name: 'Trotzdem einrichten' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(ab.ablaeufeNachholen).toHaveBeenLastCalledWith(52, { loeschenBestaetigt: true });
  });

  it('ohne Recht für Routinen: derselbe Hinweis mit dem Satz, statt „Einrichten“ nur „Ansehen“', () => {
    const { oeffnen } = mitGrundkurs(false);
    expect(
      bereich().getByText(/Einrichten kann, wer in ChurchTools Routinen verwalten darf/),
    ).toBeTruthy();
    // Dieselbe Zeile, aber sie öffnet die Veranstaltung statt der Rückfrage.
    fireEvent.click(
      bereich().getByRole('button', { name: /^Grundkurs: Mails und Löschen einrichten/ }),
    );
    expect(screen.queryByRole('dialog', { name: 'Mails und Löschen einrichten?' })).toBeNull();
    expect(oeffnen).toHaveBeenCalledWith(52);
  });
});

describe('„Mails und Löschen einrichten“: dezenter Hinweis im Reiter Veranstaltungen (A3b, vorher Sammelzeile ab 3)', () => {
  const alte = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      v(
        { id: 60 + i, name: `Alt ${i + 1}`, gruppeId: 9, statusId: 1, beginn: '2026-11-20T10:00' },
        { aktiv: 1, wartend: 0, unbezahlt: null },
      ),
    );
  function zeigeAlte(n: number, reiter: ReiterId = 'veranstaltungen', mitEntwurf = false) {
    const liste = alte(n);
    if (mitEntwurf)
      liste.push(
        v(
          { id: 71, name: 'Dazwischen', gruppeId: 9, statusId: 2, beginn: '2026-11-21T10:00' },
          null,
        ),
      );
    render(
      <Startseite
        start={START}
        uebersicht={{
          einteilung: einteilen(liste),
          hinweise: aufmerksamkeit(
            liste,
            [],
            new Set([9]),
            HEUTE,
            new Set(),
            new Map(alte(n).map((x) => [x.id, true])),
          ),
          offen: new Map(),
          verborgen: new Map(),
        }}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter={reiter}
        onReiter={vi.fn()}
        onOeffnen={() => {}}
      />,
    );
  }
  const hinweis = () => within(abschnitt('Mails und Löschen einrichten'));

  it.each([1, 2, 3, 8])(
    '%i: immer eine zugeklappte Zeile über der Liste; die einzelnen erst nach dem Aufklappen, ein zweiter Klick klappt zu',
    (n) => {
      zeigeAlte(n);
      const knopf = hinweis().getByRole('button', {
        name: new RegExp(`^${n} Veranstaltung(en)?: Mails`),
      });
      expect(knopf.getAttribute('aria-expanded')).toBe('false');
      expect(hinweis().queryByText('Alt 1: Mails und Löschen einrichten')).toBeNull();
      fireEvent.click(knopf);
      expect(knopf.getAttribute('aria-expanded')).toBe('true');
      for (let i = 1; i <= n; i++)
        expect(hinweis().getByText(`Alt ${i}: Mails und Löschen einrichten`)).toBeTruthy();
      fireEvent.click(knopf);
      expect(hinweis().queryByText('Alt 1: Mails und Löschen einrichten')).toBeNull();
    },
  );

  it('steht nicht mehr auf Start – dort weder die Zeile noch ein Eintrag, und ohne andere Hinweise keine Karte', () => {
    zeigeAlte(3, 'start');
    expect(screen.queryByText(/Mails und Löschen einrichten/)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Braucht deine Aufmerksamkeit' })).toBeNull();
  });

  it('der Hinweis steht über der Liste und zählt nicht in die Zahl auf Start (nur der Entwurf)', () => {
    zeigeAlte(3, 'start', true);
    const karte = abschnitt('Braucht deine Aufmerksamkeit');
    expect(within(karte).getByRole('button', { name: /^Freigabe/ })).toBeTruthy();
    // Die Zahl steht oben in der Kopfzeile und als Kapsel an der Art – beide „1“.
    expect(within(karte).getAllByText('1')).toHaveLength(2);
    expect(screen.queryByText(/Mails und Löschen einrichten/)).toBeNull();
  });

  it('ohne Abläufe gibt es keinen Hinweis im Reiter', () => {
    zeigeAlte(0, 'veranstaltungen', true);
    expect(screen.queryByRole('region', { name: 'Mails und Löschen einrichten' })).toBeNull();
  });
});

// ── Nachweise (N2a): Aufmerksamkeit und Karte ────────────────────────────────────────────────────────────────────

describe('Nachweise auf der Startseite (N2a)', () => {
  const E: NachweisEinstellungen = {
    gueltigJahre: 3,
    ab: 'ausstellung',
    betreff: 'B',
    text: 'T [Vorname]',
  };
  const P = (id: number, p: Partial<NachweisPerson> = {}): NachweisPerson => ({
    personId: id,
    name: `Person ${id}`,
    eingesehenAm: null,
    ausgestelltAm: null,
    ergebnis: null,
    aufgabe: null,
    profil: null,
    eingetragenAm: null,
    zuletzt: null,
    behalten: null,
    ...p,
  });
  const eingesehen = (tage: number, p: Partial<NachweisPerson> = {}): Partial<NachweisPerson> => ({
    eingesehenAm: plusTage(HEUTE, -5),
    ausgestelltAm: plusJahre(plusTage(HEUTE, tage), -3),
    ...p,
  });
  const art = (
    id: number,
    name: string,
    personen: NachweisPerson[] | null,
  ): NachweisArtMitPersonen => ({
    id,
    gruppenName: `Nachweis: ${name}`,
    name,
    einstellungen: E,
    vertrauen: [],
    personen,
  });
  /** Führungszeugnis: 2 gültig, 1 angefordert, je 1 fehlt / läuft ab / abgelaufen / Rücksprache. */
  const FZ = art(61, 'Führungszeugnis', [
    P(1, eingesehen(900)),
    P(2, eingesehen(900)),
    P(3, { aufgabe: offeneAufgabe(plusTage(HEUTE, -3)) }),
    P(4, { aufgabe: offeneAufgabe(plusTage(HEUTE, -40)) }),
    P(5, eingesehen(20)),
    P(6, eingesehen(-20)),
    P(7, eingesehen(900, { ergebnis: 'eintrag' })),
  ]);
  const JULEICA = art(62, 'JuLeiCa', [P(8, eingesehen(900)), P(9, eingesehen(900))]);
  const LEER_UEBERSICHT: Uebersicht = {
    einteilung: { anstehend: [], entwuerfe: [], vorbei: [] },
    hinweise: [],
    offen: new Map(),
    verborgen: new Map(),
  };

  let reiterWahl = vi.fn();
  function mit(
    nachweise: NachweisEinstiegDaten | undefined,
    u = uebersicht(),
    mitKlick = true,
    reiter: ReiterId = 'start',
  ) {
    const onNachweise = vi.fn();
    reiterWahl = vi.fn();
    render(
      <Startseite
        start={START}
        uebersicht={u}
        heute={HEUTE}
        zeitzone="Europe/Berlin"
        reiter={reiter}
        onReiter={reiterWahl}
        onOeffnen={vi.fn()}
        nachweise={nachweise}
        onNachweise={mitKlick ? onNachweise : undefined}
      />,
    );
    return onNachweise;
  }

  it('Start: nur EINE Zeile „Nachweise: N brauchen dich“ – keine Art, keine Etiketten; sie führt in den Reiter „Nachweise“', () => {
    mit({ darfEinrichten: true, arten: [FZ, JULEICA] });
    const aufm = within(abschnitt('Braucht deine Aufmerksamkeit'));
    const zeile = aufm.getByRole('button', { name: /^Nachweise: 4 brauchen dich/ });
    expect(
      aufm.queryByText(/fehlt seit über 4 Wochen|läuft bald ab|abgelaufen|Rücksprache/),
    ).toBeNull();
    expect(aufm.queryByText('Führungszeugnis')).toBeNull();
    fireEvent.click(zeile);
    expect(reiterWahl).toHaveBeenCalledWith('nachweise');
  });

  it('Reiter „Nachweise“: je Art und Zustand EINE Zeile mit EINEM Etikett; Klick öffnet „Braucht Aufmerksamkeit“', () => {
    const auf = mit(
      { darfEinrichten: true, arten: [FZ, JULEICA] },
      uebersicht(),
      true,
      'nachweise',
    );
    const braucht = within(abschnitt('Braucht dich'));
    expect(braucht.getByText('4 Personen')).toBeTruthy();
    const zeilen = braucht.getAllByRole('button');
    expect(zeilen.map((z) => z.textContent)).toEqual([
      'Führungszeugnis1 Personfehlt seit über 4 Wochen',
      'Führungszeugnis1 Personläuft bald ab',
      'Führungszeugnis1 Personabgelaufen',
      'Führungszeugnis1 PersonRücksprache nötig',
    ]);
    // JuLeiCa: alle gültig – keine Zeile.
    expect(braucht.queryByText('JuLeiCa')).toBeNull();
    fireEvent.click(zeilen[2]);
    expect(auf).toHaveBeenCalledWith('aufmerksam');
  });

  it('die Zahl im Kopf zählt nur, was auf Start steht – Nachweise haben ihre eigene Zeile', () => {
    const u = uebersicht();
    mit({ darfEinrichten: true, arten: [FZ] }, u);
    const kopf = abschnitt('Braucht deine Aufmerksamkeit').querySelector('h2')!.parentElement!;
    expect(kopf.textContent).toBe(`Braucht deine Aufmerksamkeit${u.hinweise.length}`);
  });

  it('die Karte erscheint auch, wenn es NUR Nachweis-Fälle gibt', () => {
    mit({ darfEinrichten: false, arten: [FZ] }, LEER_UEBERSICHT);
    expect(abschnitt('Braucht deine Aufmerksamkeit')).toBeTruthy();
  });

  it('ohne Fälle (und ohne andere Hinweise) gibt es die Karte nicht', () => {
    mit({ darfEinrichten: false, arten: [JULEICA] }, LEER_UEBERSICHT);
    expect(screen.queryByRole('region', { name: 'Braucht deine Aufmerksamkeit' })).toBeNull();
  });

  it('Karte „Nachweise“: je Art eine Zeile mit der Zählung; Klick öffnet die Seite (alle)', () => {
    const auf = mit(
      { darfEinrichten: true, arten: [FZ, JULEICA] },
      uebersicht(),
      true,
      'nachweise',
    );
    const karte = within(abschnitt('Nachweise'));
    expect(karte.getByText('7 Personen: 2 gültig · 1 angefordert · 4 brauchen dich')).toBeTruthy();
    expect(karte.getByText('2 Personen: alle gültig')).toBeTruthy();
    fireEvent.click(karte.getByRole('button', { name: /JuLeiCa/ }));
    expect(auf).toHaveBeenCalledWith('alle');
  });

  it('eine Art ohne Personen: „Noch niemand eingetragen“; eine nicht sichtbare Art fehlt ganz', () => {
    mit(
      { darfEinrichten: true, arten: [art(63, 'Leer', []), art(64, 'Fremd', null)] },
      uebersicht(),
      true,
      'nachweise',
    );
    const karte = within(abschnitt('Nachweise'));
    expect(karte.getByText('Noch niemand eingetragen')).toBeTruthy();
    expect(karte.queryByText('Fremd')).toBeNull();
  });

  it('keine sichtbare Art (nichts gelesen oder nichts geleitet): die bisherige Zeile zum Einrichten', () => {
    const auf = mit({ darfEinrichten: true, arten: [] }, uebersicht(), true, 'nachweise');
    const karte = within(abschnitt('Nachweise'));
    expect(karte.getByText('Nachweis-Arten ansehen und einrichten')).toBeTruthy();
    fireEvent.click(karte.getByRole('button', { name: /Führungszeugnis & Co/ }));
    expect(auf).toHaveBeenCalledWith('alle');
  });

  it('ohne Recht (kein Einstieg): weder Karte noch Zeilen', () => {
    mit({ darfEinrichten: false, arten: [FZ] }, uebersicht(), false, 'nachweise');
    expect(screen.queryByRole('region', { name: 'Nachweise' })).toBeNull();
    expect(screen.queryByText('1 fehlt seit über 4 Wochen')).toBeNull();
  });

  describe('Vorschlag „Angaben löschen“ (N5b)', () => {
    const LANG = { eingetragenAm: plusTage(HEUTE, -400) };
    const MIT_VORSCHLAG = art(65, 'Erste Hilfe', [
      P(11, { ...eingesehen(900), ...LANG }),
      P(12, { ...eingesehen(900), ...LANG }),
      P(13, { ...eingesehen(900), eingetragenAm: plusTage(HEUTE, -30) }),
    ]);

    it('Vertrauensperson/Admin (Personen lesbar): eine Zeile je Art im Reiter „Nachweise“, sie zählt in der Zeile auf Start mit; Klick → „Braucht Aufmerksamkeit“', () => {
      mit({ darfEinrichten: false, arten: [MIT_VORSCHLAG] }, LEER_UEBERSICHT);
      // Start: keine Zahl im Kopf, nur die eine Zeile.
      const aufm = abschnitt('Braucht deine Aufmerksamkeit');
      expect(aufm.querySelector('h2')!.parentElement!.textContent).toBe(
        'Braucht deine Aufmerksamkeit',
      );
      expect(
        within(aufm).getByRole('button', { name: /^Nachweise: 2 brauchen dich/ }),
      ).toBeTruthy();
      cleanup();
      const auf = mit(
        { darfEinrichten: false, arten: [MIT_VORSCHLAG] },
        LEER_UEBERSICHT,
        true,
        'nachweise',
      );
      const zeile = within(abschnitt('Angaben löschen?')).getByRole('button', {
        name: /Erste Hilfe: 2 Personen seit 12 Monaten ohne Einsatz – Angaben löschen\?/,
      });
      fireEvent.click(zeile);
      expect(auf).toHaveBeenCalledWith('aufmerksam');
    });

    it('Leitung ohne Einsicht in die Personen (personen: null): keine Zeile', () => {
      mit({ darfEinrichten: false, arten: [art(65, 'Erste Hilfe', null)] }, LEER_UEBERSICHT);
      expect(screen.queryByText(/Angaben löschen\?/)).toBeNull();
    });

    it('ohne Einstieg (kein Recht): keine Zeile – und keine leere Karte, die mitzählt', () => {
      mit({ darfEinrichten: false, arten: [MIT_VORSCHLAG] }, LEER_UEBERSICHT, false);
      expect(screen.queryByText(/Angaben löschen\?/)).toBeNull();
      expect(screen.queryByRole('region', { name: 'Braucht deine Aufmerksamkeit' })).toBeNull();
    });

    it('niemand länger als 12 Monate: keine Zeile', () => {
      mit({ darfEinrichten: false, arten: [JULEICA] }, LEER_UEBERSICHT);
      expect(screen.queryByText(/Angaben löschen\?/)).toBeNull();
    });
  });
});

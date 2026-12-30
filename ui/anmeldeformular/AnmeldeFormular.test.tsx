// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { EMPFOHLEN } from '@shared/anmeldung/baukasten';
import { berechnePreis, euroText } from '@shared/anmeldung/preis';
import { alterAm, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { AnmeldeFormular } from './AnmeldeFormular';
import { FeldEingabe } from './FeldEingabe';
import { SCHRIFT, musterAntworten, textAufFarbe } from './daten';
import { STANDARD_ABSCHNITT_FARBEN, titelbildGross } from '@shared/anmeldung/gestaltung';
import { loeschDatum } from '@shared/anmeldung/termin';
import { datumText } from '@shared/ct/datum';
import type { Abgeschickt } from '@shared/anmeldung/senden';

/** Die Instanz der Tests – das Logo kommt nur von dort (#849). */
const BASIS = 'https://ct.test';

const HEUTE = '2026-10-13';

function freizeit(): OeffentlicheEinstellungen {
  const e = neueEinstellungen('freizeit');
  e.termin = {
    beginn: '2026-12-28T15:00',
    ende: '2027-01-02T11:00',
    ort: 'Haus Lutzenberg',
    terminId: 1,
  };
  e.preis = {
    grundpreis: {
      art: 'auswahl',
      betragCent: 0,
      gilt: 'person',
      auswahlName: 'Zimmer',
      optionen: [
        { name: '4-Bett', preisCent: 6552, kontingent: 0, belegt: 0, personenJe: 0 },
        { name: '2-Bett', preisCent: 8900, kontingent: 0, belegt: 0, personenJe: 0 },
      ],
    },
    alter: [{ von: 3, bis: 11, art: 'prozent', wert: 50 }],
    anpassungen: [],
    extras: [{ bezeichnung: 'Bettwäsche', preisCent: 800, gilt: 'person' }],
  };
  e.formular.person.push({
    id: 'f1',
    art: 'eigen',
    typ: 'select',
    frage: 'T-Shirt',
    hilfe: '',
    zustand: 'freiwillig',
    antworten: ['116', '128'],
    verborgen: ['140'],
  });
  return e;
}

const zeigen = (e: OeffentlicheEinstellungen, mitMuster = true) =>
  render(
    <AnmeldeFormular
      ansicht={{
        basis: BASIS,
        name: 'Silvesterfreizeit',
        gemeinde: 'ECG Donrath',
        einstellungen: e,
        freiePlaetze: 3,
      }}
      heute={HEUTE}
      vorschau
      start={mitMuster ? musterAntworten(e, HEUTE) : undefined}
    />,
  );

describe('Anmeldeformular (A5)', () => {
  it('Beschriftung: Pflichtfelder mit * (für Vorleser verborgen), freiwillige mit „(freiwillig)“ – reine Texte ohne', () => {
    const e = freizeit();
    // Ein reiner Text (Überschrift) ist auch „freiwillig“ – zu ihm passt der Zusatz nicht.
    e.formular.person.push({
      id: 'f2',
      art: 'eigen',
      typ: 'ueberschrift',
      frage: 'Zum Schluss',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
    });
    const { container } = zeigen(e);
    const beschriftung = (frage: string) =>
      [...container.querySelectorAll('label')].find((l) => l.firstChild?.textContent === frage)!;
    const pflichtFelder = [...e.formular.anmeldung, ...e.formular.person].filter(
      (f) => f.zustand === 'pflicht',
    );
    const mitBeschriftung = pflichtFelder.filter((f) => beschriftung(f.frage));
    expect(mitBeschriftung.length).toBeGreaterThan(0);
    for (const f of mitBeschriftung) {
      const stern = beschriftung(f.frage).querySelector('[aria-hidden="true"]');
      expect(stern?.textContent).toBe('*');
    }
    expect(beschriftung('T-Shirt').textContent).toBe('T-Shirt (freiwillig)');
    // Je Person einmal – überall ohne Zusatz.
    for (const x of screen.getAllByText('Zum Schluss')) expect(x.textContent).toBe('Zum Schluss');
    expect(container.textContent).not.toMatch(/Zum Schluss \(freiwillig\)/);
  });

  it('Fakten oben mit Symbol: Plätze, Anmeldeschluss, Preis', () => {
    const e = freizeit();
    const { container } = render(
      <AnmeldeFormular
        ansicht={{
          basis: BASIS,
          name: 'Silvesterfreizeit',
          gemeinde: null,
          einstellungen: e,
          freiePlaetze: 3,
          anmeldeschluss: '2026-12-01',
        }}
        heute={HEUTE}
        vorschau
      />,
    );
    const fakten = [...container.querySelectorAll('span')].filter(
      (x) =>
        x.firstElementChild?.tagName === 'svg' &&
        /Plätze|Anmeldeschluss|€/.test(x.textContent ?? ''),
    );
    expect(fakten).toHaveLength(3);
    for (const f of fakten) expect(f.querySelector('svg path')?.getAttribute('d')).toBeTruthy();
  });

  it('Kopf: Name, Datum und Ort, Preis in einem Wort; „noch 3 Plätze“ nur wenn knapp; kein Gemeindename', () => {
    const e = freizeit();
    zeigen(e);
    // Gemeindename im Kopf gibt es nicht mehr (Alwin, 13.10.2026: „kann weg“); er steht unten im Fuß und im Datenschutz-Haken.
    expect(screen.getAllByText(/ECG Donrath/).every((x) => !x.closest('aside'))).toBe(true);
    expect(screen.getByRole('heading', { level: 1, name: 'Silvesterfreizeit' })).toBeTruthy();
    expect(screen.getByText('Mo, 28.12.2026 – Sa, 02.01.2027 · Haus Lutzenberg')).toBeTruthy();
    expect(screen.getByText('ab 65,52 € p. P.')).toBeTruthy();
    // Vorgabe: „wenn weniger als 5 frei“ → 3 ist knapp
    expect(screen.getByText(/noch/).textContent).toBe('noch 3 Plätze frei');
  });

  it('ausgeschaltete Felder fehlen; verborgene Antworten werden nicht angeboten', () => {
    zeigen(freizeit());
    expect(screen.queryByText(/Dürfen Fotos/)).toBeNull(); // Vorlage Freizeit: Foto aus
    const tshirt = screen.getAllByLabelText(/T-Shirt/)[0] as HTMLSelectElement;
    expect([...tshirt.options].map((o) => o.textContent)).toEqual(['Bitte wählen …', '116', '128']);
  });

  it('der Preis kommt aus berechnePreis – mit dem Alter aus dem Geburtsdatum am ersten Tag', () => {
    const e = freizeit();
    zeigen(e);
    const muster = musterAntworten(e, HEUTE);
    fireEvent.click(screen.getByLabelText(/Bettwäsche/));
    const erwartet = berechnePreis(e.preis, {
      alter: muster.personen.map((p) => alterAm(String(p.birth), '2026-12-28')),
      option: 0,
      angemeldetAm: HEUTE,
      extras: [true],
    });
    expect(
      within(screen.getByLabelText('Preis').parentElement!).getByText(
        euroText(erwartet.gesamtCent),
      ),
    ).toBeTruthy();
    // 2-Bett wählen → neu gerechnet
    fireEvent.change(screen.getByLabelText(/Zimmer/), { target: { value: '1' } });
    const neu = berechnePreis(e.preis, {
      ...{ alter: muster.personen.map((p) => alterAm(String(p.birth), '2026-12-28')) },
      option: 1,
      angemeldetAm: HEUTE,
      extras: [true],
    });
    expect(screen.getByText(euroText(neu.gesamtCent))).toBeTruthy();
  });

  it('Pflichtangaben fehlen → markiert, nichts „abgeschickt“; vollständig → Bestätigung der Vorschau', () => {
    zeigen(freizeit());
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.getByText('Bitte ankreuzen.')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('markierten Angaben');
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
    expect(screen.getByText('Vorschau – abgeschickt wurde nichts.')).toBeTruthy();
  });

  it('Datenschutz nennt das Löschdatum: Ende + Löschfrist', () => {
    zeigen(freizeit());
    // Ende 02.01.2027 + 3 Monate
    expect(
      screen.getByText(/Am Fr, 02.04.2027 werden sie aus der Anmeldung gelöscht/),
    ).toBeTruthy();
  });

  it('sagt ehrlich, dass ChurchTools einen Änderungsverlauf behält (M16) – nur mit Löschdatum', () => {
    zeigen(freizeit());
    expect(
      screen.getByText(/ChurchTools behält zusätzlich einen Änderungsverlauf, den nur Berechtigte/),
    ).toBeTruthy();
  });

  it('nennt denselben Tag, an dem ChurchTools löscht – auch am Monatsende (30.11. + 3 → 28.02.)', () => {
    const e = freizeit();
    e.termin = { beginn: '2027-11-27T15:00', ende: '2027-11-30T11:00', ort: '', terminId: 1 };
    e.loeschfristMonate = 3;
    zeigen(e);
    // Gegen den Erzeuger: die Regel, nach der auch die Routine schreibt. Vorher rechnete das Formular selbst (02.03.).
    expect(loeschDatum(e)).toBe('2028-02-29');
    expect(
      screen.getByText(
        new RegExp(`Am ${datumText(loeschDatum(e)!)} werden sie aus der Anmeldung gelöscht`),
      ),
    ).toBeTruthy();
  });

  it('Kinder-Event: Eltern als Kontakt, „Weiteres Kind“; Einzelpersonen: keine weitere Person', () => {
    const k = zeigen(neueEinstellungen('kinder'));
    expect(screen.getByText('Kontakt der Eltern')).toBeTruthy();
    expect(screen.getByRole('button', { name: '+ Weiteres Kind' })).toBeTruthy();
    // Der Satz „wiederholt sich …“ ist nur für den Baukasten – Gäste sehen ihn nicht.
    expect(screen.queryByText(/wiederholt sich/)).toBeNull();
    k.unmount();
    zeigen({ ...neueEinstellungen('einfach'), wer: 'einzeln' }, false);
    expect(screen.queryByRole('button', { name: /Weitere Person/ })).toBeNull();
  });

  it('Einzelpersonen: der Name wird nur einmal gefragt (E79) – Person 1 heißt wie der Kontakt', async () => {
    const e = { ...freizeit(), wer: 'einzeln' as const };
    const muster = musterAntworten(e, HEUTE);
    // Wie ein Gast: Kontaktname eingetragen, unter „Person 1“ gibt es kein Namensfeld, also keinen Namen.
    const start = { ...muster, personen: muster.personen.map(({ pname: _weg, ...p }) => p) };
    const onAbsenden = vi.fn().mockResolvedValue({
      personen: [{ index: 0, name: 'Maria Beispiel', ergebnis: 'angemeldet' }],
      mail: '',
    } satisfies Abgeschickt);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-10-16T10:00:00Z'));
      render(
        <AnmeldeFormular
          ansicht={{ basis: BASIS, name: 'F', gemeinde: 'ECG', einstellungen: e, freiePlaetze: 3 }}
          heute={HEUTE}
          start={start}
          onAbsenden={onAbsenden}
        />,
      );
      expect(screen.getAllByLabelText(/Vorname/)).toHaveLength(1);
      expect(screen.getAllByLabelText(/Nachname/)).toHaveLength(1);
      fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
      vi.setSystemTime(new Date('2026-10-16T10:00:10Z'));
      fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
      await act(async () => {});
      expect(onAbsenden).toHaveBeenCalledTimes(1);
      const geschickt = onAbsenden.mock.calls[0][0].antworten;
      const feld = e.formular.person.find((f) => f.typ === 'name')!.id;
      expect(geschickt.personen[0][feld]).toEqual({ vor: 'Maria', nach: 'Beispiel' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('Familie (A2-3b): Person 1 heißt wie der Kontakt – Kontakt und Person 2 fragen den Namen, ohne geht es nicht', () => {
    const e = { ...freizeit(), wer: 'familie' as const };
    const muster = musterAntworten(e, HEUTE);
    const start = { ...muster, personen: muster.personen.map(({ pname: _weg, ...p }) => p) };
    render(
      <AnmeldeFormular
        ansicht={{ basis: BASIS, name: 'F', gemeinde: 'ECG', einstellungen: e, freiePlaetze: 3 }}
        heute={HEUTE}
        vorschau
        start={start}
      />,
    );
    expect(screen.getAllByLabelText(/Vorname/)).toHaveLength(2);
    expect(document.getElementById('af-personen.0.pname-vor')).toBeNull();
    expect(document.getElementById('af-personen.1.pname-vor')).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.queryByText('Danke für die Anmeldung!')).toBeNull();
  });

  it('kostenlos: keine Summe in Euro, „Die Teilnahme ist kostenlos.“', () => {
    zeigen(neueEinstellungen('einfach'), false);
    expect(screen.getByText('Die Teilnahme ist kostenlos.')).toBeTruthy();
  });

  it('Gestaltung: jede Einstellung eine Klasse (Aufbau, Kopf, Muster, Ecken, Abschnitte, Felder, Knopf)', () => {
    const e = freizeit();
    e.gestaltung = {
      ...e.gestaltung,
      aufbau: 'karte',
      kopfHoehe: 'gross',
      kopfAusrichtung: 'mitte',
      hintergrund: 'muster',
      muster: 'sterne',
      ecken: 'sehrrund',
      schatten: true,
      rahmen: true,
      bunt: true,
      gross: true,
      feldstil: 'linie',
      knoepfe: 'rund',
      knopfVoll: false,
    };
    const { container } = zeigen(e);
    const k = container.firstElementChild!.className;
    for (const klasse of [
      'a-karte',
      'kh-gross',
      'kopf-mitte',
      'm-sterne',
      'ek-sehrrund',
      'schatten',
      'rahmen',
      'bunt',
      'gross',
      'fs-linie',
      'bt-rund',
    ])
      expect(k).toMatch(new RegExp(klasse));
    expect(k).not.toMatch(/bt-voll|t-bunt/);
  });

  describe('Abschnitte bunt: Farbreihe (B4d)', () => {
    const wurzel = (aenderung: Partial<OeffentlicheEinstellungen['gestaltung']>) => {
      const e = freizeit();
      e.gestaltung = { ...e.gestaltung, ...aenderung };
      return zeigen(e).container.firstElementChild as HTMLElement;
    };

    it('bei „bunt“ mit vier Farben trägt die Wurzel vier Variablen und die Klasse bunt-4', () => {
      const reihe = ['#111111', '#222222', '#333333', '#444444'];
      const w = wurzel({ bunt: true, abschnittFarben: reihe });
      expect(w.className).toMatch(/bunt-4/);
      expect(w.className).not.toMatch(/undefined/);
      reihe.forEach((hex, i) => expect(w.style.getPropertyValue(`--p-bunt-${i + 1}`)).toBe(hex));
      expect(w.style.getPropertyValue('--p-bunt-5')).toBe('');
    });

    it('ohne Angabe gilt die Standardreihe', () => {
      const w = wurzel({ bunt: true, abschnittFarben: undefined });
      expect(w.className).toMatch(/bunt-3/);
      STANDARD_ABSCHNITT_FARBEN.forEach((hex, i) =>
        expect(w.style.getPropertyValue(`--p-bunt-${i + 1}`)).toBe(hex),
      );
    });

    it('ohne „bunt“ weder Variablen noch Klasse', () => {
      const w = wurzel({ bunt: false, abschnittFarben: ['#111111'] });
      expect(w.className).not.toMatch(/bunt|undefined/);
      expect(w.style.getPropertyValue('--p-bunt-1')).toBe('');
    });
  });

  it('Muster nur bei „Muster“; Titelbild als Seite nur bei „Titelbild“ oder „Bild über alles“', () => {
    const e = freizeit();
    e.gestaltung = { ...e.gestaltung, aufbau: 'kopfband', hintergrund: 'farbe', muster: 'sterne' };
    const mitBild = (g: typeof e.gestaltung) =>
      render(
        <AnmeldeFormular
          ansicht={{
            basis: BASIS,
            name: 'X',
            gemeinde: null,
            einstellungen: { ...e, gestaltung: g },
            bildUrl: 'https://ct.test/b',
          }}
          heute={HEUTE}
        />,
      ).container.firstElementChild!.className;
    expect(mitBild(e.gestaltung)).toMatch(/bild-kopf/);
    expect(mitBild(e.gestaltung)).not.toMatch(/m-sterne|bild-seite/);
    expect(mitBild({ ...e.gestaltung, hintergrund: 'bild' })).toMatch(/bild-seite/);
    expect(mitBild({ ...e.gestaltung, aufbau: 'seite' })).toMatch(/bild-seite/);
  });

  it('E92: --p-on-accent kommt aus der Hauptfarbe – weiß, bei sehr heller Farbe die Schriftfarbe der Gestaltung', () => {
    const e = freizeit();
    const wert = (farbe: string) =>
      zeigen({
        ...e,
        gestaltung: { ...e.gestaltung, farbe, schriftfarbe: '#123456' },
      }).container.firstElementChild!.getAttribute('style');
    expect(wert('#00616e')).toMatch(/--p-on-accent:\s*#ffffff/);
    expect(wert('#ffe600')).toMatch(/--p-on-accent:\s*#123456/);
  });

  it('E92: Kopftext (--p-ink) folgt derselben Regel – auf einem Titelbild bleibt er weiß', () => {
    const e = freizeit();
    const stil = (farbe: string, bildUrl?: string) =>
      render(
        <AnmeldeFormular
          ansicht={{
            basis: BASIS,
            name: 'X',
            gemeinde: null,
            einstellungen: {
              ...e,
              gestaltung: { ...e.gestaltung, farbe, schriftfarbe: '#123456' },
            },
            bildUrl,
          }}
          heute={HEUTE}
        />,
      ).container.firstElementChild!.getAttribute('style');
    expect(stil('#00616e')).toMatch(/--p-ink:\s*#ffffff/);
    expect(stil('#ffe600')).toMatch(/--p-ink:\s*#123456/);
    expect(stil('#ffe600', 'https://ct.test/b')).toMatch(/--p-ink:\s*#ffffff/);
  });

  // CSS lässt sich in jsdom nicht messen – deshalb prüfen diese zwei Tests den Quelltext der Gestaltung (gemessen
  // wurde zusätzlich im Browser).
  const gestaltungsQuelltext = () =>
    readFileSync(
      resolve(process.cwd(), '../ui/anmeldeformular/AnmeldeFormular.module.scss'),
      'utf8',
    );
  const regel = (scss: string, kopf: string) =>
    scss.match(new RegExp(`${kopf.replaceAll('.', '\\.')} \\{([^}]*)\\}`))![1];

  it('E90: Kopfhöhe steuert Abstand, Titel und Logo; Karte und Zweigeteilt bleiben bei „Mittel“', () => {
    const scss = gestaltungsQuelltext();
    for (const k of ['.kh-klein', '.kh-gross'])
      for (const v of ['--p-kopf-pad', '--p-titel', '--p-logo'])
        expect(regel(scss, k)).toContain(v);
    expect(regel(scss, '.a-karte')).toContain('--p-titel');
    expect(scss).toMatch(/\.a-geteilt \.side \{\s*--p-kopf-pad/);
  });

  it('E93: die Antworten (Auswahl, Ja/Nein, Extras, Haken) haben eine eigene Regel – normal statt fett', () => {
    const r = regel(gestaltungsQuelltext(), '.pv .pf .choice,\n.pv .pf .ynb,\n.pv .pf .check');
    expect(r).toContain('font-weight: 400');
    expect(r).toContain('0.93em');
  });

  it('Schrift auf der Akzentfarbe: hell auf dunkel, dunkel auf hell', () => {
    expect(textAufFarbe('#00616e')).toBe('#ffffff');
    expect(textAufFarbe('#c9a54a')).toBe('#1a1410');
  });
});

describe('Haken für den Baukasten (A5)', () => {
  const mitText = () => {
    const e = freizeit();
    e.formular.person.push(
      {
        id: 'f2',
        art: 'eigen',
        typ: 'ueberschrift',
        frage: 'Zum Essen',
        hilfe: '',
        zustand: 'freiwillig',
        antworten: [],
      },
      {
        id: 'f3',
        art: 'eigen',
        typ: 'trenner',
        frage: '',
        hilfe: '',
        zustand: 'pflicht',
        antworten: [],
      },
    );
    return e;
  };

  it('Überschrift und Trennlinie: ohne Eingabe, ohne „Pflicht“-Stern', () => {
    const { container } = zeigen(mitText());
    expect(screen.getAllByRole('heading', { name: 'Zum Essen' }).length).toBeGreaterThan(0);
    expect(container.querySelectorAll('hr').length).toBeGreaterThan(0);
    // Kein Stern an der Überschrift; dass eine Trennlinie auf „Pflicht“ nichts aufhält, prüft formular.test.ts.
    expect(screen.getAllByRole('heading', { name: 'Zum Essen' })[0].textContent).toBe('Zum Essen');
  });

  it('jedes sichtbare Feld in der Hülle, eine Person, eigener Kopf; schickt nichts ab', () => {
    const gesehen: string[] = [];
    render(
      <AnmeldeFormular
        ansicht={{ basis: BASIS, name: 'Freizeit', gemeinde: 'ECG', einstellungen: mitText() }}
        heute={HEUTE}
        vorschau
        start={musterAntworten(mitText(), HEUTE)}
        baukasten={{
          feld: (f, bereich, inhalt) => {
            gesehen.push(`${bereich}:${f.id}`);
            return <div data-testid={`h-${f.id}`}>{inhalt}</div>;
          },
          titel: <span>Eigener Titel</span>,
          einleitung: <span>Eigene Begrüßung</span>,
          bild: <button type="button">Bild</button>,
        }}
      />,
    );
    // Musterdaten haben zwei Personen – der Baukasten zeigt eine. Bei „Weitere Personen“ (freizeit) heißt Person 1 wie
    // der Kontakt (kein Namensfeld, A2-4); das Namensfeld steht nur in der Vorschau von Person 2, ohne Hülle.
    expect(gesehen.filter((x) => x === 'person:pname')).toHaveLength(0);
    expect(gesehen.filter((x) => x === 'person:allergy')).toHaveLength(1);
    expect(gesehen).toContain('anmeldung:mail');
    expect(gesehen).toContain('anmeldung:priv');
    expect(gesehen).not.toContain('person:foto'); // aus
    expect(screen.getByRole('heading', { name: 'Eigener Titel' })).toBeTruthy();
    expect(screen.getByText('Eigene Begrüßung')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Entfernen' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.queryByText('Danke für die Anmeldung!')).toBeNull();
    expect(screen.queryByText(/abgeschickt wird hier nichts/)).toBeNull();
  });
});

describe('Feinheiten (A5): Schrift, Farben, Breite, Titelbild', () => {
  it('Farben, Schriften und Breite landen als Variablen bzw. Klasse am Formular', () => {
    const e = freizeit();
    e.gestaltung = {
      ...e.gestaltung,
      kopfSchrift: 'rund',
      textSchrift: 'lesbar',
      breite: 'breit',
      seitenfarbe: '#112233',
      kartenfarbe: '#fefefe',
      schriftfarbe: '#222222',
      musterfarbe: '#abcdef',
    };
    const { container } = render(
      <AnmeldeFormular
        ansicht={{ basis: BASIS, name: 'X', gemeinde: 'ECG', einstellungen: e }}
        heute={HEUTE}
      />,
    );
    const pv = container.firstElementChild as HTMLElement;
    expect(pv.style.getPropertyValue('--p-page')).toBe('#112233');
    expect(pv.style.getPropertyValue('--p-card')).toBe('#fefefe');
    expect(pv.style.getPropertyValue('--p-text')).toBe('#222222');
    expect(pv.style.getPropertyValue('--p-muster')).toBe('#abcdef');
    expect(pv.style.getPropertyValue('--p-head')).toBe(SCHRIFT.rund);
    expect(pv.style.getPropertyValue('--p-body')).toBe(SCHRIFT.lesbar);
    // Auf dunkler Seite helle Schrift für Hinweise und Begrüßung
    expect(pv.style.getPropertyValue('--p-auf-seite')).toBe('#ffffff');
    expect(pv.className).toMatch(/br-breit/);
  });

  it('Logo: oben in der Mitte (Standard), links daneben oder keins; ohne Adresse keins', () => {
    const e = freizeit();
    const logo = (g: Partial<typeof e.gestaltung>) => {
      const { container, unmount } = render(
        <AnmeldeFormular
          ansicht={{
            basis: BASIS,
            name: 'X',
            gemeinde: null,
            einstellungen: { ...e, gestaltung: { ...e.gestaltung, ...g } },
          }}
          heute={HEUTE}
        />,
      );
      const img = container.querySelector('img');
      const r = img ? `${img.getAttribute('src')}|${img.className}` : null;
      unmount();
      return r;
    };
    expect(logo({ logo: 'ct', logoUrl: 'https://ct.test/images/558/x' })).toMatch(
      /^https:\/\/ct.test\/images\/558\/x\?w=240&h=0\|.*logo-oben/,
    );
    expect(logo({ logo: 'ct', logoUrl: 'https://ct.test/l', logoOrt: 'links' })).not.toMatch(
      /logo-oben/,
    );
    expect(logo({ logo: 'keins', logoUrl: 'https://ct.test/l' })).toBeNull();
    expect(logo({ logo: 'ct', logoUrl: null })).toBeNull();
    // #849: Die Adresse steht in der Gruppe und ist über die API änderbar – ein fremder Host zeigt kein Logo.
    expect(logo({ logo: 'eigen', logoUrl: 'https://fremd.example/l.png' })).toBeNull();
    expect(logo({ logo: 'eigen', logoUrl: 'https://ct.test.fremd.example/l.png' })).toBeNull();
  });

  it('Logo oben in der Mitte → Titel auch mittig (Alwin, 14.10.2026); links daneben → wie eingestellt', () => {
    const e = freizeit();
    const klasse = (g: Partial<typeof e.gestaltung>) => {
      const { container, unmount } = render(
        <AnmeldeFormular
          ansicht={{
            basis: BASIS,
            name: 'X',
            gemeinde: null,
            einstellungen: {
              ...e,
              gestaltung: { ...e.gestaltung, kopfAusrichtung: 'links', ...g },
            },
          }}
          heute={HEUTE}
        />,
      );
      const k = container.firstElementChild!.className;
      unmount();
      return k;
    };
    expect(klasse({ logo: 'ct', logoUrl: 'https://ct.test/l', logoOrt: 'oben' })).toMatch(
      /kopf-mitte/,
    );
    expect(klasse({ logo: 'ct', logoUrl: 'https://ct.test/l', logoOrt: 'links' })).not.toMatch(
      /kopf-mitte/,
    );
    expect(klasse({ logo: 'keins', logoUrl: 'https://ct.test/l', logoOrt: 'oben' })).not.toMatch(
      /kopf-mitte/,
    );
  });

  it('Titelbild in voller Größe, nicht das 150-Pixel-Vorschaubild (Alwin: „verzogen und unscharf“)', () => {
    const { container } = render(
      <AnmeldeFormular
        ansicht={{
          basis: BASIS,
          name: 'X',
          gemeinde: null,
          einstellungen: freizeit(),
          bildUrl: 'https://ct.test/images/555/abc',
        }}
        heute={HEUTE}
      />,
    );
    const pv = container.firstElementChild as HTMLElement;
    expect(pv.style.getPropertyValue('--user-img')).toBe(
      'url("https://ct.test/images/555/abc?w=1600&h=0")',
    );
    expect(titelbildGross('https://ct.test/b?x=1', 800)).toBe('https://ct.test/b?x=1&w=800&h=0');
  });
});

describe('Reihenfolge (Feinheiten A5)', () => {
  it('das Formular zeigt die gespeicherte Reihenfolge – auch Bemerkungen ganz oben; Datenschutz am Ende', () => {
    const e = freizeit();
    const note = e.formular.anmeldung.find((f) => f.id === 'note')!;
    e.formular.anmeldung = [note, ...e.formular.anmeldung.filter((f) => f.id !== 'note')];
    const { container } = render(
      <AnmeldeFormular
        ansicht={{ basis: BASIS, name: 'X', gemeinde: null, einstellungen: e }}
        heute={HEUTE}
      />,
    );
    const text = container.textContent ?? '';
    expect(text.indexOf('Bemerkungen')).toBeGreaterThan(-1);
    expect(text.indexOf('Bemerkungen')).toBeLessThan(text.indexOf('E-Mail'));
    expect(text.indexOf('Ich bin einverstanden')).toBeGreaterThan(text.indexOf('Bemerkungen'));
  });
});

describe('Spam-Schutz im echten Formular (A6-3, #593)', () => {
  afterEach(() => vi.useRealTimers());
  const ANGEMELDET: Abgeschickt = {
    personen: [{ index: 0, name: 'Maria Beispiel', ergebnis: 'angemeldet' }],
    mail: '',
  };

  /** Echtes Formular (mit `onAbsenden`), vollständig ausgefüllt, Uhr gestellt. */
  function echt(onAbsenden = vi.fn().mockResolvedValue(ANGEMELDET)) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-16T10:00:00Z'));
    const e = freizeit();
    const r = render(
      <AnmeldeFormular
        ansicht={{
          basis: BASIS,
          name: 'Freizeit',
          gemeinde: 'ECG',
          einstellungen: e,
          freiePlaetze: 3,
        }}
        heute={HEUTE}
        start={musterAntworten(e, HEUTE)}
        onAbsenden={onAbsenden}
      />,
    );
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    return { onAbsenden, ...r };
  }
  const absenden = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));

  it('zu schnell → nichts geschickt, Bitte zu prüfen; nach 3 Sekunden geht es durch', async () => {
    const { onAbsenden } = echt();
    vi.setSystemTime(new Date('2026-10-16T10:00:01Z'));
    absenden();
    expect(onAbsenden).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/kurz prüfen/);
    vi.setSystemTime(new Date('2026-10-16T10:00:04Z'));
    absenden();
    await act(async () => {});
    expect(onAbsenden).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
  });

  it('Honigtopf gefüllt → nichts geschickt, sichtbare Meldung (nicht still „Danke“)', async () => {
    const { onAbsenden, container } = echt();
    vi.setSystemTime(new Date('2026-10-16T10:01:00Z'));
    const topf = container.querySelector<HTMLInputElement>('input[name="af-zusatz-hinweis"]')!;
    expect(topf.tabIndex).toBe(-1);
    expect(topf.closest('[aria-hidden="true"]')).toBeTruthy();
    fireEvent.change(topf, { target: { value: 'http://spam.example' } });
    absenden();
    await act(async () => {});
    expect(onAbsenden).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/neu laden/);
    expect(screen.queryByText('Danke für die Anmeldung!')).toBeNull();
  });

  it('zweimal Absenden im selben Augenblick → nur EINE Anmeldung', async () => {
    let fertig: (w: Abgeschickt) => void = () => {};
    const onAbsenden = vi.fn(() => new Promise<Abgeschickt>((r) => (fertig = r)));
    echt(onAbsenden);
    vi.setSystemTime(new Date('2026-10-16T10:01:00Z'));
    const form = screen.getByRole('button', { name: 'Verbindlich anmelden' }).closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(onAbsenden).toHaveBeenCalledTimes(1);
    await act(async () => fertig(ANGEMELDET));
  });

  it('Vorschau: kein Honigtopf, keine Wartezeit', () => {
    const { container } = zeigen(freizeit());
    expect(container.querySelector('input[name="af-zusatz-hinweis"]')).toBeNull();
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    absenden();
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
  });
});

describe('Bedingungen im Formular (F1b)', () => {
  /** Eine Person (Einzelanmeldung): getauft? → „Wann getauft?“ (Pflicht) und „Mitarbeit“ mit Bedingungen je Antwort. */
  function mitBedingungen(wer: OeffentlicheEinstellungen['wer'] = 'einzeln') {
    const e = freizeit();
    e.wer = wer;
    const taufeJa = {
      modus: 'eine' as const,
      regeln: [{ feld: 'taufe', op: 'ist' as const, wert: 'Ja' }],
    };
    e.formular.person.push(
      {
        id: 'taufe',
        art: 'eigen',
        typ: 'janein',
        frage: 'Bist du getauft?',
        hilfe: '',
        zustand: 'freiwillig',
        antworten: [],
      },
      {
        id: 'wann',
        art: 'eigen',
        typ: 'text',
        frage: 'Wann getauft?',
        hilfe: '',
        zustand: 'pflicht',
        antworten: [],
        bed: taufeJa,
      },
      {
        id: 'rolle',
        art: 'eigen',
        typ: 'radio',
        frage: 'Mitarbeit',
        hilfe: '',
        zustand: 'freiwillig',
        antworten: ['Teilnehmer', 'Gruppenleiter', 'Küche'],
        antwortBed: {
          Gruppenleiter: { ...taufeJa, art: 'grau', grund: 'nur für Getaufte' },
          Küche: { ...taufeJa, art: 'weg' },
        },
      },
    );
    return e;
  }
  const knopf = (c: HTMLElement, pfad: string, wert: string) =>
    c.querySelector<HTMLInputElement>(`input[name="af-${pfad}"][value="${wert}"]`);
  const absenden = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));

  it('eine Frage erscheint erst, wenn ihre Bedingung zutrifft – je Person', () => {
    const { container } = zeigen(mitBedingungen('familie'));
    expect(screen.queryAllByLabelText(/Wann getauft\?/)).toHaveLength(0);
    fireEvent.click(knopf(container, 'personen.1.taufe', 'Ja')!);
    // Nur bei Person 2 – Person 1 hat nichts gewählt.
    expect(container.querySelector('#af-personen\\.1\\.wann')).toBeTruthy();
    expect(container.querySelector('#af-personen\\.0\\.wann')).toBeNull();
    fireEvent.click(knopf(container, 'personen.1.taufe', 'Nein')!);
    expect(container.querySelector('#af-personen\\.1\\.wann')).toBeNull();
  });

  it('Pflicht gilt nur, solange die Frage zu sehen ist', () => {
    const { container } = zeigen(mitBedingungen());
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Ja')!);
    absenden();
    expect(screen.queryByText('Danke für die Anmeldung!')).toBeNull();
    expect(screen.getByText('Bitte ausfüllen.')).toBeTruthy();
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Nein')!);
    absenden();
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
  });

  it('Antworten mit Bedingung: „grau“ gesperrt mit Grund, „weg“ gar nicht da – bis die Bedingung zutrifft', () => {
    const { container } = zeigen(mitBedingungen());
    const leiter = knopf(container, 'personen.0.rolle', 'Gruppenleiter')!;
    expect(leiter.disabled).toBe(true);
    expect(leiter.closest('label')!.textContent).toBe('Gruppenleiter (nur für Getaufte)');
    expect(knopf(container, 'personen.0.rolle', 'Küche')).toBeNull();
    expect(knopf(container, 'personen.0.rolle', 'Teilnehmer')!.disabled).toBe(false);
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Ja')!);
    expect(knopf(container, 'personen.0.rolle', 'Gruppenleiter')!.disabled).toBe(false);
    expect(
      knopf(container, 'personen.0.rolle', 'Gruppenleiter')!.closest('label')!.textContent,
    ).toBe('Gruppenleiter');
    expect(knopf(container, 'personen.0.rolle', 'Küche')).toBeTruthy();
  });

  it('wird eine gewählte Antwort ungültig, wird die Wahl gelöst und die Frage sagt warum – bis man neu wählt', () => {
    const { container } = zeigen(mitBedingungen());
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Ja')!);
    fireEvent.click(knopf(container, 'personen.0.rolle', 'Gruppenleiter')!);
    expect(knopf(container, 'personen.0.rolle', 'Gruppenleiter')!.checked).toBe(true);
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Nein')!);
    expect(knopf(container, 'personen.0.rolle', 'Gruppenleiter')!.checked).toBe(false);
    const hinweis = '„Gruppenleiter“ ist nur für Getaufte möglich – bitte neu wählen.';
    expect(screen.getByRole('status', { name: '' }).textContent).toBe(hinweis);
    // Eine andere Frage ändern: Der Hinweis bleibt.
    fireEvent.change(container.querySelector('#af-anmeldung\\.tel')!, { target: { value: '0' } });
    expect(screen.getByText(hinweis)).toBeTruthy();
    // An der Frage neu wählen: Er geht.
    fireEvent.click(knopf(container, 'personen.0.rolle', 'Teilnehmer')!);
    expect(screen.queryByText(hinweis)).toBeNull();
  });

  it('eine ausgeblendete Frage behält ihren Wert – taucht sie wieder auf, ist er noch da', () => {
    const { container } = zeigen(mitBedingungen());
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Ja')!);
    fireEvent.change(container.querySelector('#af-personen\\.0\\.wann')!, {
      target: { value: '2019' },
    });
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Nein')!);
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Ja')!);
    expect(container.querySelector<HTMLInputElement>('#af-personen\\.0\\.wann')!.value).toBe(
      '2019',
    );
  });

  it('im Baukasten ist alles zu sehen und nichts gesperrt – dort bearbeitet man das Formular', () => {
    const e = mitBedingungen();
    const { container } = render(
      <AnmeldeFormular
        ansicht={{ basis: BASIS, name: 'Freizeit', gemeinde: 'ECG', einstellungen: e }}
        heute={HEUTE}
        vorschau
        start={musterAntworten(e, HEUTE)}
        baukasten={{ feld: (_f, _b, inhalt) => inhalt }}
      />,
    );
    expect(container.querySelector('#af-personen\\.0\\.wann')).toBeTruthy();
    expect(knopf(container, 'personen.0.rolle', 'Küche')).toBeTruthy();
    expect(knopf(container, 'personen.0.rolle', 'Gruppenleiter')!.disabled).toBe(false);
    expect(container.textContent).not.toContain('nur für Getaufte');
  });
});

describe('Bedingungen: Kontakt-Fragen und weitere Feldarten (F1b)', () => {
  it('eine Kontakt-Frage mit Bedingung – auch eine Frage je Person darf auf den Kontakt schauen', () => {
    const e = freizeit();
    e.wer = 'einzeln';
    const telGefuellt = {
      modus: 'eine' as const,
      regeln: [{ feld: 'tel', op: 'ausgefuellt' as const }],
    };
    const tel = e.formular.anmeldung.findIndex((f) => f.id === 'tel');
    e.formular.anmeldung.splice(tel + 1, 0, {
      id: 'erreichbar',
      art: 'eigen',
      typ: 'text',
      frage: 'Wann erreichbar?',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      bed: telGefuellt,
    });
    e.formular.person.push({
      id: 'sms',
      art: 'eigen',
      typ: 'check',
      frage: 'SMS-Erinnerung',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      bed: telGefuellt,
    });
    const { container } = zeigen(e, false);
    expect(screen.queryByLabelText(/Wann erreichbar\?/)).toBeNull();
    expect(screen.queryByLabelText(/SMS-Erinnerung/)).toBeNull();
    fireEvent.change(container.querySelector('#af-anmeldung\\.tel')!, {
      target: { value: '0151' },
    });
    expect(screen.getByLabelText(/Wann erreichbar\?/)).toBeTruthy();
    expect(screen.getByLabelText(/SMS-Erinnerung/)).toBeTruthy();
  });

  const grau = (a: string) =>
    a === 'B'
      ? { art: 'grau' as const, grund: 'nur für Getaufte' }
      : a === 'C'
        ? { art: 'weg' as const }
        : { art: 'frei' as const };

  it('Auswahlliste: gesperrte Antwort mit Grund und nicht wählbar, ausgeblendete fehlt', () => {
    const { container } = render(
      <FeldEingabe
        feld={{
          id: 'x',
          art: 'eigen',
          typ: 'select',
          frage: 'Liste',
          hilfe: '',
          zustand: 'freiwillig',
          antworten: ['A', 'B', 'C'],
        }}
        pfad="anmeldung.x"
        wert={undefined}
        onWert={() => {}}
        antwortZu={grau}
      />,
    );
    const optionen = [...container.querySelectorAll('option')].map((o) => [
      o.textContent,
      o.disabled,
    ]);
    expect(optionen).toEqual([
      ['Bitte wählen …', false],
      ['A', false],
      ['B (nur für Getaufte)', true],
    ]);
  });

  it('Mehrfachauswahl: gesperrte Antwort grau und nicht wählbar, ausgeblendete fehlt', () => {
    const onWert = vi.fn();
    const { container } = render(
      <FeldEingabe
        feld={{
          id: 'x',
          art: 'eigen',
          typ: 'multi',
          frage: 'Mehrere',
          hilfe: '',
          zustand: 'freiwillig',
          antworten: ['A', 'B', 'C'],
        }}
        pfad="anmeldung.x"
        wert={[]}
        onWert={onWert}
        antwortZu={grau}
        geloest="„B“ ist nur für Getaufte möglich – bitte neu wählen."
      />,
    );
    const kaesten = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    expect(kaesten.map((k) => [k.closest('label')!.textContent, k.disabled])).toEqual([
      ['A', false],
      ['B (nur für Getaufte)', true],
    ]);
    expect(screen.getByRole('status').textContent).toBe(
      '„B“ ist nur für Getaufte möglich – bitte neu wählen.',
    );
  });
});

// ── F2b: das Formular in Schritten (Entwurf f2-schritte-v1, Klick-Runden 7 und 8) ──
describe('Formular in Schritten (F2b)', () => {
  /**
   * Schritt 1 Kontakt · „Wer kommt mit“ (Mitarbeit? + Personen) · „Mitarbeit“ (nur bei Ja: T-Shirt je Person) ·
   * „Abschluss“ (Anreise je Person, Pflicht). Fotos je Person als Pflicht – damit Seite 2 eine Pflicht je Person hat.
   */
  function inSchritten(): OeffentlicheEinstellungen {
    const e = freizeit();
    e.formular.person.find((f) => f.id === 'foto')!.zustand = 'pflicht';
    const eigen = (id: string, typ: 'schritt' | 'janein' | 'text', frage: string, extra = {}) => ({
      id,
      art: 'eigen' as const,
      typ,
      frage,
      hilfe: '',
      zustand: typ === 'schritt' ? ('freiwillig' as const) : ('pflicht' as const),
      antworten: [],
      ...extra,
    });
    const ende = e.formular.anmeldung.findIndex((f) => f.typ === 'price');
    e.formular.anmeldung.splice(
      ende,
      0,
      eigen('s2', 'schritt', 'Wer kommt mit'),
      eigen('mit', 'janein', 'Möchtet ihr mitarbeiten?'),
    );
    const tshirt = e.formular.person.findIndex((f) => f.id === 'f1');
    e.formular.person.splice(
      tshirt,
      0,
      eigen('s3', 'schritt', 'Mitarbeit', {
        bed: { modus: 'eine', regeln: [{ feld: 'mit', op: 'ist', wert: 'Ja' }] },
      }),
    );
    e.formular.person.push(
      eigen('s4', 'schritt', 'Abschluss'),
      eigen('anreise', 'text', 'Anreise'),
    );
    return e;
  }
  const stand = () => screen.getByText(/^Schritt \d+ von \d+/).textContent;
  const weiter = () => fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
  const zurueck = () => fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
  const ja = (c: HTMLElement, pfad: string, wert = 'Ja') =>
    fireEvent.click(
      c.querySelector<HTMLInputElement>(`input[name="af-${pfad}"][value="${wert}"]`)!,
    );

  it('Seite 1: Fortschritt, nur die Kontakt-Fragen, „Weiter“ statt Preis, Datenschutz und Anmelden', () => {
    zeigen(inSchritten());
    expect(stand()).toBe('Schritt 1 von 3 · Deine Angaben');
    // A2-3b: Person 1 füllt aus – oben „Deine Angaben“ (Kontakt und ihre eigenen Fragen).
    expect(screen.getByRole('heading', { name: 'Deine Angaben' })).toBeTruthy();
    // Die Kontakt-Frage von Seite 2 steht nicht schon hier.
    expect(screen.queryByText('Möchtet ihr mitarbeiten?')).toBeNull();
    expect(screen.queryByText('Weitere Personen')).toBeNull();
    expect(screen.queryByLabelText(/Ich bin einverstanden/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Verbindlich anmelden' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Weiter' })).toBeTruthy();
  });

  it('„Weiter“ prüft nur diese Seite; „Zurück“ prüft nichts und die Antworten bleiben', () => {
    const { container } = zeigen(inSchritten());
    weiter();
    expect(stand()).toBe('Schritt 2 von 3 · Wer kommt mit');
    // Oben die Fragen der Anmeldung und von Person 1, darunter der Kasten mit Person 2.
    expect(screen.getByRole('heading', { name: 'Deine Angaben' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Weitere Personen' })).toBeTruthy();
    // Nur die Fragen dieser Seite: Name des Kontakts, T-Shirt und Anreise stehen woanders.
    expect(document.getElementById('af-anmeldung.name-vor')).toBeNull();
    expect(screen.queryAllByLabelText(/T-Shirt/)).toHaveLength(0);
    expect(screen.queryAllByLabelText(/Anreise/)).toHaveLength(0);
    // „Mitarbeit?“ und Fotos je Person fehlen → markiert, man bleibt hier.
    weiter();
    expect(stand()).toBe('Schritt 2 von 3 · Wer kommt mit');
    expect(screen.getByRole('alert').textContent).toContain('markierten Angaben');
    ja(container, 'anmeldung.mit', 'Nein');
    ja(container, 'personen.0.foto');
    ja(container, 'personen.1.foto', 'Nein');
    weiter();
    expect(stand()).toBe('Schritt 3 von 3 · Abschluss');
    expect(screen.queryByRole('alert')).toBeNull();
    zurueck();
    expect(stand()).toBe('Schritt 2 von 3 · Wer kommt mit');
    expect(
      container.querySelector<HTMLInputElement>('input[name="af-personen.1.foto"][value="Nein"]')!
        .checked,
    ).toBe(true);
  });

  it('blättert erst nach oben, wenn die neue Seite dasteht – nicht, solange noch die alte zu sehen ist', () => {
    // Alwins Test 10.12.2026: Nach „Weiter“ landete er in Chrome ganz unten. Gescrollt wurde, bevor die neue Seite stand.
    const beimScrollen: (string | null)[] = [];
    const vorher = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = vi.fn(() => {
      beimScrollen.push(stand());
    });
    try {
      const { container } = zeigen(inSchritten());
      weiter();
      expect(beimScrollen).toEqual(['Schritt 2 von 3 · Wer kommt mit']);
      // Fehlt etwas, bleibt die Seite – und es wird nicht gescrollt.
      weiter();
      expect(beimScrollen).toHaveLength(1);
      ja(container, 'anmeldung.mit', 'Nein');
      ja(container, 'personen.0.foto');
      ja(container, 'personen.1.foto', 'Nein');
      weiter();
      zurueck();
      expect(beimScrollen).toEqual([
        'Schritt 2 von 3 · Wer kommt mit',
        'Schritt 3 von 3 · Abschluss',
        'Schritt 2 von 3 · Wer kommt mit',
      ]);
    } finally {
      HTMLElement.prototype.scrollIntoView = vorher;
    }
  });

  it('ein Schritt mit Bedingung wird übersprungen – bei „Ja“ kommt er dazu', () => {
    const { container } = zeigen(inSchritten());
    weiter();
    ja(container, 'anmeldung.mit');
    ja(container, 'personen.0.foto');
    ja(container, 'personen.1.foto');
    expect(stand()).toBe('Schritt 2 von 4 · Wer kommt mit');
    weiter();
    expect(stand()).toBe('Schritt 3 von 4 · Mitarbeit');
    expect(screen.getAllByLabelText(/T-Shirt/)).toHaveLength(2);
    // Der Balken: ein Stück je Schritt – erledigte und der offene markiert.
    const stuecke = () => [...container.querySelectorAll('[class*="fortschrittBalken"] span')];
    expect(stuecke()).toHaveLength(4);
    expect(stuecke().map((x) => x.className.includes('erledigt'))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    // Zurück auf „Nein“: „Mitarbeit“ wird übersprungen – gestrichelt, zählt nicht mit.
    zurueck();
    ja(container, 'anmeldung.mit', 'Nein');
    expect(stand()).toBe('Schritt 2 von 3 · Wer kommt mit');
    expect(stuecke()[2].className).toMatch(/uebersprungen/);
  });

  it('„+ Weitere Person“ nur auf der ersten Seite mit Personen; spätere Seiten zeigen alle', () => {
    const { container } = zeigen(inSchritten());
    weiter();
    expect(screen.getByRole('button', { name: '+ Weitere Person' })).toBeTruthy();
    // Person 1 füllt aus – entfernen lässt sich nur Person 2 (A2-3b).
    expect(screen.getAllByRole('button', { name: 'Entfernen' })).toHaveLength(1);
    ja(container, 'anmeldung.mit', 'Nein');
    ja(container, 'personen.0.foto');
    ja(container, 'personen.1.foto');
    weiter();
    expect(screen.queryByRole('button', { name: '+ Weitere Person' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Entfernen' })).toBeNull();
    expect(screen.getAllByLabelText(/Anreise/)).toHaveLength(2);
    // Hier steht der Name nicht mehr dabei – Person 2 heißt wie eingetragen, Person 1 steht bei „Deine Angaben“.
    expect(screen.getByRole('heading', { name: 'Deine Angaben' })).toBeTruthy();
    expect(screen.getByText('Jonas Beispiel')).toBeTruthy();
  });

  it('letzte Seite: Auswahl, Datenschutz und Anmelden neben „Zurück“ – Absenden wie ohne Schritte', () => {
    const { container } = zeigen(inSchritten());
    weiter();
    ja(container, 'anmeldung.mit', 'Nein');
    ja(container, 'personen.0.foto');
    ja(container, 'personen.1.foto');
    weiter();
    expect(screen.getByText('Zimmer')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zurück' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.getByText('Bitte ankreuzen.')).toBeTruthy();
    fireEvent.change(screen.getAllByLabelText(/Anreise/)[0], { target: { value: 'Bahn' } });
    fireEvent.change(screen.getAllByLabelText(/Anreise/)[1], { target: { value: 'Bahn' } });
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
  });

  it('der Name von Schritt 1 kommt aus den Einstellungen', () => {
    const e = inSchritten();
    e.ersterSchritt = 'Kontakt';
    zeigen(e);
    expect(stand()).toBe('Schritt 1 von 3 · Kontakt');
  });

  it('ohne Schritte wie bisher: kein Fortschritt, kein „Weiter“, alles auf einer Seite', () => {
    zeigen(freizeit());
    expect(screen.queryByText(/^Schritt \d+ von/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zurück' })).toBeNull();
    expect(screen.getByText('Weitere Personen')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Verbindlich anmelden' })).toBeTruthy();
  });

  it('im Baukasten wird nicht geblättert – ein Schritt steht als Trennzeile mit Namen da', () => {
    render(
      <AnmeldeFormular
        ansicht={{ basis: BASIS, name: 'X', gemeinde: null, einstellungen: inSchritten() }}
        heute={HEUTE}
        vorschau
        baukasten={{ feld: (_f, _b, inhalt) => inhalt }}
      />,
    );
    expect(screen.queryByText(/^Schritt \d+ von/)).toBeNull();
    expect(screen.getByText('Schritt · Mitarbeit')).toBeTruthy();
    // Person 1 mit echten Feldern; dazu die Vorschau von Person 2 im Kasten (A2-4) – ihr Schritt-Balken fehlt.
    expect(screen.getAllByLabelText(/Anreise/).length).toBeGreaterThan(0);
  });
});

// ── F3b: freie Antwort im Formular (Klick-Runde 9, Entwurf f3-freie-antwort-v1) ──
describe('Freie Antwort im Formular (F3b)', () => {
  afterEach(() => vi.useRealTimers());
  /**
   * Eine Person: „Gemeinde“ (Eine Antwort, Pflicht, Textfeld klappt auf), „Bereiche“ (Mehrere Antworten, freiwillig,
   * Textfeld steht immer da), „Größe“ (Auswahlliste, klappt auf), „Getauft?“ (Ja / Nein, ohne Textfeld).
   */
  function mitFrei(): OeffentlicheEinstellungen {
    const e = freizeit();
    e.wer = 'einzeln';
    const feld = (
      id: string,
      typ: 'radio' | 'multi' | 'select' | 'janein',
      frage: string,
      antworten: string[],
      frei: { name: string; textfeld: 'auf' | 'immer' | 'ohne' },
      zustand: 'pflicht' | 'freiwillig' = 'freiwillig',
    ) => ({ id, art: 'eigen' as const, typ, frage, hilfe: '', zustand, antworten, frei });
    e.formular.person.push(
      feld(
        'gemeinde',
        'radio',
        'Gemeinde',
        ['EFK Bonn', 'ECG Donrath'],
        { name: 'Andere Gemeinde', textfeld: 'auf' },
        'pflicht',
      ),
      feld('bereiche', 'multi', 'Bereiche', ['Küche', 'Technik'], {
        name: 'Sonstiges',
        textfeld: 'immer',
      }),
      feld('groesse', 'select', 'Größe', ['S', 'M'], { name: 'Andere Größe', textfeld: 'auf' }),
      feld('taufe', 'janein', 'Getauft?', [], { name: 'Noch nicht', textfeld: 'ohne' }),
    );
    return e;
  }
  const knopf = (c: HTMLElement, pfad: string, wert: string) =>
    c.querySelector<HTMLInputElement>(`input[name="af-${pfad}"][value="${wert}"]`);
  const text = (c: HTMLElement, feldId: string) =>
    c.querySelector<HTMLInputElement>(`#af-personen\\.0\\.${feldId}-frei`);
  const absenden = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));

  it('„klappt auf“: erst nach dem Wählen, dann mit Fokus; bei Pflicht muss der Text da sein', () => {
    const { container } = zeigen(mitFrei());
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    expect(text(container, 'gemeinde')).toBeNull();
    fireEvent.click(knopf(container, 'personen.0.gemeinde', 'Andere Gemeinde')!);
    expect(text(container, 'gemeinde')).toBeTruthy();
    expect(document.activeElement).toBe(text(container, 'gemeinde'));
    absenden();
    expect(screen.queryByText('Danke für die Anmeldung!')).toBeNull();
    expect(screen.getByText('Bitte „Andere Gemeinde“ eintragen.')).toBeTruthy();
    fireEvent.change(text(container, 'gemeinde')!, { target: { value: 'FeG Siegburg' } });
    absenden();
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
  });

  it('eine andere Antwort gewählt: das Feld klappt wieder zu, die Pflicht entfällt', () => {
    const { container } = zeigen(mitFrei());
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.click(knopf(container, 'personen.0.gemeinde', 'Andere Gemeinde')!);
    fireEvent.click(knopf(container, 'personen.0.gemeinde', 'ECG Donrath')!);
    expect(text(container, 'gemeinde')).toBeNull();
    absenden();
    expect(screen.getByText('Danke für die Anmeldung!')).toBeTruthy();
  });

  it('„steht immer da“: in der Zeile der freien Antwort; Tippen kreuzt sie an, freiwillig auch leer', () => {
    const { container } = zeigen(mitFrei());
    const feld = text(container, 'bereiche')!;
    expect(feld).toBeTruthy();
    // In derselben Zeile wie das Kästchen „Sonstiges:“.
    expect(feld.closest('div')!.parentElement!.textContent).toContain('Sonstiges:');
    const kaestchen = () =>
      [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((x) =>
        x.closest('label')?.textContent?.startsWith('Sonstiges'),
      )!;
    expect(kaestchen().checked).toBe(false);
    fireEvent.change(feld, { target: { value: 'Fotos' } });
    expect(kaestchen().checked).toBe(true);
    // Ein anderes Kästchen dazu – „Sonstiges“ bleibt angekreuzt, der Text bleibt.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Küche' }));
    expect(kaestchen().checked).toBe(true);
    expect(text(container, 'bereiche')!.value).toBe('Fotos');
  });

  it('Auswahlliste: die freie Antwort ist der letzte Eintrag und öffnet das Feld', () => {
    const { container } = zeigen(mitFrei());
    const liste = container.querySelector<HTMLSelectElement>('#af-personen\\.0\\.groesse')!;
    expect([...liste.options].map((o) => o.value)).toEqual(['', 'S', 'M', 'Andere Größe']);
    expect(text(container, 'groesse')).toBeNull();
    fireEvent.change(liste, { target: { value: 'Andere Größe' } });
    expect(text(container, 'groesse')).toBeTruthy();
    expect(document.activeElement).toBe(text(container, 'groesse'));
  });

  it('Mehrere Antworten mit „klappt auf“: erst nach dem Ankreuzen, dann mit Fokus', () => {
    const e = mitFrei();
    e.formular.person.find((f) => f.id === 'bereiche')!.frei = {
      name: 'Sonstiges',
      textfeld: 'auf',
    };
    const { container } = zeigen(e);
    expect(text(container, 'bereiche')).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sonstiges' }));
    expect(document.activeElement).toBe(text(container, 'bereiche'));
  });

  it('Ja / Nein mit „steht immer da“: das Feld steht unter den Knöpfen, nicht in ihrer Reihe', () => {
    const e = mitFrei();
    e.formular.person.find((f) => f.id === 'taufe')!.frei = {
      name: 'Noch nicht',
      textfeld: 'immer',
    };
    const { container } = zeigen(e);
    const feld = text(container, 'taufe')!;
    expect(feld).toBeTruthy();
    expect(feld.closest('[role="radiogroup"]')).toBeNull();
  });

  it('„ohne Textfeld“: eine dritte Antwort bei Ja / Nein, kein Feld', () => {
    const { container } = zeigen(mitFrei());
    fireEvent.click(knopf(container, 'personen.0.taufe', 'Noch nicht')!);
    expect(knopf(container, 'personen.0.taufe', 'Noch nicht')!.checked).toBe(true);
    expect(text(container, 'taufe')).toBeNull();
  });

  it('echtes Absenden: der Text steht bei den Antworten unter `<Feld-ID>.frei`', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-16T10:00:00Z'));
    const e = mitFrei();
    const onAbsenden = vi.fn().mockResolvedValue({
      personen: [{ index: 0, name: 'Maria Beispiel', ergebnis: 'angemeldet' }],
      mail: '',
    } satisfies Abgeschickt);
    const { container } = render(
      <AnmeldeFormular
        ansicht={{
          basis: BASIS,
          name: 'Freizeit',
          gemeinde: 'ECG',
          einstellungen: e,
          freiePlaetze: 3,
        }}
        heute={HEUTE}
        start={musterAntworten(e, HEUTE)}
        onAbsenden={onAbsenden}
      />,
    );
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.click(knopf(container, 'personen.0.gemeinde', 'Andere Gemeinde')!);
    fireEvent.change(text(container, 'gemeinde')!, { target: { value: 'FeG Siegburg' } });
    vi.setSystemTime(new Date('2026-10-16T10:00:10Z'));
    await act(async () => absenden());
    expect(onAbsenden).toHaveBeenCalled();
    expect(onAbsenden.mock.calls[0][0].antworten.personen[0]).toMatchObject({
      gemeinde: 'Andere Gemeinde',
      'gemeinde.frei': 'FeG Siegburg',
    });
  });
});

// ── F5b: Links im Hinweistext ──
describe('Links im Hinweistext (F5b)', () => {
  it('ein Link öffnet in einem neuen Tab; ohne https bleibt es Text', () => {
    const e = freizeit();
    e.formular.person.push({
      id: 'h1',
      art: 'eigen',
      typ: 'info',
      frage: 'Wichtig',
      hilfe: 'Lies die [Bedingungen](https://ac-zeltlager.de/b) und [das](javascript:alert(1)).',
      zustand: 'freiwillig',
      antworten: [],
    });
    zeigen(e);
    const links = screen.getAllByRole('link', { name: 'Bedingungen' });
    expect(links[0].getAttribute('href')).toBe('https://ac-zeltlager.de/b');
    expect(links[0].getAttribute('target')).toBe('_blank');
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.queryByRole('link', { name: 'das' })).toBeNull();
    expect(screen.getAllByText(/\[das\]\(javascript:alert\(1\)\)/).length).toBeGreaterThan(0);
  });
});

describe('Adresse im Formular (F4)', () => {
  /** Eine Person, die Adresse als Pflicht – einmal je Anmeldung oder je Person. */
  function mitAdresse(wo: 'anmeldung' | 'person'): OeffentlicheEinstellungen {
    const e = freizeit();
    e.wer = 'einzeln';
    e.formular[wo].splice(2, 0, {
      ...EMPFOHLEN.find((x) => x.id === 'adresse')!.feld,
      zustand: 'pflicht',
    });
    return e;
  }
  const absenden = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));

  it('drei Felder mit Beschriftung und dem festen Hinweis zum Profil', () => {
    zeigen(mitAdresse('anmeldung'));
    for (const name of [/^Straße und Hausnummer/, /^PLZ/, /^Ort/])
      expect(screen.getByLabelText(name)).toBeTruthy();
    expect(screen.getByText('Wird im Profil in ChurchTools gespeichert.')).toBeTruthy();
    expect(screen.getByLabelText(/^PLZ/).getAttribute('maxlength')).toBe('20');
    expect(screen.getByLabelText(/^Straße und Hausnummer/).getAttribute('autocomplete')).toBe(
      'street-address',
    );
  });

  it('Pflicht: jeder leere Teil sagt, was fehlt – ausgefüllt geht es weiter', () => {
    zeigen(mitAdresse('person'));
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.change(screen.getByLabelText(/^Straße und Hausnummer/), {
      target: { value: 'Hauptstr. 4' },
    });
    absenden();
    expect(screen.queryByText('Bitte Straße und Hausnummer eintragen.')).toBeNull();
    expect(screen.getByText('Bitte die PLZ eintragen.')).toBeTruthy();
    expect(screen.getByText('Bitte den Ort eintragen.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^PLZ/), { target: { value: '53797' } });
    fireEvent.change(screen.getByLabelText(/^Ort/), { target: { value: 'Lohmar' } });
    absenden();
    expect(screen.queryByText('Bitte die PLZ eintragen.')).toBeNull();
    expect(screen.queryByText('Bitte den Ort eintragen.')).toBeNull();
  });
});

describe('Anrede im Formular (E77)', () => {
  function mitAnrede(): OeffentlicheEinstellungen {
    const e = freizeit();
    e.wer = 'einzeln';
    e.formular.person.splice(1, 0, {
      ...EMPFOHLEN.find((x) => x.id === 'anrede')!.feld,
      zustand: 'pflicht',
    });
    return e;
  }

  it('„Frau“ und „Herr“ zur Wahl, darunter der feste Hinweis zum Profil', () => {
    zeigen(mitAnrede());
    const gruppe = screen.getByRole('radiogroup', { name: /^Anrede/ });
    expect(
      within(gruppe)
        .getAllByRole('radio')
        .map((r) => (r as HTMLInputElement).value),
    ).toEqual(['Frau', 'Herr']);
    expect(screen.getByText('Wird im Profil in ChurchTools gespeichert.')).toBeTruthy();
  });

  it('umgestellt: „weiblich“ und „männlich“ zur Wahl', () => {
    const e = mitAnrede();
    Object.assign(e.formular.person.find((f) => f.id === 'anrede')!, {
      worte: 'geschlecht',
      frage: 'Geschlecht',
    });
    zeigen(e);
    const gruppe = screen.getByRole('radiogroup', { name: /^Geschlecht/ });
    expect(
      within(gruppe)
        .getAllByRole('radio')
        .map((r) => (r as HTMLInputElement).value),
    ).toEqual(['weiblich', 'männlich']);
  });

  it('Pflicht: ohne Wahl „Bitte ausfüllen.“ – gewählt geht es weiter', () => {
    zeigen(mitAnrede());
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    const gruppe = () => screen.getByRole('radiogroup', { name: /^Anrede/ }).parentElement!;
    expect(within(gruppe()).getByText('Bitte ausfüllen.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Herr' }));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Herr' }).checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.queryByText('Bitte ausfüllen.')).toBeNull();
  });
});

// ── F6b: Länge vor dem Absenden (M9: ohne Login kürzt ChurchTools still auf 4.000 Zeichen) ──
describe('Absenden mit Liste und langen Texten (F6b)', () => {
  afterEach(() => vi.useRealTimers());

  function echtMit(extra: Record<string, unknown>) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-16T10:00:00Z'));
    const e = freizeit();
    e.formular.anmeldung.splice(
      2,
      0,
      {
        id: 'inv',
        art: 'eigen',
        typ: 'liste',
        frage: 'Was bringst du mit?',
        hilfe: '',
        zustand: 'freiwillig',
        antworten: [],
        liste: { spalten: [{ id: 'a', name: 'Was', art: 'text' }], max: 50 },
      },
      {
        id: 'bem',
        art: 'eigen',
        typ: 'textarea',
        frage: 'Hinweise zum Gepäck',
        hilfe: '',
        zustand: 'freiwillig',
        antworten: [],
      },
    );
    const start = musterAntworten(e, HEUTE);
    Object.assign(start.anmeldung, extra);
    const onAbsenden = vi.fn().mockResolvedValue({
      personen: [{ index: 0, name: 'Maria Beispiel', ergebnis: 'angemeldet' }],
      mail: '',
    } satisfies Abgeschickt);
    render(
      <AnmeldeFormular
        ansicht={{
          basis: BASIS,
          name: 'Freizeit',
          gemeinde: 'ECG',
          einstellungen: e,
          freiePlaetze: 3,
        }}
        heute={HEUTE}
        start={start}
        onAbsenden={onAbsenden}
      />,
    );
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    vi.setSystemTime(new Date('2026-10-16T10:00:10Z'));
    return onAbsenden;
  }
  const absenden = () =>
    act(async () => fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' })));

  it('eine passende Liste geht mit – die Zeilen stehen bei den Antworten', async () => {
    const onAbsenden = echtMit({ inv: { zeilen: [{ a: 'Zelt' }, {}] } });
    await absenden();
    expect(onAbsenden).toHaveBeenCalledTimes(1);
    expect(onAbsenden.mock.calls[0][0].antworten.anmeldung.inv).toEqual({
      zeilen: [{ a: 'Zelt' }, {}],
    });
  });

  it('„(Daten)“ über 4.000 Zeichen → nichts geschickt, Satz unter der Liste (nie still gekürzt)', async () => {
    const zeilen = Array.from({ length: 45 }, (_, i) => ({ a: `${'x'.repeat(90)} ${i}` }));
    const onAbsenden = echtMit({ inv: { zeilen } });
    await absenden();
    expect(onAbsenden).not.toHaveBeenCalled();
    expect(screen.getByText(/Die Liste ist zu lang zum Speichern/)).toBeTruthy();
  });

  it('ein langer Text über 4.000 Zeichen → nichts geschickt, Meldung und Zähler am Feld', async () => {
    const onAbsenden = echtMit({ bem: 'a'.repeat(4001) });
    expect(screen.getByText('4.001 von 4.000 Zeichen')).toBeTruthy();
    await absenden();
    expect(onAbsenden).not.toHaveBeenCalled();
    expect(screen.getByText(/Das ist zu lang – höchstens 4.000 Zeichen/)).toBeTruthy();
  });

  it('Zähler erst ab 90 % der Grenze', () => {
    echtMit({ bem: 'a'.repeat(3599) });
    expect(screen.queryByText(/von 4.000 Zeichen/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/Hinweise zum Gepäck/), {
      target: { value: 'a'.repeat(3600) },
    });
    expect(screen.getByText('3.600 von 4.000 Zeichen')).toBeTruthy();
  });
});

// ── A2-3b: Person 1 füllt aus (E86) ──
describe('Person 1 füllt aus (A2-3b)', () => {
  afterEach(() => vi.useRealTimers());
  /** „Weitere Personen“, „Fotos“ als Pflicht und nur für die erste Person. */
  function familie(): OeffentlicheEinstellungen {
    const e = { ...freizeit(), wer: 'familie' as const };
    e.formular.person = e.formular.person.map((f) =>
      f.id === 'foto' ? { ...f, zustand: 'pflicht' as const, nurErste: true as const } : f,
    );
    return e;
  }
  const kasten = () =>
    screen.getByRole('heading', { name: 'Weitere Personen' }).closest('section')!;
  const fotoFrage = (c: ParentNode, i: number) =>
    c.querySelector(`input[name="af-personen.${i}.foto"]`);

  it('Familie: oben „Deine Angaben“ ohne „Person 1“; der Kasten ist anfangs leer bis auf den Knopf', () => {
    zeigen(familie(), false);
    expect(screen.getByRole('heading', { name: 'Deine Angaben' })).toBeTruthy();
    expect(screen.queryByText('Wer nimmt teil?')).toBeNull();
    expect(screen.queryByText(/^Person 1/)).toBeNull();
    // Der Name von Person 1 ist der Kontaktname – ihr Namensfeld fehlt, ihre eigenen Fragen stehen oben.
    expect(document.getElementById('af-personen.0.pname-vor')).toBeNull();
    expect(fotoFrage(document, 0)).toBeTruthy();
    expect(within(kasten()).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(kasten()).getByRole('button', { name: '+ Weitere Person' })).toBeTruthy();
  });

  it('Familie: Person 2 im Kasten ohne die Frage „nur für die erste Person“ – sie hält das Anmelden nicht auf', async () => {
    const e = familie();
    const muster = musterAntworten(e, HEUTE);
    // Wie ein Gast: Person 1 ohne eigenen Namen, Person 2 hat die Foto-Frage nie gesehen.
    const start = {
      ...muster,
      personen: muster.personen.map(({ pname, foto: _weg, ...p }, i) =>
        i === 0 ? { ...p, foto: 'Ja' } : { ...p, pname },
      ),
    };
    const onAbsenden = vi.fn().mockResolvedValue({
      personen: [
        { index: 0, name: 'Maria Beispiel', ergebnis: 'angemeldet' },
        { index: 1, name: 'Jonas Beispiel', ergebnis: 'angemeldet' },
      ],
      mail: '',
    } satisfies Abgeschickt);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-16T10:00:00Z'));
    render(
      <AnmeldeFormular
        ansicht={{ basis: BASIS, name: 'F', gemeinde: 'ECG', einstellungen: e, freiePlaetze: 3 }}
        heute={HEUTE}
        start={start}
        onAbsenden={onAbsenden}
      />,
    );
    expect(within(kasten()).getByText('Person 2')).toBeTruthy();
    expect(fotoFrage(kasten(), 1)).toBeNull();
    expect(document.getElementById('af-personen.1.pname-vor')).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/Ich bin einverstanden/));
    vi.setSystemTime(new Date('2026-10-16T10:00:10Z'));
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' })),
    );
    expect(onAbsenden).toHaveBeenCalledTimes(1);
    // Person 1 heißt wie der Kontakt – dieselben Antworten gehen an `anmeldungAufbauen`.
    const geschickt = onAbsenden.mock.calls[0][0].antworten;
    expect(geschickt.personen[0].pname).toEqual(geschickt.anmeldung.name);
    expect(geschickt.personen[1].pname).toEqual({ vor: 'Jonas', nach: 'Beispiel' });
  });

  it('Einzelperson: ein Block „Deine Angaben“ – kein „Wer nimmt teil?“, kein „Person 1“, kein Kasten', () => {
    zeigen({ ...freizeit(), wer: 'einzeln' });
    expect(screen.getByRole('heading', { name: 'Deine Angaben' })).toBeTruthy();
    expect(screen.queryByText('Wer nimmt teil?')).toBeNull();
    expect(screen.queryByText(/^Person 1/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Weitere Personen' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Weitere Person/ })).toBeNull();
  });

  it('Kinder: wie bisher – Eltern als Kontakt, „Kind 1“, „Kind 2“, ein stehengebliebener Haken wirkt nicht', () => {
    const e = { ...familie(), wer: 'kinder' as const };
    const { container } = zeigen(e);
    expect(screen.getByText('Kontakt der Eltern')).toBeTruthy();
    expect(screen.getByText('Welche Kinder meldest du an?')).toBeTruthy();
    expect(screen.getByText('Kind 1')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Deine Angaben' })).toBeNull();
    expect(fotoFrage(container, 0)).toBeTruthy();
    expect(fotoFrage(container, 1)).toBeTruthy();
  });
});

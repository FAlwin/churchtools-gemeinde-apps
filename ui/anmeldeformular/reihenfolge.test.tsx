// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { neueEinstellungen, VORLAGEN } from '@shared/anmeldung/vorlagen';
import { bausteinFeld, EMPFOHLEN, einordnen, standardStelle } from '@shared/anmeldung/baukasten';
import {
  standardFormular,
  type Feld,
  type Feldtyp,
  type Formular,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import { reihe } from '@shared/anmeldung/teilnehmende';
import { AnmeldeFormular } from './AnmeldeFormular';
import { musterAntworten } from './daten';

/**
 * **Reihenfolge im öffentlichen Formular** (A2-3a): Ältere Einstellungen ohne Marken zeigen genau die Reihenfolge von
 * vorher – Kontaktfragen, Personen, Preis, Datenschutz. Geprüft gegen die Erzeuger (Grundformular, alle Vorlagen, jeder
 * empfohlene Baustein, jede Bausteinart) und gegen `reihe()`, die eine Quelle der Reihenfolge. Der Test lief schon auf
 * dem Stand VOR dem Umbau grün (Commit davor) – so belegt er „vorher = nachher“.
 */

afterEach(cleanup);

// Jedes Feld als Marke mit seinem Pfad – nicht jede Eingabe trägt eine Kennung (Ankreuzfelder, Datenschutz).
vi.mock('./FeldEingabe', () => ({
  FeldEingabe: ({ pfad }: { pfad: string }) => <div data-pfad={pfad} />,
}));

const HEUTE = '2026-10-13';
const WER = ['einzeln', 'familie', 'kinder'] as const;

/** Mit Auswahl, damit der Preisbereich gezeichnet wird (Kennung `af-option`). */
function mitPreis(e: OeffentlicheEinstellungen): OeffentlicheEinstellungen {
  return {
    ...e,
    preis: {
      ...e.preis,
      grundpreis: {
        art: 'auswahl',
        betragCent: 0,
        gilt: 'person',
        auswahlName: 'Zimmer',
        optionen: [{ name: '4-Bett', preisCent: 5000, kontingent: 0, belegt: 0, personenJe: 0 }],
      },
    },
  };
}

/** Alle empfohlenen Bausteine und je eine Bausteinart dazu – so, wie der Baukasten sie einordnet (Antippen). */
function vollesFormular(): Formular {
  let f = standardFormular({ geburtsdatum: true });
  for (const b of EMPFOHLEN)
    if (![...f.anmeldung, ...f.person].some((x) => x.id === b.feld.id))
      f = einordnen(f, b.feld.id, b.bereich, standardStelle(f, b.bereich, b.feld.id), b.feld);
  const arten: Feldtyp[] = [
    'text',
    'textarea',
    'janein',
    'check',
    'radio',
    'select',
    'multi',
    'date',
    'number',
    'liste',
  ];
  let n = 1;
  for (const bereich of ['anmeldung', 'person'] as const)
    for (const typ of arten) {
      const feld = bausteinFeld(typ, `x${n++}`);
      f = einordnen(f, feld.id, bereich, standardStelle(f, bereich, feld.id), feld);
    }
  return f;
}

function faelle(): [string, OeffentlicheEinstellungen][] {
  const aus: [string, OeffentlicheEinstellungen][] = [];
  for (const wer of WER) {
    for (const v of VORLAGEN)
      aus.push([`Vorlage ${v.id}, ${wer}`, { ...neueEinstellungen(v.id), wer }]);
    aus.push([
      `Grundformular, ${wer}`,
      { ...neueEinstellungen('einfach'), wer, formular: standardFormular() },
    ]);
    aus.push([
      `alle Bausteine, ${wer}`,
      { ...neueEinstellungen('einfach'), wer, formular: vollesFormular() },
    ]);
  }
  return aus.map(([n, e]) => [n, mitPreis(e)]);
}

/** Die Felder in der Reihenfolge, in der sie im DOM stehen (jedes einmal); der Preisbereich als `preis`. */
function imDom(): string[] {
  const aus: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('[data-pfad], #af-option')) {
    const k = el.id === 'af-option' ? 'preis' : el.dataset.pfad!;
    if (!aus.includes(k)) aus.push(k);
  }
  return aus;
}

/** Was `reihe()` sagt: oben, je Person die Personenfragen, unten (der Preis als Bereich). */
function erwartet(e: OeffentlicheEinstellungen, personen: number): string[] {
  const r = reihe(e.formular);
  const a = (f: Feld) => (f.typ === 'price' ? 'preis' : `anmeldung.${f.id}`);
  return [
    ...r.oben.map(a),
    ...Array.from({ length: personen }, (_, i) =>
      r.person.map((f) => `personen.${i}.${f.id}`),
    ).flat(),
    ...r.unten.map(a),
  ];
}

/** In Schritten stehen die Personen seitenweise untereinander – verglichen wird je Person mit allem anderen. */
function jePerson(dom: string[], soll: string[], personen: number) {
  for (let i = 0; i < personen; i++) {
    const nur = (l: string[]) =>
      l.filter((k) => !k.startsWith('personen.') || k.startsWith(`personen.${i}.`));
    pruefeReihenfolge(nur(dom), nur(soll));
  }
}

function pruefeReihenfolge(dom: string[], soll: string[]) {
  // Nichts im DOM, was `reihe()` nicht kennt – und die Reihenfolge ist dieselbe.
  expect(dom.filter((k) => !soll.includes(k))).toEqual([]);
  expect(dom).toEqual(soll.filter((k) => dom.includes(k)));
  // Preis und Datenschutz sind wirklich gezeichnet (sonst prüfte der Test bei ihnen nichts).
  expect(dom).toContain('preis');
  expect(dom).toContain('anmeldung.priv');
}

const ansicht = (e: OeffentlicheEinstellungen) => ({
  basis: 'https://ct.test',
  name: 'Freizeit',
  gemeinde: 'Gemeinde',
  einstellungen: e,
  freiePlaetze: 30,
});

describe('Reihenfolge im öffentlichen Formular (A2-3a): ältere Einstellungen wie bisher', () => {
  it.each(faelle())('%s – eine Seite', (_, e) => {
    const start = musterAntworten(e, HEUTE);
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau start={start} />);
    pruefeReihenfolge(imDom(), erwartet(e, start.personen.length));
  });

  // A2-4: Bei „Weitere Personen“ zeigt der Baukasten zusätzlich eine Vorschau von Person 2 im Kasten – alles andere
  // steht wie bisher da (eine Person mit echten Feldern, alles auf einer Bühne).
  it.each(faelle())('%s – im Baukasten (eine Person, alles auf einer Bühne)', (_, e) => {
    render(
      <AnmeldeFormular
        ansicht={ansicht(e)}
        heute={HEUTE}
        start={musterAntworten(e, HEUTE)}
        baukasten={{ feld: (_f, _b, inhalt) => inhalt }}
      />,
    );
    pruefeReihenfolge(imDom(), erwartet(e, e.wer === 'familie' ? 2 : 1));
  });

  it.each(faelle())('%s – in Schritten, Seite für Seite', (_, roh) => {
    // Ein Schritt mitten in der Anmeldung und einer bei den Personen; alles freiwillig, damit „Weiter“ durchgeht.
    const schritt = (id: string): Feld => ({ ...bausteinFeld('schritt', id), frage: id });
    const frei = (l: Feld[]) =>
      l.map((f) => (f.zustand === 'pflicht' ? { ...f, zustand: 'freiwillig' as const } : f));
    const fo = roh.formular;
    const mitte = Math.max(
      1,
      fo.anmeldung.findIndex((f) => f.id === 'note'),
    );
    const e: OeffentlicheEinstellungen = {
      ...roh,
      formular: {
        anmeldung: frei([
          ...fo.anmeldung.slice(0, mitte),
          schritt('s1'),
          ...fo.anmeldung.slice(mitte),
        ]),
        person: frei([...fo.person.slice(0, 1), schritt('s2'), ...fo.person.slice(1)]),
      },
    };
    const start = musterAntworten(e, HEUTE);
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau start={start} />);
    const dom: string[] = [];
    for (let seite = 0; seite < 10; seite++) {
      for (const k of imDom()) if (!dom.includes(k)) dom.push(k);
      const weiter = screen.queryByRole('button', { name: 'Weiter' });
      if (!weiter) break;
      fireEvent.click(weiter);
    }
    jePerson(dom, erwartet(e, start.personen.length), start.personen.length);
  });
});

describe('Reihenfolge frei (A2-3a, E84)', () => {
  const frei = (l: Feld[]) =>
    l.map((f) =>
      f.zustand === 'pflicht' && f.typ !== 'privacy' ? { ...f, zustand: 'freiwillig' as const } : f,
    );

  it('Datenschutz über den Personen: so gezeichnet, wie `reihe` es sagt – Preis weiter unter dem Kasten', () => {
    const roh = mitPreis(neueEinstellungen('einfach'));
    const e = { ...roh, formular: einordnen(roh.formular, 'priv', 'anmeldung', 'name') };
    const start = musterAntworten(e, HEUTE);
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau start={start} />);
    const dom = imDom();
    pruefeReihenfolge(dom, erwartet(e, start.personen.length));
    expect(dom[0]).toBe('anmeldung.priv');
    expect(dom.at(-1)).toBe('preis');
  });

  it('Datenschutz auf einer übersprungenen Seite: steht auf der letzten gezeigten – ohne Haken kein Anmelden', () => {
    const roh = mitPreis(neueEinstellungen('einfach'));
    const fo = roh.formular;
    const priv = fo.anmeldung.find((f) => f.typ === 'privacy')!;
    const sb: Feld = {
      ...bausteinFeld('schritt', 'sb'),
      frage: 'Nur mit Telefon',
      bed: { modus: 'eine', regeln: [{ feld: 'tel', op: 'ausgefuellt' }] },
    };
    const s2: Feld = { ...bausteinFeld('schritt', 's2'), frage: 'Personen' };
    const e: OeffentlicheEinstellungen = {
      ...roh,
      formular: {
        anmeldung: frei([
          ...fo.anmeldung.filter((f) => f !== priv),
          { ...sb, unterKasten: true },
          { ...priv, unterKasten: true },
        ]),
        person: frei([s2, ...fo.person]),
      },
    };
    const start = { ...musterAntworten(e, HEUTE), anmeldung: {} };
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau start={start} />);
    const gesehen: string[] = [];
    for (let seite = 0; seite < 5; seite++) {
      gesehen.push(...imDom());
      const weiter = screen.queryByRole('button', { name: 'Weiter' });
      if (!weiter) break;
      fireEvent.click(weiter);
    }
    expect(gesehen).toContain('anmeldung.priv');
    // Auf der letzten Seite, mit „Verbindlich anmelden“ – ohne Haken bleibt es bei der Meldung.
    expect(imDom()).toContain('anmeldung.priv');
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.getByRole('alert').textContent).toMatch(/markierten Angaben/);
  });

  it('Pflichtfrage unter dem Kasten in einem Schritt je Person: steht auf der Seite und wird verlangt', () => {
    const roh = mitPreis(neueEinstellungen('einfach'));
    const fo = roh.formular;
    const sp: Feld = {
      ...bausteinFeld('schritt', 'sp'),
      frage: 'Nur mit Allergie',
      bed: { modus: 'eine', regeln: [{ feld: 'essen', op: 'ausgefuellt' }] },
    };
    const text = (id: string, extra: Partial<Feld>): Feld => ({
      ...bausteinFeld('text', id),
      frage: id,
      ...extra,
    });
    const i = fo.anmeldung.findIndex((f) => f.typ === 'price');
    const e: OeffentlicheEinstellungen = {
      ...roh,
      formular: {
        anmeldung: [
          ...frei(fo.anmeldung.slice(0, i)),
          text('fahrt', { zustand: 'pflicht', unterKasten: true }),
          ...frei(fo.anmeldung.slice(i)),
        ],
        person: [...frei(fo.person), text('essen', {}), sp],
      },
    };
    const muster = musterAntworten(e, HEUTE);
    const start = {
      anmeldung: { ...muster.anmeldung, fahrt: undefined, priv: true },
      personen: muster.personen.map((p) => ({ ...p, essen: 'Nüsse' })),
    };
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau start={start} />);
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(imDom()).toContain('anmeldung.fahrt');
    fireEvent.click(screen.getByRole('button', { name: 'Verbindlich anmelden' }));
    expect(screen.getByRole('alert').textContent).toMatch(/markierten Angaben/);
  });
});

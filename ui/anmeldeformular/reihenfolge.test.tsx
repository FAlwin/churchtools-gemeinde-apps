// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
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
import { folge, istGemischt, mitFolge } from '@shared/anmeldung/mischen';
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

describe('Frei gemischt, wenn sich jede Person selbst anmeldet (G2)', () => {
  /** Preis ganz oben, danach Anmeldungs- und Personenfragen im Wechsel. */
  function gemischt(): OeffentlicheEinstellungen {
    const e = mitPreis({ ...neueEinstellungen('freizeit'), wer: 'einzeln' });
    const alle = folge(e.formular).filter((f) => f.typ !== 'price' && f.id !== 'pname');
    const person = new Set(e.formular.person.map((f) => f.id));
    const p = alle.filter((f) => person.has(f.id));
    const a = alle.filter((f) => !person.has(f.id));
    const ids = ['price'];
    for (let i = 0; i < Math.max(p.length, a.length); i++)
      for (const f of [p[i], a[i]]) if (f) ids.push(f.id);
    return { ...e, formular: mitFolge(e.formular, ids) };
  }
  const soll = (e: OeffentlicheEinstellungen) => {
    const person = new Set(e.formular.person);
    // Alles, was eingeschaltet ist, muss da sein – nicht nur in der richtigen Folge.
    return folge(e.formular)
      .filter((f) => f.zustand !== 'aus' && f.id !== 'pname' && f.typ !== 'schritt')
      .map((f) =>
        f.typ === 'price' ? 'preis' : `${person.has(f) ? 'personen.0' : 'anmeldung'}.${f.id}`,
      );
  };
  const titel = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

  it('eine Seite und im Baukasten: genau die Reihenfolge der Mischung, „Deine Angaben“ einmal unter dem Preis', () => {
    const e = gemischt();
    expect(istGemischt(e.formular)).toBe(true);
    const start = musterAntworten(e, HEUTE);
    for (const baukasten of [undefined, { feld: (_f: Feld, _b: string, i: ReactNode) => i }]) {
      render(
        <AnmeldeFormular
          ansicht={ansicht(e)}
          heute={HEUTE}
          vorschau={!baukasten}
          start={start}
          baukasten={baukasten}
        />,
      );
      const dom = imDom();
      expect(dom).toEqual(soll(e));
      expect(dom[0]).toBe('preis');
      // Der Preis ist ein eigener Abschnitt, „Deine Angaben“ beginnt danach.
      expect(document.querySelector('section section')).toBeNull();
      expect(titel().indexOf('Deine Angaben')).toBe(1);
      expect(dom.indexOf('personen.0.birth')).toBeLessThan(dom.indexOf('anmeldung.name'));
      expect(titel().filter((x) => x === 'Deine Angaben')).toHaveLength(1);
      cleanup();
    }
  });

  it('Preis zwischen den Fragen: davor „Deine Angaben“, danach geht es ohne zweite Überschrift weiter', () => {
    const roh = gemischt();
    const ids = folge(roh.formular).map((f) => f.id);
    const ohne = ids.filter((x) => x !== 'price');
    const e = {
      ...roh,
      formular: mitFolge(roh.formular, [...ohne.slice(0, 4), 'price', ...ohne.slice(4)]),
    };
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau />);
    expect(imDom()).toEqual(soll(e));
    expect(document.querySelector('section section')).toBeNull();
    expect(titel().filter((x) => x === 'Deine Angaben')).toHaveLength(1);
  });

  it('Kontaktfrage hinter der letzten Personenfrage: gemischt bleibt sie in derselben Karte', () => {
    const roh = gemischt();
    const ids = folge(roh.formular)
      .map((f) => f.id)
      .filter((x) => !['price', 'priv', 'tel'].includes(x));
    const e = { ...roh, formular: mitFolge(roh.formular, [...ids, 'tel', 'price', 'priv']) };
    expect(istGemischt(e.formular)).toBe(true);
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau />);
    expect(imDom()).toEqual(soll(e));
    const karte = (pfad: string) =>
      document.querySelector(`[data-pfad="${pfad}"]`)!.closest('section');
    expect(karte('anmeldung.tel')).toBe(karte('personen.0.birth'));
    expect(karte('anmeldung.priv')).not.toBe(karte('anmeldung.tel'));
  });

  it('ungemischt bleibt es wie bisher: eine Frage unter den Personenfragen beginnt eine neue Karte', () => {
    const roh = mitPreis({ ...neueEinstellungen('freizeit'), wer: 'einzeln' });
    const e = { ...roh, formular: einordnen(roh.formular, 'note', 'anmeldung', null) };
    expect(istGemischt(e.formular)).toBe(false);
    for (const f of e.formular.anmeldung) if (f.id === 'tel') f.unterKasten = true;
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau />);
    const karte = (pfad: string) =>
      document.querySelector(`[data-pfad="${pfad}"]`)!.closest('section');
    expect(imDom().indexOf('anmeldung.tel')).toBeGreaterThan(imDom().indexOf('personen.0.birth'));
    expect(karte('anmeldung.tel')).not.toBe(karte('personen.0.birth'));
  });

  it('in Schritten: jede Seite in der Reihenfolge der Mischung', () => {
    const roh = gemischt();
    const s2: Feld = { ...bausteinFeld('schritt', 's2'), frage: 'Teil 2' };
    const frei = (l: Feld[]) =>
      l.map((f) => (f.zustand === 'pflicht' ? { ...f, zustand: 'freiwillig' as const } : f));
    const ids = folge(roh.formular).map((f) => f.id);
    const e = {
      ...roh,
      formular: mitFolge(
        { anmeldung: frei([...roh.formular.anmeldung, s2]), person: frei(roh.formular.person) },
        [...ids.slice(0, 4), 's2', ...ids.slice(4)],
      ),
    };
    render(<AnmeldeFormular ansicht={ansicht(e)} heute={HEUTE} vorschau />);
    const dom = imDom();
    // Auf beiden Seiten steht eine Frage zur Person.
    expect(dom.some((k) => k.startsWith('personen.'))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(imDom().some((k) => k.startsWith('personen.'))).toBe(true);
    expect(imDom().some((k) => dom.includes(k))).toBe(false);
    expect([...dom, ...imDom()]).toEqual(soll(e));
  });

  it('ohne sichtbare Personenfrage und mit dem Preis oben bleibt der Hinweis auf Warteliste oder „kein Platz“', () => {
    const roh = gemischt();
    const e = {
      ...roh,
      formular: {
        ...roh.formular,
        person: roh.formular.person.map((f) =>
          f.id === 'pname' ? f : { ...f, zustand: 'aus' as const },
        ),
      },
    };
    const mit = (warteliste: boolean) => ({ ...ansicht(e), freiePlaetze: 0, warteliste });
    render(<AnmeldeFormular ansicht={mit(true)} heute={HEUTE} start={musterAntworten(e, HEUTE)} />);
    expect(screen.getByText('Alle Plätze sind belegt.')).toBeTruthy();
    cleanup();
    render(
      <AnmeldeFormular ansicht={mit(false)} heute={HEUTE} start={musterAntworten(e, HEUTE)} />,
    );
    expect(screen.getByText(/Für dich ist kein Platz mehr frei/)).toBeTruthy();
  });

  it('im Login bleiben die Abschnitte: erst die Fragen der Anmeldung, dann je Person', () => {
    const e = gemischt();
    render(
      <AnmeldeFormular
        ansicht={ansicht(e)}
        heute={HEUTE}
        login={{
          personen: [{ vor: 'Anna', nach: 'Muster' }],
          kontakt: { vor: 'Anna', nach: 'Muster', mail: 'anna@beispiel.test' },
          weitereLink: 'https://anmeldung.example/',
        }}
      />,
    );
    const teil = imDom().map((k) => k.startsWith('personen.'));
    // Die Personenfragen stehen am Stück.
    expect(teil.lastIndexOf(true) - teil.indexOf(true) + 1).toBe(teil.filter(Boolean).length);
    expect(teil).toContain(true);
  });
});

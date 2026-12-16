// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { FilterKnopf } from './FilterKnopf';
import { alleKeine, eineWahl } from './filterAbschnitt';

/** Wie Termine und Planen: der Aufrufer hält die Liste der ausgeschalteten Werte. */
function Mit({ start = [] as string[], gruppen = ['Programm', 'Technik'] }) {
  const [arten, setArten] = useState(start);
  const [aus, setAus] = useState<string[]>([]);
  return (
    <>
      <FilterKnopf
        abschnitte={[
          {
            titel: 'Veranstaltungen',
            optionen: ['Gottesdienst', 'Gebetsabend'].map((t) => ({ wert: t, text: t })),
            aus: arten,
            onAus: setArten,
          },
          {
            titel: 'Gruppen',
            optionen: gruppen.map((t) => ({ wert: t, text: t })),
            aus,
            onAus: setAus,
          },
        ]}
      />
      <p>draußen</p>
      <output>{[...arten, ...aus].join(',')}</output>
    </>
  );
}

/** Ist das Häkchen gesetzt? (Hilfsfunktion: so passt der Typ für Compiler und Lint gleichermaßen.) */
const angehakt = (el: HTMLElement): boolean => (el as HTMLInputElement).checked;

afterEach(() => vi.restoreAllMocks());

describe('FilterKnopf (Entwurf A, 14.10.2026)', () => {
  it('zu, bis man tippt; dann je Abschnitt eine Überschrift und Häkchen = wird gezeigt', () => {
    render(<Mit start={['Gebetsabend']} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' }));
    const arten = within(screen.getByRole('group', { name: 'Veranstaltungen' }));
    expect(angehakt(arten.getByRole('checkbox', { name: 'Gottesdienst' }))).toBe(true);
    expect(angehakt(arten.getByRole('checkbox', { name: 'Gebetsabend' }))).toBe(false);
    expect(screen.getByRole('group', { name: 'Gruppen' })).toBeTruthy();
  });

  it('Häkchen schaltet um; die Zahl am Knopf zählt mit', () => {
    render(<Mit />);
    expect(screen.getByRole('button', { name: 'Filter' }).textContent).toBe('Filter');
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Technik' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Gottesdienst' }));
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe('Gottesdienst,Technik');
    expect(screen.getByRole('button', { name: 'Filter, 2 ausgeblendet' }).textContent).toBe(
      'Filter2',
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Technik' }));
    expect(screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' })).toBeTruthy();
  });

  it('schließt bei Tipp daneben und mit Escape – ein Tipp ins Menü schließt nicht', () => {
    render(<Mit />);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.pointerDown(screen.getByRole('checkbox', { name: 'Technik' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.pointerDown(screen.getByText('draußen'));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ragt das Menü links aus dem Bild (Knopf am Handy links in der Leiste), rückt es nach rechts (18.11.2026)', () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(375);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 5,
      right: 235,
      width: 230,
      top: 0,
      bottom: 200,
      height: 200,
      x: 5,
      y: 0,
      toJSON: () => ({}),
    });
    render(<Mit />);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(screen.getByRole('dialog', { name: 'Filter' }).style.right).toBe('-11px');
  });

  it('Abschnitte mit nur einer Möglichkeit fehlen; ganz ohne Wahl kein Knopf', () => {
    render(<Mit gruppen={['Technik']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    expect(screen.queryByRole('group', { name: 'Gruppen' })).toBeNull();
    const leer = render(
      <FilterKnopf
        abschnitte={[{ titel: 'X', optionen: [{ wert: 'a', text: 'A' }], aus: [], onAus: vi.fn() }]}
      />,
    );
    expect(leer.container.textContent).toBe('');
  });

  it('am Handy nur das Symbol – „Filter“ steht in eigenem Element, die Zahl daneben (E8-3, 05.11.2026)', () => {
    render(<Mit start={['Gebetsabend']} />);
    const knopf = screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' });
    expect([...knopf.querySelectorAll('span')].map((s) => s.textContent)).toEqual(['Filter', '1']);
  });

  it('Zusatz-Häkchen (Terminliste, 05.11.2026): eingerückt, eigener Name, aus solange die Möglichkeit aus ist', () => {
    const umschalten = vi.fn();
    const abschnitt = (aus: string[]) => ({
      titel: 'Kalender',
      optionen: [
        {
          wert: '2',
          text: 'Gottesdienste',
          zusatz: { text: 'auch ohne Ablauf', an: true, onUmschalten: umschalten },
        },
        { wert: '7', text: 'Jugend' },
      ],
      aus,
      onAus: vi.fn(),
      hinweis: 'Nur, wo du Abläufe anlegen darfst.',
    });
    const { rerender } = render(<FilterKnopf abschnitte={[abschnitt([])]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const zusatz = screen.getByRole('checkbox', { name: 'Gottesdienste: auch ohne Ablauf' });
    expect(angehakt(zusatz)).toBe(true);
    fireEvent.click(zusatz);
    expect(umschalten).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Nur, wo du Abläufe anlegen darfst.')).toBeTruthy();
    // Die Zahl am Knopf zählt nur die Möglichkeiten, nicht den Zusatz.
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();

    rerender(<FilterKnopf abschnitte={[abschnitt(['2'])]} />);
    const ausgegraut = screen.getByRole('checkbox', { name: 'Gottesdienste: auch ohne Ablauf' });
    expect(angehakt(ausgegraut)).toBe(false);
    expect((ausgegraut as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' })).toBeTruthy();
  });

  it('eine einzige Möglichkeit MIT Zusatz-Häkchen ist eine Wahl – der Knopf erscheint', () => {
    render(
      <FilterKnopf
        abschnitte={[
          {
            titel: 'Kalender',
            optionen: [
              {
                wert: '2',
                text: 'Gottesdienste',
                zusatz: { text: 'auch ohne Ablauf', an: false, onUmschalten: vi.fn() },
              },
            ],
            aus: [],
            onAus: vi.fn(),
          },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
  });
});

describe('FilterKnopf – Unterliste unter einer Möglichkeit (Wunsch 10)', () => {
  const unter = (teilweise: boolean, an: boolean[], onAlle = vi.fn()) => (
    <FilterKnopf
      abschnitte={[
        {
          titel: 'Gruppen',
          optionen: [
            {
              wert: 'a',
              text: 'Technik',
              unter: {
                teilweise,
                onAlle,
                punkte: an.map((x, i) => ({ text: `Dienst ${i}`, an: x, onUmschalten: vi.fn() })),
              },
            },
            { wert: 'b', text: 'Musik' },
          ],
          aus: [],
          onAus: vi.fn(),
        },
      ]}
    />
  );

  it('die Punkte stehen eingerückt darunter; „teilweise“ zeigt den Strich; ein Tipp ruft onAlle', () => {
    const onAlle = vi.fn();
    render(unter(true, [true, false], onAlle));
    fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
    const gruppe = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Technik' });
    expect(gruppe.indeterminate).toBe(true);
    expect(angehakt(screen.getByRole('checkbox', { name: 'Technik: Dienst 1' }))).toBe(false);
    fireEvent.click(gruppe);
    expect(onAlle).toHaveBeenCalledTimes(1);
  });

  it('ausgeblendete Punkte zählen in die Zahl am Knopf', () => {
    render(unter(true, [true, false, false]));
    expect(screen.getByRole('button', { name: 'Filter, 2 ausgeblendet' })).toBeTruthy();
  });
});

describe('FilterKnopf – Abschnitt „Anzeige“ (R6, B3)', () => {
  function Anzeige() {
    const [aus, setAus] = useState<string[]>(['breit']);
    const [gruppen, setGruppen] = useState<string[]>([]);
    return (
      <FilterKnopf
        abschnitte={[
          {
            titel: 'Gruppen',
            optionen: ['Programm', 'Technik'].map((t) => ({ wert: t, text: t })),
            aus: gruppen,
            onAus: setGruppen,
          },
          {
            titel: 'Anzeige',
            anzeige: true,
            optionen: [{ wert: 'breit', text: 'Breite Spalten' }],
            aus,
            onAus: setAus,
          },
        ]}
      />
    );
  }

  it('der Abschnitt gilt mit einer einzigen Möglichkeit als Wahl und schaltet um', () => {
    render(<Anzeige />);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const haken = screen.getByRole('checkbox', { name: 'Breite Spalten' });
    expect(angehakt(haken)).toBe(false);
    fireEvent.click(haken);
    expect(angehakt(haken)).toBe(true);
  });

  it('blendet nichts aus – die Zahl am Knopf zählt die Anzeige nicht, wohl aber einen Filter', () => {
    render(<Anzeige />);
    // „Breite Spalten“ ist aus (`aus: ['breit']`), trotzdem steht keine Zahl am Knopf.
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Technik' }));
    expect(screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' })).toBeTruthy();
  });

  it('allein (ohne Filter) gibt es den Knopf trotzdem', () => {
    render(
      <FilterKnopf
        abschnitte={[
          {
            titel: 'Anzeige',
            anzeige: true,
            optionen: [{ wert: 'breit', text: 'Breite Spalten' }],
            aus: [],
            onAus: () => {},
          },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
  });
});

describe('FilterKnopf – eine Wahl und Abkürzungen (Organigramm, B5)', () => {
  function Personen() {
    const [wahl, setWahl] = useState('aus');
    const [rollen, setRollen] = useState<string[]>([]);
    return (
      <>
        <FilterKnopf
          abschnitte={[
            eineWahl(
              'Personen',
              [
                { wert: 'aus', text: 'Aus' },
                { wert: 'rollen', text: 'Nur Rollen' },
                { wert: 'alle', text: 'Alle' },
              ],
              wahl,
              setWahl,
            ),
            {
              titel: 'Rollen',
              optionen: ['Leiter', 'Mitarbeiter'].map((t) => ({ wert: t, text: t })),
              aus: rollen,
              onAus: setRollen,
              kurz: [
                { text: 'Alle', onClick: () => setRollen([]) },
                { text: 'Nur Leitung', onClick: () => setRollen(['Mitarbeiter']) },
              ],
            },
          ]}
        />
        <output>{`${wahl}|${rollen.join(',')}`}</output>
      </>
    );
  }
  const ausgabe = () => screen.getByRole('status', { hidden: true }).textContent;

  it('Punkte statt Kästchen: genau eine gilt, ein Tipp wählt sie – und zählt nicht in die Zahl am Knopf', () => {
    render(<Personen />);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const gruppe = within(screen.getByRole('group', { name: 'Personen' }));
    expect(gruppe.getAllByRole('radio')).toHaveLength(3);
    expect(angehakt(gruppe.getByRole('radio', { name: 'Aus' }))).toBe(true);
    fireEvent.click(gruppe.getByRole('radio', { name: 'Alle' }));
    expect(ausgabe()).toBe('alle|');
    expect(angehakt(gruppe.getByRole('radio', { name: 'Alle' }))).toBe(true);
    expect(angehakt(gruppe.getByRole('radio', { name: 'Aus' }))).toBe(false);
    expect(screen.getByRole('button', { name: 'Filter' })).toBeTruthy();
  });

  it('Abkürzungen schalten mehrere Häkchen auf einmal; die Zahl zählt die abgewählten Rollen', () => {
    render(<Personen />);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const rollen = within(screen.getByRole('group', { name: 'Rollen' }));
    fireEvent.click(rollen.getByRole('button', { name: 'Nur Leitung' }));
    expect(ausgabe()).toBe('aus|Mitarbeiter');
    expect(angehakt(rollen.getByRole('checkbox', { name: 'Mitarbeiter' }))).toBe(false);
    expect(screen.getByRole('button', { name: 'Filter, 1 ausgeblendet' })).toBeTruthy();
    fireEvent.click(rollen.getByRole('button', { name: 'Alle' }));
    expect(ausgabe()).toBe('aus|');
  });
});

describe('alleKeine – Kurzwege „Alle | Keine“', () => {
  it('„Keine“ behält, was schon aus ist und gerade nicht zur Wahl steht; „Alle“ leert die Liste', () => {
    const onAus = vi.fn();
    const [alle, keine] = alleKeine(
      ['Gottesdienst', 'Gebetsabend'].map((t) => ({ wert: t, text: t })),
      ['Gebetsabend', 'Weihnachten'],
      onAus,
    );
    keine.onClick();
    expect(onAus).toHaveBeenLastCalledWith(['Gottesdienst', 'Gebetsabend', 'Weihnachten']);
    alle.onClick();
    expect(onAus).toHaveBeenLastCalledWith([]);
  });
});

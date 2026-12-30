// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { anfangsOffen, anordnen, GEMEINDE, sichtbarerBaum } from '@shared/organigramm/ansichten';
import type { Knoten } from '@shared/organigramm/gruppen';
import { sichtFarbe, TAILWIND_500 } from '@shared/organigramm/farbe';
import type { PersonenWahl } from '@shared/organigramm/personen';
import { anfang, ganz, mitte } from './leinwand';
import { Diagramm } from './Diagramm';
import type { KastenInhalt } from './kastenPersonen';
import { messung, NAME_NACH_KACHEL } from './messung';

// jsdom hat keine Zeichenfläche zum Messen – geschätzt wie im Browser ohne Canvas.
vi.mock('./textBreite', () => ({ textBreite: (t: string) => t.length * 8 }));

const g = (id: number, name: string, kinder: Knoten[] = []): Knoten => ({
  gruppe: { id, name, typId: 2, statusId: 1, farbe: null },
  kinder,
});
const BAUM = [
  g(10, 'Gottesdienst', [g(7, 'Technik', [g(12, 'Stream'), g(15, 'Ton')]), g(8, 'Predigt')]),
  g(47, 'Café'),
];
const sicht = (offen = anfangsOffen(BAUM)) => sichtbarerBaum(BAUM, 'ECG', null, offen);
// So misst das Diagramm – der Erzeuger selbst (mit der gemockten Textbreite), keine nachgebaute Formel.
const { breite } = messung({ name: 'Lato, sans-serif', stand: 0 });
/** Typfarben wie in der Test-Instanz: Dienste lime. */
const FARBE = sichtFarbe(new Map([[2, 'lime']]));
const FLAECHE = { breite: 800, hoehe: 600 };

const blick = () =>
  screen.getByRole('group', { name: 'Organigramm' }).querySelector('g')!.getAttribute('transform');
const alsText = (b: { s: number; x: number; y: number }) =>
  `translate(${b.x} ${b.y}) scale(${b.s})`;

/** jsdom kennt kein `PointerEvent` – ohne dieses kämen Koordinaten und Zeiger-Nummer beim Ziehen nicht an. */
class ZeigerEreignis extends MouseEvent {
  pointerId: number;
  pointerType: string;
  constructor(typ: string, init: PointerEventInit = {}) {
    super(typ, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? '';
  }
}

beforeEach(() => {
  vi.stubGlobal('PointerEvent', ZeigerEreignis);
  // jsdom misst nichts – die Fläche des Diagramms ist hier 800 × 600.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    x: 0,
    y: 0,
    width: FLAECHE.breite,
    height: FLAECHE.hoehe,
    right: FLAECHE.breite,
    bottom: FLAECHE.hoehe,
    toJSON: () => ({}),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function zeigen(art: 'oben' | 'links' | 'mindmap' = 'oben', s = sicht()) {
  const onGruppe = vi.fn();
  const onUmklappen = vi.fn();
  const r = render(
    <Diagramm art={art} sicht={s} onGruppe={onGruppe} onUmklappen={onUmklappen} farbe={FARBE} />,
  );
  return { onGruppe, onUmklappen, ...r };
}

describe('Diagramm (O7b-5)', () => {
  it('„klickbar“ wählt, welche Kästchen etwas öffnen – die anderen sind keine Knöpfe', () => {
    render(
      <Diagramm
        art="oben"
        sicht={sicht()}
        onGruppe={vi.fn()}
        onUmklappen={vi.fn()}
        farbe={FARBE}
        klickbar={(id) => id === 10}
      />,
    );
    expect(screen.getByRole('button', { name: 'Gottesdienst' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Café' })).toBeNull();
  });

  it('„Ganz zeigen“ misst den Streifen der Knöpfe und lässt ihn frei', () => {
    const ganzeFlaeche = {
      left: 0,
      top: 0,
      x: 0,
      y: 0,
      width: FLAECHE.breite,
      height: FLAECHE.hoehe,
      right: FLAECHE.breite,
      bottom: FLAECHE.hoehe,
      toJSON: () => ({}),
    };
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      // Die Knopfleiste: unten in der Fläche, 50 px über dem Rand.
      return this.querySelector?.('[aria-label="Vergrößern"]')
        ? { ...ganzeFlaeche, top: 550, y: 550, height: 38, bottom: 588 }
        : ganzeFlaeche;
    });
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Ganz zeigen' }));
    expect(blick()).toBe(
      alsText(ganz(anordnen('oben', sicht(), breite).rahmen, { ...FLAECHE, unten: 50 })),
    );
  });
});

describe('Diagramm (O7b-3)', () => {
  it('jede sichtbare Gruppe ein Kästchen zum Klicken – die Gemeinde selbst nicht', () => {
    zeigen();
    for (const n of ['Gottesdienst', 'Technik', 'Predigt', 'Café'])
      expect(screen.getByRole('button', { name: n })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Stream' })).toBeNull(); // Technik ist zu
    expect(screen.queryByRole('button', { name: 'ECG' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Organigramm' }).textContent).toContain('ECG');
  });

  it('Klick und Enter öffnen die Gruppe', () => {
    const { onGruppe } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Predigt' }));
    expect(onGruppe).toHaveBeenLastCalledWith(8, '10/8');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Café' }), { key: 'Enter' });
    expect(onGruppe).toHaveBeenLastCalledWith(47, '47');
  });

  it('der Schalter zeigt die Zahl der versteckten Untergruppen, klappt über den Pfad – auch mit der Leertaste', () => {
    const { onUmklappen } = zeigen();
    const technik = screen.getByRole('button', { name: 'Technik aufklappen' });
    expect(technik.getAttribute('aria-expanded')).toBe('false');
    expect(technik.textContent).toBe('2');
    fireEvent.click(technik);
    expect(onUmklappen).toHaveBeenLastCalledWith('10/7');
    const gd = screen.getByRole('button', { name: 'Gottesdienst zuklappen' });
    // Das „−“ ist ein Strich genau durch die Mitte des Kreises (als Schriftzeichen saß es zu tief).
    expect(gd.textContent).toBe('');
    const kreis = gd.querySelector('circle')!;
    const strich = gd.querySelector('line')!;
    const cx = Number(kreis.getAttribute('cx'));
    const cy = Number(kreis.getAttribute('cy'));
    expect(Number(strich.getAttribute('y1'))).toBe(cy);
    expect(Number(strich.getAttribute('y2'))).toBe(cy);
    expect((Number(strich.getAttribute('x1')) + Number(strich.getAttribute('x2'))) / 2).toBe(cx);
    fireEvent.keyDown(gd, { key: ' ' });
    expect(onUmklappen).toHaveBeenLastCalledWith('10');
  });

  it('Ziehen verschiebt – und ein Ziehen, das auf einem Kästchen beginnt, öffnet es nicht', () => {
    const { onGruppe } = zeigen();
    const flaeche = screen.getByRole('group', { name: 'Organigramm' });
    const vorher = blick();
    const kaestchen = screen.getByRole('button', { name: 'Predigt' });
    fireEvent.pointerDown(kaestchen, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(flaeche, { pointerId: 1, clientX: 130, clientY: 90 });
    fireEvent.pointerUp(flaeche, { pointerId: 1, clientX: 130, clientY: 90 });
    fireEvent.click(kaestchen);
    expect(onGruppe).not.toHaveBeenCalled();
    const b = anfang(anordnen('oben', sicht(), breite), FLAECHE);
    expect(vorher).toBe(alsText(b));
    // Die erste Bewegung (über 4 px) zählt schon mit: 30 nach rechts, 10 nach oben.
    expect(blick()).toBe(alsText({ ...b, x: b.x + 30, y: b.y - 10 }));
  });

  it('lässt sich der Zeiger nicht festhalten, wird trotzdem gezogen (Test-Instanz 28.10.2026)', () => {
    const { onGruppe } = zeigen();
    const flaeche = screen.getByRole('group', { name: 'Organigramm' });
    (flaeche as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {
      throw new DOMException('Kein aktiver Zeiger', 'NotFoundError');
    };
    const vorher = blick();
    const kaestchen = screen.getByRole('button', { name: 'Predigt' });
    fireEvent.pointerDown(kaestchen, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(flaeche, { pointerId: 1, clientX: 130, clientY: 100 });
    fireEvent.pointerUp(flaeche, { pointerId: 1, clientX: 130, clientY: 100 });
    fireEvent.click(kaestchen);
    expect(blick()).not.toBe(vorher);
    expect(onGruppe).not.toHaveBeenCalled();
  });

  it('ein Wackeln unter 4 px ist noch ein Klick', () => {
    const { onGruppe } = zeigen();
    const kaestchen = screen.getByRole('button', { name: 'Predigt' });
    fireEvent.pointerDown(kaestchen, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(kaestchen, { pointerId: 1, clientX: 102, clientY: 101 });
    fireEvent.pointerUp(kaestchen, { pointerId: 1, clientX: 102, clientY: 101 });
    fireEvent.click(kaestchen);
    expect(onGruppe).toHaveBeenCalledWith(8, '10/8');
  });

  it('Mausrad und + vergrößern, − verkleinert, „Ganz zeigen“ passt alles ein', () => {
    zeigen();
    const s = () => Number(/scale\(([\d.]+)\)/.exec(blick()!)![1]);
    const s0 = s();
    fireEvent.wheel(screen.getByRole('group', { name: 'Organigramm' }), {
      deltaY: -100,
      clientX: 400,
      clientY: 300,
    });
    expect(s()).toBeGreaterThan(s0);
    const s1 = s();
    fireEvent.click(screen.getByRole('button', { name: 'Vergrößern' }));
    expect(s()).toBeCloseTo(s1 * 1.25);
    fireEvent.click(screen.getByRole('button', { name: 'Verkleinern' }));
    expect(s()).toBeCloseTo(s1);
    fireEvent.click(screen.getByRole('button', { name: 'Ganz zeigen' }));
    expect(blick()).toBe(alsText(ganz(anordnen('oben', sicht(), breite).rahmen, FLAECHE)));
  });

  it('auf- und zuklappen lässt den Blick stehen; eine neue Ansicht oder Spitze fängt neu an', () => {
    const { rerender, onGruppe, onUmklappen } = zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Vergrößern' }));
    const gezoomt = blick();
    const auf = sicht(new Set([...anfangsOffen(BAUM), '10/7']));
    rerender(
      <Diagramm
        art="oben"
        sicht={auf}
        onGruppe={onGruppe}
        onUmklappen={onUmklappen}
        farbe={FARBE}
      />,
    );
    expect(screen.getByRole('button', { name: 'Stream' })).toBeTruthy();
    expect(blick()).toBe(gezoomt);
    rerender(
      <Diagramm
        art="mindmap"
        sicht={auf}
        onGruppe={onGruppe}
        onUmklappen={onUmklappen}
        farbe={FARBE}
      />,
    );
    expect(blick()).toBe(alsText(anfang(anordnen('mindmap', auf, breite), FLAECHE)));
    const ab = sichtbarerBaum(BAUM, 'ECG', '10', new Set(['10']));
    fireEvent.click(screen.getByRole('button', { name: 'Vergrößern' }));
    rerender(
      <Diagramm
        art="mindmap"
        sicht={ab}
        onGruppe={onGruppe}
        onUmklappen={onUmklappen}
        farbe={FARBE}
      />,
    );
    expect(blick()).toBe(alsText(anfang(anordnen('mindmap', ab, breite), FLAECHE)));
  });

  it('eine andere Personen-Wahl fängt neu an (die Kästchen ändern ihre Größe); nachgeladene Mitglieder allein nicht (O7b-6)', () => {
    const inhalt = (): KastenInhalt => ({
      art: 'rollen',
      gruppen: [{ rolle: 'Leiter', namen: ['Alwin Friesen', 'Bea Berg'], nurZahl: false }],
    });
    const { rerender, onGruppe, onUmklappen } = zeigen();
    const mit = (wahl: PersonenWahl, i: () => KastenInhalt) => (
      <Diagramm
        art="oben"
        sicht={sicht()}
        onGruppe={onGruppe}
        onUmklappen={onUmklappen}
        farbe={FARBE}
        personen={{ wahl, inhalt: i }}
      />
    );
    rerender(mit('rollen', inhalt));
    const m = messung({ name: 'Lato, sans-serif', stand: 0 }, inhalt);
    expect(blick()).toBe(alsText(anfang(anordnen('oben', sicht(), m.breite, m.hoehe), FLAECHE)));
    fireEvent.click(screen.getByRole('button', { name: 'Vergrößern' }));
    const gezoomt = blick();
    // Neue Mitglieder (ein neuer `inhalt`) messen die Kästchen neu, lassen den Blick aber stehen.
    rerender(mit('rollen', () => inhalt()));
    expect(blick()).toBe(gezoomt);
    rerender(mit('alle', inhalt));
    expect(blick()).not.toBe(gezoomt);
    expect(blick()).toBe(alsText(anfang(anordnen('oben', sicht(), m.breite, m.hoehe), FLAECHE)));
  });

  it('mit der Tastatur zu einem Kästchen außerhalb des Blicks → dorthin geschoben', () => {
    zeigen();
    fireEvent.click(screen.getByRole('button', { name: 'Ganz zeigen' }));
    // Weit weg schieben: alles liegt links außerhalb.
    const flaeche = screen.getByRole('group', { name: 'Organigramm' });
    fireEvent.pointerDown(flaeche, { pointerId: 1, clientX: 700, clientY: 300 });
    fireEvent.pointerMove(flaeche, { pointerId: 1, clientX: -2000, clientY: 300 });
    fireEvent.pointerUp(flaeche, { pointerId: 1 });
    const weg = blick();
    fireEvent.focus(screen.getByRole('button', { name: 'Café' }));
    expect(blick()).not.toBe(weg);
    const m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)/.exec(blick()!)!;
    const a = anordnen('oben', sicht(), breite);
    const cafe = a.knoten.find((k) => k.knoten.name === 'Café')!;
    const mitte = (cafe.x + cafe.breite / 2) * Number(m[3]) + Number(m[1]);
    expect(mitte).toBeCloseTo(FLAECHE.breite / 2);
  });

  it('mit der Maus auf ein angeschnittenes Kästchen: nichts verrutscht beim Drücken – der erste Klick öffnet', () => {
    zeigen();
    const flaeche = screen.getByRole('group', { name: 'Organigramm' });
    fireEvent.pointerDown(flaeche, { pointerId: 1, clientX: 700, clientY: 300 });
    fireEvent.pointerMove(flaeche, { pointerId: 1, clientX: -2000, clientY: 300 });
    fireEvent.pointerUp(flaeche, { pointerId: 1 });
    const vorher = blick();
    const cafe = screen.getByRole('button', { name: 'Café' });
    // Der Browser setzt den Fokus schon beim Drücken der Maus.
    fireEvent.pointerDown(cafe, { pointerId: 1, clientX: 5, clientY: 100 });
    fireEvent.focus(cafe);
    expect(blick()).toBe(vorher);
  });

  it('klebt nicht an der Maus: außerhalb losgelassen oder rechte Taste → danach verschiebt sich nichts', () => {
    zeigen();
    const flaeche = screen.getByRole('group', { name: 'Organigramm' });
    const vorher = blick();
    const maus = { pointerId: 1, pointerType: 'mouse' };
    fireEvent.pointerDown(flaeche, { ...maus, buttons: 1, clientX: 100, clientY: 100 });
    // Losgelassen außerhalb – das Ereignis kam nie an; die Maus kommt ohne gedrückte Taste zurück.
    fireEvent.pointerMove(flaeche, { ...maus, buttons: 0, clientX: 300, clientY: 100 });
    fireEvent.pointerMove(flaeche, { ...maus, buttons: 0, clientX: 400, clientY: 100 });
    expect(blick()).toBe(vorher);
    fireEvent.pointerDown(flaeche, { ...maus, button: 2, buttons: 2, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(flaeche, { ...maus, buttons: 2, clientX: 300, clientY: 100 });
    expect(blick()).toBe(vorher);
  });

  it('der lange Name der Gemeinde an der Spitze bleibt ganz – als Gruppe darunter würde er gekürzt (Test-Instanz 28.10.2026)', () => {
    const name = 'Evangeliumschristen- Gemeinde e.V.';
    const baum = [g(1, name)];
    zeigen('oben', sichtbarerBaum(baum, name, null, anfangsOffen(baum)));
    const texte = [
      ...screen.getByRole('group', { name: 'Organigramm' }).querySelectorAll('text'),
    ].map((t) => t.textContent);
    expect(texte[0]).toBe(name);
    // Die Gruppe darunter: erst der Buchstabe ihrer Kachel (O7b-8), dann der gekürzte Name.
    expect(texte[1]).toBe('E');
    expect(texte[2]).toMatch(/…$/);
  });

  it('vor jedem Namen die Kachel in der Gruppenfarbe (O7b-8) – nicht bei der Gemeinde; der Name steht dahinter', () => {
    zeigen('oben', sicht(new Set([...anfangsOffen(BAUM), '10/7'])));
    const diagramm = screen.getByRole('group', { name: 'Organigramm' });
    const kaesten = [...diagramm.querySelectorAll('g')].filter((g) =>
      g.querySelector(':scope > title'),
    );
    for (const k of kaesten) {
      const name = k.querySelector('title')!.textContent;
      const [kasten, kachel] = k.querySelectorAll('rect');
      if (name === 'ECG') {
        expect(kachel).toBeUndefined();
        continue;
      }
      expect(kachel.style.fill, name).toBe(TAILWIND_500.lime); // die Typfarbe der Dienste
      const [buchstabe, text] = k.querySelectorAll('text');
      expect(buchstabe.textContent).toBe(name[0]);
      // Der Name beginnt hinter der Kachel (links ausgerichtet), nicht mehr in der Mitte des Kästchens.
      expect(Number(text.getAttribute('x'))).toBe(
        Number(kasten.getAttribute('x')) + NAME_NACH_KACHEL,
      );
      expect(Number(text.getAttribute('x'))).toBeGreaterThan(
        Number(kachel.getAttribute('x')) + Number(kachel.getAttribute('width')),
      );
      expect(Number(kachel.getAttribute('x'))).toBeGreaterThan(Number(kasten.getAttribute('x')));
    }
  });

  it('kein +/− liegt auf einer Kachel – in allen drei Ansichten, mit und ohne Personen (Demo 29.10.2026: 1 bzw. 2 px)', () => {
    const inhalt = (): KastenInhalt => ({
      art: 'rollen',
      gruppen: [{ rolle: 'Leiter', namen: ['Alwin Friesen'], nurZahl: false }],
    });
    const auf = sicht(new Set([...anfangsOffen(BAUM), '10/7']));
    for (const art of ['oben', 'links', 'mindmap'] as const)
      for (const personen of [undefined, { wahl: 'rollen' as const, inhalt }]) {
        const { unmount } = render(
          <Diagramm
            art={art}
            sicht={auf}
            onGruppe={vi.fn()}
            onUmklappen={vi.fn()}
            farbe={FARBE}
            personen={personen}
          />,
        );
        const svg = screen.getByRole('group', { name: 'Organigramm' });
        const kreise = [...svg.querySelectorAll('circle')].map((c) => ({
          x: Number(c.getAttribute('cx')),
          y: Number(c.getAttribute('cy')),
          r: Number(c.getAttribute('r')),
        }));
        const kacheln = [...svg.querySelectorAll('rect')]
          .filter((r) => r.style.fill)
          .map((r) => ({
            x: Number(r.getAttribute('x')),
            y: Number(r.getAttribute('y')),
            w: Number(r.getAttribute('width')),
          }));
        expect(kacheln.length).toBeGreaterThan(3);
        for (const k of kacheln)
          for (const c of kreise) {
            // Abstand vom Mittelpunkt des +/− zum nächsten Punkt der Kachel – mindestens der Halbmesser.
            const nx = Math.max(k.x, Math.min(c.x, k.x + k.w));
            const ny = Math.max(k.y, Math.min(c.y, k.y + k.w));
            expect(
              Math.hypot(nx - c.x, ny - c.y),
              `${art} ${personen ? 'mit' : 'ohne'}`,
            ).toBeGreaterThanOrEqual(c.r);
          }
        unmount();
      }
  });

  it('lange Namen werden mit … gekürzt, der volle Name steht im Titel', () => {
    const lang = [g(1, 'Ein ausgesprochen langer Gruppenname, der nicht passt')];
    zeigen('oben', sichtbarerBaum(lang, 'ECG', null, anfangsOffen(lang)));
    const k = screen.getByRole('button', {
      name: 'Ein ausgesprochen langer Gruppenname, der nicht passt',
    });
    // Der erste Text ist der Buchstabe der Kachel (O7b-8), dann der Name.
    expect(k.querySelectorAll('text')[1].textContent).toMatch(/…$/);
    expect(k.querySelector('title')!.textContent).toBe(
      'Ein ausgesprochen langer Gruppenname, der nicht passt',
    );
  });
});

describe('Diagramm: „Dorthin“ und „2×“ (O10-2)', () => {
  const offen = new Set(['gemeinde', '10', '10/7', '47']);
  const flaeche = () => ({ ...FLAECHE, unten: 0 });
  const lageVon = (schluessel: string, s = sicht(offen)) =>
    anordnen('oben', s, breite, messung({ name: 'Lato, sans-serif', stand: 0 }).hoehe).knoten.find(
      (l) => l.knoten.schluessel === schluessel,
    )!;

  it('ein Sprung rückt den Blick so, dass die Stelle mittig steht – der Zoom bleibt', () => {
    const s = sicht(offen);
    const { rerender } = render(
      <Diagramm art="oben" sicht={s} onGruppe={vi.fn()} onUmklappen={vi.fn()} farbe={FARBE} />,
    );
    const vorher = blick();
    rerender(
      <Diagramm
        art="oben"
        sicht={s}
        onGruppe={vi.fn()}
        onUmklappen={vi.fn()}
        farbe={FARBE}
        ziel={{ schluessel: '10/7/15', nr: 1 }}
      />,
    );
    const anfangsBlick = anfang(
      anordnen('oben', s, breite, () => 36),
      flaeche(),
    );
    expect(blick()).not.toBe(vorher);
    // Genau das, was die Rechnung sagt (Erzeuger `mitte`), mit dem Zoom des Anfangs-Blicks.
    const erwartet = mitte(anfangsBlick, lageVon('10/7/15', s), flaeche());
    expect(blick()).toBe(alsText(erwartet));
  });

  it('der Blick rückt nur einmal je Sprung – danach lässt er sich wieder verschieben', () => {
    const s = sicht(offen);
    const ziel = { schluessel: '10/7/15', nr: 1 };
    const props = {
      art: 'oben' as const,
      sicht: s,
      onGruppe: vi.fn(),
      onUmklappen: vi.fn(),
      farbe: FARBE,
    };
    const { rerender } = render(<Diagramm {...props} ziel={ziel} />);
    const mittig = blick();
    fireEvent.pointerDown(screen.getByRole('group', { name: 'Organigramm' }), {
      clientX: 100,
      clientY: 100,
      pointerId: 1,
    });
    fireEvent.pointerMove(screen.getByRole('group', { name: 'Organigramm' }), {
      clientX: 160,
      clientY: 130,
      pointerId: 1,
    });
    const verschoben = blick();
    expect(verschoben).not.toBe(mittig);
    // Neu gezeichnet (gleicher Sprung): der Blick bleibt, wo der Mensch ihn hingeschoben hat.
    rerender(<Diagramm {...props} ziel={{ ...ziel }} />);
    expect(blick()).toBe(verschoben);
  });

  it('„2×“ steht hinter dem Namen, ist beschriftet – und das Kästchen ist dafür breiter', () => {
    const s = sicht(offen);
    const { container } = render(
      <Diagramm
        art="oben"
        sicht={s}
        onGruppe={vi.fn()}
        onUmklappen={vi.fn()}
        farbe={FARBE}
        mehrfach={new Map([[15, 2]])}
      />,
    );
    const zeichen = container.querySelectorAll('text');
    const treffer = [...zeichen].filter((t) => t.textContent?.includes('2×'));
    expect(treffer).toHaveLength(1);
    expect(treffer[0].querySelector('title')?.textContent).toBe('steht unter 2 Obergruppen');
    // Messung und Bild nutzen dieselbe Breite: Mit Zeichen ist „Ton“ breiter als ohne.
    const mit = messung({ name: 'Lato, sans-serif', stand: 0 }, undefined, new Map([[15, 2]]));
    expect(mit.breite(lageVon('10/7/15', s).knoten)).toBeGreaterThan(
      breite(lageVon('10/7/15', s).knoten),
    );
  });
});

describe('Platzhalter im Diagramm (O10-4)', () => {
  const MIT: Knoten[] = [
    ...BAUM,
    {
      gruppe: {
        id: 9,
        name: 'Gruppe, die du nicht sehen kannst',
        typId: null,
        statusId: null,
        farbe: null,
      },
      kinder: [g(80, 'Hauskreis Nord')],
      verborgen: true,
    },
  ];
  const sichtMit = sichtbarerBaum(MIT, 'ECG', null, anfangsOffen(MIT));
  const NAME = 'Gruppe, die du nicht sehen kannst';

  it('ohne „klickbar“ nie ein Knopf – und „2×“ gibt es für ihn auch dann nicht, wenn seine ID in der Zählung steht', () => {
    render(
      <Diagramm
        art="oben"
        sicht={sichtMit}
        onGruppe={vi.fn()}
        onUmklappen={vi.fn()}
        farbe={FARBE}
        mehrfach={new Map([[9, 2]])}
      />,
    );
    expect(screen.queryByRole('button', { name: NAME })).toBeNull();
    expect(screen.getByRole('button', { name: 'Hauskreis Nord' })).toBeTruthy();
    expect(screen.queryByText('2×')).toBeNull();
  });

  it('auch wenn „klickbar“ ihn freigäbe (Präsentation): nie ein Knopf, nie ein Aufruf mit seiner ID', () => {
    const onGruppe = vi.fn();
    render(
      <Diagramm
        art="oben"
        sicht={sichtMit}
        onGruppe={onGruppe}
        onUmklappen={vi.fn()}
        farbe={FARBE}
        klickbar={() => true}
      />,
    );
    expect(screen.queryByRole('button', { name: NAME })).toBeNull();
    fireEvent.click(screen.getByText(NAME, { selector: 'text' }));
    expect(onGruppe).not.toHaveBeenCalled();
    // Die echten Gruppen daneben bleiben so klickbar, wie „klickbar“ es sagt.
    expect(screen.getByRole('button', { name: 'Gottesdienst' })).toBeTruthy();
  });
});

describe('Diagramm bei einer Suche (30.12.2026)', () => {
  const treffer = (name: string, pfad: string) => ({
    sicht: sichtbarerBaum(
      [g(10, 'Gottesdienst', [g(8, name)])],
      'ECG',
      null,
      new Set([GEMEINDE, '10']),
    ),
    suche: { treffer: new Set([pfad]) },
  });
  const bild = (s: ReturnType<typeof sicht>, suche?: { treffer: Set<string> }) => (
    <Diagramm
      art="oben"
      sicht={s}
      onGruppe={vi.fn()}
      onUmklappen={vi.fn()}
      farbe={FARBE}
      suche={suche}
    />
  );
  const eingepasst = (s: ReturnType<typeof sicht>) =>
    alsText(anfang(anordnen('oben', s, breite), FLAECHE));

  it('passt die Treffer neu ein – auch beim nächsten Suchwort', () => {
    const { rerender } = render(bild(sicht()));
    const eins = treffer('Predigt', '10/8');
    rerender(bild(eins.sicht, eins.suche));
    expect(blick()).toBe(eingepasst(eins.sicht));
    expect(blick()).not.toBe(eingepasst(sicht()));
    const zwei = treffer('Predigt und Lehre und noch viel mehr Text', '10/9');
    rerender(bild(zwei.sicht, zwei.suche));
    expect(blick()).toBe(eingepasst(zwei.sicht));
  });

  it('nach der Suche steht der Blick wieder dort, wo er vorher war', () => {
    const { rerender } = render(bild(sicht()));
    fireEvent.click(screen.getByRole('button', { name: 'Vergrößern' }));
    const vorher = blick();
    const eins = treffer('Predigt', '10/8');
    rerender(bild(eins.sicht, eins.suche));
    expect(blick()).not.toBe(vorher);
    rerender(bild(sicht()));
    expect(blick()).toBe(vorher);
  });
});

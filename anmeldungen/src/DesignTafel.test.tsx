// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  FARBEN,
  NEUTRALFARBEN,
  kontrastVerhaeltnis,
  vorlageVon,
} from '@shared/anmeldung/gestaltung';
import type { Gestaltung } from '@shared/anmeldung/formular';
import { DesignTafel } from './DesignTafel';
import type { Favoriten } from './farbFavoriten';

/** Eine Gestaltung aus der Vorlage „klassisch“, der Aufbau lässt sich je Test setzen. */
const gestaltung = (aufbau: Gestaltung['aufbau']): Gestaltung =>
  ({ ...vorlageVon('klassisch').werte, vorlage: 'klassisch', aufbau }) as Gestaltung;

const zeigen = (
  aufbau: Gestaltung['aufbau'] = 'kopfband',
  aenderung: Partial<Gestaltung> = {},
  onGestaltung: (g: Gestaltung) => void = vi.fn(),
  favoriten: Favoriten = { art: 'bereit', farben: [] },
  onMerken: (hex: string, merken: boolean) => Promise<void> = vi.fn().mockResolvedValue(undefined),
) =>
  render(
    <DesignTafel
      gestaltung={{ ...gestaltung(aufbau), ...aenderung }}
      onGestaltung={onGestaltung}
      ctLogo={null}
      veranstaltungId={1}
      favoriten={favoriten}
      onMerken={onMerken}
    />,
  );
const reiter = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('DesignTafel (B1): Reiter', () => {
  it('sechs Reiter, „Start“ ist beim Öffnen aktiv und zeigt nur die Startpunkte', () => {
    zeigen();
    const leiste = screen.getByRole('navigation', { name: 'Bereiche des Designs' });
    const namen = [...leiste.querySelectorAll('button')].map((b) => b.textContent);
    expect(namen).toEqual(['Start', 'Aufbau', 'Kopf', 'Farben', 'Schrift', 'Felder']);
    expect(screen.getByRole('button', { name: 'Start' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/seitdem geändert/)).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Grundfarben' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Volle Breite' })).toBeNull();
  });

  it('Wechsel zeigt nur den Inhalt des gewählten Reiters', () => {
    zeigen();
    reiter('Farben');
    expect(screen.getByRole('group', { name: 'Grundfarben' })).toBeTruthy();
    expect(screen.queryByText(/seitdem geändert/)).toBeNull();
    reiter('Felder');
    expect(screen.getByRole('button', { name: 'Volle Breite' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Ecken' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Grundfarben' })).toBeNull();
    reiter('Schrift');
    expect(screen.getByRole('button', { name: 'Größere Schrift' })).toBeTruthy();
    reiter('Aufbau');
    expect(screen.getByRole('group', { name: 'Breite des Formulars' })).toBeTruthy();
  });

  it('„Abschnitte bunt“ steht unter Farben, nicht unter Felder', () => {
    zeigen();
    reiter('Felder');
    expect(screen.queryByRole('button', { name: /Abschnitte bunt/ })).toBeNull();
    reiter('Farben');
    expect(screen.getByRole('button', { name: /Abschnitte bunt/ })).toBeTruthy();
  });
});

describe('DesignTafel (B1/E90): Kopfhöhe nur, wo sie wirkt', () => {
  it('Kopfband: Klein / Mittel / Groß', () => {
    zeigen('kopfband');
    reiter('Kopf');
    expect(screen.getByRole('group', { name: 'Kopfhöhe' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Klein' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mittel' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Groß' })).toBeTruthy();
    expect(screen.queryByText(/keine Kopfhöhe/)).toBeNull();
  });

  it('Karte: ein Satz statt der Knöpfe, die Ausrichtung bleibt', () => {
    zeigen('karte');
    reiter('Kopf');
    expect(
      screen.getByText('Bei „Karte“ steht der Titel in der Karte – keine Kopfhöhe.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Klein' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Ausrichtung im Kopf' })).toBeTruthy();
  });

  it('Zweigeteilt: „Höhe des Kopfs am Handy“ mit Hinweis, die Ausrichtung bleibt', () => {
    zeigen('geteilt');
    reiter('Kopf');
    expect(screen.getByRole('group', { name: 'Höhe des Kopfs am Handy' })).toBeTruthy();
    expect(screen.getByText('Am Computer füllt der Kopf die linke Spalte.')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Kopfhöhe' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Ausrichtung im Kopf' })).toBeTruthy();
  });
});

describe('DesignTafel (B2/E92): Farben – Rolle antippen, dann Farbe', () => {
  const rolle = (name: string) =>
    within(screen.getByRole('group', { name: 'Was einfärben?' })).getByRole('button', { name });
  const gedrueckt = (el: HTMLElement) => el.getAttribute('aria-pressed') === 'true';
  const rollenNamen = () =>
    [...screen.getByRole('group', { name: 'Was einfärben?' }).querySelectorAll('button')].map(
      (b) => b.textContent,
    );

  it('Start: Haupt ist gewählt; Muster gibt es nur beim Hintergrund „Muster“', () => {
    zeigen('kopfband', { hintergrund: 'farbe' });
    reiter('Farben');
    expect(rollenNamen()).toEqual(['Haupt', 'Seite', 'Formular', 'Schrift']);
    expect(gedrueckt(rolle('Haupt'))).toBe(true);
    expect(gedrueckt(rolle('Seite'))).toBe(false);
  });

  it('mit Muster steht die Rolle „Muster“ dabei, die alte Musterfarbe-Zeile ist weg', () => {
    zeigen('kopfband', { hintergrund: 'muster' });
    reiter('Farben');
    expect(rollenNamen()).toEqual(['Haupt', 'Seite', 'Formular', 'Schrift', 'Muster']);
    expect(screen.queryByLabelText('Musterfarbe')).toBeNull();
  });

  it.each([
    ['Haupt', 'farbe'],
    ['Seite', 'seitenfarbe'],
    ['Formular', 'kartenfarbe'],
    ['Schrift', 'schriftfarbe'],
    ['Muster', 'musterfarbe'],
  ] as const)('Rolle „%s“: eine Grundfarbe setzt genau das Feld %s', (name, feld) => {
    const gesetzt = vi.fn();
    zeigen('kopfband', { hintergrund: 'muster' }, gesetzt);
    reiter('Farben');
    fireEvent.click(rolle(name));
    expect(gedrueckt(rolle(name))).toBe(true);
    const [hex, farbName] = FARBEN[3];
    fireEvent.click(screen.getByRole('button', { name: farbName }));
    expect(gesetzt).toHaveBeenCalledTimes(1);
    const neu = gesetzt.mock.calls[0][0] as Gestaltung;
    const alt = { ...gestaltung('kopfband'), hintergrund: 'muster' } as Gestaltung;
    expect(neu[feld]).toBe(hex);
    const geaendert = (Object.keys(neu) as (keyof Gestaltung)[]).filter((x) => neu[x] !== alt[x]);
    expect(geaendert).toEqual([feld]);
  });

  it('Neutralfarben sind Grundfarben: Weiß, Hellgrau, Dunkel setzen die gewählte Rolle', () => {
    const gesetzt = vi.fn();
    zeigen('kopfband', {}, gesetzt);
    reiter('Farben');
    fireEvent.click(rolle('Seite'));
    for (const [hex, name] of NEUTRALFARBEN) {
      fireEvent.click(screen.getByRole('button', { name }));
      expect((gesetzt.mock.lastCall![0] as Gestaltung).seitenfarbe).toBe(hex);
    }
  });

  it('die Farbe der gewählten Rolle ist angehakt (Kleinschreibung egal), die der anderen nicht', () => {
    const [hex, name] = FARBEN[2];
    zeigen('kopfband', { farbe: hex.toUpperCase(), seitenfarbe: FARBEN[0][0] });
    reiter('Farben');
    expect(gedrueckt(screen.getByRole('button', { name }))).toBe(true);
    expect(gedrueckt(screen.getByRole('button', { name: FARBEN[0][1] }))).toBe(false);
    fireEvent.click(rolle('Seite'));
    expect(gedrueckt(screen.getByRole('button', { name }))).toBe(false);
    expect(gedrueckt(screen.getByRole('button', { name: FARBEN[0][1] }))).toBe(true);
  });

  it('Muster aus: die Wahl „Muster“ fällt auf Haupt zurück', () => {
    const { rerender } = zeigen('kopfband', { hintergrund: 'muster' });
    reiter('Farben');
    fireEvent.click(rolle('Muster'));
    expect(gedrueckt(rolle('Muster'))).toBe(true);
    rerender(
      <DesignTafel
        gestaltung={{ ...gestaltung('kopfband'), hintergrund: 'farbe' }}
        onGestaltung={vi.fn()}
        ctLogo={null}
        veranstaltungId={1}
        favoriten={{ art: 'bereit', farben: [] }}
        onMerken={vi.fn()}
      />,
    );
    expect(rollenNamen()).not.toContain('Muster');
    expect(gedrueckt(rolle('Haupt'))).toBe(true);
  });

  describe('„+“ und „Deine Farben“', () => {
    const waehler = () => screen.getByLabelText('Eigene Farbe wählen');
    const eigene = () =>
      [
        ...screen
          .getByRole('group', { name: 'Deine Farben' })
          .querySelectorAll('button[aria-label]'),
      ].map((b) => b.getAttribute('aria-label'));

    it('setzt die Farbe der gewählten Rolle und nimmt sie vorn in „Deine Farben“ auf', () => {
      const gesetzt = vi.fn();
      zeigen('kopfband', {}, gesetzt);
      reiter('Farben');
      fireEvent.click(rolle('Formular'));
      fireEvent.change(waehler(), { target: { value: '#123456' } });
      expect((gesetzt.mock.lastCall![0] as Gestaltung).kartenfarbe).toBe('#123456');
      expect(eigene()).toEqual(['Eigene Farbe #123456']);
      fireEvent.blur(waehler());
      fireEvent.change(waehler(), { target: { value: '#654321' } });
      expect(eigene()).toEqual(['Eigene Farbe #654321', 'Eigene Farbe #123456']);
    });

    it('keine Doppelten, keine Grundfarben, Zwischenfarben beim Ziehen ersetzen sich', () => {
      zeigen();
      reiter('Farben');
      fireEvent.change(waehler(), { target: { value: '#111111' } });
      fireEvent.change(waehler(), { target: { value: '#222222' } });
      expect(eigene()).toEqual(['Eigene Farbe #222222']);
      fireEvent.blur(waehler());
      fireEvent.change(waehler(), { target: { value: '#222222' } });
      expect(eigene()).toEqual(['Eigene Farbe #222222']);
      fireEvent.change(waehler(), { target: { value: NEUTRALFARBEN[0][0] } });
      fireEvent.change(waehler(), { target: { value: FARBEN[0][0] } });
      expect(eigene()).toEqual(['Eigene Farbe #222222']);
    });

    it('höchstens 16', () => {
      zeigen();
      reiter('Farben');
      for (let i = 0; i < 20; i++) {
        fireEvent.change(waehler(), { target: { value: `#0000${(i + 16).toString(16)}` } });
        fireEvent.blur(waehler());
      }
      expect(eigene()).toHaveLength(16);
    });

    it('eine eigene Farbe lässt sich antippen und setzt die Rolle', () => {
      const gesetzt = vi.fn();
      zeigen('kopfband', {}, gesetzt);
      reiter('Farben');
      fireEvent.change(waehler(), { target: { value: '#123456' } });
      fireEvent.click(rolle('Seite'));
      fireEvent.click(screen.getByRole('button', { name: 'Eigene Farbe #123456' }));
      expect((gesetzt.mock.lastCall![0] as Gestaltung).seitenfarbe).toBe('#123456');
    });
  });

  describe('Lieblingsfarben des Teams (B3/E92 d): Stern', () => {
    const stern = () => screen.getByRole('button', { name: /^(☆ merken|★ gemerkt)$/ });
    const deine = () =>
      [...screen.getByRole('group', { name: 'Deine Farben' }).querySelectorAll('button')]
        .map((b) => b.getAttribute('aria-label'))
        .filter((n): n is string => n !== null);
    const kartenfarbe = gestaltung('kopfband').kartenfarbe.toLowerCase();

    it('„☆ merken“ merkt die Farbe der gewählten Rolle fürs Team', () => {
      const merken = vi.fn().mockResolvedValue(undefined);
      zeigen('kopfband', {}, vi.fn(), { art: 'bereit', farben: [] }, merken);
      reiter('Farben');
      fireEvent.click(rolle('Formular'));
      fireEvent.click(stern());
      expect(merken).toHaveBeenCalledExactlyOnceWith(kartenfarbe, true);
    });

    it('„★ gemerkt“ zeigt eine schon gemerkte Farbe; ein Tipp entmerkt sie', () => {
      const merken = vi.fn().mockResolvedValue(undefined);
      zeigen(
        'kopfband',
        { farbe: '#E4003A' },
        vi.fn(),
        { art: 'bereit', farben: ['#e4003a'] },
        merken,
      );
      reiter('Farben');
      expect(stern().textContent).toBe('★ gemerkt');
      fireEvent.click(stern());
      expect(merken).toHaveBeenCalledExactlyOnceWith('#e4003a', false);
    });

    it('der Stern folgt der gewählten Rolle', () => {
      zeigen('kopfband', { farbe: '#e4003a', kartenfarbe: '#ffffff' }, vi.fn(), {
        art: 'bereit',
        farben: ['#e4003a'],
      });
      reiter('Farben');
      expect(stern().textContent).toBe('★ gemerkt');
      fireEvent.click(rolle('Formular'));
      expect(stern().textContent).toBe('☆ merken');
    });

    it('gemerkte Farben stehen vorn in „Deine Farben“ (mit ★), danach die dieser Sitzung – ohne Doppelte', () => {
      zeigen('kopfband', {}, vi.fn(), { art: 'bereit', farben: ['#e4003a', '#1d3557'] });
      reiter('Farben');
      const waehler = screen.getByLabelText('Eigene Farbe wählen');
      fireEvent.change(waehler, { target: { value: '#123456' } });
      fireEvent.blur(waehler);
      fireEvent.change(waehler, { target: { value: '#1d3557' } });
      expect(deine()).toEqual([
        'Lieblingsfarbe #e4003a',
        'Lieblingsfarbe #1d3557',
        'Eigene Farbe #123456',
      ]);
      const knopf = screen.getByRole('button', { name: 'Lieblingsfarbe #e4003a' });
      expect(knopf.textContent).toBe('★');
      expect(screen.getByRole('button', { name: 'Eigene Farbe #123456' }).textContent).toBe('');
    });

    it('eine Lieblingsfarbe lässt sich antippen und setzt die Rolle', () => {
      const gesetzt = vi.fn();
      zeigen('kopfband', {}, gesetzt, { art: 'bereit', farben: ['#e4003a'] });
      reiter('Farben');
      fireEvent.click(rolle('Seite'));
      fireEvent.click(screen.getByRole('button', { name: 'Lieblingsfarbe #e4003a' }));
      expect((gesetzt.mock.lastCall![0] as Gestaltung).seitenfarbe).toBe('#e4003a');
    });

    it('Lesefehler: Hinweis „konnten nicht geladen werden“, der Stern ist aus und merkt nichts', () => {
      const merken = vi.fn().mockResolvedValue(undefined);
      zeigen('kopfband', {}, vi.fn(), { art: 'fehler' }, merken);
      reiter('Farben');
      expect(screen.getByText('Gemerkte Farben konnten nicht geladen werden.')).toBeTruthy();
      expect(stern().hasAttribute('disabled')).toBe(true);
      fireEvent.click(stern());
      expect(merken).not.toHaveBeenCalled();
    });

    it('solange geladen wird: Stern aus, kein Hinweis', () => {
      zeigen('kopfband', {}, vi.fn(), { art: 'laedt' });
      reiter('Farben');
      expect(stern().hasAttribute('disabled')).toBe(true);
      expect(screen.queryByText(/konnten nicht geladen/)).toBeNull();
    });

    it('Merken scheitert: die Meldung steht ruhig unter den Farben, der Stern bleibt bedienbar', async () => {
      const merken = vi
        .fn()
        .mockRejectedValue(new Error('Höchstens 16 Lieblingsfarben – erst eine entfernen.'));
      zeigen('kopfband', {}, vi.fn(), { art: 'bereit', farben: [] }, merken);
      reiter('Farben');
      fireEvent.click(stern());
      expect(
        await screen.findByText('Höchstens 16 Lieblingsfarben – erst eine entfernen.'),
      ).toBeTruthy();
      await waitFor(() => expect(stern().hasAttribute('disabled')).toBe(false));
    });

    it('während es gespeichert wird, ist der Stern aus (kein zweiter Tipp auf einem alten Stand)', async () => {
      let fertig: () => void = () => {};
      const merken = vi.fn(() => new Promise<void>((r) => (fertig = r)));
      zeigen('kopfband', {}, vi.fn(), { art: 'bereit', farben: [] }, merken);
      reiter('Farben');
      fireEvent.click(stern());
      expect(stern().hasAttribute('disabled')).toBe(true);
      fireEvent.click(stern());
      expect(merken).toHaveBeenCalledTimes(1);
      fertig();
      await waitFor(() => expect(stern().hasAttribute('disabled')).toBe(false));
    });
  });

  describe('Kontrast-Hinweis', () => {
    const text = 'Schrift auf Formular ist schwer lesbar – dunkler oder heller wählen.';

    it('erscheint bei zu wenig Kontrast von Schrift auf Formular', () => {
      const [schrift, karte] = ['#cccccc', '#ffffff'];
      expect(kontrastVerhaeltnis(schrift, karte)).toBeLessThan(4.5);
      zeigen('kopfband', { schriftfarbe: schrift, kartenfarbe: karte });
      reiter('Farben');
      expect(screen.getByText(text)).toBeTruthy();
    });

    it('fehlt bei gutem Kontrast', () => {
      const [schrift, karte] = [NEUTRALFARBEN[2][0], NEUTRALFARBEN[0][0]];
      expect(kontrastVerhaeltnis(schrift, karte)).toBeGreaterThanOrEqual(4.5);
      zeigen('kopfband', { schriftfarbe: schrift, kartenfarbe: karte });
      reiter('Farben');
      expect(screen.queryByText(text)).toBeNull();
    });
  });
});

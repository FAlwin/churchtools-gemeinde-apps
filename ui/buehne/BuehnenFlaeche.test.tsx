// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BuehnenFlaeche } from './BuehnenFlaeche';
import { buehnenDemo } from './buehnenDemo';
import { ABLAUF_VORGABE, type AblaufWahl } from '@shared/propresenter/buehne';
import { buehnenStand } from './buehnenStand';

const JETZT = Date.parse('2026-12-13T10:30:00Z');
const demo = buehnenDemo(JETZT, 'Europe/Berlin');
const stand = (z: keyof typeof demo) => buehnenStand(demo[z], JETZT);
const VOLL = { breite: 1920, hoehe: 1080 };
const KLEIN = { breite: 582, hoehe: 378 };
const ZEIT = { breite: 400, hoehe: 140 };

const flaeche = () => screen.getByLabelText('Bühne');

describe('BuehnenFlaeche', () => {
  it('voll (1920×1080): Titel, Zuständige, Restzeit, Danach, Zeitkonto, Ende, Uhr', () => {
    render(<BuehnenFlaeche stand={stand('laeuft')} groesse={VOLL} />);
    const f = flaeche();
    expect(f.dataset.fassung).toBe('voll');
    for (const t of ['Predigt', 'Thomas Becker', '24:01', 'Danach', '+2:10', 'gespart', '11:30']) {
      expect(f.textContent).toContain(t);
    }
    expect(f.textContent).toContain('Ende voraussichtlich 12:01');
  });

  it('klein (582×378, die Form im Entwurf): nur Titel und Restzeit', () => {
    render(<BuehnenFlaeche stand={stand('laeuft')} groesse={KLEIN} />);
    expect(flaeche().dataset.fassung).toBe('klein');
    expect(flaeche().textContent).toBe('Predigt24:01');
  });

  it('zeit (400×140, ein Band): nur die Restzeit', () => {
    render(<BuehnenFlaeche stand={stand('ueberzogen')} groesse={ZEIT} />);
    expect(flaeche().dataset.fassung).toBe('zeit');
    expect(flaeche().textContent).toBe('−3:15');
  });

  it('`ansicht` aus der Adresse gewinnt über die Größe', () => {
    render(<BuehnenFlaeche stand={stand('laeuft')} groesse={VOLL} ansicht="zeit" />);
    expect(flaeche().dataset.fassung).toBe('zeit');
  });

  it('ohne laufenden Punkt in „zeit“: die große Zeile (Countdown)', () => {
    render(<BuehnenFlaeche stand={stand('vor-beginn')} groesse={ZEIT} />);
    expect(flaeche().textContent).toBe('12:30');
  });

  it('ohne große Zeile in „zeit“: die obere (z. B. „Anmeldung abgelaufen“)', () => {
    render(<BuehnenFlaeche stand={stand('abgelaufen')} groesse={ZEIT} />);
    expect(flaeche().textContent).toBe('Anmeldung abgelaufen');
  });

  it('zeigt das rote Schild ohne Verbindung – in jeder Fassung', () => {
    for (const g of [VOLL, KLEIN, ZEIT]) {
      const { unmount } = render(<BuehnenFlaeche stand={stand('verbindung-weg')} groesse={g} />);
      expect(flaeche().textContent).toContain('Keine Verbindung · Stand 11:29');
      unmount();
    }
  });

  it('hat keine Bedienelemente (in ProPresenter nicht anklickbar)', () => {
    render(<BuehnenFlaeche stand={stand('laeuft')} groesse={VOLL} />);
    expect(
      flaeche().querySelectorAll('button, a, input, select, textarea, [tabindex]'),
    ).toHaveLength(0);
  });

  it('setzt eine Grundschrift „so groß wie passt“', () => {
    render(<BuehnenFlaeche stand={stand('laeuft')} groesse={VOLL} />);
    expect((flaeche().firstElementChild as HTMLElement).style.fontSize).toMatch(/px$/);
  });
});

describe('BuehnenFlaeche – Fassung „ablauf“ (A17-4b)', () => {
  const zeigen = (z: keyof typeof demo, w: Partial<AblaufWahl> = {}) => {
    const wahl: AblaufWahl = { ...ABLAUF_VORGABE, ...w };
    return render(
      <BuehnenFlaeche
        stand={buehnenStand(demo[z], JETZT, wahl)}
        ansicht="ablauf"
        aufbau={wahl.aufbau}
        groesse={VOLL}
      />,
    );
  };
  const zeilen = () => Array.from(flaeche().querySelectorAll<HTMLElement>('li[data-punkt]'));

  it('Aufbau „jetzt“: Titel, Zuständige und Restzeit groß, darunter die Liste, unten Zeitkonto · Ende · Uhr', () => {
    zeigen('laeuft');
    const f = flaeche();
    expect(f.dataset.fassung).toBe('ablauf');
    for (const t of [
      'Jetzt',
      'Thomas Becker',
      '24:01',
      'Zeitkonto',
      'Ende voraussichtlich',
      '11:30',
    ])
      expect(f.textContent).toContain(t);
    expect(zeilen()).toHaveLength(5);
  });

  it('die Liste: laufender Punkt, erledigte mit Häkchen-Klasse, „als Nächstes“ am Punkt danach', () => {
    zeigen('laeuft');
    const z = zeilen();
    expect(z.map((x) => x.dataset.aktuell)).toEqual(['false', 'false', 'true', 'false', 'false']);
    expect(z.map((x) => x.dataset.erledigt)).toEqual(['true', 'true', 'false', 'false', 'false']);
    expect(flaeche().textContent?.match(/als Nächstes/g)).toHaveLength(1);
    expect(z[3].textContent).toContain('als Nächstes');
  });

  it('Aufbau „liste“: kein Kopf „Jetzt“, aber unten Zeitkonto · Ende; die Restzeit steht als „noch m:ss“ in der Zeile des laufenden Punkts', () => {
    zeigen('laeuft', { aufbau: 'liste' });
    const f = flaeche();
    expect(f.textContent).not.toContain('Jetzt');
    expect(f.textContent).toContain('Zeitkonto');
    expect(f.textContent).toContain('Ende voraussichtlich');
    expect(zeilen()[2].textContent).toContain('noch 24:01');
  });

  it('Erledigte „weg“: nur noch der laufende und die kommenden Punkte', () => {
    zeigen('laeuft', { erledigt: 'weg' });
    expect(zeilen().map((x) => x.dataset.erledigt)).toEqual(['false', 'false', 'false']);
    expect(flaeche().textContent).not.toContain('Begrüßung');
  });

  it('Infos: „alle“ zeigt Dienstgruppe + Text, „keine“ nichts, eine Auswahl nur ihre', () => {
    const { unmount } = zeigen('vor-beginn');
    expect(flaeche().textContent).toContain('Technik');
    expect(flaeche().textContent).toContain('Folien aus der Predigt-Playlist');
    unmount();
    const b = zeigen('vor-beginn', { infos: 'keine' });
    expect(flaeche().textContent).not.toContain('Folien aus der Predigt-Playlist');
    b.unmount();
    zeigen('vor-beginn', { infos: [6] });
    expect(flaeche().textContent).toContain('Schluss a cappella');
    expect(flaeche().textContent).not.toContain('Folien aus der Predigt-Playlist');
  });

  it('vor Beginn: die gewohnte Anzeige oben, die Liste darunter', () => {
    zeigen('vor-beginn');
    expect(flaeche().textContent).toContain('Gottesdienst beginnt in');
    expect(zeilen()).toHaveLength(5);
  });

  it('Ende: Liste (erledigt) bleibt, ohne „Jetzt“-Fuß', () => {
    zeigen('ende');
    expect(zeilen().every((x) => x.dataset.erledigt === 'true')).toBe(true);
    expect(flaeche().textContent).not.toContain('Zeitkonto');
  });

  it('ohne Termin und bei abgelaufener Anmeldung: wie bisher, keine Liste', () => {
    zeigen('abgelaufen');
    expect(flaeche().textContent).toContain('Anmeldung abgelaufen');
    expect(zeilen()).toHaveLength(0);
  });

  it('das rote Schild bleibt auch hier', () => {
    zeigen('verbindung-weg');
    expect(flaeche().textContent).toContain('Keine Verbindung · Stand 11:29');
  });

  it('hat keine Bedienelemente und setzt keine gemessene Grundschrift (Größen in cqw)', () => {
    zeigen('laeuft');
    expect(
      flaeche().querySelectorAll('button, a, input, select, textarea, [tabindex]'),
    ).toHaveLength(0);
    expect((flaeche().firstElementChild as HTMLElement).style.fontSize).toBe('');
  });

  it('scrollt von Hand (scrollTop), nie mit scrollIntoView', () => {
    const spion = vi.fn();
    Element.prototype.scrollIntoView = spion;
    zeigen('laeuft');
    expect(spion).not.toHaveBeenCalled();
  });
});

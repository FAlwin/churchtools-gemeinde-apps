// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BuehnenFlaeche } from './BuehnenFlaeche';
import { buehnenDemo } from './buehnenDemo';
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

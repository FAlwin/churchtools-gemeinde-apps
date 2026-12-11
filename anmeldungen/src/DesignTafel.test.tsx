// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { vorlageVon } from '@shared/anmeldung/gestaltung';
import type { Gestaltung } from '@shared/anmeldung/formular';
import { DesignTafel } from './DesignTafel';

/** Eine Gestaltung aus der Vorlage „klassisch“, der Aufbau lässt sich je Test setzen. */
const gestaltung = (aufbau: Gestaltung['aufbau']): Gestaltung =>
  ({ ...vorlageVon('klassisch').werte, vorlage: 'klassisch', aufbau }) as Gestaltung;

const zeigen = (aufbau: Gestaltung['aufbau'] = 'kopfband') =>
  render(
    <DesignTafel
      gestaltung={gestaltung(aufbau)}
      onGestaltung={vi.fn()}
      ctLogo={null}
      veranstaltungId={1}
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
    expect(screen.queryByRole('group', { name: 'Hauptfarbe' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Volle Breite' })).toBeNull();
  });

  it('Wechsel zeigt nur den Inhalt des gewählten Reiters', () => {
    zeigen();
    reiter('Farben');
    expect(screen.getByRole('group', { name: 'Hauptfarbe' })).toBeTruthy();
    expect(screen.queryByText(/seitdem geändert/)).toBeNull();
    reiter('Felder');
    expect(screen.getByRole('button', { name: 'Volle Breite' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Ecken' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Hauptfarbe' })).toBeNull();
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

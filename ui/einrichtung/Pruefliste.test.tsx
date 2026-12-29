// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Befund, Punkt, PunktStand } from '@shared/ct/einrichtung';
import { Pruefliste } from './Pruefliste';

const punkt = (id: string): Punkt => ({
  art: 'rechte',
  id,
  titel: `Punkt ${id}`,
  ziel: { art: 'status', id: 1 },
  rechte: [{ recht: 'modulSehen', kategorie: null }],
});
const befund = (id: string, stand: PunktStand): Befund => ({ punkt: punkt(id), stand });
const onNeu = vi.fn();
const zeigen = (befunde: Befund[], onAendern?: () => void) => {
  const onBeheben = vi.fn();
  render(
    <Pruefliste
      ablagen={[]}
      onBeheben={onBeheben}
      onNeu={onNeu}
      abschnitte={[{ id: 'x', titel: 'Abschnitt', text: 'Erklärung', befunde, onAendern }]}
    />,
  );
  return onBeheben;
};

describe('Pruefliste', () => {
  it('alles gut: „Eingerichtet“, kein „Beheben“', () => {
    zeigen([befund('a', { art: 'ok' })]);
    expect(screen.getByText('Eingerichtet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Beheben …' })).toBeNull();
  });

  it('fehlt einer Rolle viel und alles, genügt „fehlt“; teils steht da, was', () => {
    const rechte = (['modulSehen', 'datenSehen', 'datenAnlegen', 'datenAendern'] as const).map(
      (recht) => ({ recht, kategorie: null }),
    );
    const viele = { ...punkt('a'), rechte } as Punkt;
    zeigen([{ punkt: viele, stand: { art: 'fehlt', rechte } }]);
    expect(screen.getByText('fehlt')).toBeTruthy();
    zeigen([{ punkt: viele, stand: { art: 'fehlt', rechte: rechte.slice(0, 1) } }]);
    expect(screen.getByText('Es fehlt: Erweiterung sehen')).toBeTruthy();
  });

  it('offen: Zahl im Etikett, genau was fehlt, „Beheben“ und Aufklappen', () => {
    const onBeheben = zeigen([
      befund('a', { art: 'fehlt', rechte: [{ recht: 'modulSehen', kategorie: null }] }),
    ]);
    expect(screen.getByText('1 Punkt offen')).toBeTruthy();
    expect(screen.getByText('Es fehlt: Erweiterung sehen')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Punkt a/ }));
    expect(screen.getAllByText('Erweiterung sehen')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Beheben …' }));
    expect(onBeheben).toHaveBeenCalled();
  });

  it('in ChurchTools entzogen: zählt als offen und sagt, was gilt – „Beheben“ nur, wenn auch etwas fehlt', () => {
    const entzogen = [{ recht: 'modulSehen', kategorie: null }] as const;
    zeigen([befund('a', { art: 'fehlt', rechte: [], entzogen })]);
    expect(screen.getByText('1 Punkt offen')).toBeTruthy();
    expect(
      screen.getByText(/^In ChurchTools steht „Erweiterung sehen“ als entzogen\. Die App/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Beheben …' })).toBeNull();
    zeigen([
      befund('b', { art: 'fehlt', rechte: [{ recht: 'datenSehen', kategorie: null }], entzogen }),
    ]);
    expect(screen.getByText(/^Es fehlt: Daten sehen\. In ChurchTools steht/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Beheben …' })).toBeTruthy();
  });

  it('nur von Hand zu lösen: zählt als offen, aber ohne „Beheben“ – dafür mit Anleitung', () => {
    render(
      <Pruefliste
        ablagen={[]}
        onBeheben={() => {}}
        onNeu={onNeu}
        abschnitte={[
          {
            id: 'x',
            titel: 'Formular',
            text: '',
            anleitung: 'https://beispiel.de/anleitung',
            befunde: [
              {
                punkt: {
                  art: 'eigen',
                  id: 'h',
                  titel: 'Adresse',
                  zeilen: ['Eintragen'],
                  vonHand: true,
                  stimmt: () => Promise.resolve(false),
                  tun: () => Promise.resolve(),
                },
                stand: { art: 'fehlt', rechte: [] },
              },
            ],
          },
        ]}
      />,
    );
    expect(screen.getByText('1 Punkt offen')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Beheben …' })).toBeNull();
    expect(screen.getByText(/von Hand/)).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://beispiel.de/anleitung');
  });

  it('sagt ein eigener Punkt selbst, was offen ist (`offenText`), steht dieser Satz da', () => {
    const punkt = {
      art: 'eigen' as const,
      id: 'x',
      titel: 'Offene Veranstaltungen',
      zeilen: [],
      vonHand: true as const,
      offenText: 'einmal speichern: Sommerfest',
      stimmt: () => Promise.resolve(false),
      tun: () => Promise.resolve(),
    };
    zeigen([{ punkt, stand: { art: 'fehlt', rechte: [] } }]);
    expect(screen.getByText('einmal speichern: Sommerfest')).toBeTruthy();
    expect(screen.queryByText(/von Hand ein/)).toBeNull();
  });

  it('nicht prüfbar und weggelassen zählen nicht als offen', () => {
    zeigen([befund('a', { art: 'nichtPruefbar' }), befund('b', { art: 'weggelassen' })]);
    expect(screen.queryByRole('button', { name: 'Beheben …' })).toBeNull();
    expect(screen.getAllByText('nicht prüfbar').length).toBeGreaterThan(1);
    expect(screen.getByText('weggelassen')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Neu prüfen' }));
    expect(onNeu).toHaveBeenCalled();
  });

  it('leerer Abschnitt: „nichts gewählt“ mit „Ändern“', () => {
    const onAendern = vi.fn();
    zeigen([], onAendern);
    expect(screen.getByText('nichts gewählt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abschnitt ändern' }));
    expect(onAendern).toHaveBeenCalled();
  });
});

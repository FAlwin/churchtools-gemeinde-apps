// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Einrichtung } from './Einrichtung';
import type { Start } from './start';

const start = (teil: Partial<Start>): Start => ({
  ichId: 1,
  vorname: 'Helene',
  name: 'Helene Wiebe',
  gemeinde: null,
  modul: 30,
  einrichtung: { zugang: null, einstellungen: null },
  darfAnlegen: false,
  technik: false,
  einstellungenAendern: false,
  verwalten: false,
  auswahl: null,
  ...teil,
});
const zeigen = (teil: Partial<Start>) => {
  const onEinrichten = vi.fn();
  render(<Einrichtung start={start(teil)} onEinrichten={onEinrichten} />);
  return onEinrichten;
};

describe('Karte „noch nicht eingerichtet“', () => {
  it('beide Rechte: Knopf „Einrichten“ öffnet den Assistenten', () => {
    const onEinrichten = zeigen({ darfAnlegen: true, verwalten: true });
    expect(screen.getByRole('heading', { name: 'Gemeinde-Stream einrichten' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Einrichten' }));
    expect(onEinrichten).toHaveBeenCalled();
  });

  it('angefangen (fertig: false): der Knopf heißt „Weiter einrichten“', () => {
    zeigen({
      darfAnlegen: true,
      verwalten: true,
      auswahl: {
        ok: true,
        wert: {
          version: 1,
          auswahl: { status: [], gruppe: null, rollen: [], weggelassen: [], fertig: false },
        },
      },
    });
    expect(screen.getByRole('button', { name: 'Weiter einrichten' })).toBeTruthy();
  });

  it.each([
    [{ darfAnlegen: true }, ['in Ordnung', 'stimmt nicht']],
    [{ verwalten: true }, ['stimmt nicht', 'in Ordnung']],
  ])('nur ein Recht (%o): sagt, welches fehlt, ohne Knopf', (teil, zeichen) => {
    zeigen(teil);
    expect(screen.getByRole('heading', { name: 'Dir fehlt noch ein Recht' })).toBeTruthy();
    const zeilen = screen.getAllByRole('listitem');
    expect(zeilen.map((z) => z.textContent)).toEqual([
      'Kategorien erstellen',
      'Berechtigungen verwalten',
    ]);
    expect(screen.getAllByRole('img').map((b) => b.getAttribute('aria-label'))).toEqual(zeichen);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keines: der ruhige Hinweis', () => {
    zeigen({});
    expect(screen.getByText(/noch nicht eingerichtet, oder dir fehlt das Recht/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

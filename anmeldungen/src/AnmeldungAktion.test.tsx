// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AbsagePlan } from '@shared/anmeldung/bewegung';
import { AbsagenFrage } from './AnmeldungAktion';

/** Rückfrage „Absagen“, wenn zwei Zahlungen zusammenkommen (`AbsagePlan.haupt.stand`). */
const plan = (teilbezahltCent: number): AbsagePlan => ({
  personId: 10,
  name: 'Jonas Beispiel',
  personen: [{ personId: 10, name: 'Jonas Beispiel' }],
  hatPlatz: true,
  uebergabeAn: 11,
  rueckzahlungOhneRestCent: 0,
  letzte: false,
  haupt: {
    personId: 11,
    betragCent: 600,
    vorherCent: 1000,
    rueckzahlungCent: 0,
    aufschluesselung: '',
    stand: {
      bezahlt: teilbezahltCent === 0,
      bezahltAm: null,
      zahlart: null,
      teilbezahltCent,
    },
  },
});
const text = (p: AbsagePlan) =>
  render(
    <AbsagenFrage
      plan={p}
      vor="Jonas"
      uebergabeAn="Lena"
      belegt={2}
      max={10}
      fehler={null}
      onNachlass={onNachlass}
    />,
  ).container.textContent;
const onNachlass = vi.fn();
const mitHand = (cent: number, behaltenCent: number, bleibt = true): AbsagePlan => {
  const p = plan(0);
  return {
    ...p,
    haupt: { ...p.haupt!, nachlass: { cent, bleibt, behaltenCent, ohneCent: 600 } },
  };
};

describe('AbsagenFrage', () => {
  it('nur ein Teil ist bezahlt → sagt vorher, was offen bleibt', () => {
    expect(text(plan(400))).toMatch(/Davon sind 4,00 € schon bezahlt, offen sind noch 2,00 €\./);
  });
  it('ganz bezahlt → kein Hinweis', () => {
    expect(text(plan(0))).not.toMatch(/offen sind noch/);
  });
  it('Nachlass von Hand → fragt, mit dem Betrag bei beiden Antworten; „behalten“ ist gewählt', () => {
    expect(text(mitHand(400, 200))).toMatch(/Ihr hattet 4,00 € Nachlass gegeben\. Soll das so/);
    const behalten = screen.getByRole('button', { name: 'Behalten: 2,00\u00a0€' });
    const ohne = screen.getByRole('button', { name: 'Ohne Nachlass: 6,00\u00a0€' });
    expect([behalten, ohne].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    fireEvent.click(ohne);
    expect(onNachlass).toHaveBeenCalledWith('ohne');
  });
  it('von Hand erhöht → heißt Aufschlag', () => {
    expect(text(mitHand(-300, 900))).toMatch(/Ihr hattet 3,00 € mehr eingetragen/);
    expect(screen.getByRole('button', { name: 'Behalten: 9,00\u00a0€' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ohne Aufschlag: 6,00\u00a0€' })).toBeTruthy();
  });
  it('kein Betrag von Hand → keine Frage', () => {
    expect(text(plan(0))).not.toMatch(/Ihr hattet/);
    expect(screen.queryByRole('group')).toBeNull();
  });
});

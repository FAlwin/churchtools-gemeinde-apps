// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AbsagePlan } from '@shared/anmeldung/bewegung';
import { AbsagenFrage } from './AnmeldungAktion';

/** Rückfrage „Absagen“, wenn zwei Zahlungen zusammenkommen (`AbsagePlan.haupt.zusammen`). */
const plan = (teilbezahltCent: number): AbsagePlan => ({
  personId: 10,
  name: 'Jonas Beispiel',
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
    zusammen: {
      bezahlt: teilbezahltCent === 0,
      bezahltAm: null,
      zahlart: null,
      teilbezahltCent,
    },
  },
});
const text = (p: AbsagePlan) =>
  render(<AbsagenFrage plan={p} vor="Jonas" uebergabeAn="Lena" belegt={2} max={10} fehler={null} />)
    .container.textContent;

describe('AbsagenFrage', () => {
  it('nur ein Teil ist bezahlt → sagt vorher, was offen bleibt', () => {
    expect(text(plan(400))).toMatch(/Davon sind 4,00 € schon bezahlt, offen sind noch 2,00 €\./);
  });
  it('ganz bezahlt → kein Hinweis', () => {
    expect(text(plan(0))).not.toMatch(/offen sind noch/);
  });
});

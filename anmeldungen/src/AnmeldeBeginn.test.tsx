// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { AnmeldungFenster } from './Bearbeiten';
import * as BN from './begrenzungNachziehen';

/**
 * **Die Uhrzeit beim Anmeldestart** (Rückmeldung 30.12.2026): ChurchTools führt einen Zeitpunkt. Bis dahin schrieb das
 * Fenster fest Mitternacht und überschrieb damit eine in ChurchTools gesetzte Uhrzeit.
 */
vi.mock('./begrenzungNachziehen', () => ({ speichereAnmeldungMitGrenze: vi.fn() }));
vi.mock('./bezahlungSpeichern', () => ({ speichereBezahlung: vi.fn(), schlussPruefen: vi.fn() }));
const speichere = vi.mocked(BN.speichereAnmeldungMitGrenze);
beforeEach(() => {
  speichere.mockReset().mockResolvedValue();
});
afterEach(cleanup);

const zeigen = (ab: string | null) =>
  render(
    <AnmeldungFenster
      id={91}
      anmeldung={{ ab, bis: null, maxPlaetze: null, warteliste: false }}
      plaetze={{ zeigen: 'immer', knappUnter: 5 }}
      begrenzung={null}
      wer="familie"
      kontakt=""
      zeitzone="Europe/Berlin"
      loeschDatum={null}
      bezahlung={neueEinstellungen('einfach').bezahlung}
      anfragen={{ an: false, haelt: false }}
      entwurf={false}
      onClose={() => {}}
      onHalb={() => {}}
      onGespeichert={() => {}}
    />,
  );
const datum = () => screen.getByLabelText<HTMLInputElement>('Anmeldung ab');
const uhr = () => screen.getByLabelText<HTMLInputElement>('Uhrzeit');

/** Speichern und den Beginn zurückgeben, der an ChurchTools ginge. */
async function gespeichert(): Promise<string | null> {
  fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(speichere).toHaveBeenCalled());
  return speichere.mock.calls[0][1].ab;
}

describe('Anmeldung ab: Uhrzeit', () => {
  it('ohne Beginn steht 00:00 da; ein Datum allein beginnt um Mitternacht der Gemeinde', async () => {
    zeigen(null);
    expect(uhr().value).toBe('00:00');
    fireEvent.change(datum(), { target: { value: '2027-03-01' } });
    expect(await gespeichert()).toBe('2027-02-28T23:00:00Z');
  });

  it('liest die Uhrzeit aus ChurchTools und lässt sie beim Speichern, wie sie ist', async () => {
    zeigen('2027-03-01T17:00:30Z');
    expect(datum().value).toBe('2027-03-01');
    expect(uhr().value).toBe('18:00');
    expect(await gespeichert()).toBe('2027-03-01T17:00:30Z');
  });

  it('behält die Uhrzeit, wenn nur das Datum wandert – auch in die Sommerzeit', async () => {
    zeigen('2027-03-01T17:00:00Z');
    fireEvent.change(datum(), { target: { value: '2027-06-01' } });
    expect(uhr().value).toBe('18:00');
    expect(await gespeichert()).toBe('2027-06-01T16:00:00Z');
  });

  it('schreibt eine geänderte Uhrzeit', async () => {
    zeigen('2027-03-01T17:00:00Z');
    fireEvent.change(uhr(), { target: { value: '09:30' } });
    expect(await gespeichert()).toBe('2027-03-01T08:30:00Z');
  });

  it('eine geleerte Uhrzeit ist Mitternacht', async () => {
    zeigen('2027-03-01T17:00:00Z');
    fireEvent.change(uhr(), { target: { value: '' } });
    expect(await gespeichert()).toBe('2027-02-28T23:00:00Z');
  });

  it('ohne Datum bleibt die Anmeldung ohne Beginn', async () => {
    zeigen('2027-03-01T17:00:00Z');
    fireEvent.change(datum(), { target: { value: '' } });
    expect(await gespeichert()).toBeNull();
  });
});

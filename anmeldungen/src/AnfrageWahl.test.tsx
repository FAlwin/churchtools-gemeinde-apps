// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { AnfrageRegel } from '@shared/anmeldung/anfragen';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { ApiError } from '@ui/ct/fehler';
import { AnmeldungFenster } from './Bearbeiten';
import * as S from './anfrageSchalter';
import * as BN from './begrenzungNachziehen';

/** **„Leitung bestätigt jede Anmeldung“ im Fenster „Anmeldung“** (H3) – Vorgabe, Hinweise und die Reihenfolge beim Speichern. */
vi.mock('./begrenzungNachziehen', () => ({ speichereAnmeldungMitGrenze: vi.fn() }));
vi.mock('./bezahlungSpeichern', () => ({ speichereBezahlung: vi.fn(), schlussPruefen: vi.fn() }));
vi.mock('./anfrageSchalter', async (original) => ({
  ...(await original<typeof import('./anfrageSchalter')>()),
  anfrageRegelSpeichern: vi.fn(),
  zaehlungZumUmstellen: vi.fn(),
}));
const regelSpeichern = vi.mocked(S.anfrageRegelSpeichern);
const zaehlen = vi.mocked(S.zaehlungZumUmstellen);
const speichere = vi.mocked(BN.speichereAnmeldungMitGrenze);

const AUS: AnfrageRegel = { an: false, haelt: false };
const JA: AnfrageRegel = { an: true, haelt: true };
beforeEach(() => {
  regelSpeichern.mockReset().mockResolvedValue();
  speichere.mockReset().mockResolvedValue();
  zaehlen.mockReset().mockResolvedValue(({ haelt }) => ({
    belegt: haelt ? 14 : 8,
    anmeldungen: 0,
    wartend: 3,
    angefragt: 6,
  }));
});
afterEach(cleanup);

const zeigen = (anfragen: AnfrageRegel, entwurf = false) =>
  render(
    <AnmeldungFenster
      id={91}
      anmeldung={{ ab: null, bis: null, maxPlaetze: 9, warteliste: true }}
      plaetze={{ zeigen: 'immer', knappUnter: 5 }}
      begrenzung={null}
      wer="familie"
      kontakt=""
      zeitzone="Europe/Berlin"
      loeschDatum={null}
      bezahlung={neueEinstellungen('einfach').bezahlung}
      anfragen={anfragen}
      entwurf={entwurf}
      onClose={() => {}}
      onHalb={() => {}}
      onGespeichert={() => {}}
    />,
  );
const schalter = () => screen.getByRole('button', { name: 'Leitung bestätigt jede Anmeldung' });
const an = (el: HTMLElement) => el.getAttribute('aria-pressed') === 'true';
const wahl = (name: 'Ja' | 'Nein') => screen.getByRole('button', { name });
const sichern = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(() => expect(speichere).toHaveBeenCalled());
};

describe('Schalter', () => {
  it('aus: keine zweite Frage, nichts gezählt, unverändert gespeichert', async () => {
    zeigen(AUS);
    expect(an(schalter())).toBe(false);
    expect(screen.queryByText(/Hält eine Anfrage/)).toBeNull();
    await sichern();
    expect(zaehlen).not.toHaveBeenCalled();
    expect(regelSpeichern).toHaveBeenCalledWith(91, AUS, AUS, false, expect.any(Function));
  });

  it('einschalten: „Ja“ ist gewählt, und es steht da, was vorher neu hochgeladen sein muss', async () => {
    zeigen(AUS);
    fireEvent.click(schalter());
    expect([an(schalter()), an(wahl('Ja'))]).toEqual([true, true]);
    expect(screen.getByText(/Vorher neu hochladen/).parentElement!.textContent).toMatch(
      /Anmeldeformular auf eurem Webspace und die Seite „Anmelden“/,
    );
    expect(screen.getByText(/Gilt für neue Anmeldungen/)).toBeTruthy();
    fireEvent.click(wahl('Nein'));
    expect(screen.getByText(/ihr wählt aus/)).toBeTruthy();
    await sichern();
    expect(regelSpeichern).toHaveBeenCalledWith(
      91,
      AUS,
      { an: true, haelt: false },
      false,
      expect.any(Function),
    );
    // Vor den Plätzen – „höchstens … Anmeldungen“ zählt danach.
    expect(regelSpeichern.mock.invocationCallOrder[0]).toBeLessThan(
      speichere.mock.invocationCallOrder[0],
    );
  });

  it('scheitert der Schalter, bleibt alles andere ungespeichert und das Fenster sagt warum', async () => {
    regelSpeichern.mockRejectedValue(new ApiError(403, S.OHNE_ROUTINEN_RECHT));
    zeigen(AUS);
    fireEvent.click(schalter());
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Routinen verwalten/);
    expect(speichere).not.toHaveBeenCalled();
  });

  it('ist es schon an, stehen die Hinweise zum Einschalten nicht noch einmal da', () => {
    zeigen(JA);
    expect(an(schalter())).toBe(true);
    expect(screen.queryByText(/Vorher neu hochladen|Gilt für neue/)).toBeNull();
    expect(zaehlen).not.toHaveBeenCalled();
  });

  it('umstellen: sagt mit den Zahlen von jetzt, was passiert', async () => {
    zeigen(JA);
    fireEvent.click(wahl('Nein'));
    expect(await screen.findByText(/nur noch 8 von 9 Plätzen/)).toBeTruthy();
    expect(screen.getByText(/3 Personen warten/)).toBeTruthy();
    // Die Plätze im Fenster gelten, nicht die gespeicherten.
    fireEvent.change(screen.getByLabelText('Plätze (leer = unbegrenzt)'), {
      target: { value: '20' },
    });
    expect(screen.getByText(/nur noch 8 von 20 Plätzen/)).toBeTruthy();
    fireEvent.click(wahl('Ja'));
    expect(screen.queryByText(/nur noch/)).toBeNull();
  });

  it('ausschalten lässt offene Anfragen zählen wie bisher', async () => {
    zeigen(JA);
    fireEvent.click(wahl('Nein'));
    fireEvent.click(schalter());
    expect(await screen.findByText(/6 Anfragen sind noch offen/)).toBeTruthy();
    expect(screen.queryByText(/nur noch/)).toBeNull();
    await sichern();
    expect(regelSpeichern).toHaveBeenCalledWith(
      91,
      JA,
      { an: false, haelt: true },
      false,
      expect.any(Function),
    );
  });

  it('lässt sich nicht zählen: Es steht da, speichern geht trotzdem', async () => {
    zaehlen.mockRejectedValue(new ApiError(403, 'nein'));
    zeigen(JA);
    fireEvent.click(schalter());
    expect(await screen.findByText(/ließ sich gerade nicht zählen/)).toBeTruthy();
    await sichern();
    expect(regelSpeichern).toHaveBeenCalled();
  });

  it('im Entwurf wird nicht gezählt', () => {
    zeigen(AUS, true);
    fireEvent.click(schalter());
    expect(zaehlen).not.toHaveBeenCalled();
    expect(screen.queryByText(/Gilt für neue/)).toBeNull();
    expect(screen.getByText(/Vorher neu hochladen/)).toBeTruthy();
  });
});

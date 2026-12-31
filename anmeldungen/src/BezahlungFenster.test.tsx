// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { STANDARD_BEZAHLUNG, type Bezahlung } from '@shared/anmeldung/bezahlung';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { AnmeldungFenster } from './Bearbeiten';
import { BezahlungFenster } from './BezahlungFenster';
import * as BZ from './bezahlungSpeichern';
import * as E from './einrichten';

vi.mock('./bezahlungSpeichern', () => ({
  speichereBezahlung: vi.fn().mockResolvedValue(undefined),
  schlussPruefen: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('./einrichten', () => ({
  speichereAnmeldung: vi.fn().mockResolvedValue(undefined),
  aendereEinstellungen: vi.fn().mockResolvedValue(undefined),
}));
const bz = vi.mocked(BZ);
const m = vi.mocked(E);

beforeEach(() => vi.clearAllMocks());

const mitDatum: Bezahlung = { ...STANDARD_BEZAHLUNG, fristTage: 0, fristAm: '2027-05-01' };
const speichern = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });

describe('Fenster „Bezahlung“: festes Zahlungsziel', () => {
  const zeigen = (bezahlung: Bezahlung, schluss: string | null) =>
    render(
      <BezahlungFenster
        id={91}
        bezahlung={bezahlung}
        kostet={false}
        schluss={schluss}
        zahlarten={['Überweisung']}
        onClose={() => {}}
        onGespeichert={() => {}}
      />,
    );

  it('ohne Anmeldeschluss: kein Datumsfeld, der Grund steht da, Speichern gesperrt', () => {
    zeigen(STANDARD_BEZAHLUNG, null);
    expect(speichern().disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Festes Datum' }));
    expect(screen.queryByLabelText(/Zahlen bis zum/)).toBeNull();
    expect(screen.getByText(/geht nur mit Anmeldeschluss/)).toBeTruthy();
    expect(screen.queryByText(/Bitte ein Datum/)).toBeNull();
    expect(speichern().disabled).toBe(true);
  });

  it('vor dem Anmeldeschluss gesperrt mit Grund, am selben Tag gespeichert', async () => {
    zeigen(STANDARD_BEZAHLUNG, '2027-05-01');
    fireEvent.click(screen.getByRole('button', { name: 'Festes Datum' }));
    expect(screen.getByText('Bitte ein Datum für das Zahlungsziel wählen.')).toBeTruthy();
    const feld = screen.getByLabelText(/Zahlen bis zum/);
    fireEvent.change(feld, { target: { value: '2027-04-30' } });
    const grund = screen.getByText(/liegt vor dem Anmeldeschluss/);
    // Direkt am Datum, nicht am Ende des Fensters.
    expect(feld.closest('label')!.nextElementSibling).toBe(grund);
    expect(speichern().disabled).toBe(true);
    fireEvent.change(feld, { target: { value: '2027-05-01' } });
    fireEvent.click(speichern());
    await waitFor(() =>
      expect(bz.speichereBezahlung).toHaveBeenCalledWith(
        91,
        expect.objectContaining({ fristTage: 0, fristAm: '2027-05-01' }),
      ),
    );
  });

  it('zurück auf Tage: die übliche Frist steht da, das Datum wird nicht gespeichert', async () => {
    zeigen(mitDatum, '2027-05-01');
    fireEvent.click(screen.getByRole('button', { name: 'Tage' }));
    expect(screen.getByLabelText<HTMLInputElement>(/Tage nach der Anmeldung/).value).toBe('14');
    fireEvent.click(speichern());
    await waitFor(() => expect(bz.speichereBezahlung).toHaveBeenCalled());
    const neu = bz.speichereBezahlung.mock.calls[0][1];
    expect(neu.fristTage).toBe(14);
    expect(neu).not.toHaveProperty('fristAm');
  });
});

describe('Fenster „Anmeldung“: Anmeldeschluss mit festem Zahlungsziel', () => {
  const zeigen = (bezahlung: Bezahlung) => {
    const e = neueEinstellungen('einfach');
    render(
      <AnmeldungFenster
        id={91}
        anmeldung={{ ab: null, bis: '2027-05-01T21:59:00Z', maxPlaetze: null, warteliste: false }}
        plaetze={e.plaetze}
        begrenzung={null}
        wer={e.wer}
        kontakt=""
        zeitzone="Europe/Berlin"
        loeschDatum={null}
        bezahlung={bezahlung}
        anfragen={{ an: false, haelt: false }}
        entwurf={false}
        onClose={() => {}}
        onHalb={() => {}}
        onGespeichert={() => {}}
      />,
    );
    return screen.getByLabelText('Anmeldeschluss');
  };

  it('hinter das Zahlungsziel verschoben oder gelöscht: gesperrt mit Grund', () => {
    const feld = zeigen(mitDatum);
    expect(speichern().disabled).toBe(false);
    fireEvent.change(feld, { target: { value: '2027-05-02' } });
    expect(
      screen.getByText(/liegt vor dem Anmeldeschluss.*änderst du bei „Bezahlung“/),
    ).toBeTruthy();
    expect(speichern().disabled).toBe(true);
    fireEvent.change(feld, { target: { value: '' } });
    expect(screen.getByText(/geht nur mit Anmeldeschluss/)).toBeTruthy();
    expect(speichern().disabled).toBe(true);
  });

  it('mit Tagen geht beides wie bisher', () => {
    const feld = zeigen(STANDARD_BEZAHLUNG);
    fireEvent.change(feld, { target: { value: '' } });
    expect(speichern().disabled).toBe(false);
  });

  it('hat inzwischen jemand ein Zahlungsziel gesetzt (frisch gelesen), wird nichts geschrieben', async () => {
    zeigen(STANDARD_BEZAHLUNG);
    bz.schlussPruefen.mockRejectedValueOnce(new Error('passt nicht'));
    fireEvent.click(speichern());
    await waitFor(() => expect(bz.schlussPruefen).toHaveBeenCalledWith(91, '2027-05-01T21:59:00Z'));
    await waitFor(() => expect(speichern().disabled).toBe(false));
    expect(m.speichereAnmeldung).not.toHaveBeenCalled();
  });
});

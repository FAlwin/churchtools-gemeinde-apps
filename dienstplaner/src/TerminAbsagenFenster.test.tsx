// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import { TerminAbsagenFenster } from './TerminAbsagenFenster';
import { ABSAGE_VERWEIGERT } from './terminAbsagen';

/** Das Fenster „Termin absagen“ (T3b): die zwei Haken, die Sätze, die zwei Schritte und die Fehlerzweige einzeln. */
function zeige(
  o: {
    stand?: { abgesagt: boolean; empfaenger: number };
    stand_fehler?: Error;
    absagen?: ReturnType<typeof vi.fn>;
    loeschen?: ReturnType<typeof vi.fn>;
  } = {},
) {
  const absagen = o.absagen ?? vi.fn().mockResolvedValue({ mailGesendet: true });
  const loeschen = o.loeschen ?? vi.fn().mockResolvedValue(undefined);
  const ladeStand = o.stand_fehler
    ? vi.fn().mockRejectedValue(o.stand_fehler)
    : vi.fn().mockResolvedValue(o.stand ?? { abgesagt: false, empfaenger: 3 });
  const onFertig = vi.fn();
  const onClose = vi.fn();
  render(
    <TerminAbsagenFenster
      eventId={12}
      titel="Gottesdienst"
      tag="2027-02-14"
      onFertig={onFertig}
      onClose={onClose}
      ladeStand={ladeStand as never}
      absagen={absagen as never}
      loeschenSchritt={loeschen as never}
    />,
  );
  return { absagen, loeschen, onFertig, onClose, ladeStand };
}
const knopf = (name: string) => screen.getByRole('button', { name });
const informieren = () => screen.getByLabelText<HTMLInputElement>('Eingeteilte informieren');
const loeschenHaken = () => screen.getByLabelText<HTMLInputElement>('Event endgültig löschen');

describe('TerminAbsagenFenster', () => {
  it('zeigt Titel mit Datum, beide Haken (Mail an, Löschen aus) und die Sätze mit der Zahl', async () => {
    zeige();
    expect(screen.getByText('Termin am 14.02. absagen')).toBeTruthy();
    await screen.findByText(
      '3 eingeteilte Personen bekommen die Mail „Absage von Gottesdienst am 14.02.2027“.',
    );
    expect(informieren().checked).toBe(true);
    expect(loeschenHaken().checked).toBe(false);
    expect(screen.getByText(/Der Eintrag im Kalender bleibt – löschen nur dort\./)).toBeTruthy();
    expect(knopf('Absagen').className).toContain('gefahr');
  });

  it('bis die Zahl da ist, ist „Absagen“ gesperrt', async () => {
    zeige();
    expect((knopf('Absagen') as HTMLButtonElement).disabled).toBe(true);
    await screen.findByText(/eingeteilte Personen bekommen/);
    expect((knopf('Absagen') as HTMLButtonElement).disabled).toBe(false);
  });

  it('ohne Haken: „Es geht keine Mail raus.“ und sendMail false', async () => {
    const { absagen, onFertig } = zeige();
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(informieren());
    expect(screen.getByText('Es geht keine Mail raus.')).toBeTruthy();
    fireEvent.click(knopf('Absagen'));
    await waitFor(() => expect(onFertig).toHaveBeenCalled());
    expect(absagen).toHaveBeenCalledWith(12, false);
  });

  it('niemand eingeteilt: Satz, kein Haken, keine Mail', async () => {
    const { absagen } = zeige({ stand: { abgesagt: false, empfaenger: 0 } });
    await screen.findByText('Niemand ist eingeteilt – es geht keine Mail raus.');
    expect(screen.queryByLabelText('Eingeteilte informieren')).toBeNull();
    fireEvent.click(knopf('Absagen'));
    await waitFor(() => expect(absagen).toHaveBeenCalledWith(12, false));
  });

  it('schon abgesagt: Satz, kein Haken – nur noch Löschen wäre sinnvoll', async () => {
    zeige({ stand: { abgesagt: true, empfaenger: 3 } });
    await screen.findByText('Dieser Termin ist schon abgesagt – es geht keine Mail raus.');
    expect(screen.queryByLabelText('Eingeteilte informieren')).toBeNull();
  });

  it('absagen: sendMail true, Meldung mit Zahl der Mails', async () => {
    const { absagen, loeschen, onFertig } = zeige();
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(knopf('Absagen'));
    await waitFor(() =>
      expect(onFertig).toHaveBeenCalledWith('Termin am 14.02. abgesagt – 3 Mails verschickt'),
    );
    expect(absagen).toHaveBeenCalledWith(12, true);
    expect(loeschen).not.toHaveBeenCalled();
  });

  it('mit „endgültig löschen“: Knopf heißt „Absagen und löschen“, erst absagen, dann löschen', async () => {
    const reihenfolge: string[] = [];
    const absagen = vi.fn().mockImplementation(() => {
      reihenfolge.push('cancel');
      return Promise.resolve({ mailGesendet: true });
    });
    const loeschen = vi.fn().mockImplementation(() => {
      reihenfolge.push('delete');
      return Promise.resolve();
    });
    const { onFertig } = zeige({ absagen, loeschen });
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(loeschenHaken());
    fireEvent.click(knopf('Absagen und löschen'));
    await waitFor(() =>
      expect(onFertig).toHaveBeenCalledWith(
        'Termin am 14.02. abgesagt und gelöscht – 3 Mails verschickt',
      ),
    );
    expect(reihenfolge).toEqual(['cancel', 'delete']);
  });

  it('war es schon abgesagt (mailGesendet false): Meldung ohne Mails', async () => {
    const { onFertig } = zeige({ absagen: vi.fn().mockResolvedValue({ mailGesendet: false }) });
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(knopf('Absagen'));
    await waitFor(() => expect(onFertig).toHaveBeenCalledWith('Termin am 14.02. abgesagt'));
  });

  it('403: der Satz, nichts schließt, kein Erfolg', async () => {
    const { onFertig } = zeige({
      absagen: vi.fn().mockRejectedValue(new KeinSpeicherRecht(ABSAGE_VERWEIGERT)),
    });
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(knopf('Absagen'));
    await screen.findByText('ChurchTools erlaubt dir nicht, diesen Termin abzusagen.');
    expect(onFertig).not.toHaveBeenCalled();
  });

  it('502 / Netz ohne Ankunft: „gleich noch einmal“, kein Erfolg – und ein zweiter Klick geht', async () => {
    const absagen = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(502, 'Bad Gateway'))
      .mockResolvedValueOnce({ mailGesendet: true });
    const { onFertig } = zeige({ absagen });
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(knopf('Absagen'));
    await screen.findByText(
      'ChurchTools antwortet gerade nicht. Bitte versuch es gleich noch einmal.',
    );
    expect(onFertig).not.toHaveBeenCalled();
    fireEvent.click(knopf('Absagen'));
    await waitFor(() => expect(onFertig).toHaveBeenCalled());
  });

  it('„nicht übernommen“: die Meldung, kein Erfolg', async () => {
    const { onFertig } = zeige({
      absagen: vi.fn().mockRejectedValue(new NichtUebernommen('die Absage')),
    });
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(knopf('Absagen'));
    await screen.findByText(
      'ChurchTools hat die Absage nicht übernommen. Bitte noch einmal versuchen.',
    );
    expect(onFertig).not.toHaveBeenCalled();
  });

  it('abgesagt, aber Löschen scheitert: das sagt das Fenster – ein zweiter Klick sagt NICHT noch einmal ab', async () => {
    const absagen = vi.fn().mockResolvedValue({ mailGesendet: true });
    const loeschen = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(502, 'Bad Gateway'))
      .mockResolvedValueOnce(undefined);
    const { onFertig } = zeige({ absagen, loeschen });
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(loeschenHaken());
    fireEvent.click(knopf('Absagen und löschen'));
    await screen.findByText(/Der Termin ist abgesagt – das Löschen nicht geklappt\./);
    expect(onFertig).not.toHaveBeenCalled();
    // Der Mail-Haken ist jetzt gesperrt: Die Mail ist schon raus.
    expect(informieren().disabled).toBe(true);
    fireEvent.click(knopf('Absagen und löschen'));
    await waitFor(() =>
      expect(onFertig).toHaveBeenCalledWith(
        'Termin am 14.02. abgesagt und gelöscht – 3 Mails verschickt',
      ),
    );
    expect(absagen).toHaveBeenCalledTimes(1);
    expect(loeschen).toHaveBeenCalledTimes(2);
  });

  it('Zahl nicht ladbar: Fehler, „Absagen“ bleibt gesperrt', async () => {
    zeige({ stand_fehler: new ApiError(502, 'Bad Gateway') });
    await screen.findByText(/antwortet gerade nicht/);
    expect((knopf('Absagen') as HTMLButtonElement).disabled).toBe(true);
  });

  it('Abbrechen schließt, ohne etwas zu schreiben', async () => {
    const { absagen, onClose } = zeige();
    await screen.findByText(/eingeteilte Personen bekommen/);
    fireEvent.click(knopf('Abbrechen'));
    expect(onClose).toHaveBeenCalled();
    expect(absagen).not.toHaveBeenCalled();
  });
});

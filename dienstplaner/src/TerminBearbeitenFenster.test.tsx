// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { terminRechte, type TerminFelder } from '@shared/dienstplan/terminAendern';
import { ApiError } from '@ui/ct/fehler';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import { TerminBearbeitenFenster } from './TerminBearbeitenFenster';
import { TERMIN_VERWEIGERT } from './terminAendern';

// Das Absagen-Fenster liest beim Öffnen das Event – hier nur die Zahl, alles Weitere testet `TerminAbsagenFenster.test`.
vi.mock('./terminAbsagen', async (orig) => ({
  ...(await orig<typeof import('./terminAbsagen')>()),
  ladeAbsageStand: vi.fn().mockResolvedValue({ abgesagt: false, empfaenger: 2 }),
}));

/**
 * Das Fenster „Termin bearbeiten“ (T3a): wer was ändern darf, wann die Rückfrage bei einer Serie kommt und wie die zwei
 * Schritte (Titel/Zeit/Kalender, Infos) einzeln gelten. Der Test-Aufbau räumt nach jedem Test auf (`src/test-setup.ts`).
 */
const FELDER: TerminFelder = {
  titel: 'Gottesdienst',
  beginn: '2027-02-14T09:00:00Z',
  ende: '2027-02-14T10:30:00Z',
  kalender: 2,
};
const KALENDER = [
  { id: 2, name: 'Gottesdienste' },
  { id: 3, name: 'Jugend' },
];
const ALLES = terminRechte({
  aenderbar: true,
  kalenderRecht: [2, 3],
  kalender: 2,
  hatEintrag: true,
});
const NUR_INFOS = terminRechte({
  aenderbar: true,
  kalenderRecht: [],
  kalender: 2,
  hatEintrag: true,
});

function zeige(
  o: {
    rechte?: typeof ALLES;
    infos?: string;
    serie?: { erster: boolean } | null;
    aendern?: ReturnType<typeof vi.fn>;
    infosSpeichern?: ReturnType<typeof vi.fn>;
    onAbgesagt?: (meldung: string) => void;
  } = {},
) {
  const aendern = o.aendern ?? vi.fn().mockResolvedValue(undefined);
  const infosSpeichern =
    o.infosSpeichern ??
    vi.fn().mockImplementation((_id, neu: string) => Promise.resolve({ ok: true, text: neu }));
  const pruefen = vi.fn().mockResolvedValue({
    tag: '2027-02-14',
    serie: o.serie
      ? { erster: o.serie.erster, anzahl: 4, von: '2027-02-07', bis: '2027-02-28' }
      : null,
  });
  const onGespeichert = vi.fn();
  const onClose = vi.fn();
  render(
    <TerminBearbeitenFenster
      fuer="Gottesdienst · So, 14.02.2027"
      eventId={12}
      tag="2027-02-14"
      felder={FELDER}
      eintrag={200}
      kalenderName="Gottesdienste"
      rechte={o.rechte ?? ALLES}
      kalenderRecht={[2, 3]}
      infos={o.infos ?? ''}
      zeitzone="Europe/Berlin"
      onGespeichert={onGespeichert}
      onAbgesagt={o.onAbgesagt}
      onClose={onClose}
      ladeKalender={() => Promise.resolve(KALENDER)}
      pruefen={pruefen as never}
      aendern={aendern as never}
      infosSpeichern={infosSpeichern as never}
    />,
  );
  return { aendern, infosSpeichern, pruefen, onGespeichert, onClose };
}
const titel = () => screen.getByLabelText<HTMLInputElement>('Titel');
const feld = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const speichern = () => screen.getByRole('button', { name: 'Speichern' });

describe('Felder und Rechte', () => {
  it('mit Kalenderrecht: alles bearbeitbar, Zeit in Ortszeit der Gemeinde, Kalender zur Wahl', async () => {
    zeige();
    expect(titel().disabled).toBe(false);
    expect(feld('Datum').value).toBe('2027-02-14');
    expect(feld('Beginn').value).toBe('10:00');
    expect(feld('Ende').value).toBe('11:30');
    await waitFor(() => expect(screen.getByRole('option', { name: 'Jugend' })).toBeTruthy());
    expect(screen.queryByText(/darf nur ändern, wer den Kalender/)).toBeNull();
  });

  it('ohne Kalenderrecht: Titel, Zeit und Kalender grau, mit dem Satz – Infos bleiben frei', () => {
    zeige({ rechte: NUR_INFOS });
    expect(
      screen.getByText(
        'Titel, Zeit und Kalender darf nur ändern, wer den Kalender „Gottesdienste“ bearbeiten darf.',
      ),
    ).toBeTruthy();
    for (const name of ['Titel', 'Datum', 'Beginn', 'Ende', 'Kalender'])
      expect(feld(name).disabled).toBe(true);
    expect(feld('Weitere Infos').disabled).toBe(false);
  });

  it('Speichern erst, wenn etwas geändert ist', () => {
    zeige();
    expect((speichern() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(titel(), { target: { value: 'Gottesdienst mit Abendmahl' } });
    expect((speichern() as HTMLButtonElement).disabled).toBe(false);
  });

  it('Ende vor Beginn und leerer Titel lassen sich nicht speichern', () => {
    zeige();
    fireEvent.change(screen.getByLabelText('Ende'), { target: { value: '09:00' } });
    expect((speichern() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Das Ende liegt vor dem Beginn.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Ende'), { target: { value: '11:30' } });
    fireEvent.change(titel(), { target: { value: ' ' } });
    expect((speichern() as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Speichern – Einzeltermin', () => {
  it('schreibt Titel/Zeit über terminAendern (ohne Rückfrage), meldet es und schließt', async () => {
    const t = zeige();
    fireEvent.change(titel(), { target: { value: 'Mit Abendmahl' } });
    fireEvent.change(screen.getByLabelText('Beginn'), { target: { value: '10:30' } });
    fireEvent.click(speichern());
    await waitFor(() => expect(t.onClose).toHaveBeenCalled());
    expect(t.aendern).toHaveBeenCalledTimes(1);
    expect(t.aendern.mock.calls[0][0]).toMatchObject({
      eventId: 12,
      umfang: 'diese',
      gesehen: FELDER,
      gewollt: {
        titel: 'Mit Abendmahl',
        beginn: '2027-02-14T09:30:00Z',
        ende: FELDER.ende,
        kalender: 2,
      },
    });
    expect(t.onGespeichert).toHaveBeenCalledWith({ termin: true, infos: null });
    expect(t.infosSpeichern).not.toHaveBeenCalled();
  });

  it('nur Infos geändert: keine Prüfung der Serie, kein Schreiben am Eintrag', async () => {
    const t = zeige({ infos: 'alt' });
    fireEvent.change(screen.getByLabelText('Weitere Infos'), { target: { value: 'neu' } });
    fireEvent.click(speichern());
    await waitFor(() => expect(t.onClose).toHaveBeenCalled());
    expect(t.pruefen).not.toHaveBeenCalled();
    expect(t.aendern).not.toHaveBeenCalled();
    expect(t.infosSpeichern).toHaveBeenCalledWith(12, 'neu', 'alt', false);
    expect(t.onGespeichert).toHaveBeenCalledWith({ termin: false, infos: 'neu' });
  });

  it('Kalender wählen', async () => {
    const t = zeige();
    await waitFor(() => screen.getByRole('option', { name: 'Jugend' }));
    fireEvent.change(screen.getByLabelText('Kalender'), { target: { value: '3' } });
    fireEvent.click(speichern());
    await waitFor(() => expect(t.aendern).toHaveBeenCalled());
    expect(t.aendern.mock.calls[0][0].gewollt.kalender).toBe(3);
  });
});

describe('Rückfrage bei einer Serie', () => {
  it('kommt nur bei Serien, zeigt alt → neu, bietet die Wahl – und „Ausführen“ schreibt mit der Wahl', async () => {
    const t = zeige({ serie: { erster: false } });
    fireEvent.change(titel(), { target: { value: 'Mit Abendmahl' } });
    fireEvent.click(speichern());
    await screen.findByText('Was soll sich ändern?', { selector: '[role="dialog"] *' });
    expect(t.aendern).not.toHaveBeenCalled();
    expect(screen.getByText('Gottesdienst', { selector: 'del' })).toBeTruthy();
    expect(screen.getByText('Mit Abendmahl', { selector: 'b' })).toBeTruthy();
    // Vorgabe: nur dieser Termin; alle drei Wege.
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /Nur dieser Termin/ }).checked).toBe(
      true,
    );
    expect(screen.getByRole('radio', { name: /Dieser und alle folgenden/ })).toBeTruthy();
    expect(
      screen.getByText('Eingeteilte bleiben eingeteilt. Es geht keine Mail raus.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Ganze Serie/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ausführen' }));
    await waitFor(() => expect(t.onClose).toHaveBeenCalled());
    expect(t.aendern.mock.calls[0][0].umfang).toBe('serie');
  });

  it('am ersten Termin der Serie fehlt „Dieser und alle folgenden“', async () => {
    zeige({ serie: { erster: true } });
    fireEvent.change(titel(), { target: { value: 'x' } });
    fireEvent.click(speichern());
    await screen.findByRole('radio', { name: /Nur dieser Termin/ });
    expect(screen.queryByRole('radio', { name: /Dieser und alle folgenden/ })).toBeNull();
    expect(screen.getByRole('radio', { name: /Ganze Serie/ })).toBeTruthy();
  });

  it('„Zurück“ geht ins Fenster zurück, die Eingaben bleiben, nichts wurde geschrieben', async () => {
    const t = zeige({ serie: { erster: false } });
    fireEvent.change(titel(), { target: { value: 'Mit Abendmahl' } });
    fireEvent.click(speichern());
    await screen.findByRole('radio', { name: /Nur dieser Termin/ });
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(titel().value).toBe('Mit Abendmahl');
    expect(t.aendern).not.toHaveBeenCalled();
    expect(t.onClose).not.toHaveBeenCalled();
  });

  it('scheitert „Ausführen“, bleibt die Rückfrage mit der Meldung stehen – ein zweiter Klick geht noch', async () => {
    const aendern = vi
      .fn()
      .mockRejectedValueOnce(new KeinSpeicherRecht(TERMIN_VERWEIGERT))
      .mockResolvedValue(undefined);
    const t = zeige({ serie: { erster: false }, aendern });
    fireEvent.change(titel(), { target: { value: 'x' } });
    fireEvent.click(speichern());
    await screen.findByRole('radio', { name: /Nur dieser Termin/ });
    fireEvent.click(screen.getByRole('button', { name: 'Ausführen' }));
    expect((await screen.findByRole('alert')).textContent).toBe(TERMIN_VERWEIGERT);
    fireEvent.click(screen.getByRole('button', { name: 'Ausführen' }));
    await waitFor(() => expect(t.onClose).toHaveBeenCalled());
    expect(aendern).toHaveBeenCalledTimes(2);
  });
});

describe('Fehler und Teilerfolg', () => {
  it('ChurchTools lehnt ab (403): die Meldung steht im Fenster, es bleibt offen, nichts gemeldet', async () => {
    const t = zeige({
      aendern: vi.fn().mockRejectedValue(new KeinSpeicherRecht(TERMIN_VERWEIGERT)),
    });
    fireEvent.change(titel(), { target: { value: 'x' } });
    fireEvent.click(speichern());
    expect((await screen.findByRole('alert')).textContent).toBe(TERMIN_VERWEIGERT);
    expect(t.onClose).not.toHaveBeenCalled();
    expect(t.onGespeichert).not.toHaveBeenCalled();
  });

  it('502/Netz: „antwortet gerade nicht“, nicht „abgelehnt“', async () => {
    zeige({ aendern: vi.fn().mockRejectedValue(new ApiError(502, 'Bad Gateway')) });
    fireEvent.change(titel(), { target: { value: 'x' } });
    fireEvent.click(speichern());
    expect((await screen.findByRole('alert')).textContent).toMatch(/antwortet gerade nicht/);
  });

  it('„nicht übernommen“ steht als Meldung da', async () => {
    const { NichtUebernommen } = await import('@ui/ct/fehler');
    zeige({ aendern: vi.fn().mockRejectedValue(new NichtUebernommen('die Änderung am Termin')) });
    fireEvent.change(titel(), { target: { value: 'x' } });
    fireEvent.click(speichern());
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /ChurchTools hat die Änderung am Termin nicht übernommen/,
    );
  });

  it('Termin gespeichert, Infos nicht: das Fenster sagt es – ein zweiter Klick schreibt nur noch die Infos', async () => {
    const infosSpeichern = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(502, 'Bad Gateway'))
      .mockImplementation((_id, neu: string) => Promise.resolve({ ok: true, text: neu }));
    const t = zeige({ infosSpeichern });
    fireEvent.change(titel(), { target: { value: 'Neu' } });
    fireEvent.change(screen.getByLabelText('Weitere Infos'), { target: { value: 'Infos' } });
    fireEvent.click(speichern());
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /Titel, Zeit und Kalender sind gespeichert – die Infos nicht/,
    );
    expect(t.onGespeichert).toHaveBeenCalledWith({ termin: true, infos: null });
    expect(t.onClose).not.toHaveBeenCalled();
    fireEvent.click(speichern());
    await waitFor(() => expect(t.onClose).toHaveBeenCalled());
    expect(t.aendern).toHaveBeenCalledTimes(1);
    expect(infosSpeichern).toHaveBeenCalledTimes(2);
  });

  it('Infos woanders geändert: Rückfrage wie im Infos-Fenster, nie still überschreiben', async () => {
    const infosSpeichern = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, aktuell: 'Fremder Text' })
      .mockImplementation((_id, neu: string) => Promise.resolve({ ok: true, text: neu }));
    const t = zeige({ infos: 'alt', infosSpeichern });
    fireEvent.change(screen.getByLabelText('Weitere Infos'), { target: { value: 'meine' } });
    fireEvent.click(speichern());
    await screen.findByText('Die Infos wurden eben woanders geändert.');
    expect(screen.getByText('Fremder Text')).toBeTruthy();
    expect(t.onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Meine speichern' }));
    await waitFor(() => expect(t.onClose).toHaveBeenCalled());
    expect(infosSpeichern).toHaveBeenLastCalledWith(12, 'meine', 'alt', true);
  });

  describe('Absagen … (T3b)', () => {
    const absagenKnopf = () => screen.queryByRole('button', { name: 'Absagen …' });

    it('roter Textknopf links unten für alle, die den Termin ändern dürfen (dieselbe Regel wie die Infos)', () => {
      zeige({ onAbgesagt: vi.fn() });
      expect(absagenKnopf()?.className).toContain('loeschen');
    });

    it('wer nur den Kalender bearbeiten darf, aber den Termin nicht ändern: kein Knopf (403 bei ChurchTools)', () => {
      const nurKalender = terminRechte({
        aenderbar: false,
        kalenderRecht: [2],
        kalender: 2,
        hatEintrag: true,
      });
      zeige({ rechte: nurKalender, onAbgesagt: vi.fn() });
      expect(absagenKnopf()).toBeNull();
    });

    it('ohne Anschluss (onAbgesagt) kein Knopf', () => {
      zeige();
      expect(absagenKnopf()).toBeNull();
    });

    it('öffnet das Fenster darüber; „Abbrechen“ führt zurück, Eingegebenes bleibt', async () => {
      const t = zeige({ onAbgesagt: vi.fn() });
      fireEvent.change(titel(), { target: { value: 'Neuer Titel' } });
      fireEvent.click(absagenKnopf()!);
      await screen.findByText('Termin am 14.02. absagen');
      fireEvent.click(screen.getAllByRole('button', { name: 'Abbrechen' }).at(-1)!);
      await waitFor(() => expect(screen.queryByText('Termin am 14.02. absagen')).toBeNull());
      expect(titel().value).toBe('Neuer Titel');
      expect(t.onClose).not.toHaveBeenCalled();
    });
  });
});

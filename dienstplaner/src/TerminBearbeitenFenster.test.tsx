// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { terminRechte, type TerminFelder } from '@shared/dienstplan/terminAendern';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import type { Gefunden } from '@ui/ct/personen';
import { TerminBearbeitenFenster } from './TerminBearbeitenFenster';
import { TERMIN_VERWEIGERT } from './terminAendern';
import { VERANTWORTLICH_VERWEIGERT } from './verantwortliche';

// Die Personensuche (T3c) sucht über ChurchTools – hier feste Treffer.
const suche = vi.hoisted(() => ({ personenSuchen: vi.fn() }));
vi.mock('@ui/ct/personen', async (orig) => ({
  ...(await orig<typeof import('@ui/ct/personen')>()),
  personenSuchen: suche.personenSuchen,
}));
const ANNA: Gefunden = {
  personId: 46,
  vor: 'Anna',
  nach: 'Klassen',
  geburtstag: null,
  email: null,
  adresse: null,
};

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
    verantwortliche?: number[];
    verantwortlicheSpeichern?: ReturnType<typeof vi.fn>;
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
  const verantwortlicheSpeichern =
    o.verantwortlicheSpeichern ??
    vi.fn().mockImplementation((q: { gewollt: number[] }) => Promise.resolve(q.gewollt));
  const namenLaden = vi
    .fn()
    .mockImplementation((ids: number[]) =>
      Promise.resolve(new Map(ids.map((id) => [id, NAMEN[id] ?? `Person ${id}`]))),
    );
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
      verantwortliche={o.verantwortliche}
      zeitzone="Europe/Berlin"
      onGespeichert={onGespeichert}
      onAbgesagt={o.onAbgesagt}
      onClose={onClose}
      ladeKalender={() => Promise.resolve(KALENDER)}
      pruefen={pruefen as never}
      aendern={aendern as never}
      infosSpeichern={infosSpeichern as never}
      verantwortlicheSpeichern={verantwortlicheSpeichern as never}
      namenLaden={namenLaden as never}
    />,
  );
  return { aendern, infosSpeichern, pruefen, onGespeichert, onClose, verantwortlicheSpeichern };
}
const NAMEN: Record<number, string> = { 1: 'Alwin Friesen', 19: 'Spike Musiker' };
const MIT_VERANTWORTLICH = terminRechte({
  aenderbar: true,
  kalenderRecht: [2, 3],
  kalender: 2,
  hatEintrag: true,
  stammdaten: true,
});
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

  describe('Verantwortlich (T3c)', () => {
    const zeile = () => screen.queryByRole('group', { name: 'Verantwortlich' });
    const kaertchen = () =>
      screen
        .getByRole('group', { name: 'Verantwortlich' })
        .querySelector('ul')!
        .querySelectorAll('li');

    it('ohne „Stammdaten bearbeiten“ fehlt die Zeile ganz – auch mit allen anderen Rechten', () => {
      zeige({ verantwortliche: [1, 19] });
      expect(zeile()).toBeNull();
      expect(screen.queryByText('+ Person')).toBeNull();
    });

    it('nur mit Stammdaten-Recht, ohne Termin ändern zu dürfen: keine Zeile (ChurchTools lehnt ab)', () => {
      const nurStammdaten = terminRechte({
        aenderbar: false,
        kalenderRecht: [2],
        kalender: 2,
        hatEintrag: true,
        stammdaten: true,
      });
      zeige({ rechte: nurStammdaten, verantwortliche: [1] });
      expect(zeile()).toBeNull();
    });

    it('mit beiden Rechten: die Verantwortlichen als Kärtchen mit Namen, dazu „+ Person“', async () => {
      zeige({ rechte: MIT_VERANTWORTLICH, verantwortliche: [1, 19] });
      expect(await screen.findByText('Alwin Friesen')).toBeTruthy();
      expect(screen.getByText('Spike Musiker')).toBeTruthy();
      expect(kaertchen()).toHaveLength(2);
      expect(screen.getByRole('button', { name: '+ Person' })).toBeTruthy();
    });

    it('Speichern erst nach einer Änderung; ohne Änderung wird nichts geschrieben', async () => {
      const t = zeige({ rechte: MIT_VERANTWORTLICH, verantwortliche: [1, 19] });
      await screen.findByText('Alwin Friesen');
      expect((speichern() as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Spike Musiker entfernen' }));
      expect((speichern() as HTMLButtonElement).disabled).toBe(false);
      // Wieder hinzufügen (hier: dieselbe Person über die Suche) macht die Änderung rückgängig → nichts zu speichern.
      suche.personenSuchen.mockResolvedValue([
        { ...ANNA, personId: 19, vor: 'Spike', nach: 'Musiker' },
      ]);
      fireEvent.click(screen.getByRole('button', { name: '+ Person' }));
      fireEvent.change(screen.getByRole('combobox', { name: 'Person suchen' }), {
        target: { value: 'Spi' },
      });
      fireEvent.click(await screen.findByRole('option', { name: /Spike Musiker/ }));
      expect((speichern() as HTMLButtonElement).disabled).toBe(true);
      expect(t.verantwortlicheSpeichern).not.toHaveBeenCalled();
    });

    it('entfernen und hinzufügen: „Speichern“ schreibt die Liste (gesehen, gewollt) und meldet es', async () => {
      suche.personenSuchen.mockResolvedValue([ANNA]);
      const t = zeige({ rechte: MIT_VERANTWORTLICH, verantwortliche: [1, 19] });
      await screen.findByText('Alwin Friesen');
      fireEvent.click(screen.getByRole('button', { name: 'Spike Musiker entfernen' }));
      fireEvent.click(screen.getByRole('button', { name: '+ Person' }));
      fireEvent.change(screen.getByRole('combobox', { name: 'Person suchen' }), {
        target: { value: 'Anna' },
      });
      fireEvent.click(await screen.findByRole('option', { name: /Anna Klassen/ }));
      // Die Suche ist zu, das Kärtchen steht da.
      expect(screen.getByText('Anna Klassen')).toBeTruthy();
      fireEvent.click(speichern());
      await waitFor(() => expect(t.onClose).toHaveBeenCalled());
      expect(t.verantwortlicheSpeichern).toHaveBeenCalledWith({
        eventId: 12,
        gesehen: [1, 19],
        gewollt: [1, 46],
      });
      expect(t.onGespeichert).toHaveBeenCalledWith({
        termin: false,
        infos: null,
        verantwortliche: true,
      });
      // Titel/Zeit und Infos sind nicht angefasst.
      expect(t.aendern).not.toHaveBeenCalled();
      expect(t.infosSpeichern).not.toHaveBeenCalled();
    });

    it('wer schon eingetragen ist, lässt sich nicht noch einmal wählen', async () => {
      suche.personenSuchen.mockResolvedValue([
        { ...ANNA, personId: 1, vor: 'Alwin', nach: 'Friesen' },
      ]);
      const t = zeige({ rechte: MIT_VERANTWORTLICH, verantwortliche: [1] });
      await screen.findByText('Alwin Friesen');
      fireEvent.click(screen.getByRole('button', { name: '+ Person' }));
      fireEvent.change(screen.getByRole('combobox', { name: 'Person suchen' }), {
        target: { value: 'Alw' },
      });
      fireEvent.click(await screen.findByRole('option', { name: /schon eingetragen/ }));
      expect(kaertchen()).toHaveLength(1);
      expect((speichern() as HTMLButtonElement).disabled).toBe(true);
      expect(t.verantwortlicheSpeichern).not.toHaveBeenCalled();
    });

    it('mit Titel und Infos zusammen: alle drei Schritte, jeder nur bei Änderung', async () => {
      const t = zeige({ rechte: MIT_VERANTWORTLICH, verantwortliche: [1], infos: 'alt' });
      await screen.findByText('Alwin Friesen');
      fireEvent.change(titel(), { target: { value: 'Neuer Titel' } });
      fireEvent.change(feld('Weitere Infos'), { target: { value: 'neu' } });
      fireEvent.click(screen.getByRole('button', { name: 'Alwin Friesen entfernen' }));
      fireEvent.click(speichern());
      await waitFor(() => expect(t.onClose).toHaveBeenCalled());
      expect(t.aendern).toHaveBeenCalledTimes(1);
      expect(t.infosSpeichern).toHaveBeenCalledTimes(1);
      expect(t.verantwortlicheSpeichern).toHaveBeenCalledTimes(1);
    });

    it('ohne Verantwortliche-Änderung wird beim Speichern von Titel nichts bei den Verantwortlichen geschrieben', async () => {
      const t = zeige({ rechte: MIT_VERANTWORTLICH, verantwortliche: [1] });
      await screen.findByText('Alwin Friesen');
      fireEvent.change(titel(), { target: { value: 'Neuer Titel' } });
      fireEvent.click(speichern());
      await waitFor(() => expect(t.onClose).toHaveBeenCalled());
      expect(t.verantwortlicheSpeichern).not.toHaveBeenCalled();
    });

    it('fehlendes Recht (auch aus einem 401): die Meldung steht im Fenster, es bleibt offen, nichts meldet ab', async () => {
      const verantwortlicheSpeichern = vi
        .fn()
        .mockRejectedValue(new KeinSpeicherRecht(VERANTWORTLICH_VERWEIGERT));
      const t = zeige({
        rechte: MIT_VERANTWORTLICH,
        verantwortliche: [1, 19],
        verantwortlicheSpeichern,
      });
      await screen.findByText('Alwin Friesen');
      fireEvent.click(screen.getByRole('button', { name: 'Spike Musiker entfernen' }));
      fireEvent.click(speichern());
      expect((await screen.findByRole('alert')).textContent).toBe(VERANTWORTLICH_VERWEIGERT);
      expect(t.onClose).not.toHaveBeenCalled();
      // Die Liste im Fenster bleibt, wie sie war – ein zweiter Klick versucht es erneut.
      expect(kaertchen()).toHaveLength(1);
      expect((speichern() as HTMLButtonElement).disabled).toBe(false);
    });

    it('nicht übernommen / Netzfehler: Meldung im Fenster, Fenster bleibt offen', async () => {
      const verantwortlicheSpeichern = vi
        .fn()
        .mockRejectedValue(new NichtUebernommen('die Verantwortlichen'));
      const t = zeige({
        rechte: MIT_VERANTWORTLICH,
        verantwortliche: [1, 19],
        verantwortlicheSpeichern,
      });
      await screen.findByText('Alwin Friesen');
      fireEvent.click(screen.getByRole('button', { name: 'Spike Musiker entfernen' }));
      fireEvent.click(speichern());
      expect((await screen.findByRole('alert')).textContent).toBe(
        'ChurchTools hat die Verantwortlichen nicht übernommen. Bitte noch einmal versuchen.',
      );
      expect(t.onClose).not.toHaveBeenCalled();
    });

    it('Teilerfolg: Titel gespeichert, Verantwortliche nicht – das Fenster sagt es, ein zweiter Klick schreibt nur den Rest', async () => {
      const verantwortlicheSpeichern = vi
        .fn()
        .mockRejectedValueOnce(new ApiError(504, 'Zeit'))
        .mockImplementation((q: { gewollt: number[] }) => Promise.resolve(q.gewollt));
      const t = zeige({
        rechte: MIT_VERANTWORTLICH,
        verantwortliche: [1, 19],
        verantwortlicheSpeichern,
      });
      await screen.findByText('Alwin Friesen');
      fireEvent.change(titel(), { target: { value: 'Neuer Titel' } });
      fireEvent.click(screen.getByRole('button', { name: 'Spike Musiker entfernen' }));
      fireEvent.click(speichern());
      expect((await screen.findByRole('alert')).textContent).toMatch(
        /^Titel, Zeit und Kalender sind gespeichert – die Verantwortlichen nicht\. /,
      );
      expect(t.onClose).not.toHaveBeenCalled();
      fireEvent.click(speichern());
      await waitFor(() => expect(t.onClose).toHaveBeenCalled());
      expect(t.aendern).toHaveBeenCalledTimes(1);
      expect(verantwortlicheSpeichern).toHaveBeenCalledTimes(2);
    });

    it('Teilerfolg mit Titel und Infos: beide stehen in der Meldung', async () => {
      const verantwortlicheSpeichern = vi.fn().mockRejectedValue(new ApiError(504, 'Zeit'));
      zeige({
        rechte: MIT_VERANTWORTLICH,
        verantwortliche: [1, 19],
        infos: 'alt',
        verantwortlicheSpeichern,
      });
      await screen.findByText('Alwin Friesen');
      fireEvent.change(titel(), { target: { value: 'Neuer Titel' } });
      fireEvent.change(feld('Weitere Infos'), { target: { value: 'neu' } });
      fireEvent.click(screen.getByRole('button', { name: 'Spike Musiker entfernen' }));
      fireEvent.click(speichern());
      expect((await screen.findByRole('alert')).textContent).toMatch(
        /^Titel, Zeit, Kalender und Infos sind gespeichert – die Verantwortlichen nicht\. /,
      );
    });
  });
});

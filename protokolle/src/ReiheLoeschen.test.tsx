// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BLOCK, type Block } from '@shared/protokolle/dokument';
import type { ProtokollGruppe } from '@shared/protokolle/gruppen';
import { neueThemenreihe, neueZeile, type Themenreihe } from '@shared/protokolle/themenreihe';
import { ApiError } from '@ui/ct/fehler';
import { ProtokollAnsicht } from './ProtokollAnsicht';
import { ReiheAnbieter } from './ReiheAnbieter';
import { ReiheFenster } from './ReiheFenster';
import { Reihen } from './Reihen';
import { ReiheBasis, type ReiheBasisWert } from './themenreiheKontext';
import * as Schreiben from './themenreiheSchreiben';

/**
 * „Reihe löschen“ (weich): der Knopf im Fenster „Reihe“, die Rückfrage, die Fehlerzweige einzeln (Konflikt, 403, Netz) und was
 * Reiter „Reihen“ und der Baustein im Protokoll danach zeigen. Das Schreiben selbst prüft `themenreiheSchreiben.test.ts`
 * gegen die nachgestellte ChurchTools-Instanz – hier ist es eine Attrappe.
 */
vi.mock('./themenreiheSchreiben', async (orig) => ({
  ...(await orig<typeof import('./themenreiheSchreiben')>()),
  ladeThemenreihen: vi.fn(),
  themenreiheLoeschen: vi.fn(),
  themenreiheSpeichern: vi.fn(),
}));
vi.mock('./useToDoEinstellungen', async (orig) =>
  (await import('./ohneAbgleich.testutil')).ohneAbgleich(orig),
);
vi.mock('./mitglieder', () => ({ ladeGruppenMitglieder: vi.fn(() => Promise.resolve([])) }));
vi.mock('@ui/ct/terminInfosPort', () => ({ leseEvent: vi.fn(), speichereInfos: vi.fn() }));
afterEach(cleanup);

const GRUPPE: ProtokollGruppe = {
  id: 11,
  name: 'Jugend',
  lage: 'eingerichtet',
  protokolle: 60,
  mitarbeit: 61,
};
const ORT = { modul: 24, kategorie: 61 };
const JONA: Themenreihe = neueThemenreihe({
  id: 'r1',
  gruppe: 11,
  name: 'Jona',
  von: 1,
  am: 'x',
  zeilen: [{ ...neueZeile('a', '2099-01-13'), eventId: 10, eventTitel: 'Jugendabend' }],
});
const ANDERE: Themenreihe = neueThemenreihe({
  id: 'r2',
  gruppe: 11,
  name: 'Rut',
  von: 1,
  am: 'x',
  zeilen: [neueZeile('b', '2099-03-03')],
});

const loeschen = vi.mocked(Schreiben.themenreiheLoeschen);
beforeEach(() => {
  loeschen.mockReset();
  vi.mocked(Schreiben.ladeThemenreihen).mockReset();
  vi.mocked(Schreiben.themenreiheSpeichern).mockReset();
});

const fenster = (neu = false) => {
  const onGeloescht = vi.fn();
  const onClose = vi.fn();
  render(
    <ReiheFenster
      reihe={JONA}
      neu={neu}
      mitglieder={[]}
      ort={ORT}
      ich={{ person: 1 }}
      onGespeichert={vi.fn()}
      onGeloescht={onGeloescht}
      onClose={onClose}
    />,
  );
  return { onGeloescht, onClose };
};
const knopf = () => screen.queryByRole('button', { name: 'Reihe löschen' });
const frage = () => screen.queryByRole('alertdialog', { name: 'Reihe löschen?' });
const bestaetigen = () =>
  fireEvent.click(within(frage() as HTMLElement).getByRole('button', { name: 'Löschen' }));

describe('Fenster „Reihe“: Reihe löschen', () => {
  it('der Knopf steht bei einer gespeicherten Reihe – bei einer neuen, noch ungespeicherten nicht', () => {
    fenster(true);
    expect(knopf()).toBeNull();
    cleanup();
    fenster(false);
    expect(knopf()).toBeTruthy();
  });

  it('die Rückfrage nennt den Namen und sagt, dass Events und Infos stehen bleiben; Abbrechen schreibt nichts', () => {
    fenster();
    fireEvent.click(knopf()!);
    expect(
      within(frage()!).getByText(
        'Reihe „Jona“ löschen? Die Events in ChurchTools und der Abschnitt in ihren Infos bleiben stehen.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(frage()!).getByRole('button', { name: 'Abbrechen' }));
    expect(frage()).toBeNull();
    expect(loeschen).not.toHaveBeenCalled();
  });

  it('Löschen: schreibt weich mit dem Stand von beim Öffnen, meldet die ID an den Aufrufer', async () => {
    loeschen.mockResolvedValue({ ...JONA, geloescht: { von: 1, am: 'y' } });
    const { onGeloescht } = fenster();
    fireEvent.click(knopf()!);
    bestaetigen();
    await waitFor(() => expect(onGeloescht).toHaveBeenCalledWith('r1'));
    expect(loeschen).toHaveBeenCalledTimes(1);
    const [ort, gesehen, ich, am] = loeschen.mock.calls[0];
    expect(ort).toEqual(ORT);
    expect(gesehen).toBe(JONA);
    expect(ich).toBe(1);
    expect(Number.isNaN(Date.parse(am))).toBe(false);
  });

  it('Konflikt (jemand hat sie geändert): Meldung, Fenster bleibt, nichts als gelöscht gemeldet', async () => {
    loeschen.mockRejectedValue(new Schreiben.ReiheGeaendert());
    const { onGeloescht, onClose } = fenster();
    fireEvent.click(knopf()!);
    bestaetigen();
    expect((await screen.findByRole('alert')).textContent).toMatch(/inzwischen von jemand anderem/);
    expect(frage()).toBeNull();
    expect(onGeloescht).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(knopf()).toBeTruthy();
  });

  it('403 (kein Recht): ChurchTools-Meldung im Fenster, nichts gemeldet, Knopf wieder frei', async () => {
    loeschen.mockRejectedValue(new ApiError(403, 'Du darfst das nicht'));
    const { onGeloescht } = fenster();
    fireEvent.click(knopf()!);
    bestaetigen();
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    expect(onGeloescht).not.toHaveBeenCalled();
    expect((knopf() as HTMLButtonElement).disabled).toBe(false);
  });

  it('Netzfehler (503): Meldung, nichts verloren – ein zweiter Versuch geht', async () => {
    loeschen.mockRejectedValueOnce(new ApiError(503, 'weg'));
    const { onGeloescht } = fenster();
    fireEvent.click(knopf()!);
    bestaetigen();
    await screen.findByRole('alert');
    expect(onGeloescht).not.toHaveBeenCalled();
    loeschen.mockResolvedValue({ ...JONA, geloescht: { von: 1, am: 'y' } });
    fireEvent.click(knopf()!);
    bestaetigen();
    await waitFor(() => expect(onGeloescht).toHaveBeenCalledWith('r1'));
  });
});

describe('Reiter „Reihen“: nach dem Löschen', () => {
  const zeigen = () =>
    render(
      <Reihen
        modul={24}
        ich={{ person: 1, name: 'Alwin' }}
        gruppen={[GRUPPE]}
        schreibbar={[60]}
        eventKalender={[4]}
        ablaufKalender={[4]}
        eventAnlegen={[]}
      />,
    );

  it('Fenster zu, Liste ohne die Reihe – ohne die Reihen noch einmal zu lesen', async () => {
    vi.mocked(Schreiben.ladeThemenreihen).mockResolvedValue([JONA, ANDERE]);
    loeschen.mockResolvedValue({ ...JONA, geloescht: { von: 1, am: 'y' } });
    zeigen();
    fireEvent.click(await screen.findByRole('button', { name: /Jona/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Bearbeiten' }));
    await screen.findByDisplayValue('Jona');
    fireEvent.click(knopf()!);
    bestaetigen();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText('Jona')).toBeNull();
    expect(screen.getByText('Rut')).toBeTruthy();
    expect(loeschen).toHaveBeenCalledTimes(1);
  });
});

describe('Baustein „Reihe“ im Protokoll: nach dem Löschen', () => {
  const basis: ReiheBasisWert = {
    modul: 24,
    gruppen: [GRUPPE],
    schreibbar: [60],
    ich: { person: 1, name: 'Alwin' },
    eventKalender: [4],
    ablaufKalender: [4],
    eventAnlegen: [],
  };
  const DOK: Block[] = [{ id: 'b1', type: BLOCK.themenreihe, props: { reihe: 'r1' } }];

  it('die Karte stürzt nicht ab: „gibt es nicht (mehr)“, ohne Knöpfe, und es wird nicht endlos nachgeladen', async () => {
    vi.mocked(Schreiben.ladeThemenreihen).mockResolvedValue([JONA]);
    loeschen.mockResolvedValue({ ...JONA, geloescht: { von: 1, am: 'y' } });
    render(
      <ReiheBasis.Provider value={basis}>
        <ReiheAnbieter gruppeId={11} dokument={DOK}>
          <ProtokollAnsicht dokument={DOK} />
        </ReiheAnbieter>
      </ReiheBasis.Provider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Bearbeiten' }));
    await screen.findByDisplayValue('Jona');
    fireEvent.click(knopf()!);
    bestaetigen();
    expect(await screen.findByText('Diese Reihe gibt es nicht (mehr).')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'In Events übertragen' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    await new Promise((r) => setTimeout(r, 30));
    // Einmal beim Anzeigen, einmal frisch beim Öffnen von „Bearbeiten“ – das Löschen löst kein weiteres Lesen aus.
    expect(Schreiben.ladeThemenreihen).toHaveBeenCalledTimes(2);
  });
});

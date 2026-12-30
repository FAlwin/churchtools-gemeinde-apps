// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ableiten, type Block } from '@shared/protokolle/dokument';
import { teileBauen, type ProtokollKopf, type ProtokollTeil } from '@shared/protokolle/speicher';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import { STANDARD_VORLAGEN } from '@shared/protokolle/vorlagen';
import { NichtUebernommen } from '@ui/ct/fehler';
import * as B from './beginnen';
import * as V from './vorlagen';
import * as VS from './vorschlaegeSchreiben';
import { punktVertagen } from '@shared/protokolle/vertagen';
import { ProtokollBeginnen } from './ProtokollBeginnen';
import { SitzungAnsicht } from './SitzungAnsicht';

/** Fenster „Protokoll beginnen“ und der Einstieg dazu (S5-1) – Schreiben und Vorlagen sind Attrappen. */
vi.mock('./beginnen', () => ({ protokollBeginnen: vi.fn() }));
vi.mock('./vorlagen', () => ({ ladeVorlagen: vi.fn() }));
// Die vertagten Punkte für „Wie letztes Mal“.
vi.mock('./vorschlaegeSchreiben', () => ({ vorschlagWerte: vi.fn(() => Promise.resolve([])) }));

const beginnen = vi.mocked(B.protokollBeginnen);

const t = (text: string) => [{ type: 'text', text, styles: {} }];
const ALT_DOK: Block[] = [
  { id: 'p', type: 'heading', props: { level: 1 }, content: t('Finanzen'), children: [] },
  // Ein Unterpunkt (K3b) gehört nicht in die Zeile „Tagesordnung vom …“ – dort stehen nur Tagesordnungspunkte.
  { id: 'u', type: 'heading', props: { level: 2 }, content: t('Kasse'), children: [] },
  { id: 'x', type: 'paragraph', content: t('Notiz'), children: [] },
];
const alt = teileBauen(ALT_DOK, 'okt');
const ALT: Sitzung = {
  schluessel: 'p:okt',
  titel: 'Leitungssitzung',
  beginn: '2026-10-14T17:00:00Z',
  termin: null,
  treffen: null,
  anfragen: [],
  kopf: {
    art: 'protokoll',
    fassung: 1,
    sitzung: 'okt',
    titel: 'Leitungssitzung',
    status: 'frei',
    beginn: '2026-10-14T17:00:00Z',
    termin: null,
    treffen: null,
    freigabe: { von: 1, am: '2026-10-15T08:00:00Z' },
    sperre: null,
    stand: alt.stand,
  } satisfies ProtokollKopf,
};
const TEILE = alt.werte.map((w) => JSON.parse(w) as ProtokollTeil);
const NEU: Sitzung = {
  schluessel: 't:4:114',
  titel: 'Gebetsabend',
  beginn: '2026-10-28T18:00:00Z',
  termin: { kalender: 4, id: 114 },
  treffen: null,
  anfragen: [],
  kopf: null,
};

const zeige = (protokolle: Sitzung[] = [ALT], onBegonnen = vi.fn()) => {
  render(
    <ProtokollBeginnen
      sitzung={NEU}
      gruppeId={194}
      modul={24}
      kategorie={62}
      mitarbeit={65}
      protokolle={protokolle}
      teile={TEILE}
      ich={{ person: 1, name: 'Alwin' }}
      zeitzone="Europe/Berlin"
      onBegonnen={onBegonnen}
      onClose={vi.fn()}
    />,
  );
  return onBegonnen;
};
const gedrueckt = () =>
  screen.getAllByRole('button', { pressed: true }).map((b) => b.querySelector('b')?.textContent);

beforeEach(() => {
  beginnen.mockReset();
  vi.mocked(V.ladeVorlagen).mockResolvedValue({
    kategorie: 68,
    vorlagen: STANDARD_VORLAGEN.map((vorlage, i) => ({ wert: 500 + i, vorlage })),
  });
});

describe('ProtokollBeginnen', () => {
  const VERTAGT = punktVertagen(undefined, {
    gruppe: 194,
    sitzung: 'okt',
    beginn: ALT.beginn,
    punkt: 'p',
    titel: 'Finanzen',
    vorschlaege: [],
    ich: { person: 1, name: 'Alwin' },
    am: ALT.beginn,
  });

  it('„Wie letztes Mal“ lässt weg, was dort vertagt wurde – in der Zeile und beim Anlegen', async () => {
    vi.mocked(VS.vorschlagWerte).mockResolvedValueOnce([VERTAGT]);
    beginnen.mockResolvedValue({ art: 'ok', sitzung: 'neu', hinweis: null });
    zeige();
    await waitFor(() => expect(screen.getByText('Tagesordnung vom 14.10.2026:')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Beginnen' }));
    await waitFor(() => expect(beginnen).toHaveBeenCalled());
    expect(beginnen.mock.calls[0][0].dokument).toEqual([]);
  });

  it('lassen sich die vertagten Punkte nicht lesen, gilt das nicht als „keine“', async () => {
    vi.mocked(VS.vorschlagWerte).mockRejectedValueOnce(new Error('Netz weg'));
    zeige();
    expect(await screen.findByText(/„Wie letztes Mal“ geht gerade nicht/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Beginnen' })).toBeNull();
  });

  it('bietet Vorlagen, „Wie letztes Mal“ (mit Datum und Punkten) und „Leer“ – vorbelegt ist „Wie letztes Mal“', async () => {
    zeige();
    await screen.findByText('Leitungssitzung');
    expect(screen.getByText('Tagesordnung vom 14.10.2026: Finanzen')).toBeTruthy();
    expect(screen.getByText('Leer')).toBeTruthy();
    expect(gedrueckt()).toEqual(['Wie letztes Mal']);
  });

  it('ohne früheres Protokoll: kein „Wie letztes Mal“, vorbelegt die erste Vorlage', async () => {
    zeige([]);
    await screen.findByText('Leitungssitzung');
    expect(screen.queryByText('Wie letztes Mal')).toBeNull();
    expect(gedrueckt()).toEqual([STANDARD_VORLAGEN[0].name]);
  });

  describe('frühere Sitzung (Frühere Treffen, v1.0.1)', () => {
    const zeigeFrueher = (sitzung: Sitzung, protokolle: Sitzung[]) =>
      render(
        <ProtokollBeginnen
          sitzung={sitzung}
          gruppeId={194}
          modul={24}
          kategorie={62}
          mitarbeit={65}
          protokolle={protokolle}
          teile={TEILE}
          ich={{ person: 1, name: 'Alwin' }}
          zeitzone="Europe/Berlin"
          frueher
          onBegonnen={vi.fn()}
          onClose={vi.fn()}
        />,
      );

    it('„Wie letztes Mal“ nimmt das letzte freigegebene Protokoll VOR dem Treffen, nicht ein späteres', async () => {
      // Ein jüngeres Protokoll (11.11.) liegt vor; das Treffen ist vom 20.10. – gemeint ist das vom 14.10.
      const jung: Sitzung = { ...ALT, schluessel: 'p:nov', beginn: '2026-11-11T17:00:00Z' };
      zeigeFrueher({ ...NEU, beginn: '2026-10-20T18:00:00Z' }, [jung, ALT]);
      await screen.findByText('Leitungssitzung');
      expect(screen.getByText('Tagesordnung vom 14.10.2026: Finanzen')).toBeTruthy();
    });

    it('liegt kein Protokoll davor, fehlt „Wie letztes Mal“', async () => {
      zeigeFrueher({ ...NEU, beginn: '2026-10-01T18:00:00Z' }, [ALT]);
      await screen.findByText('Leer');
      expect(screen.queryByText('Wie letztes Mal')).toBeNull();
    });

    it('sagt, womit das Protokoll verknüpft wird und woher die Anwesenheit kommt', async () => {
      zeigeFrueher({ ...NEU, treffen: 24 }, []);
      expect(
        await screen.findByText(/mit diesem Termin und dem Gruppentreffen verknüpft/),
      ).toBeTruthy();
      expect(screen.getByText(/aus den Antworten auf die Einladung vorbelegt/)).toBeTruthy();
    });

    it('abgeschlossenes Gruppentreffen: die Anwesenheit steht fest', async () => {
      zeigeFrueher({ ...NEU, termin: null, treffen: 24, abgeschlossen: true }, []);
      expect(await screen.findByText(/mit diesem Gruppentreffen verknüpft/)).toBeTruthy();
      expect(screen.getByText(/Anwesenheit steht in ChurchTools fest/)).toBeTruthy();
    });
  });

  it('„Beginnen“ legt das Protokoll mit der gewählten Vorlage an und öffnet es', async () => {
    beginnen.mockResolvedValue({ art: 'ok', sitzung: 'neu', hinweis: null });
    const onBegonnen = zeige();
    fireEvent.click(await screen.findByText('Teamtreffen'));
    fireEvent.click(screen.getByRole('button', { name: 'Beginnen' }));
    await waitFor(() => expect(onBegonnen).toHaveBeenCalledWith('neu'));
    const q = beginnen.mock.calls[0][0];
    const team = STANDARD_VORLAGEN.find((v) => v.name === 'Teamtreffen')!;
    expect(ableiten(q.dokument).punkte.map((p) => p.titel)).toEqual(
      ableiten(team.bloecke).punkte.map((p) => p.titel),
    );
    expect(q).toMatchObject({
      kategorie: 62,
      mitarbeit: { modul: 24, kategorie: 65 },
      gruppe: 194,
      von: { person: 1, name: 'Alwin' },
    });
  });

  it('„Wie letztes Mal“ übernimmt die Tagesordnung des letzten Protokolls, nicht seine Notizen', async () => {
    beginnen.mockResolvedValue({ art: 'ok', sitzung: 'neu', hinweis: null });
    zeige();
    await screen.findByText('Leitungssitzung');
    fireEvent.click(screen.getByRole('button', { name: 'Beginnen' }));
    await waitFor(() => expect(beginnen).toHaveBeenCalled());
    expect(beginnen.mock.calls[0][0].dokument.map((b) => b.type)).toEqual(['heading']);
  });

  it('schon begonnen: sagt es und öffnet auf Wunsch das andere Protokoll', async () => {
    beginnen.mockResolvedValue({ art: 'schon', sitzung: 'fremd' });
    const onBegonnen = zeige();
    await screen.findByText('Leitungssitzung');
    fireEvent.click(screen.getByRole('button', { name: 'Beginnen' }));
    expect(await screen.findByText(/Inzwischen hat jemand anderes/)).toBeTruthy();
    expect(onBegonnen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Protokoll öffnen' }));
    expect(onBegonnen).toHaveBeenCalledWith('fremd');
  });

  it('Fehler: Fenster bleibt offen und sagt warum', async () => {
    beginnen.mockRejectedValue(new NichtUebernommen('das neue Protokoll'));
    const onBegonnen = zeige();
    await screen.findByText('Leitungssitzung');
    fireEvent.click(screen.getByRole('button', { name: 'Beginnen' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /neue Protokoll nicht übernommen/,
    );
    expect(onBegonnen).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Beginnen' })).toBeTruthy();
  });
});

describe('Einstieg in der Sitzungsansicht', () => {
  const ansicht = (sitzung: Sitzung, onBeginnen?: () => void) =>
    render(
      <SitzungAnsicht
        sitzung={sitzung}
        gruppe="Leitungsteam"
        gruppeId={194}
        protokolle={[]}
        teile={[]}
        aufgaben={[]}
        zeitzone="Europe/Berlin"
        onBeginnen={onBeginnen}
        onZurueck={vi.fn()}
      />,
    );

  it('ohne Protokoll und für die Leitung: „Protokoll beginnen“', () => {
    const onBeginnen = vi.fn();
    ansicht(NEU, onBeginnen);
    fireEvent.click(screen.getByRole('button', { name: 'Protokoll beginnen' }));
    expect(onBeginnen).toHaveBeenCalled();
  });

  it('wer nicht schreiben darf, sieht keinen Knopf, sondern den Hinweis auf die Leitung', () => {
    ansicht(NEU);
    expect(screen.queryByRole('button', { name: 'Protokoll beginnen' })).toBeNull();
    expect(screen.getByText(/Die Leitung beginnt es/)).toBeTruthy();
  });

  it('bei einem freigegebenen Protokoll gibt es nichts zu beginnen', () => {
    ansicht(ALT, vi.fn());
    expect(screen.queryByRole('button', { name: 'Protokoll beginnen' })).toBeNull();
  });
});

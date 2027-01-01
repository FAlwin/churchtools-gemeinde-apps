// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import type { Ladestand } from '@ui/ct/useLaden';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { einteilungNeu } from './einteilungAnlegen';
import { VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';
import { wahlLesen } from './einteilungGemerkt';
import { EinteilenStart, EinteilungBereich } from './EinteilungBereich';
import { ladeMitglieder } from './mitglieder';
import { einteilungsFelder, type EinteilungsFeld } from './einteilungsFeld';

const WO = { id: VERANSTALTUNG, e: neueEinstellungen('einfach'), schon: [] };

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

// Mitglieder samt Verlauf liest `mitglieder.ts` – dort getestet; hier reicht „niemand hat geantwortet“.
vi.mock('./mitglieder', () => ({
  ladeMitglieder: vi
    .fn()
    .mockResolvedValue({ mitglieder: [], absagen: [], verlaufGekuerzt: false }),
}));

const E = neueEinstellungen('einfach');
let n: ReturnType<typeof nachbau>;
beforeEach(() => {
  sessionStorage.clear();
  n = nachbau();
  n.anschliessen(vi.mocked(V));
  n.ct.mitglieder = [mitglied(1, {}, { vor: 'Mia', nach: 'Berg' })];
});

describe('Welche Einteilungen es gibt', () => {
  it('keine, zwei in der Reihenfolge des Anlegens, in ChurchTools gelöscht → fehlt', async () => {
    expect(await einteilungsFelder(VERANSTALTUNG)).toEqual([]);
    const zimmer = await einteilungNeu(WO, 'Zimmer');
    const ag = await einteilungNeu(WO, 'Arbeitsgruppe');
    expect(await einteilungsFelder(VERANSTALTUNG)).toEqual([
      { feld: zimmer, name: 'Zimmer' },
      { feld: ag, name: 'Arbeitsgruppe' },
    ]);
    n.ct.felder.delete(zimmer);
    expect(await einteilungsFelder(VERANSTALTUNG)).toEqual([{ feld: ag, name: 'Arbeitsgruppe' }]);
  });

  it('nicht mehr lesbar → Fehler, nie „keine“ (sonst finge jemand neu an)', async () => {
    await einteilungNeu(WO, 'Zimmer');
    const wert = JSON.parse(n.ct.werte[0].value) as Record<string, unknown>;
    n.ct.werte[0].value = JSON.stringify({ ...wert, inhalt: 'kaputt' });
    await expect(einteilungsFelder(VERANSTALTUNG)).rejects.toThrow();
  });
});

describe('Bereich „Einteilung“', () => {
  function zeigen(lage: Ladestand<EinteilungsFeld[]>, darf = true) {
    const onEinteilen = vi.fn();
    const onNochmal = vi.fn();
    const r = render(
      <EinteilungBereich
        lage={lage}
        darf={darf}
        onEinteilen={onEinteilen}
        onNeu={onNochmal}
        veranstaltung={VERANSTALTUNG}
        titel="Sommerlager"
        gemeinde={null}
        e={E}
        stichtag="2027-07-01"
        onGespeichert={() => {}}
      />,
    );
    return { ...r, onEinteilen, onNochmal };
  }

  it('noch keine: sagt es; anfangen kann nur, wer einrichten darf', () => {
    const { onEinteilen } = zeigen({ art: 'fertig', daten: [] });
    expect(screen.getByText(/noch keine Einteilung/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Einteilen …' }));
    expect(onEinteilen).toHaveBeenCalledTimes(1);
  });

  it('noch keine, ohne Recht: kein Knopf', () => {
    zeigen({ art: 'fertig', daten: [] }, false);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('Laden scheitert: „Erneut versuchen“', () => {
    const { onNochmal } = zeigen({
      art: 'fehler',
      fehler: { text: 'Geht gerade nicht.', nochmal: true },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(onNochmal).toHaveBeenCalledTimes(1);
  });

  it('mit Feld: die Einteilung', async () => {
    n.ct.feld(50, 'Zimmer', 'select', ['Rot']);
    zeigen({ art: 'fertig', daten: [{ feld: 50, name: 'Zimmer' }] });
    expect(await screen.findByRole('heading', { name: 'Zimmer' })).toBeTruthy();
    // Nur eine: eine einfache Überschrift, nichts zum Umschalten.
    expect(screen.queryByRole('button', { name: /wählen/ })).toBeNull();
  });

  describe('mehrere', () => {
    const ZWEI: Ladestand<EinteilungsFeld[]> = {
      art: 'fertig',
      daten: [
        { feld: 50, name: 'Zimmer' },
        { feld: 51, name: 'Workshop' },
      ],
    };
    beforeEach(() => {
      n.ct.feld(50, 'Zimmer', 'select', ['Rot']);
      n.ct.feld(51, 'Workshop', 'select', ['Gitarre']);
    });
    const wechseln = async (von: string, zu: string) => {
      fireEvent.click(await screen.findByRole('button', { name: `Einteilung wählen: ${von}` }));
      fireEvent.click(screen.getByRole('option', { name: zu }));
    };

    it('der Titel schaltet um; nach dem Neuladen des Tabs steht man wieder dort', async () => {
      const { unmount } = zeigen(ZWEI);
      expect(await screen.findByRole('button', { name: /^Rot/ })).toBeTruthy();
      await wechseln('Zimmer', 'Workshop');
      expect(await screen.findByRole('button', { name: /^Gitarre/ })).toBeTruthy();
      expect(screen.queryByRole('button', { name: /^Rot/ })).toBeNull();
      unmount();
      zeigen(ZWEI);
      expect(await screen.findByRole('button', { name: /^Gitarre/ })).toBeTruthy();
    });

    it('die gemerkte gibt es nicht mehr: die erste', async () => {
      sessionStorage.setItem(`anmeldungen:einteilung-offen:${VERANSTALTUNG}`, '99');
      zeigen(ZWEI);
      expect(await screen.findByRole('button', { name: /^Rot/ })).toBeTruthy();
    });

    it('etwas offen: erst fragen; „Hier bleiben“ bleibt, „Verwerfen“ wechselt', async () => {
      zeigen(ZWEI);
      fireEvent.click(await screen.findByRole('button', { name: /Mia Berg/ }));
      fireEvent.click(screen.getByRole('button', { name: /^Rot/ }));
      await wechseln('Zimmer', 'Workshop');
      fireEvent.click(screen.getByRole('button', { name: 'Hier bleiben' }));
      expect(screen.getByRole('button', { name: /^Rot.*Mia/ })).toBeTruthy();
      await wechseln('Zimmer', 'Workshop');
      const fenster = screen.getByRole('alertdialog');
      fireEvent.click(within(fenster).getByRole('button', { name: 'Verwerfen' }));
      expect(await screen.findByRole('button', { name: /^Gitarre/ })).toBeTruthy();
      expect(n.ct.mitglieder[0].fields).toEqual([]);
    });

    it('während gespeichert wird, lässt sich nicht umschalten', async () => {
      zeigen(ZWEI);
      fireEvent.click(await screen.findByRole('button', { name: /Mia Berg/ }));
      fireEvent.click(screen.getByRole('button', { name: /^Rot/ }));
      const umschalter = () => screen.queryByRole('button', { name: /^Einteilung wählen/ });
      expect(umschalter()).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
      expect(umschalter()).toBeNull();
      await screen.findByText('Gespeichert.');
      expect(umschalter()).toBeTruthy();
    });

    it('„Weitere Einteilung …“: bietet nur freie Felder an, danach steht man in der neuen', async () => {
      n.ct.feld(52, 'Essen', 'select', ['Früh', 'Spät']);
      vi.mocked(ladeMitglieder).mockResolvedValueOnce({
        mitglieder: [],
        absagen: [],
        verlaufGekuerzt: false,
        felder: n.ct.felder,
      });
      const { onNochmal } = zeigen(ZWEI);
      await screen.findByRole('button', { name: /^Rot/ });
      fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Weitere Einteilung …' }));
      expect(await screen.findByRole('dialog', { name: 'Weitere Einteilung' })).toBeTruthy();
      fireEvent.click(await screen.findByRole('button', { name: 'Feld übernehmen' }));
      expect(screen.getAllByRole('radio')).toHaveLength(1);
      expect(screen.getByRole('radio', { name: /Essen/ })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }));
      await waitFor(() => expect(onNochmal).toHaveBeenCalledTimes(1));
      expect(wahlLesen(VERANSTALTUNG)).toBe(52);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('ohne das Recht einzurichten: keine weitere', async () => {
      zeigen(ZWEI, false);
      await screen.findByRole('button', { name: /^Rot/ });
      fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
      expect(screen.getByRole('menuitem', { name: 'Drucken …' })).toBeTruthy();
      expect(screen.queryByRole('menuitem', { name: 'Weitere Einteilung …' })).toBeNull();
    });
  });
});

describe('Fenster „Einteilen“ öffnen', () => {
  it('Laden scheitert: Meldung im Fenster, danach geht es', async () => {
    n.ct.vor = () => {
      throw new ApiError(502, 'x');
    };
    render(<EinteilenStart id={VERANSTALTUNG} e={E} onClose={() => {}} onFertig={() => {}} />);
    const nochmal = await screen.findByRole('button', { name: 'Erneut versuchen' });
    n.ct.vor = null;
    fireEvent.click(nochmal);
    expect(await screen.findByText('Wie heißt die Einteilung?')).toBeTruthy();
  });
});

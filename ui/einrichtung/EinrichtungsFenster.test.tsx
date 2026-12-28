// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { Befund, Punkt, PunktStand } from '@shared/ct/einrichtung';
import { GruppenartFehler } from '@shared/ct/gruppenart';
import { EinrichtungsFenster, type AssistentSchritt } from './EinrichtungsFenster';
import { einrichtungsMeldung } from './meldung';

const ABLAGE = { kuerzel: 'daten', name: 'App: Daten', beschreibung: 'Was die App speichert.' };
const PUNKTE: Punkt[] = [
  { art: 'ablage', id: 'a', titel: 'Ablage', kategorie: ABLAGE },
  {
    art: 'rechte',
    id: 'r',
    titel: 'Rechte für Mitglieder',
    ziel: { art: 'status', id: 1 },
    rechte: [{ recht: 'modulSehen', kategorie: null }],
  },
  {
    art: 'rechte',
    id: 'u',
    titel: 'Rechte für Gäste',
    ziel: { art: 'status', id: 2 },
    rechte: [{ recht: 'modulSehen', kategorie: null }],
  },
];
const FEHLT: PunktStand = { art: 'fehlt', rechte: [{ recht: 'modulSehen', kategorie: null }] };
const befunde = (staende: PunktStand[]) => async (): Promise<Befund[]> =>
  staende.map((stand, i) => ({ punkt: PUNKTE[i], stand }));
const warten = () => act(async () => {});

function zeigen({
  schritte = [] as AssistentSchritt[],
  pruefen = befunde([FEHLT, FEHLT, { art: 'nichtPruefbar' }]),
  ausfuehren = vi.fn<Parameters<typeof EinrichtungsFenster>[0]['ausfuehren']>(async () => {}),
} = {}) {
  const onSchliessen = vi.fn();
  const onFertig = vi.fn();
  render(
    <EinrichtungsFenster
      titel="Einrichten"
      fertigTitel="Alles startklar"
      fertigKnopf="Los"
      schritte={schritte}
      punkte={PUNKTE}
      ablagen={[ABLAGE]}
      pruefen={pruefen}
      ausfuehren={ausfuehren}
      meldung={einrichtungsMeldung}
      onSchliessen={onSchliessen}
      onFertig={onFertig}
    />,
  );
  return { ausfuehren, onSchliessen, onFertig };
}

describe('EinrichtungsFenster', () => {
  it('Fragen: „Weiter“ erst, wenn die Antwort da ist, dann die Vorschau', async () => {
    zeigen({
      schritte: [{ titel: 'Frage eins', text: 'Text', inhalt: null, bereit: false }],
    });
    expect(screen.getByText('Schritt 1 von 2')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Weiter' }).disabled).toBe(true);
  });

  it('Vor und zurück: die Vorschau wird neu geprüft', async () => {
    const pruefen = vi.fn(befunde([FEHLT]));
    zeigen({
      pruefen,
      schritte: [{ titel: 'Frage eins', text: 'Text', inhalt: null, bereit: true }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    await warten();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    await warten();
    expect(pruefen).toHaveBeenCalledTimes(2);
  });

  it('Vorschau: Ablage gesperrt, Abgewähltes geht nach `abgewaehlt`, „nicht prüfbar“ wird nie ausgeführt', async () => {
    const { ausfuehren } = zeigen();
    await warten();
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /Ablage/ }).disabled).toBe(true);
    expect(screen.queryByRole('checkbox', { name: /Gäste/ })).toBeNull();
    expect(screen.getByText(/Ließ sich nicht prüfen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mehr zu Rechte für Mitglieder' }));
    expect(screen.getByText('Erweiterung sehen')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Weniger zu Rechte für Mitglieder' })).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: /Mitglieder/ }));
    fireEvent.click(screen.getByRole('button', { name: '1 Punkt einrichten' }));
    await warten();
    const [punkte, abgewaehlt] = ausfuehren.mock.calls[0];
    expect(punkte.map((p) => p.id)).toEqual(['a']);
    expect(abgewaehlt).toEqual(['r']);
  });

  it('blieb etwas Ungeprüftes liegen: nie „startklar“, sondern „Noch nicht fertig“ und „Erneut prüfen“', async () => {
    const pruefen = vi
      .fn(befunde([{ art: 'ok' }, { art: 'ok' }, { art: 'ok' }]))
      .mockImplementationOnce(befunde([FEHLT, FEHLT, { art: 'nichtPruefbar' }]));
    const { ausfuehren } = zeigen({ pruefen });
    await warten();
    fireEvent.click(screen.getByRole('button', { name: '2 Punkte einrichten' }));
    await warten();
    expect(ausfuehren.mock.calls[0][3]).toBe(false);
    expect(screen.queryByText('Alles startklar')).toBeNull();
    expect(screen.getByText('Noch nicht fertig')).toBeTruthy();
    expect(screen.getByText('Rechte für Gäste')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Erneut prüfen' }));
    await warten();
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    await warten();
    expect(ausfuehren.mock.calls[1][3]).toBe(true);
    expect(screen.getByText('Alles startklar')).toBeTruthy();
  });

  it('„Erneut prüfen“ schon in der Vorschau, wenn etwas nicht prüfbar war', async () => {
    const pruefen = vi.fn(befunde([{ art: 'ok' }, { art: 'ok' }, { art: 'nichtPruefbar' }]));
    zeigen({ pruefen });
    await warten();
    fireEvent.click(screen.getByRole('button', { name: 'Erneut prüfen' }));
    await warten();
    expect(pruefen).toHaveBeenCalledTimes(2);
  });

  it('nur Ungeprüftes: kein „Fertig“ und kein „Nichts zu ändern“', async () => {
    zeigen({ pruefen: befunde([{ art: 'ok' }, { art: 'ok' }, { art: 'nichtPruefbar' }]) });
    await warten();
    expect(screen.getByText('Das ließ sich nicht prüfen')).toBeTruthy();
    expect(screen.queryByText('Nichts zu ändern')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fertig' })).toBeNull();
    expect(screen.queryByText(/die du nicht sehen darfst/)).toBeNull();
  });

  it('versteckte Ablagen: sagt, woran es liegt und welche Rechte helfen', async () => {
    zeigen({
      pruefen: befunde([{ art: 'nichtPruefbar', versteckt: true }, { art: 'nichtPruefbar' }]),
    });
    await warten();
    expect(screen.getByText(/die du nicht sehen darfst.*„Kategorien sehen“/s)).toBeTruthy();
  });

  it('Weggelassenes startet abgewählt; ohne Häkchen heißt der Knopf „Fertig“ und speichert trotzdem', async () => {
    const { ausfuehren } = zeigen({ pruefen: befunde([{ art: 'ok' }, { art: 'weggelassen' }]) });
    await warten();
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /Mitglieder/ }).checked).toBe(
      false,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fertig' }));
    await warten();
    expect(ausfuehren.mock.calls[0][0]).toEqual([]);
    expect(ausfuehren.mock.calls[0][1]).toEqual(['r']);
  });

  it('nichts zu ändern: „Alles ist schon eingerichtet.“', async () => {
    zeigen({ pruefen: befunde([{ art: 'ok' }, { art: 'ok' }]) });
    await warten();
    expect(screen.getByText('Alles ist schon eingerichtet.')).toBeTruthy();
    expect(screen.getByText('Nichts zu ändern')).toBeTruthy();
    expect(screen.queryByText('Das ändert sich in ChurchTools')).toBeNull();
  });

  it('Schließen in der Vorschau schreibt nichts', async () => {
    const { ausfuehren, onSchliessen } = zeigen();
    await warten();
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(onSchliessen).toHaveBeenCalledWith(false);
    expect(ausfuehren).not.toHaveBeenCalled();
  });

  it('Doppelklick startet nur einmal; währenddessen ist das Schließen gesperrt', async () => {
    let fertig = () => {};
    const ausfuehren = vi.fn(
      () =>
        new Promise<void>((r) => {
          fertig = r;
        }),
    );
    zeigen({ ausfuehren });
    await warten();
    const knopf = screen.getByRole('button', { name: '2 Punkte einrichten' });
    act(() => {
      knopf.click();
      knopf.click();
    });
    expect(ausfuehren).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Fenster schließen' }).disabled,
    ).toBe(true);
    await act(async () => fertig());
  });

  it('Fehler: „Angehalten“ mit Haken am Fertigen; „Erneut versuchen“ mit denselben Punkten', async () => {
    const ausfuehren = vi
      .fn<Parameters<typeof EinrichtungsFenster>[0]['ausfuehren']>(async () => {})
      .mockImplementationOnce(async (_p, _a, onFertig) => {
        onFertig('a');
        throw new GruppenartFehler('nichtUebernommen', 'ChurchTools hat X nicht übernommen.', 'X');
      });
    const { onSchliessen } = zeigen({ ausfuehren });
    await warten();
    fireEvent.click(screen.getByRole('button', { name: '2 Punkte einrichten' }));
    await warten();
    expect(screen.getByText('Angehalten')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('nicht übernommen');
    expect(screen.getByRole('img', { name: 'erledigt' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    await warten();
    expect(ausfuehren.mock.calls[1][0].map((p) => p.id)).toEqual(['a', 'r']);
    fireEvent.click(screen.getByRole('button', { name: 'Fenster schließen' }));
    expect(onSchliessen).toHaveBeenCalledWith(true);
  });
});

describe('EinrichtungsFenster: was die App nur prüfen kann', () => {
  const hand: Punkt = {
    art: 'eigen',
    id: 'h',
    titel: 'Recht „Events“ sehen',
    zeilen: ['Du gibst es in ChurchTools.'],
    vonHand: true,
    link: { text: 'ChurchTools öffnen', adresse: 'https://ct.test/' },
    stimmt: () => Promise.resolve(false),
    tun: () => Promise.resolve(),
  };

  it.each([
    ['fehlt', 'fehlt'],
    ['nichtPruefbar', 'nicht prüfbar'],
  ] as const)(
    '%s: ohne Häkchen, wird nie ausgeführt und hält „startklar“ nicht auf',
    async (art, wort) => {
      const stand: PunktStand = art === 'fehlt' ? { art, rechte: [] } : { art };
      const { ausfuehren } = zeigen({
        pruefen: () =>
          Promise.resolve([
            { punkt: PUNKTE[0], stand: FEHLT },
            { punkt: hand, stand },
          ]),
      });
      await warten();
      expect(screen.getAllByRole('checkbox')).toHaveLength(1);
      expect(screen.getByText('Das bleibt für dich')).toBeTruthy();
      expect(screen.getByText(wort)).toBeTruthy();
      expect(screen.getByRole('link', { name: 'ChurchTools öffnen' }).getAttribute('href')).toBe(
        'https://ct.test/',
      );
      fireEvent.click(screen.getByRole('button', { name: '1 Punkt einrichten' }));
      await warten();
      const [punkte, abgewaehlt, , vollstaendig] = ausfuehren.mock.calls[0];
      expect([punkte.map((p) => p.id), abgewaehlt, vollstaendig]).toEqual([['a'], [], true]);
      expect(screen.getByText('Alles startklar')).toBeTruthy();
      expect(screen.getByText('Recht „Events“ sehen')).toBeTruthy();
    },
  );
});

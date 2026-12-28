// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { Befund, Punkt, PunktStand } from '@shared/ct/einrichtung';
import type { KachelAngabe } from '@shared/ct/einrichtungKacheln';
import { Angehalten } from '@shared/ct/lauf';
import { EinrichtungsFenster } from './EinrichtungsFenster';
import { einrichtungsMeldung } from './meldung';
import { Pruefliste } from './Pruefliste';

/** Zwei Einheiten, Nord und Süd: je eine eigene Rolle, eine geteilte, eine Ablage für alle und ein Punkt von Hand. */
const rolle = (id: string): Punkt => ({
  art: 'rechte',
  id,
  titel: `Rolle ${id}`,
  ziel: { art: 'group_role', id: 1 },
  rechte: [{ recht: 'modulSehen', kategorie: null }],
});
const PUNKTE: Punkt[] = [
  {
    art: 'ablage',
    id: 'gemeinsam',
    titel: 'Ablage Gemeinsam',
    kategorie: { kuerzel: 'g', name: 'G', beschreibung: '' },
  },
  rolle('nord'),
  rolle('sued'),
  rolle('beide'),
  {
    art: 'eigen',
    id: 'hand',
    titel: 'Termine sehen',
    zeilen: ['Nur in ChurchTools'],
    vonHand: true,
    stimmt: () => Promise.resolve(false),
    tun: () => Promise.resolve(),
  },
];
const ZU: Record<string, string[]> = { nord: ['n'], sued: ['s'], beide: ['n', 's'] };
const KACHELN: KachelAngabe = {
  einheit: { eine: 'Region', viele: 'Regionen' },
  liste: [
    { id: 'n', titel: 'Nord' },
    { id: 's', titel: 'Süd' },
  ],
  zu: (id) => ZU[id] ?? [],
  luecken: (b) => (b.stand.art === 'fehlt' ? ['Etwas fehlt'] : []),
  wer: (p) =>
    p.art === 'rechte' ? { kreis: 'x', alle: 'bei allen Rollen', einer: p.titel } : null,
  danach: 'Danach geht alles.',
};
const FEHLT: PunktStand = { art: 'fehlt', rechte: [{ recht: 'modulSehen', kategorie: null }] };
const lage = (anders: Record<string, PunktStand>): Befund[] =>
  PUNKTE.map((punkt) => ({ punkt, stand: anders[punkt.id] ?? { art: 'ok' } }));
const warten = () => act(async () => {});

type Ausfuehren = Parameters<typeof EinrichtungsFenster>[0]['ausfuehren'];
async function fenster(
  anders: Record<string, PunktStand>,
  ausfuehren: Ausfuehren = () => Promise.resolve(),
) {
  const spion = vi.fn(ausfuehren);
  render(
    <EinrichtungsFenster
      titel="Einrichten"
      fertigTitel="Startklar"
      fertigKnopf="Los"
      schritte={[]}
      punkte={PUNKTE}
      ablagen={[]}
      kacheln={KACHELN}
      pruefen={() => Promise.resolve(lage(anders))}
      ausfuehren={spion}
      meldung={einrichtungsMeldung}
      onSchliessen={() => {}}
      onFertig={() => {}}
    />,
  );
  await warten();
  return spion;
}
const haken = (name: RegExp) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const klick = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await warten();
};
const ids = (spion: { mock: { calls: Parameters<Ausfuehren>[] } }) => [
  spion.mock.calls[0][0].map((p) => p.id),
  spion.mock.calls[0][1],
];

describe('Vorschau als Kacheln', () => {
  it('eine Kachel abwählen: ihre Rollen gehen nach `abgewaehlt`, die andere steht auf „1 von 2“', async () => {
    const spion = await fenster({ nord: FEHLT, sued: FEHLT, beide: FEHLT });
    fireEvent.click(haken(/Nord/));
    expect(haken(/Nord/).checked).toBe(false);
    expect(haken(/Süd/).indeterminate).toBe(true);
    expect(screen.getByText('1 von 2 gewählt')).toBeTruthy();
    await klick('1 Region einrichten');
    expect(ids(spion)).toEqual([['sued'], ['nord', 'beide']]);
  });

  it('die geteilte Rolle: steht in beiden, sagt es, und wird nur einmal eingerichtet', async () => {
    const spion = await fenster({ beide: FEHLT });
    await klick('Einzeln ansehen und wählen');
    expect(
      within(screen.getByRole('region', { name: 'Nord' })).getByText(/gilt auch für „Süd“/),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Süd' })).getByText(/gilt auch für „Nord“/),
    ).toBeTruthy();
    await klick('2 Regionen einrichten');
    expect(ids(spion)).toEqual([['beide'], []]);
  });

  it('„bei allen“ steht nur da, wenn es alle betrifft – nicht schon, weil nur Offenes zur Wahl steht', async () => {
    await fenster({ nord: FEHLT });
    expect(screen.getByText('Etwas fehlt, bei Rolle nord.')).toBeTruthy();
    expect(screen.queryByText(/bei allen/)).toBeNull();
  });

  it('nur Entzogenes: keine Kachel, kein „Etwas fehlt“, aber der Satz dazu; zur Wahl steht nur der Rest', async () => {
    const entzogen = [{ recht: 'modulSehen', kategorie: null }] as const;
    const spion = await fenster({ nord: { art: 'fehlt', rechte: [], entzogen }, sued: FEHLT });
    expect(screen.queryByRole('checkbox', { name: /Nord/ })).toBeNull();
    expect(screen.getByText('Etwas fehlt, bei Rolle sued.')).toBeTruthy();
    expect(screen.getByText(/„Erweiterung sehen“ als entzogen/)).toBeTruthy();
    await klick('1 Region einrichten');
    expect(ids(spion)).toEqual([['sued'], []]);
  });

  it('teils entzogen: „Mehr“ nennt nur, was dazukommt; am Ende ist die Region nicht „bereit“', async () => {
    const entzogen = [{ recht: 'datenSehen', kategorie: null }] as const;
    await fenster({ nord: { ...FEHLT, entzogen } });
    await klick('Einzeln ansehen und wählen');
    await klick('Mehr zu Rolle nord');
    const nord = within(screen.getByRole('region', { name: 'Nord' }));
    expect(nord.getByText('Erweiterung sehen')).toBeTruthy();
    expect(nord.queryByText('Daten sehen')).toBeNull();
    expect(screen.getByText(/„Daten sehen“ als entzogen/)).toBeTruthy();
    await klick('1 Region einrichten');
    expect(screen.queryByText('Alle 2 Regionen sind bereit')).toBeNull();
    expect(screen.getByText(/„Daten sehen“ als entzogen/)).toBeTruthy();
  });

  it('nur Gemeinsames fehlt: „Einrichten“ ohne Zahl, die Ablage bleibt gesperrt', async () => {
    const spion = await fenster({ gemeinsam: { art: 'fehlt', rechte: [] } });
    await klick('Einzeln ansehen und wählen');
    expect(haken(/Ablage Gemeinsam/).disabled).toBe(true);
    await klick('Einrichten');
    expect(ids(spion)).toEqual([['gemeinsam'], []]);
  });
});

describe('Durchlauf und Ende', () => {
  it('läuft: Eine Kachel nach der anderen; angehalten dreht sich nichts', async () => {
    let halt = () => {};
    await fenster({ nord: FEHLT, sued: FEHLT }, (_p, _a, fertig) => {
      fertig('nord');
      return new Promise((_, nein) => (halt = () => nein(new Angehalten())));
    });
    await klick('2 Regionen einrichten');
    expect(screen.getByText('1 von 2 Regionen fertig')).toBeTruthy();
    expect(screen.getAllByRole('img', { name: 'erledigt' })).toHaveLength(1);
    expect(screen.getAllByRole('img', { name: 'läuft gerade' })).toHaveLength(1);
    halt();
    await warten();
    expect(screen.getByText('Angehalten')).toBeTruthy();
    expect(screen.queryByRole('img', { name: 'läuft gerade' })).toBeNull();
  });

  it('alles eingerichtet: „Alle 2 Regionen sind bereit“', async () => {
    await fenster({ nord: FEHLT });
    await klick('1 Region einrichten');
    expect(screen.getByText('Alle 2 Regionen sind bereit')).toBeTruthy();
  });

  it('Abgewähltes und was von Hand bleibt, steht am Ende da – ohne „bereit“', async () => {
    await fenster({ nord: FEHLT, sued: FEHLT, hand: FEHLT });
    fireEvent.click(haken(/Süd/));
    await klick('1 Region einrichten');
    expect(screen.queryByText(/sind bereit/)).toBeNull();
    expect(
      within(screen.getByRole('region', { name: 'Das hast du weggelassen' })).getByText(
        'Rolle sued',
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Das bleibt für dich' })).getByText(
        'Termine sehen',
      ),
    ).toBeTruthy();
  });

  it('blieb etwas ungeprüft, fehlen Weggelassenes und Handarbeit auch dort nicht', async () => {
    await fenster({ nord: FEHLT, sued: FEHLT, beide: { art: 'nichtPruefbar' }, hand: FEHLT });
    fireEvent.click(haken(/Süd/));
    await klick('1 Region einrichten');
    expect(screen.getByText('Noch nicht fertig')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Das hast du weggelassen' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Das bleibt für dich' })).toBeTruthy();
  });
});

describe('Prüfliste als Kacheln', () => {
  const liste = (anders: Record<string, PunktStand>) =>
    render(
      <Pruefliste
        abschnitte={[{ id: 'alle', titel: 'Für alle', text: 'Gemeinsames', befunde: lage(anders) }]}
        ablagen={[]}
        kacheln={KACHELN}
        onBeheben={() => {}}
        onNeu={() => {}}
      />,
    );

  it('überall dasselbe: ein Satz, ein Raster, „Beheben“', () => {
    liste({ nord: FEHLT, sued: FEHLT, beide: FEHLT });
    expect(screen.getByText('In allen 2 Regionen fehlt dasselbe')).toBeTruthy();
    expect(screen.getByText('Etwas fehlt, bei allen Rollen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Beheben …' })).toBeTruthy();
  });

  it('einzelne Lücke: die Kachel mit Grund oben, der Rest zusammengefasst; aufgeklappt stehen die Punkte da', () => {
    liste({ nord: FEHLT });
    expect(screen.getByRole('button', { name: /1 Region ist bereit/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Nord/ }));
    expect(
      within(screen.getByRole('region', { name: 'Nord' })).getByText('Rolle beide'),
    ).toBeTruthy();
  });

  it('„nicht prüfbar“: eigenes Zeichen, kein „fehlt“, kein „Beheben“', () => {
    liste({ nord: { art: 'nichtPruefbar' } });
    expect(screen.getByText(/Ob hier etwas fehlt, ist offen/)).toBeTruthy();
    expect(screen.getAllByRole('img', { name: 'nicht prüfbar' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Beheben …' })).toBeNull();
    expect(screen.queryByText(/bereit$/)).not.toBeNull();
    expect(screen.queryByText(/Alle 2/)).toBeNull();
  });

  it('Gemeinsames steht unter „Für alle“, nie in einer Kachel; ist es in Ordnung, genügt eine Zeile', () => {
    const { unmount } = liste({ hand: FEHLT });
    expect(
      within(screen.getByRole('region', { name: 'Für alle' })).getByText('Termine sehen'),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Für alle' })).queryByText(/^Rolle/),
    ).toBeNull();
    unmount();
    liste({});
    expect(screen.queryByText('Termine sehen')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Für alle/ }));
    expect(screen.getByText('Termine sehen')).toBeTruthy();
  });
});

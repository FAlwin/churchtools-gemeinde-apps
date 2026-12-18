// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { RohKandidat } from '@shared/dienstplan/werKann';
import { zielEinsaetzeAus } from '@shared/dienstplan/zauberRegeln';
import { ZauberstabFach, type ZauberZeile } from './ZauberstabFach';
import { ladeWerKann } from './ladeWerKann';
import { planVon, quelleMit, regelStand, ROH_QUARTAL } from './zielLage.testutil';

vi.mock('./ladeWerKann', () => ({ ladeWerKann: vi.fn(), vergissWerKann: vi.fn() }));
const laden = vi.mocked(ladeWerKann);
afterEach(() => {
  cleanup();
  laden.mockReset();
});

const k = (id: number, name: string, score = 0): RohKandidat => ({
  person: { domainIdentifier: String(id), title: name },
  score,
});
// Anna (5) hat im Quartal drei Diensttage, Ben (8) einen, Carla (11) keinen – gezählt aus dem Plan, nicht von Hand geschrieben.
const BASIS = zielEinsaetzeAus(planVon(ROH_QUARTAL), 3, () => null, '2026-10-01');
const ANNA = k(5, 'Anna');
const BEN = k(8, 'Ben', -5);
const CARLA = k(11, 'Carla', -10);

const ZEILE: ZauberZeile = {
  schluessel: '50|6|1',
  terminId: 50,
  serviceId: 6,
  tag: '2026-12-06',
  schonDa: [],
  dienst: 'Ton',
  nr: 1,
  von: 1,
  kopf: 'So, 06.12. · Gottesdienst · 10:00 Uhr',
  terminName: 'Gottesdienst',
  monatName: 'Dezember',
  index: 1,
  gruppeId: 3,
  gesehen: { art: 'frei' },
  stift: false,
};

function zeige(ziel?: Parameters<typeof ZauberstabFach>[0]['ziel'], zeilen = [ZEILE]) {
  render(
    <ZauberstabFach
      titel="Automatische Planung · Technik"
      unter="So, 06.12."
      zeilen={zeilen}
      eingeplant={[]}
      mitEntwurf={0}
      uebernehmen={() => Promise.resolve()}
      onClose={() => {}}
      gruppe={{ id: 3, name: 'Technik' }}
      ziel={ziel}
    />,
  );
}
const auswahl = () => screen.getByRole<HTMLSelectElement>('combobox');
const gewaehlt = () => auswahl().selectedOptions[0].textContent;

describe('Zauberstab-Fenster mit Ziel je Person (Z1-1)', () => {
  it('Band: die Regel der Gruppe in einem Satz, mit dem Zeitraum des Termins', async () => {
    laden.mockResolvedValue([BEN]);
    zeige(quelleMit({ basis: BASIS }));
    await screen.findByText('1 Vorschlag');
    expect(
      screen.getByText('Eigene Regeln: Wie oft 1–2 Diensttage je Quartal (Okt–Dez)'),
    ).toBeTruthy();
  });

  it('ausgeschlossen: wer den Höchstwert erreicht hat, steht unter „Passt eher nicht“ mit Text, ein anderer wird vorgeschlagen', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ basis: BASIS }));
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Ben/);
    expect(
      screen.getByRole('option', { name: 'Anna – schon 3 Diensttage Okt–Dez (höchstens 2)' }),
    ).toBeTruthy();
  });

  it('Höchstwert 0: „laut „Wie oft je Person“ nie vorschlagen“; „je Dienst“ heißt „Dienste“', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    const nie = regelStand({ personen: { '5': [null, 0] } }).inhalt.ziel;
    zeige(quelleMit({ regel: { art: 'an', regel: nie }, basis: BASIS }));
    await screen.findByText('1 Vorschlag');
    expect(
      screen.getByRole('option', { name: 'Anna – laut „Wie oft je Person“ nie vorschlagen' }),
    ).toBeTruthy();
    cleanup();
    const dienste = regelStand({ zaehlen: 'dienst', max: 3 }).inhalt.ziel;
    zeige(quelleMit({ regel: { art: 'an', regel: dienste }, basis: BASIS }));
    await screen.findByText('1 Vorschlag');
    expect(
      screen.getByRole('option', { name: 'Anna – schon 3 Dienste Okt–Dez (höchstens 3)' }),
    ).toBeTruthy();
  });

  it('Vorrücken: wer unter dem Mindestwert liegt, wird vor dem besseren Punktestand vorgeschlagen – „noch 1 bis zum Mindestwert“', async () => {
    // Anna (Punkte 0) hat einen Einsatz (im Ziel), Carla (-10) keinen: ohne Regel gewinnt Anna, mit Regel Carla.
    const eins = BASIS.filter((e) => e.personId === 8);
    laden.mockResolvedValue([k(8, 'Ben', 0), CARLA]);
    zeige(quelleMit({ basis: eins }));
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Carla/);
    expect(
      screen.getByRole('option', { name: /Carla.*noch 1 bis zum Mindestwert \(0\/1 Okt–Dez\)/ }),
    ).toBeTruthy();
    cleanup();
    laden.mockResolvedValue([k(8, 'Ben', 0), CARLA]);
    zeige(undefined);
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Ben/);
  });

  it('Regeln nicht lesbar: rechnet ohne eigene Regeln und sagt es', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ regel: { art: 'fehler' } }));
    await screen.findByText('1 Vorschlag');
    expect(
      screen.getByText(
        'Regeln der Gruppe nicht lesbar – der Zauberstab rechnet gerade ohne eigene Regeln, wie in ChurchTools.',
      ),
    ).toBeTruthy();
    expect(gewaehlt()).toMatch(/^Anna/);
  });

  it('Block nicht vollständig geladen: das Ziel greift nicht (Anna bleibt wählbar) und das Fenster sagt es', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ basis: BASIS, vollstaendig: false }));
    await screen.findByText('1 Vorschlag');
    expect(gewaehlt()).toMatch(/^Anna/);
    expect(
      screen.getByText(
        'Einsätze Okt–Dez nicht vollständig geladen – „Wie oft je Person“ greift gerade nicht.',
      ),
    ).toBeTruthy();
  });

  it('ohne Regel oder ohne Quelle: kein Band, alles wie vorher', async () => {
    laden.mockResolvedValue([ANNA, BEN]);
    zeige(quelleMit({ regel: { art: 'aus' } }));
    await screen.findByText('1 Vorschlag');
    expect(screen.queryByText(/Eigene Regeln/)).toBeNull();
    expect(gewaehlt()).toMatch(/^Anna/);
    cleanup();
    zeige(undefined);
    await screen.findByText('1 Vorschlag');
    expect(screen.queryByText(/Eigene Regeln|Regeln der Gruppe/)).toBeNull();
  });

  it('die Wahl eines Platzes zählt für die anderen mit: Ben ist nach dem ersten Platz am Höchstwert, nimmt man ihn dort heraus, ist er am zweiten wieder frei', async () => {
    // Ben hat 1 Einsatz im Block, Höchstwert 2: Platz 1 (06.12.) macht 2 – am zweiten Platz (13.12.) wäre er bei 3.
    laden.mockResolvedValue([k(8, 'Ben', 5), CARLA]);
    const zweite: ZauberZeile = {
      ...ZEILE,
      schluessel: '51|6|1',
      terminId: 51,
      tag: '2026-12-13',
      kopf: 'So, 13.12. · Gottesdienst · 10:00 Uhr',
      terminName: 'Gottesdienst',
    };
    const regel = regelStand({ min: 0, max: 2 }).inhalt.ziel;
    zeige(
      quelleMit({ regel: { art: 'an', regel }, basis: BASIS.filter((e) => e.personId === 8) }),
      [ZEILE, zweite],
    );
    await screen.findByText('2 Vorschläge');
    const [a, b] = screen.getAllByRole<HTMLSelectElement>('combobox');
    expect(a.selectedOptions[0].textContent).toMatch(/^Ben/);
    expect(b.selectedOptions[0].textContent).toMatch(/^Carla/);
    expect(
      within(b).getByRole('option', { name: /^Ben – schon 2 Diensttage Okt–Dez/ }),
    ).toBeTruthy();
    fireEvent.change(a, { target: { value: '11' } });
    expect(within(b).queryByRole('option', { name: /^Ben – schon/ })).toBeNull();
  });

  const ZWEITE: ZauberZeile = {
    ...ZEILE,
    schluessel: '51|6|1',
    terminId: 51,
    tag: '2026-12-13',
    kopf: 'So, 13.12. · Gottesdienst · 10:00 Uhr',
    terminName: 'Gottesdienst',
  };

  it('„Neu vorschlagen“ rechnet mit dem Ziel: nach der Handwahl rückt wieder auf, wer unter dem Mindestwert liegt', async () => {
    // Ben (Punkte 0) hat einen Einsatz, Carla (-10) keinen. Erst Platz 1 = Carla (unter), Platz 2 = Ben; wählt man von Hand Ben
    // für Platz 1, ist Ben bei 2 – „Neu vorschlagen“ gibt Platz 2 an Carla, die noch unter dem Mindestwert liegt.
    // Carla steht bei -30: Ohne Ziel wäre Ben am zweiten Platz trotz Abstands-Abzug (-13) noch vor ihr.
    laden.mockResolvedValue([k(8, 'Ben', 0), k(11, 'Carla', -30)]);
    const regel = regelStand({ min: 1, max: 3 }).inhalt.ziel;
    zeige(
      quelleMit({ regel: { art: 'an', regel }, basis: BASIS.filter((e) => e.personId === 8) }),
      [ZEILE, ZWEITE],
    );
    await screen.findByText('2 Vorschläge');
    const [a, b] = screen.getAllByRole<HTMLSelectElement>('combobox');
    expect(a.selectedOptions[0].textContent).toMatch(/^Carla/);
    expect(b.selectedOptions[0].textContent).toMatch(/^Ben/);
    fireEvent.change(a, { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Neu vorschlagen' }));
    expect(b.selectedOptions[0].textContent).toMatch(/^Carla/);
  });

  it('ein Platz zählt einmal – auch wenn ihn der Plan schon mit derselben Person zeigt (Ort der Plätze)', async () => {
    // Im frisch geladenen Block sitzt Ben schon an Platz 2 (Ort 51|6|1). Wählt man ihn dort von Hand, zählt dieser Platz für
    // Platz 1 nicht doppelt (Höchstwert 2 je Dienst): Ben bleibt für Platz 1 „Passt“.
    laden.mockResolvedValue([k(8, 'Ben', 5), CARLA]);
    const regel = regelStand({ min: 0, max: 2, zaehlen: 'dienst' }).inhalt.ziel;
    const eins = [{ personId: 8, tag: '2026-12-13', ort: ZWEITE.schluessel }];
    zeige(quelleMit({ regel: { art: 'an', regel }, basis: eins }), [ZEILE, ZWEITE]);
    await screen.findByText('2 Vorschläge');
    const [a, b] = screen.getAllByRole<HTMLSelectElement>('combobox');
    expect(a.selectedOptions[0].textContent).toMatch(/^Ben \(/);
    fireEvent.change(b, { target: { value: '8' } });
    expect(a.selectedOptions[0].textContent).toMatch(/^Ben \(/);
  });
});

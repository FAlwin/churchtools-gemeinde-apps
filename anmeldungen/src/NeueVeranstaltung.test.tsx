// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import {
  vorlageAusWert,
  vorlageWert,
  type GespeicherteVorlage,
} from '@shared/anmeldung/vorlagenAblage';
import * as E from './einrichten';
import * as VA from './vorlagenAblage';
import { NeueVeranstaltung } from './NeueVeranstaltung';

/**
 * Das Fenster „Neue Veranstaltung“ (A5, Entwurf v4 ④): Leer beginnen → eure Vorlagen ODER Vorschläge zum Start → Oder
 * wie eine frühere. Die Ablage der Vorlagen selbst: `shared/anmeldung/vorlagenAblage.test.ts`.
 */
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  legeVeranstaltungAn: vi.fn(),
  kopiereVeranstaltung: vi.fn(),
  veranstaltungenVon: vi.fn(),
}));
vi.mock('./formularFelder', () => ({ felderAnlegen: vi.fn().mockResolvedValue(undefined) }));
vi.mock('./vorlagenAblage', () => ({
  eigeneVorlagen: vi.fn(),
  vorlagenEinrichtenWennAdmin: vi.fn().mockResolvedValue(undefined),
}));
const e = vi.mocked(E);
const va = vi.mocked(VA);

const TEAMS = [{ id: 7, name: 'Technik', leitung: false }];

/** Eine gespeicherte Vorlage – mit den echten Erzeugern (`vorlageWert` → `vorlageAusWert`), nicht von Hand. */
function vorlage(
  wertId: number,
  name: string,
  gruppe: string,
  wer: 'einfach' | 'freizeit' | 'leer',
) {
  const v = vorlageAusWert({
    id: wertId,
    dataCategoryId: 1,
    value: vorlageWert({
      name,
      gruppe,
      heute: '2026-12-01',
      einstellungen: neueEinstellungen(wer),
    }),
  });
  return v as GespeicherteVorlage;
}

const oeffnen = () =>
  render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={() => {}} onClose={() => {}} />);
const auswahl = () => screen.getByRole('group', { name: 'Womit beginnen?' });
/** Die Reihenfolge der Dinge im Auswahlfeld – Stellen im Text, damit sie ohne Klassennamen prüfbar ist. */
const stellen = (...teile: string[]) => {
  const text = auswahl().textContent ?? '';
  return teile.map((t) => text.indexOf(t));
};
const aufsteigend = (zahlen: number[]) =>
  zahlen.every((z, i) => z >= 0 && (i === 0 || z > zahlen[i - 1]));

beforeEach(() => {
  // Einmal-Antworten (`mockResolvedValueOnce`) überleben `restoreMocks` nicht zuverlässig – sonst hängen Tests an der Reihenfolge.
  va.eigeneVorlagen.mockReset();
  e.veranstaltungenVon.mockResolvedValue([]);
});

describe('Womit beginnen? – ohne eigene Vorlagen', () => {
  beforeEach(() => {
    va.eigeneVorlagen.mockResolvedValue([]);
  });

  it('Reihenfolge: Leer beginnen → Vorschläge zum Start (die drei) mit dem Satz → Oder → Wie eine frühere', async () => {
    oeffnen();
    await screen.findByRole('button', { name: /Einfaches Event/ });
    expect(
      aufsteigend(
        stellen(
          'Leer beginnen',
          'Vorschläge zum Start',
          'Einfaches Event',
          'Kinder-Event',
          'Freizeit',
          'Speichere eine Veranstaltung als Vorlage, dann steht sie hier.',
          'Oder',
          'Wie eine frühere',
        ),
      ),
    ).toBe(true);
    expect(auswahl().textContent).not.toContain('Eure Vorlagen');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('„Leer beginnen“ ist vorgewählt und legt mit Startwerten „leer“ an', async () => {
    e.legeVeranstaltungAn.mockResolvedValue(91);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    await screen.findByRole('button', { name: /Einfaches Event/ });
    expect(screen.getByRole('button', { name: /Leer beginnen/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(
      screen.getByRole('button', { name: /Einfaches Event/ }).getAttribute('aria-pressed'),
    ).toBe('false');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Neu' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(91));
    expect(e.legeVeranstaltungAn).toHaveBeenCalledWith({
      name: 'Neu',
      teamId: 7,
      artId: 5,
      vorlage: 'leer',
    });
  });

  it('ein Vorschlag legt mit seiner Vorlage an', async () => {
    e.legeVeranstaltungAn.mockResolvedValue(92);
    oeffnen();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Freizeit 2027' } });
    fireEvent.click(await screen.findByRole('button', { name: /Freizeit Mehrere Tage/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() =>
      expect(e.legeVeranstaltungAn).toHaveBeenCalledWith(
        expect.objectContaining({ vorlage: 'freizeit' }),
      ),
    );
  });

  it('ein Admin richtet beim Öffnen die Ablage ein – einmal, im Hintergrund', async () => {
    oeffnen();
    await screen.findByRole('button', { name: /Einfaches Event/ });
    expect(va.vorlagenEinrichtenWennAdmin).toHaveBeenCalledTimes(1);
  });
});

describe('Womit beginnen? – mit eigenen Vorlagen', () => {
  const EIGENE = [
    vorlage(11, 'Lobpreisfreizeit', 'Lobpreisteam', 'freizeit'),
    vorlage(12, 'Gemeindeessen', 'Technik', 'einfach'),
  ];
  beforeEach(() => {
    va.eigeneVorlagen.mockResolvedValue(EIGENE);
  });

  it('Reihenfolge: Leer beginnen → Eure Vorlagen (Name + Beschreibung) → Oder → Wie eine frühere; keine Vorschläge, kein Satz', async () => {
    oeffnen();
    await screen.findByRole('button', { name: /Lobpreisfreizeit/ });
    expect(
      aufsteigend(
        stellen(
          'Leer beginnen',
          'Eure Vorlagen',
          'Lobpreisfreizeit',
          'Von Lobpreisteam gespeichert · mehrere Personen',
          'Gemeindeessen',
          'Oder',
          'Wie eine frühere',
        ),
      ),
    ).toBe(true);
    const text = auswahl().textContent ?? '';
    for (const weg of [
      'Vorschläge zum Start',
      'Einfaches Event',
      'Kinder-Event',
      'Speichere eine Veranstaltung als Vorlage',
    ])
      expect(text, weg).not.toContain(weg);
    // Die Beschreibung kommt aus dem Erzeuger, nicht von Hand.
    expect(text).toContain(EIGENE[1].beschreibung);
  });

  it('eine eigene Vorlage anlegen: mit IHREN Startwerten, danach die Spalten', async () => {
    e.legeVeranstaltungAn.mockResolvedValue(93);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Freizeit Sommer' } });
    fireEvent.click(await screen.findByRole('button', { name: /Lobpreisfreizeit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(93));
    expect(e.legeVeranstaltungAn).toHaveBeenCalledWith({
      name: 'Freizeit Sommer',
      teamId: 7,
      artId: 5,
      vorlage: EIGENE[0].einstellungen,
    });
  });

  it('„Wie eine frühere“ bleibt daneben möglich', async () => {
    e.veranstaltungenVon.mockResolvedValue([{ id: 40, name: 'Kindertag 2026' }]);
    e.kopiereVeranstaltung.mockResolvedValue(95);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Kindertag 2027' } });
    await screen.findByRole('button', { name: /Lobpreisfreizeit/ });
    fireEvent.click(screen.getByRole('button', { name: /Wie eine frühere/ }));
    await screen.findByLabelText('Welche?');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(95));
    expect(e.kopiereVeranstaltung).toHaveBeenCalledWith(40, 'Kindertag 2027');
  });
});

describe('Lesefehler der Vorlagen ist nicht „keine Vorlagen“', () => {
  it('Netzfehler: die Vorschläge UND die Meldung mit „Nochmal“; Nochmal lädt neu und zeigt eure Vorlagen', async () => {
    va.eigeneVorlagen.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    va.eigeneVorlagen.mockResolvedValueOnce([vorlage(11, 'Lobpreisfreizeit', 'Team', 'freizeit')]);
    oeffnen();
    const meldung = await screen.findByRole('alert');
    expect(meldung.textContent).toContain('Eure Vorlagen ließen sich gerade nicht laden.');
    // Die Vorschläge stehen trotzdem da – man kann arbeiten.
    expect(screen.getByRole('button', { name: /Einfaches Event/ })).toBeTruthy();
    // Der Satz „dann steht sie hier“ wäre bei einem Fehler irreführend.
    expect(auswahl().textContent).not.toContain('Speichere eine Veranstaltung als Vorlage');
    fireEvent.click(within(meldung).getByRole('button', { name: 'Nochmal' }));
    await screen.findByRole('button', { name: /Lobpreisfreizeit/ });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: /Einfaches Event/ })).toBeNull();
    expect(va.eigeneVorlagen).toHaveBeenCalledTimes(2);
  });

  it('nicht lesbar (kein Recht, Ablage fehlt) kommt als „keine“ an: Vorschläge, keine Meldung', async () => {
    // `eigeneVorlagen` übersetzt „nicht lesbar“ in eine leere Liste (anmeldungen/src/vorlagenAblage.ts).
    va.eigeneVorlagen.mockResolvedValue([]);
    oeffnen();
    await screen.findByRole('button', { name: /Einfaches Event/ });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('solange gelesen wird: „Wird geladen …“ statt Vorschläge, die gleich wieder verschwinden', async () => {
    let fertig: (v: GespeicherteVorlage[]) => void = () => {};
    va.eigeneVorlagen.mockReturnValue(new Promise((r) => (fertig = r)));
    oeffnen();
    expect(auswahl().textContent).toContain('Wird geladen …');
    expect(screen.queryByRole('button', { name: /Einfaches Event/ })).toBeNull();
    fertig([]);
    await screen.findByRole('button', { name: /Einfaches Event/ });
  });
});

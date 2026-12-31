// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import {
  vorlageAusWert,
  vorlageWert,
  type GespeicherteVorlage,
} from '@shared/anmeldung/vorlagenAblage';
import * as E from './einrichten';
import * as VA from './vorlagenAblage';
import { NeueVeranstaltung } from './NeueVeranstaltung';
import { felderAnlegen } from './formularFelder';
import { anfrageRegelKopieren, setzeAnfrageRegel } from './anfrageRegel';
import type { VorlagenPlaetze } from '@shared/anmeldung/vorlagenAblage';

/**
 * Das Fenster „Neue Veranstaltung“ (A5, Entwurf v4 ④): Leer beginnen → eure Vorlagen ODER Vorschläge zum Start → Oder
 * wie eine frühere. Die Ablage der Vorlagen selbst: `shared/anmeldung/vorlagenAblage.test.ts`.
 */
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  legeVeranstaltungAn: vi.fn(),
  kopiereVeranstaltung: vi.fn(),
  veranstaltungenVon: vi.fn(),
  plaetzeUebernehmen: vi.fn(),
}));
vi.mock('./anfrageRegel', () => ({
  anfrageRegelKopieren: vi.fn().mockResolvedValue(undefined),
  setzeAnfrageRegel: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('./formularFelder', () => ({ felderAnlegen: vi.fn().mockResolvedValue(undefined) }));
vi.mock('./vorlagenAblage', () => ({
  eigeneVorlagen: vi.fn(),
  entfernenRechte: vi.fn(),
  entferneVorlage: vi.fn(),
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
  von?: number,
  plaetze?: VorlagenPlaetze,
) {
  const v = vorlageAusWert({
    id: wertId,
    dataCategoryId: 1,
    value: vorlageWert({
      name,
      gruppe,
      heute: '2026-12-01',
      einstellungen: neueEinstellungen(wer),
      von,
      plaetze,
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
  va.entfernenRechte.mockReset();
  va.entferneVorlage.mockReset();
  va.entfernenRechte.mockResolvedValue({ ich: 1, admin: false });
  e.veranstaltungenVon.mockResolvedValue([]);
  e.plaetzeUebernehmen.mockReset();
  e.plaetzeUebernehmen.mockResolvedValue(undefined);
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

  it('Plätze und Warteliste der Vorlage (A5c): gesetzt NACH den Spalten, an der neuen Veranstaltung', async () => {
    va.eigeneVorlagen.mockResolvedValue([
      vorlage(11, 'Lobpreisfreizeit', 'Team', 'freizeit', 2, { max: 12, warteliste: true }),
    ]);
    e.legeVeranstaltungAn.mockResolvedValue(93);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Freizeit Sommer' } });
    fireEvent.click(await screen.findByRole('button', { name: /Lobpreisfreizeit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(93));
    expect(e.plaetzeUebernehmen).toHaveBeenCalledTimes(1);
    expect(e.plaetzeUebernehmen).toHaveBeenCalledWith(93, { max: 12, warteliste: true });
    expect(vi.mocked(felderAnlegen).mock.invocationCallOrder[0]).toBeLessThan(
      e.plaetzeUebernehmen.mock.invocationCallOrder[0],
    );
  });

  it('H3: Die Leitung bestätigt jede Anmeldung – kommt aus der Vorlage mit, sonst wird nichts gesetzt', async () => {
    const anlegen = async (plaetze: VorlagenPlaetze) => {
      va.eigeneVorlagen.mockResolvedValue([
        vorlage(11, 'Lobpreisfreizeit', 'Team', 'freizeit', 2, plaetze),
      ]);
      e.legeVeranstaltungAn.mockResolvedValue(93);
      const fertig = vi.fn();
      render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'X' } });
      fireEvent.click(await screen.findByRole('button', { name: /Lobpreisfreizeit/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
      await waitFor(() => expect(fertig).toHaveBeenCalledWith(93));
      cleanup();
    };
    vi.mocked(setzeAnfrageRegel).mockClear();
    await anlegen({ max: 12, warteliste: true });
    expect(setzeAnfrageRegel).not.toHaveBeenCalled();
    const regel = { an: true, haelt: false };
    await anlegen({ max: 12, warteliste: true, anfragen: regel });
    expect(vi.mocked(setzeAnfrageRegel).mock.calls).toEqual([[93, regel]]);
  });

  it('eine alte Vorlage ohne Plätze: nichts wird gesetzt', async () => {
    e.legeVeranstaltungAn.mockResolvedValue(93);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'X' } });
    fireEvent.click(await screen.findByRole('button', { name: /Lobpreisfreizeit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(93));
    expect(e.plaetzeUebernehmen).not.toHaveBeenCalled();
  });

  it('Setzen der Plätze scheitert: Fehler im Fenster, nicht fertig, nichts gelöscht', async () => {
    va.eigeneVorlagen.mockResolvedValue([
      vorlage(11, 'Lobpreisfreizeit', 'Team', 'freizeit', 2, { max: 12, warteliste: true }),
    ]);
    e.legeVeranstaltungAn.mockResolvedValue(93);
    e.plaetzeUebernehmen.mockRejectedValue(
      new E.NichtUebernommen('Zeitraum, Plätze oder Warteliste'),
    );
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'X' } });
    fireEvent.click(await screen.findByRole('button', { name: /Lobpreisfreizeit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Plätze/);
    expect(fertig).not.toHaveBeenCalled();
  });

  it('Vorschlag und „leer“ setzen keine Plätze', async () => {
    va.eigeneVorlagen.mockResolvedValue([]);
    e.legeVeranstaltungAn.mockResolvedValue(93);
    for (const knopf of [/Einfaches Event/, /Leer beginnen/]) {
      const fertig = vi.fn();
      const r = render(
        <NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />,
      );
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'X' } });
      fireEvent.click(await screen.findByRole('button', { name: knopf }));
      fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
      await waitFor(() => expect(fertig).toHaveBeenCalledWith(93));
      r.unmount();
    }
    expect(e.plaetzeUebernehmen).not.toHaveBeenCalled();
  });

  it('„wie eine frühere“ setzt keine Plätze', async () => {
    va.eigeneVorlagen.mockResolvedValue([]);
    e.veranstaltungenVon.mockResolvedValue([{ id: 40, name: 'Kindertag 2026' }]);
    e.kopiereVeranstaltung.mockResolvedValue(95);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'X' } });
    await screen.findByRole('button', { name: /Einfaches Event/ });
    fireEvent.click(screen.getByRole('button', { name: /Wie eine frühere/ }));
    await screen.findByLabelText('Welche?');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(95));
    expect(e.plaetzeUebernehmen).not.toHaveBeenCalled();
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
    // H3: Die Kopie fragt an wie ihre Vorlage.
    expect(anfrageRegelKopieren).toHaveBeenCalledWith(40, 95);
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

describe('Vorlage entfernen (A5b)', () => {
  // Ich bin Person 1: „Eigene“ habe ich gespeichert, „Fremde“ Person 2, „Alte“ ist von vor A5b (ohne Ersteller).
  const eigene = () => vorlage(11, 'Eigene', 'Team', 'freizeit', 1);
  const fremde = () => vorlage(12, 'Fremde', 'Team', 'einfach', 2);
  const alte = () => vorlage(13, 'Alte', 'Team', 'einfach');
  const menue = (name: string) =>
    screen.queryByRole('button', { name: `Mehr zur Vorlage „${name}“` });
  const oeffneMenue = async (name: string) => {
    fireEvent.click(await screen.findByRole('button', { name: `Mehr zur Vorlage „${name}“` }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Entfernen' }));
  };
  const entfernenKnopf = () => screen.getByRole('button', { name: /^(Entfernen|Wird entfernt)/ });
  const nachfrage = () => screen.findByText(/wird für alle Teams entfernt/);

  it('⋯ nur an der eigenen Vorlage; an einer fremden und einer ohne Ersteller nicht', async () => {
    va.eigeneVorlagen.mockResolvedValue([eigene(), fremde(), alte()]);
    oeffnen();
    await screen.findByRole('button', { name: /^Eigene/ });
    expect(menue('Eigene')).toBeTruthy();
    expect(menue('Fremde')).toBeNull();
    expect(menue('Alte')).toBeNull();
  });

  it('mit dem Löschrecht an der Kategorie (Admin) an jeder – auch an der ohne Ersteller', async () => {
    va.entfernenRechte.mockResolvedValue({ ich: 1, admin: true });
    va.eigeneVorlagen.mockResolvedValue([eigene(), fremde(), alte()]);
    oeffnen();
    await screen.findByRole('button', { name: /^Eigene/ });
    await waitFor(() => expect(menue('Fremde')).toBeTruthy());
    expect(menue('Eigene')).toBeTruthy();
    expect(menue('Alte')).toBeTruthy();
  });

  it('ich unbekannt (whoami scheitert) und kein Recht: kein ⋯, nicht einmal bei der, die „von null“ hat', async () => {
    va.entfernenRechte.mockResolvedValue({ ich: null, admin: false });
    va.eigeneVorlagen.mockResolvedValue([eigene(), alte()]);
    oeffnen();
    await screen.findByRole('button', { name: /^Eigene/ });
    expect(menue('Eigene')).toBeNull();
    expect(menue('Alte')).toBeNull();
  });

  it('Rechte nicht zu klären (Fehler): kein ⋯, die Vorlagen bleiben benutzbar', async () => {
    va.entfernenRechte.mockRejectedValue(new TypeError('Failed to fetch'));
    va.eigeneVorlagen.mockResolvedValue([eigene()]);
    oeffnen();
    fireEvent.click(await screen.findByRole('button', { name: /^Eigene/ }));
    expect(menue('Eigene')).toBeNull();
  });

  it('Klick auf ⋯ wählt die Vorlage nicht aus – und legt auch nichts an', async () => {
    va.eigeneVorlagen.mockResolvedValue([eigene(), fremde()]);
    oeffnen();
    fireEvent.click(await screen.findByRole('button', { name: 'Mehr zur Vorlage „Eigene“' }));
    expect(screen.getByRole('button', { name: /Leer beginnen/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: /^Eigene/ }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(e.legeVeranstaltungAn).not.toHaveBeenCalled();
  });

  it('Nachfrage nennt Name und Folgen; Abbrechen entfernt nichts', async () => {
    va.eigeneVorlagen.mockResolvedValue([eigene()]);
    oeffnen();
    await oeffneMenue('Eigene');
    const text = (await nachfrage()).textContent ?? '';
    expect(text).toContain('„Eigene“ wird für alle Teams entfernt.');
    expect(text).toContain('bleiben unverändert');
    expect(screen.getByText('Vorlage entfernen?')).toBeTruthy();
    // Das Fenster darunter hat auch ein „Abbrechen“ – die Nachfrage liegt als letzte darüber.
    fireEvent.click(screen.getAllByRole('button', { name: 'Abbrechen' }).at(-1)!);
    expect(screen.queryByText(/wird für alle Teams entfernt/)).toBeNull();
    expect(va.entferneVorlage).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^Eigene/ })).toBeTruthy();
  });

  it('Entfernen: löscht diese Vorlage, liest NEU (nicht nur herausfiltern) und zeigt, was dort steht', async () => {
    va.eigeneVorlagen.mockResolvedValueOnce([eigene(), fremde()]);
    // Die Neu-Lesung ist die Wahrheit: Sie liefert auch eine, die gar nicht dastand.
    va.eigeneVorlagen.mockResolvedValueOnce([fremde(), vorlage(14, 'Neu dazu', 'Team', 'leer')]);
    va.entferneVorlage.mockResolvedValue(undefined);
    va.entfernenRechte.mockResolvedValue({ ich: 1, admin: true });
    oeffnen();
    await oeffneMenue('Eigene');
    await nachfrage();
    fireEvent.click(entfernenKnopf());
    await screen.findByRole('button', { name: /^Neu dazu/ });
    expect(va.entferneVorlage).toHaveBeenCalledWith(11);
    expect(va.eigeneVorlagen).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: /^Eigene/ })).toBeNull();
    expect(screen.queryByText(/wird für alle Teams entfernt/)).toBeNull();
  });

  it('die letzte entfernt: wieder die Vorschläge zum Start mit dem Satz', async () => {
    va.eigeneVorlagen.mockResolvedValueOnce([eigene()]);
    va.eigeneVorlagen.mockResolvedValueOnce([]);
    va.entferneVorlage.mockResolvedValue(undefined);
    oeffnen();
    await oeffneMenue('Eigene');
    await nachfrage();
    fireEvent.click(entfernenKnopf());
    await screen.findByRole('button', { name: /Einfaches Event/ });
    expect(auswahl().textContent).toContain('Vorschläge zum Start');
    expect(auswahl().textContent).toContain('Speichere eine Veranstaltung als Vorlage');
    expect(auswahl().textContent).not.toContain('Eure Vorlagen');
  });

  it('war die entfernte gewählt, fällt die Auswahl auf „Leer“ – angelegt wird leer', async () => {
    va.eigeneVorlagen.mockResolvedValueOnce([eigene(), fremde()]);
    va.eigeneVorlagen.mockResolvedValueOnce([fremde()]);
    va.entferneVorlage.mockResolvedValue(undefined);
    e.legeVeranstaltungAn.mockResolvedValue(97);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Eigene/ }));
    expect(screen.getByRole('button', { name: /^Eigene/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    await oeffneMenue('Eigene');
    await nachfrage();
    fireEvent.click(entfernenKnopf());
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Eigene/ })).toBeNull());
    expect(screen.getByRole('button', { name: /Leer beginnen/ }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Neu' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(97));
    expect(e.legeVeranstaltungAn).toHaveBeenCalledWith(
      expect.objectContaining({ vorlage: 'leer' }),
    );
  });

  it('Fehler beim Löschen: Meldung in der Nachfrage, Vorlage bleibt, nicht neu gelesen', async () => {
    va.eigeneVorlagen.mockResolvedValue([eigene()]);
    va.entferneVorlage.mockRejectedValue(new TypeError('Failed to fetch'));
    oeffnen();
    await oeffneMenue('Eigene');
    await nachfrage();
    fireEvent.click(entfernenKnopf());
    const meldung = await screen.findByRole('alert');
    expect(meldung.textContent?.length).toBeGreaterThan(0);
    // Die Nachfrage bleibt offen (noch einmal versuchen oder abbrechen), die Liste ist unverändert.
    expect(screen.getByText(/wird für alle Teams entfernt/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Eigene/ })).toBeTruthy();
    expect(va.eigeneVorlagen).toHaveBeenCalledTimes(1);
    // Noch einmal versuchen geht.
    va.entferneVorlage.mockResolvedValue(undefined);
    va.eigeneVorlagen.mockResolvedValue([]);
    fireEvent.click(entfernenKnopf());
    await screen.findByRole('button', { name: /Einfaches Event/ });
  });
});

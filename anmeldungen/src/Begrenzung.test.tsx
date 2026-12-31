// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { grenzLage, type Begrenzung } from '@shared/anmeldung/begrenzung';
import { bescheidMail, nachrueckPlan } from '@shared/anmeldung/bewegung';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { anmeldungenAus } from '@shared/anmeldung/liste';
import { STICHTAG, e as eListe, mitglieder, stand } from '@shared/anmeldung/liste.testdaten';
import { nachpruefungAus } from './nachpruefung';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import {
  aufmerksamkeit,
  veranstaltungAus,
  type Belegung,
  type VeranstaltungRoh,
} from '@shared/anmeldung/uebersicht';
import { ablaufMails } from '@shared/anmeldung/ablaeufe';
import { einstellungenAlsText } from '@shared/anmeldung/formular';
import { handPlatz, type HandLage } from '@shared/anmeldung/vonHand';
import { NachrueckenFrage } from './AnmeldungAktion';
import { AnmeldungFenster } from './Bearbeiten';
import * as BN from './begrenzungNachziehen';
import { Kennzahlen } from './Einstieg';
import { Fuellstand } from './Fuellstand';
import { NachpruefungKarte } from './NachpruefungKarte';
import { PlatzWahl } from './PlatzWahl';
import { usePlatz } from './usePlatz';

/**
 * „Höchstens … Anmeldungen“ (G3) in der Oberfläche: das Fenster „Anmeldung“ und jede Stelle, die sagt, wie voll es ist.
 * Überall gilt: In ChurchTools steht die Sperrzahl – zu sehen ist immer die Grenze des Teams.
 */
vi.mock('./begrenzungNachziehen', () => ({ speichereAnmeldungMitGrenze: vi.fn() }));
vi.mock('./bezahlungSpeichern', () => ({ speichereBezahlung: vi.fn(), schlussPruefen: vi.fn() }));
const speichere = vi.mocked(BN.speichereAnmeldungMitGrenze);
beforeEach(() => {
  speichere.mockReset().mockResolvedValue();
});
afterEach(cleanup);

const B: Begrenzung = { anmeldungen: 20, personen: null };
const mit = (b: Begrenzung = B, wer: OeffentlicheEinstellungen['wer'] = 'familie') => ({
  ...eListe(),
  wer,
  begrenzung: b,
});

describe('Fenster „Anmeldung“', () => {
  const zeigen = (
    begrenzung: Begrenzung | null,
    maxPlaetze: number | null = 40,
    wer: OeffentlicheEinstellungen['wer'] = 'familie',
  ) => {
    const e = neueEinstellungen('einfach');
    render(
      <AnmeldungFenster
        id={91}
        anmeldung={{ ab: null, bis: null, maxPlaetze, warteliste: true }}
        plaetze={{ zeigen: 'immer', knappUnter: 5 }}
        begrenzung={begrenzung}
        wer={wer}
        kontakt=""
        zeitzone="Europe/Berlin"
        loeschDatum={null}
        bezahlung={e.bezahlung}
        anfragen={{ an: false, haelt: false }}
        entwurf={false}
        onClose={() => {}}
        onHalb={() => {}}
        onGespeichert={() => {}}
      />,
    );
  };
  const speichern = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
  const feld = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
  const tippen = (name: string | RegExp, value: string) =>
    fireEvent.change(feld(name), { target: { value } });

  it('nach Personen sieht es aus wie bisher und speichert ohne Begrenzung', async () => {
    zeigen(null);
    expect(feld('Plätze (leer = unbegrenzt)').value).toBe('40');
    expect(screen.queryByLabelText('Höchstens … Anmeldungen')).toBeNull();
    fireEvent.click(speichern());
    await waitFor(() =>
      expect(speichere).toHaveBeenCalledWith(
        91,
        { ab: null, bis: null, maxPlaetze: 40, warteliste: true },
        null,
        expect.any(Function),
      ),
    );
    const aendern = speichere.mock.calls[0][3];
    expect(aendern(neueEinstellungen('einfach')).plaetze).toEqual({
      zeigen: 'immer',
      knappUnter: 5,
    });
  });

  it('nach Anmeldungen: Zahl ist Pflicht, die Personen dürfen leer sein, „freie Plätze zeigen“ ist weg', async () => {
    zeigen(null);
    fireEvent.click(screen.getByRole('button', { name: 'Anmeldungen' }));
    expect(speichern().disabled).toBe(true);
    expect(screen.queryByText('Freie Plätze im Formular zeigen')).toBeNull();
    expect(screen.getByText(/Bis dahin können mehr ankommen/)).toBeTruthy();
    tippen('Höchstens … Anmeldungen', '0');
    expect(speichern().disabled).toBe(true);
    tippen('Höchstens … Anmeldungen', '20');
    tippen(/^Zusätzlich höchstens/, '');
    fireEvent.click(speichern());
    await waitFor(() => expect(speichere).toHaveBeenCalled());
    expect(speichere.mock.calls[0].slice(1, 3)).toEqual([
      { ab: null, bis: null, maxPlaetze: null, warteliste: true },
      { anmeldungen: 20, personen: null },
    ]);
  });

  it('gesperrt geöffnet: zeigt die eigenen Zahlen, nie die Sperrzahl aus ChurchTools', () => {
    zeigen({ anmeldungen: 20, personen: 60 }, 20);
    expect(feld('Höchstens … Anmeldungen').value).toBe('20');
    expect(feld(/^Zusätzlich höchstens/).value).toBe('60');
    cleanup();
    zeigen({ anmeldungen: 20, personen: null }, 20);
    expect(feld(/^Zusätzlich höchstens/).value).toBe('');
  });

  it('meldet sich jeder nur selbst an, gilt die Grenze von Anfang an', () => {
    zeigen(B, 20, 'einzeln');
    expect(screen.getByText(/die Grenze gilt von Anfang an/)).toBeTruthy();
    expect(screen.queryByText(/Bis dahin können mehr ankommen/)).toBeNull();
  });
});

describe('Kennzahlen', () => {
  const kacheln = (
    b: Begrenzung,
    max: number | null,
    roh = mitglieder('AAAAAA', [true, false], 10),
  ) =>
    render(
      <Kennzahlen
        einstellungen={mit(b)}
        zustand={{ art: 'fertig', stand: { ...stand(roh), verlaufGekuerzt: false } }}
        stichtag={STICHTAG}
        maxPlaetze={max}
        anmeldeschluss={null}
        heute="2026-10-19"
        zeitzone="Europe/Berlin"
        onAnsicht={() => {}}
      />,
    );
  const kachel = (titel: string) => screen.getByText(titel).closest('button, div')!;

  it('Anmeldungen von Grenze, Personen darunter; Platz trotz Warteliste', () => {
    kacheln({ anmeldungen: 2, personen: 60 }, 1);
    expect(kachel('Anmeldungen').textContent).toMatch(/1 von 2.*1 Person von 60/);
    expect(kachel('Warteliste').textContent).toMatch(/Platz für 1 Anmeldung – nachrücken lassen/);
  });

  it('überbucht: so viele zu viel, hervorgehoben', () => {
    kacheln({ anmeldungen: 1, personen: null }, 1, [
      ...mitglieder('AAAAAA', [true, true], 10),
      ...mitglieder('BBBBBB', [true], 20),
    ]);
    expect(kachel('Anmeldungen').textContent).toMatch(/2 von 1.*1 zu viel · 3 Personen/);
    expect(kachel('Anmeldungen').className).toMatch(/hervor/);
  });
});

describe('Startseite', () => {
  const v = (belegung: Belegung | null, maxPlaetze: number | null, b: Begrenzung | null = B) => {
    const e = neueEinstellungen('einfach');
    const roh: VeranstaltungRoh = {
      id: 40,
      name: 'Freizeit',
      gruppeId: 9,
      statusId: 1,
      beschreibung: einstellungenAlsText({
        ...e,
        wer: 'familie',
        termin: { beginn: '2027-05-01T10:00', ende: null, ort: '', terminId: null },
        ...(b ? { begrenzung: b } : {}),
      }),
    };
    return veranstaltungAus(
      roh,
      { maxPlaetze, anmeldungAb: '2027-01-01T00:00:00Z', anmeldungBis: null, warteliste: true },
      belegung,
      '2027-02-01',
      new Date('2027-02-01T10:00:00Z'),
    )!;
  };
  const belegt = (anmeldungen: number, aktiv: number, wartend = 0): Belegung => ({
    aktiv,
    wartend,
    unbezahlt: null,
    anmeldungen,
  });

  it('der Füllstand zählt Anmeldungen, nicht Personen gegen die Sperrzahl', () => {
    render(<Fuellstand v={v(belegt(20, 62), 20)} />);
    expect(document.body.textContent).toBe('20 / 20 Anmeldungen');
    cleanup();
    render(<Fuellstand v={v(belegt(20, 62), 80, null)} />);
    expect(document.body.textContent).toBe('62 / 80 angemeldet');
    cleanup();
    render(<Fuellstand v={v(null, null)} />);
    expect(document.body.textContent).toBe('höchstens 20 Anmeldungen');
  });

  it('Stand „voll“ nach Anmeldungen – auch solange in ChurchTools noch nicht gesperrt ist', () => {
    expect(v(belegt(20, 62), null).anmeldung).toBe('voll');
    expect(v(belegt(19, 62), 20).anmeldung).toBe('offen');
  });

  it('Hinweise: zu viele Anmeldungen; nachrücken erst, wenn wieder Platz ist', () => {
    const arten = (x: ReturnType<typeof v>) =>
      aufmerksamkeit([x], [], new Set([9])).map((h) => h.art);
    expect(arten(v(belegt(22, 62), 20))).toEqual(['ueberbucht']);
    expect(arten(v(belegt(20, 62, 3), 20))).toEqual([]);
    const h = aufmerksamkeit([v(belegt(19, 58, 3), 19)], [], new Set([9]));
    expect(h).toEqual([expect.objectContaining({ art: 'nachruecken', frei: 1, wartend: 3 })]);
  });
});

describe('Nachrücken', () => {
  const e = mit({ anmeldungen: 1, personen: null });
  const plan = (roh: ReturnType<typeof mitglieder>, personId: number, anmeldungen: number) => {
    const xs = anmeldungenAus(e, stand(roh), STICHTAG);
    const x = xs.find((y) => y.personen.some((p) => p.personId === personId))!;
    const z = { belegt: 1, wartend: 1, anmeldungen };
    return nachrueckPlan(
      e,
      x,
      personId,
      { belegt: 1, max: 1, wartende: [], grenze: grenzLage(e, z, 1) },
      '2026-10-19',
    );
  };

  it('neue Anmeldung bei voller Zahl: fragt, ob die Grenze steigen soll', () => {
    const p = plan(
      [...mitglieder('AAAAAA', [true], 10), ...mitglieder('BBBBBB', [false], 20)],
      20,
      1,
    );
    expect(p.anheben).toEqual({ anmeldungen: { von: 1, auf: 2 } });
    render(<NachrueckenFrage plan={p} vor="Lena" fehler={null} />);
    expect(screen.getByText('Grenze von 1 auf 2 Anmeldungen anheben?')).toBeTruthy();
    expect(screen.getByText('Anmeldungen').nextSibling?.textContent).toBe('1 von 1 → 2 von 2');
    expect(document.body.textContent).not.toMatch(/Plätze/);
  });

  it('aus einer Anmeldung, die schon einen Platz hat: Die Zahl bleibt, keine Frage', () => {
    const p = plan(mitglieder('AAAAAA', [true, false], 10), 11, 1);
    expect(p.anheben).toBeNull();
    render(<NachrueckenFrage plan={p} vor="Lena" fehler={null} />);
    expect(document.body.textContent).not.toMatch(/ist voll|anheben|Plätze/);
  });
});

describe('Anmelden von Hand', () => {
  const lage = (anmeldungen: number, belegt: number, warteliste = true, max = 20): HandLage => ({
    belegt,
    max,
    wartende: 0,
    warteliste,
    grenze: grenzLage(mit(), { anmeldungen, belegt, wartend: 0 }, max),
  });

  it('die Grenze des Teams entscheidet, nicht die Sperrzahl', () => {
    // 19 Anmeldungen, 58 Personen, in ChurchTools steht noch die alte Sperre: Platz ist da.
    expect(handPlatz(lage(19, 58), false)).toMatchObject({ status: 'active', anheben: null });
    // Umgekehrt: voll, aber in ChurchTools noch offen.
    expect(handPlatz(lage(20, 58, true, 100), false)).toMatchObject({
      status: 'waiting',
      anheben: { anmeldungen: { von: 20, auf: 21 } },
    });
    // Dazu zu einer bestehenden Anmeldung: kein Problem.
    expect(handPlatz(lage(20, 58), false, false)).toMatchObject({ status: 'active' });
  });

  describe('Mitarbeiter ohne das Recht, die Grenze zu ändern', () => {
    const ohne = (l: HandLage): HandLage => ({ ...l, darfAnheben: false });
    const text = (l: HandLage, neu = true) => {
      cleanup();
      const platz = handPlatz(l, true, neu);
      render(<PlatzWahl lage={l} platz={platz} onJa={() => {}} vor="Paul" betrag={null} />);
      return document.body.textContent;
    };

    it('voll: auch mit „Ja“ nur auf die Warteliste, ohne Warteliste gar nicht – und wer anheben kann', () => {
      expect(handPlatz(ohne(lage(20, 58)), true)).toMatchObject({
        status: 'waiting',
        ja: false,
        nurLeitung: 'grenze',
        gesperrt: false,
      });
      expect(handPlatz(ohne(lage(20, 58, false)), true)).toMatchObject({ gesperrt: true });
      expect(text(ohne(lage(20, 58)))).toMatch(
        /Es ist voll \(20 von 20 Anmeldungen\)\. Die Grenze anheben kann nur die Leitung/,
      );
      expect(text(ohne(lage(20, 58, false)))).toMatch(/keine Warteliste\. Darum kann Paul jetzt/);
      expect(screen.queryAllByRole('button')).toEqual([]);
    });

    it('Platz ist da, aber in ChurchTools steht die Sperrzahl: erst Warteliste, dann nachrücken', () => {
      // 19 Anmeldungen mit 58 Personen, Sperrzahl 20 – und „Person dazu“ bei voller Zahl.
      for (const [l, neu] of [
        [lage(19, 58), true],
        [lage(20, 58), false],
      ] as const) {
        expect(handPlatz(ohne(l), true, neu)).toMatchObject({
          status: 'waiting',
          nurLeitung: 'sperre',
          anheben: null,
        });
        expect(text(ohne(l), neu)).toMatch(/Von dort kannst du Paul gleich nachrücken lassen/);
        // Wer einrichten darf, trägt weiter direkt ein.
        expect(handPlatz(l, false, neu)).toMatchObject({ status: 'active', nurLeitung: null });
      }
      expect(handPlatz(ohne(lage(19, 58, false)), true)).toMatchObject({ gesperrt: true });
      expect(text(ohne(lage(19, 58, false)))).toMatch(/nicht dazukommen\. Bitte die Leitung/);
    });

    it('ist in ChurchTools wirklich Platz, geht es direkt', () => {
      expect(handPlatz(ohne(lage(19, 58, true, 100)), false)).toMatchObject({
        status: 'active',
        nurLeitung: null,
      });
    });
  });

  it('das Ja gilt nur für die Frage, die da stand – ändert sich die Lage, wird neu gefragt', () => {
    const { result, rerender } = renderHook((l: HandLage) => usePlatz(l, true), {
      initialProps: lage(20, 58),
    });
    act(() => result.current.onJa(true));
    expect(result.current.platz).toMatchObject({ ja: true, status: 'active' });
    rerender(lage(21, 60));
    expect(result.current.platz).toMatchObject({ ja: false, status: 'waiting' });
  });

  it('die Anzeige nennt Anmeldungen, nie Plätze – und fragt nach der Grenze', () => {
    const zeigen = (l: HandLage) => {
      cleanup();
      render(
        <PlatzWahl lage={l} platz={handPlatz(l, false)} onJa={() => {}} vor="Paul" betrag={null} />,
      );
      return document.body.textContent;
    };
    expect(zeigen(lage(20, 58))).toMatch(/20 von 20 · 58 Personen/);
    expect(zeigen(lage(20, 58))).toMatch(/Grenze von 20 auf 21 Anmeldungen anheben\?/);
    expect(zeigen(lage(20, 58))).toMatch(/Nein, Warteliste.*Paul kommt aufWarteliste 1/);
    expect(zeigen(lage(20, 58, false))).toMatch(/Ohne eine höhere Grenze kann Paul nicht dazu/);
    expect(zeigen(lage(19, 58))).not.toMatch(/anheben/);
    for (const l of [lage(20, 58), lage(20, 58, false), lage(19, 58)])
      expect(zeigen(l)).not.toMatch(/Plätze/);
  });
});

describe('Nachprüfung', () => {
  it('nennt Anmeldungen und Personen getrennt; zu viele zählen als ein Hinweis', () => {
    const e = mit({ anmeldungen: 1, personen: null });
    const s = stand([
      ...mitglieder('AAAAAA', [true, true], 10),
      ...mitglieder('BBBBBB', [true], 20),
    ]);
    const n = nachpruefungAus(e, s, 1, STICHTAG);
    const ohne = nachpruefungAus(eListe(), s, 1, STICHTAG);
    expect(n.hinweise).toBe(ohne.hinweise + 1);
    render(<NachpruefungKarte stand={{ art: 'fertig', n }} onNeu={() => {}} />);
    fireEvent.click(screen.queryByRole('button', { expanded: false }) ?? document.body);
    expect(document.body.textContent).toMatch(/2 von 1 · 1 zu viel/);
    expect(document.body.textContent).not.toMatch(/3 von 1/);
  });
});

describe('Mails nennen keinen Platz auf der Warteliste', () => {
  /** Jeder Platzhalter ist bekannt; die Platznummer erkennt man wieder. */
  const CT = {
    get: (name: string) => (name === 'Wartelistenplatz' ? 'WARTEPLATZ' : `{{{${name}}}}`),
    has: () => true,
  } as unknown as ReadonlyMap<string, string>;

  it('die Mail von ChurchTools', () => {
    const html = (e: OeffentlicheEinstellungen) => ablaufMails(e, 'Freizeit', CT).warte.html;
    expect(html(eListe())).toMatch(/WARTEPLATZ/);
    const g3 = html(mit());
    expect(g3).not.toMatch(/WARTEPLATZ/);
    expect(g3).toMatch(/steht auf der Warteliste/);
  });

  it('die fertige Mail nach dem Anmelden von Hand', () => {
    const text = (e: OeffentlicheEinstellungen) => {
      const [x] = anmeldungenAus(e, stand(mitglieder('AAAAAA', [false], 10)), STICHTAG);
      return bescheidMail(e, {
        art: 'angemeldet',
        veranstaltung: 'Freizeit',
        x,
        person: x.personen[0],
        warteplatz: 7,
        zahlung: null,
      } as never).text;
    };
    expect(text(eListe())).toMatch(/Platz 7/);
    expect(text(mit())).toMatch(/auf der Warteliste\. Sobald/);
  });
});

// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { GruppenStand, PersonenDaten } from '@shared/dienstplan/personenDaten';
import { standardRegeln } from '@shared/dienstplan/zauberRegeln';
import type { PlatzOrt } from '@shared/dienstplan/einteilen';
import {
  aendereSperren,
  bewirkt,
  type SperrAenderung,
  type Sperren,
} from '@shared/dienstplan/sperren';
import type { SperrenErgebnis } from '@shared/dienstplan/sperrenSpeichern';
import { sperrenRoh } from '@shared/dienstplan/sperren.testutil';
import type { Entwurf } from '@shared/dienstplan/entwuerfe';
import { ALWIN, daten, entwurf, gesendet, nachgebaut } from './entwurfAnschluss.testutil';
import type { EntwuerfeDaten } from './ladeEntwuerfe';
import { ladeWerKann } from './ladeWerKann';
import { sperrenGrundText } from './ladeEntwuerfe';
import { Planen } from './Planen';
import { keineRegel, OHNE_REGEL } from './zielLage.testutil';
import { ganzSichtbar, planbar } from './start';
import { startFuer } from './start.testutil';

vi.mock('./ladeWerKann', () => ({ ladeWerKann: vi.fn(), vergissWerKann: vi.fn() }));

/**
 * **Plätze sperren (Z2, Paket B):** Schloss je Gruppe, gesperrte Plätze, „Wer kann?“, „Personen“, Zauberstab-Fenster, Hinweis bei
 * unklarer Lage und das Aufräumen nach dem Senden. Echte Komponenten, echter Plan; der Speicher ist nachgebaut – **mit den echten
 * Rechenfunktionen des Kerns** (`bewirkt`, `aendereSperren`), damit die Tests nicht gegen handgeschriebene Endstände prüfen.
 *
 * Heute 16.11. Termine: 13.11. (vorbei), 20.11. (Ton: Anna + frei, Licht frei), 22.11. (Ton 2× frei, Licht: Ben), 06.12. (abgesagt).
 */
const START = startFuer();
const p = (serviceId: number, personId: number | null, name: string | null, index: number) => ({
  serviceId,
  personId,
  name,
  isAccepted: true,
  index,
});
const ROH = [
  {
    id: 19,
    name: 'Gottesdienst',
    startDate: '2026-11-13T18:00:00Z',
    endDate: '2026-11-13T19:30:00Z',
    eventServices: [p(6, null, null, 1)],
  },
  {
    id: 20,
    name: 'Gottesdienst',
    startDate: '2026-11-20T18:00:00Z',
    endDate: '2026-11-20T19:30:00Z',
    eventServices: [p(6, 5, 'Anna Test', 1), p(6, null, null, 2), p(7, null, null, 1)],
  },
  {
    id: 21,
    name: 'Gottesdienst',
    startDate: '2026-11-22T09:00:00Z',
    endDate: '2026-11-22T10:30:00Z',
    eventServices: [p(6, null, null, 1), p(6, null, null, 2), p(7, 8, 'Ben Test', 1)],
  },
  {
    id: 24,
    name: 'Gottesdienst',
    startDate: '2026-12-06T09:00:00Z',
    endDate: '2026-12-06T10:30:00Z',
    isCanceled: true,
    eventServices: [p(6, null, null, 1), p(7, null, null, 1)],
  },
] as RohTermin[];
const planVon = (roh: RohTermin[]) =>
  planAus(roh, {
    ichId: START.ichId,
    dienste: START.dienste,
    dienstgruppen: START.dienstgruppen,
    zeitzone: 'Europe/Berlin',
    planbar: (d) => planbar(START, d),
    ganzSichtbar: (d) => ganzSichtbar(START, d),
  });
const PLAN = planVon(ROH);
const HEUTE = '2026-11-16';
const TAGE = new Map([
  [20, '2026-11-20'],
  [21, '2026-11-22'],
]);

const ort = (eventId: number, serviceId: number, index: number | null): PlatzOrt => ({
  eventId,
  serviceId,
  index,
});
/** Sperren, **wie der Kern sie baut** – kein handgeschriebenes Literal. */
const sperrenMit = (...orte: PlatzOrt[]): Sperren =>
  sperrenRoh({
    termine: aendereSperren(null, { sperren: orte, oeffnen: [], tage: TAGE }, HEUTE),
  });
const istGesperrt = (s: Sperren | null, o: PlatzOrt) =>
  s?.termine[String(o.eventId)]?.[1][String(o.serviceId)]?.includes(o.index ?? 1) ?? false;

const person = (id: number, name: string) => ({
  id,
  name,
  bild: null,
  initialen: name.slice(0, 2),
});
const da = (mitglieder: ReturnType<typeof person>[]): GruppenStand => ({
  art: 'da',
  mitglieder,
  abwesenheiten: [],
});
const STAND: PersonenDaten = new Map<number, GruppenStand>([
  [7, da([person(5, 'Anna Test'), person(8, 'Ben Test'), person(12, 'Daniel Test')])],
  [9, da([person(12, 'Daniel Test')])],
]);

/** Der Speicher der Sperren, nachgebaut mit den echten Kernfunktionen. `steuern` lenkt einzelne Antworten. */
function speicher(
  start: Sperren | null = null,
  steuern: {
    antwort?: (a: SperrAenderung) => Promise<SperrenErgebnis> | undefined;
  } = {},
) {
  let stand = start;
  const sperren = vi.fn(
    (_d: unknown, _g: number, a: SperrAenderung, heute: string): Promise<SperrenErgebnis> => {
      const lenk = steuern.antwort?.(a);
      if (lenk) return lenk;
      const b = bewirkt(stand, a);
      stand = sperrenRoh({
        version: (stand?.version ?? 0) + 1,
        termine: aendereSperren(stand, a, heute),
      });
      return Promise.resolve({ ok: true, sperren: stand, bewirkt: b });
    },
  );
  return { sperren, stand: () => stand };
}

const reglerOhneBleibt = {
  inhalt: { ...standardRegeln(), sperren: { bleibt: false } },
  gespeichert: null,
  unlesbar: false,
  fehler: null,
};

function zeige(
  o: {
    sp?: ReturnType<typeof speicher>;
    laden?: () => Promise<ReturnType<typeof daten>>;
    extra?: Partial<ComponentProps<typeof Planen>>;
    anschluss?: Parameters<typeof nachgebaut>[0];
    ansicht?: 'raster' | 'matrix';
    handy?: boolean;
  } = {},
) {
  localStorage.setItem(
    'dienstplaner.planen.ansicht',
    JSON.stringify({ unteransicht: o.ansicht ?? 'matrix' }),
  );
  const sp = o.sp ?? speicher();
  return {
    sp,
    ...render(
      <Planen
        ladeZauberRegeln={keineRegel}
        zustand={{ art: 'fertig', zeilen: [], plan: PLAN, wochen: 8 }}
        handy={o.handy ?? false}
        onNochmal={() => {}}
        onMehr={() => {}}
        mehrMoeglich={false}
        ladeZeitraum={() => new Promise<never>(() => {})}
        heute={HEUTE}
        ladePersonen={vi.fn(() => Promise.resolve(STAND))}
        entwuerfe={nachgebaut({
          laden:
            o.laden ??
            (() => Promise.resolve(daten([], {}, [], sp.stand() ? [[3, sp.stand()!]] : []))),
          sperren: sp.sperren,
          ...o.anschluss,
        })}
        {...o.extra}
      />,
    ),
  };
}

const schlossKnoepfe = () =>
  screen.queryAllByRole('button', { name: /^Plätze Technik .*(sperren|öffnen)$/ });
const alleSchloss = () =>
  screen.getByRole('button', {
    name: /^Plätze Technik für alle gezeigten Termine (sperren|öffnen)$/,
  });
/** Wartet, bis die Entwürfe geladen sind (die Schlösser erscheinen erst dann). */
const bereit = async () => {
  await screen.findByRole('button', {
    name: /^Plätze Technik für alle gezeigten Termine (sperren|öffnen)$/,
  });
};
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.mocked(ladeWerKann).mockReset();
});

describe('Gesperrter Platz (1)', () => {
  it('freier Platz mit Sperre: Schloss, „gesperrt, frei“ und Hinweis – andere Plätze unverändert', async () => {
    zeige({ sp: speicher(sperrenMit(ort(20, 6, 2))) });
    const zu = await screen.findByRole('button', {
      name: 'gesperrt, frei – Wer kann? (Platz 2 von 2)',
    });
    expect(zu.getAttribute('title')).toBe('Für den Zauberstab gesperrt');
    // Der ungesperrte freie Platz heißt wie vorher.
    expect(
      screen.getAllByRole('button', { name: 'frei – Wer kann? (Platz 1 von 2)' }),
    ).toHaveLength(1);
  });

  it('besetzter Platz mit Sperre zeigt nichts', async () => {
    zeige({ sp: speicher(sperrenMit(ort(20, 6, 1))) });
    await bereit();
    expect(screen.queryAllByRole('button', { name: /^gesperrt, / })).toHaveLength(0);
  });

  it('Platz mit gültigem Entwurf zeigt das Schloss nicht – der Entwurf steht', async () => {
    const e = entwurf({ ort: ort(20, 6, 2) });
    zeige({
      sp: speicher(sperrenMit(ort(20, 6, 2))),
      laden: () => Promise.resolve(daten([e], {}, [], [[3, sperrenMit(ort(20, 6, 2))]])),
    });
    await bereit();
    expect(screen.queryAllByRole('button', { name: /^gesperrt, / })).toHaveLength(0);
  });
});

describe('Das Schloss der Gruppe (2, 3)', () => {
  it('je Termin-Zelle ein Schloss und eines für alle gezeigten – nicht für vergangene und abgesagte Termine', async () => {
    zeige();
    await bereit();
    // 20.11. und 22.11.: zwei Zellen-Schlösser plus das Kopf-Schloss.
    expect(schlossKnoepfe()).toHaveLength(3);
    expect(schlossKnoepfe().every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true);
  });

  it('Klick sperrt alle betroffenen Plätze (einmal geschrieben); erst das bestätigte Ergebnis schließt das Schloss', async () => {
    const sp = speicher();
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    await screen.findByText('Technik: 6 Plätze gesperrt, davon 2 besetzt');
    expect(sp.sperren).toHaveBeenCalledTimes(1);
    const a = sp.sperren.mock.calls[0][2];
    expect(a.sperren).toHaveLength(6);
    expect(a.sperren).toContainEqual(ort(21, 6, 2));
    expect(istGesperrt(sp.stand(), ort(20, 7, 1))).toBe(true);
    await waitFor(() => expect(alleSchloss().getAttribute('aria-pressed')).toBe('true'));
    expect(alleSchloss().getAttribute('aria-label')).toBe(
      'Plätze Technik für alle gezeigten Termine öffnen',
    );
    // Der Platz zeigt das Schloss, sobald der Stand da ist.
    expect(screen.getAllByRole('button', { name: /^gesperrt, frei/ }).length).toBe(4);
  });

  it('Doppelklick schreibt einmal', async () => {
    let los!: (e: SperrenErgebnis) => void;
    const sp = speicher(null, {
      antwort: () => new Promise<SperrenErgebnis>((r) => (los = r)),
    });
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    fireEvent.click(alleSchloss());
    await waitFor(() => expect(sp.sperren).toHaveBeenCalledTimes(1));
    // Während es läuft, ist das Schloss aus.
    await waitFor(() => expect((alleSchloss() as HTMLButtonElement).disabled).toBe(true));
    fireEvent.click(alleSchloss());
    expect(sp.sperren).toHaveBeenCalledTimes(1);
    los({ ok: true, sperren: sperrenMit(ort(20, 6, 2)), bewirkt: { sperren: [], oeffnen: [] } });
    await waitFor(() => expect((alleSchloss() as HTMLButtonElement).disabled).toBe(false));
    expect(sp.sperren).toHaveBeenCalledTimes(1);
  });

  it('Doppelklick schreibt einmal – auch ohne dazwischen neu zu zeichnen (die Sperre liegt in einer Referenz, nicht nur im Zustand)', async () => {
    const sp = speicher();
    zeige({ sp });
    await bereit();
    await act(async () => {
      fireEvent.click(alleSchloss());
      fireEvent.click(alleSchloss());
    });
    await waitFor(() => expect(sp.sperren).toHaveBeenCalled());
    expect(sp.sperren).toHaveBeenCalledTimes(1);
  });

  it('Fehler: Meldung mit dem Grundtext, kein Platz wird als gesperrt gezeigt', async () => {
    const sp = speicher(null, {
      antwort: () => Promise.resolve({ ok: false, grund: 'kein-recht' }),
    });
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    await screen.findByText(sperrenGrundText('kein-recht'));
    expect(alleSchloss().getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryAllByRole('button', { name: /^gesperrt, / })).toHaveLength(0);
  });

  it('Konflikt: der Stand der anderen wird übernommen, nicht der eigene Wunsch', async () => {
    const fremd = sperrenMit(ort(21, 6, 1));
    const sp = speicher(null, {
      antwort: () => Promise.resolve({ ok: false, grund: 'konflikt', jetzt: fremd }),
    });
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    await screen.findByText(sperrenGrundText('konflikt'));
    await screen.findByRole('button', { name: 'gesperrt, frei – Wer kann? (Platz 1 von 2)' });
    expect(screen.getAllByRole('button', { name: /^gesperrt, frei/ })).toHaveLength(1);
  });

  it('unlesbar: die Entwürfe werden neu geladen', async () => {
    const laden = vi.fn(() => Promise.resolve(daten()));
    const sp = speicher(null, {
      antwort: () => Promise.resolve({ ok: false, grund: 'unlesbar' }),
    });
    zeige({ sp, laden });
    await bereit();
    const vorher = laden.mock.calls.length;
    fireEvent.click(alleSchloss());
    await screen.findByText(sperrenGrundText('unlesbar'));
    await waitFor(() => expect(laden.mock.calls.length).toBeGreaterThan(vorher));
  });

  it('sind alle gesperrt, öffnet der Klick alle', async () => {
    const sp = speicher();
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    await screen.findByText('Technik: 6 Plätze gesperrt, davon 2 besetzt');
    await waitFor(() => expect(alleSchloss().getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(alleSchloss());
    await screen.findByText('Technik: 6 Plätze geöffnet, davon 2 besetzt');
    expect(sp.sperren.mock.calls[1][2].oeffnen).toHaveLength(6);
    expect(sp.stand()?.termine).toEqual({});
  });

  it('Rückgängig kehrt nur das Bewirkte um – ein vorher einzeln gesperrter Platz bleibt gesperrt', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 2)));
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    await screen.findByText('Technik: 5 Plätze gesperrt, davon 2 besetzt');
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await screen.findByText('Rückgängig gemacht.');
    expect(sp.sperren).toHaveBeenCalledTimes(2);
    const zurueck = sp.sperren.mock.calls[1][2];
    expect(zurueck.sperren).toEqual([]);
    expect(zurueck.oeffnen).toHaveLength(5);
    expect(zurueck.oeffnen).not.toContainEqual(ort(20, 6, 2));
    expect(istGesperrt(sp.stand(), ort(20, 6, 2))).toBe(true);
    expect(istGesperrt(sp.stand(), ort(21, 6, 1))).toBe(false);
  });

  it('der Rückgängig-Knopf bleibt 6 Sekunden, ein späterer normaler Hinweis nimmt ihn mit', async () => {
    const sp = speicher();
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    await screen.findByRole('button', { name: 'Rückgängig' });
    // Ein späterer normaler Hinweis (hier: ein Fehler beim nächsten Klick) ersetzt Text und Aktion.
    await waitFor(() => expect(alleSchloss().getAttribute('aria-pressed')).toBe('true'));
    sp.sperren.mockImplementationOnce(() => Promise.resolve({ ok: false, grund: 'kein-recht' }));
    fireEvent.click(alleSchloss());
    await screen.findByText(sperrenGrundText('kein-recht'));
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
  });

  it('Sperre „bleibt“ aus: besetzte Plätze zählen nicht, bereits besetzte Sperren werden aufgeräumt – ohne in der Meldung zu stehen', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 1)));
    zeige({ sp, extra: { ladeZauberRegeln: () => Promise.resolve(reglerOhneBleibt) } });
    await bereit();
    fireEvent.click(alleSchloss());
    // Frei ohne Entwurf: 20.11. Ton 2, Licht 1; 22.11. Ton 1, 2 – vier Plätze.
    await screen.findByText('Technik: 4 Plätze gesperrt');
    const a = sp.sperren.mock.calls[0][2];
    expect(a.sperren).toHaveLength(4);
    expect(a.oeffnen).toContainEqual(ort(20, 6, 1));
    expect(istGesperrt(sp.stand(), ort(20, 6, 1))).toBe(false);
    // Rückgängig lässt das Aufgeräumte aufgeräumt.
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await screen.findByText('Rückgängig gemacht.');
    expect(sp.sperren.mock.calls[1][2].oeffnen).toHaveLength(4);
  });

  it('Sperre „bleibt“ aus, alles gesperrt: „geöffnet“ zählt nur die freien Plätze – das Aufräumen am besetzten steht nicht darin', async () => {
    const sp = speicher(
      sperrenMit(ort(20, 6, 1), ort(20, 6, 2), ort(20, 7, 1), ort(21, 6, 1), ort(21, 6, 2)),
    );
    zeige({ sp, extra: { ladeZauberRegeln: () => Promise.resolve(reglerOhneBleibt) } });
    await bereit();
    expect(alleSchloss().getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(alleSchloss());
    await screen.findByText('Technik: 4 Plätze geöffnet');
    expect(istGesperrt(sp.stand(), ort(20, 6, 1))).toBe(false);
  });

  it('Sperre „bleibt“ an: besetzte Plätze werden mitgesperrt und nie aufgeräumt', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 1)));
    zeige({ sp });
    await bereit();
    fireEvent.click(alleSchloss());
    await screen.findByText('Technik: 5 Plätze gesperrt, davon 1 besetzt');
    expect(sp.sperren.mock.calls[0][2].oeffnen).toEqual([]);
    expect(istGesperrt(sp.stand(), ort(20, 6, 1))).toBe(true);
  });

  it('das Schloss einer Zelle betrifft nur ihren Termin', async () => {
    const sp = speicher();
    zeige({ sp });
    await bereit();
    const zelle = schlossKnoepfe().find(
      (b) => !/alle gezeigten/.test(b.getAttribute('aria-label')!),
    )!;
    fireEvent.click(zelle);
    await waitFor(() => expect(sp.sperren).toHaveBeenCalledTimes(1));
    expect(new Set(sp.sperren.mock.calls[0][2].sperren.map((x) => x.eventId))).toEqual(
      new Set([20]),
    );
  });

  it('am Handy: das Schloss steht im Gruppenkopf', async () => {
    const sp = speicher();
    zeige({
      sp,
      handy: true,
      extra: { zustand: { art: 'fertig', zeilen: [], plan: planVon(ROH.slice(1)), wochen: 8 } },
    });
    const k = await screen.findAllByRole('button', { name: /^Plätze Technik am .* sperren$/ });
    expect(k.length).toBeGreaterThan(0);
    fireEvent.click(k[0]);
    await waitFor(() => expect(sp.sperren).toHaveBeenCalledTimes(1));
  });

  it('ohne Recht an den Entwürfen (nur lesen) gibt es kein Schloss', async () => {
    zeige({
      laden: () => Promise.resolve(daten([], { stand: 'nur-lesen' })),
    });
    await screen.findAllByText(/Anna|Ben/);
    await new Promise((r) => setTimeout(r, 20));
    expect(schlossKnoepfe()).toHaveLength(0);
  });
});

describe('„Wer kann?“ (4)', () => {
  const oeffneFrei = async (name = 'frei – Wer kann? (Platz 2 von 2)') => {
    vi.mocked(ladeWerKann).mockResolvedValue([]);
    fireEvent.click((await screen.findAllByRole('button', { name }))[0]);
  };

  it('freier Platz: Zeile „darf füllen“ mit Sperren – das Fenster bleibt offen, die Zeile wechselt nach dem bestätigten Ergebnis', async () => {
    const sp = speicher();
    zeige({ sp });
    await bereit();
    await oeffneFrei();
    await screen.findByText('Der Zauberstab darf den Platz füllen.');
    fireEvent.click(screen.getByRole('button', { name: 'Sperren' }));
    await screen.findByText('Gesperrt: Der Zauberstab lässt den Platz frei.');
    expect(sp.sperren).toHaveBeenCalledTimes(1);
    expect(sp.sperren.mock.calls[0][2].sperren).toEqual([ort(20, 6, 2)]);
    // Das Fenster ist noch da.
    expect(screen.getByRole('button', { name: 'Öffnen' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Öffnen' }));
    await screen.findByText('Der Zauberstab darf den Platz füllen.');
    expect(sp.stand()?.termine).toEqual({});
  });

  it('der Zustand kommt aus den Daten, nicht vom Öffnen: ein schon gesperrter Platz zeigt „Gesperrt“', async () => {
    zeige({ sp: speicher(sperrenMit(ort(20, 6, 2))) });
    await bereit();
    await oeffneFrei('gesperrt, frei – Wer kann? (Platz 2 von 2)');
    await screen.findByText('Gesperrt: Der Zauberstab lässt den Platz frei.');
  });

  it('Fehler steht als Meldung in der Zeile – und der Zustand bleibt', async () => {
    const sp = speicher(null, {
      antwort: () => Promise.resolve({ ok: false, grund: 'kein-recht' }),
    });
    zeige({ sp });
    await bereit();
    await oeffneFrei();
    await screen.findByText('Der Zauberstab darf den Platz füllen.');
    fireEvent.click(screen.getByRole('button', { name: 'Sperren' }));
    const meldung = await screen.findByRole('alert');
    expect(meldung.textContent).toBe(sperrenGrundText('kein-recht'));
    expect(screen.getByText('Der Zauberstab darf den Platz füllen.')).toBeTruthy();
  });

  it('Doppelklick auf „Sperren“ schreibt einmal', async () => {
    let los!: (e: SperrenErgebnis) => void;
    const sp = speicher(null, { antwort: () => new Promise<SperrenErgebnis>((r) => (los = r)) });
    zeige({ sp });
    await bereit();
    await oeffneFrei();
    const knopf = await screen.findByRole('button', { name: 'Sperren' });
    fireEvent.click(knopf);
    fireEvent.click(knopf);
    await waitFor(() => expect(sp.sperren).toHaveBeenCalledTimes(1));
    await new Promise((x) => setTimeout(x, 30));
    expect(sp.sperren).toHaveBeenCalledTimes(1);
    los({ ok: true, sperren: sperrenMit(ort(20, 6, 2)), bewirkt: { sperren: [], oeffnen: [] } });
    await waitFor(() => expect(sp.sperren).toHaveBeenCalledTimes(1));
  });

  it('nur lesen: Zeile nur bei gesperrtem Platz, ohne Knopf', async () => {
    zeige({
      laden: () =>
        Promise.resolve(daten([], { stand: 'nur-lesen' }, [], [[3, sperrenMit(ort(20, 6, 2))]])),
    });
    const frei = await screen.findByRole('button', {
      name: 'gesperrt, frei – Wer kann? (Platz 2 von 2)',
    });
    vi.mocked(ladeWerKann).mockResolvedValue([]);
    fireEvent.click(frei);
    await screen.findByText('Gesperrt: Der Zauberstab lässt den Platz frei.');
    expect(screen.queryByRole('button', { name: 'Öffnen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sperren' })).toBeNull();
  });

  it('nur lesen und nicht gesperrt: keine Zeile', async () => {
    zeige({ laden: () => Promise.resolve(daten([], { stand: 'nur-lesen' })) });
    const frei = await screen.findAllByRole('button', {
      name: /^frei – Wer kann\? \(Platz 2 von 2\)$/,
    });
    vi.mocked(ladeWerKann).mockResolvedValue([]);
    fireEvent.click(frei[0]);
    await screen.findByText(/^Wer kann/);
    expect(screen.queryByText('Der Zauberstab darf den Platz füllen.')).toBeNull();
  });

  it('beim Ersetzen eines Entwurfs keine Zeile', async () => {
    const e = entwurf({ ort: ort(20, 6, 2) });
    zeige({ laden: () => Promise.resolve(daten([e])) });
    await bereit();
    // Der Entwurf steht am Platz; „Andere Person wählen“ ersetzt ihn – dort gibt es keine Sperr-Zeile.
    fireEvent.click(await screen.findByRole('button', { name: /^Entwurf von Alwin/ }));
    await screen.findByRole('button', { name: /Andere Person wählen/ });
    vi.mocked(ladeWerKann).mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: /Andere Person wählen/ }));
    await waitFor(() => expect(ladeWerKann).toHaveBeenCalled());
    await new Promise((x) => setTimeout(x, 30));
    expect(screen.queryByText('Der Zauberstab darf den Platz füllen.')).toBeNull();
    expect(screen.queryByText('Gesperrt: Der Zauberstab lässt den Platz frei.')).toBeNull();
  });

  it('der Doppelklick wird auch dann abgefangen, wenn React dazwischen nicht neu gezeichnet hat', async () => {
    const sp = speicher();
    zeige({ sp });
    await bereit();
    vi.mocked(ladeWerKann).mockResolvedValue([]);
    fireEvent.click(
      (await screen.findAllByRole('button', { name: 'frei – Wer kann? (Platz 2 von 2)' }))[0],
    );
    const knopf = await screen.findByRole('button', { name: 'Sperren' });
    await act(async () => {
      fireEvent.click(knopf);
      fireEvent.click(knopf);
    });
    await waitFor(() => expect(sp.sperren).toHaveBeenCalled());
    expect(sp.sperren).toHaveBeenCalledTimes(1);
    // Der zweite Klick wird still verworfen – er zeigt keinen Fehler in der Zeile.
    await screen.findByText('Gesperrt: Der Zauberstab lässt den Platz frei.');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('„Personen“ (5)', () => {
  it('die Zeile „Plätze“ zeigt ein Schloss und nennt die Zahl im Namen', async () => {
    zeige({ ansicht: 'raster', sp: speicher(sperrenMit(ort(20, 6, 2))) });
    const tag = await screen.findByRole('button', {
      name: /^Plätze Ton am .*, 1 gesperrt – ändern$/,
    });
    expect(within(tag).getByRole('img', { name: '1 gesperrt' })).toBeTruthy();
    // Andere Termine: kein Schloss.
    const ohne = screen.getAllByRole('button', { name: /^Plätze Ton am .*: .* – ändern$/ });
    expect(ohne.some((b) => !/gesperrt/.test(b.getAttribute('aria-label')!))).toBe(true);
  });

  it('das Fenster zeigt je freiem Platz eine Zeile mit Sperren/Öffnen – über denselben Weg', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 2)));
    zeige({ ansicht: 'raster', sp });
    fireEvent.click(
      await screen.findByRole('button', { name: /^Plätze Ton am .*, 1 gesperrt – ändern$/ }),
    );
    await screen.findByText('Für den Zauberstab');
    expect(screen.getByText('Platz 2 · gesperrt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Platz 2 öffnen' }));
    await screen.findByText('Platz 2 · frei');
    expect(sp.sperren).toHaveBeenCalledTimes(1);
    expect(sp.sperren.mock.calls[0][2].oeffnen).toEqual([ort(20, 6, 2)]);
    expect(sp.stand()?.termine).toEqual({});
  });

  it('Fehler beim Sperren steht im Fenster', async () => {
    const sp = speicher(null, {
      antwort: () => Promise.resolve({ ok: false, grund: 'voruebergehend' }),
    });
    zeige({ ansicht: 'raster', sp });
    const knoepfe = await screen.findAllByRole('button', {
      name: /^Plätze Ton am .*20\.11.*– ändern$/,
    });
    fireEvent.click(knoepfe[0]);
    await screen.findByText('Für den Zauberstab');
    fireEvent.click(screen.getAllByRole('button', { name: /^Platz \d sperren$/ })[0]);
    await waitFor(() =>
      expect(
        screen
          .getAllByRole('alert')
          .some((a) => a.textContent === sperrenGrundText('voruebergehend')),
      ).toBe(true),
    );
  });
});

describe('„Personen“ – weitere Wege (5)', () => {
  const ablegen = () =>
    vi.fn(
      (
        _d: EntwuerfeDaten,
        _g: number,
        e: Omit<Entwurf, 'zeit' | 'version' | 'von'>,
        _erwartet: number | null,
      ) =>
        Promise.resolve({
          ok: true as const,
          entwurf: { ...e, von: ALWIN, zeit: '2026-11-16T10:00:00.000Z', version: 1 },
        }),
    );
  const warteRaster = async () => {
    const t = await screen.findByRole('table', { name: 'Personen und ihre Einsätze' });
    await waitFor(() =>
      expect(within(t).getAllByText('Daniel Test', { selector: 'span' }).length).toBeGreaterThan(0),
    );
  };

  it('ein Platz mit Entwurf ist im Fenster nicht „frei“ – ohne freien Platz keine Sperr-Zeilen', async () => {
    const e = entwurf({ ort: ort(20, 6, 2) });
    const sp = speicher(sperrenMit(ort(20, 6, 2)));
    zeige({
      ansicht: 'raster',
      sp,
      laden: () => Promise.resolve(daten([e], {}, [], [[3, sp.stand()!]])),
    });
    const tag = await screen.findByRole('button', { name: /^Plätze Ton am .*20\.11.*– ändern$/ });
    fireEvent.click(tag);
    await screen.findByText(/^belegt /);
    expect(screen.queryByText('Für den Zauberstab')).toBeNull();
  });

  it('läuft der Regler, sind die Sperr-Knöpfe aus; läuft eine Sperre, ist der Regler aus', async () => {
    let los!: (e: SperrenErgebnis) => void;
    const sp = speicher(null, { antwort: () => new Promise<SperrenErgebnis>((r) => (los = r)) });
    zeige({ ansicht: 'raster', sp });
    const tag = await screen.findByRole('button', { name: /^Plätze Ton am .*20\.11.*– ändern$/ });
    fireEvent.click(tag);
    await screen.findByText('Für den Zauberstab');
    const sperrKnopf = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: 'Platz 2 sperren' });
    const regler = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: 'Ton: ein Platz mehr' });
    expect(sperrKnopf().disabled).toBe(false);
    fireEvent.click(sperrKnopf());
    await waitFor(() => expect(sp.sperren).toHaveBeenCalledTimes(1));
    // Während die Sperre schreibt: der Regler ist aus, ein zweiter Klick tut nichts.
    await waitFor(() => expect(regler().disabled).toBe(true));
    fireEvent.click(sperrKnopf());
    expect(sp.sperren).toHaveBeenCalledTimes(1);
    los({ ok: true, sperren: sperrenMit(ort(20, 6, 2)), bewirkt: { sperren: [], oeffnen: [] } });
    await waitFor(() => expect(regler().disabled).toBe(false));
  });

  it('läuft der Regler (Platzzahl), ist der Sperr-Knopf aus', async () => {
    let los!: (e: { ok: true; anzahl: number }) => void;
    const anzahl = vi.fn(() => new Promise<{ ok: true; anzahl: number }>((r) => (los = r)));
    zeige({ ansicht: 'raster', anschluss: { anzahl } });
    const tag = await screen.findByRole('button', { name: /^Plätze Ton am .*20\.11.*– ändern$/ });
    fireEvent.click(tag);
    await screen.findByText('Für den Zauberstab');
    fireEvent.click(screen.getByRole('button', { name: 'Ton: ein Platz mehr' }));
    await waitFor(() => expect(anzahl).toHaveBeenCalled());
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: 'Platz 2 sperren' }).disabled,
      ).toBe(true),
    );
    los({ ok: true, anzahl: 3 });
  });

  it('Eintragen von Hand: ein freier Platz ohne Sperre kommt zuerst (Person)', async () => {
    const s = ablegen();
    zeige({
      ansicht: 'raster',
      sp: speicher(sperrenMit(ort(21, 6, 1))),
      anschluss: { speichern: s },
    });
    await warteRaster();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Daniel Test für Ton am So, 22.11. eintragen' }),
    );
    await waitFor(() => expect(s).toHaveBeenCalledTimes(1));
    expect(s.mock.calls[0][2]).toMatchObject({ ort: { eventId: 21, serviceId: 6, index: 2 } });
  });

  it('Eintragen von Hand: dasselbe für einen Gast', async () => {
    const s = ablegen();
    zeige({
      ansicht: 'raster',
      sp: speicher(sperrenMit(ort(21, 6, 1))),
      anschluss: { speichern: s },
    });
    await warteRaster();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Gast für Ton am So, 22.11. eintragen' }),
    );
    const f = await screen.findByRole('dialog');
    fireEvent.change(within(f).getByRole('textbox', { name: 'Name eines Gastes' }), {
      target: { value: 'Max Gast' },
    });
    fireEvent.click(within(f).getByRole('button', { name: 'Als Entwurf eintragen' }));
    await waitFor(() => expect(s).toHaveBeenCalledTimes(1));
    expect(s.mock.calls[0][2]).toMatchObject({ ort: { eventId: 21, serviceId: 6, index: 2 } });
  });
});

describe('Zauberstab-Fenster (6)', () => {
  it('nennt gesperrte Plätze, die frei bleiben', async () => {
    vi.mocked(ladeWerKann).mockResolvedValue([]);
    zeige({ sp: speicher(sperrenMit(ort(20, 6, 2))) });
    await bereit();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Automatische Planung Technik für alle gezeigten Termine',
      }),
    );
    await screen.findAllByText(/1 gesperrter Platz bleibt frei/);
  });

  it('beim Berechnen steht der Satz oben, nach dem Berechnen in der Zusammenfassung – je an seiner Stelle', async () => {
    let fertig!: (k: []) => void;
    vi.mocked(ladeWerKann).mockReturnValue(new Promise<[]>((r) => (fertig = r)));
    zeige({ sp: speicher(sperrenMit(ort(20, 6, 2))) });
    await bereit();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Automatische Planung Technik für alle gezeigten Termine',
      }),
    );
    // Oben: ein eigener Absatz, solange gerechnet wird.
    await screen.findByText(/^1 gesperrter Platz bleibt frei$/);
    expect(screen.queryByText(/^· 1 gesperrter Platz bleibt frei$/)).toBeNull();
    fertig([]);
    // Danach: in der Zeile unter den Vorschlägen.
    await screen.findByText(/^·\s*1 gesperrter Platz bleibt frei$/);
    expect(screen.queryByText(/^1 gesperrter Platz bleibt frei$/)).toBeNull();
  });

  it('mehrere: „N gesperrte Plätze bleiben frei“', async () => {
    vi.mocked(ladeWerKann).mockResolvedValue([]);
    zeige({ sp: speicher(sperrenMit(ort(20, 6, 2), ort(21, 6, 1))) });
    await bereit();
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Automatische Planung Technik für alle gezeigten Termine',
      }),
    );
    await screen.findAllByText(/2 gesperrte Plätze bleiben frei/);
  });
});

describe('Lage unklar (7)', () => {
  it('unlesbarer Wert: Hinweis mit Grund, ohne Schloss und ohne Zauberstab-Vorschläge', async () => {
    const laden = vi.fn(() => Promise.resolve(daten([], {}, [], [[3, 'unlesbar']])));
    zeige({ laden });
    const h = await screen.findByRole('status', { name: 'Sperren nicht lesbar' });
    expect(h.textContent).toContain(sperrenGrundText('unlesbar'));
    expect(h.textContent).toContain('Der Zauberstab macht deshalb keine Vorschläge.');
    expect(schlossKnoepfe()).toHaveLength(0);
    fireEvent.click(within(h).getByRole('button', { name: 'Erneut versuchen' }));
    await waitFor(() => expect(laden.mock.calls.length).toBeGreaterThan(1));
  });

  it('Lesefehler der Schublade: Hinweis mit dem Namen der Gruppe', async () => {
    zeige({ laden: () => Promise.resolve(daten([], { fehler: 'voruebergehend' })) });
    const h = await screen.findByRole('status', { name: 'Sperren nicht lesbar' });
    expect(h.textContent).toContain('Die Sperren von „Technik“ sind gerade nicht lesbar.');
  });

  it('klare Lage: kein Hinweis', async () => {
    zeige();
    await bereit();
    expect(screen.queryByRole('status', { name: 'Sperren nicht lesbar' })).toBeNull();
  });

  it('wer die Gruppe nicht ändern darf, bekommt den Hinweis nicht', async () => {
    zeige({
      laden: () => Promise.resolve(daten([], { stand: 'nur-lesen', fehler: 'voruebergehend' })),
    });
    await screen.findAllByText(/Anna|Ben/);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('status', { name: 'Sperren nicht lesbar' })).toBeNull();
  });
});

describe('Nach dem Senden (8)', () => {
  const sendeEntwurf = entwurf({
    ort: ort(20, 6, 2),
    ziel: { art: 'person', personId: 46, name: 'Ben Test' },
  });
  const sende = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Ansehen und senden' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Jetzt senden (1)' }));
  };

  it('Haken „Sperre bleibt“ aus: die Sperre des gesendeten Platzes endet – ein Schreibvorgang, danach', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 2)));
    const senden = gesendet();
    zeige({
      sp,
      laden: () => Promise.resolve(daten([sendeEntwurf], {}, [], [[3, sp.stand()!]])),
      extra: { ladeZauberRegeln: () => Promise.resolve(reglerOhneBleibt) },
      anschluss: { senden },
    });
    await bereit();
    await sende();
    await waitFor(() => expect(sp.sperren).toHaveBeenCalledTimes(1));
    expect(sp.sperren.mock.calls[0][2]).toMatchObject({ sperren: [], oeffnen: [ort(20, 6, 2)] });
    expect(senden.mock.invocationCallOrder[0]).toBeLessThan(sp.sperren.mock.invocationCallOrder[0]);
    expect(istGesperrt(sp.stand(), ort(20, 6, 2))).toBe(false);
  });

  it('Haken „Sperre bleibt“ an: nichts wird geöffnet', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 2)));
    const senden = gesendet();
    zeige({
      sp,
      laden: () => Promise.resolve(daten([sendeEntwurf], {}, [], [[3, sp.stand()!]])),
      anschluss: { senden },
    });
    await bereit();
    await sende();
    await waitFor(() => expect(senden).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 30));
    expect(sp.sperren).not.toHaveBeenCalled();
  });

  it('Scheitert das Öffnen, bleibt die Sperre und der Hinweis sagt es – das Senden bleibt gesendet', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 2)), {
      antwort: () => Promise.resolve({ ok: false, grund: 'voruebergehend' }),
    });
    const senden = gesendet();
    zeige({
      sp,
      laden: () => Promise.resolve(daten([sendeEntwurf], {}, [], [[3, sp.stand()!]])),
      extra: { ladeZauberRegeln: () => Promise.resolve(reglerOhneBleibt) },
      anschluss: { senden },
    });
    await bereit();
    await sende();
    await screen.findByText(
      `Gesendet. Die Sperre blieb bestehen: ${sperrenGrundText('voruebergehend')}`,
    );
    expect(senden).toHaveBeenCalledTimes(1);
  });

  it('wirft das Öffnen, bleibt das Ergebnis des Sendens unberührt', async () => {
    const sp = speicher(sperrenMit(ort(20, 6, 2)));
    sp.sperren.mockImplementation(() => Promise.reject(new Error('Netz weg')));
    zeige({
      sp,
      laden: () => Promise.resolve(daten([sendeEntwurf], {}, [], [[3, sp.stand()!]])),
      extra: { ladeZauberRegeln: () => Promise.resolve(reglerOhneBleibt) },
      anschluss: { senden: gesendet() },
    });
    await bereit();
    await sende();
    await screen.findByText(/^Gesendet\. Die Sperre blieb bestehen/);
  });
});

describe('Regelwerte (OHNE_REGEL) – Gegenprobe der Voraussetzung', () => {
  it('die Standardregel behält Sperren („bleibt“ an)', () => {
    expect(OHNE_REGEL.inhalt.sperren.bleibt).toBe(true);
    expect(reglerOhneBleibt.inhalt.sperren.bleibt).toBe(false);
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { ChurchToolsBremst, KeinSpeicherRecht } from '@ui/ct/verbindung';
import { diensteAus } from '@shared/ct/dienste';
import {
  VORSCHLAG_PLAN,
  type AbfragenInhalt,
  type VerfuegbarkeitArt,
} from '@shared/dienstplan/abfragen';
import { standardInhalt, type AbfragenStand } from '@shared/dienstplan/abfragenSpeicher';
import { BEITRAG_SPAETER_SATZ, BEITRAG_WIRD_GEPRUEFT } from '@shared/dienstplan/abfrageBeitrag';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import type { CtPort } from '@shared/ct/gruppenart';
import { AbfrageFenster, type AbfrageAnschluss } from './AbfrageFenster';
import { beitragAnschluss, type BeitragAnschluss } from './abfrageBeitragSenden';
import { useAbfrageBeitrag } from './useAbfrageBeitrag';
import type { AutomatikAnschluss } from './abfrageAutomatikLauf';
import { EINR, hilfsgruppe, R_TEILNEHMER } from './abfrageAutomatik.testutil';
import { ganzSichtbar, planbar } from './start';
import { startFuer } from './start.testutil';

/**
 * Z5 „Als Beitrag in der Gruppe veröffentlichen“ im Fenster „Abfrage starten“. Gegen den echten Anschluss
 * (`beitragAnschluss`) mit nachgebautem ChurchTools darunter; veröffentlicht wird nichts. Erfundene Namen.
 */
const HEUTE = '2026-10-14';
const START = startFuer({
  dienste: diensteAus([{ id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [9], sortKey: 2 }]),
});
const ROH = [
  {
    id: 20,
    name: 'Gottesdienst',
    startDate: '2026-10-18T08:00:00Z',
    endDate: '2026-10-18T09:30:00Z',
    eventServices: [{ serviceId: 9, personId: null, name: null, index: null }],
  },
] as unknown as RohTermin[];
const PLAN = planAus(ROH, {
  ichId: START.ichId,
  dienste: START.dienste,
  dienstgruppen: START.dienstgruppen,
  zeitzone: 'Europe/Berlin',
  planbar: (d) => planbar(START, d),
  ganzSichtbar: (d) => ganzSichtbar(START, d),
});
const MUSIK = PLAN.gruppen.filter((g) => g.gruppe?.id === 4);

const stand = (inhalt: AbfragenInhalt = standardInhalt()): AbfragenStand => ({
  inhalt,
  gespeichert: null,
  unlesbar: false,
  fehler: null,
});

/** ChurchTools unter dem Anschluss: Gruppen 9 (Chor) und 6 (Band), je mit Recht. */
function ct(
  o: {
    recht?: Record<number, boolean | Error>;
    post?: (gruppe: number) => Promise<unknown>;
    nachlesen?: () => Promise<unknown>;
  } = {},
) {
  const posts: { groupId: number; title: string; content: string }[] = [];
  const port: CtPort = {
    holen: <T,>(pfad: string): Promise<T> => {
      const g = /^\/groups\/(\d+)$/.exec(pfad)?.[1];
      if (g) return Promise.resolve({ name: g === '9' ? 'Chor' : 'Band' } as T);
      const r = /^\/permissions\/internal\/groups\/(\d+)$/.exec(pfad)?.[1];
      if (r) {
        const recht = o.recht?.[Number(r)] ?? true;
        return recht instanceof Error
          ? Promise.reject(recht)
          : Promise.resolve({ churchdb: { '+create post group intern': recht } } as T);
      }
      return (o.nachlesen ?? (() => Promise.resolve({ id: 19 })))() as Promise<T>;
    },
    schicken: (_pfad, _methode, json) => {
      const b = json as (typeof posts)[number];
      posts.push(b);
      return (o.post ?? (() => Promise.resolve({ id: 19 })))(b.groupId);
    },
  };
  return { port, posts };
}

interface Aufbau {
  gruppen?: number[];
  welt?: ReturnType<typeof ct>;
  inhalt?: AbfragenInhalt;
  speichern?: AbfrageAnschluss['speichern'];
  automatik?: AutomatikAnschluss;
}
function zeige(o: Aufbau = {}) {
  const welt = o.welt ?? ct();
  const speichern =
    o.speichern ??
    vi.fn<AbfrageAnschluss['speichern']>((_g, neu, von) =>
      Promise.resolve({ ok: true, daten: { version: 1, zeit: '', von, inhalt: neu } }),
    );
  const anschluss: AbfrageAnschluss = {
    lesen: () => Promise.resolve(stand(o.inhalt)),
    speichern,
    ich: { personId: 2, name: 'Jonas Test' },
    beitrag: beitragAnschluss(welt.port, () => o.gruppen ?? [9]),
    link: (id) => `https://ct.test/abfrage=${id}`,
    ...(o.automatik ? { automatik: o.automatik } : {}),
  };
  render(
    <AbfrageFenster
      plan={PLAN}
      spalten={[0]}
      gruppen={MUSIK}
      heute={HEUTE}
      ladeZeitraum={() => new Promise<never>(() => {})}
      ladePersonen={() =>
        Promise.resolve(
          new Map([
            [
              9,
              {
                art: 'da' as const,
                mitglieder: [{ id: 5, name: 'Anna Test', bild: null, initialen: 'AT' }],
                abwesenheiten: [],
              },
            ],
          ]),
        )
      }
      ladeAntworten={() => Promise.resolve({ jePerson: new Map(), sichtbar: new Set([4]) })}
      anschluss={anschluss}
      onClose={() => {}}
    />,
  );
  return { welt, speichern };
}

const HAKEN = 'Als Beitrag in der Gruppe veröffentlichen';
const haken = () => screen.findByRole<HTMLInputElement>('checkbox', { name: HAKEN });
const startKnopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Abfrage starten' });
const bereit = () => waitFor(() => expect(startKnopf().disabled).toBe(false));
const titel = () => screen.getByLabelText<HTMLInputElement>('Titel');
const text = () => screen.getByLabelText<HTMLTextAreaElement>('Text');
const setze = (e: HTMLElement, wert: string) => fireEvent.change(e, { target: { value: wert } });
const laeuft = () => screen.findByRole('button', { name: 'Abfrage beenden' });

async function anhakenUndStarten() {
  fireEvent.click(await haken());
  await bereit();
  fireEvent.click(startKnopf());
}

afterEach(cleanup);

describe('Häkchen und Vorschlag', () => {
  it('ist beim Öffnen aus; ohne Haken startet die Abfrage ohne Beitrag', async () => {
    const { welt, speichern } = zeige();
    expect((await haken()).checked).toBe(false);
    expect(screen.queryByLabelText('Titel')).toBeNull();
    await bereit();
    fireEvent.click(startKnopf());
    await laeuft();
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(welt.posts).toHaveLength(0);
  });

  it('schlägt Titel und Text mit Frist und Link vor und folgt der Frist – bis man selbst ändert', async () => {
    zeige();
    fireEvent.click(await haken());
    expect(screen.getByText('In der Gruppe „Chor“.')).toBeTruthy();
    expect(titel().value).toBe('Wann kannst du im Oktober?');
    expect(text().value).toContain('https://ct.test/abfrage=4');
    setze(screen.getByLabelText(/^Frist/), '2026-10-16');
    expect(text().value).toContain('Freitag, 16. Oktober');
    setze(text(), 'Mein Text');
    setze(screen.getByLabelText(/^Frist/), '2026-10-17');
    expect(text().value).toBe('Mein Text');
    // Der Titel ist noch der Vorschlag.
    expect(titel().value).toBe('Wann kannst du im Oktober?');
  });

  it('„Nur abwesend“ schlägt den passenden Text vor', async () => {
    zeige({ inhalt: { ...standardInhalt(), verfuegbarkeit: 'abwesend' as VerfuegbarkeitArt } });
    fireEvent.click(await haken());
    expect(text().value).toContain('du nicht kannst');
  });

  it.each(['Titel', 'Text'])(
    'leerer %s: Start gesperrt mit Satz, nichts wird geschrieben',
    async (f) => {
      const { welt, speichern } = zeige();
      fireEvent.click(await haken());
      await bereit();
      setze(screen.getByLabelText(f), '   ');
      expect(startKnopf().disabled).toBe(true);
      expect(screen.getByText(/oder nimm den Haken heraus/).textContent).toContain(f);
      fireEvent.click(startKnopf());
      expect(speichern).not.toHaveBeenCalled();
      expect(welt.posts).toHaveLength(0);
    },
  );
});

describe('Recht und Gruppenwahl', () => {
  it('kein Recht: kein Häkchen, ein Satz sagt warum; die Abfrage startet trotzdem', async () => {
    const { speichern } = zeige({ welt: ct({ recht: { 9: false } }) });
    expect(await screen.findByText(/In „Chor“ darfst du keine Beiträge/)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: HAKEN })).toBeNull();
    await bereit();
    fireEvent.click(startKnopf());
    await laeuft();
    expect(speichern).toHaveBeenCalledTimes(1);
  });

  it('Recht nicht lesbar: „lässt sich gerade nicht prüfen“, nicht „darfst nicht“', async () => {
    zeige({ welt: ct({ recht: { 9: new ApiError(503, 'weg') } }) });
    expect(await screen.findByText(/lässt sich gerade nicht prüfen/)).toBeTruthy();
    expect(screen.queryByText(/darfst du keine/)).toBeNull();
    expect(screen.queryByRole('checkbox', { name: HAKEN })).toBeNull();
  });

  it('die hängende Prüfung blockiert den Start nicht', async () => {
    const welt = ct();
    welt.port.holen = () => new Promise<never>(() => {});
    const { speichern } = zeige({ welt });
    await bereit();
    fireEvent.click(startKnopf());
    await laeuft();
    expect(speichern).toHaveBeenCalledTimes(1);
  });

  it('mehrere Gruppen: alle vorausgewählt, in jede ein Beitrag; alle abgewählt sperrt den Start', async () => {
    const { welt } = zeige({ gruppen: [9, 6] });
    fireEvent.click(await haken());
    const wahl = within(screen.getByRole('group', { name: 'Gruppen für den Beitrag' }));
    const boxen = wahl.getAllByRole<HTMLInputElement>('checkbox');
    expect(boxen.map((b) => b.checked)).toEqual([true, true]);
    await bereit();
    boxen.forEach((b) => fireEvent.click(b));
    expect(startKnopf().disabled).toBe(true);
    expect(screen.getByText('Wähle mindestens eine Gruppe für den Beitrag.')).toBeTruthy();
    boxen.forEach((b) => fireEvent.click(b));
    fireEvent.click(startKnopf());
    expect(await screen.findByText(/Der Beitrag steht in „Chor“ und „Band“/)).toBeTruthy();
    expect(welt.posts.map((p) => p.groupId)).toEqual([9, 6]);
  });

  it('eine abgewählte Gruppe bekommt nichts', async () => {
    const { welt } = zeige({ gruppen: [9, 6] });
    fireEvent.click(await haken());
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chor' }));
    await bereit();
    fireEvent.click(startKnopf());
    await screen.findByText(/Der Beitrag steht in „Band“/);
    expect(welt.posts.map((p) => p.groupId)).toEqual([6]);
  });
});

describe('Öffnet später', () => {
  it('kein Häkchen, sondern der Satz – auch ein schon gesetzter Haken postet dann nichts', async () => {
    const { welt, speichern } = zeige();
    fireEvent.click(await haken());
    setze(screen.getByLabelText(/^Frist/), '2026-10-17');
    fireEvent.click(screen.getByRole('button', { name: 'An einem Tag' }));
    setze(screen.getByLabelText('Öffnungstag'), '2026-10-15');
    expect(screen.queryByRole('checkbox', { name: HAKEN })).toBeNull();
    expect(screen.getByText(BEITRAG_SPAETER_SATZ)).toBeTruthy();
    await bereit();
    fireEvent.click(startKnopf());
    await laeuft();
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(welt.posts).toHaveLength(0);
  });
});

describe('Nach dem Start', () => {
  const MIT_EINR: AbfragenInhalt = { ...standardInhalt(), plan: VORSCHLAG_PLAN, einrichtung: EINR };

  it('erst die Abfrage, dann der Beitrag – beide Meldungen stehen da', async () => {
    const reihe: string[] = [];
    const speichern = vi.fn<AbfrageAnschluss['speichern']>((_g, neu, von) => {
      reihe.push('abfrage');
      return Promise.resolve({ ok: true, daten: { version: 1, zeit: '', von, inhalt: neu } });
    });
    zeige({
      speichern,
      welt: ct({ post: () => (reihe.push('beitrag'), Promise.resolve({ id: 19 })) }),
    });
    await anhakenUndStarten();
    expect(await screen.findByText('Die Abfrage läuft. Der Beitrag steht in „Chor“.')).toBeTruthy();
    expect(reihe).toEqual(['abfrage', 'beitrag']);
  });

  it('mit Automatik (Hilfsgruppe): auch dann ein Beitrag', async () => {
    const { a } = hilfsgruppe();
    const { welt } = zeige({ inhalt: MIT_EINR, automatik: a });
    await anhakenUndStarten();
    expect(await screen.findByText(/Der Beitrag steht in „Chor“/)).toBeTruthy();
    expect(welt.posts).toHaveLength(1);
  });

  it('Automatik geht nicht (keine Routine): Abfrage läuft ohne, der Beitrag kommt trotzdem', async () => {
    const { a } = hilfsgruppe({ routineVorhanden: false });
    const { welt } = zeige({ inhalt: MIT_EINR, automatik: a });
    await anhakenUndStarten();
    expect(
      await screen.findByText(/ohne automatische Erinnerungen.*Der Beitrag steht/),
    ).toBeTruthy();
    expect(welt.posts).toHaveLength(1);
  });

  it('der Start ist gestoppt (Hilfsgruppe nicht leer): kein Beitrag', async () => {
    const { a } = hilfsgruppe({ mitglieder: [{ person: 5, rolle: R_TEILNEHMER }] });
    const { welt, speichern } = zeige({ inhalt: MIT_EINR, automatik: a });
    await anhakenUndStarten();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(speichern).not.toHaveBeenCalled();
    expect(welt.posts).toHaveLength(0);
  });

  it.each(['konflikt', 'voruebergehend'] as const)(
    'das Speichern der Abfrage scheitert (%s): kein Beitrag, die Eingabe bleibt',
    async (grund) => {
      const speichern = vi.fn(() =>
        Promise.resolve({ ok: false, grund }),
      ) as unknown as AbfrageAnschluss['speichern'];
      const { welt } = zeige({ speichern });
      fireEvent.click(await haken());
      setze(text(), 'Mein Text');
      await bereit();
      fireEvent.click(startKnopf());
      await waitFor(() => expect(speichern).toHaveBeenCalled());
      await bereit();
      expect(welt.posts).toHaveLength(0);
      expect(screen.getByRole('alert').textContent).toContain(
        'Der Beitrag wurde nicht veröffentlicht.',
      );
    },
  );

  it('solange der Beitrag unterwegs ist: „Fertig“ gesperrt, das Fenster sagt es', async () => {
    let fertig: (v: unknown) => void = () => {};
    zeige({ welt: ct({ post: () => new Promise((f) => (fertig = f)) }) });
    await anhakenUndStarten();
    expect(await screen.findByText(/Der Beitrag wird veröffentlicht/)).toBeTruthy();
    const knopf = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Fertig' });
    expect(knopf().disabled).toBe(true);
    fertig({ id: 19 });
    expect(await screen.findByText('Die Abfrage läuft. Der Beitrag steht in „Chor“.')).toBeTruthy();
    expect(knopf().disabled).toBe(false);
  });

  const da = () => Promise.resolve({ id: 19 });
  const scheitert = (e: Error) => () => Promise.reject(e);
  it.each([
    ['403', scheitert(new KeinSpeicherRecht('Kein Recht.')), da, /wurde nicht veröffentlicht/],
    ['429', scheitert(new ChurchToolsBremst(60_000)), da, /wurde nicht veröffentlicht/],
    ['5xx', scheitert(new ApiError(502, 'kaputt')), da, /ist unklar.*in ChurchTools nachsehen/],
    [
      'Netz',
      scheitert(new TypeError('Failed to fetch')),
      da,
      /ist unklar.*in ChurchTools nachsehen/,
    ],
    ['Nachlesen fehlt', da, scheitert(new ApiError(404, 'weg')), /ist unklar.*nicht nachlesen/],
  ])(
    'Beitrag scheitert (%s): die Abfrage läuft, die Meldung sagt genau was',
    async (_n, post, nachlesen, satz) => {
      const { welt, speichern } = zeige({ welt: ct({ post, nachlesen }) });
      await anhakenUndStarten();
      const meldung = await screen.findByRole('alert');
      expect(meldung.textContent).toMatch(/^Die Abfrage läuft\./);
      expect(meldung.textContent).toContain('„Chor“');
      // Nie zum Wiederholen raten – der Beitrag könnte schon stehen.
      expect(meldung.textContent).not.toMatch(/noch einmal/);
      expect(meldung.textContent).toMatch(satz);
      expect(await laeuft()).toBeTruthy();
      expect(speichern).toHaveBeenCalledTimes(1);
      expect(welt.posts).toHaveLength(1);
    },
  );

  it('nichts wird gemerkt: nach „Abfrage beenden“ ist der Haken wieder aus', async () => {
    zeige();
    await anhakenUndStarten();
    await screen.findByText(/Der Beitrag steht/);
    fireEvent.click(await laeuft());
    const knoepfe = await screen.findAllByRole('button', { name: /beenden/i });
    fireEvent.click(knoepfe[knoepfe.length - 1]);
    expect((await haken()).checked).toBe(false);
  });

  it('Doppelklick: eine Abfrage, ein Beitrag', async () => {
    let fertig: (v: unknown) => void = () => {};
    const { welt, speichern } = zeige({
      welt: ct({ post: () => new Promise((f) => (fertig = f)) }),
    });
    fireEvent.click(await haken());
    await bereit();
    const k = startKnopf();
    // Beide Klicks im selben Zug, bevor das Fenster neu zeichnet.
    k.click();
    k.click();
    await waitFor(() => expect(welt.posts).toHaveLength(1));
    fertig({ id: 19 });
    await screen.findByText(/Der Beitrag steht/);
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(welt.posts).toHaveLength(1);
  });
});

it('Rechte werden neu gelesen, der Haken sitzt schon: Start wartet, statt still ohne Beitrag zu starten', async () => {
  const an = (gruppen: BeitragAnschluss['gruppen']): BeitragAnschluss => ({
    gruppen,
    veroeffentlichen: () => Promise.resolve({ art: 'da' }),
  });
  const erst = an(() => Promise.resolve([{ id: 9, name: 'Chor', recht: 'ja' }]));
  const haengt = an(() => new Promise<never>(() => {}));
  const vorschlag = { titel: 'T', text: 'X' };
  const { result, rerender } = renderHook(
    ({ anschluss }) =>
      useAbfrageBeitrag({ anschluss, dienstgruppeId: 4, aktiv: true, vorschlag, sofort: true }),
    { initialProps: { anschluss: erst } },
  );
  await waitFor(() => expect(result.current.moeglich).toHaveLength(1));
  act(() => result.current.setAn(true));
  expect(result.current.fehler).toBeNull();
  rerender({ anschluss: haengt });
  expect(result.current.fehler).toBe(BEITRAG_WIRD_GEPRUEFT);
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import {
  neueThemenreihe,
  neueZeile,
  type ReiheEvent,
  type Themenreihe,
} from '@shared/protokolle/themenreihe';
import { ctDaten } from '@ui/ct/verbindung';
import { eventZumTerminLesen, ladeEventVorlagen } from './eventsLesen';
import { ladeSchreibKalender } from './kalenderListe';
import { ReiheFenster } from './ReiheFenster';
import { schonImKalender, terminLegen } from './terminEintragen';
import { merkSchluessel } from './useToDoEinstellungen';

// Ohne Netz: die Einstellungen gleichen sonst echt mit ChurchTools ab (`ohneAbgleich`).
vi.mock('./useToDoEinstellungen', async (orig) =>
  (await import('./ohneAbgleich.testutil')).ohneAbgleich(orig),
);
vi.mock('./kalenderListe', () => ({ ladeSchreibKalender: vi.fn() }));
vi.mock('./terminEintragen', () => ({ schonImKalender: vi.fn(), terminLegen: vi.fn() }));
vi.mock('./eventsLesen', async (orig) => ({
  ...(await orig<typeof import('./eventsLesen')>()),
  ladeEventVorlagen: vi.fn(),
  eventZumTerminLesen: vi.fn(),
}));
// „Event wählen“ liest `GET /events` – hier ohne Events.
vi.mock('@ui/ct/verbindung', async (orig) => ({
  ...(await orig<typeof import('@ui/ct/verbindung')>()),
  ctDaten: vi.fn(() => Promise.resolve([])),
}));

/** Reihe, Scheibe 3: Events aus den Abenden in ChurchTools anlegen – Knöpfe, Fenster, Ablauf, Zusammenfassung. */
const reihe: Themenreihe = neueThemenreihe({
  id: 'r1',
  gruppe: 11,
  name: 'Jugendabend',
  von: 1,
  am: 'x',
  zeilen: [
    { ...neueZeile('a', '2027-01-13'), eventId: 10, eventTitel: 'Bestehendes Event' },
    neueZeile('b', '2027-01-27'),
    neueZeile('c', '2027-02-10'),
  ],
});
/** Dazu ein Abend ohne Datum – der zählt nicht (und ließe sich ohnehin nicht speichern). */
const mitLeerem: Themenreihe = neueThemenreihe({
  ...reihe,
  zeilen: [...reihe.zeilen, neueZeile('d', '')],
});
const KALENDER = [4];
const VORLAGEN = [
  { id: 0, name: 'Standard' },
  { id: 7, name: 'Jugend' },
];
const event = (id: number, tag: string): ReiheEvent => ({
  id,
  name: 'Jugendabend',
  startDate: `${tag}T18:30:00Z`,
  tag,
  kalenderId: 4,
});

/** `null`: die Prop fehlt ganz (kein Recht bekannt). */
const zeigen = (eventAnlegen: readonly number[] | null = KALENDER, r = reihe) =>
  render(
    <ReiheFenster
      reihe={r}
      neu={false}
      mitglieder={[]}
      ort={{ modul: 24, kategorie: 61 }}
      ich={{ person: 1 }}
      eventAnlegen={eventAnlegen ?? undefined}
      onGespeichert={vi.fn()}
      onGeloescht={vi.fn()}
      onClose={vi.fn()}
    />,
  );
const sammel = () => screen.queryByRole('button', { name: /^Events? für \d+ Abend/ });
const speichern = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Speichern' });
const waehle = (f: HTMLElement, wert = '0') =>
  fireEvent.change(within(f).getByLabelText('Eventvorlage'), { target: { value: wert } });
const anlegenKnopf = (f: HTMLElement) =>
  within(f).getByRole<HTMLButtonElement>('button', { name: /anlegen$|^Anlegen$/ });
const einzeln = async (nr = 0) => {
  fireEvent.click(screen.getAllByRole('button', { name: 'Event wählen' })[nr]);
  fireEvent.click(await screen.findByRole('button', { name: /neu anlegen/ }));
  const f = await screen.findByRole('dialog', { name: 'Event anlegen' });
  await within(f).findByRole('option', { name: 'Standard' });
  return f;
};

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  vi.mocked(ladeSchreibKalender).mockResolvedValue([{ id: 4, name: 'Jugend' }]);
  vi.mocked(ladeEventVorlagen).mockResolvedValue(VORLAGEN);
  vi.mocked(schonImKalender).mockResolvedValue(null);
  let nr = 700;
  vi.mocked(terminLegen).mockImplementation(async () => ({
    art: 'angelegt',
    id: nr++,
    events: { fehlend: [], unklar: false },
  }));
  vi.mocked(eventZumTerminLesen).mockImplementation(async (q) => event(q.termin + 100, q.tag));
});
afterEach(cleanup);

describe('Knöpfe: nur mit Recht, nur für Abende mit Datum und ohne Event', () => {
  it('ohne Recht (keine Kalender oder kein Wert) gibt es weder den Sammelknopf noch „+ Event am …“', async () => {
    for (const k of [[], null] as const) {
      const a = zeigen(k);
      expect(sammel()).toBeNull();
      fireEvent.click(screen.getAllByRole('button', { name: 'Event wählen' })[0]);
      await screen.findByText(/gibt es kein Event/);
      expect(screen.queryByRole('button', { name: /neu anlegen/ })).toBeNull();
      a.unmount();
    }
    expect(ladeSchreibKalender).not.toHaveBeenCalled();
  });

  it('mit Recht: N = Abende mit gültigem Datum und ohne Event (a hat ein Event, d kein Datum)', () => {
    zeigen(KALENDER, mitLeerem);
    expect(screen.getByRole('button', { name: 'Events für 2 Abende anlegen …' })).toBeTruthy();
  });

  it('ein Abend: „Event für 1 Abend anlegen …“; keiner: kein Knopf', () => {
    const eins = neueThemenreihe({ ...reihe, zeilen: [reihe.zeilen[0], reihe.zeilen[1]] });
    const a = zeigen(KALENDER, eins);
    expect(screen.getByRole('button', { name: 'Event für 1 Abend anlegen …' })).toBeTruthy();
    a.unmount();
    zeigen(KALENDER, neueThemenreihe({ ...reihe, zeilen: [reihe.zeilen[0], neueZeile('d', '')] }));
    expect(sammel()).toBeNull();
  });

  it('nichts wird geladen, bevor das Fenster „Event anlegen“ aufgeht', () => {
    zeigen();
    expect(ladeSchreibKalender).not.toHaveBeenCalled();
    expect(ladeEventVorlagen).not.toHaveBeenCalled();
  });

  it('in „Event wählen“ steht unten „+ Event am 27.01.2027 neu anlegen …“', async () => {
    zeigen();
    fireEvent.click(screen.getAllByRole('button', { name: 'Event wählen' })[0]);
    expect(
      await screen.findByRole('button', { name: '+ Event am 27.01.2027 neu anlegen …' }),
    ).toBeTruthy();
  });
});

describe('Einzeln anlegen', () => {
  it('das Fenster: Abend als Etikett, Kalender nur mit beiden Rechten, Titel = Name der Reihe, 19:30–21:30, Vorlage Pflicht', async () => {
    zeigen();
    const f = await einzeln();
    expect(ladeSchreibKalender).toHaveBeenCalledWith(KALENDER);
    expect(within(f).getByText('27.01.2027')).toBeTruthy();
    expect(within(f).getByLabelText<HTMLInputElement>('Titel').value).toBe('Jugendabend');
    expect(within(f).getByLabelText<HTMLInputElement>('Beginn').value).toBe('19:30');
    expect(within(f).getByLabelText<HTMLInputElement>('Ende').value).toBe('21:30');
    expect(
      within(f).getByText(
        'Aus der Vorlage kommen die Dienste. Einen Ablauf legt „In Events übertragen“ an. Es geht keine Einladung raus.',
      ),
    ).toBeTruthy();
    expect(anlegenKnopf(f).disabled).toBe(true);
  });

  it('die Vorlage „Standard“ (Nummer 0) ist wählbar und gültig', async () => {
    zeigen();
    const f = await einzeln();
    waehle(f, '0');
    expect(anlegenKnopf(f).disabled).toBe(false);
    fireEvent.click(anlegenKnopf(f));
    await waitFor(() => expect(terminLegen).toHaveBeenCalled());
    expect(vi.mocked(terminLegen).mock.calls[0][0].eintrag.events).toEqual({ '2027-01-27': 0 });
  });

  it('ein leerer Titel ist ein Pflichtfeld', async () => {
    zeigen();
    const f = await einzeln();
    waehle(f, '7');
    fireEvent.change(within(f).getByLabelText('Titel'), { target: { value: '  ' } });
    expect(anlegenKnopf(f).disabled).toBe(true);
    fireEvent.change(within(f).getByLabelText('Titel'), { target: { value: 'Teenkreis' } });
    expect(anlegenKnopf(f).disabled).toBe(false);
  });

  it('Anlegen → Nachlesen → die Zeile trägt das Event, Speichern ist aktiv, die Zusammenfassung sagt „speichern“', async () => {
    zeigen();
    expect(speichern().disabled).toBe(true);
    const f = await einzeln();
    waehle(f, '7');
    fireEvent.click(anlegenKnopf(f));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Event anlegen' })).toBeNull());
    // Zeile b zeigt jetzt das nachgelesene Event, c bleibt bei „Event wählen“.
    expect(screen.getAllByRole('button', { name: 'Event wählen' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Jugendabend' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe(
      '1 Event angelegt. Jetzt die Reihe speichern.',
    );
    expect(speichern().disabled).toBe(false);
    // Vorlage 7, Kalender 4, Titel der Reihe, ohne Einladung.
    const q = vi.mocked(terminLegen).mock.calls[0][0];
    expect(q.eintrag).toMatchObject({
      kalender: 4,
      titel: 'Jugendabend',
      tag: '2027-01-27',
      events: { '2027-01-27': 7 },
    });
    expect(q.eingeladen).toBeUndefined();
  });

  it('201, aber das Event ist nicht zu finden: die Zeile bleibt ohne Event, Speichern bleibt aus, die Meldung sagt, was zu tun ist', async () => {
    vi.mocked(eventZumTerminLesen).mockResolvedValue(null);
    zeigen();
    const f = await einzeln();
    waehle(f);
    fireEvent.click(anlegenKnopf(f));
    const s = await screen.findByRole('status');
    expect(s.textContent).toContain('Es wurde kein Event angelegt.');
    expect(s.textContent).toContain(
      'Termin am 27.01.2027 angelegt, das Event ließ sich nicht finden – bitte in ChurchTools nachsehen und über „Event wählen“ zuordnen.',
    );
    expect(screen.getAllByRole('button', { name: 'Event wählen' })).toHaveLength(2);
    expect(speichern().disabled).toBe(true);
  });

  it('scheitert das Nachlesen (vorübergehend): nichts übernommen, Meldung, nur ein Anlegen', async () => {
    vi.mocked(eventZumTerminLesen).mockRejectedValue(new ApiError(503, 'weg'));
    zeigen();
    const f = await einzeln();
    waehle(f);
    fireEvent.click(anlegenKnopf(f));
    const s = await screen.findByRole('status');
    expect(s.textContent).toContain('das Event ließ sich nicht finden');
    expect(terminLegen).toHaveBeenCalledTimes(1);
    expect(speichern().disabled).toBe(true);
  });

  it('schonImKalender wirft: für diesen Tag wird NICHTS angelegt, der Fehler steht in der Meldung', async () => {
    vi.mocked(schonImKalender).mockRejectedValue(new ApiError(503, 'weg'));
    zeigen();
    const f = await einzeln();
    waehle(f);
    fireEvent.click(anlegenKnopf(f));
    const s = await screen.findByRole('status');
    expect(s.textContent).toContain('Am 27.01.2027 wurde nichts angelegt');
    expect(terminLegen).not.toHaveBeenCalled();
  });

  it('steht am Tag schon so ein Termin: nichts angelegt, Meldung mit Kalender und Titel', async () => {
    vi.mocked(schonImKalender).mockResolvedValue({
      id: 9,
      titel: 'Jugendabend extra',
      beginn: 'x',
    });
    zeigen();
    const f = await einzeln();
    waehle(f);
    fireEvent.click(anlegenKnopf(f));
    const s = await screen.findByRole('status');
    expect(s.textContent).toContain(
      'Am 27.01.2027 steht im Kalender „Jugend“ schon „Jugendabend extra“. Dort wird nichts angelegt; ordne ihn über „Event wählen“ zu.',
    );
    expect(terminLegen).not.toHaveBeenCalled();
  });
});

describe('Für alle Abende auf einmal', () => {
  const sammeln = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Events für 2 Abende anlegen …' }));
    const f = await screen.findByRole('dialog', { name: 'Events für 2 Abende anlegen' });
    await within(f).findByRole('option', { name: 'Standard' });
    return f;
  };

  it('das Fenster nennt alle Daten und legt mit „2 Events anlegen“ an', async () => {
    zeigen();
    const f = await sammeln();
    expect(within(f).getByText('27.01.2027')).toBeTruthy();
    expect(within(f).getByText('10.02.2027')).toBeTruthy();
    waehle(f);
    fireEvent.click(within(f).getByRole('button', { name: '2 Events anlegen' }));
    const s = await screen.findByRole('status');
    expect(s.textContent).toBe('2 Events angelegt. Jetzt die Reihe speichern.');
    expect(screen.queryByRole('button', { name: /Event wählen/ })).toBeNull();
    expect(speichern().disabled).toBe(false);
    // Der Sammelknopf ist weg: es gibt keinen Abend ohne Event mehr.
    expect(sammel()).toBeNull();
  });

  it('NACHEINANDER: der zweite Abend wird erst geprüft und angelegt, wenn der erste durch ist', async () => {
    let frei: ((v: Awaited<ReturnType<typeof terminLegen>>) => void) | null = null;
    vi.mocked(terminLegen).mockImplementationOnce(
      () => new Promise((r) => (frei = r as typeof frei)),
    );
    zeigen();
    const f = await sammeln();
    waehle(f);
    fireEvent.click(within(f).getByRole('button', { name: '2 Events anlegen' }));
    await waitFor(() => expect(terminLegen).toHaveBeenCalledTimes(1));
    // Der erste Abend hängt – der zweite wurde noch nicht einmal geprüft.
    await new Promise((r) => setTimeout(r, 30));
    expect(schonImKalender).toHaveBeenCalledTimes(1);
    expect(terminLegen).toHaveBeenCalledTimes(1);
    expect(within(f).getByRole('button', { name: /Legt an … 1 von 2/ })).toBeTruthy();
    frei!({ art: 'angelegt', id: 700, events: { fehlend: [], unklar: false } });
    await waitFor(() => expect(terminLegen).toHaveBeenCalledTimes(2));
    expect(vi.mocked(terminLegen).mock.calls.map((c) => c[0].eintrag.tag)).toEqual([
      '2027-01-27',
      '2027-02-10',
    ]);
    await screen.findByRole('status');
  });

  it('ein Tag mit ähnlichem Termin: kein Anlegen für ihn, der andere Tag läuft, EINE Zusammenfassung', async () => {
    vi.mocked(schonImKalender).mockImplementation(async (e) =>
      e.tag === '2027-02-10' ? { id: 9, titel: 'Jugendabend', beginn: 'x' } : null,
    );
    zeigen();
    const f = await sammeln();
    waehle(f);
    fireEvent.click(within(f).getByRole('button', { name: '2 Events anlegen' }));
    const s = await screen.findByRole('status');
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(s.textContent).toContain('1 Event angelegt. Jetzt die Reihe speichern.');
    expect(s.textContent).toContain(
      'Am 10.02.2027 steht im Kalender „Jugend“ schon „Jugendabend“.',
    );
    expect(vi.mocked(terminLegen).mock.calls.map((c) => c[0].eintrag.tag)).toEqual(['2027-01-27']);
    // Der Abend ohne Treffer bleibt bei „Event wählen“.
    expect(screen.getAllByRole('button', { name: 'Event wählen' })).toHaveLength(1);
  });

  it('ein Fehler an einem Tag bricht den anderen nicht ab', async () => {
    vi.mocked(terminLegen).mockRejectedValueOnce(new ApiError(422, 'abgelehnt'));
    zeigen();
    const f = await sammeln();
    waehle(f);
    fireEvent.click(within(f).getByRole('button', { name: '2 Events anlegen' }));
    const s = await screen.findByRole('status');
    expect(s.textContent).toContain('1 Event angelegt.');
    expect(s.textContent).toContain('Am 27.01.2027 wurde nichts angelegt');
    expect(terminLegen).toHaveBeenCalledTimes(2);
  });
});

describe('Vorbelegung und Merken (Kalender, Eventvorlage)', () => {
  const KALENDER2 = [
    { id: 2, name: 'Bandproben' },
    { id: 4, name: 'Jugend' },
  ];
  /** Eine Reihe ohne jedes Event – die Vorbelegung aus der Reihe entfällt. */
  const ohneEvents = neueThemenreihe({
    ...reihe,
    zeilen: [neueZeile('b', '2027-01-27'), neueZeile('c', '2027-02-10')],
  });
  /** Was `GET /events` um den Tag des Abends „a“ liefert: das Event der Reihe in diesem Kalender. */
  const eventInKalender = (kalender: number) =>
    vi.mocked(ctDaten).mockResolvedValue([
      {
        id: 10,
        name: 'Bestehendes Event',
        startDate: '2027-01-13T18:30:00Z',
        calendar: { domainIdentifier: String(kalender) },
      },
    ]);
  const merke = (felder: Record<string, unknown>) =>
    localStorage.setItem(
      merkSchluessel(1),
      JSON.stringify({
        v: 1,
        felder: Object.fromEntries(Object.entries(felder).map(([k, w]) => [k, { w, t: 5 }])),
      }),
    );
  const gemerkt = () =>
    (
      JSON.parse(localStorage.getItem(merkSchluessel(1)) ?? '{"felder":{}}') as {
        felder: Record<string, { w: unknown }>;
      }
    ).felder;
  const kalenderWahl = (f: HTMLElement) => within(f).getByLabelText<HTMLSelectElement>('Kalender');
  const vorlageWahl = (f: HTMLElement) =>
    within(f).getByLabelText<HTMLSelectElement>('Eventvorlage');
  const oeffnen = async (r = reihe) => {
    zeigen(KALENDER, r);
    return einzeln(0);
  };

  beforeEach(() => vi.mocked(ladeSchreibKalender).mockResolvedValue(KALENDER2));

  it('(c) nichts bekannt: wie bisher der erste Kalender, die Vorlage bleibt leer', async () => {
    const f = await oeffnen(ohneEvents);
    expect(kalenderWahl(f).value).toBe('2');
    expect(vorlageWahl(f).value).toBe('');
    expect(anlegenKnopf(f).disabled).toBe(true);
  });

  it('(a) ein Event der Reihe liegt im Kalender 4: der ist vorgewählt – vor dem Gemerkten', async () => {
    eventInKalender(4);
    merke({ reiheKalender: 2 });
    const f = await oeffnen();
    await waitFor(() => expect(kalenderWahl(f).value).toBe('4'));
    expect(vi.mocked(ctDaten).mock.calls.some((c) => String(c[0]).startsWith('/events?'))).toBe(
      true,
    );
  });

  it('(a) liegt das Event in einem Kalender, der nicht zur Auswahl gehört: weiter mit dem Gemerkten', async () => {
    eventInKalender(9);
    merke({ reiheKalender: 4 });
    const f = await oeffnen();
    await waitFor(() => expect(kalenderWahl(f).value).toBe('4'));
  });

  it('(a) das Lesen der Events scheitert: keine Meldung, es geht mit (b)/(c) weiter', async () => {
    // Das erste Lesen gehört „Event wählen“ (ohne das gäbe es den Knopf nicht), das zweite der Vorbelegung.
    vi.mocked(ctDaten).mockResolvedValueOnce([]).mockRejectedValue(new ApiError(503, 'weg'));
    merke({ reiheKalender: 4 });
    const f = await oeffnen();
    await waitFor(() => expect(kalenderWahl(f).value).toBe('4'));
    expect(within(f).queryByRole('alert')).toBeNull();
  });

  it('(b) kein Event in der Reihe, aber ein gemerkter Kalender: der ist vorgewählt', async () => {
    merke({ reiheKalender: 4 });
    const f = await oeffnen(ohneEvents);
    expect(kalenderWahl(f).value).toBe('4');
  });

  it('(b) der gemerkte Kalender gibt es nicht mehr (oder nicht für diese Person): der erste', async () => {
    merke({ reiheKalender: 99 });
    const f = await oeffnen(ohneEvents);
    expect(kalenderWahl(f).value).toBe('2');
  });

  it('wer selbst wählt, behält seine Wahl', async () => {
    merke({ reiheKalender: 4 });
    const f = await oeffnen(ohneEvents);
    fireEvent.change(kalenderWahl(f), { target: { value: '2' } });
    expect(kalenderWahl(f).value).toBe('2');
  });

  it('die gemerkte Vorlage ist vorgewählt, Anlegen sofort möglich', async () => {
    merke({ reiheVorlage: 7 });
    const f = await oeffnen(ohneEvents);
    expect(vorlageWahl(f).value).toBe('7');
    expect(anlegenKnopf(f).disabled).toBe(false);
  });

  it('die gemerkte Vorlage 0 („Standard“) zählt – sie ist nicht „keine“', async () => {
    merke({ reiheVorlage: 0 });
    const f = await oeffnen(ohneEvents);
    expect(vorlageWahl(f).value).toBe('0');
    expect(anlegenKnopf(f).disabled).toBe(false);
  });

  it('die gemerkte Vorlage gibt es nicht mehr: leer wie bisher', async () => {
    merke({ reiheVorlage: 99 });
    const f = await oeffnen(ohneEvents);
    expect(vorlageWahl(f).value).toBe('');
    expect(anlegenKnopf(f).disabled).toBe(true);
  });

  it('gibt es genau eine Vorlage, ist sie vorgewählt – auch „Standard“ (0)', async () => {
    vi.mocked(ladeEventVorlagen).mockResolvedValue([{ id: 0, name: 'Standard' }]);
    const f = await oeffnen(ohneEvents);
    expect(vorlageWahl(f).value).toBe('0');
    expect(anlegenKnopf(f).disabled).toBe(false);
  });

  it('beim erfolgreichen Anlegen wird gemerkt, was gewählt war – je Person', async () => {
    const f = await oeffnen(ohneEvents);
    fireEvent.change(kalenderWahl(f), { target: { value: '4' } });
    waehle(f, '7');
    expect(gemerkt().reiheKalender).toBeUndefined();
    fireEvent.click(anlegenKnopf(f));
    await screen.findByRole('status');
    expect(gemerkt().reiheKalender.w).toBe(4);
    expect(gemerkt().reiheVorlage.w).toBe(7);
    expect(localStorage.getItem(merkSchluessel(2))).toBeNull();
  });

  it('die Vorlage „Standard“ (0) wird als 0 gemerkt', async () => {
    const f = await oeffnen(ohneEvents);
    waehle(f, '0');
    fireEvent.click(anlegenKnopf(f));
    await screen.findByRole('status');
    expect(gemerkt().reiheVorlage.w).toBe(0);
  });

  it('das nächste Fenster (nächster Abend) kommt schon vorbelegt', async () => {
    const f = await oeffnen(ohneEvents);
    fireEvent.change(kalenderWahl(f), { target: { value: '4' } });
    waehle(f, '7');
    fireEvent.click(anlegenKnopf(f));
    await screen.findByRole('status');
    const g = await einzeln();
    expect(kalenderWahl(g).value).toBe('4');
    expect(vorlageWahl(g).value).toBe('7');
    expect(anlegenKnopf(g).disabled).toBe(false);
  });

  it('scheitert das Anlegen, wird nichts gemerkt', async () => {
    vi.mocked(terminLegen).mockRejectedValue(new ApiError(422, 'abgelehnt'));
    const f = await oeffnen(ohneEvents);
    fireEvent.change(kalenderWahl(f), { target: { value: '4' } });
    waehle(f, '7');
    fireEvent.click(anlegenKnopf(f));
    await screen.findByRole('status');
    expect(gemerkt().reiheKalender).toBeUndefined();
    expect(gemerkt().reiheVorlage).toBeUndefined();
  });

  it('steht am Tag schon ein Termin (nichts angelegt), wird nichts gemerkt', async () => {
    vi.mocked(schonImKalender).mockResolvedValue({ id: 9, titel: 'Jugendabend', beginn: 'x' });
    const f = await oeffnen(ohneEvents);
    fireEvent.change(kalenderWahl(f), { target: { value: '4' } });
    waehle(f, '7');
    fireEvent.click(anlegenKnopf(f));
    await screen.findByRole('status');
    expect(gemerkt().reiheKalender).toBeUndefined();
  });

  it('der Hinweis: Dienste aus der Vorlage, Ablauf erst durch „In Events übertragen“', async () => {
    const f = await oeffnen(ohneEvents);
    expect(within(f).getByText(/Aus der Vorlage kommen die Dienste\./)).toBeTruthy();
    expect(within(f).queryByText(/Dienste und Ablauf/)).toBeNull();
  });
});

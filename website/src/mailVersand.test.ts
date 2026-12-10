import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import * as V from '@ui/ct/verbindung';
import * as MS from '@ui/ct/mailSenden';
import {
  EMPFAENGER_ART,
  empfaengerAusWerten,
  leitungSetzen,
  mailSchalterSetzen,
} from '@shared/website/mailWerte';
import { mailGruppe } from '@shared/website/mail';
import { WEBSITE_LEITUNG, WEBSITE_REDAKTEUR, type Zugang } from '@shared/website/zugang';
import { fakeSpeicher } from '@shared/website/speicher.testutil';
import {
  empfaengerNachziehen,
  mailAnLeitung,
  mailFreigaben,
  mailZurueck,
  type MailOrt,
} from './mailVersand';

/**
 * Das Senden der Mails im Freigabe-Weg (W3b-3) gegen ein nachgestelltes ChurchTools: Werte (Schalter, Leitung), Rollen und
 * Mitglieder der Website-Gruppe. Der Versand selbst (`mailSenden`, im Baustein getestet) ist hier ersetzt – wir prüfen, WAS an
 * WEN geht und welcher der fünf Ausgänge gemeldet wird. Die Werte entstehen mit den Schreibfunktionen, nicht als Literale.
 */
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
  ctAnfrage: vi.fn(),
  ctBasis: () => 'https://ecg.church.tools',
}));
vi.mock('@ui/ct/mailSenden', async (original) => ({
  ...(await original<typeof import('@ui/ct/mailSenden')>()),
  mailSenden: vi.fn(),
}));
const ct = vi.mocked(V);
const senden = vi.mocked(MS.mailSenden);

const MODUL = 7;
const ENTWUERFE = 20;
const GRUPPE = 344;
const O: MailOrt = {
  modul: MODUL,
  entwuerfe: ENTWUERFE,
  gruppe: GRUPPE,
  zugang: WEBSITE_REDAKTEUR,
};
const WERTE_PFAD = `/custommodules/${MODUL}/customdatacategories/${ENTWUERFE}/customdatavalues`;
const HELENE = { person: 1, name: 'Helene Wiebe', fenster: 'f1' };
const RITA = { person: 5, name: 'Rita Redakteurin', fenster: 'f2' };

/**
 * Wie auf der Test-Instanz gemessen (23.11.2026): `id` ist die `group_role` (daran hängen Rechte und der Wert
 * `website-leitung`), die Mitglieder tragen die `groupTypeRoleId`. Absichtlich verschiedene Zahlen – mit gleichen fiele die
 * Verwechslung nicht auf (so war es im ersten Bau).
 */
const ROLLEN_ROH = [
  { id: 3290, groupTypeRoleId: 16, name: 'Leiter', isLeader: true, isActive: true },
  { id: 3291, groupTypeRoleId: 17, name: 'Co-Leiter', isLeader: true, isActive: true },
  { id: 3287, groupTypeRoleId: 15, name: 'Mitarbeiter', isLeader: false, isActive: true },
];
const TYP = { 3290: 16, 3291: 17, 3287: 15 } as const;
const mitglied = (personId: number, rolle: number, email?: string, status = 'active') => ({
  personId,
  groupTypeRoleId: rolle,
  groupMemberStatus: status,
  person: { title: `Person ${personId}`, ...(email ? { email } : {}) },
});

/** Der Speicher der Kategorie „Entwürfe“ – gelesen über `ctDaten`, geschrieben über `ctAnfrage` (wie `modulPort`). */
let s: ReturnType<typeof fakeSpeicher>;
let mitglieder: unknown[];

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('BASE_URL', '/ccm/website/');
  s = fakeSpeicher();
  ct.ctAnfrage.mockImplementation((pfad: string, a?: { method?: string; body?: unknown }) =>
    s.port.schreibe(pfad, {
      method: a?.method as 'POST' | 'PUT' | 'DELETE',
      json: typeof a?.body === 'string' ? (JSON.parse(a.body) as unknown) : undefined,
      verweigert: '',
    }),
  );
  mitglieder = [
    mitglied(1, TYP[3290], 'helene@example.org'), // Leitung
    mitglied(2, TYP[3291]), // Co-Leitung
    mitglied(5, TYP[3287]), // Rita, Mitarbeiterin
    mitglied(6, TYP[3290], undefined, 'requested'), // nur angefragt – kein Mitglied
  ];
  ct.ctDaten.mockImplementation((pfad: string) => {
    if (pfad === WERTE_PFAD) return s.port.daten(pfad);
    if (pfad === `/groups/${GRUPPE}/roles`) return Promise.resolve(ROLLEN_ROH as never);
    return Promise.reject(new Error(`unerwartet: ${pfad}`));
  });
  ct.ctAlleSeiten.mockImplementation((pfad: string) =>
    pfad === `/groups/${GRUPPE}/members`
      ? Promise.resolve(mitglieder as never)
      : Promise.reject(new Error(`unerwartet: ${pfad}`)),
  );
  senden.mockResolvedValue({ bestaetigt: null });
});

/** Die Werte mit den echten Schreibfunktionen erzeugen (nicht als Literale). */
async function werteSetzen(opt: { leitung?: number[]; mail?: boolean }) {
  if (opt.leitung) await leitungSetzen(s.ort, opt.leitung);
  if (opt.mail !== undefined) await mailSchalterSetzen(s.ort, opt.mail);
}

const empfaenger = (nr = 0) => senden.mock.calls[nr][1].map((x) => x.personId);

describe('Einreichen und Löschen anfragen: Mail an die Leitung', () => {
  it('geht an die Leitung (Rollen aus dem Wert), nicht an den Handelnden; mit Link, Gruppe und Meldung bei „verweigert“', async () => {
    await werteSetzen({ leitung: [3290] });
    const r = await mailAnLeitung(
      O,
      { art: 'eingereicht', bereich: null, seite: 'Jugendabend' },
      RITA,
    );
    expect(r).toEqual({ art: 'gesendet' });
    expect(senden).toHaveBeenCalledTimes(1);
    expect(senden.mock.calls[0][0]).toBe(GRUPPE);
    expect(empfaenger()).toEqual([1]);
    expect(senden.mock.calls[0][2]).toBe('Website: „Jugendabend“ wartet auf Freigabe');
    expect(senden.mock.calls[0][3]).toContain('href="https://ecg.church.tools/ccm/website/"');
    expect(senden.mock.calls[0][4]?.verweigert).toMatch(/Mails über ChurchTools/);
  });

  it('die Adresse reist mit, wenn ChurchTools sie dem Leser zeigt – sonst nicht', async () => {
    await werteSetzen({ leitung: [3290, 3291] });
    await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA);
    expect(senden.mock.calls[0][1]).toEqual([
      { personId: 1, email: 'helene@example.org' },
      { personId: 2 },
    ]);
  });

  it('Löschen anfragen geht ebenfalls an die Leitung – mit eigenem Betreff', async () => {
    await mailAnLeitung(O, { art: 'loeschenAngefragt', bereich: null, seite: 'Alte Seite' }, RITA);
    expect(empfaenger()).toEqual([1, 2]);
    expect(senden.mock.calls[0][2]).toBe('Website: „Alte Seite“ – Löschen angefragt');
  });

  it('kein Wert: die Vorbelegung – die Rollen mit Leiter-Kennzeichen', async () => {
    await werteSetzen({});
    await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA);
    expect(empfaenger()).toEqual([1, 2]);
  });

  it('ein gespeicherter Wert geht der Vorbelegung vor', async () => {
    await werteSetzen({ leitung: [3287] });
    const r = await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, HELENE);
    expect(empfaenger()).toEqual([5]);
    expect(r).toEqual({ art: 'gesendet' });
  });

  it('sich selbst nicht: reicht die einzige Leitung selbst ein, ist niemand übrig – kein Aufruf, kein Fehler', async () => {
    mitglieder = [mitglied(1, TYP[3290]), mitglied(5, TYP[3287])];
    const r = await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, HELENE);
    expect(r).toEqual({ art: 'niemand' });
    expect(senden).not.toHaveBeenCalled();
  });

  it('Schalter aus: gar kein Aufruf – auch kein Lesen von Rollen und Mitgliedern', async () => {
    await werteSetzen({ mail: false });
    const r = await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA);
    expect(r).toEqual({ art: 'aus' });
    expect(senden).not.toHaveBeenCalled();
    expect(ct.ctAlleSeiten).not.toHaveBeenCalled();
  });

  it('Schalter ausdrücklich an: es geht', async () => {
    await werteSetzen({ mail: true });
    expect(
      (await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA)).art,
    ).toBe('gesendet');
  });

  it('Titel mit HTML: bleibt Text im Mailtext', async () => {
    await mailAnLeitung(
      O,
      { art: 'eingereicht', bereich: null, seite: '<script>x</script>' },
      RITA,
    );
    expect(senden.mock.calls[0][3]).not.toContain('<script>');
  });

  it('abgelehnt / kein Recht: „nicht verschickt“ mit Grund – und es wird nicht noch einmal versucht', async () => {
    senden.mockRejectedValue(
      new ApiError(422, 'ChurchTools hat die Mails nicht angenommen: Keine Empfänger'),
    );
    const r = await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA);
    expect(r).toEqual({
      art: 'nichtVerschickt',
      grund: 'ChurchTools hat die Mails nicht angenommen: Keine Empfänger',
    });
    expect(senden).toHaveBeenCalledTimes(1);
  });

  it('keine Antwort und nichts im Protokoll: „unklar“ – nichts wird wiederholt', async () => {
    senden.mockRejectedValue(new MS.UnklarObVerschickt());
    const r = await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA);
    expect(r).toEqual({ art: 'unklar' });
    expect(senden).toHaveBeenCalledTimes(1);
  });

  it('Schalter lässt sich nicht lesen (503): nicht verschickt – nie „an“ aus einem Aussetzer geraten', async () => {
    ct.ctDaten.mockRejectedValue(new ApiError(503, 'weg'));
    const r = await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA);
    expect(r.art).toBe('nichtVerschickt');
    expect(senden).not.toHaveBeenCalled();
  });

  it('Mitglieder lassen sich nicht lesen (403): nicht verschickt, mit Grund; die Handlung bleibt Sache des Aufrufers – hier wirft nichts', async () => {
    ct.ctAlleSeiten.mockRejectedValue(new ApiError(403, 'Mitglieder verborgen'));
    const r = await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'A' }, RITA);
    expect(r).toEqual({ art: 'nichtVerschickt', grund: 'Mitglieder verborgen' });
    expect(senden).not.toHaveBeenCalled();
  });

  it('keine Namen, IDs oder Adressen in console.*', async () => {
    const spaeher = [
      vi.spyOn(console, 'log'),
      vi.spyOn(console, 'warn'),
      vi.spyOn(console, 'error'),
    ];
    senden.mockRejectedValue(new MS.UnklarObVerschickt());
    await mailAnLeitung(O, { art: 'eingereicht', bereich: null, seite: 'Jugendabend' }, RITA);
    for (const s of spaeher) {
      expect(JSON.stringify(s.mock.calls)).not.toMatch(/Rita|Helene|helene@|Jugendabend/);
      s.mockRestore();
    }
  });
});

describe('Zurückgeben: Mail an den Einreichenden', () => {
  it('geht an die Person, die eingereicht hatte – ohne Mitglieder zu lesen; mit der Anmerkung', async () => {
    const r = await mailZurueck(
      O,
      { seite: 'Jugendabend', anmerkung: 'Foto tauschen.', einreicher: 5, bereich: null },
      HELENE,
    );
    expect(r).toEqual({ art: 'gesendet' });
    expect(senden.mock.calls[0][1]).toEqual([{ personId: 5 }]);
    expect(senden.mock.calls[0][2]).toBe('Website: „Jugendabend“ zurückgegeben');
    expect(senden.mock.calls[0][3]).toContain('Foto tauschen.');
    expect(ct.ctAlleSeiten).not.toHaveBeenCalled();
  });

  it('hat die Leitung selbst eingereicht, geht nichts an sich selbst', async () => {
    const r = await mailZurueck(
      O,
      { seite: 'A', anmerkung: 'x', einreicher: 1, bereich: null },
      HELENE,
    );
    expect(r).toEqual({ art: 'niemand' });
    expect(senden).not.toHaveBeenCalled();
  });

  it('Einreichender unbekannt: keine Mail', async () => {
    const r = await mailZurueck(
      O,
      { seite: 'A', anmerkung: 'x', einreicher: null, bereich: null },
      HELENE,
    );
    expect(r).toEqual({ art: 'niemand' });
  });

  it('Schalter aus: kein Aufruf', async () => {
    await werteSetzen({ mail: false });
    const r = await mailZurueck(
      O,
      { seite: 'A', anmerkung: 'x', einreicher: 5, bereich: null },
      HELENE,
    );
    expect(r).toEqual({ art: 'aus' });
    expect(senden).not.toHaveBeenCalled();
  });
});

describe('Freigeben: eine Mail je Person', () => {
  it('Alles freigeben: eine Mail je Einreichendem mit allen seinen Seiten – nicht eine je Seite', async () => {
    const r = await mailFreigaben(
      O,
      [
        { titel: 'A', einreicher: 5 },
        { titel: 'B', einreicher: 6 },
        { titel: 'C', einreicher: 5 },
      ],
      HELENE,
    );
    expect(r).toEqual({ art: 'gesendet' });
    expect(senden).toHaveBeenCalledTimes(2);
    expect(empfaenger(0)).toEqual([5]);
    expect(senden.mock.calls[0][2]).toBe('Website: 2 Seiten sind freigegeben');
    expect(senden.mock.calls[0][3]).toContain('„A“');
    expect(senden.mock.calls[0][3]).toContain('„C“');
    expect(empfaenger(1)).toEqual([6]);
    expect(senden.mock.calls[1][2]).toBe('Website: „B“ ist freigegeben');
  });

  it('eigene Seiten und Seiten ohne bekannten Einreichenden: keine Mail', async () => {
    const r = await mailFreigaben(
      O,
      [
        { titel: 'A', einreicher: 1 },
        { titel: 'B', einreicher: null },
      ],
      HELENE,
    );
    expect(r).toEqual({ art: 'niemand' });
    expect(senden).not.toHaveBeenCalled();
  });

  it('scheitert eine der Mails, bekommen die anderen ihre trotzdem – und „unklar“ geht vor „nicht verschickt“ vor „gesendet“', async () => {
    senden
      .mockResolvedValueOnce({ bestaetigt: null })
      .mockRejectedValueOnce(new ApiError(422, 'abgelehnt'))
      .mockRejectedValueOnce(new MS.UnklarObVerschickt());
    const r = await mailFreigaben(
      O,
      [
        { titel: 'A', einreicher: 5 },
        { titel: 'B', einreicher: 6 },
        { titel: 'C', einreicher: 7 },
      ],
      HELENE,
    );
    expect(senden).toHaveBeenCalledTimes(3);
    expect(r).toEqual({ art: 'unklar' });
    senden.mockReset();
    senden
      .mockResolvedValueOnce({ bestaetigt: null })
      .mockRejectedValueOnce(new ApiError(422, 'abgelehnt'));
    const r2 = await mailFreigaben(
      O,
      [
        { titel: 'A', einreicher: 5 },
        { titel: 'B', einreicher: 6 },
      ],
      HELENE,
    );
    expect(r2).toEqual({ art: 'nichtVerschickt', grund: 'abgelehnt' });
  });

  it('Schalter aus: kein Aufruf', async () => {
    await werteSetzen({ mail: false });
    const r = await mailFreigaben(O, [{ titel: 'A', einreicher: 5 }], HELENE);
    expect(r).toEqual({ art: 'aus' });
    expect(senden).not.toHaveBeenCalled();
  });
});

// ── W3b-4c: Mails je Bereich ─────────────────────────────────────────────────────────────────────────────────────────

/** Die Untergruppe „Jugend“ (W3b-4c). Rollen absichtlich mit anderen Zahlen als `group_role` und `groupTypeRoleId`. */
const JUGEND = 347;
const JUGEND_ROLLEN_ROH = [
  { id: 3323, groupTypeRoleId: 26, name: 'Leiter', isLeader: true, isActive: true },
  { id: 3324, groupTypeRoleId: 25, name: 'Mitarbeiter', isLeader: false, isActive: true },
];
const JONA = { person: 9, name: 'Jona Jugend', fenster: 'f3' }; // Redakteur, nur in „Jugend“
const BEREICH = { gruppe: JUGEND, name: 'Website – Jugend' };
/** Der Jugend-Redakteur: sieht nur „Jugend“, gibt nichts frei. */
const NUR_JUGEND: Zugang = { sieht: [JUGEND], leitet: [] };
let jugendMitglieder: unknown[];
/** Was ein Untergruppen-Redakteur von der Website-Gruppe sieht: nichts (`200 []`, Messung W3b-4-0). */
let websiteUnsichtbar = false;

function jugendLesbar() {
  jugendMitglieder = [
    mitglied(8, 26, 'jugendleiter@example.org'), // Leitung Jugend
    mitglied(9, 25), // Jona
  ];
  ct.ctDaten.mockImplementation((pfad: string) => {
    if (pfad === WERTE_PFAD) return s.port.daten(pfad);
    if (pfad === `/groups/${GRUPPE}/roles`)
      return Promise.resolve((websiteUnsichtbar ? [] : ROLLEN_ROH) as never);
    if (pfad === `/groups/${JUGEND}/roles`) return Promise.resolve(JUGEND_ROLLEN_ROH as never);
    return Promise.reject(new Error(`unerwartet: ${pfad}`));
  });
  ct.ctAlleSeiten.mockImplementation((pfad: string) => {
    if (pfad === `/groups/${GRUPPE}/members`)
      return Promise.resolve((websiteUnsichtbar ? [] : mitglieder) as never);
    if (pfad === `/groups/${JUGEND}/members`) return Promise.resolve(jugendMitglieder as never);
    return Promise.reject(new Error(`unerwartet: ${pfad}`));
  });
}

/** Die Leitung der Website öffnet die Erweiterung – so entsteht der Wert `website-empfaenger` (der echte Schreiber). */
async function leitungOeffnet(zugang: Zugang = WEBSITE_LEITUNG) {
  const vorher = websiteUnsichtbar;
  websiteUnsichtbar = false;
  await empfaengerNachziehen({ modul: MODUL, entwuerfe: ENTWUERFE, gruppe: GRUPPE }, zugang);
  websiteUnsichtbar = vorher;
}

const JONA_ORT: MailOrt = { ...O, zugang: NUR_JUGEND };

describe('W3b-4c: Einreichen einer Seite eines Bereichs', () => {
  beforeEach(() => {
    websiteUnsichtbar = true;
    jugendLesbar();
  });

  it('Jugend-Redakteur reicht ein: Mail an die Leitung der Jugend UND die der Website (aus dem Wert) – mit Bereich im Text', async () => {
    await leitungOeffnet();
    const r = await mailAnLeitung(
      JONA_ORT,
      { art: 'eingereicht', seite: 'Jugendabend', bereich: BEREICH },
      JONA,
    );
    expect(r).toEqual({ art: 'gesendet' });
    expect(empfaenger()).toEqual([8, 1, 2]);
    // Die Adresse aus der Live-Liste der Jugend reist mit; aus dem Wert kommen nur IDs.
    expect(senden.mock.calls[0][1][0]).toEqual({ personId: 8, email: 'jugendleiter@example.org' });
    expect(senden.mock.calls[0][3]).toContain(
      'Jona Jugend hat die Seite „Jugendabend“ im Bereich „Website – Jugend“ zur Prüfung eingereicht.',
    );
    expect(senden.mock.calls[0][2]).toBe('Website: „Jugendabend“ wartet auf Freigabe');
  });

  it('Löschen anfragen: dieselben Empfänger, der Text nennt den Bereich', async () => {
    await leitungOeffnet();
    await mailAnLeitung(
      JONA_ORT,
      { art: 'loeschenAngefragt', seite: 'Alte Seite', bereich: BEREICH },
      JONA,
    );
    expect(empfaenger()).toEqual([8, 1, 2]);
    expect(senden.mock.calls[0][3]).toContain(
      'die Seite „Alte Seite“ im Bereich „Website – Jugend“ zu löschen',
    );
  });

  it('sendet mit der Gruppe, in der der Redakteur Mitglied ist (Jugend) – nicht mit der Website', async () => {
    await leitungOeffnet();
    await mailAnLeitung(JONA_ORT, { art: 'eingereicht', seite: 'A', bereich: BEREICH }, JONA);
    expect(senden.mock.calls[0][0]).toBe(JUGEND);
    expect(senden.mock.calls[0][0]).toBe(mailGruppe(NUR_JUGEND, GRUPPE, JUGEND));
  });

  it('der Wert fehlt (die Leitung hat noch nicht geöffnet): kein Fehler, nur die Leitung der Jugend', async () => {
    const r = await mailAnLeitung(
      JONA_ORT,
      { art: 'eingereicht', seite: 'A', bereich: BEREICH },
      JONA,
    );
    expect(r).toEqual({ art: 'gesendet' });
    expect(empfaenger()).toEqual([8]);
  });

  it('die Leitung der Website reicht eine Jugend-Seite ein: der Jugend-Leiter bekommt sie, sie selbst nicht', async () => {
    websiteUnsichtbar = false;
    await leitungOeffnet();
    expect(empfaengerAusWerten(s.werte)).toEqual([1, 2]); // Helene steht selbst im Wert
    await mailAnLeitung(O, { art: 'eingereicht', seite: 'A', bereich: BEREICH }, HELENE);
    expect(empfaenger()).toEqual([8, 2]);
    expect(empfaenger()).not.toContain(HELENE.person);
  });

  it('wer in BEIDEN Leitungen steht, bekommt genau eine Mail – und als Handelnder keine', async () => {
    await leitungOeffnet();
    jugendMitglieder = [mitglied(1, 26), mitglied(8, 26)]; // Helene leitet auch die Jugend
    await mailAnLeitung(JONA_ORT, { art: 'eingereicht', seite: 'A', bereich: BEREICH }, JONA);
    expect(empfaenger()).toEqual([1, 8, 2]);
    senden.mockClear();
    await mailAnLeitung(O, { art: 'eingereicht', seite: 'A', bereich: BEREICH }, HELENE);
    expect(empfaenger()).toEqual([8, 2]);
  });

  it('die Rollen der Jugend-Leitung kommen aus ihrem eigenen Wert (`website-leitung` mit `gruppe`)', async () => {
    await leitungSetzen(s.ort, [3324], JUGEND); // „Mitarbeiter“ der Jugend sind hier die Leitung
    const r = await mailAnLeitung(
      { ...JONA_ORT, zugang: { sieht: [JUGEND, 400], leitet: [] } },
      { art: 'eingereicht', seite: 'A', bereich: BEREICH },
      { ...JONA, person: 77 },
    );
    expect(r.art).toBe('gesendet');
    expect(empfaenger()).toEqual([9]);
  });

  it.each([
    [403, 'Mitglieder verborgen', 'Mitglieder verborgen'],
    [503, 'weg', 'ChurchTools antwortet gerade nicht. Bitte versuch es gleich noch einmal.'],
  ])(
    'Mitglieder der Jugend unlesbar (%i): nicht verschickt mit Grund – auch nicht an die Website-Leitung',
    async (status, text, grund) => {
      await leitungOeffnet();
      ct.ctAlleSeiten.mockImplementation((pfad: string) =>
        pfad === `/groups/${JUGEND}/members`
          ? Promise.reject(new ApiError(status, text))
          : Promise.resolve([] as never),
      );
      const r = await mailAnLeitung(
        JONA_ORT,
        { art: 'eingereicht', seite: 'A', bereich: BEREICH },
        JONA,
      );
      expect(r).toEqual({ art: 'nichtVerschickt', grund });
      expect(senden).not.toHaveBeenCalled();
    },
  );

  it('Schalter aus: keine Mail, auch kein Lesen der Jugend', async () => {
    await leitungOeffnet();
    await werteSetzen({ mail: false });
    ct.ctAlleSeiten.mockClear();
    const r = await mailAnLeitung(
      JONA_ORT,
      { art: 'eingereicht', seite: 'A', bereich: BEREICH },
      JONA,
    );
    expect(r).toEqual({ art: 'aus' });
    expect(senden).not.toHaveBeenCalled();
    expect(ct.ctAlleSeiten).not.toHaveBeenCalled();
  });

  it('Zurückgeben und Freigeben: Absender-Gruppe nach dem Bereich der Seite (Leitung der Jugend, nicht in der Website)', async () => {
    const jugendLeitung: MailOrt = { ...O, zugang: { sieht: [JUGEND], leitet: [JUGEND] } };
    const ICH8 = { person: 8, name: 'Jugendleiter', fenster: 'f4' };
    await mailZurueck(
      jugendLeitung,
      { seite: 'A', anmerkung: 'x', einreicher: 9, bereich: JUGEND },
      ICH8,
    );
    expect(senden.mock.calls[0][0]).toBe(JUGEND);
    await mailFreigaben(jugendLeitung, [{ titel: 'A', einreicher: 9, bereich: JUGEND }], ICH8);
    expect(senden.mock.calls[1][0]).toBe(JUGEND);
    // Die Leitung der Website sendet immer mit der Website-Gruppe.
    await mailZurueck(
      { ...O, zugang: WEBSITE_LEITUNG },
      { seite: 'A', anmerkung: 'x', einreicher: 9, bereich: JUGEND },
      HELENE,
    );
    expect(senden.mock.calls[2][0]).toBe(GRUPPE);
  });

  it('Alles freigeben: je Person die Gruppe des Bereichs ihrer ersten Seite', async () => {
    const zwei: MailOrt = { ...O, zugang: { sieht: [JUGEND, 400], leitet: [JUGEND, 400] } };
    await mailFreigaben(
      zwei,
      [
        { titel: 'A', einreicher: 9, bereich: 400 },
        { titel: 'B', einreicher: 5, bereich: JUGEND },
        { titel: 'C', einreicher: 9, bereich: JUGEND },
      ],
      HELENE,
    );
    expect(senden.mock.calls.map((c) => [c[1][0].personId, c[0]])).toEqual([
      [9, 400],
      [5, JUGEND],
    ]);
  });
});

describe('W3b-4c: die Leitung der Website beim Öffnen festhalten (`empfaengerNachziehen`)', () => {
  const ORT = { modul: MODUL, entwuerfe: ENTWUERFE, gruppe: GRUPPE };

  it('die Leitung öffnet: der Wert steht danach – mit ihr selbst, sortiert', async () => {
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    expect(empfaengerAusWerten(s.werte)).toEqual([1, 2]);
    expect(s.schreibzugriffe()).toEqual(['POST']);
  });

  it('steht es schon so da, wird nichts geschrieben; weicht es ab, wird geändert (kein zweiter Wert)', async () => {
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    s.neuesLog();
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    expect(s.schreibzugriffe()).toEqual([]);
    mitglieder = [...mitglieder, mitglied(3, TYP[3291])];
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    expect(s.schreibzugriffe()).toEqual(['PUT 1']);
    expect(empfaengerAusWerten(s.werte)).toEqual([1, 2, 3]);
    expect(s.werte.filter((w) => w.value.includes(EMPFAENGER_ART))).toHaveLength(1);
  });

  it('nur wer die Website leitet: Redakteure, Leitung einer Untergruppe, kein Zugang – nichts gelesen, nichts geschrieben', async () => {
    for (const z of [WEBSITE_REDAKTEUR, { sieht: [JUGEND], leitet: [JUGEND] }, null]) {
      await empfaengerNachziehen(ORT, z);
    }
    expect(s.log).toEqual([]);
    expect(ct.ctAlleSeiten).not.toHaveBeenCalled();
  });

  it.each([
    ['Werte', WERTE_PFAD, 'daten'],
    ['Rollen', `/groups/${GRUPPE}/roles`, 'daten'],
    ['Mitglieder', `/groups/${GRUPPE}/members`, 'alle'],
  ] as const)(
    'Lesefehler (%s, 503): nicht schreiben – vorübergehend ist nicht leer; kein Fehler nach außen',
    async (_was, pfad, art) => {
      await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
      mitglieder = [mitglied(2, TYP[3291])]; // die Leitung hätte sich geändert
      s.neuesLog();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const fn = art === 'daten' ? ct.ctDaten : ct.ctAlleSeiten;
      const davor = fn.getMockImplementation()!;
      fn.mockImplementation(((p: string) =>
        p === pfad ? Promise.reject(new ApiError(503, 'weg')) : davor(p)) as never);
      await expect(empfaengerNachziehen(ORT, WEBSITE_LEITUNG)).resolves.toBeUndefined();
      expect(s.schreibzugriffe()).toEqual([]);
      expect(empfaengerAusWerten(s.werte)).toEqual([1, 2]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(warn.mock.calls)).not.toMatch(/344|Helene|example\.org|\b1\b/);
    },
  );

  it('Werte nur beim ERSTEN Lesen unlesbar (Aussetzer): nicht mit der Vorbelegung statt des gespeicherten Werts schreiben', async () => {
    await leitungSetzen(s.ort, [3287]); // der Admin hat „Mitarbeiter“ zur Leitung gemacht → Rita (5)
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    expect(empfaengerAusWerten(s.werte)).toEqual([5]);
    s.neuesLog();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const davor = ct.ctDaten.getMockImplementation()!;
    ct.ctDaten.mockImplementationOnce(() => Promise.reject(new ApiError(503, 'weg')));
    ct.ctDaten.mockImplementation(davor);
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    expect(s.schreibzugriffe()).toEqual([]);
    expect(empfaengerAusWerten(s.werte)).toEqual([5]);
  });

  it('leere Mitgliederliste (unsichtbar, 200 []): nicht schreiben – auch keinen leeren Wert', async () => {
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    s.neuesLog();
    mitglieder = [];
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    expect(s.schreibzugriffe()).toEqual([]);
    expect(empfaengerAusWerten(s.werte)).toEqual([1, 2]);
    // Ohne vorhandenen Wert ebenso: es entsteht keiner.
    s = fakeSpeicher();
    await empfaengerNachziehen(ORT, WEBSITE_LEITUNG);
    expect(s.werte).toEqual([]);
  });

  it('Schreiben scheitert: kein Fehler nach außen, nur eine Logzeile ohne Namen/IDs', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    s.steuerung.ausfall = (z) =>
      z.art === 'POST' ? Object.assign(new Error('kein Recht'), { status: 403 }) : undefined;
    await expect(empfaengerNachziehen(ORT, WEBSITE_LEITUNG)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(s.werte).toEqual([]);
  });
});

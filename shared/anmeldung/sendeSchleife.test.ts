import { describe, expect, it, vi } from 'vitest';
import { CT, antworten, einstellungen } from './senden.testdaten';
import { anmeldungAufbauen } from './senden';
import { EINLADUNG_BESCHREIBUNG, type EinladungKontakt } from './einladung';
import { ablaufMails } from './ablaeufe';
import { abmeldeOrtAusLink } from './oeffentlich';
import {
  LISTE_FEHLT,
  SendeProblem,
  UNKLAR,
  VORUEBERGEHEND,
  abschickenMit,
  bekannteMails,
  einladungAnmelden,
  problemAusStatus,
  signUpListe,
  type Netz,
  type Zugang,
} from './sendeSchleife';

const HEUTE = '2026-10-14';
const ORT = { gruppeId: 7, instanz: 'test.church.tools' };
const WAHL = { option: 0, extras: [] };

interface Aufruf {
  pfad: string;
  methode: string;
  body?: Record<string, unknown>;
}

/** Ein nachgestelltes ChurchTools: Gruppe mit Platz, Schlüssel nummeriert, Formular wie gemessen, `signup` nach Wunsch. */
function ct(
  o: {
    gruppe?: Record<string, unknown>;
    /** L6 (F4): Der n-te Lesevorgang `GET /publicgroups/7` liefert `gruppeFolge[n]` (der letzte bleibt) – das Nachsehen. */
    gruppeFolge?: (Record<string, unknown> | Error)[];
    formular?: Record<string, unknown>;
    signup?: (n: number) => unknown;
  } = {},
) {
  const aufrufe: Aufruf[] = [];
  let tokenNr = 0;
  let signups = 0;
  let gruppeGelesen = 0;
  const netz: Netz = (pfad, init) => {
    aufrufe.push({
      pfad,
      methode: init?.method ?? 'GET',
      body: init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    });
    if (pfad === '/publicgroups/7') {
      const folge = o.gruppeFolge;
      const g = folge ? folge[Math.min(gruppeGelesen++, folge.length - 1)] : o.gruppe;
      return g instanceof Error ? Promise.reject(g) : Promise.resolve({ data: { ...g } });
    }
    if (pfad.endsWith('/token')) return Promise.resolve({ data: { token: `T${++tokenNr}` } });
    if (pfad.includes('/form?'))
      return Promise.resolve({ data: { ...CT, signUpPersons: [], ...o.formular } });
    if (pfad.endsWith('/signup')) {
      const r = (o.signup ?? (() => ({ verificationNotice: false })))(++signups);
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    }
    return Promise.resolve(null);
  };
  return { netz, aufrufe };
}

const ANONYM: Zugang = { art: 'anonym' };
const login = (personIds: number[], ich = 100): Zugang => ({ art: 'login', ich, personIds });
const schicken = (netz: Netz, zugang: Zugang, basis: string | null = 'https://f.example/') =>
  abschickenMit(netz, zugang, ORT, einstellungen(), antworten(), WAHL, HEUTE, basis, { nr: 'N1' });
const signups = (a: Aufruf[]) => a.filter((x) => x.pfad.endsWith('/signup'));
const formWert = (f: { form: { id: unknown; value?: unknown }[] }, id: number) =>
  f.form.find((x) => String(x.id) === String(id))?.value;

describe('Zugang „anonym“ – so wie das öffentliche Formular es immer tat', () => {
  it('Schlüssel mit {}, jede Person neu (Namen), keine personId; Anfragen = Aufbau aus anmeldungAufbauen', async () => {
    const { netz, aufrufe } = ct();
    const r = await schicken(netz, ANONYM);
    expect(r.personen.map((p) => [p.name, p.ergebnis])).toEqual([
      ['Jonas Beispiel', 'angemeldet'],
      ['Lena Beispiel', 'angemeldet'],
    ]);
    // Alle Schlüssel leer; je Person einer, dazu einer für die Team-Mail.
    const token = aufrufe.filter((a) => a.pfad.endsWith('/token'));
    expect(token.map((a) => a.body)).toEqual([{}, {}, {}]);
    // Gegen den Erzeuger, nicht gegen ein Literal: Was geschickt wird, ist genau `anmeldungAufbauen` ohne Login.
    const soll = anmeldungAufbauen(einstellungen(), antworten(), WAHL, HEUTE, CT, {
      nr: 'N1',
      mitPlatz: [true, true],
    });
    const s = signups(aufrufe);
    expect(s.map((x) => (x.body!.forms as unknown[])[0])).toEqual(soll.forms);
    expect(s.every((x) => !('personId' in (x.body!.forms as object[])[0]))).toBe(true);
    expect(s[0].body).toMatchObject({
      token: 'T1',
      hasAcceptedPrivacyForSelf: true,
      signOutUrlTemplate: expect.stringContaining('$token'),
    });
    expect(s[0].body).not.toHaveProperty('hasAcceptedPrivacyForOther');
  });
});

describe('Zugang „login“ (L2, E112)', () => {
  it('jeder Schlüssel – auch der der Team-Mail – trägt die personId der angemeldeten Person', async () => {
    const { netz, aufrufe } = ct();
    await schicken(netz, login([100, 101], 100));
    const token = aufrufe.filter((a) => a.pfad.endsWith('/token'));
    expect(token).toHaveLength(3);
    expect(token.map((a) => a.body)).toEqual([
      { personId: 100 },
      { personId: 100 },
      { personId: 100 },
    ]);
  });

  it('je Person eine Anfrage mit ihrer personId; ohne Vor- und Nachnamen, mit der Mail', async () => {
    const { netz, aufrufe } = ct();
    await schicken(netz, login([100, 101], 100));
    const s = signups(aufrufe);
    expect(s).toHaveLength(2);
    const forms = s.map(
      (x) => (x.body!.forms as { personId: number; form: { id: string | number }[] }[])[0],
    );
    expect(forms.map((f) => f.personId)).toEqual([100, 101]);
    for (const f of forms) {
      // Feldnummern 2 und 3 = firstName/lastName in `CT`: ChurchTools kennt die Person.
      expect(formWert(f, 2)).toBeUndefined();
      expect(formWert(f, 3)).toBeUndefined();
      expect(formWert(f, 14)).toBe('maria@beispiel.test');
    }
  });

  it('privacyForSelf nur in der Form der angemeldeten Person, oben beide Einwilligungen (Messung L2-0 (h))', async () => {
    const { netz, aufrufe } = ct();
    await schicken(netz, login([100, 101], 100));
    const [erste, zweite] = signups(aufrufe);
    const ich = (
      erste.body!.forms as { form: { id: unknown; type: string; value: unknown }[] }[]
    )[0];
    const andere = (zweite.body!.forms as { form: { type: string }[] }[])[0];
    expect(ich.form.filter((x) => x.type === 'privacyForSelf')).toEqual([
      { id: 0, type: 'privacyForSelf', value: true },
    ]);
    expect(andere.form.some((x) => x.type === 'privacyForSelf')).toBe(false);
    // Das Häkchen des öffentlichen Formulars (`privacy`) gibt es im Login nicht.
    expect(ich.form.some((x) => x.type === 'privacy')).toBe(false);
    for (const x of [erste, zweite])
      expect(x.body).toMatchObject({
        hasAcceptedPrivacyForSelf: true,
        hasAcceptedPrivacyForOther: true,
      });
  });

  it('nur Ben angemeldet (ich nicht dabei): niemand trägt privacyForSelf', async () => {
    const { netz, aufrufe } = ct();
    await schicken(netz, login([101, 102], 100));
    const alle = signups(aufrufe).flatMap(
      (x) => (x.body!.forms as { form: { type: string }[] }[])[0].form,
    );
    expect(alle.some((x) => x.type === 'privacyForSelf')).toBe(false);
  });

  it('Gruppenfelder, Betrag und Auswahl stehen wie ohne Login bei der ersten Person (dieselbe Regel)', async () => {
    const { netz, aufrufe } = ct();
    await schicken(netz, login([100, 101]));
    const forms = signups(aufrufe).map(
      (x) => (x.body!.forms as { form: { id: unknown; value: unknown }[] }[])[0],
    );
    expect(formWert(forms[0], 585)).toBe('12,00 €');
    expect(formWert(forms[1], 585)).toBeUndefined();
    expect(formWert(forms[0], 609)).toBe('Nüsse');
  });

  it('die Mail je Person ist die, die ChurchTools schon hat – sonst die des Kontakts', async () => {
    const { netz, aufrufe } = ct({
      formular: {
        signUpPersons: [
          { person: { domainIdentifier: '101' }, formData: { email: 'lena@familie.test' } },
          { person: { domainIdentifier: '100' }, formData: {} },
        ],
      },
    });
    await schicken(netz, login([100, 101]));
    const forms = signups(aufrufe).map(
      (x) => (x.body!.forms as { form: { id: unknown; value: unknown }[] }[])[0],
    );
    expect(formWert(forms[0], 14)).toBe('maria@beispiel.test');
    expect(formWert(forms[1], 14)).toBe('lena@familie.test');
  });

  it('Ergebnis und Team-Mail nennen die Namen aus den Antworten (die Namen aus ChurchTools)', async () => {
    const { netz, aufrufe } = ct();
    const r = await schicken(netz, login([100, 101]));
    expect(r.personen.map((p) => p.name)).toEqual(['Jonas Beispiel', 'Lena Beispiel']);
    const mail = aufrufe.find((a) => a.pfad.endsWith('/mailToLeaders'))!;
    expect(String(mail.body!.message)).toContain('Jonas Beispiel');
  });

  it('ohne Adresse der Formular-Seite: weder Abmelde-Vorlage noch Link-Feld (ChurchTools-Seite gilt)', async () => {
    const { netz, aufrufe } = ct();
    await schicken(netz, login([100, 101]), null);
    for (const x of signups(aufrufe)) expect(x.body).not.toHaveProperty('signOutUrlTemplate');
  });

  it('fehlt die Nummer zu einer Person → nichts geschickt (PasstNicht wird zu einem Satz)', async () => {
    const { netz, aufrufe } = ct();
    await expect(schicken(netz, login([100]))).rejects.toThrow(SendeProblem);
    expect(signups(aufrufe)).toHaveLength(0);
  });
});

describe('Link zu „Deine Anmeldung“ – Sicherheit (15.12.2026)', () => {
  const LINK_FELD = 630;
  const mitLinkFeld = () => {
    const e = einstellungen();
    e.ctFelder = { ...e.ctFelder, schluessel: LINK_FELD };
    e.formularAdresse = 'https://f.example/';
    return e;
  };
  const formular = {
    form: [...CT.form, { id: LINK_FELD, type: 'custom', name: 'Anmelde-Schlüssel' }],
  };

  it('ins Feld nur der Schlüssel der Person – nie eine Adresse (das Ziel des Links baut die Mail)', async () => {
    const { netz, aufrufe } = ct({ formular });
    await abschickenMit(
      netz,
      ANONYM,
      ORT,
      mitLinkFeld(),
      antworten(),
      WAHL,
      HEUTE,
      'https://f.example/',
      {
        nr: 'N1',
      },
    );
    const s = signups(aufrufe);
    expect(s).toHaveLength(2);
    for (const x of s) {
      const f = (x.body!.forms as { form: { id: unknown; value?: unknown }[] }[])[0];
      expect(formWert(f, LINK_FELD)).toBe(x.body!.token);
    }
  });

  it('Mail + Feld zusammen: der Link öffnet „Deine Anmeldung“ dieser Gruppe mit dem Schlüssel der Person', async () => {
    const e = mitLinkFeld();
    const { netz, aufrufe } = ct({ formular });
    // Schlüssel so lang wie die echten (`abmeldeOrtAusLink` nimmt 8–64 Zeichen) – die Nachbildung zählt sonst „T1“.
    const echt: Netz = (pfad, init) =>
      pfad.endsWith('/token')
        ? Promise.resolve({ data: { token: 'Ab3_schluessel-01' } })
        : netz(pfad, init);
    await abschickenMit(echt, ANONYM, ORT, e, antworten(), WAHL, HEUTE, 'https://f.example/', {
      nr: 'N1',
    });
    const x = signups(aufrufe)[0];
    const feld = formWert(
      (x.body!.forms as { form: { id: unknown; value?: unknown }[] }[])[0],
      LINK_FELD,
    );
    const ph = '{{{groupMemberField.anmelde-schluessel}}}';
    const html = ablaufMails(
      e,
      'X',
      new Map([['Anmelde-Schlüssel', ph]]),
      undefined,
      false,
      undefined,
      ORT,
    ).platz.html;
    // So füllt ChurchTools die Mail: der Feldwert an die Stelle des Platzhalters.
    const ziel = /href="([^"]*)"/.exec(html.split(ph).join(String(feld)))![1];
    expect(ziel.startsWith('https://f.example/#')).toBe(true);
    expect(abmeldeOrtAusLink(new URL(ziel).hash)).toEqual({ ...ORT, token: x.body!.token });
  });
});

describe('Fehlerzweige – wie im Formular', () => {
  it('vorübergehend bei der ersten Person: Fehler mit „noch einmal versuchen“, nichts als angemeldet gemeldet', async () => {
    const { netz, aufrufe } = ct({ signup: () => new SendeProblem(VORUEBERGEHEND) });
    await expect(schicken(netz, login([100, 101]))).rejects.toThrow('noch einmal versuchen');
    expect(signups(aufrufe)).toHaveLength(1);
    // Keine Team-Mail für etwas, das nicht angemeldet wurde.
    expect(aufrufe.some((a) => a.pfad.endsWith('/mailToLeaders'))).toBe(false);
  });

  it('scheitert die zweite Person: die erste steht als angemeldet da, die zweite „offen“ mit der Meldung', async () => {
    const { netz } = ct({
      signup: (n) => (n === 2 ? new SendeProblem(VORUEBERGEHEND) : { verificationNotice: false }),
    });
    const r = await schicken(netz, login([100, 101]));
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['angemeldet', 'offen']);
    expect(r.meldung).toBe(VORUEBERGEHEND);
  });

  it('„Noch einmal“ schickt nur die offene Person', async () => {
    const { netz, aufrufe } = ct();
    const r = await abschickenMit(
      netz,
      login([100, 101]),
      ORT,
      einstellungen(),
      antworten(),
      WAHL,
      HEUTE,
      null,
      { nur: [1], nr: 'N1' },
    );
    expect(r.personen.map((p) => p.index)).toEqual([1]);
    expect((signups(aufrufe)[0].body!.forms as { personId: number }[])[0].personId).toBe(101);
  });

  it('voll und keine Warteliste: nichts wird geschickt', async () => {
    const { netz, aufrufe } = ct({ gruppe: { maxMemberCount: 5, currentMemberCount: 5 } });
    await expect(schicken(netz, login([100, 101]))).rejects.toThrow('kein Platz mehr');
    expect(signups(aufrufe)).toHaveLength(0);
  });

  it('voll mit Warteliste: Warteliste je Person', async () => {
    const { netz } = ct({
      gruppe: { maxMemberCount: 5, currentMemberCount: 5, allowWaitinglist: true },
    });
    const r = await schicken(netz, login([100, 101]));
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['warteliste', 'warteliste']);
  });

  it('die Team-Mail scheitert: die Anmeldung steht trotzdem (nur eine Warnung)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { netz } = ct();
    const echt = netz;
    const mitFehler: Netz = (pfad, init, texte) =>
      pfad.endsWith('/mailToLeaders') ? Promise.reject(new Error('500')) : echt(pfad, init, texte);
    const r = await schicken(mitFehler, login([100, 101]));
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['angemeldet', 'angemeldet']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('problemAusStatus – die Zweige einzeln', () => {
  const texte = {
    gesperrt: 'gesperrt',
    nichtGefunden: 'weg',
    abgelehnt: (m: string | null) => `abgelehnt ${m ?? '-'}`,
  };
  const satz = async (status: number) =>
    (await problemAusStatus(status, texte, () => Promise.resolve('Meldung'))).message;

  it('500 ist ein Fehler von ChurchTools, 429 und >500 „antwortet nicht“, 401/403 gesperrt, 404 je nach Aufruf', async () => {
    expect(await satz(500)).toContain('hat einen Fehler gemeldet');
    for (const s of [429, 502, 503, 504]) expect(await satz(s)).toBe(VORUEBERGEHEND);
    expect(await satz(401)).toBe('gesperrt');
    expect(await satz(403)).toBe('gesperrt');
    expect(await satz(404)).toBe('weg');
    expect(await satz(400)).toBe('abgelehnt Meldung');
  });
});

describe('bekannteMails', () => {
  it('liest nur eindeutige Adressen; sonst null (nie etwas Erratenes)', () => {
    const f = {
      data: {
        signUpPersons: [
          { person: { domainIdentifier: '1' }, formData: { email: ' a@b.de ' } },
          { person: { domainIdentifier: '2' }, formData: { email: 'kein-at' } },
          { person: { domainIdentifier: '3' }, formData: [{ name: 'email', value: 'x@y.de' }] },
        ],
      },
    };
    expect(bekannteMails(f, [1, 2, 3, 4])).toEqual(['a@b.de', null, null, null]);
    expect(bekannteMails(null, [1])).toEqual([null]);
  });
});

/** Eine Zeile aus `signUpPersons`, wie `personenAus` sie liest. */
const zeile = (id: number, status: string) => ({
  person: {
    title: `Person ${id}`,
    domainIdentifier: String(id),
    domainAttributes: { firstName: 'P' },
  },
  status,
});

describe('F5 (L6): im Login nie still die eigene Adresse für andere einsetzen', () => {
  it('keine Personenliste in der Antwort → nichts geschickt, eine verständliche Meldung', async () => {
    const { netz, aufrufe } = ct();
    const ohne: Netz = async (pfad, init, texte) => {
      const r = (await netz(pfad, init, texte)) as { data?: Record<string, unknown> } | null;
      if (pfad.includes('/form?') && r?.data) delete r.data.signUpPersons;
      return r;
    };
    await expect(schicken(ohne, login([100, 101]))).rejects.toThrow(LISTE_FEHLT);
    expect(signups(aufrufe)).toHaveLength(0);
    expect(aufrufe.some((a) => a.pfad.endsWith('/mailToLeaders'))).toBe(false);
  });

  it('ohne Login gibt es die Liste nie – das Formular schickt wie immer', async () => {
    const ohneListe: Netz = async (pfad, init) => {
      const r = (await ct().netz(pfad, init)) as { data?: Record<string, unknown> } | null;
      if (pfad.includes('/form?') && r?.data) delete r.data.signUpPersons;
      return r;
    };
    const r = await schicken(ohneListe, ANONYM);
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['angemeldet', 'angemeldet']);
  });

  it('die Liste ist da, aber eine Person hat keine Adresse: Rückfall auf die Adresse des Kontakts (wie bisher)', async () => {
    const { netz, aufrufe } = ct({ formular: { signUpPersons: [zeile(100, 'IN_GROUP')] } });
    await schicken(netz, login([100, 101]));
    const forms = signups(aufrufe).map(
      (x) => (x.body!.forms as { form: { id: unknown; value: unknown }[] }[])[0],
    );
    expect(formWert(forms[1], 14)).toBe('maria@beispiel.test');
  });

  it('signUpListe: eine Liste (in data oder daneben) – sonst null', () => {
    expect(signUpListe({ data: { signUpPersons: [] } })).toEqual([]);
    expect(signUpListe({ signUpPersons: [1] })).toEqual([1]);
    expect(signUpListe({ data: {} })).toBeNull();
    expect(signUpListe({ data: { signUpPersons: 'x' } })).toBeNull();
    expect(signUpListe(null)).toBeNull();
  });
});

describe('F4 (L6): Zeitüberschreitung nach dem Abschicken heißt „unklar“, nicht „nichts passiert“', () => {
  const unklar = () => new SendeProblem(VORUEBERGEHEND, true);
  const stand = (a: string, b: string) => [zeile(100, a), zeile(101, b)];

  it('problemAusStatus: >500 außer 500 ist unklar; 429 und 500 nicht', async () => {
    const t = { gesperrt: 'g', abgelehnt: () => 'a' };
    for (const status of [502, 503, 504])
      expect((await problemAusStatus(status, t, async () => null)).unklar).toBe(true);
    for (const status of [429, 500, 400, 401, 403, 404])
      expect((await problemAusStatus(status, t, async () => null)).unklar).toBe(false);
    expect(new SendeProblem('x').unklar).toBe(false);
  });

  it('ohne Login: der eigene Satz mit „erst ins Postfach schauen“, nichts als angemeldet gemeldet', async () => {
    const { netz, aufrufe } = ct({ signup: () => unklar() });
    const f = await schicken(netz, ANONYM).catch((x: unknown) => x);
    expect(f).toBeInstanceOf(SendeProblem);
    expect((f as SendeProblem).message).toBe(UNKLAR);
    expect(UNKLAR).toContain('E-Mail-Postfach');
    expect(UNKLAR).not.toContain('Deine Angaben sind noch da');
    expect(signups(aufrufe)).toHaveLength(1);
    expect(aufrufe.some((a) => a.pfad.endsWith('/mailToLeaders'))).toBe(false);
  });

  it('Login: Nachsehen zeigt IN_GROUP (vorher nicht) → angemeldet, die nächste Person geht weiter', async () => {
    const { netz, aufrufe } = ct({
      gruppeFolge: [
        { signUpPersons: stand('NOT_CLICKED', 'NOT_CLICKED') },
        { signUpPersons: stand('IN_GROUP', 'NOT_CLICKED') }, // das Nachsehen (die erste Zeile ist der Stand beim Laden)
      ],
      signup: (n) => (n === 1 ? unklar() : { verificationNotice: false }),
    });
    const r = await schicken(netz, login([100, 101]));
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['angemeldet', 'angemeldet']);
    expect(signups(aufrufe)).toHaveLength(2);
  });

  it('Login: REQUESTED nach dem Nachsehen → Warteliste („angefragt“)', async () => {
    const { netz } = ct({
      gruppeFolge: [
        { signUpPersons: stand('NOT_CLICKED', 'NOT_CLICKED') },
        { signUpPersons: stand('REQUESTED', 'NOT_CLICKED') },
      ],
      signup: (n) => (n === 1 ? unklar() : { verificationNotice: false }),
    });
    const r = await schicken(netz, login([100, 101]));
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['warteliste', 'angemeldet']);
  });

  it('Login: das Nachsehen findet nichts (oder die Person stand schon vorher drin) → UNKLAR, kein Beleg', async () => {
    const leer = ct({
      gruppeFolge: [{ signUpPersons: stand('NOT_CLICKED', 'NOT_CLICKED') }],
      signup: () => unklar(),
    });
    await expect(schicken(leer.netz, login([100, 101]))).rejects.toThrow(UNKLAR);
    const schonDrin = ct({
      gruppeFolge: [{ signUpPersons: stand('IN_GROUP', 'NOT_CLICKED') }],
      signup: () => unklar(),
    });
    await expect(schicken(schonDrin.netz, login([100, 101]))).rejects.toThrow(UNKLAR);
  });

  it('R2-1: Ein Leiter steht schon vorher als IN_GROUP da – nach einem unklaren Fehler zählt er NICHT als neu angemeldet', async () => {
    const { netz } = ct({
      gruppeFolge: [{ signUpPersons: stand('IN_GROUP', 'NOT_CLICKED') }],
      signup: () => unklar(),
    });
    const mitLeitung = { ...einstellungen(), leitung: [100] };
    await expect(
      abschickenMit(netz, login([100, 101]), ORT, mitLeitung, antworten(), WAHL, HEUTE, null, {
        nr: 'N1',
      }),
    ).rejects.toThrow(UNKLAR);
  });

  it('Login: scheitert das Nachsehen selbst, bleibt es bei UNKLAR – nie bei „nichts passiert“', async () => {
    const { netz } = ct({
      gruppeFolge: [
        { signUpPersons: stand('NOT_CLICKED', 'NOT_CLICKED') },
        new SendeProblem(VORUEBERGEHEND, true),
      ],
      signup: () => unklar(),
    });
    await expect(schicken(netz, login([100, 101]))).rejects.toThrow(UNKLAR);
  });

  it('scheitert die zweite Person unklar: die erste steht da, die zweite „offen“ mit dem Satz', async () => {
    const { netz } = ct({ signup: (n) => (n === 2 ? unklar() : { verificationNotice: false }) });
    const r = await schicken(netz, ANONYM);
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['angemeldet', 'offen']);
    expect(r.meldung).toBe(UNKLAR);
  });

  it('ein Fehler OHNE Merkmal (429, vor dem Abschicken) bleibt „noch einmal versuchen“', async () => {
    const { netz } = ct({ signup: () => new SendeProblem(VORUEBERGEHEND) });
    await expect(schicken(netz, login([100, 101]))).rejects.toThrow(VORUEBERGEHEND);
  });

  it('auch ein unklarer Fehler VOR dem signup (Schlüssel) bleibt der alte Satz', async () => {
    const { netz } = ct();
    const beiToken: Netz = (pfad, init, texte) =>
      pfad.endsWith('/token') ? Promise.reject(unklar()) : netz(pfad, init, texte);
    const f = await schicken(beiToken, ANONYM).catch((x: unknown) => x);
    expect((f as SendeProblem).message).toBe(VORUEBERGEHEND);
  });
});

describe('Einladung in die Einladungsgruppe (L6, F2/F6b, E121)', () => {
  const KONTAKT: EinladungKontakt = { vor: 'Maria', nach: 'Beispiel', mail: 'maria@beispiel.test' };
  const EG = 9;
  const gruppeMit = (modus: string | undefined, note: string | null = EINLADUNG_BESCHREIBUNG) => ({
    id: EG,
    information: { note },
    settings: modus ? { emailVerificationMode: modus } : {},
  });
  const FORM_EG = {
    form: [
      { id: 2, type: 'person', name: 'firstName' },
      { id: 3, type: 'person', name: 'lastName' },
      { id: 14, type: 'person', name: 'email' },
      { id: -2, type: 'privacy', name: 'privacy' },
    ],
  };
  function netzMit(gruppe: unknown, signup: unknown = { verificationNotice: false }) {
    const aufrufe: Aufruf[] = [];
    const netz: Netz = (pfad, init) => {
      aufrufe.push({
        pfad,
        methode: init?.method ?? 'GET',
        body: init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
      });
      if (pfad === `/publicgroups/${EG}`) return Promise.resolve({ data: gruppe });
      if (pfad.endsWith('/token')) return Promise.resolve({ data: { token: 'E1' } });
      if (pfad.includes('/form?')) return Promise.resolve({ data: FORM_EG });
      if (pfad.endsWith('/signup')) return Promise.resolve(signup);
      return Promise.resolve(null);
    };
    return { netz, aufrufe };
  }
  const muster = (a: Aufruf[]) => a.map((x) => `${x.methode} ${x.pfad}`);

  it('`all`: nur der Schlüssel mit der Adresse – Ergebnis `link`, kein Formular, kein signup', async () => {
    const { netz, aufrufe } = netzMit(gruppeMit('all'));
    expect(await einladungAnmelden(netz, EG, KONTAKT)).toBe('link');
    expect(muster(aufrufe)).toEqual([`GET /publicgroups/${EG}`, `POST /publicgroups/${EG}/token`]);
    expect(aufrufe[1].body).toEqual({ email: KONTAKT.mail });
  });

  it('F6b: keine Einladungsgruppe (Kennung fehlt) → gescheitert, NICHTS geschickt (auch kein Schlüssel)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const note of [
      null,
      'Eine ganz andere öffentliche Gruppe',
      `x ${EINLADUNG_BESCHREIBUNG}`,
    ]) {
      const { netz, aufrufe } = netzMit(gruppeMit('all', note));
      expect(await einladungAnmelden(netz, EG, KONTAKT)).toBe('gescheitert');
      expect(muster(aufrufe)).toEqual([`GET /publicgroups/${EG}`]);
    }
  });

  it('`all` ohne Adresse des Kontakts → gescheitert, kein Schlüssel', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { netz, aufrufe } = netzMit(gruppeMit('all'));
    expect(await einladungAnmelden(netz, EG, { ...KONTAKT, mail: '' })).toBe('gescheitert');
    expect(muster(aufrufe)).toEqual([`GET /publicgroups/${EG}`]);
  });

  it('`existing` (Altbestand): der bisherige Weg – Schlüssel, Formular, signup; bekannt → bestaetigen', async () => {
    const { netz, aufrufe } = netzMit(gruppeMit('existing'));
    expect(await einladungAnmelden(netz, EG, KONTAKT)).toBe('eingeladen');
    expect(muster(aufrufe)).toEqual([
      `GET /publicgroups/${EG}`,
      `POST /publicgroups/${EG}/token`,
      `GET /publicgroups/${EG}/form?token=E1`,
      `POST /publicgroups/${EG}/signup`,
    ]);
    expect(aufrufe[1].body).toEqual({});
    const bekannt = netzMit(gruppeMit('existing'), { verificationNotice: true });
    expect(await einladungAnmelden(bekannt.netz, EG, KONTAKT)).toBe('bestaetigen');
  });

  it('ein unbekannter Modus (oder keiner) → gescheitert, nichts geschickt; wirft nie', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const modus of ['irgendwas', undefined]) {
      const { netz, aufrufe } = netzMit(gruppeMit(modus));
      expect(await einladungAnmelden(netz, EG, KONTAKT)).toBe('gescheitert');
      expect(aufrufe).toHaveLength(1);
    }
    const kaputt: Netz = () => Promise.reject(new Error('Netz'));
    expect(await einladungAnmelden(kaputt, EG, KONTAKT)).toBe('gescheitert');
  });

  it('scheitert der Schlüssel bei `all` (503), ist es gescheitert – die Anmeldung bleibt unberührt', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { netz } = netzMit(gruppeMit('all'));
    const fehler: Netz = (pfad, init, texte) =>
      pfad.endsWith('/token')
        ? Promise.reject(new SendeProblem(VORUEBERGEHEND, true))
        : netz(pfad, init, texte);
    expect(await einladungAnmelden(fehler, EG, KONTAKT)).toBe('gescheitert');
  });
});

describe('Leitung bestätigt jede Anmeldung (H3)', () => {
  const an = { autoAccept: false, signUpCountsTowardsSeats: true, allowWaitinglist: true };
  const stand = (a: string, b: string) => [
    { person: { domainIdentifier: '100', title: 'Jonas' }, status: a },
    { person: { domainIdentifier: '101', title: 'Lena' }, status: b },
  ];
  const auf = (a: Aufruf[]) =>
    signups(a).map((x) =>
      formWert((x.body!.forms as { form: { id: unknown; value?: unknown }[] }[])[0], 588),
    );

  it('mit Platz angefragt statt angemeldet, ohne Platz auf der Warteliste – die Antwort von ChurchTools ist dieselbe', async () => {
    const { netz, aufrufe } = ct({
      gruppeFolge: [
        { ...an, maxMemberCount: 10, currentMemberCount: 9 },
        { ...an, maxMemberCount: 10, currentMemberCount: 10 },
      ],
    });
    const r = await schicken(netz, ANONYM);
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['angefragt', 'warteliste']);
    expect(r.anfrage).toBe(true);
    // Die Team-Mail sagt es genauso.
    const mail = aufrufe.find((a) => a.pfad.endsWith('/mailToLeaders'))!.body!.message;
    expect(mail).toContain('**Jonas Beispiel** (angefragt)');
    expect(mail).toContain('**Lena Beispiel** (Warteliste)');
  });

  it('hält eine Anfrage keinen Platz, zählen alle im Betrag – auch bei nur einem freien Platz', async () => {
    const { netz, aufrufe } = ct({
      gruppe: { ...an, signUpCountsTowardsSeats: false, maxMemberCount: 10, currentMemberCount: 9 },
    });
    const r = await schicken(netz, ANONYM);
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['angefragt', 'angefragt']);
    expect(auf(aufrufe)[0]).toMatch(/Gesamt: 12,00/);
    expect(auf(aufrufe)[0]).not.toMatch(/Warteliste/);
  });

  it('der Tag der Anmeldung steht in der Aufschlüsselung der ersten Person – ohne H3 nie', async () => {
    const mit = ct({ gruppe: an });
    await schicken(mit.netz, ANONYM);
    expect(auf(mit.aufrufe)).toEqual([
      expect.stringMatching(/\nAnmeldung vom 14\.10\.2026$/),
      undefined,
    ]);
    const ohne = ct({ gruppe: { ...an, autoAccept: true } });
    const r = await schicken(ohne.netz, ANONYM);
    expect(auf(ohne.aufrufe)[0]).not.toMatch(/Anmeldung vom/);
    expect(r).not.toHaveProperty('anfrage');
  });

  it('kostet es nichts, gibt es keine Aufschlüsselung und keinen Tag', async () => {
    const { netz, aufrufe } = ct({ gruppe: an });
    const gratis = einstellungen();
    gratis.preis.grundpreis.betragCent = 0;
    await abschickenMit(netz, ANONYM, ORT, gratis, antworten(), WAHL, HEUTE, null);
    expect(auf(aufrufe)).toEqual([undefined, undefined]);
  });

  it('schon bekannt: erst per Mail bestätigen – und danach nur angefragt', async () => {
    const { netz } = ct({ gruppe: an, signup: () => ({ verificationNotice: true }) });
    const r = await schicken(netz, ANONYM);
    expect(r.personen.map((p) => p.ergebnis)).toEqual(['bestaetigen', 'bestaetigen']);
    expect(r.anfrage).toBe(true);
  });

  it('Login, unklarer Fehler: REQUESTED heißt mit Platz angefragt, ohne Platz Warteliste', async () => {
    const lauf = async (voll: boolean) => {
      const g = { ...an, maxMemberCount: 10, currentMemberCount: voll ? 10 : 5 };
      const { netz } = ct({
        gruppeFolge: [
          { ...g, signUpPersons: stand('NOT_CLICKED', 'NOT_CLICKED') },
          { ...g, signUpPersons: stand('REQUESTED', 'NOT_CLICKED') },
        ],
        signup: (n) =>
          n === 1 ? new SendeProblem(VORUEBERGEHEND, true) : { verificationNotice: false },
      });
      return (await schicken(netz, login([100, 101]))).personen.map((p) => p.ergebnis);
    };
    expect(await lauf(false)).toEqual(['angefragt', 'angefragt']);
    expect(await lauf(true)).toEqual(['warteliste', 'warteliste']);
  });
});

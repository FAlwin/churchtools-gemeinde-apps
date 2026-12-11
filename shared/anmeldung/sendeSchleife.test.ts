import { describe, expect, it, vi } from 'vitest';
import { CT, antworten, einstellungen } from './senden.testdaten';
import { anmeldungAufbauen } from './senden';
import {
  SendeProblem,
  VORUEBERGEHEND,
  abschickenMit,
  bekannteMails,
  problemAusStatus,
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
    formular?: Record<string, unknown>;
    signup?: (n: number) => unknown;
  } = {},
) {
  const aufrufe: Aufruf[] = [];
  let tokenNr = 0;
  let signups = 0;
  const netz: Netz = (pfad, init) => {
    aufrufe.push({
      pfad,
      methode: init?.method ?? 'GET',
      body: init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    });
    if (pfad === '/publicgroups/7') return Promise.resolve({ data: { ...o.gruppe } });
    if (pfad.endsWith('/token')) return Promise.resolve({ data: { token: `T${++tokenNr}` } });
    if (pfad.includes('/form?')) return Promise.resolve({ data: { ...CT, ...o.formular } });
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

import { describe, expect, it } from 'vitest';
import { anmeldungenAus, mitgliederstandAus, type PersonDaten } from './liste';
import { einladenAlterUnbekannt, einladenZiel, istKind, kontaktPerson, KIND_UNTER } from './zugang';
import {
  personenSortiert,
  personZeilen,
  personZellText,
  sortiert,
  spaltenKatalog,
  vorgabeWahl,
  zellText,
  ZUGANG_SPALTE,
} from './tabelle';
import {
  filterAntworten,
  filterArt,
  passtAnmeldung,
  passtPerson,
  personenSpalte,
} from './tabellenFilter';
import {
  einladungStatusAus,
  moechteZugangIds,
  zugangRelevant,
  zugangZustand,
  ZUGANG_TEXT,
  ZUGANG_TON,
  ZUGANG_ZUSTAENDE,
  type EinladungStatus,
} from './zugangStatus';
import { FELDER, HEUTE, STICHTAG, absage, dazu, e, mitglieder } from './liste.testdaten';

/**
 * **Zugang zu ChurchTools** (L5) – gegen die Erzeuger: Die Anmeldungen entstehen aus dem, was das Formular schreibt
 * (`liste.testdaten.ts`) und laufen durch `mitgliederstandAus` + `anmeldungenAus`, nicht durch handgeschriebene Listen.
 */
const person = (
  name: string,
  mehr: { geburtstag?: string | null; einladung?: EinladungStatus | null } = {},
): PersonDaten => ({
  name,
  email: 'maria@beispiel.test',
  geburtstag: mehr.geburtstag === undefined ? null : mehr.geburtstag,
  adresse: null,
  ...(mehr.einladung === undefined ? {} : { einladung: mehr.einladung }),
});

/** Eine Anmeldung mit zwei Personen (Nr. 10 = erste/Kontakt, 11) – Einstellung und Daten der Personen frei wählbar. */
function anmeldung(
  wer: 'einzeln' | 'familie' | 'kinder',
  erste: PersonDaten,
  zweite: PersonDaten,
  moechte: ReadonlySet<number> | null = new Set(),
) {
  const x = { ...e(), wer, einladungGruppe: 899 };
  const roh = mitglieder('AAAAAA', [true, true], 10);
  const personen = new Map([
    [10, erste],
    [11, zweite],
  ]);
  const stand = mitgliederstandAus(roh, [], FELDER, new Set([35]), personen, moechte);
  const [a] = anmeldungenAus(x, stand, STICHTAG);
  return { x, a };
}

describe('Zustand je Person (zugangZustand)', () => {
  it('liest nur die drei Werte von ChurchTools – alles andere ist „unbekannt“, nicht geraten', () => {
    expect(einladungStatusAus('not_invited')).toBe('not_invited');
    expect(einladungStatusAus('pending')).toBe('pending');
    expect(einladungStatusAus('accepted')).toBe('accepted');
    for (const x of [undefined, null, '', 'Pending', 'invited', 1, {}])
      expect(einladungStatusAus(x)).toBeNull();
  });

  it('Vorrang: angenommen > eingeladen > Mitglied der Einladungsgruppe > sonst', () => {
    for (const imGruppe of [true, false, null]) {
      expect(zugangZustand('accepted', imGruppe)).toBe('hat');
      expect(zugangZustand('pending', imGruppe)).toBe('eingeladen');
    }
    expect(zugangZustand('not_invited', true)).toBe('moechte');
    expect(zugangZustand('not_invited', false)).toBe('kein');
  });

  it('Einladungsgruppe nicht lesbar: „nicht eingeladen“ bleibt sicher „kein Zugang“ (gemessen: Leitung liest sie leer)', () => {
    expect(zugangZustand('not_invited', null)).toBe('kein');
  });

  it('ist der Status unbekannt, gibt es keinen Zustand – kein geratenes Etikett', () => {
    expect(zugangZustand(null, true)).toBeNull();
    expect(zugangZustand(null, false)).toBeNull();
  });

  it('jeder Zustand hat Wort, Farbe aus den vorhandenen und seinen Platz in der Reihenfolge', () => {
    for (const z of ZUGANG_ZUSTAENDE) {
      expect(ZUGANG_TEXT[z]).toBeTruthy();
      expect(['neutral', 'blau', 'gruen']).toContain(ZUGANG_TON[z]);
    }
    expect(ZUGANG_ZUSTAENDE).toHaveLength(Object.keys(ZUGANG_TEXT).length);
    expect(zugangRelevant({})).toBe(false);
    expect(zugangRelevant({ einladungGruppe: 899 })).toBe(true);
  });

  it('wer in der Einladungsgruppe „möchte“: aktive Mitglieder, ohne Leitung, Wartende und Beendete', () => {
    const ids = moechteZugangIds(
      [
        { personId: 1, groupTypeRoleId: 32, groupMemberStatus: 'active' },
        { personId: 2, groupTypeRoleId: 32, groupMemberStatus: 'waiting' },
        { personId: 3, groupTypeRoleId: 35, groupMemberStatus: 'active' },
        { personId: 4, groupTypeRoleId: 32, groupMemberStatus: 'requested' },
        { groupTypeRoleId: 32, groupMemberStatus: 'active' },
        {
          personId: 5,
          groupTypeRoleId: 32,
          groupMemberStatus: 'active',
          memberEndDate: '2026-10-20',
        },
      ],
      new Set([35]),
    );
    expect([...ids]).toEqual([1]);
  });

  it('kommt aus dem Erzeuger bis in die ListenPerson (alle vier Zustände, Vorrang gilt)', () => {
    const { a } = anmeldung(
      'familie',
      person('Maria', { einladung: 'pending' }),
      person('Jonas', { einladung: 'not_invited' }),
      new Set([10, 11]),
    );
    // Maria steht auch in der Gruppe – „eingeladen“ geht vor „möchte“.
    expect(a.personen.map((p) => p.zugang)).toEqual(['eingeladen', 'moechte']);
    const b = anmeldung(
      'familie',
      person('Maria', { einladung: 'accepted' }),
      person('Jonas', { einladung: 'not_invited' }),
    ).a;
    expect(b.personen.map((p) => p.zugang)).toEqual(['hat', 'kein']);
  });

  it('Gruppe nicht lesbar: angenommen/eingeladen bleiben, „nicht eingeladen“ wird „kein Zugang“', () => {
    const { a } = anmeldung(
      'familie',
      person('Maria', { einladung: 'accepted' }),
      person('Jonas', { einladung: 'not_invited' }),
      null,
    );
    expect(a.personen[0].zugang).toBe('hat');
    expect(a.personen[1].zugang).toBe('kein');
  });

  it('Person nicht lesbar (kein Eintrag/unbekannter Status) → kein Zustand', () => {
    const { a } = anmeldung(
      'familie',
      person('Maria'),
      person('Jonas', { einladung: null }),
      new Set([10, 11]),
    );
    expect(a.personen.every((p) => !('zugang' in p))).toBe(true);
  });
});

describe('Wen die Einladung trifft (E118)', () => {
  const ALT = '1985-03-03';
  const KIND = '2019-02-02';

  it('kein Kind → die Person selbst (Erwachsene in „Einzelpersonen“)', () => {
    const { x, a } = anmeldung(
      'einzeln',
      person('Maria', { geburtstag: ALT, einladung: 'not_invited' }),
      person('Tom', { geburtstag: '1990-01-01', einladung: 'not_invited' }),
    );
    expect(einladenZiel(x, a, 11, HEUTE)).toMatchObject({ art: 'selbst', nochmal: false });
    expect(einladenZiel(x, a, 10, HEUTE)).toMatchObject({ art: 'selbst' });
  });

  it('„Kinder anmelden“: jede Person ist ein Kind, der Kontakt ist kein Mitglied → nur der Hinweis', () => {
    const { x, a } = anmeldung(
      'kinder',
      person('Jonas', { geburtstag: ALT, einladung: 'not_invited' }),
      person('Lena', { geburtstag: KIND, einladung: 'not_invited' }),
    );
    // Selbst mit Geburtsdatum eines Erwachsenen: Bei „Kinder anmelden“ gilt jede Person als Kind.
    expect(einladenZiel(x, a, 10, HEUTE)).toEqual({ art: 'kontaktFehlt' });
    expect(einladenZiel(x, a, 11, HEUTE)).toEqual({ art: 'kontaktFehlt' });
  });

  it('„Weitere Personen“: ein Kind → der Kontakt (erste Person); „eingeladen“ heißt „noch einmal“', () => {
    const f = anmeldung(
      'familie',
      person('Maria', { geburtstag: ALT, einladung: 'not_invited' }),
      person('Lena', { geburtstag: KIND, einladung: 'not_invited' }),
    );
    const z = einladenZiel(f.x, f.a, 11, HEUTE);
    expect(z).toMatchObject({ art: 'kontakt', nochmal: false });
    expect(z.art === 'kontakt' && z.ziel.personId).toBe(10);
    const g = anmeldung(
      'familie',
      person('Maria', { geburtstag: ALT, einladung: 'pending' }),
      person('Lena', { geburtstag: KIND }),
    );
    expect(einladenZiel(g.x, g.a, 11, HEUTE)).toMatchObject({ art: 'kontakt', nochmal: true });
  });

  it('Ziel hat schon einen Zugang → nichts anzubieten (selbst und über den Kontakt)', () => {
    const f = anmeldung(
      'familie',
      person('Maria', { geburtstag: ALT, einladung: 'accepted' }),
      person('Lena', { geburtstag: KIND, einladung: 'not_invited' }),
    );
    expect(einladenZiel(f.x, f.a, 10, HEUTE)).toEqual({ art: 'hatZugang' });
    expect(einladenZiel(f.x, f.a, 11, HEUTE)).toEqual({ art: 'hatZugang' });
  });

  it('Alter unbekannt (L6, F3): wer ohne Alter als Erwachsene gilt, wird eingeladen – mit `alterUnbekannt` für die Warnung', () => {
    // „Einzeln“: Person ohne Geburtstag → selbst, aber mit Warnung; mit Geburtstag ohne.
    const einzeln = anmeldung(
      'einzeln',
      person('Maria', { einladung: 'not_invited' }),
      person('Tom', { geburtstag: '1990-01-01', einladung: 'not_invited' }),
    );
    expect(einladenZiel(einzeln.x, einzeln.a, 10, HEUTE)).toMatchObject({
      art: 'selbst',
      alterUnbekannt: true,
    });
    expect(einladenZiel(einzeln.x, einzeln.a, 11, HEUTE)).not.toHaveProperty('alterUnbekannt');
    // „Weitere Personen“: ein Kind → der Kontakt; kennt man dessen Alter nicht, warnt es, sonst nicht.
    const ohne = anmeldung(
      'familie',
      person('Maria', { einladung: 'not_invited' }),
      person('Jonas', { geburtstag: KIND, einladung: 'not_invited' }),
    );
    expect(einladenZiel(ohne.x, ohne.a, 11, HEUTE)).toMatchObject({
      art: 'kontakt',
      alterUnbekannt: true,
    });
    const mit = anmeldung(
      'familie',
      person('Maria', { geburtstag: ALT, einladung: 'not_invited' }),
      person('Jonas', { geburtstag: KIND, einladung: 'not_invited' }),
    );
    expect(einladenZiel(mit.x, mit.a, 11, HEUTE)).not.toHaveProperty('alterUnbekannt');
    // Ein unlesbarer Geburtstag ist auch „unbekannt“; Zugang vorhanden → weiter nichts anzubieten.
    const kaputt = anmeldung(
      'einzeln',
      person('Maria', { geburtstag: 'bald', einladung: 'not_invited' }),
      person('Tom', { geburtstag: '1990-01-01', einladung: 'accepted' }),
    );
    expect(einladenZiel(kaputt.x, kaputt.a, 10, HEUTE)).toMatchObject({ alterUnbekannt: true });
    expect(einladenZiel(kaputt.x, kaputt.a, 11, HEUTE)).toEqual({ art: 'hatZugang' });
    expect(einladenAlterUnbekannt('Maria')).toBe(
      'Das Alter von Maria ist nicht bekannt. Lade nur ein, wer mindestens 16 Jahre alt ist.',
    );
  });

  it('weitere Person ohne bekanntes Alter gilt als Kind; die erste ohne Alter nicht', () => {
    const f = anmeldung(
      'familie',
      person('Maria', { einladung: 'not_invited' }),
      person('Jonas', { einladung: 'not_invited' }),
    );
    expect(einladenZiel(f.x, f.a, 10, HEUTE)).toMatchObject({ art: 'selbst' });
    const z = einladenZiel(f.x, f.a, 11, HEUTE);
    expect(z).toMatchObject({ art: 'kontakt' });
    expect(z.art === 'kontakt' && z.ziel.personId).toBe(10);
  });

  it('die Grenze: 15 ist ein Kind, 16 nicht – am Stichtag UND heute', () => {
    expect(KIND_UNTER).toBe(16);
    // am Stichtag (20.11.2026) 16, heute (17.10.2026) noch 15 → Kind (die strengere Lesart).
    const f = anmeldung(
      'familie',
      person('Maria', { geburtstag: ALT, einladung: 'not_invited' }),
      person('Jule', { geburtstag: '2010-11-01', einladung: 'not_invited' }),
    );
    expect(f.a.personen[1].alter).toBe(16);
    expect(istKind(f.x, f.a, f.a.personen[1], HEUTE)).toBe(true);
    // schon heute 16 → kein Kind.
    expect(istKind(f.x, f.a, f.a.personen[1], '2026-11-20')).toBe(false);
    // am Stichtag erst 15 → Kind.
    const g = anmeldung(
      'familie',
      person('Maria', { geburtstag: ALT }),
      person('Jule', { geburtstag: '2010-12-01' }),
    );
    expect(g.a.personen[1].alter).toBe(15);
    expect(istKind(g.x, g.a, g.a.personen[1], '2027-01-01')).toBe(true);
  });

  it('Kontakt selbst ein Kind (unter 16) → kein Einladen, nur der Hinweis', () => {
    const f = anmeldung(
      'familie',
      person('Maria', { geburtstag: '2012-01-01', einladung: 'not_invited' }),
      person('Lena', { geburtstag: KIND, einladung: 'not_invited' }),
    );
    expect(einladenZiel(f.x, f.a, 11, HEUTE)).toEqual({ art: 'kontaktFehlt' });
    expect(einladenZiel(f.x, f.a, 10, HEUTE)).toEqual({ art: 'kontaktFehlt' });
  });

  it.each([
    ['Absage ohne Übergabe', false],
    ['Absage MIT Übergabe (Kontakt, Unterschrift, Zahlung gehen an die andere Person)', true],
  ])(
    'Kontakt hat abgesagt (%s) → die Person, bei der jetzt Platz 1 steht, ist NICHT der Kontakt – ein Kind ohne Geburtstag wird nicht eingeladen',
    (_, uebergabe) => {
      const x = { ...e(), wer: 'familie' as const, einladungGruppe: 899 };
      const roh = mitglieder('AAAAAA', [true, true], 10);
      const [maria, kind] = roh;
      if (uebergabe) {
        // Wie `uebergabeAn`: Die Felder der ersten Person (Kontakt, Unterschrift, Betrag …) stehen jetzt bei der zweiten.
        const eigene = new Set((kind.fields ?? []).map((f) => f.id));
        kind.fields = [
          ...(kind.fields ?? []),
          ...(maria.fields ?? []).filter((f) => !eigene.has(f.id)),
        ];
      }
      const verlauf = [
        dazu(10, '2026-10-19'),
        dazu(11, '2026-10-19'),
        absage(maria, '2026-10-20', 10),
      ];
      const personen = new Map<number, PersonDaten>([
        [11, person('Jonas', { einladung: 'not_invited' })],
      ]);
      const stand = mitgliederstandAus([kind], verlauf, FELDER, new Set([35]), personen, new Set());
      const [a] = anmeldungenAus(x, stand, STICHTAG);
      expect(a.personen.map((p) => p.personId)).toEqual([11]);
      // Der Erzeuger kennt den Kontakt nicht mehr …
      expect(kontaktPerson(x, a)).toBeNull();
      // … also gilt das Kind ohne Geburtstag als Kind und es gibt keinen Kontakt zum Einladen.
      expect(einladenZiel(x, a, 11, HEUTE)).toEqual({ art: 'kontaktFehlt' });
    },
  );

  it('Person nicht (mehr) in der Anmeldung → nur der Hinweis', () => {
    const f = anmeldung(
      'einzeln',
      person('Maria', { geburtstag: ALT }),
      person('Tom', { geburtstag: ALT }),
    );
    expect(einladenZiel(f.x, f.a, 999, HEUTE)).toEqual({ art: 'kontaktFehlt' });
  });
});

describe('Spalte „Zugang zu ChurchTools“ (L5)', () => {
  const lage = () =>
    anmeldung(
      'familie',
      person('Maria', { geburtstag: '1985-03-03', einladung: 'accepted' }),
      person('Jonas', { geburtstag: '2017-05-01', einladung: 'not_invited' }),
      new Set([11]),
    );

  it('es gibt sie nur, wo die Gemeinde eine Einladungsgruppe hat – je Anmeldung und je Person, in der Vorgabe sichtbar', () => {
    const { x } = lage();
    for (const modus of ['anmeldung', 'person'] as const) {
      expect(spaltenKatalog(x, modus).map((c) => c.schluessel)).toContain(ZUGANG_SPALTE);
      expect(vorgabeWahl(x, modus).aus).not.toContain(ZUGANG_SPALTE);
      expect(
        spaltenKatalog({ ...x, einladungGruppe: undefined }, modus).map((c) => c.schluessel),
      ).not.toContain(ZUGANG_SPALTE);
    }
  });

  it('Zelle: je Person das Wort, je Anmeldung die Zustände der Personen (jeder einmal)', () => {
    const { x, a } = lage();
    expect(personZeilen([a]).map((z) => personZellText(x, ZUGANG_SPALTE, z))).toEqual([
      'hat Zugang',
      'möchte Zugang',
    ]);
    expect(zellText(x, ZUGANG_SPALTE, a)).toBe('möchte Zugang · hat Zugang');
  });

  it('Sortieren: das Dringendste (möchte Zugang) zuerst, ohne Zustand hinten', () => {
    const { x, a } = lage();
    const z = personZeilen([a]);
    expect(
      personenSortiert(x, z, { schluessel: ZUGANG_SPALTE, absteigend: false }).map(
        (y) => y.p.personId,
      ),
    ).toEqual([11, 10]);
    const ohne = anmeldung(
      'familie',
      person('Maria', { geburtstag: '1985-03-03' }),
      person('Jonas', { geburtstag: '2017-05-01' }),
    ).a;
    expect(sortiert(x, [ohne, a], { schluessel: ZUGANG_SPALTE, absteigend: false })).toEqual([
      a,
      ohne,
    ]);
  });

  it('Filter: Art „antworten“ mit den vier Worten; prüft je Person (auch je Anmeldung: eine Person genügt)', () => {
    const { x, a } = lage();
    expect(filterArt(x, ZUGANG_SPALTE)).toBe('antworten');
    expect(filterArt({ ...x, einladungGruppe: undefined }, ZUGANG_SPALTE)).toBeNull();
    expect(filterAntworten(x, ZUGANG_SPALTE)).toEqual([
      'möchte Zugang',
      'eingeladen',
      'hat Zugang',
      'kein Zugang',
    ]);
    expect(personenSpalte(x, ZUGANG_SPALTE)).toBe(true);
    const f = [{ spalte: ZUGANG_SPALTE, werte: ['möchte Zugang'] }];
    expect(passtAnmeldung(x, f, a)).toBe(true);
    expect(passtPerson(x, f, { x: a, p: a.personen[0] })).toBe(false);
    expect(passtPerson(x, f, { x: a, p: a.personen[1] })).toBe(true);
    expect(passtAnmeldung(x, [{ spalte: ZUGANG_SPALTE, werte: ['eingeladen'] }], a)).toBe(false);
  });
});

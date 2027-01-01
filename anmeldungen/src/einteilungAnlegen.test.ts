import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { Angehalten, OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { CT_FELDNAME_MAX } from '@shared/anmeldung/formular';
import type { FeldKandidat } from '@shared/anmeldung/einteilungLesen';
import type { EinteilungWert } from '@shared/anmeldung/einteilungAblage';
import { einteilungNeu, feldUebernehmen } from './einteilungAnlegen';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { VERANSTALTUNG, mitglied, nachbau } from './einteilungCt.testutil';

const WO = { id: VERANSTALTUNG, e: neueEinstellungen('einfach'), schon: [] };

vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof V>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

let n: ReturnType<typeof nachbau>;
const ct = () => n.ct;
beforeEach(() => {
  n = nachbau();
  n.anschliessen(vi.mocked(V));
});

describe('einteilungNeu', () => {
  it('Auswahlfeld nur für das Team, nicht im Formular, dazu der Wert', async () => {
    const feld = await einteilungNeu(WO, ' Zelte ', ['Eins', ' Zwei ']);
    expect(ct().geschrieben[0].body).toEqual({
      name: 'Zelte',
      fieldTypeCode: 'select',
      securityLevel: 3,
      useInRegistrationForm: false,
      requiredInRegistrationForm: false,
      options: [{ name: 'Eins' }, { name: 'Zwei' }],
    });
    expect(ct().wert()).toMatchObject([{ feld }]);
  });

  it('fragt das Formular nach Mitarbeitern, ist die Antwort gleich gewählt – sonst zählt nur die Leitung', async () => {
    await einteilungNeu(WO, 'Zelte');
    expect(ct().wert()).toMatchObject([{ personen: { mitarbeiter: null } }]);
    ct().feld(60, 'Ich komme als …', 'select', ['Teilnehmer', 'Mitarbeiter']);
    const nummer = ct().felder.get(60)!.options![1].id;
    await einteilungNeu(WO, 'Zimmer');
    expect(ct().wert()[1]).toMatchObject({
      personen: { mitarbeiter: { feld: 60, antworten: [nummer] } },
    });
  });

  it('passen zwei Fragen, entscheidet das Team: nur die Leitung', async () => {
    ct().feld(60, 'Ich komme als …', 'select', ['Teilnehmer', 'Mitarbeiter']);
    ct().feld(61, 'Ich esse mit als …', 'select', ['Mitarbeiter', 'Gast']);
    await einteilungNeu(WO, 'Zimmer');
    expect(ct().wert()[0]).toMatchObject({ personen: { mitarbeiter: null } });
  });

  it.each(['auswahl', 'text'] as const)(
    'übernommenes Feld (%s): derselbe Vorschlag wie bei einem neuen',
    async (art) => {
      ct().mitglieder = [mitglied(1, { 50: 'Rot' })];
      ct().feld(50, 'Stamm', art === 'text' ? 'text' : 'select', art === 'text' ? [] : ['Rot']);
      ct().feld(60, 'Ich komme als …', 'select', ['Teilnehmer', 'Mitarbeiter']);
      await feldUebernehmen(
        WO,
        { id: 50, name: 'Stamm', art, gruppen: [], personen: 1 },
        OHNE_WARTEN,
      );
      expect(ct().wert()[0]).toMatchObject({
        personen: {
          mitarbeiter: { feld: 60, antworten: [ct().felder.get(60)!.options![1].id] },
        },
      });
    },
  );

  it('eine andere Einteilung mit einer Gruppe „Mitarbeiter“ ist keine Frage', async () => {
    const zelte = await einteilungNeu(WO, 'Zelte', ['Mitarbeiter']);
    await einteilungNeu({ ...WO, schon: [zelte] }, 'Zimmer', ['Mitarbeiter']);
    expect(
      ct()
        .wert()
        .map((w) => (w as unknown as EinteilungWert).personen.mitarbeiter),
    ).toEqual([null, null]);
  });

  it('ohne Gruppen: ein Auswahlfeld ohne Antworten (nimmt ChurchTools an, gemessen 31.12.2026)', async () => {
    const feld = await einteilungNeu(WO, 'Zelte');
    expect(ct().geschrieben[0].body.options).toEqual([]);
    expect(ct().wert()).toMatchObject([{ feld, gruppen: {} }]);
  });

  const unlesbar = () => {
    ct().werte = [
      {
        id: 500,
        dataCategoryId: 90,
        value: JSON.stringify({
          art: `anmeldungen-einteilung-${VERANSTALTUNG}`,
          fassung: 1,
          version: 1,
          inhalt: { einteilungen: 'kaputt' },
        }),
      },
    ];
  };

  it.each<[string, () => void, string, number]>([
    ['Name leer', () => {}, ' ', 422],
    ['Name zu lang', () => {}, 'x'.repeat(CT_FELDNAME_MAX + 1), 422],
    ['kein Recht', () => (ct().rechte['+admin group member fields'] = false), 'Zelte', 403],
    ['Ablage fehlt', () => (ct().kategorien = []), 'Zelte', 403],
    ['Wert unlesbar', unlesbar, 'Zelte', 422],
    ['Name belegt', () => ct().feld(50, 'Zelte', 'text'), ' zelte ', 422],
    ['Name eines Systemfelds', () => {}, 'Betrag', 422],
  ])('%s → kein Schreibaufruf', async (_fall, davor, name, status) => {
    davor();
    await expect(einteilungNeu(WO, name, ['A'])).rejects.toMatchObject({ status });
    expect(ct().geschrieben).toEqual([]);
  });

  it('doppelte oder leere Gruppennamen → kein Schreibaufruf', async () => {
    for (const gruppen of [
      ['A', ' a'],
      ['A', ''],
    ])
      await expect(einteilungNeu(WO, 'Zelte', gruppen)).rejects.toMatchObject({
        status: 422,
      });
    expect(ct().geschrieben).toEqual([]);
  });
});

describe('feldUebernehmen', () => {
  const kandidat = (art: FeldKandidat['art']): FeldKandidat => ({
    id: 50,
    name: 'Stamm',
    art,
    gruppen: [],
    personen: 0,
  });

  it('Auswahl: nur der Wert, das Feld bleibt; beim zweiten Mal wird nichts geschrieben', async () => {
    ct().feld(50, 'Stamm', 'select', ['Rot']);
    expect(await feldUebernehmen(WO, kandidat('auswahl'), OHNE_WARTEN)).toEqual({
      feld: 50,
      ausgang: null,
    });
    expect(ct().geschrieben.map((g) => g.aufruf)).toEqual([
      'POST /custommodules/7/customdatacategories/90/customdatavalues',
    ]);
    // Inzwischen eingeteilt: Farben, Marken usw. dürfen nicht zurückgesetzt werden.
    ct().werte[0].value = ct().werte[0].value.replace('"leiter":[]', '"leiter":[7]');
    ct().geschrieben = [];
    await feldUebernehmen(WO, kandidat('auswahl'), OHNE_WARTEN);
    expect(ct().geschrieben).toEqual([]);
    expect(ct().wert()).toMatchObject([{ feld: 50, leiter: [7] }]);
  });

  it.each(['auswahl', 'text'] as const)(
    '%s mit höherer Sicherheitsstufe, als man sieht → kein Schreibaufruf',
    async (art) => {
      ct().feld(50, 'Stamm', art === 'text' ? 'text' : 'select', ['Rot']);
      ct().felder.get(50)!.securityLevel = 4;
      ct().mitglieder = [mitglied(1, { 50: 'Rot' })];
      await expect(feldUebernehmen(WO, kandidat(art), OHNE_WARTEN)).rejects.toMatchObject({
        status: 403,
      });
      expect(ct().geschrieben).toEqual([]);
    },
  );

  describe('Text', () => {
    beforeEach(() => {
      ct().feld(50, 'Stamm', 'text');
      ct().mitglieder = [
        mitglied(1, { 50: 'Blau' }),
        mitglied(2, { 50: ' blau ' }),
        mitglied(3, { 50: 'Rot' }),
        mitglied(4, { 50: 'Grün' }, { groupMemberStatus: 'waiting' }),
        mitglied(5, { 50: '' }),
      ];
    });
    const felderVorher = () =>
      structuredClone(ct().mitglieder.map((m) => ct().value(m.personId, 50)));

    it('neues Auswahlfeld, Personen zugeordnet, Textfeld unverändert', async () => {
      const vorher = felderVorher();
      const { feld, ausgang } = await feldUebernehmen(WO, kandidat('text'), OHNE_WARTEN);
      const neu = ct().felder.get(feld)!;
      expect(neu.name).toBe('Stamm (2)');
      expect(neu.options!.map((o) => o.name)).toEqual(['Blau', 'Rot']);
      const [blau, rot] = neu.options!.map((o) => o.id);
      expect([1, 2, 3, 4, 5].map((p) => ct().value(p, feld))).toEqual([
        blau,
        blau,
        rot,
        null,
        null,
      ]);
      expect(ausgang).toMatchObject({ fehler: null, gespeichert: 3 });
      expect(felderVorher()).toEqual(vorher);
      expect(ct().felder.get(50)).toMatchObject({ name: 'Stamm', fieldTypeCode: 'text' });
    });

    it('das neue Feld ist nie für mehr Leute sichtbar als das Textfeld', async () => {
      ct().felder.get(50)!.securityLevel = 4;
      ct().rechte['+see group member fields'] = 4;
      ct().rechte['+edit group member fields'] = 4;
      const { feld } = await feldUebernehmen(WO, kandidat('text'), OHNE_WARTEN);
      expect(ct().felder.get(feld)!.securityLevel).toBe(4);
    });

    it('mittendrin angehalten → der Rest bleibt offen', async () => {
      let schritte = 0;
      const lauf: Lauf = {
        ...OHNE_WARTEN,
        schritt: (tun) => (++schritte > 1 ? Promise.reject(new Angehalten()) : tun()),
      };
      const { feld, ausgang } = await feldUebernehmen(WO, kandidat('text'), lauf);
      expect([1, 2, 3].map((p) => ct().value(p, feld) !== null)).toEqual([true, false, false]);
      expect(ausgang!.fehler).toBeInstanceOf(Angehalten);
      expect(Object.keys(ausgang!.arbeit.jetzt.zu)).toEqual(['1', '2', '3']);
      expect(Object.keys(ausgang!.arbeit.basis.zu)).toEqual(['1']);
    });

    it('niemand hat etwas eingetragen → kein Schreibaufruf', async () => {
      ct().mitglieder = [mitglied(1)];
      await expect(feldUebernehmen(WO, kandidat('text'), OHNE_WARTEN)).rejects.toMatchObject({
        status: 422,
      });
      expect(ct().geschrieben).toEqual([]);
    });

    it('ohne Recht → kein Schreibaufruf', async () => {
      ct().rechte['+admin group member fields'] = false;
      await expect(feldUebernehmen(WO, kandidat('text'), OHNE_WARTEN)).rejects.toMatchObject({
        status: 403,
      });
      expect(ct().geschrieben).toEqual([]);
    });

    it('Feld inzwischen kein Textfeld mehr → kein Schreibaufruf', async () => {
      ct().feld(50, 'Stamm', 'select', ['A']);
      await expect(feldUebernehmen(WO, kandidat('text'), OHNE_WARTEN)).rejects.toMatchObject({
        status: 422,
      });
      expect(ct().geschrieben).toEqual([]);
    });
  });
});

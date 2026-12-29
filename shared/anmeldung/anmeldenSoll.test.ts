import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  RECHTE_ANMELDEN,
  anmeldenAus,
  anmeldenLageAus,
  anmeldenNummer,
  anmeldenPunkte,
  anmeldenVorschlag,
  istKinderGruppe,
  niemandFuerAnmelden,
  nochZuSpeichern,
  speichernPunkt,
} from './anmeldenSoll';
import { EINLADEN_RECHT_AUTH_ID } from './einladung';

const STATUS = [
  { id: 0, name: 'unknown' },
  { id: 1, name: 'status.friend', nameTranslated: 'Freund' },
  { id: 2, name: 'status.potential', nameTranslated: 'Interessent' },
  { id: 3, name: 'status.member', nameTranslated: 'Mitglied' },
  { id: 4, name: 'status.delete', nameTranslated: 'zu löschen' },
];
const DEFINITIONEN = {
  modules: [{ key: 'anmelden', permissions: [{ key: 'view', authId: 2100 }] }],
};

describe('Soll gegen die Tabelle „Anmelden und Einladung“ der Anleitung', () => {
  it('dieselben Rechte, dieselbe Nummer', () => {
    const text = readFileSync(
      fileURLToPath(new URL('../../docs/betrieb/ANMELDUNGEN.md', import.meta.url)),
      'utf8',
    );
    const zeilen = [
      ...text
        .split(/^\| Recht für „Anmelden“.*$/m)[1]
        .split('\n\n')[0]
        .matchAll(/^\| .+? \(`([+a-z ]+)`\) *\|/gm),
    ].map((m) => m[1]);
    expect(zeilen).toEqual([...RECHTE_ANMELDEN.map((r) => r.schluessel), '+invite person']);
    expect(text).toContain(`authId **${EINLADEN_RECHT_AUTH_ID}**`);
  });
});

describe('Gibt es „Anmelden“?', () => {
  it('steht das Modul nicht in den Definitionen, ist es nicht installiert', () => {
    expect(anmeldenNummer(DEFINITIONEN)).toBe(2100);
    expect(anmeldenNummer({ modules: [{ key: 'anmeldungen', permissions: [] }] })).toBeNull();
  });
  it('unbekannte Gestalt oder ein Modul ohne das Recht ist „nicht lesbar“, nicht „nicht installiert“', () => {
    for (const x of [null, {}, { modules: [{ key: 'anmelden', permissions: [] }] }])
      expect(() => anmeldenNummer(x)).toThrow(expect.objectContaining({ art: 'unlesbar' }));
    expect(anmeldenLageAus({})).toEqual({ art: 'unklar' });
  });
});

describe('Vorschlag', () => {
  it('Mitglied, Freund, Interessent – am internen Namen', () => {
    expect(anmeldenVorschlag({ art: 'da', status: [] }, STATUS)).toEqual([1, 2, 3]);
  });
  it('sieht heute schon jemand die Seite, gilt das; ohne Lesbares kein Vorschlag', () => {
    expect(anmeldenVorschlag({ art: 'da', status: [3] }, STATUS)).toEqual([3]);
    expect(anmeldenVorschlag({ art: 'unklar' }, STATUS)).toEqual([]);
  });
  it('„nie gefragt“ ist nicht „niemand“', () => {
    expect(anmeldenAus(undefined)).toBeUndefined();
    expect(anmeldenAus([])).toEqual([]);
    const lage = { art: 'da', status: [3] } as const;
    const punkte = (wahl?: number[]) =>
      anmeldenPunkte(wahl, { ...lage, status: [...lage.status] }, () => 'x').map((p) => p.id);
    expect(punkte()).toEqual(['anmelden:status:3']);
    expect(punkte([])).toEqual([]);
  });
});

describe('Für niemanden ausgewählt', () => {
  it('nicht lesbar oder nicht installiert ist etwas anderes; die Wahl geht vor', () => {
    const da = (status: number[]) => ({ art: 'da' as const, status });
    expect(niemandFuerAnmelden(undefined, da([]))).toBe(true);
    expect(niemandFuerAnmelden([], da([3]))).toBe(true);
    expect(niemandFuerAnmelden(undefined, da([3]))).toBe(false);
    expect(niemandFuerAnmelden([3], da([]))).toBe(false);
    expect(niemandFuerAnmelden(undefined, { art: 'unklar' })).toBe(false);
    expect(niemandFuerAnmelden(undefined, { art: 'fehlt' })).toBe(false);
  });
});

describe('Altersgruppe für Kinder', () => {
  const g = (start: number | null, end: number | null) =>
    istKinderGruppe({ id: 1, name: 'x', start, end });
  it('nach den Grenzen: „0-12“ und „3-10“ zählen, „11-13“ (ab Werk), „ab 0“ und Erwachsene nicht', () => {
    expect([g(0, 12), g(null, 13), g(3, 10)]).toEqual([true, true, true]);
    expect([g(11, 13), g(0, null), g(0, 99)]).toEqual([false, false, false]);
  });
});

describe('Offene Veranstaltungen', () => {
  const A = 'https://a.de/';
  const v = (name: string, formularAdresse?: string, einladungGruppe?: number) => ({
    name,
    einstellungen: { formularAdresse, einladungGruppe },
  });
  it('genannt wird, wem Adresse oder Einladung fehlt oder wer eine alte hat', () => {
    const offene = [
      v('neu', A, 7),
      v('ohne alles'),
      v('alte Adresse', 'https://b.de/', 7),
      v('ohne Einladung', A),
    ];
    expect(
      nochZuSpeichern(offene, { formularAdresse: A, einladungGruppe: 7, links: undefined }),
    ).toEqual(['ohne alles', 'alte Adresse', 'ohne Einladung']);
    // Bietet die Gemeinde keine Einladung an, fehlt sie auch niemandem.
    expect(
      nochZuSpeichern([v('x', A)], { formularAdresse: A, einladungGruppe: null, links: undefined }),
    ).toEqual([]);
  });
  it('Links der Fußzeile: genannt wird, wer einen alten Stand zeigt – ein eigener Link oder unbekannte Links nicht', () => {
    const impressum = 'https://neu.de/impressum';
    const offene = [
      { name: 'ohne', einstellungen: { formularAdresse: A } },
      { name: 'neu', einstellungen: { formularAdresse: A, gemeindeLinks: { impressum } } },
      {
        name: 'eigener',
        einstellungen: {
          formularAdresse: A,
          eigeneLinks: { impressum: 'https://camp.de/impressum' },
        },
      },
    ];
    const g = { formularAdresse: A, einladungGruppe: null };
    expect(nochZuSpeichern(offene, { ...g, links: { impressum } })).toEqual(['ohne']);
    expect(nochZuSpeichern(offene, { ...g, links: undefined })).toEqual([]);
    // Bekannt und leer: Die Gemeinde hat ihre Links entfernt.
    expect(nochZuSpeichern(offene, { ...g, links: {} })).toEqual(['neu']);
  });
  it('nicht lesbar wirft, statt „alles gut“ zu sagen', async () => {
    const g = { formularAdresse: A, einladungGruppe: null, links: undefined };
    await expect(speichernPunkt(null, g).stimmt()).rejects.toMatchObject({ art: 'unlesbar' });
    expect(await speichernPunkt([], g).stimmt()).toBe(true);
  });
});

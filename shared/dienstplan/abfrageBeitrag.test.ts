import { describe, expect, it, vi } from 'vitest';
import {
  beitraegeVeroeffentlichen,
  beitragFehler,
  beitragMeldungen,
  beitragRechtAus,
  beitragRechteSatz,
  beitragVorschlag,
  type BeitragAusgang,
  type BeitragGruppe,
} from './abfrageBeitrag';

const ABFRAGE = { von: '2027-02-01', bis: '2027-03-31', frist: '2027-01-05' };
const LINK = 'https://ct.test/ccm/dienstplaner/#/abwesenheiten?abfrage=4';

describe('beitragVorschlag', () => {
  it('Zusagen: Zeitraum, Frist und Link, ohne Vornamen-Platzhalter', () => {
    const v = beitragVorschlag({ abfrage: ABFRAGE, gruppe: 'Musik', link: LINK, art: 'zusagen' });
    expect(v.titel).toBe('Wann kannst du im Februar und März?');
    expect(v.text).toBe(
      `Die Musik plant Februar und März. Bitte trag bis Dienstag, 5. Januar im Dienstplaner ein, an welchen Terminen du kannst (Ja, Vielleicht oder Nein).\n\nHier antworten:\n${LINK}`,
    );
    expect(v.text).not.toMatch(/\{|vorname/i);
  });

  it('Nur abwesend: fragt nach dem Nicht-Können und „Fertig“, nicht nach Ja/Vielleicht', () => {
    const v = beitragVorschlag({
      abfrage: ABFRAGE,
      gruppe: 'Technik',
      link: LINK,
      art: 'abwesend',
    });
    expect(v.titel).toBe('Wann kannst du im Februar und März nicht?');
    expect(v.text).toContain('du nicht kannst, und tippe auf „Fertig“');
    expect(v.text).not.toContain('Vielleicht');
    expect(v.text).toContain(`Hier eintragen:\n${LINK}`);
  });
});

describe('Recht', () => {
  it('nur das Recht „intern schreiben“ zählt; ohne Bereich churchdb ist es nicht zu sagen', () => {
    expect(beitragRechtAus({ churchdb: { '+create post group intern': true } })).toBe('ja');
    expect(beitragRechtAus({ churchdb: { '+create post group intern': false } })).toBe('nein');
    expect(beitragRechtAus({ churchdb: { '+create post group visible': true } })).toBe('nein');
    expect(beitragRechtAus({ churchservice: {} })).toBe('unklar');
    expect(beitragRechtAus(null)).toBe('unklar');
    expect(beitragRechtAus([])).toBe('unklar');
  });

  const g = (name: string, recht: BeitragGruppe['recht']): BeitragGruppe => ({
    id: 1,
    name,
    recht,
  });

  it('der Satz unterscheidet „kein Recht“, „nicht prüfbar“ und „keine Gruppe“', () => {
    expect(beitragRechteSatz([g('A', 'ja')])).toBeNull();
    expect(beitragRechteSatz([g('A', 'ja'), g('B', 'nein')])).toBeNull();
    expect(beitragRechteSatz([g('A', 'nein'), g('B', 'nein')])).toContain(
      'In „A“ und „B“ darfst du keine Beiträge',
    );
    const unklar = beitragRechteSatz([g('A', 'unklar'), g('B', 'nein')]);
    expect(unklar).toContain('„A“');
    expect(unklar).toContain('gerade nicht prüfen');
    expect(unklar).not.toContain('darfst du keine');
    expect(beitragRechteSatz([])).toContain('keine ChurchTools-Gruppe');
  });
});

describe('beitragFehler', () => {
  const gut = { titel: 'T', text: 'x', gruppen: [1] };
  it('leerer Titel, leerer Text (auch nur Leerzeichen) und keine Gruppe sperren je mit eigenem Satz', () => {
    expect(beitragFehler(gut)).toBeNull();
    expect(beitragFehler({ ...gut, titel: '  ' })).toContain('Titel');
    expect(beitragFehler({ ...gut, text: ' \n ' })).toContain('Text');
    expect(beitragFehler({ ...gut, gruppen: [] })).toContain('Gruppe');
  });
});

describe('Veröffentlichen und Meldungen', () => {
  const GRUPPEN = [
    { id: 1, name: 'A' },
    { id: 2, name: 'B' },
    { id: 3, name: 'C' },
  ];

  it('eine Ablehnung hält die übrigen nicht auf', async () => {
    const eine = vi.fn((id: number) =>
      Promise.resolve<BeitragAusgang>(id === 1 ? { art: 'nicht', warum: 'Nein.' } : { art: 'da' }),
    );
    const r = await beitraegeVeroeffentlichen(GRUPPEN, eine);
    expect(eine).toHaveBeenCalledTimes(3);
    expect(beitragMeldungen(r)).toEqual({
      gut: 'Der Beitrag steht in „B“ und „C“.',
      problem: 'Die Abfrage läuft. Der Beitrag in „A“ wurde nicht veröffentlicht: Nein.',
    });
  });

  it('nach der Bremse wird nichts mehr geschickt', async () => {
    const eine = vi.fn(() =>
      Promise.resolve<BeitragAusgang>({ art: 'nicht', warum: 'Bremse.', gebremst: true }),
    );
    const r = await beitraegeVeroeffentlichen(GRUPPEN, eine);
    expect(eine).toHaveBeenCalledTimes(1);
    expect(beitragMeldungen(r).problem).toContain(
      'In „B“ und „C“ wurde es deshalb nicht mehr versucht.',
    );
  });

  it('unklar sagt: in ChurchTools nachsehen – und nicht „nicht veröffentlicht“', () => {
    const { gut, problem } = beitragMeldungen([
      { gruppe: 'A', ausgang: { art: 'unklar', warum: 'Zeitgrenze.' } },
    ]);
    expect(gut).toBeNull();
    expect(problem).toContain('Die Abfrage läuft.');
    expect(problem).toContain('ist unklar: Zeitgrenze.');
    expect(problem).toContain('in ChurchTools nachsehen');
    expect(problem).not.toContain('wurde nicht veröffentlicht');
  });
});

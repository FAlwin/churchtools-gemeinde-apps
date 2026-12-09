import { describe, expect, it } from 'vitest';
import { liveListe } from '../ct/liveAgenda';
import { arrangementWahl, benoetigteLieder, liedKatalog, nfc, sollListe, vergleich } from './soll';
import { ARRANGEMENTS, KATALOG, TERMIN, lied, punkt, soll } from './testdaten.testutil';

describe('vergleich – wann zwei Titel dasselbe Lied meinen', () => {
  it('ohne Arrangement-Zusatz von ProPresenter, Groß/klein und Satzzeichen', () => {
    expect(vergleich('Du hast Erbarmen - [ Normal ]')).toBe(vergleich('du hast erbarmen!'));
  });

  it('Umlaute in NFD (zerlegt) und NFC sind gleich', () => {
    const zerlegt = 'All die Fülle ist in dir';
    expect(zerlegt).not.toBe('All die Fülle ist in dir');
    expect(vergleich(zerlegt)).toBe(vergleich('All die Fülle ist in dir'));
    expect(nfc(zerlegt)).toBe('All die Fülle ist in dir');
  });
});

describe('liedKatalog', () => {
  it('stehen zwei gleich, gilt die erste Bibliothek', () => {
    const k = liedKatalog([
      { items: [{ uuid: 'A', name: 'Treu' }] },
      { items: [{ uuid: 'B', name: 'treu' }] },
      {},
    ]);
    expect(k.get(vergleich('Treu'))).toBe('A');
    expect(k.size).toBe(1);
  });
});

describe('arrangementWahl – nie halbe Angaben (400)', () => {
  const arr = ARRANGEMENTS['PRAES-ERBARMEN'];

  it('das gleichnamige zum Arrangement in ChurchTools', () => {
    expect(arrangementWahl('P', arr, 'master')).toEqual({
      presentation_uuid: 'P',
      arrangement_name: 'Master',
      arrangement_uuid: 'ARR-MASTER',
    });
  });

  it('sonst „Normal“', () => {
    expect(arrangementWahl('P', arr, 'Akustisch')?.arrangement_name).toBe('Normal');
  });

  it('sonst das einzige', () => {
    expect(
      arrangementWahl('P', [{ id: { uuid: 'E', name: 'Kurz' } }], 'Lang')?.arrangement_uuid,
    ).toBe('E');
  });

  it('sonst keins – dann „Master“ ohne presentation_info', () => {
    const zwei = [{ id: { uuid: 'X', name: 'Kurz' } }, { id: { uuid: 'Y', name: 'Lang' } }];
    expect(arrangementWahl('P', zwei, 'Mittel')).toBeNull();
    expect(arrangementWahl('P', [], 'Normal')).toBeNull();
  });
});

describe('sollListe', () => {
  it('Lied aus ProPresenter: Präsentation mit vollem Arrangement, Name in NFC', () => {
    const [, eintrag] = soll([lied('Du hast Erbarmen', 'Normal')]);
    expect(eintrag.eintrag).toMatchObject({
      type: 'presentation',
      id: { uuid: 'PRAES-ERBARMEN', name: 'Du hast Erbarmen' },
      presentation_info: { presentation_uuid: 'PRAES-ERBARMEN', arrangement_uuid: 'ARR-NORMAL' },
    });
  });

  it('Lied, dessen Titel aus ChurchTools zerlegt (NFD) kommt, wird gefunden', () => {
    const [, e] = soll([lied('All die Fülle ist in dir')]);
    expect(e.eintrag.type).toBe('presentation');
    expect(e.eintrag.id.name).toBe('All die Fülle ist in dir');
    // nur Master → kein Arrangement mitschicken
    expect(e.eintrag.presentation_info).toBeUndefined();
  });

  it('Arrangements nicht lesbar → ohne presentation_info (ProPresenter nimmt Master)', () => {
    const [, e] = sollListe([lied('Du hast Erbarmen')], KATALOG, () => undefined);
    expect(e.eintrag.type).toBe('presentation');
    expect(e.eintrag.presentation_info).toBeUndefined();
  });

  it('Lied, das es in ProPresenter nicht gibt: Platzhalter „Lied: …“ mit Dauer', () => {
    const [, e] = soll([lied('Unbekannt', 'Normal', 300)]);
    expect(e.eintrag).toMatchObject({
      type: 'placeholder',
      id: { name: 'Lied: Unbekannt (5 Min)' },
    });
  });

  it('andere Punkte: Platzhalter mit Titel und Dauer, ohne Dauer nur der Titel', () => {
    const l = soll([punkt({ title: 'Begrüßung', duration: 600 }), punkt({ title: 'Gebet' })]);
    expect(l.map((s) => s.eintrag.id.name)).toEqual(['Beginn', 'Begrüßung (10 Min)', 'Gebet']);
  });

  it('Überschriften werden Kopfzeilen mit dem Schlüssel des Punkts', () => {
    const kopf = punkt({ title: 'Predigt-Teil', type: 'header' });
    const l = soll([kopf, punkt({ title: 'Predigt', duration: 1800 })]);
    expect(l[0]).toMatchObject({
      key: `p:${kopf.id}`,
      eintrag: { type: 'header', id: { name: 'Predigt-Teil' } },
    });
    // beginnt der Ablauf mit einer Überschrift, gibt es kein zusätzliches „Beginn“
    expect(l.map((s) => s.key)).not.toContain('h:beginn');
  });

  it('Vorlauf: „Vor Beginn“ vorn, „Beginn“ beim ersten Punkt danach', () => {
    const l = soll([
      punkt({ title: 'Soundcheck', isBeforeEvent: true }),
      punkt({ title: 'Gebet', isBeforeEvent: true }),
      punkt({ title: 'Begrüßung' }),
    ]);
    expect(l.map((s) => s.eintrag.id.name)).toEqual([
      'Vor Beginn',
      'Soundcheck',
      'Gebet',
      'Beginn',
      'Begrüßung',
    ]);
    expect(l[0].key).toBe('h:vor');
    expect(l[3].key).toBe('h:beginn');
  });

  it('Vorlauf mit eigener Überschrift: kein zusätzliches „Vor Beginn“', () => {
    const l = soll([
      punkt({ title: 'Vorher', type: 'header', isBeforeEvent: true }),
      punkt({ title: 'Gebet' }),
    ]);
    expect(l.map((s) => s.key)).not.toContain('h:vor');
  });

  it('Reihenfolge wie die Live-Ansicht zählt (liveListe) – sonst schaltete ein Klick auf den falschen Punkt', () => {
    const items = [
      punkt({ title: 'B', position: 2 }),
      punkt({ title: 'Kopf', type: 'header', position: 1 }),
      punkt({ title: 'A', position: 0 }),
    ];
    const ausSoll = soll(items)
      .filter((s) => s.eintrag.type !== 'header')
      .map((s) => s.key);
    const ausLive = liveListe(items, TERMIN).map((p) => `p:${p.id}`);
    expect(ausSoll).toEqual(ausLive);
  });
});

describe('benoetigteLieder', () => {
  it('nur Lieder, die es in ProPresenter gibt, jedes einmal', () => {
    const items = [
      lied('Du hast Erbarmen'),
      lied('du hast erbarmen'),
      lied('Unbekannt'),
      punkt({ title: 'Gebet' }),
    ];
    expect(benoetigteLieder(items, KATALOG)).toEqual(['PRAES-ERBARMEN']);
  });
});

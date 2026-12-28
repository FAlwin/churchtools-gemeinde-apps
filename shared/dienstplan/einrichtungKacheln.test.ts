import { describe, expect, it } from 'vitest';
import {
  inReihenfolge,
  type Befund,
  type EigenerPunkt,
  type JedesRecht,
  type Punkt,
} from '../ct/einrichtung';
import {
  auchIn,
  gemeinsame,
  kachelLagen,
  kachelUebersicht,
  laufKacheln,
  laufTitel,
  nachLauf,
} from '../ct/einrichtungKacheln';
import { dienstgruppenKacheln } from './einrichtungKacheln';
import {
  EVENTS_PUNKT,
  KALENDER_PUNKT,
  leitungPunktId,
  punkteAus,
  type Auswahl,
  type Namen,
} from './einrichtungSoll';

/** Drei Dienstgruppen; Gruppe 9 besetzt Musik (2) und Gebet (3). Rolle 1 leitet, 2 macht mit, 3 plant ohne Leitung. */
const gruppe = (id: number) => ({
  id,
  mitarbeit: [id * 10 + 2],
  planer: [id * 10 + 1, id * 10 + 3],
  frei: true,
});
const AUSWAHL: Auswahl = {
  dienstgruppen: [
    { id: 1, gruppen: [gruppe(7)] },
    { id: 2, gruppen: [gruppe(8), gruppe(9)] },
    { id: 3, gruppen: [gruppe(9)] },
  ],
  weggelassen: [],
  fertig: true,
};
const NAMEN: Namen = {
  dienstgruppe: (id) => ['', 'Technik', 'Musik', 'Gebet'][id],
  gruppe: (id) => ({ 7: 'Ton', 8: 'Band', 9: 'Chor' })[id] ?? '',
  rolle: (_g, id) => ({
    id,
    name: ['', 'Leiter', 'Mitarbeiter', 'Organisator'][id % 10],
    leitung: id % 10 === 1,
  }),
};
const vonHand = (id: string): EigenerPunkt => ({
  art: 'eigen',
  id,
  titel: id,
  zeilen: [],
  vonHand: true,
  stimmt: () => Promise.resolve(true),
  tun: () => Promise.resolve(),
});
const PUNKTE: Punkt[] = [
  ...punkteAus(AUSWAHL, NAMEN),
  ...[1, 2, 3].map((d) => vonHand(leitungPunktId(d))),
  vonHand(EVENTS_PUNKT),
  vonHand(KALENDER_PUNKT),
];
const K = dienstgruppenKacheln(AUSWAHL, NAMEN);
/** Alles in Ordnung bis auf die genannten Punkte. */
const lage = (
  anders: Record<string, Befund['stand']['art']> = {},
  filter?: (r: JedesRecht) => boolean,
) =>
  PUNKTE.map((punkt): Befund => {
    const art = anders[punkt.id] ?? 'ok';
    if (art !== 'fehlt') return { punkt, stand: { art } };
    const rechte = punkt.art === 'rechte' ? punkt.rechte.filter(filter ?? (() => true)) : [];
    return { punkt, stand: { art, rechte } };
  });
const an = (kuerzel: string) => (r: JedesRecht) => 'recht' in r && r.kategorie === kuerzel;
const alleMit = (art: string) =>
  Object.fromEntries(
    PUNKTE.filter((p) => p.id.startsWith(`${art}:`)).map((p) => [p.id, 'fehlt' as const]),
  );
const urteil = (b: Befund[]) => {
  const { titel, saetze, stand } = kachelUebersicht(K, b);
  return { titel, saetze, stand };
};
const staende = (b: Befund[]) => kachelLagen(K, b).map((x) => x.stand);

describe('Zuordnung', () => {
  it('kein Punkt fällt heraus: Kacheln und „Für alle“ ergeben zusammen genau alle', () => {
    const inKacheln = PUNKTE.filter((p) => K.liste.some((x) => K.zu(p.id).includes(x.id)));
    const fuerAlle = gemeinsame(K, PUNKTE);
    expect(inKacheln.length + fuerAlle.length).toBe(PUNKTE.length);
    // Nur, was wirklich keiner Dienstgruppe gehört – ein neuer Punkt darf nicht still hier landen.
    expect(fuerAlle.map((p) => p.id)).toEqual([
      'ablage:dienstplaner-einstellungen',
      'ablage:dienstplaner-live-verlauf',
      EVENTS_PUNKT,
      KALENDER_PUNKT,
    ]);
  });
  it('eine Gruppe für zwei Dienstgruppen: derselbe Punkt in beiden Kacheln', () => {
    expect(K.zu('mitmachen:92')).toEqual(['2', '3']);
    expect(auchIn(K, 'mitmachen:92', '3')).toEqual(['Musik']);
    expect(auchIn(K, 'mitmachen:72', '1')).toEqual([]);
  });
});

describe('Urteil', () => {
  it('„Alle … sind bereit“ nur, wenn wirklich nichts offen ist', () => {
    expect(urteil(lage())).toEqual({
      titel: 'Alle 3 Dienstgruppen sind bereit',
      saetze: [],
      stand: 'ok',
    });
    for (const anders of [
      { 'mitmachen:72': 'fehlt' },
      { 'mitmachen:72': 'nichtPruefbar' },
      { 'mitmachen:72': 'weggelassen' },
      { [leitungPunktId(1)]: 'fehlt' },
      { [EVENTS_PUNKT]: 'fehlt' },
      { [EVENTS_PUNKT]: 'nichtPruefbar' },
      { 'ablage:dienstplaner-live-verlauf': 'fehlt' },
    ] as Record<string, Befund['stand']['art']>[])
      expect(urteil(lage(anders)).titel, JSON.stringify(anders)).not.toMatch(/bereit/);
  });

  it('Live-Verlauf fehlt überall, Ablage und Rechte: EIN Satz mit was und bei wem', () => {
    const b = lage(
      { ...alleMit('mitmachen'), 'ablage:dienstplaner-live-verlauf': 'fehlt' },
      an('dienstplaner-live-verlauf'),
    );
    expect(urteil(b)).toMatchObject({
      titel: 'In allen 3 Dienstgruppen fehlt dasselbe',
      saetze: ['In der Live-Ansicht fehlen Zeitkonto und Rückblick, bei allen, die mitmachen.'],
    });
    expect(kachelUebersicht(K, b).einheitlich).toBe(true);
  });

  it('dieselbe Lücke in verschiedenen Ablagen (Antworten je Dienstgruppe) ist auch „dasselbe“', () => {
    const b = lage(
      alleMit('mitmachen'),
      (r) => 'recht' in r && !!r.kategorie?.includes('antworten'),
    );
    expect(urteil(b)).toMatchObject({
      titel: 'In allen 3 Dienstgruppen fehlt dasselbe',
      saetze: ['„Verfügbarkeit“ ist noch nicht ganz eingerichtet, bei allen, die mitmachen.'],
    });
  });

  it('nicht jeder ist betroffen: nie „bei allen“', () => {
    const { 'mitmachen:71': _weg, ...rest } = alleMit('mitmachen');
    const b = lage(rest, an('dienstplaner-live-verlauf'));
    expect(urteil(b).saetze).toEqual([
      'In der Live-Ansicht fehlen Zeitkonto und Rückblick, bei 8 Rollen.',
    ]);
  });

  it('fehlt nur das Mitschreiben, ist nicht von Zeitkonto und Rückblick die Rede', () => {
    const b = lage(
      alleMit('mitmachen'),
      (r) => an('dienstplaner-live-verlauf')(r) && 'recht' in r && r.recht === 'datenAnlegen',
    );
    expect(urteil(b).saetze).toEqual([
      'Die Live-Ansicht kann nicht mitschreiben, bei allen, die mitmachen.',
    ]);
  });

  it('einzelne Lücke: Zahl in der Überschrift, der Grund mit Rolle und Gruppe in der Kachel', () => {
    const b = lage({ 'mitmachen:72': 'fehlt' }, an('dienstplaner-antworten-1'));
    expect(urteil(b)).toMatchObject({ titel: '1 von 3 Dienstgruppen braucht etwas', saetze: [] });
    expect(staende(b)).toEqual(['fehlt', 'ok', 'ok']);
  });

  it('mehreren fehlt dasselbe, eine schert aus: Der gemeinsame Satz bleibt', () => {
    const b = lage(
      {
        ...alleMit('mitmachen'),
        ...Object.fromEntries(['71', '72', '73'].map((r) => [`mitmachen:${r}`, 'weggelassen'])),
      },
      an('dienstplaner-live-verlauf'),
    );
    expect(urteil(b).titel).toBe('2 von 3 Dienstgruppen brauchen etwas');
    expect(urteil(b).saetze[0]).toBe(
      'In der Live-Ansicht fehlen Zeitkonto und Rückblick, bei 6 Rollen.',
    );
  });

  it('geteilte Rolle: Fehlt nur etwas für Musik, bleibt Gebet bereit; Gemeinsames trifft beide', () => {
    const nurMusik = lage({ 'mitmachen:92': 'fehlt' }, an('dienstplaner-antworten-2'));
    expect(staende(nurMusik)).toEqual(['ok', 'fehlt', 'ok']);
    expect(kachelLagen(K, nurMusik)[1].luecken).toEqual([
      '„Verfügbarkeit“ ist noch nicht ganz eingerichtet, bei „Mitarbeiter“ in „Chor“.',
    ]);
    const beide = lage({ 'mitmachen:92': 'weggelassen' });
    expect(kachelLagen(K, beide).map((x) => x.weggelassen)).toEqual([0, 1, 1]);
    // … gezählt wird sie trotzdem einmal.
    expect(urteil(beide).saetze).toEqual(['Einen Punkt hast du weggelassen.']);
  });

  it('nur Gemeinsames fehlt: Die Dienstgruppen bleiben bereit, die Überschrift sagt es trotzdem', () => {
    const b = lage({ 'ablage:dienstplaner-einstellungen': 'fehlt' });
    expect(staende(b)).toEqual(['ok', 'ok', 'ok']);
    expect(urteil(b)).toMatchObject({
      titel: 'Es fehlt etwas, das für alle gilt',
      saetze: ['Die Einstellungen der Gemeinde sind noch nicht ganz eingerichtet.'],
    });
  });

  it('„nicht prüfbar“ ist nie „fehlt“, geht neben einer Lücke aber nicht unter', () => {
    const nur = lage({ 'mitmachen:72': 'nichtPruefbar' });
    expect(staende(nur)).toEqual(['nichtPruefbar', 'ok', 'ok']);
    expect(urteil(nur).titel).toBe('1 von 3 Dienstgruppen ließ sich nicht ganz prüfen');
    const beides = lage({ 'mitmachen:72': 'nichtPruefbar', 'mitmachen:82': 'fehlt' });
    expect(urteil(beides).saetze).toEqual(['Ein Punkt ließ sich nicht prüfen.']);
  });

  it('von Hand: kein „fehlt etwas“, das die App beheben könnte', () => {
    const b = lage({ [leitungPunktId(1)]: 'fehlt', [EVENTS_PUNKT]: 'fehlt' });
    expect(staende(b)).toEqual(['vonHand', 'ok', 'ok']);
    expect(urteil(b).titel).toBe('2 Schritte bleiben für dich');
    const satz = 'Alles, was die App selbst einrichten kann, ist eingerichtet.';
    expect(urteil(b).saetze).toEqual([satz]);
    for (const art of ['weggelassen', 'nichtPruefbar'] as const)
      expect(urteil(lage({ [EVENTS_PUNKT]: 'fehlt', 'mitmachen:72': art })).saetze).not.toContain(
        satz,
      );
  });

  it('Weggelassenes macht eine Dienstgruppe nie „bereit“ – auch nicht, wenn nur ein Teil fehlt', () => {
    const weg = (p: Punkt) => p.art === 'rechte' && K.zu(p.id).includes('1');
    const b = lage(Object.fromEntries(PUNKTE.filter(weg).map((p) => [p.id, 'weggelassen'])));
    expect(staende(b)).toEqual(['weggelassen', 'ok', 'ok']);
    // Alle machen nicht mit, das Planen stimmt noch: auch das ist nicht „bereit“.
    const teil = Object.fromEntries(
      ['71', '72', '73'].map((r) => [`mitmachen:${r}`, 'weggelassen' as const]),
    );
    expect(staende(lage(teil))).toEqual(['weggelassen', 'ok', 'ok']);
  });
});

describe('Lauf und Ende', () => {
  it('nach dem Lauf: Eingerichtetes ist bereit, Abgewähltes weggelassen, von Hand bleibt', () => {
    const vorher = lage({
      'mitmachen:72': 'fehlt',
      'mitmachen:82': 'fehlt',
      [EVENTS_PUNKT]: 'fehlt',
    });
    const alles = nachLauf(vorher, new Set(['mitmachen:72', 'mitmachen:82', EVENTS_PUNKT]), []);
    expect(urteil(alles).titel).toBe('Alle 3 Dienstgruppen sind bereit');
    const teils = nachLauf(vorher, new Set(['mitmachen:72']), ['mitmachen:82']);
    expect(urteil(teils)).toMatchObject({
      titel: 'Ein Schritt bleibt für dich',
      stand: 'vonHand',
    });
    expect(urteil(teils).saetze).toContain('Einen Punkt hast du weggelassen.');
  });

  it('in ChurchTools entzogen: Die Kachel ist nie „bereit“, auch nicht nach dem Lauf', () => {
    const vorher = lage({ 'mitmachen:72': 'fehlt' }).map(
      (b): Befund =>
        b.stand.art === 'fehlt'
          ? { ...b, stand: { ...b.stand, entzogen: b.stand.rechte.slice(0, 1) } }
          : b,
    );
    const nur = nachLauf(vorher, new Set(['mitmachen:72']), []);
    for (const b of [vorher, nur]) {
      expect(staende(b)).toEqual(['fehlt', 'ok', 'ok']);
      expect(urteil(b).titel).toBe('1 von 3 Dienstgruppen braucht etwas');
      expect(kachelLagen(K, b)[0].luecken.length).toBeGreaterThan(0);
    }
  });

  it('abgewählte Dienstgruppe: Ihre Ablagen entstehen, im Zähler steht sie nicht', () => {
    const folge = PUNKTE.filter((p) => p.art === 'ablage' || p.id === 'mitmachen:72');
    const { kacheln } = laufKacheln(K, folge, new Set());
    expect(kacheln.map((x) => x.nurAblagen)).toEqual([false, true, true]);
    expect(laufTitel(K, folge, new Set())).toBe('„Technik“ wird eingerichtet …');
    const zwei = PUNKTE.filter((p) => folge.includes(p) || p.id === 'mitmachen:82');
    expect(laufTitel(K, zwei, new Set())).toBe('0 von 2 Dienstgruppen fertig');
  });

  it('immer läuft höchstens eine Kachel, und eine geteilte Rolle gehört zu beiden', () => {
    const folge = inReihenfolge(PUNKTE.filter((p) => p.art !== 'eigen'));
    const fertig = new Set<string>();
    for (const p of folge) {
      const { kacheln, gemeinsam } = laufKacheln(K, folge, fertig);
      const laeuft = [...kacheln.map((x) => x.art), gemeinsam].filter((a) => a === 'laeuft');
      expect(laeuft, p.id).toHaveLength(1);
      fertig.add(p.id);
    }
    expect(laufKacheln(K, folge, fertig).kacheln.every((x) => x.art === 'ok')).toBe(true);
    fertig.delete('mitmachen:92');
    expect(laufKacheln(K, folge, fertig).kacheln.map((x) => x.art)).toEqual([
      'ok',
      'laeuft',
      'offen',
    ]);
  });
});

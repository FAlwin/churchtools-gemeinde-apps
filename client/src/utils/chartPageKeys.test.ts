import { describe, expect, it } from 'vitest';
import {
  anmerkungsZielFuer,
  anmerkungsquelleFuer,
  drawKeyForPage,
  isLyricsOnlyFor,
  notizLageFuer,
  notizLageRolle,
  pageLabelFor,
  viewKeyForPage,
  zoomKeyBaseForPage,
} from './chartPageKeys';
import { DEFAULT_SETTINGS, type SongSettings } from './chartSettings';
import type { StreamOwner } from './streamCompose';

/**
 * #314: Diese Entscheidung lag inline in `ChordChart.tsx` (860 Zeilen, kein Test) – und an ihr hängt,
 * auf welcher Ebene ein gezeichneter Strich landet. Die beiden Fehler, die es hier schon gab, waren
 * #199 (Konten teilten sich einen Schlüssel) und #250 (Schlüssel-Grammatik).
 *
 * Geprüft wird deshalb nicht die Grammatik – die gehört `annotationKeys`/`streamKeys` und ist dort
 * getestet –, sondern die Zuordnung: **welche Darstellungsart gilt, welche Seite gehört wem, und wann
 * gibt es KEINEN Schlüssel.**
 */
const owner = (over: Partial<StreamOwner> = {}): StreamOwner => ({
  songIdx: 0,
  songId: 12,
  localPage: 0,
  kind: 'chord',
  versionKey: 'original',
  arrangementId: 45,
  ...over,
});

const settingsOf = (map: Record<number, Partial<SongSettings>>): Record<number, SongSettings> =>
  Object.fromEntries(
    Object.entries(map).map(([id, over]) => [id, { ...DEFAULT_SETTINGS, ...over }]),
  );

describe('isLyricsOnlyFor – der veröffentlichte Schnappschuss gewinnt', () => {
  it('nimmt die Darstellungsart des VERÖFFENTLICHTEN Schnappschusses, nicht die live gewählte', () => {
    // Der Nutzer hat soeben „Nur Text" abgewählt, die sichtbaren Seiten sind aber noch die alten.
    const published = settingsOf({ 12: { lyricsOnly: true } });
    const live = settingsOf({ 12: { lyricsOnly: false } });
    expect(isLyricsOnlyFor(12, published, live)).toBe(true);
  });

  it('fällt auf die Live-Einstellung zurück, solange nichts veröffentlicht ist', () => {
    expect(isLyricsOnlyFor(12, {}, settingsOf({ 12: { lyricsOnly: true } }))).toBe(true);
  });

  it('fällt auf die Standardwerte zurück, wenn das Lied nirgends steht', () => {
    expect(isLyricsOnlyFor(99, {}, {})).toBe(DEFAULT_SETTINGS.lyricsOnly);
  });
});

describe('drawKeyForPage – eigene Anmerkungs-Ebene je Seite', () => {
  it('trennt „Nur Text" von „Akkorde & Text" – und richtet sich nach dem Schnappschuss', () => {
    const owners = [owner()];
    const mitLyr = drawKeyForPage(0, owners, settingsOf({ 12: { lyricsOnly: true } }), {});
    const ohneLyr = drawKeyForPage(0, owners, settingsOf({ 12: { lyricsOnly: false } }), {});
    expect(mitLyr).toContain('_lyr_');
    expect(ohneLyr).not.toContain('_lyr_');
    expect(mitLyr).not.toBe(ohneLyr);
  });

  it('gibt für eine Seite ohne Besitzer null zurück (Strom wird gerade neu gebaut)', () => {
    expect(drawKeyForPage(3, [owner()], {}, {})).toBeNull();
  });

  it('hängt bei Dokument-Seiten an der Datei-ID, nicht an Lied und Version', () => {
    const docOwner = owner({ kind: 'doc', fileId: 777, versionKey: 'akustik' });
    const key = drawKeyForPage(0, [docOwner], settingsOf({ 12: { lyricsOnly: true } }), {});
    expect(key).toContain('777_0');
    // Die Darstellungsart darf hier gar nicht durchschlagen – ein Dokument hat keine „Nur Text"-Ebene.
    expect(key).not.toContain('_lyr');
    expect(key).not.toContain('akustik');
  });
});

describe('zoomKeyBaseForPage – der Zoom braucht immer einen Schlüssel', () => {
  it('liefert auch ohne Besitzer einen Schlüssel, und zwar je Seitenzahl einen eigenen', () => {
    const a = zoomKeyBaseForPage(3, [], {}, {});
    const b = zoomKeyBaseForPage(4, [], {}, {});
    expect(a).toBeTruthy();
    expect(a).not.toBe(b);
  });

  it('kann mit dem Ersatz-Schlüssel keine echte Ebene überschreiben', () => {
    const ersatz = zoomKeyBaseForPage(0, [], {}, {});
    const echt = zoomKeyBaseForPage(0, [owner()], {}, {});
    expect(ersatz).not.toBe(echt);
  });

  it('folgt derselben Darstellungsart-Regel wie die Anmerkungen', () => {
    const owners = [owner()];
    expect(zoomKeyBaseForPage(0, owners, settingsOf({ 12: { lyricsOnly: true } }), {})).toContain(
      '_lyr_',
    );
  });
});

describe('viewKeyForPage – die angesehene fremde Ebene', () => {
  it('gibt null zurück, wenn niemand angesehen wird', () => {
    expect(viewKeyForPage(0, [owner()], null, 'view_')).toBeNull();
  });

  it('gibt null für Seiten zurück, die nicht zum angesehenen Lied gehören', () => {
    const owners = [owner({ songId: 12 }), owner({ songId: 34, songIdx: 1 })];
    expect(
      viewKeyForPage(1, owners, { songId: 12, lyr: false, arrangementId: null }, 'view_'),
    ).toBeNull();
  });

  it('nimmt die Darstellungsart der ANGESEHENEN Person, nicht den eigenen Schnappschuss', () => {
    const owners = [owner()];
    // Eigener Schnappschuss sagt „Akkorde & Text", angesehen wird ihre „Nur Text"-Ebene.
    const key = viewKeyForPage(0, owners, { songId: 12, lyr: true, arrangementId: null }, 'view_');
    expect(key).toContain('_lyr_');
    expect(key?.startsWith('view_')).toBe(true);
  });

  it('teilt keine Dokument-Anmerkungen (nur Akkord-Seiten)', () => {
    const owners = [owner({ kind: 'doc', fileId: 777 })];
    expect(
      viewKeyForPage(0, owners, { songId: 12, lyr: false, arrangementId: null }, 'view_'),
    ).toBeNull();
  });
});

describe('pageLabelFor – „Seite x / y" nur bei mehrseitigen Einheiten', () => {
  it('schweigt bei einer einseitigen Einheit', () => {
    expect(pageLabelFor(0, 0, [owner()])).toBeNull();
  });

  it('zählt die Seiten der Einheit und zeigt die Position darin', () => {
    const owners = [owner({ localPage: 0 }), owner({ localPage: 1 })];
    expect(pageLabelFor(1, 1, owners)).toBe('Seite 2 / 2');
  });

  it('zählt je Ablauf-Position, nicht je Lied – dasselbe Lied zweimal sind zwei Einheiten', () => {
    const owners = [
      owner({ songIdx: 0, localPage: 0 }),
      owner({ songIdx: 0, localPage: 1 }),
      owner({ songIdx: 1, localPage: 0 }), // dasselbe Lied, zweiter Ablaufpunkt
    ];
    expect(pageLabelFor(2, 2, owners)).toBeNull(); // eigene Einheit, nur eine Seite
  });

  it('fällt auf die linke Seite zurück, wenn die aktive Seite keinen Besitzer hat', () => {
    const owners = [owner({ localPage: 0 }), owner({ localPage: 1 })];
    expect(pageLabelFor(9, 0, owners)).toBe('Seite 1 / 2');
  });

  it('gibt null zurück, wenn es überhaupt keine Besitzer gibt', () => {
    expect(pageLabelFor(0, 0, [])).toBeNull();
  });
});

describe('anmerkungsquelleFuer – was eine Seite des Scroll-Modus zeigt (#614)', () => {
  const abbildung = {
    a4: { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 1, seiten: 3 },
    rolle: { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 1, seiten: 1, hoehe: 600 },
  };
  const rolle = owner({ abbildung });
  const viewed = { songId: 12, lyr: false, arrangementId: 99 };

  it('die Rolle hat KEINEN eigenen Schlüssel – ein Strich darauf landete sonst auf A4-Seite 1', () => {
    expect(drawKeyForPage(0, [rolle], {}, {})).toBeNull();
    expect(viewKeyForPage(0, [rolle], viewed, 'NS_')).toBeNull();
  });

  it('die Rolle zeigt die Anmerkungen ALLER A4-Seiten ihres Lieds', () => {
    const q = anmerkungsquelleFuer(0, [rolle], {}, {}, null, 'NS_', false);
    expect(q.abbildung).toBe(abbildung);
    expect(q.seiten.map((x) => x.own)).toEqual(
      [0, 1, 2].map((p) => drawKeyForPage(0, [owner({ localPage: p })], {}, {})),
    );
    expect(q.seiten.every((x) => x.over === null)).toBe(true);
  });

  it('beim Ansehen fremder Notizen: deren Ebene je A4-Seite, die eigene ausgeblendet – außer beim Zusammenführen', () => {
    const q = anmerkungsquelleFuer(0, [rolle], {}, {}, viewed, 'NS_', false);
    expect(q.seiten.map((x) => x.over)).toEqual(
      [0, 1, 2].map((p) => viewKeyForPage(0, [owner({ localPage: p })], viewed, 'NS_')),
    );
    expect(q.seiten.every((x) => x.own === null)).toBe(true);
    const zusammen = anmerkungsquelleFuer(0, [rolle], {}, {}, viewed, 'NS_', true);
    expect(zusammen.seiten.every((x) => x.own !== null)).toBe(true);
  });

  it('eine A4-Seite (oder ein Dokument): nur ihre eigenen Schlüssel, ohne Abbildung', () => {
    const q = anmerkungsquelleFuer(0, [owner()], {}, {}, null, 'NS_', false);
    expect(q).toEqual({ seiten: [{ own: drawKeyForPage(0, [owner()], {}, {}), over: null }] });
  });
});

describe('anmerkungsZielFuer – wohin „Anmerkungen übernehmen“ schreibt (21.12.2026)', () => {
  const abbildung = {
    a4: { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 1, seiten: 2 },
    rolle: { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 1, seiten: 1, hoehe: 600 },
  };
  const nurText = { 12: { ...DEFAULT_SETTINGS, lyricsOnly: true } };

  it('beim Blättern: die A4-Seiten des Lieds, in Seitenfolge – dieselben Schlüssel, unter denen gemalt wird', () => {
    const owners = [
      owner({ songIdx: 0, songId: 7 }),
      owner({ songIdx: 1, localPage: 1, versionKey: 'gottesdienst' }),
      owner({ songIdx: 1, localPage: 0, versionKey: 'gottesdienst' }),
    ];
    const z = anmerkungsZielFuer(1, owners, {}, {});
    expect(z).toMatchObject({ versionKey: 'gottesdienst', lyr: false, arrangementId: 45 });
    expect(z?.seiten).toEqual([
      drawKeyForPage(2, owners, {}, {}),
      drawKeyForPage(1, owners, {}, {}),
    ]);
  });

  it('im Scroll-Modus: die A4-Seiten hinter der Rolle, nicht die Rolle', () => {
    const z = anmerkungsZielFuer(0, [owner({ abbildung })], {}, {});
    expect(z?.seiten).toEqual(
      [0, 1].map((p) => drawKeyForPage(0, [owner({ localPage: p })], {}, {})),
    );
  });

  it('„Nur Text“ am veröffentlichten Stand – wie beim Malen', () => {
    const z = anmerkungsZielFuer(0, [owner()], nurText, {});
    expect(z?.lyr).toBe(true);
    expect(z?.seiten[0]).toBe(drawKeyForPage(0, [owner()], nurText, {}));
  });

  it('trägt Satz, Stempel und Präfix des Blatts (OSN N7d) – beim Scrollen den A4-Satz hinter der Rolle', () => {
    const satz = abbildung.a4;
    const z = anmerkungsZielFuer(0, [owner({ satz, lage: 'L1' })], nurText, {});
    expect(z).toMatchObject({ satz, lage: 'L1' });
    // Der Präfix ist der der Seiten selbst – derselbe Erzeuger, nur ohne Seitenzahl.
    expect(z?.seiten[0]).toBe(`${z?.praefix}0`);
    const r = anmerkungsZielFuer(0, [owner({ abbildung, lage: 'L2' })], {}, {});
    expect(r).toMatchObject({ satz: abbildung.a4, lage: 'L2' });
    expect(anmerkungsZielFuer(0, [owner()], {}, {})?.satz).toBeUndefined();
  });

  it('zeigt das Lied eine Datei oder hat es keine Seiten, gibt es kein Ziel', () => {
    expect(anmerkungsZielFuer(0, [owner({ kind: 'doc', fileId: 5 })], {}, {})).toBeNull();
    expect(anmerkungsZielFuer(3, [owner()], {}, {})).toBeNull();
  });
});

describe('notizLageFuer – Lage einer Seite für Notizen am Teil (OSN N3)', () => {
  const satz = { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 1, seiten: 2 };
  const mit = (over: Partial<StreamOwner> = {}) =>
    owner({ satz, lage: 'L1', localPage: 1, ...over });

  it('Akkord-Seite mit Satzplan und Stempel: Lage + beide Darstellungen, die eigene zuerst', () => {
    const nl = notizLageFuer(0, [mit()], settingsOf({ 12: { lyricsOnly: true } }), {})!;
    expect(nl.ziel).toEqual({ satz, lage: 'L1', seite: 1 });
    // Dieselben Schlüssel wie `drawKeyForPage` – Präfix + Seite
    expect(nl.praefixe[0].praefix + 1).toBe(
      drawKeyForPage(0, [mit()], settingsOf({ 12: { lyricsOnly: true } }), {}),
    );
    expect(nl.praefixe.map((x) => x.eigeneEbene)).toEqual([true, false]);
    expect(nl.praefixe[1].praefix).not.toContain('_lyr');
  });

  it('ohne Lage: Dokument, Rolle, kein Satzplan, kein Stempel', () => {
    const abbildung = {} as NonNullable<StreamOwner['abbildung']>;
    for (const o of [
      mit({ kind: 'doc' }),
      mit({ abbildung }),
      mit({ satz: undefined }),
      mit({ lage: undefined }),
    ])
      expect(notizLageFuer(0, [o], {}, {})).toBeNull();
    expect(notizLageFuer(3, [mit()], {}, {})).toBeNull();
  });
});

describe('notizLageRolle – Lage der Rolle für Notizen am Teil (OSN N4)', () => {
  const a4 = { stuecke: [], weiterschalten: [], kopfEnde: 30, spalten: 2, seiten: 3 };
  const abbildung = { a4, rolle: { ...a4, spalten: 1, seiten: 1, hoehe: 400 } } as NonNullable<
    StreamOwner['abbildung']
  >;
  const rolle = (over: Partial<StreamOwner> = {}) =>
    owner({ abbildung, satz: a4, lage: 'L1', ...over });

  it('Rolle: Satzplan des A4-Satzes, derselbe Stempel, Präfixe wie beim Blättern', () => {
    const nl = notizLageRolle(0, [rolle()], settingsOf({ 12: { lyricsOnly: true } }), {})!;
    expect(nl.ziel).toEqual({ satz: a4, lage: 'L1', seite: 0 });
    const blatt = owner({ satz: a4, lage: 'L1', localPage: 2 });
    expect(nl.praefixe).toEqual(
      notizLageFuer(0, [blatt], settingsOf({ 12: { lyricsOnly: true } }), {})!.praefixe,
    );
  });

  it('keine Rolle oder kein Stempel: nichts', () => {
    for (const o of [
      owner({ satz: a4, lage: 'L1' }),
      rolle({ lage: undefined }),
      rolle({ kind: 'doc' }),
    ])
      expect(notizLageRolle(0, [o], {}, {})).toBeNull();
  });
});

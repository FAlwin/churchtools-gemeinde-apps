// @vitest-environment jsdom
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { describe, expect, it } from 'vitest';
import { baustein, einstellungen, kontext, menue, seite, seiteMit } from './website.testdaten';
import { BAUSTEIN_TYPEN, type Baustein, type Link, type Seite } from './modell';
import {
  BEITRAG_BREITEN,
  BILD_BREITEN,
  renderBaustein,
  renderBildansicht,
  renderSeite,
  standardAdresse,
  type Beitrag,
  type RenderKontext,
} from './render';
import { beitraegeAusCt, termineAusCt } from './beitraegeTermine';
import { ctBeitrag, ctTermin } from './beitraegeTermine.testutil';

const BOESE_TEXT = '<script>alert(1)</script>';
const BOESE_ATTR = '" onerror="alert(1)" x="';
const BOESE_LINK: Link = { art: 'extern', url: 'javascript:alert(1)' };

/** Kontext mit Daten für alle dynamischen Bausteine. */
function vollerKontext(o: Partial<RenderKontext> = {}): RenderKontext {
  const bild = { id: 'b1', breite: 1600, hoehe: 900 };
  return kontext({
    beitraege: [
      {
        id: '1',
        titel: 'Alt',
        text: 'Alter Text',
        datum: '2026-01-05T10:00:00Z',
        gruppenId: 7,
        bilder: [],
      },
      {
        id: '2',
        titel: 'Neu',
        text: 'Neuer **Text**',
        datum: '2026-03-05T10:00:00Z',
        bilder: [{ bild }],
        gruppenId: 8,
      },
    ],
    termine: [
      {
        titel: 'Später',
        beginn: '2026-07-02T08:00:00Z',
        ende: '2026-07-02T09:00:00Z',
        ganztaegig: false,
        ort: 'Saal',
        kalenderId: 1,
      },
      {
        titel: 'Früher',
        beginn: '2026-07-01T08:00:00Z',
        ende: '2026-07-01T09:30:00Z',
        ganztaegig: false,
        kalenderId: 1,
      },
      {
        titel: 'Fremder Kalender',
        beginn: '2026-07-01T08:00:00Z',
        ende: '2026-07-01T09:00:00Z',
        ganztaegig: false,
        kalenderId: 99,
      },
    ],
    sliderFolien: [
      { bild, alt: 'Eins' },
      { bild: { id: 'b2' }, alt: 'Zwei', link: { art: 'extern', url: 'https://a.de' } },
    ],
    livestream: {
      aktuell: {
        id: 'v0',
        titel: 'Live',
        datum: '2026-05-03T08:00:00Z',
        adresse: 'https://video.beispiel.de/v0',
      },
      archiv: [
        { id: 'v1', titel: 'Ältere', datum: '2026-04-01T08:00:00Z' },
        { id: 'v2', titel: 'Neuere', datum: '2026-04-26T08:00:00Z', vorschaubild: { id: 'v2' } },
      ],
    },
    gruppen: [
      { id: 1, name: 'Zebra', gruppentypId: 5 },
      { id: 2, name: 'Äpfel', beschreibung: 'Beschreibung', gruppentypId: 5, bild },
      { id: 3, name: 'Andere', gruppentypId: 6 },
    ],
    ...o,
  });
}

describe('renderBaustein', () => {
  it('jeder Typ wird gerendert (ein neuer Typ ohne Renderer fällt hier auf)', () => {
    const k = vollerKontext();
    for (const typ of BAUSTEIN_TYPEN) {
      const html = renderBaustein(baustein(typ), k);
      expect(html, typ).toContain(`<div class="w-baustein w-b-${typ}">`);
      expect(html.length, typ).toBeGreaterThan(`<div class="w-baustein w-b-${typ}"></div>`.length);
    }
  });

  it('kein Typ stürzt mit leeren Daten ab, und dynamische zeigen einen ruhigen Hinweis', () => {
    const k = kontext(); // keine Daten
    for (const typ of BAUSTEIN_TYPEN)
      expect(() => renderBaustein(baustein(typ), k), typ).not.toThrow();
    expect(renderBaustein(baustein('termine'), k)).toContain('Zurzeit keine Termine.');
    expect(renderBaustein(baustein('beitraege'), k)).toContain('Zurzeit keine Beiträge.');
    expect(renderBaustein(baustein('gruppenliste'), k)).toContain('Zurzeit keine Gruppen.');
    expect(renderBaustein(baustein('livestream'), k)).toContain('Zurzeit kein Livestream.');
    expect(renderBaustein(baustein('livestream'), k)).toContain('Zurzeit keine Aufzeichnungen.');
  });

  it('Termine: nur gewählte Kalender, nach Beginn sortiert, begrenzt', () => {
    const k = vollerKontext();
    const html = renderBaustein(baustein('termine', { kalender: [1], anzahl: 5 }), k);
    expect(html).not.toContain('Fremder Kalender');
    expect(html.indexOf('Früher')).toBeGreaterThan(-1);
    expect(html.indexOf('Früher')).toBeLessThan(html.indexOf('Später'));
    const eins = renderBaustein(baustein('termine', { kalender: [1], anzahl: 1 }), k);
    expect(eins).toContain('Früher');
    expect(eins).not.toContain('Später');
  });

  it('Zeitzone: 23:30 UTC im Sommer ist in Berlin der nächste Tag, 01:30', () => {
    const k = kontext({
      termine: [
        {
          titel: 'Nachtwache',
          beginn: '2026-07-01T23:30:00Z',
          ende: '2026-07-02T00:30:00Z',
          ganztaegig: false,
          kalenderId: 1,
        },
      ],
      beitraege: [{ id: 'x', titel: 'Spät', text: 't', datum: '2026-07-01T23:30:00Z', bilder: [] }],
    });
    const termin = renderBaustein(baustein('termine', { kalender: [1] }), k);
    expect(termin).toContain('Do, 02.07.2026, 01:30 – 02:30 Uhr');
    expect(renderBaustein(baustein('beitraege'), k)).toContain('02.07.2026');
    // Winter: +1 Stunde
    const winter = kontext({
      termine: [
        {
          titel: 'W',
          beginn: '2026-12-01T23:30:00Z',
          ende: '2026-12-02T00:30:00Z',
          ganztaegig: false,
          kalenderId: 1,
        },
      ],
    });
    expect(renderBaustein(baustein('termine', { kalender: [1] }), winter)).toContain(
      'Mi, 02.12.2026, 00:30 – 01:30 Uhr',
    );
  });

  it('Zeitzone kommt aus dem Kontext, nicht aus dem Code (#847, andere Gemeinden)', () => {
    const termine = [
      {
        titel: 'Abend',
        beginn: '2026-07-02T02:00:00Z',
        ende: '2026-07-02T03:00:00Z',
        ganztaegig: false,
        kalenderId: 1,
      },
    ];
    const beitraege = [
      { id: 'x', titel: 'Spät', text: 't', datum: '2026-07-02T02:00:00Z', bilder: [] },
    ];
    const k = kontext({ termine, beitraege, zeitzone: 'America/New_York' });
    expect(renderBaustein(baustein('termine', { kalender: [1] }), k)).toContain(
      'Mi, 01.07.2026, 22:00 – 23:00 Uhr',
    );
    expect(renderBaustein(baustein('beitraege'), k)).toContain('01.07.2026');
    const archiv = { archiv: [{ id: 'v', titel: 'V', datum: '2026-07-02T02:00:00Z' }] };
    expect(
      renderBaustein(baustein('livestream', { zeigen: 'archiv' }), { ...k, livestream: archiv }),
    ).toContain('01.07.2026');
  });

  it('ganztägige und mehrtägige Termine', () => {
    const k = kontext({
      termine: [
        { titel: 'Tag', beginn: '2026-08-01', ende: '2026-08-01', ganztaegig: true, kalenderId: 1 },
        {
          titel: 'Freizeit',
          beginn: '2026-08-03',
          ende: '2026-08-07',
          ganztaegig: true,
          kalenderId: 1,
        },
      ],
    });
    const html = renderBaustein(baustein('termine', { kalender: [1] }), k);
    expect(html).toContain('Sa, 01.08.2026, ganztägig');
    expect(html).toContain('Mo, 03.08.2026 – Fr, 07.08.2026');
  });

  it('Beiträge: neueste zuerst, Gruppenfilter, Anzahl, Text als reiner Text (kein Markdown)', () => {
    const k = vollerKontext();
    const alle = renderBaustein(baustein('beitraege', { anzahl: 5 }), k);
    expect(alle.indexOf('Neu')).toBeLessThan(alle.indexOf('Alt'));
    // Beiträge aus ChurchTools sind reiner Text: Sternchen bleiben Sternchen (der alte Test erwartete hier `<strong>`).
    expect(alle).toContain('Neuer **Text**');
    expect(alle).not.toContain('<strong>');
    const gruppe7 = renderBaustein(baustein('beitraege', { gruppen: [7] }), k);
    expect(gruppe7).toContain('Alter Text');
    expect(gruppe7).not.toContain('Neuer');
    expect(renderBaustein(baustein('beitraege', { anzahl: 1 }), k)).not.toContain('Alter Text');
  });

  it('Gruppen: Typfilter und Sortierung nach Namen', () => {
    const k = vollerKontext();
    const html = renderBaustein(baustein('gruppenliste', { gruppentypen: [5] }), k);
    expect(html).not.toContain('Andere');
    expect(html.indexOf('Äpfel')).toBeLessThan(html.indexOf('Zebra'));
    expect(renderBaustein(baustein('gruppenliste'), k)).toContain('Andere');
  });

  it('Livestream: je nach „zeigen“, Archiv begrenzt und neueste zuerst', () => {
    const k = vollerKontext();
    const nurStream = renderBaustein(baustein('livestream', { zeigen: 'stream' }), k);
    expect(nurStream).toContain('Live');
    expect(nurStream).not.toContain('Ältere');
    const nurArchiv = renderBaustein(
      baustein('livestream', { zeigen: 'archiv', archivAnzahl: 1 }),
      k,
    );
    expect(nurArchiv).toContain('Neuere');
    expect(nurArchiv).not.toContain('Ältere');
    expect(nurArchiv).not.toContain('w-stream-aktuell');
    expect(nurStream).toContain('href="https://video.beispiel.de/v0"');
  });

  it('Bilder: srcset, Maße, lazy – nur das erste Bild der Seite lädt sofort', () => {
    const k = vollerKontext();
    const html = renderBaustein(baustein('bild'), k, true);
    expect(html).toContain(
      'srcset="/bilder/bild-1-480.jpg 480w, /bilder/bild-1-800.jpg 800w, /bilder/bild-1-1200.jpg 1200w, /bilder/bild-1-1600.jpg 1600w"',
    );
    expect(html).toContain('width="1600" height="900"');
    expect(html).not.toContain('loading="lazy"');
    expect(renderBaustein(baustein('bild'), k)).toContain('loading="lazy"');

    const s = seiteMit([
      baustein('ueberschrift'),
      baustein('bild', { id: 'a' }),
      baustein('bild', { id: 'b' }),
    ]);
    const doc = renderSeite(s, k);
    expect(doc.match(/loading="lazy"/g)).toHaveLength(1);
  });

  it('„Keine Beschreibung“ (W4-2a): alt="" bei Bild, Bild + Text und jedem Galerie-Bild – auch wenn im Feld noch Text steht', () => {
    const k = kontext();
    const bild = renderBaustein(baustein('bild', { alt: 'Haus', ohneBeschreibung: true }), k);
    expect(bild).toContain('alt=""');
    expect(bild).not.toContain('alt="Haus"');
    const bt = renderBaustein(baustein('bildText', { alt: 'Haus', ohneBeschreibung: true }), k);
    expect(bt).toContain('alt=""');
    expect(bt).not.toContain('alt="Haus"');
    const g = renderBaustein(
      baustein('galerie', {
        bilder: [
          { bild: { id: 'a' }, alt: 'Eins', ohneBeschreibung: true },
          { bild: { id: 'b' }, alt: 'Zwei' },
        ],
      }),
      k,
    );
    expect(g).not.toContain('alt="Eins"');
    expect(g).toContain('alt="Zwei"'); // nur das markierte Bild wird leer
    expect(g.match(/alt=""/g)).toHaveLength(1);
  });

  it('ohne Kennzeichen bleibt alles wie vorher: der Text kommt, und ein leeres Feld bleibt leer (das Attribut fehlt nie)', () => {
    const k = kontext();
    expect(renderBaustein(baustein('bild', { alt: 'Haus' }), k)).toContain('alt="Haus"');
    expect(renderBaustein(baustein('bild', { alt: '' }), k)).toContain('alt=""');
  });

  it('kleine Bilder bekommen keine Breiten, die sie nicht hergeben', () => {
    const k = kontext();
    const html = renderBaustein(baustein('bild', { bild: { id: 'k', breite: 600 } }), k);
    expect(html).toContain('480w');
    expect(html).not.toContain('800w');
  });

  it('Kontaktformular: Ziel aus den Einstellungen, Honigtopf, Labels, kein Skript', () => {
    const html = renderBaustein(baustein('kontaktformular'), kontext());
    expect(html).toContain(
      '<form class="w-formular" method="post" action="https://formular.beispiel.de/annahme">',
    );
    expect(html).toContain('name="website"');
    expect(html).toMatch(/class="w-honig" hidden/);
    for (const feld of ['name', 'email', 'nachricht']) {
      expect(html).toMatch(new RegExp(`<label for="b-kontaktformular-${feld}">[^<]+</label>`));
    }
    const ohne = renderBaustein(
      baustein('kontaktformular'),
      kontext({ einstellungen: einstellungen({ kontaktAdresse: undefined }) }),
    );
    expect(ohne).not.toContain('<form');
    expect(ohne).toContain('noch nicht eingerichtet');
  });

  it('Slider: Folien als Liste, Intervall als Datenattribut, ohne Folien nichts', () => {
    const html = renderBaustein(baustein('slider'), vollerKontext());
    expect(html).toContain('<div class="w-slider" data-intervall="6">');
    expect(html.match(/class="w-folie"/g)).toHaveLength(2);
    expect(html).toContain('<a class="w-folie" href="https://a.de" rel="noopener">');
    expect(renderBaustein(baustein('slider'), kontext())).toBe(
      '<div class="w-baustein w-b-slider"></div>',
    );
  });

  /** Eine Knopf-Reihe mit EINEM Knopf. */
  const einKnopf = (ziel: Link, art: 'haupt' | 'neben' = 'haupt', text = 'Los') =>
    baustein('knoepfe', { knoepfe: [{ text, ziel, art }] });

  it('Knöpfe und Seiten-Link über adresseVon des Kontexts', () => {
    const k = kontext({ seiten: [seite(), seite({ id: 'x', pfad: 'zweite', startseite: false })] });
    expect(renderBaustein(baustein('knoepfe'), k)).toContain('href="/"');
    const zweite = einKnopf({ art: 'seite', seiteId: 'x' });
    expect(renderBaustein(zweite, k)).toContain('href="/zweite/"');
    const vorschau = kontext({ seiten: k.seiten, adresseVon: (s) => `?seite=${s.id}` });
    expect(renderBaustein(zweite, vorschau)).toContain('href="?seite=x"');
    // toter Link: kein href
    const tot = einKnopf({ art: 'seite', seiteId: 'weg' });
    expect(renderBaustein(tot, k)).not.toContain('href');
    // Sprunglink
    expect(renderBaustein(einKnopf({ art: 'anker', anker: 'termine' }), k)).toContain(
      'href="#termine"',
    );
  });

  it('Knopf-Reihe: Klassen des Entwurfs, Reihenfolge, haupt/neben', () => {
    const html = renderBaustein(baustein('knoepfe'), kontext());
    expect(html).toContain('<div class="w-knopfreihe">');
    expect(html).toMatch(/<a class="w-knopf" href="\/">Mehr erfahren<\/a>/);
    expect(html).toMatch(
      /<a class="w-knopf w-knopf--neben" href="https:\/\/beispiel.de" rel="noopener">Zweiter Weg<\/a>/,
    );
    expect(html.indexOf('Mehr erfahren')).toBeLessThan(html.indexOf('Zweiter Weg'));
  });

  it('keine externen Ressourcen: nur der eine Skript-Verweis, nie ein iframe, keine fremden Hosts in src/srcset', () => {
    const s = seiteMit(BAUSTEIN_TYPEN.map((t) => baustein(t)));
    const doc = renderSeite(s, vollerKontext());
    expect(doc.match(/<script\b/gi)).toHaveLength(1);
    expect(doc).toContain('<script src="/website.js" defer></script>');
    expect(doc).not.toMatch(/<(iframe|object|embed)\b/i);
    expect(doc).not.toMatch(/\son\w+=/i);
    expect(doc).not.toMatch(/(?:src|srcset)="https?:/);
    // `style="…"` gibt es nur, wenn ein Abschnitt oder eine Spalte eigene Werte hat – hier keine
    expect(doc).not.toMatch(/\sstyle=/);
  });
});

describe('Schutz vor Einschleusen (XSS)', () => {
  /**
   * Strukturell prüfen statt nach Wörtern zu suchen: Eingeschleuste Zeichen stehen im Text oder im Attributwert
   * ohnehin als Text da – gefährlich wäre nur ein ECHTES Tag `<script>` oder ein ECHTES Attribut `on…=`. Weil alles
   * geschützt wird, kommt in Tags kein `>` aus Daten vor; die Tag-Suche ist deshalb sicher.
   */
  function pruefe(vollesDoc: string) {
    // Der EINE erlaubte Skript-Verweis (Adresse vom Kontext) gehört dazu – alles andere nicht.
    const doc = vollesDoc.replace(/<script src="[^"]*" defer><\/script>/g, '');
    const tags = doc.match(/<[a-z!/][^>]*>/gi) ?? [];
    for (const tag of tags) {
      expect(tag, 'Skript-Tag').not.toMatch(/^<\/?script/i);
      const ohneWerte = tag.replace(/="[^"]*"/g, '=""');
      expect(ohneWerte, `Ereignis-Attribut in ${tag}`).not.toMatch(/\son\w+/i);
      expect((tag.match(/"/g) ?? []).length % 2, `Anführungszeichen-Ausbruch in ${tag}`).toBe(0);
    }
    for (const m of doc.matchAll(/href="([^"]*)"/g)) {
      expect(m[1].trim(), 'href').not.toMatch(/^javascript:/i);
    }
    expect(doc).not.toContain(BOESE_TEXT);
    expect(doc).not.toMatch(/<script/i);
  }

  const bild = { id: BOESE_ATTR };

  it('alle Textfelder der Bausteine', () => {
    const bausteine: Baustein[] = [
      baustein('ueberschrift', { text: BOESE_TEXT }),
      baustein('text', {
        markdown: `${BOESE_TEXT}\n\n[x](javascript:alert(1))\n\n**${BOESE_TEXT}**`,
      }),
      baustein('bild', { alt: BOESE_ATTR, unterschrift: BOESE_TEXT, bild }),
      baustein('bildText', { alt: BOESE_ATTR, markdown: BOESE_TEXT, bild }),
      baustein('galerie', { bilder: [{ bild, alt: BOESE_ATTR, unterschrift: BOESE_TEXT }] }),
      baustein('knoepfe', {
        knoepfe: [
          { text: BOESE_TEXT, ziel: BOESE_LINK, art: 'haupt' },
          { text: BOESE_ATTR, ziel: BOESE_LINK, art: 'neben' },
        ],
      }),
      baustein('akzentzeile', { text: BOESE_TEXT }),
      baustein('kontaktformular', { einleitung: BOESE_TEXT, id: BOESE_ATTR }),
    ];
    const k = vollerKontext({
      bildAdresse: (b, breite) => `/x/${b.id}-${breite}.jpg`,
      beitraege: [
        {
          id: BOESE_ATTR,
          titel: BOESE_TEXT,
          text: BOESE_TEXT,
          datum: BOESE_ATTR,
          bilder: [{ bild, beschreibung: BOESE_ATTR }],
        },
      ],
      termine: [
        {
          titel: BOESE_TEXT,
          beginn: '2026-07-01T08:00:00Z',
          ende: '2026-07-01T09:00:00Z',
          ganztaegig: false,
          ort: BOESE_TEXT,
          kalenderId: 1,
        },
      ],
      sliderFolien: [{ bild, alt: BOESE_ATTR, link: BOESE_LINK }],
      livestream: {
        aktuell: {
          id: BOESE_ATTR,
          titel: BOESE_TEXT,
          datum: BOESE_ATTR,
          adresse: 'javascript:alert(1)',
        },
        archiv: [{ id: 'a', titel: BOESE_TEXT, datum: '2026-04-01T08:00:00Z', vorschaubild: bild }],
      },
      gruppen: [{ id: 1, name: BOESE_TEXT, beschreibung: BOESE_TEXT, gruppentypId: 1, bild }],
    });
    const alle = [
      ...bausteine,
      baustein('beitraege', { id: 'b2' }),
      baustein('termine', { id: 't2', kalender: [1] }),
      baustein('slider', { id: 's2' }),
      baustein('livestream', { id: 'l2' }),
      baustein('gruppenliste', { id: 'g2' }),
    ];
    for (const b of alle) pruefe(renderBaustein(b, k));
    pruefe(renderSeite(seiteMit(alle), k));
  });

  it('Seitentitel, Beschreibung, Gemeindename, Stylesheet, Sprache, Menü und Fußzeile', () => {
    const start = seite({ titel: BOESE_TEXT, beschreibung: BOESE_ATTR });
    const k = kontext({
      seiten: [start],
      stylesheet: BOESE_ATTR,
      skriptAdresse: BOESE_ATTR,
      einstellungen: einstellungen({
        name: BOESE_TEXT,
        sprache: 'de',
        fusszeile: [
          { titel: BOESE_TEXT, ziel: BOESE_LINK },
          { titel: BOESE_ATTR, ziel: { art: 'extern', url: 'https://a.de/"onerror="x' } },
        ],
        logo: bild,
      }),
      bildAdresse: (b, breite) => `/x/${b.id}-${breite}.jpg`,
      menue: menue([
        { titel: BOESE_TEXT, ziel: BOESE_LINK, unter: [{ titel: BOESE_ATTR, ziel: BOESE_LINK }] },
      ]),
    });
    const doc = renderSeite(start, k);
    pruefe(doc);
    expect(doc).toContain('&lt;script&gt;alert(1)&lt;/script&gt; – &lt;script&gt;');
    expect(doc).not.toContain('javascript:');
  });

  it('Anführungszeichen im Attribut werden ersetzt – auch im Alt-Text und in Adressen', () => {
    const html = renderBaustein(baustein('bild', { alt: 'a"b\'c' }), kontext());
    expect(html).toContain('alt="a&quot;b&#39;c"');
    const knopf = baustein('knoepfe', {
      knoepfe: [{ text: 'x', ziel: { art: 'extern', url: 'https://a.de/?q="x"' }, art: 'haupt' }],
    });
    expect(renderBaustein(knopf, kontext())).toContain('href="https://a.de/?q=&quot;x&quot;"');
  });
});

describe('renderSeite', () => {
  const zweite: Seite = seite({ id: 'z', titel: 'Zweite', pfad: 'zweite', startseite: false });
  const m = menue([
    { titel: 'Start', ziel: { art: 'seite', seiteId: 'seite-start' } },
    {
      titel: 'Mehr',
      ziel: { art: 'seite', seiteId: 'z' },
      unter: [{ titel: 'Intern', ziel: { art: 'seite', seiteId: 'z' } }],
    },
  ]);

  it('mit `stylesheetText` steht ein `<style>` statt des `<link>`; `</style>` im Text bricht nicht aus', () => {
    const k = kontext({
      seiten: [seite()],
      stylesheetText: 'a{color:red}</style><script>x()</script><style>',
    });
    const doc = renderSeite(seite(), k);
    expect(doc).not.toContain('<link rel="stylesheet"');
    expect(doc).toContain('<style>a{color:red}<\\/style>');
    expect(doc).not.toContain('</style><script>');
  });

  it('ohne `skriptAdresse` (oder leer) steht kein Seiten-Skript im Dokument', () => {
    for (const skriptAdresse of [undefined, '']) {
      const doc = renderSeite(seite(), kontext({ seiten: [seite()], skriptAdresse }));
      expect(doc).not.toMatch(/<script\b/);
    }
  });

  it('vollständiges Dokument mit Titel, Sprache, Beschreibung, Stylesheet', () => {
    const k = kontext({ seiten: [seite(), zweite], menue: m });
    const doc = renderSeite(seite({ beschreibung: 'Kurz und gut' }), k);
    expect(doc.startsWith('<!doctype html>\n<html lang="de">')).toBe(true);
    expect(doc).toContain('<title>Startseite – Beispielgemeinde</title>');
    expect(doc).toContain('<meta name="description" content="Kurz und gut">');
    expect(doc).toContain('<link rel="stylesheet" href="/website.css">');
    expect(doc).toContain('<script src="/website.js" defer></script>');
    expect(doc).toContain('<main id="inhalt"');
    expect(doc).toContain('<footer');
    expect(renderSeite(seite(), k)).not.toContain('name="description"');
  });

  it('gleiche Eingabe, gleiche Ausgabe', () => {
    const s = seiteMit(BAUSTEIN_TYPEN.map((t) => baustein(t)));
    expect(renderSeite(s, vollerKontext())).toBe(renderSeite(s, vollerKontext()));
  });

  it('noindex nur, wenn eingestellt', () => {
    const an = kontext({ einstellungen: einstellungen({ noindex: true }) });
    expect(renderSeite(seite(), an)).toContain('<meta name="robots" content="noindex">');
    expect(renderSeite(seite(), kontext())).not.toContain('robots');
  });

  it('aria-current="page" genau auf dem aktuellen Menüpunkt', () => {
    const k = kontext({ seiten: [seite(), zweite], menue: m });
    const start = renderSeite(seite(), k);
    expect(start.match(/aria-current="page"/g)).toHaveLength(1);
    expect(start).toMatch(/<a href="\/" aria-current="page">Start<\/a>/);
    const doc = renderSeite(zweite, k);
    // „Mehr“ und der Unterpunkt „Intern“ zeigen beide auf die Seite
    expect(doc.match(/aria-current="page"/g)).toHaveLength(2);
    expect(doc).toContain('<a href="/">Start</a>'); // nicht aktuell → ohne Marke
  });

  it('ein aktiver Unterpunkt markiert den Elternpunkt mit aria-current="true"', () => {
    const ziel = { art: 'seite' as const, seiteId: 'z' };
    const k = kontext({
      seiten: [seite(), zweite],
      menue: menue([
        {
          titel: 'Eltern',
          ziel: { art: 'seite', seiteId: 'seite-start' },
          unter: [{ titel: 'Kind', ziel }],
        },
      ]),
    });
    const doc = renderSeite(zweite, k);
    expect(doc).toContain('aria-current="true">Eltern');
    expect(doc).toContain('aria-current="page">Kind');
  });

  it('Logo mit Namen als Alternativtext, Fußzeilen-Links, Standard-Adresse', () => {
    const k = kontext({
      seiten: [seite(), zweite],
      einstellungen: einstellungen({
        logo: { id: 'logo', breite: 400, hoehe: 100 },
        fusszeile: [
          { titel: 'Impressum', ziel: { art: 'seite', seiteId: 'z' } },
          { titel: 'Extern', ziel: { art: 'extern', url: 'https://a.de' } },
        ],
      }),
    });
    const doc = renderSeite(seite(), k);
    expect(doc).toContain('alt="Beispielgemeinde"');
    expect(doc).toContain('<a href="/zweite/">Impressum</a>');
    expect(doc).toContain('<a href="https://a.de" rel="noopener">Extern</a>');
    expect(standardAdresse(seite())).toBe('/');
    expect(standardAdresse(zweite)).toBe('/zweite/');
  });

  it('leere Seite ohne Menü und Fußzeile rendert ohne Absturz', () => {
    const doc = renderSeite(seite(), kontext());
    expect(doc).toContain('<main id="inhalt" class="w-seite">');
    expect(doc).not.toContain('<nav');
  });
});

// ── Beiträge, Termine und Bildansicht (W5-5-2) – die Daten kommen aus den Erzeugern, nicht aus Literalen ──────────────────────

/** Ein Beitrag mit `n` Bildern, so wie `beitraegeAusCt` ihn aus der Rohform liest. */
function beitragMit(n: number, o: Parameters<typeof ctBeitrag>[0] = {}): Beitrag {
  const bilder = Array.from({ length: n }, (_, i) => 4010 + i);
  return beitraegeAusCt([ctBeitrag({ bilder, ...o })])[0];
}
const MIT_ANSICHT = { bildansichtAdresse: (b: Beitrag) => `/beitraege/${b.id}/` };
const beitraegeHtml = (b: Beitrag[], o: Partial<RenderKontext> = {}) =>
  renderBaustein(baustein('beitraege', { anzahl: 10 }), kontext({ beitraege: b, ...o }));
const anzahlIn = (html: string, muster: RegExp) => html.match(muster)?.length ?? 0;

describe('Beiträge nach dem Entwurf W5-5-1', () => {
  it('Kopfzeile „Gruppe · Datum“, Titel, ganzer Text, Anker „w-beitrag-<id>“ – keine Klassen-Zusätze des Entwurfs', () => {
    const html = beitraegeHtml([beitragMit(0, { id: 22 })]);
    expect(html).toContain('<div class="w-beitraege">');
    expect(html).toContain('<article class="w-beitrag" id="w-beitrag-22">');
    expect(html).toContain(
      '<p class="w-beitrag-kopf">Gemeindeinfos · <time datetime="2026-12-15T10:16:03Z">15.12.2026</time></p>',
    );
    expect(html).toContain('<h3 class="w-beitrag-titel">Gartentag im Advent</h3>');
    expect(html).toContain('<p>Liebe Gemeinde,</p><p>Danke für alles!</p>');
    expect(html).not.toMatch(/--liste|--voll|w-beitrag-bild\b/);
  });

  it('ohne Gruppenname nur das Datum, ohne Titel kein <h3>, ohne Bilder kein Bilderblock', () => {
    const b = beitragMit(0, { titel: '  ', gruppe: null });
    const html = beitraegeHtml([b]);
    expect(html).toContain('<p class="w-beitrag-kopf"><time datetime=');
    expect(html).not.toContain('<h3');
    expect(html).not.toContain('w-beitrag-bilder');
  });

  it('Text ist reiner Text: ein Link wird erkannt, Markdown nicht gedeutet', () => {
    const b = beitragMit(0, { inhalt: 'Mehr: https://beispiel.de/x.\n**nicht fett**' });
    const html = beitraegeHtml([b]);
    expect(html).toContain(
      '<a href="https://beispiel.de/x" rel="noopener">https://beispiel.de/x</a>.<br>**nicht fett**',
    );
    expect(html).not.toContain('<strong>');
  });

  it('Bilderblock: 1, 2, 3 und 4 Bilder – die Klasse zählt, jede Kachel führt zu „<Ansicht>#bild-<n>“; nichts von „+N“', () => {
    for (const n of [1, 2, 3, 4]) {
      const html = beitraegeHtml([beitragMit(n, { id: 22 })], MIT_ANSICHT);
      expect(html, String(n)).toContain(`<div class="w-beitrag-bilder w-beitrag-bilder--${n}">`);
      expect(anzahlIn(html, /class="w-beitrag-kachel"/g), String(n)).toBe(n);
      for (let i = 1; i <= n; i++)
        expect(html).toContain(`<a class="w-beitrag-kachel" href="/beitraege/22/#bild-${i}">`);
      expect(html, String(n)).not.toContain('w-beitrag-mehr');
    }
  });

  it('ab 5 Bildern vier Kacheln, auf der vierten „+N“ (N = Anzahl − 4); der Alternativtext nennt die weiteren Bilder', () => {
    const fuenf = beitraegeHtml([beitragMit(5)], MIT_ANSICHT);
    expect(anzahlIn(fuenf, /class="w-beitrag-kachel"/g)).toBe(4);
    expect(fuenf).toContain('<span class="w-beitrag-mehr" aria-hidden="true">+1</span>');
    expect(fuenf).toContain(
      'alt="Bild 4 von 5 zu „Gartentag im Advent“ – 1 weiteres Bild ansehen"',
    );
    expect(fuenf).not.toContain('Bild 5 von 5');
    const sechs = beitraegeHtml([beitragMit(6)], MIT_ANSICHT);
    expect(anzahlIn(sechs, /class="w-beitrag-kachel"/g)).toBe(4);
    expect(sechs).toContain('aria-hidden="true">+2</span>');
    expect(sechs).toContain(
      'alt="Bild 4 von 6 zu „Gartentag im Advent“ – 2 weitere Bilder ansehen"',
    );
    // Genau eine „+N“-Kachel, und es ist die letzte.
    expect(anzahlIn(sechs, /w-beitrag-mehr/g)).toBe(1);
    expect(sechs.indexOf('w-beitrag-mehr')).toBeGreaterThan(sechs.indexOf('Bild 3 von 6'));
  });

  it('Alternativtext: die Beschreibung aus ChurchTools, sonst „Bild 2 von 6 zu „Titel““ (ohne Titel „Bild 2 von 6“)', () => {
    const mit = beitragMit(3, { beschreibungen: { 4011: 'Die Gruppe beim Laubharken' } });
    const html = beitraegeHtml([mit]);
    expect(html).toContain('alt="Bild 1 von 3 zu „Gartentag im Advent“"');
    expect(html).toContain('alt="Die Gruppe beim Laubharken"');
    expect(html).toContain('alt="Bild 3 von 3 zu „Gartentag im Advent“"');
    const ohneTitel = beitraegeHtml([beitragMit(2, { titel: '' })]);
    expect(ohneTitel).toContain('alt="Bild 2 von 2"');
    // Beschreibung UND „+N“: beides steht im Alternativtext der vierten Kachel.
    const sechs = beitragMit(6, { beschreibungen: { 4013: 'Kaffeetafel' } });
    expect(beitraegeHtml([sechs])).toContain('alt="Kaffeetafel – 2 weitere Bilder ansehen"');
  });

  it('ohne Bildansicht-Adresse (Vorschau) oder mit leerer sind die Kacheln keine Links', () => {
    for (const o of [{}, { bildansichtAdresse: () => '' }]) {
      const html = beitraegeHtml([beitragMit(2)], o);
      expect(html).toContain('<span class="w-beitrag-kachel">');
      expect(html).not.toContain('<a class="w-beitrag-kachel"');
    }
  });

  it('Beitragsbilder gibt es nur in 480, 800 und 1200 – nie in 1600, auch wenn das Bild breiter ist; alles andere bleibt bei BILD_BREITEN', () => {
    expect(BEITRAG_BREITEN).toEqual([480, 800, 1200]);
    const k = kontext({ beitraege: [beitragMit(2)], ...MIT_ANSICHT });
    const gefragt: number[] = [];
    k.bildAdresse = (bild, breite) => {
      gefragt.push(breite);
      return `/b/${bild.id}-${breite}`;
    };
    // Ein Bild mit Maßen: im Beitrag nehmen wir sie nicht an (die Liste von ChurchTools nennt keine), darum alle Breiten der Liste.
    renderBaustein(baustein('beitraege', { anzahl: 10 }), k);
    expect(new Set(gefragt)).toEqual(new Set(BEITRAG_BREITEN));
    // Ein Bild MIT Maßen (das Terminbild) bekommt keine 1600er, obwohl es 1600 breit ist.
    const termin = { ...termineAusCt([ctTermin({ bild: 4020 })])[0] };
    termin.bild = { id: termin.bild!.id, breite: 1600, hoehe: 900 };
    const breiten: number[] = [];
    renderBaustein(
      baustein('termine', { kalender: [7] }),
      kontext({
        termine: [{ ...termin, beschreibung: 'Text' }],
        bildAdresse: (_b, w) => (breiten.push(w), `/b-${w}`),
      }),
    );
    expect(new Set(breiten)).toEqual(new Set(BEITRAG_BREITEN));
    // Und ein Bild-Baustein bleibt bei BILD_BREITEN.
    const baustein1600: number[] = [];
    renderBaustein(
      baustein('bild', { bild: { id: 'x', breite: 1600, hoehe: 900 } }),
      kontext({ bildAdresse: (_b, w) => (baustein1600.push(w), `/b-${w}`) }),
    );
    expect(new Set(baustein1600)).toEqual(new Set(BILD_BREITEN));
  });
});

describe('Termine nach dem Entwurf W5-5-1', () => {
  const termineHtml = (roh: object[]) =>
    renderBaustein(
      baustein('termine', { kalender: [7], anzahl: 10 }),
      kontext({ termine: termineAusCt(roh) }),
    );

  it('ohne Beschreibung und ohne Bild kein „Mehr“; mit Untertitel steht er unter dem Titel', () => {
    const html = termineHtml([ctTermin({ untertitel: 'mit Kinderprogramm' })]);
    expect(html).not.toContain('<details');
    expect(html).toContain(
      '<h3 class="w-termin-titel">Gebetsabend</h3><p class="w-termin-untertitel">mit Kinderprogramm</p><p class="w-termin-wann"><time datetime="2026-12-16T18:30:00Z">',
    );
    expect(termineHtml([ctTermin()])).not.toContain('w-termin-untertitel');
  });

  it('mit Beschreibung: zugeklapptes „Mehr“ (nie „open“) mit dem Text als reinem Text', () => {
    const html = termineHtml([
      ctTermin({ beschreibung: 'Ein Nachmittag.\nKuchen: https://beispiel.de/fest' }),
    ]);
    expect(html).toContain(
      '<details class="w-termin-mehr"><summary>Mehr</summary><div class="w-termin-beschreibung">',
    );
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain(
      '<p>Ein Nachmittag.<br>Kuchen: <a href="https://beispiel.de/fest" rel="noopener">',
    );
    expect(html).not.toContain('<img'); // ohne Bild kein Bild
  });

  it('mit Bild: das Bild (alt="") steht vor dem Text; nur ein Bild genügt für „Mehr“', () => {
    const mitBeidem = termineHtml([ctTermin({ beschreibung: 'Text', bild: 4020 })]);
    expect(mitBeidem).toMatch(
      /<div class="w-termin-beschreibung"><img class="w-termin-bild"[^>]* alt=""[^>]*><p>Text<\/p>/,
    );
    const nurBild = termineHtml([ctTermin({ bild: 4020 })]);
    expect(nurBild).toContain('<summary>Mehr</summary>');
    expect(nurBild).toContain('class="w-termin-bild"');
  });

  it('der Termin bleibt sonst wie bisher: Datumskachel, <time>, Ort', () => {
    const html = termineHtml([ctTermin()]);
    expect(html).toContain(
      '<div class="w-termin-datum"><span class="w-tag">16</span><span class="w-monat">DEZ</span></div>',
    );
    expect(html).toContain('Mi, 16.12.2026, 19:30 – 21:00 Uhr');
    expect(html).toContain('<p class="w-ort">Gemeindehaus, kleiner Saal</p>');
  });
});

describe('renderBildansicht (E-W58)', () => {
  const ansicht = (b: Beitrag, o: Partial<RenderKontext> = {}) =>
    renderBildansicht(b, '/#w-beitrag-22', kontext(o));
  const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

  it('ein vollständiges Dokument ohne Seitenkopf, Fußzeile und Skript; Titel „Bilder: <Titel> – <Gemeinde>“', () => {
    const html = ansicht(beitragMit(6));
    expect(html.startsWith('<!doctype html>\n<html lang="de">')).toBe(true);
    expect(html).toContain('<title>Bilder: Gartentag im Advent – Beispielgemeinde</title>');
    expect(html).toContain('<body class="w-ba">');
    expect(html).not.toMatch(/<script|<nav|<footer|w-kopf\b|w-fuss/);
    expect(anzahlIn(html, /<head>/g)).toBe(1);
  });

  it('immer noindex – auch wenn die Einstellungen es erlauben – und nur einmal, wenn sie es ohnehin verlangen', () => {
    const erlaubt = ansicht(beitragMit(2), { einstellungen: einstellungen({ noindex: false }) });
    expect(anzahlIn(erlaubt, /<meta name="robots" content="noindex">/g)).toBe(1);
    const verlangt = ansicht(beitragMit(2), { einstellungen: einstellungen({ noindex: true }) });
    expect(anzahlIn(verlangt, /<meta name="robots"/g)).toBe(1);
    // Zur Gegenprobe: eine Seite der Website bleibt bei den Einstellungen.
    expect(renderSeite(seite(), kontext())).not.toContain('noindex');
  });

  it('Kopf: „Gruppe · Datum“, Titel als h1, „×“ mit Beschriftung und Ziel „zurück“', () => {
    const d = doc(ansicht(beitragMit(2)));
    expect(d.querySelector('.w-ba-kopf .w-beitrag-kopf')?.textContent).toBe(
      'Gemeindeinfos · 15.12.2026',
    );
    expect(d.querySelector('h1')?.textContent).toBe('Gartentag im Advent');
    const zu = d.querySelector('a.w-ba-zu');
    expect(zu?.getAttribute('aria-label')).toBe('Bilder schließen');
    expect(zu?.getAttribute('href')).toBe('/#w-beitrag-22');
  });

  it('ohne Titel heißt die Überschrift „Bilder“, der Titel des Dokuments auch', () => {
    const html = ansicht(beitragMit(2, { titel: '' }));
    expect(doc(html).querySelector('h1')?.textContent).toBe('Bilder');
    expect(html).toContain('<title>Bilder – Beispielgemeinde</title>');
  });

  it('eine Figur je Bild („bild-1“ …), Pfeile als Sprunglinks, „2 von 6“; kein Pfeil über den Rand', () => {
    const d = doc(ansicht(beitragMit(6)));
    const figuren = [...d.querySelectorAll('figure.w-ba-bild')];
    expect(figuren.map((f) => f.id)).toEqual([
      'bild-1',
      'bild-2',
      'bild-3',
      'bild-4',
      'bild-5',
      'bild-6',
    ]);
    expect(figuren[1].querySelector('figcaption')?.textContent).toBe('2 von 6');
    const pfeile = (f: Element) =>
      [...f.querySelectorAll('a.w-ba-pfeil')].map((a) => a.getAttribute('href'));
    expect(pfeile(figuren[0])).toEqual(['#bild-2']);
    expect(pfeile(figuren[1])).toEqual(['#bild-1', '#bild-3']);
    expect(pfeile(figuren[5])).toEqual(['#bild-5']);
    expect(figuren[1].querySelector('.w-ba-pfeil--weiter')?.getAttribute('aria-label')).toBe(
      'Nächstes Bild',
    );
    expect(figuren[1].querySelector('.w-ba-pfeil--zurueck')?.getAttribute('aria-label')).toBe(
      'Voriges Bild',
    );
  });

  it('bei einem Bild weder Pfeile noch Zählung; das erste Bild lädt sofort, die übrigen träge', () => {
    const eins = doc(ansicht(beitragMit(1)));
    expect(eins.querySelectorAll('.w-ba-pfeil, figcaption').length).toBe(0);
    const viele = [...doc(ansicht(beitragMit(3))).querySelectorAll('figure img')];
    expect(viele.map((i) => i.getAttribute('loading'))).toEqual([null, 'lazy', 'lazy']);
  });

  it('der Alternativtext ist derselbe wie in der Kachel (Beschreibung, sonst „Bild n von N zu …“)', () => {
    const b = beitragMit(2, { beschreibungen: { 4011: 'Das Team' } });
    const bilder = [...doc(ansicht(b)).querySelectorAll('figure img')].map((i) =>
      i.getAttribute('alt'),
    );
    expect(bilder).toEqual(['Bild 1 von 2 zu „Gartentag im Advent“', 'Das Team']);
  });
});

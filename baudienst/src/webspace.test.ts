import { describe, expect, it } from 'vitest';
import { istReservierterPfad } from '@shared/website/modell';
import {
  ANGEHALTEN,
  HTACCESS,
  HTACCESS_NEU,
  PRUEF_KOPF,
  SCHREIBER,
  SPERRE,
  dateienLesen,
  dateienListe,
  fremdeEintraege,
  freierOrdnerFehler,
  htaccess,
  htaccessLesen,
  markeLesen,
  markeText,
  naechsteVersion,
  ordnerVon,
  sicherPfad,
  versionAus,
  versionName,
  versionen,
  type Eintrag,
} from './webspace';
import { loeschBefehle } from './hochladen';

const e = (name: string, ordner = false): Eintrag => ({ name, ordner, groesse: 1 });

describe('htaccess', () => {
  const text = htaccess(3, 'cafe0123');

  it('der Text für v3 (Beispiel, ganz)', () => {
    expect(text).toBe(`# baudienst v3 cafe0123
# Von Hand nicht ändern – der Bau-Dienst schreibt diese Datei bei jedem Umschalten neu.

RewriteEngine On
ErrorDocument 404 /v3/404.html

# Die Dateiliste einer Version ist nur für den Bau-Dienst.
RewriteRule (^|/)\\.dateien$ - [F]

# Keine doppelten Adressen: /v<N>/… gibt es für Besucher nicht (404 mit der eigenen Seite). Nur der Bau-Dienst darf mit seinem
# Kopf X-Baudienst-Pruefung dorthin (er prüft eine neue Version, BEVOR sie online ist). Der interne Schritt unten und die
# Fehlerseite (ErrorDocument) tragen REDIRECT_STATUS und sind ausgenommen.
RewriteCond %{REQUEST_URI} ^/v[0-9]+(/|$)
RewriteCond %{ENV:REDIRECT_STATUS} ^$
RewriteCond %{HTTP:X-Baudienst-Pruefung} ^$
RewriteRule ^ - [R=404,L]

# Ordner ohne Schrägstrich am Ende: umleiten, bevor Apache es mit der Versionsnummer tut.
RewriteCond %{REQUEST_URI} !^/v[0-9]+/
RewriteCond %{REQUEST_FILENAME}::%{REQUEST_URI} ^(.*?)(/[^:]*)::\\2$
RewriteCond %1/v3%2 -d
RewriteRule ^(.+[^/])$ /$1/ [R=301,L]

# Alles andere kommt aus dem Ordner der aktuellen Version.
RewriteCond %{REQUEST_URI} !^/v[0-9]+/
RewriteRule ^(.*)$ v3/$1 [L]

<IfModule mod_mime.c>
  AddType font/woff2 .woff2
  AddType image/webp .webp
</IfModule>

<IfModule mod_headers.c>
  # Seiten: immer nachfragen (der Inhalt wechselt mit jeder Version).
  <FilesMatch "\\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
  # Bilder und Schriften: eine Woche.
  <FilesMatch "\\.(woff2|webp)$">
    Header set Cache-Control "public, max-age=604800"
  </FilesMatch>
  # assets/ (Stylesheet und Skript, der Hash steht im Namen): ändert sich nie unter demselben Namen.
  <If "%{REQUEST_URI} =~ m#^(/v[0-9]+)?/assets/#">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </If>
</IfModule>
`);
  });

  it('die Kommentarzeile lässt sich wieder lesen', () => {
    expect(htaccessLesen(text)).toEqual({ version: 3, fingerabdruck: 'cafe0123' });
    expect(htaccessLesen('RewriteEngine On\n')).toBeNull();
    expect(htaccessLesen('# baudienst v0 cafe0123\n')).toBeNull();
    expect(htaccessLesen('# baudienst v3 ZZZZ\n')).toBeNull();
  });

  it('jede Version steht in allen drei Stellen (Fehlerseite, Prüfung, Umschreibung)', () => {
    const t = htaccess(12, 'cafe0123');
    expect(t).toContain('ErrorDocument 404 /v12/404.html');
    expect(t).toContain('RewriteCond %1/v12%2 -d');
    expect(t).not.toContain('DOCUMENT_ROOT');
    expect(t).toContain('RewriteRule ^(.*)$ v12/$1 [L]');
    expect(t).not.toMatch(/v3\b/);
  });

  it('ohne Options-Zeile (könnte auf geteiltem Hosting einen 500 auslösen), Zwischenspeicher nur im IfModule', () => {
    expect(text).not.toMatch(/^Options/m);
    const vorHeaders = text.slice(0, text.indexOf('<IfModule mod_headers.c>'));
    expect(vorHeaders).not.toContain('Header ');
  });

  it('die Regel für Ordner ohne Schrägstrich steht VOR der allgemeinen Umschreibung (sonst käme sie nie an die Reihe)', () => {
    expect(text.indexOf('RewriteRule ^(.+[^/])$ /$1/ [R=301,L]')).toBeLessThan(
      text.indexOf('RewriteRule ^(.*)$ v3/$1 [L]'),
    );
    expect(text.indexOf('(^|/)\\.dateien$')).toBeLessThan(text.indexOf('[R=301,L]'));
  });

  it('keine doppelten Adressen: /v<N>/ ist für Besucher 404 – nur mit dem Prüf-Kopf, nicht beim internen Schritt, VOR der Umleitung und Umschreibung', () => {
    const regel = 'RewriteRule ^ - [R=404,L]';
    expect(text).toContain(regel);
    expect(text).toContain('RewriteCond %{REQUEST_URI} ^/v[0-9]+(/|$)');
    // Ausnahmen: die Fehlerseite und der interne Umschreibe-Schritt (REDIRECT_STATUS gesetzt) und der Dienst mit seinem Kopf.
    expect(text).toContain('RewriteCond %{ENV:REDIRECT_STATUS} ^$');
    expect(text).toContain(`RewriteCond %{HTTP:${PRUEF_KOPF}} ^$`);
    expect(text.indexOf(regel)).toBeGreaterThan(text.indexOf('(^|/)\\.dateien$')); // .dateien bleibt 403
    expect(text.indexOf(regel)).toBeLessThan(text.indexOf('[R=301,L]'));
    expect(text.indexOf(regel)).toBeLessThan(text.indexOf('RewriteRule ^(.*)$ v3/$1 [L]'));
    expect(htaccess(12, 'cafe0123')).not.toMatch(/\^\/v12/); // die Regel gilt für jede Nummer, steht nicht an einer fest
  });

  it('wirft bei ungültiger Version oder ungültigem Fingerabdruck', () => {
    expect(() => htaccess(0, 'cafe0123')).toThrow();
    expect(() => htaccess(1.5, 'cafe0123')).toThrow();
    expect(() => htaccess(1, 'x y\n')).toThrow();
  });
});

describe('Versionen und Fremdes', () => {
  it('versionAus', () => {
    expect(versionAus('v1')).toBe(1);
    expect(versionAus('v12')).toBe(12);
    for (const x of ['v0', 'v01', 'v', 'V1', 'v1a', 'x1', 'v1/', '.v1'])
      expect(versionAus(x)).toBeNull();
  });

  it('fremdeEintraege mit freien Ordnern: ein Ordner dieses Namens ist nicht fremd, eine Datei desselben Namens schon', () => {
    expect(fremdeEintraege([e('gebetswoche', true)], ['gebetswoche'])).toEqual([]);
    expect(fremdeEintraege([e('gebetswoche')], ['gebetswoche'])).toEqual(['gebetswoche']);
    expect(fremdeEintraege([e('gebetswoche', true)])).toEqual(['gebetswoche']);
    expect(fremdeEintraege([e('gebetswoche', true)], [])).toEqual(['gebetswoche']);
    expect(fremdeEintraege([e('anderer', true), e('wp-config.php')], ['gebetswoche'])).toEqual([
      'anderer',
      'wp-config.php',
    ]);
  });

  it('freierOrdnerFehler: eigene Namen, Versionsordner und Pfade sind nicht erlaubt', () => {
    expect(freierOrdnerFehler('gebetswoche')).toBeNull();
    for (const n of ['v3', HTACCESS, HTACCESS_NEU, ANGEHALTEN, SCHREIBER, SPERRE, 'Aa', '../x', ''])
      expect(freierOrdnerFehler(n), n).not.toBeNull();
  });

  it('fremdeEintraege: nur .htaccess, .htaccess.neu, .angehalten, .baudienst-schreiber (Dateien), .baudienst-sperre, v<Zahl> (Ordner) und . / .. sind erlaubt', () => {
    expect(
      fremdeEintraege([
        e('.', true),
        e('..', true),
        e('.htaccess'),
        e('.htaccess.neu'),
        e(ANGEHALTEN),
        e(SPERRE, true),
        e(SCHREIBER),
        e('v1', true),
        e('v22', true),
      ]),
    ).toEqual([]);
    expect(fremdeEintraege([])).toEqual([]);
    expect(fremdeEintraege([e('wp-config.php'), e('v1', true), e('wp-content', true)])).toEqual([
      'wp-config.php',
      'wp-content',
    ]);
    expect(fremdeEintraege([e('v1')])).toEqual(['v1']); // Datei statt Ordner
    expect(fremdeEintraege([e('.htaccess', true)])).toEqual(['.htaccess']); // Ordner statt Datei
    expect(fremdeEintraege([e(ANGEHALTEN, true)])).toEqual([ANGEHALTEN]); // Ordner statt Datei
    expect(fremdeEintraege([e('.angehalten2')])).toEqual(['.angehalten2']);
    // Lauf-Sperre (W5-4d-1): die Sperre nur als Ordner, die Schreiber-Liste nur als Datei.
    expect(fremdeEintraege([e(SPERRE)])).toEqual([SPERRE]);
    expect(fremdeEintraege([e(SCHREIBER, true)])).toEqual([SCHREIBER]);
    expect(fremdeEintraege([e('.baudienst-sperre2', true)])).toEqual(['.baudienst-sperre2']);
    expect(fremdeEintraege([e('index.html'), e('.DS_Store'), e('v01', true)])).toEqual([
      '.DS_Store',
      'index.html',
      'v01',
    ]);
  });

  it('versionen und naechsteVersion: die größte + 1, Lücken zählen nicht', () => {
    const l = [e('v3', true), e('v1', true), e('.htaccess'), e('v7')];
    expect(versionen(l)).toEqual([1, 3]);
    expect(naechsteVersion([1, 3])).toBe(4);
    expect(naechsteVersion([])).toBe(1);
  });
});

describe('sicherPfad', () => {
  it.each(['index.html', 'a/b-c_d.e/f.webp', '.', 'v1/.dateien', 'schriften/eigen-123.woff2'])(
    '%s ist sicher',
    (p) => expect(sicherPfad(p)).toBe(p),
  );
  it.each([
    '',
    'a b',
    'a;b',
    'a/../b',
    '..',
    '../x',
    'a$(x)',
    'a\nb',
    'a*b',
    'a"b',
    "a'b",
    '-rf',
    'ä.html',
    'a\\b',
    'a|b',
    'a`b',
  ])('%j wird abgelehnt', (p) => expect(() => sicherPfad(p)).toThrow(/Unzulässiger Pfad/));
});

describe('.dateien', () => {
  it('Hin und zurück, mit Fingerabdruck und Größen', () => {
    const d = [
      { pfad: 'index.html', groesse: 12 },
      { pfad: 'a/b.css', groesse: 0 },
    ];
    expect(dateienListe('cafe0123', d)).toBe('# baudienst cafe0123\n12 index.html\n0 a/b.css\n');
    expect(dateienLesen(dateienListe('cafe0123', d))).toEqual({
      fingerabdruck: 'cafe0123',
      dateien: d,
    });
  });
  it('fremde oder beschädigte Dateien lesen sich als null (dann wird nichts gelöscht)', () => {
    expect(dateienLesen('irgendwas')).toBeNull();
    expect(dateienLesen('')).toBeNull();
    expect(dateienLesen('# baudienst cafe0123\nkaputt\n')).toBeNull();
    expect(dateienLesen('# baudienst cafe0123\n5 ../../wp-config.php\n')).toBeNull();
    expect(dateienLesen('# baudienst cafe0123\n5 a b.html\n')).toBeNull();
  });
  it('dateienListe wirft bei unsicherem Pfad', () => {
    expect(() => dateienListe('cafe0123', [{ pfad: 'a b', groesse: 1 }])).toThrow();
  });
});

describe('ordnerVon und loeschBefehle', () => {
  it('Ordner von außen nach innen, ohne Doppelte', () => {
    expect(ordnerVon(['index.html', 'a/b/c.html', 'a/d.html', 'z/y.html'])).toEqual([
      'a',
      'z',
      'a/b',
    ]);
  });
  it('Löschbefehle: erst Dateien, dann .dateien, dann Ordner von innen nach außen, zuletzt die Version', () => {
    expect(loeschBefehle(2, ['index.html', 'a/b/c.html'])).toEqual([
      '-rm v2/index.html',
      '-rm v2/a/b/c.html',
      '-rm v2/.dateien',
      '-rmdir v2/a/b',
      '-rmdir v2/a',
      '-rmdir v2',
    ]);
  });
});

describe('Angehalten-Marke', () => {
  it('eine Zeile: ISO-Zeit und Grund, gesäubert und gekürzt; lesbar', () => {
    const t = markeText(Date.UTC(2026, 11, 14, 14, 10, 0), 'zurückgeschaltet\nper   Befehl');
    expect(t).toBe('2026-12-14T14:10:00.000Z zurückgeschaltet per Befehl\n');
    expect(markeLesen(t)).toEqual({
      seit: '2026-12-14T14:10:00.000Z',
      grund: 'zurückgeschaltet per Befehl',
    });
    expect(markeText(0, 'x'.repeat(500)).trim().length).toBeLessThan(160);
    expect(markeText(0, '').trim()).toBe('1970-01-01T00:00:00.000Z');
    expect(markeLesen(markeText(0, ''))).toEqual({ seit: '1970-01-01T00:00:00.000Z', grund: '' });
  });

  it('unlesbarer Inhalt → null (die Marke zählt trotzdem, das entscheidet die Datei)', () => {
    for (const x of ['', 'kaputt', '2026-13-99T99:99:99Z x', 'Mo, 14.12.'])
      expect(markeLesen(x)).toBeNull();
  });
});

describe('Versionsordner und Seitenadressen (W5-5-2)', () => {
  it('jeder Name, den der Dienst als Versionsordner liest oder anlegt, ist als Adresse einer Seite reserviert – sonst wäre die Seite nicht erreichbar (/v<N>/ liefert er nie aus)', () => {
    for (const n of [1, 2, 9, 10, 99, 123456789]) {
      expect(versionAus(versionName(n)), String(n)).toBe(n);
      expect(istReservierterPfad(versionName(n)), versionName(n)).toBe(true);
    }
    // Die Regel der Website ist gröber (jedes v<Zahl>) – das schadet nicht, sie darf nur nicht enger sein.
    for (const name of ['v0', 'v007']) expect(istReservierterPfad(name)).toBe(true);
    // Was der Dienst nicht als Version liest, ist auch nicht reserviert.
    for (const name of ['v', 'v1a', 'version', 'vorschau']) {
      expect(versionAus(name)).toBeNull();
      expect(istReservierterPfad(name)).toBe(false);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  dateienLesen,
  dateienListe,
  fremdeEintraege,
  htaccess,
  htaccessLesen,
  naechsteVersion,
  ordnerVon,
  sicherPfad,
  versionAus,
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

  it('fremdeEintraege: nur .htaccess, .htaccess.neu, v<Zahl> (Ordner) und . / .. sind erlaubt', () => {
    expect(
      fremdeEintraege([
        e('.', true),
        e('..', true),
        e('.htaccess'),
        e('.htaccess.neu'),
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

/**
 * **Der Webspace** (Bauplan Website W5-3) – wie er aufgebaut ist und wie man ihn liest. Nur reine Funktionen über Text und Namen,
 * kein Netz, keine Dateien (der SFTP-Anschluss steht in `sftp.ts`, der Ablauf in `hochladen.ts`).
 *
 * ```
 * <Webspace-Ordner>/          wird auf https://neu.ecg-donrath.de/ ausgeliefert
 *   .htaccess                 zeigt auf EINE Version (Kommentarzeile „# baudienst v<N> <fingerabdruck>“)
 *   .htaccess.neu             nur während des Umschaltens
 *   .angehalten               die Angehalten-Marke (W5-4b-1): da = der Dienst lädt nichts hoch und schaltet nichts um
 *   .baudienst-sperre/        die Lauf-Sperre (W5-4d-1, `sperre.ts`): da = ein Bau-Dienst oder Befehl schreibt gerade; darin `wer`
 *   .baudienst-schreiber      bleibende Liste, welcher Dienst zuletzt geschrieben hat (W5-4d-1) – macht einen zweiten Dienst sichtbar
 *   v1/ v2/ v3/               je ein kompletter Stand der Website; darin `.dateien` = Liste aller Dateien (zum gezielten Löschen)
 * ```
 *
 * **Warum Versionsordner statt „Dateien überschreiben“?** Der Webspace kennt kein rekursives Löschen und keine Symlinks (W5-0). Ein
 * neuer Stand wird deshalb ganz in einen neuen Ordner gelegt, geprüft, und erst dann schaltet EINE Datei (`.htaccess`, per
 * `rename` – das ersetzt atomar) um. Die vorige Version bleibt zum Zurückschalten liegen.
 *
 * **Schutz gegen Fremdes (`fremdeEintraege`):** Die erste Messung in W5-0 landete mit einem falschen Zugang in der Live-WordPress-
 * Seite. Der Dienst schreibt auf dem Webspace nur, wenn dort ausschließlich Eigenes liegt (siehe `fremdeEintraege`).
 */

/** So sehen sichere Pfade aus, die in einen SFTP-Befehl dürfen (keine Leerzeichen, Anführungszeichen, `;`, Sternchen …). */
const SICHERER_PFAD = /^[A-Za-z0-9._/-]+$/;

/** Wirft, wenn der Pfad nicht sicher in einen Batch-Befehl passt. Er wird NIE maskiert oder umgeschrieben – lieber Abbruch. */
export function sicherPfad(pfad: string): string {
  if (
    pfad.length === 0 ||
    pfad.length > 300 ||
    !SICHERER_PFAD.test(pfad) ||
    pfad.split('/').includes('..') ||
    pfad.startsWith('-')
  )
    throw new Error(
      `Unzulässiger Pfad für den Webspace: „${pfad.slice(0, 60).replace(/[^\x20-\x7e]/g, '?')}“ – nichts geschrieben.`,
    );
  return pfad;
}

export const HTACCESS = '.htaccess';
export const HTACCESS_NEU = '.htaccess.neu';
/** Die Angehalten-Marke (W5-4b-1): Datei im Wurzelordner, eine Zeile `<ISO-Zeit> <Grund>`. Mit ihr lädt der Dienst nichts hoch und schaltet nichts um. */
export const ANGEHALTEN = '.angehalten';
/** Die Lauf-Sperre (W5-4d-1): ein **Ordner** im Wurzelordner – `mkdir` gelingt nur einem. Darin die Datei `wer` (`sperre.ts`). */
export const SPERRE = '.baudienst-sperre';
/** Wer die Sperre hält (eine Zeile, `werText` in `sperre.ts`). */
export const SPERRE_WER = `${SPERRE}/wer`;
/** Die bleibende Liste der Dienste, die geschrieben haben (W5-4d-1): je Zeile `<Kennung> <ISO-Zeit>`. Eine **Datei**. */
export const SCHREIBER = '.baudienst-schreiber';
/** Der Kopf, mit dem der Bau-Dienst `/v<N>/…` direkt abruft (sonst 404, siehe `htaccess`). Kein Geheimnis – er verhindert nur doppelte Adressen für Besucher und Suchmaschinen. */
export const PRUEF_KOPF = 'X-Baudienst-Pruefung';
/** Die Liste aller Dateien einer Version – liegt im Versionsordner, ist per `.htaccess` gesperrt. */
export const DATEIEN = '.dateien';

const VERSION = /^v([1-9]\d{0,8})$/;
const ABDRUCK = /^[0-9a-f]{4,64}$/;

export const versionName = (version: number): string => `v${version}`;

/** `v3` → 3, alles andere → `null`. */
export function versionAus(name: string): number | null {
  const m = VERSION.exec(name);
  return m ? Number(m[1]) : null;
}

/** Ein Eintrag aus `ls -la`. */
export interface Eintrag {
  name: string;
  ordner: boolean;
  groesse: number;
}

/**
 * Die Einträge im Wurzelordner des Webspace, die **nicht** vom Dienst stammen (sortiert; `.` und `..` zählen nicht). Erlaubt sind
 * nur `.htaccess`, `.htaccess.neu`, `.angehalten`, `.baudienst-schreiber` (je eine Datei), `.baudienst-sperre` und `v<Zahl>` (je ein
 * Ordner). Eine Datei namens `v3` oder `.baudienst-sperre`, ein Ordner `.htaccess` ist fremd. Leer = in Ordnung.
 *
 * **Freie Ordner** (`BAUDIENST_NAME`-Nachbar `BAUDIENST_FREIE_ORDNER`, `einstellungen.ts`): Ein Ordner mit einem dieser Namen gehört
 * jemand anderem und ist ausdrücklich geduldet – er zählt nicht als fremd. Eine **Datei** mit dem Namen bleibt fremd. Der Dienst
 * fasst einen freien Ordner nie an: Aufgeräumt wird nur über die Dateiliste einer `v<N>`-Version (`loeschBefehle`).
 */
export function fremdeEintraege(
  eintraege: readonly Eintrag[],
  freieOrdner: readonly string[] = [],
): string[] {
  return eintraege
    .filter((e) => e.name !== '.' && e.name !== '..')
    .filter((e) => {
      if (e.ordner && freieOrdner.includes(e.name)) return false;
      if (
        e.name === HTACCESS ||
        e.name === HTACCESS_NEU ||
        e.name === ANGEHALTEN ||
        e.name === SCHREIBER
      )
        return e.ordner;
      if (e.name === SPERRE) return !e.ordner;
      return !(versionAus(e.name) !== null && e.ordner);
    })
    .map((e) => e.name)
    .sort();
}

/**
 * Ein erlaubter Name für `BAUDIENST_FREIE_ORDNER`: klein geschrieben, kein Punkt am Anfang, kein Pfad; kein Versionsordner und keiner
 * der eigenen Namen. Gibt den Grund zurück, warum nicht – oder `null`.
 */
export function freierOrdnerFehler(name: string): string | null {
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(name))
    return 'darf nur kleine Buchstaben, Ziffern und Bindestrich enthalten (höchstens 41 Zeichen, nicht mit Bindestrich beginnen)';
  if (versionAus(name) !== null) return 'darf nicht wie ein Versionsordner (v<Zahl>) heißen';
  if ([HTACCESS, HTACCESS_NEU, ANGEHALTEN, SCHREIBER, SPERRE].includes(name))
    return 'ist ein eigener Name des Bau-Dienstes';
  return null;
}

export const FREMD_MELDUNG = 'Webspace enthält fremde Dateien – nichts geschrieben';

/**
 * Der Inhalt der Angehalten-Marke: EINE Zeile `<ISO-Zeit> <Grund>`. Der Grund wird gesäubert (Zeilenumbrüche, Länge) und kommt aus
 * dem Programm, nie aus Fremdem – trotzdem steht hier nichts Geheimes drin und es kommt nichts Geheimes hinein.
 */
export function markeText(zeit: number, grund: string): string {
  const g = grund.replace(/\s+/g, ' ').trim().slice(0, 120);
  return `${new Date(zeit).toISOString()} ${g}`.trim() + '\n';
}

/**
 * Die Zeit aus der Marke (ISO-Text) – `null`, wenn der Inhalt nicht lesbar ist. **Ob** angehalten ist, entscheidet allein, dass die
 * Datei da ist (eine leere, halb geschriebene oder fremd bearbeitete Marke hält trotzdem an – im Zweifel nichts hochladen).
 */
export function markeLesen(text: string): { seit: string; grund: string } | null {
  const m = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)(?: (.*))?$/m.exec(text);
  return m && !Number.isNaN(Date.parse(m[1])) ? { seit: m[1], grund: m[2] ?? '' } : null;
}

/** Alle vorhandenen Versionsnummern, aufsteigend. */
export function versionen(eintraege: readonly Eintrag[]): number[] {
  return eintraege
    .filter((e) => e.ordner)
    .flatMap((e) => versionAus(e.name) ?? [])
    .sort((a, b) => a - b);
}

/** Die nächste Versionsnummer: die größte vorhandene + 1 (aus der Ordnerliste, nicht nur aus der `.htaccess`). */
export const naechsteVersion = (vorhanden: readonly number[]): number =>
  (vorhanden.length === 0 ? 0 : Math.max(...vorhanden)) + 1;

/**
 * **Die `.htaccess` für eine Version.**
 *
 * - Die Kommentarzeile `# baudienst v<N> <fingerabdruck>` ist das Gedächtnis: Der nächste Lauf liest daraus, was online ist.
 * - Alles, was nicht schon mit `/v<Zahl>/` beginnt, wird intern nach `v<N>/` umgeschrieben. Der Ordner selbst bleibt unter
 *   `/v<N>/…` erreichbar – so kann der Dienst eine neue Version prüfen, **bevor** sie online ist.
 * - **Ordner ohne Schrägstrich am Ende** (`/jugendabend`): Apache würde sonst nach `/v3/jugendabend/` umleiten (mod_dir) – und die
 *   Versionsnummer stünde in der Adresse. Deshalb leitet eine Regel **davor** auf `/jugendabend/` um (301), wenn
 *   `<Wurzel>/v<N>/jugendabend` ein Ordner ist. Danach greift die allgemeine Regel nach `v<N>/jugendabend/`. Keine Schleife:
 *   Die Umleitung gilt nur, wenn der Pfad NICHT auf `/` endet, die Umschreibung nur, wenn er nicht mit `/v<Zahl>/` beginnt.
 *   Die Wurzel wird aus `%{REQUEST_FILENAME}` und `%{REQUEST_URI}` abgeleitet (Dateipfad = Wurzel + Adresse, per Rückverweis im
 *   Muster), **nicht** aus `%{DOCUMENT_ROOT}`: Auf geteiltem Hosting (Sub-/Addon-Domains, Alias) ist DOCUMENT_ROOT nicht unbedingt der
 *   Ordner, aus dem die Adresse ausgeliefert wird – lokal nachgestellt: mit `DocumentRoot` ≠ Ordner griff die DOCUMENT_ROOT-Fassung nie.
 * - `.dateien` ist gesperrt (403), unabhängig vom Ordner.
 * - Zwischenspeicher nur in `<IfModule mod_headers.c>` – fehlt das Modul, passiert nichts (kein 500).
 * - **Kein `Options -Indexes`:** Auf geteiltem Hosting hängt es von `AllowOverride Options` ab; ist es dort nicht erlaubt, antwortet
 *   die ganze Website mit 500. Ob es geht, kann nur der echte Lauf zeigen – bis dahin lieber kein Risiko (Ordner ohne `index.html`
 *   gibt es im Bau nicht, siehe `websiteBauen`).
 */
export function htaccess(version: number, fingerabdruck: string): string {
  if (!Number.isInteger(version) || version < 1) throw new Error('Ungültige Versionsnummer.');
  if (!ABDRUCK.test(fingerabdruck)) throw new Error('Ungültiger Fingerabdruck.');
  const v = versionName(version);
  return [
    `# baudienst ${v} ${fingerabdruck}`,
    '# Von Hand nicht ändern – der Bau-Dienst schreibt diese Datei bei jedem Umschalten neu.',
    '',
    'RewriteEngine On',
    `ErrorDocument 404 /${v}/404.html`,
    '',
    '# Die Dateiliste einer Version ist nur für den Bau-Dienst.',
    'RewriteRule (^|/)\\.dateien$ - [F]',
    '',
    '# Keine doppelten Adressen: /v<N>/… gibt es für Besucher nicht (404 mit der eigenen Seite). Nur der Bau-Dienst darf mit seinem',
    `# Kopf ${PRUEF_KOPF} dorthin (er prüft eine neue Version, BEVOR sie online ist). Der interne Schritt unten und die`,
    '# Fehlerseite (ErrorDocument) tragen REDIRECT_STATUS und sind ausgenommen.',
    'RewriteCond %{REQUEST_URI} ^/v[0-9]+(/|$)',
    'RewriteCond %{ENV:REDIRECT_STATUS} ^$',
    `RewriteCond %{HTTP:${PRUEF_KOPF}} ^$`,
    'RewriteRule ^ - [R=404,L]',
    '',
    '# Ordner ohne Schrägstrich am Ende: umleiten, bevor Apache es mit der Versionsnummer tut.',
    'RewriteCond %{REQUEST_URI} !^/v[0-9]+/',
    // Der Wurzelordner wird aus Dateipfad und Adresse abgeleitet (Pfad = Wurzel + Adresse), nicht aus DOCUMENT_ROOT.
    'RewriteCond %{REQUEST_FILENAME}::%{REQUEST_URI} ^(.*?)(/[^:]*)::\\2$',
    `RewriteCond %1/${v}%2 -d`,
    'RewriteRule ^(.+[^/])$ /$1/ [R=301,L]',
    '',
    '# Alles andere kommt aus dem Ordner der aktuellen Version.',
    'RewriteCond %{REQUEST_URI} !^/v[0-9]+/',
    `RewriteRule ^(.*)$ ${v}/$1 [L]`,
    '',
    '<IfModule mod_mime.c>',
    '  AddType font/woff2 .woff2',
    '  AddType image/webp .webp',
    '</IfModule>',
    '',
    '<IfModule mod_headers.c>',
    '  # Seiten: immer nachfragen (der Inhalt wechselt mit jeder Version).',
    '  <FilesMatch "\\.html$">',
    '    Header set Cache-Control "no-cache"',
    '  </FilesMatch>',
    '  # Bilder und Schriften: eine Woche.',
    '  <FilesMatch "\\.(woff2|webp)$">',
    '    Header set Cache-Control "public, max-age=604800"',
    '  </FilesMatch>',
    '  # assets/ (Stylesheet und Skript, der Hash steht im Namen): ändert sich nie unter demselben Namen.',
    '  <If "%{REQUEST_URI} =~ m#^(/v[0-9]+)?/assets/#">',
    '    Header set Cache-Control "public, max-age=31536000, immutable"',
    '  </If>',
    '</IfModule>',
    '',
  ].join('\n');
}

/** Was online ist, laut Kommentarzeile der `.htaccess`. `null` = keine Zeile von uns (also eine fremde Datei). */
export function htaccessLesen(text: string): { version: number; fingerabdruck: string } | null {
  const m = /^# baudienst (v[1-9]\d{0,8}) ([0-9a-f]{4,64})$/m.exec(text);
  if (!m) return null;
  const version = versionAus(m[1]);
  return version === null ? null : { version, fingerabdruck: m[2] };
}

/** Die Dateiliste einer Version: erste Zeile `# baudienst <fingerabdruck>`, dann je Zeile `<Größe> <Pfad>`. */
export function dateienListe(
  fingerabdruck: string,
  dateien: readonly { pfad: string; groesse: number }[],
): string {
  if (!ABDRUCK.test(fingerabdruck)) throw new Error('Ungültiger Fingerabdruck.');
  return [
    `# baudienst ${fingerabdruck}`,
    ...dateien.map((d) => `${d.groesse} ${sicherPfad(d.pfad)}`),
    '',
  ].join('\n');
}

/** Gegenstück zu `dateienListe`. `null`, wenn die Datei nicht von uns stammt oder beschädigt ist (dann wird nichts gelöscht). */
export function dateienLesen(
  text: string,
): { fingerabdruck: string; dateien: { pfad: string; groesse: number }[] } | null {
  const zeilen = text.split('\n').filter((z) => z !== '');
  const kopf = /^# baudienst ([0-9a-f]{4,64})$/.exec(zeilen[0] ?? '');
  if (!kopf) return null;
  const dateien: { pfad: string; groesse: number }[] = [];
  for (const z of zeilen.slice(1)) {
    const m = /^(\d{1,12}) (\S+)$/.exec(z);
    if (!m) return null;
    try {
      dateien.push({ pfad: sicherPfad(m[2]), groesse: Number(m[1]) });
    } catch {
      return null;
    }
  }
  return { fingerabdruck: kopf[1], dateien };
}

/** Die Ordner, die zu den Dateien gehören (ohne die Wurzel selbst), von außen nach innen sortiert. */
export function ordnerVon(pfade: readonly string[]): string[] {
  const alle = new Set<string>();
  for (const p of pfade) {
    const teile = p.split('/').slice(0, -1);
    for (let i = 1; i <= teile.length; i++) alle.add(teile.slice(0, i).join('/'));
  }
  return [...alle].sort((a, b) => a.split('/').length - b.split('/').length || (a < b ? -1 : 1));
}

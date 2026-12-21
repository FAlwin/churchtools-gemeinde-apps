import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { hochladen, pruefDateien, type HochladenErgebnis } from './hochladen';
import { opensshPort, type Starter } from './sftp';
import { FakeWebspace, fakeWeb, type WebOptionen } from './sftp.testutil';
import { ANGEHALTEN, PRUEF_KOPF, dateienLesen, htaccess, htaccessLesen } from './webspace';

const ADRESSE = 'https://neu.example.test';
const FP1 = 'aaaaaaaa';
const FP2 = 'bbbbbbbb';
const FP3 = 'cccccccc';
const FP4 = 'dddddddd';

const aufraeumer: string[] = [];
afterEach(async () => {
  for (const o of aufraeumer.splice(0)) await rm(o, { recursive: true, force: true });
});

/** Ein lokaler Bau (`aktuell/`) – der Text hängt am Fingerabdruck, damit sich „andere Fassung“ auch im Inhalt zeigt. */
async function bau(fp: string, extra: Record<string, string> = {}): Promise<string> {
  const ordner = await mkdtemp(join(tmpdir(), 'hochladen-test-'));
  aufraeumer.push(ordner);
  const dateien: Record<string, string> = {
    'index.html': `<h1>Start ${fp}</h1>`,
    '404.html': `<h1>Nicht gefunden ${fp}</h1>`,
    'jugendabend/index.html': `<h1>Jugend ${fp}</h1>`,
    'assets/website-11111111.css': `body{--x:${fp}}`,
    'assets/website-22222222.js': `void '${fp}';`,
    'schriften/inter-var.woff2': 'wOF2daten',
    'bilder/1-abc-1600.webp': 'RIFFxxxxWEBPdaten',
    'robots.txt': 'User-agent: *\nAllow: /\n',
    ...extra,
  };
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    await mkdir(dirname(join(ordner, pfad)), { recursive: true });
    await writeFile(join(ordner, pfad), inhalt);
  }
  return ordner;
}

interface Lauf {
  ws: FakeWebspace;
  aktuell: string;
  fp: string;
  web?: WebOptionen;
  fetchFehler?: boolean;
}
const los = async (l: Lauf): Promise<HochladenErgebnis> =>
  hochladen({
    sftp: l.ws,
    aktuellOrdner: l.aktuell,
    fingerabdruck: l.fp,
    websiteAdresse: ADRESSE,
    holen: l.fetchFehler ? () => Promise.reject(new Error('Netz')) : fakeWeb(l.ws, ADRESSE, l.web),
    zufall: () => 'zufall',
  });

describe('hochladen – freie Ordner (BAUDIENST_FREIE_ORDNER)', () => {
  it('ein freier Ordner neben Eigenem bricht nicht ab und wird von keinem schreibenden Befehl berührt; ohne die Einstellung ist er fremd', async () => {
    const ws = new FakeWebspace().datei('gebetswoche/index.php', '<?php');
    const aktuell = await bau(FP1);
    const ohne = await hochladen({
      sftp: ws,
      aktuellOrdner: aktuell,
      fingerabdruck: FP1,
      websiteAdresse: ADRESSE,
      holen: fakeWeb(ws, ADRESSE),
      zufall: () => 'zufall',
    });
    expect(ohne.ergebnis).toBe('abgebrochen');
    expect(ws.schreibend).toEqual([]);

    const mit = async (fp: string, ordner: string) =>
      hochladen({
        sftp: ws,
        aktuellOrdner: ordner,
        fingerabdruck: fp,
        websiteAdresse: ADRESSE,
        holen: fakeWeb(ws, ADRESSE),
        zufall: () => 'zufall',
        freieOrdner: ['gebetswoche'],
      });
    // Zwei Läufe, damit auch das Aufräumen alter Versionen (Löschbefehle) einmal läuft.
    expect((await mit(FP1, aktuell)).ergebnis).toBe('hochgeladen');
    expect((await mit(FP2, await bau(FP2))).ergebnis).toBe('hochgeladen');
    expect((await mit(FP3, await bau(FP3))).ergebnis).toBe('hochgeladen');
    expect(ws.namen()).toContain('gebetswoche');
    expect(ws.text('gebetswoche/index.php')).toBe('<?php');
    expect(ws.schreibend.filter((b) => b.includes('gebetswoche'))).toEqual([]);
  });

  it('eine DATEI mit dem Namen eines freien Ordners bleibt fremd', async () => {
    const ws = new FakeWebspace().datei('gebetswoche', 'x');
    const r = await hochladen({
      sftp: ws,
      aktuellOrdner: await bau(FP1),
      fingerabdruck: FP1,
      websiteAdresse: ADRESSE,
      holen: fakeWeb(ws, ADRESSE),
      zufall: () => 'zufall',
      freieOrdner: ['gebetswoche'],
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.schreibend).toEqual([]);
  });
});

describe('hochladen – der Normalfall', () => {
  it('erster Lauf auf leerem Webspace: v1, .htaccess mit Kommentar, Prüfabrufe, Website liefert die neue Startseite', async () => {
    const ws = new FakeWebspace();
    const abrufe: string[] = [];
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1, web: { protokoll: abrufe } });
    expect(r).toMatchObject({ ergebnis: 'hochgeladen', version: 1 });
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
    expect(htaccessLesen(ws.text('.htaccess') ?? '')).toEqual({ version: 1, fingerabdruck: FP1 });
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
    expect(ws.text('v1/jugendabend/index.html')).toBe(`<h1>Jugend ${FP1}</h1>`);
    // Die Dateiliste liegt mit im Ordner, stimmt mit dem Inhalt überein und führt sich nicht selbst auf.
    const liste = dateienLesen(ws.text('v1/.dateien') ?? '');
    expect(liste?.fingerabdruck).toBe(FP1);
    const echt = ws
      .unter('v1')
      .filter((p) => ws.dateien.get(p) !== null && !p.endsWith('/.dateien'));
    expect(liste?.dateien.map((d) => `v1/${d.pfad}`).sort()).toEqual(echt);
    for (const d of liste?.dateien ?? [])
      expect(ws.dateien.get(`v1/${d.pfad}`)?.length).toBe(d.groesse);
    // Geprüft wurde direkt in v1/ (vor dem Umschalten) – Startseite, Stylesheet, Skript, Schrift, Bild.
    expect(abrufe.slice(0, 5)).toEqual([
      '/v1/index.html',
      '/v1/assets/website-11111111.css',
      '/v1/assets/website-22222222.js',
      '/v1/schriften/inter-var.woff2',
      '/v1/bilder/1-abc-1600.webp',
    ]);
    // Danach die Nachprüfung über die Wurzel.
    expect(abrufe.slice(5)).toEqual(['/', '/gibt-es-nicht-zufall']);
  });

  it('zweiter Lauf mit gleichem Fingerabdruck: nichts hochgeladen, kein schreibender Befehl', async () => {
    const ws = new FakeWebspace();
    const aktuell = await bau(FP1);
    await los({ ws, aktuell, fp: FP1 });
    const vorher = ws.schreibend.length;
    const r = await los({ ws, aktuell, fp: FP1 });
    expect(r).toMatchObject({ ergebnis: 'online-unveraendert', version: 1 });
    expect(ws.schreibend.length).toBe(vorher);
  });

  it('gleicher Fingerabdruck, aber der Ordner der Version fehlt: wird neu hochgeladen', async () => {
    const ws = new FakeWebspace().datei('.htaccess', htaccess(1, FP1));
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    expect(r).toMatchObject({ ergebnis: 'hochgeladen', version: 1 });
  });

  it('neue Fassung: v2, v1 bleibt; dritte: v3, v1 weg (genau seine Dateien), v2 bleibt', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    const v1 = ws.unter('v1');
    expect(v1.length).toBeGreaterThan(8);

    const r2 = await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    expect(r2).toMatchObject({ ergebnis: 'hochgeladen', version: 2, hinweise: [] });
    expect(ws.namen()).toEqual(['.htaccess', 'v1', 'v2']);
    expect(ws.unter('v1')).toEqual(v1);

    const r3 = await los({ ws, aktuell: await bau(FP3), fp: FP3 });
    expect(r3).toMatchObject({ ergebnis: 'hochgeladen', version: 3, hinweise: [] });
    expect(ws.namen()).toEqual(['.htaccess', 'v2', 'v3']);
    expect(ws.unter('v1')).toEqual([]);
    expect(ws.text('.htaccess')).toBe(htaccess(3, FP3));
    // Gelöscht wurde nur v1, und zwar Datei für Datei nach seiner Liste – nie ein Befehl außerhalb von v1/.
    const loeschend = ws.schreibend.filter((b) => /^-?rm(dir)? /.test(b));
    expect(loeschend.length).toBeGreaterThan(0);
    for (const b of loeschend) expect(b).toMatch(/^-rm(dir)? v1(\/|$)/);
  });

  it('die Versionsnummer kommt aus der Ordnerliste, nicht nur aus der .htaccess', async () => {
    const ws = new FakeWebspace().datei('.htaccess', htaccess(1, FP1)).ordner('v1').ordner('v7');
    const r = await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    expect(r.version).toBe(8);
  });

  it('Aufräumen: bleibt die direkt vorherige UND die online gewesene Version (auch nach einem Zurückschalten)', async () => {
    const ws = new FakeWebspace();
    for (const [fp, n] of [
      [FP1, 1],
      [FP2, 2],
      [FP3, 3],
    ] as const) {
      await los({ ws, aktuell: await bau(fp), fp });
      expect(n).toBeGreaterThan(0);
    }
    // v2 und v3 liegen da; online sei (nach Zurückschalten) v2.
    ws.dateien.set('.htaccess', Buffer.from(htaccess(2, FP2)));
    const r = await los({ ws, aktuell: await bau(FP4), fp: FP4 });
    expect(r.version).toBe(4);
    expect(ws.namen()).toEqual(['.htaccess', 'v2', 'v3', 'v4']);
  });

  it('ein Fehler beim Aufräumen macht den Lauf nicht kaputt: hochgeladen, mit Hinweis', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    ws.fehler = (b) => b.includes('v1/'); // Löschen von v1 scheitert (tolerante Befehle laufen weiter, bleiben aber stehen)
    const r = await los({ ws, aktuell: await bau(FP3), fp: FP3 });
    expect(r.ergebnis).toBe('hochgeladen');
    expect(r.version).toBe(3);
    expect(r.hinweise.join(' ')).toMatch(/v1.*liegen/);
    expect(ws.text('.htaccess')).toBe(htaccess(3, FP3));
  });

  it('fehlt die .dateien einer alten Version: sie bleibt liegen (Hinweis), es wird nichts blind gelöscht', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    ws.dateien.delete('v1/.dateien');
    const vorher = ws.unter('v1');
    const r = await los({ ws, aktuell: await bau(FP3), fp: FP3 });
    expect(r.ergebnis).toBe('hochgeladen');
    expect(r.hinweise.join(' ')).toMatch(/v1.*bleibt liegen/);
    expect(ws.unter('v1')).toEqual(vorher);
  });
});

describe('hochladen – Fremdes und Unsicheres', () => {
  it.each([
    ['wp-config.php', (ws: FakeWebspace) => ws.datei('wp-config.php', '<?php')],
    ['wp-content', (ws: FakeWebspace) => ws.ordner('wp-content')],
    [
      'eine einzige fremde Datei neben Eigenem',
      (ws: FakeWebspace) =>
        ws.datei('.htaccess', htaccess(1, FP1)).ordner('v1').datei('index.php', 'x'),
    ],
    ['eine Datei namens v1', (ws: FakeWebspace) => ws.datei('v1', 'x')],
    ['v01 (keine gültige Version)', (ws: FakeWebspace) => ws.ordner('v01')],
  ])('%s → Abbruch ohne einen einzigen schreibenden Befehl', async (_n, vorbereiten) => {
    const ws = new FakeWebspace();
    vorbereiten(ws);
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/Webspace enthält fremde Dateien – nichts geschrieben/);
    expect(ws.schreibend).toEqual([]);
  });

  it('die Meldung nennt die fremden Namen', async () => {
    const ws = new FakeWebspace().datei('wp-config.php', '<?php').ordner('wp-content');
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    expect(r.meldung).toContain('wp-config.php');
    expect(r.meldung).toContain('wp-content');
  });

  it('eine fremde .htaccess ohne unsere Kommentarzeile → Abbruch, nichts geschrieben', async () => {
    const ws = new FakeWebspace().datei('.htaccess', 'RewriteEngine On\n# WordPress\n');
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/nicht vom Bau-Dienst/);
    expect(ws.schreibend).toEqual([]);
  });

  it.each([
    ['Leerzeichen', 'seite mit leerzeichen/index.html'],
    ['Semikolon', 'a;b.html'],
    ['Sternchen', 'a*.html'],
    ['Anführungszeichen', 'a"b.html'],
  ])('unsicherer Pfad (%s) → Abbruch, bevor irgendein SFTP-Aufruf läuft', async (_n, pfad) => {
    const ws = new FakeWebspace();
    const aktuell = await bau(FP1);
    await mkdir(dirname(join(aktuell, pfad)), { recursive: true });
    await writeFile(join(aktuell, pfad), 'x');
    const r = await los({ ws, aktuell, fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/Unzulässiger Pfad/);
    expect(ws.aufrufe).toBe(0);
  });

  it('eine reservierte Datei im Bau (.dateien) → Abbruch ohne SFTP-Aufruf', async () => {
    const ws = new FakeWebspace();
    const r = await los({ ws, aktuell: await bau(FP1, { 'a/.dateien': 'x' }), fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.aufrufe).toBe(0);
  });

  it('ohne index.html im Bau → Abbruch ohne SFTP-Aufruf', async () => {
    const ws = new FakeWebspace();
    const ordner = await mkdtemp(join(tmpdir(), 'hochladen-test-'));
    aufraeumer.push(ordner);
    await writeFile(join(ordner, 'x.html'), 'x');
    const r = await los({ ws, aktuell: ordner, fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.aufrufe).toBe(0);
  });
});

describe('hochladen – Prüfen vor dem Umschalten', () => {
  const abweichung = (teil: string, antwort: () => Response) => ({
    ueberschreiben: (pfad: string) =>
      pfad.startsWith('/v') && pfad.includes(teil) ? antwort() : undefined,
  });

  it('andere Bytes bei einer Prüfdatei → v<neu> gelöscht, .htaccess unverändert, kein Umschalten', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    const vorher = ws.text('.htaccess');
    const htaccessBefehle = () => ws.schreibend.filter((b) => b.includes('.htaccess')).length;
    const davor = htaccessBefehle();
    const r = await los({
      ws,
      aktuell: await bau(FP2),
      fp: FP2,
      web: abweichung('website-11111111.css', () => new Response('ganz anders', { status: 200 })),
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/Inhalt weicht ab/);
    expect(ws.text('.htaccess')).toBe(vorher);
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
    expect(htaccessBefehle()).toBe(davor); // kein einziger Schreibbefehl an die .htaccess
  });

  it('HTTP 404 bei einer Prüfdatei → ebenso', async () => {
    const ws = new FakeWebspace();
    const r = await los({
      ws,
      aktuell: await bau(FP1),
      fp: FP1,
      web: abweichung('schriften/', () => new Response('weg', { status: 404 })),
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/HTTP 404/);
    expect(ws.namen()).toEqual([]);
  });

  it('Status 200, aber falsche Bytes (z. B. eine Fehlerseite des Hosters) zählt nicht', async () => {
    const ws = new FakeWebspace();
    const r = await los({
      ws,
      aktuell: await bau(FP1),
      fp: FP1,
      web: abweichung(
        '/v1/index.html',
        () => new Response('<html>403 Hoster</html>', { status: 200 }),
      ),
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.text('.htaccess')).toBeNull();
    expect(ws.namen()).toEqual([]);
  });

  it('Webseite nicht erreichbar → Abbruch, v<neu> gelöscht', async () => {
    const ws = new FakeWebspace();
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1, fetchFehler: true });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/nicht erreichbar/);
    expect(ws.namen()).toEqual([]);
  });

  it('auf leerem Webspace ohne .htaccess geht der Prüfabruf direkt in /v1/ (und die Wurzel liefert vorher 403)', async () => {
    const ws = new FakeWebspace();
    const web = fakeWeb(ws, ADRESSE);
    expect((await web(`${ADRESSE}/`)).status).toBe(403);
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    expect(r.ergebnis).toBe('hochgeladen');
  });

  it('pruefDateien: Startseite, Stylesheet, Skript, Schrift, Bild – je falls vorhanden', () => {
    const d = (...p: string[]) => p.map((pfad) => ({ pfad, groesse: 1 }));
    expect(
      pruefDateien(
        d('index.html', 'assets/a.css', 'assets/b.js', 'schriften/x.woff2', 'bilder/y.webp'),
      ),
    ).toEqual(['index.html', 'assets/a.css', 'assets/b.js', 'schriften/x.woff2', 'bilder/y.webp']);
    expect(pruefDateien(d('index.html', 'assets/a.css'))).toEqual(['index.html', 'assets/a.css']);
  });
});

describe('hochladen – unbekanntes Listenformat (Fremd-Schutz darf nie blind sein)', () => {
  it('der echte Anschluss (Prozessstart als Attrappe) mit fremdem Format: Abbruch nach genau EINEM Aufruf, nichts geschrieben', async () => {
    const stdins: string[] = [];
    const starter: Starter = (_p, _a, o) => {
      stdins.push(o.stdin);
      return Promise.resolve({
        code: 0,
        stdout:
          'drwx 4 u g 4096 2026-12-11 14:39 .\n-rw 1 u g 136 2026-12-11 14:39 wp-config.php\n',
        stderr: '',
        zeitUeberschreitung: false,
      });
    };
    const sftp = opensshPort(
      { host: 'h.example', port: 22, user: 'u', passwort: 'p', knownHosts: '/k' },
      { starter },
    );
    const r = await hochladen({
      sftp,
      aktuellOrdner: await bau(FP1),
      fingerabdruck: FP1,
      websiteAdresse: ADRESSE,
      holen: () => Promise.reject(new Error('kein Netz im Test')),
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/unbekanntes Format/);
    expect(stdins).toEqual(['ls -la .\n']);
  });
});

describe('hochladen – SFTP-Fehler', () => {
  it('ein Befehl scheitert beim Hochladen → Abbruch, v<neu> weg, alte Version bleibt online', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    ws.fehler = (b) => b.startsWith('put jugendabend/');
    const r = await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
  });

  it('mkdir der neuen Version scheitert (der Ordner ist doch schon da, die Liste war unvollständig) → der vorhandene Ordner wird NICHT gelöscht', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    const vorher = ws.unter('v1');
    const echt = ws.liste.bind(ws);
    ws.liste = async (o) => (await echt(o)).filter((x) => x.name !== 'v1'); // v1 „unsichtbar“
    const r = await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.unter('v1')).toEqual(vorher);
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
  });

  it('SFTP scheitert schon beim Lesen der Wurzel → Abbruch ohne schreibenden Befehl', async () => {
    const ws = new FakeWebspace();
    ws.liste = () =>
      Promise.reject(new Error('SFTP (Liste .) fehlgeschlagen – Zeitüberschreitung'));
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/Zeitüberschreitung/);
    expect(ws.schreibend).toEqual([]);
  });

  it('Umschalten scheitert wirklich (nichts geändert) → Abbruch, v<neu> gelöscht, alte Version bleibt', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    ws.fehler = (b) => b.startsWith('rename ');
    const r = await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
  });

  it('Umschalten meldet Fehler, hat aber gewirkt (Zeitüberschreitung danach) → es wird nachgesehen, v<neu> bleibt, Lauf gilt als geglückt', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    ws.fehler = (b) => b.startsWith('rename ');
    ws.trotzdemAusfuehren = true;
    const r = await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    expect(r.ergebnis).toBe('hochgeladen');
    expect(r.hinweise.join(' ')).toMatch(/hat aber gewirkt/);
    expect(ws.text('.htaccess')).toBe(htaccess(2, FP2));
    expect(ws.unter('v2').length).toBeGreaterThan(5);
  });

  it('Umschalten scheitert und der Stand ist nicht lesbar → v<neu> wird NICHT gelöscht', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    ws.fehler = (b) => b.startsWith('rename ');
    ws.holenFehler = (d) => d === '.htaccess' && ws.unter('v2').length > 0; // erst nach dem Hochladen
    const r = await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/unklar/);
    expect(ws.unter('v2').length).toBeGreaterThan(5);
  });
});

describe('hochladen – Nachprüfen nach dem Umschalten', () => {
  const nachUmschalten = (ws: FakeWebspace, pfad: string, antwort: () => Response) => ({
    ueberschreiben: (p: string) =>
      ws.text('.htaccess')?.includes('v2 ') && p === pfad ? antwort() : undefined,
  });

  it('die Wurzel liefert nicht die neue Startseite → alte .htaccess zurück, v<neu> gelöscht', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    const r = await los({
      ws,
      aktuell: await bau(FP2),
      fp: FP2,
      web: nachUmschalten(ws, '/', () => new Response('500', { status: 500 })),
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/Startseite: HTTP 500/);
    expect(r.meldung).toMatch(/zurückgeschrieben/);
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
  });

  it('eine unbekannte Adresse liefert nicht 404 → alte .htaccess zurück', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    const r = await los({
      ws,
      aktuell: await bau(FP2),
      fp: FP2,
      web: nachUmschalten(ws, '/gibt-es-nicht-zufall', () => new Response('ok', { status: 200 })),
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/statt 404/);
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
  });

  it('erster Lauf (es gab keine .htaccess) und die Nachprüfung scheitert → .htaccess wird wieder gelöscht', async () => {
    const ws = new FakeWebspace();
    const r = await los({
      ws,
      aktuell: await bau(FP1),
      fp: FP1,
      web: { ueberschreiben: (p) => (p === '/' ? new Response('x', { status: 500 }) : undefined) },
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.text('.htaccess')).toBeNull();
  });

  it('das Zurückschreiben scheitert → klare Warnung, v<neu> bleibt (sicher ist sicher)', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    let umgeschaltet = false;
    ws.fehler = (b) => {
      if (b.startsWith('rename ')) {
        const erster = !umgeschaltet;
        umgeschaltet = true;
        return !erster;
      }
      return false;
    };
    const r = await los({
      ws,
      aktuell: await bau(FP2),
      fp: FP2,
      web: nachUmschalten(ws, '/', () => new Response('500', { status: 500 })),
    });
    expect(r.meldung).toMatch(/ACHTUNG/);
    expect(ws.unter('v2').length).toBeGreaterThan(5);
  });
});

describe('hochladen – angehalten (W5-4b-1)', () => {
  const MARKE = '2026-12-14T14:10:00.000Z zurückgeschaltet per Befehl\n';

  it('mit Marke: nichts hochgeladen, nichts umgeschaltet, kein schreibender Befehl – Ergebnis „angehalten“ mit der Zeit der Marke', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    ws.datei(ANGEHALTEN, MARKE);
    const vorher = ws.schreibend.length;
    const r = await los({ ws, aktuell: await bau(FP2), fp: FP2 }); // neuer Stand wartet
    expect(r).toMatchObject({
      ergebnis: 'angehalten',
      angehaltenSeit: '2026-12-14T14:10:00.000Z',
      version: null,
      hinweise: [],
    });
    expect(ws.schreibend.length).toBe(vorher);
    expect(ws.namen()).toEqual(['.angehalten', '.htaccess', 'v1']);
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
  });

  it('auch auf leerem Webspace und auch mit veralteter .htaccess (keine Erneuerung der Regeln, solange angehalten)', async () => {
    const leer = new FakeWebspace().datei(ANGEHALTEN, MARKE);
    expect((await los({ ws: leer, aktuell: await bau(FP1), fp: FP1 })).ergebnis).toBe('angehalten');
    expect(leer.schreibend).toEqual([]);
    const alt = new FakeWebspace()
      .datei(ANGEHALTEN, MARKE)
      .datei('.htaccess', '# baudienst v1 aaaaaaaa\nRewriteEngine On\n')
      .datei('v1/index.html', 'x');
    expect((await los({ ws: alt, aktuell: await bau(FP1), fp: FP1 })).ergebnis).toBe('angehalten');
    expect(alt.schreibend).toEqual([]);
  });

  it('eine unlesbare, leere oder nicht holbare Marke hält trotzdem an (die Datei zählt, nicht ihr Inhalt)', async () => {
    for (const inhalt of ['', 'kaputt\n']) {
      const ws = new FakeWebspace().datei(ANGEHALTEN, inhalt || ' ');
      const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
      expect(r.ergebnis).toBe('angehalten');
      expect(r.angehaltenSeit).toBeUndefined();
      expect(ws.schreibend).toEqual([]);
    }
    const ws = new FakeWebspace().datei(ANGEHALTEN, MARKE);
    ws.holenFehler = (d) => d === ANGEHALTEN;
    const r = await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    expect(r.ergebnis).toBe('angehalten');
    expect(ws.schreibend).toEqual([]);
  });

  it('Fremdes bricht auch mit Marke ab (Fremd-Schutz zuerst); ein Ordner namens .angehalten ist fremd', async () => {
    const a = new FakeWebspace().datei(ANGEHALTEN, MARKE).datei('wp-config.php', 'x');
    expect((await los({ ws: a, aktuell: await bau(FP1), fp: FP1 })).meldung).toMatch(
      /fremde Dateien.*wp-config\.php/,
    );
    const b = new FakeWebspace().ordner(ANGEHALTEN);
    const r = await los({ ws: b, aktuell: await bau(FP1), fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/\.angehalten/);
    expect(a.schreibend.concat(b.schreibend)).toEqual([]);
  });

  it('ohne Marke (nach „weiter“) lädt der nächste Lauf wieder hoch', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    ws.datei(ANGEHALTEN, MARKE);
    await los({ ws, aktuell: await bau(FP2), fp: FP2 });
    ws.dateien.delete(ANGEHALTEN);
    expect(await los({ ws, aktuell: await bau(FP2), fp: FP2 })).toMatchObject({
      ergebnis: 'hochgeladen',
      version: 2,
    });
  });
});

describe('hochladen – .htaccess richtig vergleichen (W5-4b-1)', () => {
  /** Ein Webspace mit v1 online, aber einer .htaccess in alter Fassung (gleicher Fingerabdruck, andere Regeln). */
  async function altesRegelwerk(): Promise<{ ws: FakeWebspace; aktuell: string }> {
    const ws = new FakeWebspace();
    const aktuell = await bau(FP1);
    await los({ ws, aktuell, fp: FP1 });
    ws.datei(
      '.htaccess',
      `# baudienst v1 ${FP1}\nRewriteEngine On\nRewriteRule ^(.*)$ v1/$1 [L]\n`,
    );
    ws.schreibend.length = 0;
    return { ws, aktuell };
  }

  it('gleicher Fingerabdruck, aber anderer Text → nur die .htaccess wird neu geschrieben, keine neue Version', async () => {
    const { ws, aktuell } = await altesRegelwerk();
    const r = await los({ ws, aktuell, fp: FP1 });
    expect(r).toMatchObject({ ergebnis: 'hochgeladen', version: 1 });
    expect(r.meldung).toBe('Regeln der .htaccess erneuert (v1).');
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
    expect(ws.schreibend).toEqual([
      'put .htaccess.neu .htaccess.neu',
      'rename .htaccess.neu .htaccess',
    ]);
    // Danach ist alles wieder ruhig.
    expect((await los({ ws, aktuell, fp: FP1 })).ergebnis).toBe('online-unveraendert');
  });

  it('gleicher Text → „online unverändert“, kein schreibender Befehl (kein Dauerschreiben alle 3 Minuten)', async () => {
    const ws = new FakeWebspace();
    const aktuell = await bau(FP1);
    await los({ ws, aktuell, fp: FP1 });
    ws.schreibend.length = 0;
    expect((await los({ ws, aktuell, fp: FP1 })).ergebnis).toBe('online-unveraendert');
    expect(ws.schreibend).toEqual([]);
  });

  it('schon ein Zeilenumbruch am Ende weicht ab (Text, nicht nur die Kommentarzeile, wird verglichen)', async () => {
    const { ws, aktuell } = await altesRegelwerk();
    ws.datei('.htaccess', htaccess(1, FP1) + '\n');
    expect((await los({ ws, aktuell, fp: FP1 })).meldung).toMatch(/erneuert/);
  });

  it('Nachprüfung scheitert → die alte .htaccess kommt zurück, die Version bleibt, nichts wird gelöscht', async () => {
    const { ws, aktuell } = await altesRegelwerk();
    const vorher = ws.text('.htaccess');
    const r = await los({
      ws,
      aktuell,
      fp: FP1,
      web: {
        ueberschreiben: (p) =>
          ws.text('.htaccess') === htaccess(1, FP1) && p === '/'
            ? new Response('500', { status: 500 })
            : undefined,
      },
    });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/alte \.htaccess wurde zurückgeschrieben/);
    expect(ws.text('.htaccess')).toBe(vorher);
    expect(ws.unter('v1').length).toBeGreaterThan(5);
    expect(ws.schreibend.some((b) => /^-?rm/.test(b) && !b.includes('.htaccess.neu'))).toBe(false);
  });

  it('Umschaltbefehl scheitert, ohne gewirkt zu haben → abgebrochen, .htaccess.neu aufgeräumt, Version bleibt (keine falsche Erfolgsmeldung)', async () => {
    const { ws, aktuell } = await altesRegelwerk();
    const vorher = ws.text('.htaccess');
    ws.fehler = (b) => b.startsWith('put .htaccess.neu');
    const r = await los({ ws, aktuell, fp: FP1 });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.text('.htaccess')).toBe(vorher);
    expect(ws.unter('v1').length).toBeGreaterThan(5);
  });

  it('Umschaltbefehl meldet Zeitüberschreitung, hat aber gewirkt → gilt als erneuert (nachgesehen, nicht geraten)', async () => {
    const { ws, aktuell } = await altesRegelwerk();
    ws.trotzdemAusfuehren = true;
    ws.fehler = (b) => b.startsWith('rename .htaccess.neu');
    const r = await los({ ws, aktuell, fp: FP1 });
    expect(r.ergebnis).toBe('hochgeladen');
    expect(r.hinweise.join(' ')).toMatch(/hat aber gewirkt/);
    expect(ws.text('.htaccess')).toBe(htaccess(1, FP1));
  });
});

describe('hochladen – Prüf-Kopf für /v<N>/ (W5-4b-1)', () => {
  it('jeder Abruf von /v<N>/… vor dem Umschalten trägt den Kopf (sonst wäre er für Besucher 404 und die Prüfung scheiterte)', async () => {
    const ws = new FakeWebspace();
    const koepfe: { pfad: string; kopf: string | undefined }[] = [];
    const normal = fakeWeb(ws, ADRESSE);
    const holen = ((a: string, i?: RequestInit) => {
      koepfe.push({
        pfad: a.slice(ADRESSE.length),
        kopf: (i?.headers as Record<string, string> | undefined)?.[PRUEF_KOPF],
      });
      return normal(a, i);
    }) as typeof fetch;
    const r = await hochladen({
      sftp: ws,
      aktuellOrdner: await bau(FP1),
      fingerabdruck: FP1,
      websiteAdresse: ADRESSE,
      holen,
      zufall: () => 'zufall',
    });
    expect(r.ergebnis).toBe('hochgeladen');
    const direkt = koepfe.filter((k) => /^\/v[0-9]+\//.test(k.pfad));
    expect(direkt.length).toBeGreaterThanOrEqual(5);
    for (const k of direkt) expect(k.kopf).toBe('1');
  });
});

describe('hochladen – Lauf-Sperre erneuern (W5-4d-1)', () => {
  const mitHaken = (ws: FakeWebspace, aktuell: string, fp: string, haken: () => Promise<void>) =>
    hochladen({
      sftp: ws,
      aktuellOrdner: aktuell,
      fingerabdruck: fp,
      websiteAdresse: ADRESSE,
      holen: fakeWeb(ws, ADRESSE),
      zufall: () => 'zufall',
      vorUmschalten: haken,
    });

  it('der Haken läuft direkt vor dem Umschalten (nach Hochladen und Prüfen)', async () => {
    const ws = new FakeWebspace();
    let schreibendBeimHaken: string[] = [];
    const r = await mitHaken(ws, await bau(FP1), FP1, () => {
      schreibendBeimHaken = [...ws.schreibend];
      return Promise.resolve();
    });
    expect(r.ergebnis).toBe('hochgeladen');
    expect(schreibendBeimHaken.some((b) => b.startsWith('put index.html'))).toBe(true);
    expect(schreibendBeimHaken.some((b) => b.includes('.htaccess'))).toBe(false);
  });

  it('Sperre verloren → NICHT umgeschaltet, die bisherige Version bleibt, die neue wird gelöscht', async () => {
    const ws = new FakeWebspace();
    await los({ ws, aktuell: await bau(FP1), fp: FP1 });
    const vorher = ws.text('.htaccess');
    const r = await mitHaken(ws, await bau(FP2), FP2, () =>
      Promise.reject(new Error('Sperre verloren (sie gehört jetzt mac)')),
    );
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toBe(
      'Sperre verloren (sie gehört jetzt mac) – nicht umgeschaltet, die bisherige Version bleibt.',
    );
    expect(ws.text('.htaccess')).toBe(vorher);
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
  });

  it('auch beim bloßen Erneuern der .htaccess-Regeln wird ohne Sperre nicht umgeschaltet', async () => {
    const ws = new FakeWebspace();
    const aktuell = await bau(FP1);
    await los({ ws, aktuell, fp: FP1 });
    const alt = `# baudienst v1 ${FP1}\nRewriteEngine On\n`;
    ws.datei('.htaccess', alt);
    const r = await mitHaken(ws, aktuell, FP1, () => Promise.reject(new Error('Sperre verloren')));
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.text('.htaccess')).toBe(alt);
    expect(ws.namen()).toEqual(['.htaccess', 'v1']);
  });
});

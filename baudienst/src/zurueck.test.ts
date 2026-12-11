import { describe, expect, it } from 'vitest';
import { hochladen } from './hochladen';
import { FakeWebspace, fakeWeb } from './sftp.testutil';
import { dateienListe, htaccess } from './webspace';
import { zurueckschalten } from './zurueck';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ADRESSE = 'https://neu.example.test';

/** Ein Webspace mit v1 (aaaaaaaa) und v2 (bbbbbbbb); online ist v2. */
function webspace(online = 2): FakeWebspace {
  const ws = new FakeWebspace();
  for (const [n, fp] of [
    [1, 'aaaaaaaa'],
    [2, 'bbbbbbbb'],
  ] as const) {
    ws.datei(`v${n}/index.html`, `Start ${fp}`).datei(`v${n}/404.html`, `404 ${fp}`);
    ws.datei(
      `v${n}/.dateien`,
      dateienListe(fp, [
        { pfad: 'index.html', groesse: Buffer.byteLength(`Start ${fp}`) },
        { pfad: '404.html', groesse: Buffer.byteLength(`404 ${fp}`) },
      ]),
    );
  }
  ws.datei('.htaccess', htaccess(online, online === 2 ? 'bbbbbbbb' : 'aaaaaaaa'));
  return ws;
}
const los = (ws: FakeWebspace, holen = fakeWeb(ws, ADRESSE)) =>
  zurueckschalten({ sftp: ws, websiteAdresse: ADRESSE, holen, zufall: () => 'zufall' });

describe('zurückschalten', () => {
  it('die .htaccess zeigt danach auf die vorherige Version (mit deren Fingerabdruck), nichts wird gelöscht, die Website liefert den alten Stand', async () => {
    const ws = webspace();
    const r = await los(ws);
    expect(r).toMatchObject({ ergebnis: 'zurueckgeschaltet', version: 1 });
    expect(ws.text('.htaccess')).toBe(htaccess(1, 'aaaaaaaa'));
    expect(ws.namen()).toEqual(['.htaccess', 'v1', 'v2']);
    expect(ws.schreibend.some((b) => /^-?rm/.test(b))).toBe(false);
    const res = await fakeWeb(ws, ADRESSE)(`${ADRESSE}/`);
    expect(await res.text()).toBe('Start aaaaaaaa');
  });

  it('eine Version über der aktuellen stört nicht: genommen wird die nächstkleinere vorhandene', async () => {
    const ws = webspace();
    ws.ordner('v5');
    ws.dateien.set('.htaccess', Buffer.from(htaccess(2, 'bbbbbbbb')));
    expect((await los(ws)).version).toBe(1);
  });

  it('der nächste Lauf vergleicht mit der alten Fassung: der lokale (neuere) Stand gilt als geändert und wird neu hochgeladen', async () => {
    const ws = webspace();
    await los(ws);
    const aktuell = await mkdtemp(join(tmpdir(), 'zurueck-test-'));
    try {
      await mkdir(aktuell, { recursive: true });
      await writeFile(join(aktuell, 'index.html'), 'Start bbbbbbbb');
      const r = await hochladen({
        sftp: ws,
        aktuellOrdner: aktuell,
        fingerabdruck: 'bbbbbbbb', // der lokale Stand ist der, von dem zurückgeschaltet wurde
        websiteAdresse: ADRESSE,
        holen: fakeWeb(ws, ADRESSE),
        zufall: () => 'zufall',
      });
      expect(r.ergebnis).toBe('hochgeladen'); // „online“ ist jetzt aaaaaaaa
      expect(r.version).toBe(3);
    } finally {
      await rm(aktuell, { recursive: true, force: true });
    }
  });

  it('keine ältere Version → Abbruch, .htaccess unverändert', async () => {
    const ws = webspace(1);
    const vorher = ws.text('.htaccess');
    const r = await los(ws);
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/keine ältere Version/);
    expect(ws.text('.htaccess')).toBe(vorher);
    expect(ws.schreibend).toEqual([]);
  });

  it('keine oder fremde .htaccess → Abbruch ohne Schreiben', async () => {
    const ohne = webspace();
    ohne.dateien.delete('.htaccess');
    const r1 = await los(ohne);
    expect(r1.ergebnis).toBe('abgebrochen');
    const fremd = webspace();
    fremd.datei('.htaccess', '# WordPress\n');
    const r2 = await los(fremd);
    expect(r2.meldung).toMatch(/nicht vom Bau-Dienst/);
    expect(ohne.schreibend).toEqual([]);
    expect(fremd.schreibend).toEqual([]);
  });

  it('Fremdes auf dem Webspace → Abbruch ohne Schreiben', async () => {
    const ws = webspace().datei('wp-config.php', 'x');
    const r = await los(ws);
    expect(r.meldung).toMatch(/fremde Dateien/);
    expect(ws.schreibend).toEqual([]);
  });

  it('die vorherige Version hat keine lesbare .dateien oder keine Startseite → Abbruch ohne Schreiben', async () => {
    const a = webspace();
    a.dateien.delete('v1/.dateien');
    expect((await los(a)).ergebnis).toBe('abgebrochen');
    const b = webspace();
    b.dateien.delete('v1/index.html');
    expect((await los(b)).meldung).toMatch(/unvollständig/);
    expect(a.schreibend).toEqual([]);
    expect(b.schreibend).toEqual([]);
  });

  it('die vorherige Version ist nur halb da (Datei zu kurz) → Abbruch ohne Schreiben', async () => {
    const ws = webspace();
    ws.datei('v1/index.html', 'Sta'); // abgeschnitten
    const r = await los(ws);
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/unvollständig.*index\.html/);
    expect(ws.schreibend).toEqual([]);
  });

  it('Nachprüfung scheitert → die vorherige .htaccess kommt zurück', async () => {
    const ws = webspace();
    const vorher = ws.text('.htaccess');
    const normal = fakeWeb(ws, ADRESSE);
    const holen = ((a: string) =>
      a === `${ADRESSE}/`
        ? Promise.resolve(new Response('x', { status: 500 }))
        : normal(a)) as typeof fetch;
    const r = await los(ws, holen);
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/zurückgeschrieben/);
    expect(ws.text('.htaccess')).toBe(vorher);
  });
});

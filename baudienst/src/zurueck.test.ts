import { describe, expect, it } from 'vitest';
import { hochladen } from './hochladen';
import { FakeWebspace, fakeWeb } from './sftp.testutil';
import { ANGEHALTEN, dateienListe, htaccess, markeLesen } from './webspace';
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
const JETZT = Date.UTC(2026, 11, 14, 14, 10, 0);
const los = (ws: FakeWebspace, holen = fakeWeb(ws, ADRESSE)) =>
  zurueckschalten({
    sftp: ws,
    websiteAdresse: ADRESSE,
    holen,
    zufall: () => 'zufall',
    jetzt: () => JETZT,
  });

describe('zurückschalten – freie Ordner', () => {
  it('ein freier Ordner neben Eigenem bricht nicht ab und wird nie berührt; ohne Einstellung ist er fremd', async () => {
    const ws = webspace().datei('gebetswoche/index.php', '<?php');
    const ohne = await los(ws);
    expect(ohne.ergebnis).toBe('abgebrochen');
    expect(ws.schreibend).toEqual([]);

    const r = await zurueckschalten({
      sftp: ws,
      websiteAdresse: ADRESSE,
      holen: fakeWeb(ws, ADRESSE),
      zufall: () => 'zufall',
      jetzt: () => JETZT,
      freieOrdner: ['gebetswoche'],
    });
    expect(r.ergebnis).toBe('zurueckgeschaltet');
    expect(ws.schreibend.length).toBeGreaterThan(0);
    expect(ws.schreibend.filter((b) => b.includes('gebetswoche'))).toEqual([]);
    expect(ws.text('gebetswoche/index.php')).toBe('<?php');
  });
});

describe('zurückschalten', () => {
  it('die .htaccess zeigt danach auf die vorherige Version (mit deren Fingerabdruck), nichts wird gelöscht, die Website liefert den alten Stand', async () => {
    const ws = webspace();
    const r = await los(ws);
    expect(r).toMatchObject({ ergebnis: 'zurueckgeschaltet', version: 1 });
    expect(ws.text('.htaccess')).toBe(htaccess(1, 'aaaaaaaa'));
    expect(ws.namen()).toEqual(['.angehalten', '.htaccess', 'v1', 'v2']);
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

  it('legt die Marke .angehalten an (eine Zeile mit Zeit und Grund) und sagt es in der Meldung', async () => {
    const ws = webspace();
    const r = await los(ws);
    expect(markeLesen(ws.text(ANGEHALTEN) ?? '')).toEqual({
      seit: '2026-12-14T14:10:00.000Z',
      grund: 'zurückgeschaltet per Befehl',
    });
    expect(ws.text(ANGEHALTEN)?.trim().split('\n')).toHaveLength(1);
    expect(r.meldung).toMatch(/angehalten.*npm run weiter/);
  });

  it('Reihenfolge: erst die Marke, dann das Umschalten – nie „zurückgeschaltet, aber nicht angehalten“', async () => {
    const ws = webspace();
    await los(ws);
    const marke = ws.schreibend.findIndex((b) => b.startsWith(`put ${ANGEHALTEN}`));
    const schalten = ws.schreibend.findIndex((b) => b.startsWith('rename .htaccess.neu'));
    expect(marke).toBeGreaterThanOrEqual(0);
    expect(marke).toBeLessThan(schalten);
  });

  it('scheitert das Anlegen der Marke, ist noch nichts umgeschaltet', async () => {
    const ws = webspace();
    const vorher = ws.text('.htaccess');
    ws.fehler = (b) => b.startsWith(`put ${ANGEHALTEN}`);
    const r = await los(ws);
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.text('.htaccess')).toBe(vorher);
    expect(ws.dateien.has(ANGEHALTEN)).toBe(false);
    expect(ws.schreibend.some((b) => b.startsWith('rename'))).toBe(false);
  });

  it('scheitert das Umschalten NACH der Marke, bleibt die Marke und die Meldung sagt es', async () => {
    const ws = webspace();
    ws.fehler = (b) => b.startsWith('put .htaccess.neu');
    const r = await los(ws);
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.dateien.has(ANGEHALTEN)).toBe(true);
    expect(r.meldung).toMatch(/Marke \.angehalten bleibt.*npm run weiter/);
    expect(ws.text('.htaccess')).toBe(htaccess(2, 'bbbbbbbb'));
  });

  it('liegt die Marke schon da, bleibt sie unberührt (ihre Zeit bleibt)', async () => {
    const ws = webspace().datei(ANGEHALTEN, '2026-12-01T08:00:00.000Z früher\n');
    await los(ws);
    expect(ws.text(ANGEHALTEN)).toBe('2026-12-01T08:00:00.000Z früher\n');
    expect(ws.schreibend.some((b) => b.startsWith(`put ${ANGEHALTEN}`))).toBe(false);
  });

  it('Abbruch vor dem Umschalten (keine ältere Version): keine Marke', async () => {
    const ws = webspace(1);
    await los(ws);
    expect(ws.dateien.has(ANGEHALTEN)).toBe(false);
  });

  it('ruft /v<N>/ nur mit dem Prüf-Kopf ab (sonst 404 für Besucher: die Prüfung der alten Version wäre wertlos)', async () => {
    const ws = webspace();
    const r = await los(ws); // fakeWeb antwortet auf /v1/… ohne Kopf mit 404
    expect(r.ergebnis).toBe('zurueckgeschaltet');
  });

  it('der nächste Lauf vergleicht mit der alten Fassung: der lokale (neuere) Stand gilt als geändert und wird neu hochgeladen – sobald „weiter“ die Marke gelöscht hat', async () => {
    const ws = webspace();
    await los(ws);
    ws.dateien.delete(ANGEHALTEN); // npm run weiter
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
    const holen = ((a: string, i?: RequestInit) =>
      a === `${ADRESSE}/`
        ? Promise.resolve(new Response('x', { status: 500 }))
        : normal(a, i)) as typeof fetch;
    const r = await los(ws, holen);
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/zurückgeschrieben/);
    expect(ws.text('.htaccess')).toBe(vorher);
    expect(r.meldung).toMatch(/Marke \.angehalten bleibt/);
  });
});

describe('zurückschalten – endgültig oder vorübergehend (W5-4b-2, für den Knopf)', () => {
  it('ein Erfolg trägt kein Kennzeichen', async () => {
    expect((await los(webspace())).endgueltig).toBeUndefined();
  });

  const endgueltig: [string, () => FakeWebspace][] = [
    ['keine ältere Version', () => webspace(1)],
    [
      'keine .htaccess',
      () => {
        const ws = webspace();
        ws.dateien.delete('.htaccess');
        return ws;
      },
    ],
    ['eine fremde .htaccess', () => webspace().datei('.htaccess', '# WordPress\n')],
    ['fremde Dateien auf dem Webspace', () => webspace().datei('wp-config.php', 'x')],
    [
      'die vorherige Version hat keine lesbare .dateien',
      () => {
        const ws = webspace();
        ws.dateien.set('v1/.dateien', Buffer.from('kaputt'));
        return ws;
      },
    ],
  ];
  it.each(endgueltig)('endgültig (ein neuer Versuch ändert nichts): %s', async (_n, bau) => {
    const ws = bau();
    const r = await los(ws);
    expect(r).toMatchObject({ ergebnis: 'abgebrochen', endgueltig: true });
    expect(ws.schreibend).toEqual([]);
  });

  it('vorübergehend: die vorherige Version ist nur halb da / nicht erreichbar (HTTP) – noch nichts geschrieben', async () => {
    const ws = webspace();
    ws.datei('v1/index.html', 'Sta');
    const r = await los(ws);
    expect(r).toMatchObject({ ergebnis: 'abgebrochen', endgueltig: false });
    expect(ws.schreibend).toEqual([]);
  });

  it('vorübergehend: SFTP wirft beim Lesen (Netz) – noch nichts geschrieben', async () => {
    const ws = webspace();
    ws.holenFehler = () => true;
    const r = await los(ws);
    expect(r).toMatchObject({ ergebnis: 'abgebrochen', endgueltig: false });
    expect(ws.schreibend).toEqual([]);
  });

  it('NACH der Marke ist es endgültig – ein zweiter Versuch sähe „schon angehalten“ und schaltete nie zurück: das Umschalten scheitert (Netz)', async () => {
    const ws = webspace();
    ws.fehler = (b) => b.startsWith('put .htaccess.neu');
    const r = await los(ws);
    expect(r).toMatchObject({ ergebnis: 'abgebrochen', endgueltig: true });
    expect(ws.dateien.has(ANGEHALTEN)).toBe(true);
    expect(r.meldung).toMatch(/Marke \.angehalten bleibt/);
  });

  it('NACH der Marke: scheitert die Nachprüfung (die .htaccess kommt zurück), ist es endgültig', async () => {
    const ws = webspace();
    const normal = fakeWeb(ws, ADRESSE);
    const holen = ((a: string, i?: RequestInit) =>
      a === `${ADRESSE}/`
        ? Promise.resolve(new Response('x', { status: 500 }))
        : normal(a, i)) as typeof fetch;
    expect(await los(ws, holen)).toMatchObject({ ergebnis: 'abgebrochen', endgueltig: true });
  });
});

describe('zurückschalten – Lauf-Sperre (W5-4d-1)', () => {
  const mitHaken = (ws: FakeWebspace, haken: () => Promise<void>) =>
    zurueckschalten({
      sftp: ws,
      websiteAdresse: ADRESSE,
      holen: fakeWeb(ws, ADRESSE),
      zufall: () => 'zufall',
      jetzt: () => JETZT,
      vorUmschalten: haken,
    });

  it('der Haken läuft vor dem ersten Schreiben; Sperre verloren → nichts geändert, vorübergehend (nicht endgültig)', async () => {
    const ws = webspace();
    const r = await mitHaken(ws, () => Promise.reject(new Error('Sperre verloren')));
    expect(r).toMatchObject({ ergebnis: 'abgebrochen', endgueltig: false });
    expect(r.meldung).toBe('Sperre verloren – nichts geändert.');
    expect(ws.schreibend).toEqual([]);
  });

  it('gehört die Sperre uns, läuft alles wie bisher', async () => {
    const ws = webspace();
    let schreibendBeimHaken = -1;
    const r = await mitHaken(ws, () => {
      schreibendBeimHaken = ws.schreibend.length;
      return Promise.resolve();
    });
    expect(r.ergebnis).toBe('zurueckgeschaltet');
    expect(schreibendBeimHaken).toBe(0);
  });
});

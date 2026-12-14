import { describe, expect, it, vi } from 'vitest';
import { BAUWUNSCH_ART, bauWunschSchema, type BauWunsch } from '@shared/website/bauWunsch';
import type { WunschStand } from './status';
import { FakeWebspace, fakeWeb } from './sftp.testutil';
import { wunschAusfuehren, type WunschUmgebung } from './wunsch';
import { ANGEHALTEN, dateienListe, htaccess, markeLesen } from './webspace';
import { weiterMachen } from './weiter';
import { zurueckschalten } from './zurueck';

/** Fingerabdrücke (hexadezimal) je Version. */
const FP: Record<number, string> = { 1: 'aaaaaaaa', 2: 'bbbbbbbb', 3: 'cccccccc' };
const ADRESSE = 'https://neu.example.test';
const T1 = '2026-12-14T10:00:00.000Z';
const T2 = '2026-12-14T10:05:00.000Z';

const wunsch = (aktion: BauWunsch['aktion'], zeit = T1): BauWunsch =>
  bauWunschSchema.parse({ art: BAUWUNSCH_ART, fassung: 1, aktion, zeit });

/** Ein Webspace mit v1, v2, v3 (jeweils ganz da); online ist `online`. */
function webspace(online = 3): FakeWebspace {
  const ws = new FakeWebspace();
  for (const n of [1, 2, 3]) {
    const fp = FP[n];
    ws.datei(`v${n}/index.html`, `Start ${fp}`).datei(`v${n}/404.html`, `404 ${fp}`);
    ws.datei(
      `v${n}/.dateien`,
      dateienListe(fp, [
        { pfad: 'index.html', groesse: Buffer.byteLength(`Start ${fp}`) },
        { pfad: '404.html', groesse: Buffer.byteLength(`404 ${fp}`) },
      ]),
    );
  }
  ws.datei('.htaccess', htaccess(online, FP[online]));
  return ws;
}
const online = (ws: FakeWebspace): string => ws.text('.htaccess') ?? '';

/** Die echte Ausführung (`zurueckschalten`, `weiterMachen`) gegen den Fake-Webspace, der Wunsch von außen. */
function echt(ws: FakeWebspace, stand: WunschStand) {
  const zurueck = vi.fn(() =>
    zurueckschalten({
      sftp: ws,
      websiteAdresse: ADRESSE,
      holen: fakeWeb(ws, ADRESSE),
      zufall: () => 'z',
      jetzt: () => Date.parse(T2),
      grund: 'zurückgeschaltet per Knopf',
    }),
  );
  const weiter = vi.fn(() => weiterMachen({ sftp: ws }));
  const u: WunschUmgebung = { sftp: ws, lesen: () => Promise.resolve(stand), zurueck, weiter };
  return { u, zurueck, weiter };
}

describe('wunschAusfuehren – wann überhaupt', () => {
  it('kein Wunsch: nichts zu tun, nichts geschrieben', async () => {
    const ws = webspace();
    const x = echt(ws, { wunsch: null, quittiert: undefined });
    expect(await wunschAusfuehren(x.u)).toEqual({ art: 'keiner' });
    expect(x.zurueck).not.toHaveBeenCalled();
    expect(ws.schreibend).toEqual([]);
  });

  it('ein schon quittierter Wunsch wird NIE ein zweites Mal ausgeführt (gleiche Zeit; auch eine spätere Quittung)', async () => {
    for (const quittiert of [T1, T2]) {
      const ws = webspace();
      const x = echt(ws, { wunsch: wunsch('zurueckschalten', T1), quittiert });
      expect(await wunschAusfuehren(x.u)).toEqual({ art: 'keiner' });
      expect(x.zurueck).not.toHaveBeenCalled();
      expect(x.weiter).not.toHaveBeenCalled();
      expect(ws.schreibend).toEqual([]);
    }
  });

  it('ein Wunsch, der jünger ist als die Quittung, ist neu', async () => {
    const x = echt(webspace(), { wunsch: wunsch('zurueckschalten', T2), quittiert: T1 });
    expect((await wunschAusfuehren(x.u)).art).toBe('erledigt');
    expect(x.zurueck).toHaveBeenCalledTimes(1);
  });
});

describe('wunschAusfuehren – Zurückschalten', () => {
  it('der Weg von `npm run zurueck`: Marke, .htaccess auf die vorige Version; quittiert mit der Zeit des Wunsches', async () => {
    const ws = webspace();
    const x = echt(ws, { wunsch: wunsch('zurueckschalten'), quittiert: undefined });
    const r = await wunschAusfuehren(x.u);
    expect(r).toMatchObject({ art: 'erledigt', quittung: { wunschZeit: T1 } });
    expect(r.art === 'erledigt' && 'wunschMeldung' in r.quittung).toBe(false);
    expect(online(ws)).toBe(htaccess(2, FP[2]));
    expect(markeLesen(ws.text(ANGEHALTEN) ?? '')).toMatchObject({
      grund: 'zurückgeschaltet per Knopf',
    });
    // Marke zuerst, dann das Umschalten – wie im Befehl.
    const marke = ws.schreibend.findIndex((b) => b.startsWith(`put ${ANGEHALTEN}`));
    const schalten = ws.schreibend.findIndex((b) => b.startsWith('rename .htaccess.neu'));
    expect(marke).toBeGreaterThanOrEqual(0);
    expect(marke).toBeLessThan(schalten);
  });

  it('schon angehalten (Marke da): NICHT weiter zurückschalten – nur quittieren; ein Doppelklick geht nie eine Version weiter zurück', async () => {
    const ws = webspace();
    const erster = echt(ws, { wunsch: wunsch('zurueckschalten', T1), quittiert: undefined });
    await wunschAusfuehren(erster.u);
    expect(online(ws)).toBe(htaccess(2, FP[2]));
    ws.schreibend.length = 0;
    // Der zweite Klick (jüngerer Wunsch, die erste Quittung ist angekommen).
    const zweiter = echt(ws, { wunsch: wunsch('zurueckschalten', T2), quittiert: T1 });
    const r = await wunschAusfuehren(zweiter.u);
    expect(r).toMatchObject({ art: 'erledigt', quittung: { wunschZeit: T2 } });
    expect(zweiter.zurueck).not.toHaveBeenCalled();
    expect(ws.schreibend).toEqual([]);
    expect(online(ws)).toBe(htaccess(2, FP[2]));
  });

  it('endgültig nicht möglich (keine ältere Version): quittiert MIT Meldung, damit nicht alle 3 Minuten dasselbe versucht wird', async () => {
    const ws = webspace(1);
    const x = echt(ws, { wunsch: wunsch('zurueckschalten'), quittiert: undefined });
    const r = await wunschAusfuehren(x.u);
    expect(r).toMatchObject({
      art: 'erledigt',
      quittung: { wunschZeit: T1, wunschMeldung: expect.stringMatching(/keine ältere Version/) },
    });
    expect(ws.schreibend).toEqual([]);
  });

  it('vorübergehend gescheitert (Netz beim Lesen): NICHT quittiert – `spaeter`, der nächste Lauf versucht es wieder', async () => {
    const ws = webspace();
    ws.holenFehler = () => true;
    const x = echt(ws, { wunsch: wunsch('zurueckschalten'), quittiert: undefined });
    const r = await wunschAusfuehren(x.u);
    expect(r.art).toBe('spaeter');
    expect(r).not.toHaveProperty('quittung');
    expect(ws.dateien.has(ANGEHALTEN)).toBe(false);
  });

  it('vorübergehend: schon die Marken-Prüfung scheitert (SFTP-Liste) – spaeter, nichts geschrieben', async () => {
    const ws = webspace();
    ws.liste = () => Promise.reject(new Error('Zeitüberschreitung'));
    const x = echt(ws, { wunsch: wunsch('zurueckschalten'), quittiert: undefined });
    expect((await wunschAusfuehren(x.u)).art).toBe('spaeter');
    expect(x.zurueck).not.toHaveBeenCalled();
    expect(ws.schreibend).toEqual([]);
  });

  it('vorübergehend: `zurueckschalten` wirft (unerwartet) – spaeter, der Lauf geht nicht kaputt', async () => {
    const ws = webspace();
    const u: WunschUmgebung = {
      sftp: ws,
      lesen: () => Promise.resolve({ wunsch: wunsch('zurueckschalten'), quittiert: undefined }),
      zurueck: () => Promise.reject(new Error('boom')),
      weiter: () => Promise.reject(new Error('nie')),
    };
    expect(await wunschAusfuehren(u)).toMatchObject({ art: 'spaeter' });
  });

  it('nach der Marke gescheitert (Umschalten, Netz): endgültig – quittiert mit Meldung; „angehalten, aber nicht zurückgeschaltet“ ist sicher', async () => {
    const ws = webspace();
    ws.fehler = (b) => b.startsWith('put .htaccess.neu');
    const x = echt(ws, { wunsch: wunsch('zurueckschalten'), quittiert: undefined });
    const r = await wunschAusfuehren(x.u);
    expect(r).toMatchObject({
      art: 'erledigt',
      quittung: { wunschZeit: T1, wunschMeldung: expect.stringMatching(/Marke/) },
    });
    expect(ws.dateien.has(ANGEHALTEN)).toBe(true);
    expect(online(ws)).toBe(htaccess(3, FP[3]));
  });
});

describe('wunschAusfuehren – Fortsetzen', () => {
  it('der Weg von `npm run weiter`: die Marke wird gelöscht; quittiert', async () => {
    const ws = webspace().datei(ANGEHALTEN, `${T1} x\n`);
    const x = echt(ws, { wunsch: wunsch('fortsetzen', T2), quittiert: T1 });
    expect(await wunschAusfuehren(x.u)).toMatchObject({
      art: 'erledigt',
      quittung: { wunschZeit: T2 },
    });
    expect(ws.dateien.has(ANGEHALTEN)).toBe(false);
    expect(ws.schreibend).toEqual([`rm ${ANGEHALTEN}`]);
  });

  it('nicht angehalten: erledigt (nichts zu tun), nichts geschrieben', async () => {
    const ws = webspace();
    const x = echt(ws, { wunsch: wunsch('fortsetzen'), quittiert: undefined });
    expect(await wunschAusfuehren(x.u)).toMatchObject({
      art: 'erledigt',
      quittung: { wunschZeit: T1 },
    });
    expect(ws.schreibend).toEqual([]);
  });

  it('vorübergehend (Löschen scheitert): NICHT quittiert – spaeter, die Marke bleibt', async () => {
    const ws = webspace().datei(ANGEHALTEN, `${T1} x\n`);
    ws.fehler = (b) => b.startsWith('rm ');
    const x = echt(ws, { wunsch: wunsch('fortsetzen'), quittiert: undefined });
    const r = await wunschAusfuehren(x.u);
    expect(r.art).toBe('spaeter');
    expect(r).not.toHaveProperty('quittung');
    expect(ws.dateien.has(ANGEHALTEN)).toBe(true);
  });

  it('endgültig (Fremdes auf dem Webspace): quittiert mit Meldung', async () => {
    const ws = webspace().datei(ANGEHALTEN, `${T1} x\n`).datei('wp-config.php', 'x');
    const x = echt(ws, { wunsch: wunsch('fortsetzen'), quittiert: undefined });
    expect(await wunschAusfuehren(x.u)).toMatchObject({
      art: 'erledigt',
      quittung: { wunschZeit: T1, wunschMeldung: expect.stringMatching(/fremde Dateien/) },
    });
  });
});

describe('wunschAusfuehren – Lesefehler', () => {
  it('ChurchTools nicht lesbar (vorübergehend): spaeter – ein wartender Notstopp geht nicht unter, wenn ChurchTools wackelt; nichts angefasst', async () => {
    const ws = webspace();
    const u: WunschUmgebung = {
      sftp: ws,
      lesen: () => Promise.reject(new Error('503')),
      zurueck: vi.fn(),
      weiter: vi.fn(),
    };
    expect(await wunschAusfuehren(u)).toMatchObject({ art: 'spaeter' });
    expect(u.zurueck).not.toHaveBeenCalled();
    expect(ws.aufrufe).toBe(0);
  });
});

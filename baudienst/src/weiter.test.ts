import { describe, expect, it } from 'vitest';
import { FakeWebspace } from './sftp.testutil';
import { ANGEHALTEN, htaccess } from './webspace';
import { weiterMachen } from './weiter';

const MARKE = '2026-12-14T14:10:00.000Z zurückgeschaltet per Befehl\n';
const webspace = (): FakeWebspace =>
  new FakeWebspace().datei('.htaccess', htaccess(2, 'bbbbbbbb')).datei('v2/index.html', 'x');

describe('weiter – die Angehalten-Marke löschen', () => {
  it('löscht genau die Marke, sonst nichts; Ergebnis „fortgesetzt“', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE);
    const vorher = ws.namen().filter((n) => n !== ANGEHALTEN);
    const r = await weiterMachen({ sftp: ws });
    expect(r.ergebnis).toBe('fortgesetzt');
    expect(ws.dateien.has(ANGEHALTEN)).toBe(false);
    expect(ws.namen()).toEqual(vorher);
    expect(ws.schreibend).toEqual([`rm ${ANGEHALTEN}`]);
    expect(ws.text('.htaccess')).toBe(htaccess(2, 'bbbbbbbb'));
  });

  it('ohne Marke: „nicht angehalten“, kein schreibender Befehl', async () => {
    const ws = webspace();
    const r = await weiterMachen({ sftp: ws });
    expect(r.ergebnis).toBe('nicht-angehalten');
    expect(ws.schreibend).toEqual([]);
  });

  it('Fremdes auf dem Webspace → Abbruch ohne Schreiben (auch hier der Fremd-Schutz)', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE).datei('wp-config.php', 'x');
    const r = await weiterMachen({ sftp: ws });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/fremde Dateien.*wp-config\.php/);
    expect(ws.schreibend).toEqual([]);
    expect(ws.dateien.has(ANGEHALTEN)).toBe(true);
  });

  it('ein freier Ordner (BAUDIENST_FREIE_ORDNER) bricht nicht ab und wird nicht berührt; ohne Einstellung ist er fremd', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE).datei('gebetswoche/index.php', '<?php');
    expect((await weiterMachen({ sftp: ws })).ergebnis).toBe('abgebrochen');
    expect(ws.schreibend).toEqual([]);
    const r = await weiterMachen({ sftp: ws, freieOrdner: ['gebetswoche'] });
    expect(r.ergebnis).toBe('fortgesetzt');
    expect(ws.schreibend).toEqual([`rm ${ANGEHALTEN}`]);
    expect(ws.text('gebetswoche/index.php')).toBe('<?php');
  });

  it('ein Ordner namens .angehalten ist fremd und wird nicht angefasst', async () => {
    const ws = webspace().ordner(ANGEHALTEN);
    const r = await weiterMachen({ sftp: ws });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.schreibend).toEqual([]);
  });

  it('das Löschen scheitert → Abbruch, die Marke bleibt, die Meldung sagt nicht „fortgesetzt“', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE);
    ws.fehler = (b) => b.startsWith('rm ');
    const r = await weiterMachen({ sftp: ws });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(ws.dateien.has(ANGEHALTEN)).toBe(true);
  });

  it('der Befehl meldet Erfolg, die Marke ist aber noch da → nachgesehen, nicht geglaubt', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE);
    const echt = ws.ausfuehren.bind(ws);
    ws.ausfuehren = async () => {
      // meldet Erfolg, tut nichts
    };
    const r = await weiterMachen({ sftp: ws });
    ws.ausfuehren = echt;
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/noch da/);
  });

  it('der Webspace ist nicht lesbar → Abbruch, nichts geschrieben', async () => {
    const ws = webspace();
    ws.liste = () => Promise.reject(new Error('SFTP nicht erreichbar'));
    const r = await weiterMachen({ sftp: ws });
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/nicht erreichbar/);
    expect(ws.schreibend).toEqual([]);
  });
});

describe('weiter – endgültig oder vorübergehend (W5-4b-2, für den Knopf)', () => {
  it('Fremdes auf dem Webspace: endgültig', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE).datei('wp-config.php', 'x');
    expect(await weiterMachen({ sftp: ws })).toMatchObject({
      ergebnis: 'abgebrochen',
      endgueltig: true,
    });
  });

  it('SFTP scheitert beim Löschen: vorübergehend (die Marke bleibt, ein neuer Versuch lohnt)', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE);
    ws.fehler = (b) => b.startsWith('rm ');
    expect(await weiterMachen({ sftp: ws })).toMatchObject({
      ergebnis: 'abgebrochen',
      endgueltig: false,
    });
  });

  it('SFTP scheitert schon beim Lesen: vorübergehend', async () => {
    const ws = webspace().datei(ANGEHALTEN, MARKE);
    ws.liste = () => Promise.reject(new Error('Netz'));
    expect(await weiterMachen({ sftp: ws })).toMatchObject({
      ergebnis: 'abgebrochen',
      endgueltig: false,
    });
  });

  it('ein Erfolg und „nicht angehalten“ tragen kein Kennzeichen', async () => {
    expect(
      (await weiterMachen({ sftp: webspace().datei(ANGEHALTEN, MARKE) })).endgueltig,
    ).toBeUndefined();
    expect((await weiterMachen({ sftp: webspace() })).endgueltig).toBeUndefined();
  });
});

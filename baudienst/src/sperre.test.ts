import { describe, expect, it, vi } from 'vitest';
import { zweiterSchreiberText } from '@shared/website/bauStatus';
import { FakeWebspace } from './sftp.testutil';
import {
  MAC_BEFEHL,
  UNBEKANNT,
  VERWAIST_MS,
  befehlMitSperre,
  kennungAus,
  schreiberEintragen,
  schreiberLesen,
  schreiberText,
  sperreNehmen,
  werLesen,
  werText,
  zweiterSchreiber,
  type Halter,
  type Ich,
  type NehmenErgebnis,
  type SperrGedaechtnis,
} from './sperre';
import { SCHREIBER, SPERRE, SPERRE_WER } from './webspace';

const MIN = 60_000;
const JETZT = Date.parse('2026-12-14T10:00:00Z');
const iso = (ms: number): string => new Date(ms).toISOString();
const MEIN = 'aaaaaaaaaaaaaaaa';

const NAS: Ich = {
  kennung: 'nas',
  ausdruecklich: true,
  art: 'takt',
  prozessStart: JETZT - 5 * MIN,
};

/** Ein fremder Halter – mit dem echten Erzeuger `werText` geschrieben. */
const fremd = (extra: Partial<Halter> = {}): Halter => ({
  kennung: 'mac',
  zeit: iso(JETZT - 5 * MIN),
  start: iso(JETZT - 60 * MIN),
  art: 'takt',
  zufall: 'bbbbbbbbbbbbbbbb',
  ...extra,
});

function aufbau(o: { ich?: Ich; gedaechtnis?: SperrGedaechtnis } = {}) {
  const ws = new FakeWebspace();
  const uhr = { t: JETZT };
  const nehmen = (ich: Ich = o.ich ?? NAS): Promise<NehmenErgebnis> =>
    sperreNehmen({
      sftp: ws,
      ich,
      ...(o.gedaechtnis ? { gedaechtnis: o.gedaechtnis } : {}),
      jetzt: () => uhr.t,
      zufall: () => MEIN,
    });
  return { ws, uhr, nehmen };
}

const gehalten = (r: NehmenErgebnis) => {
  if (r.art !== 'gehalten') throw new Error(`erwartet gehalten, war ${JSON.stringify(r)}`);
  return r;
};

describe('werText / werLesen / kennungAus', () => {
  it('eine Zeile, die sich zurücklesen lässt; Unlesbares (auch eine fremde Kennung mit unsicheren Zeichen) ergibt null', () => {
    const h = fremd();
    expect(werLesen(werText(h))).toEqual(h);
    expect(werText(h).split('\n')).toHaveLength(2);
    for (const x of ['', 'quatsch', 'm a c 2026', werText(h).replace('mac', 'm;ac')])
      expect(werLesen(x)).toBeNull();
    expect(() => werText({ ...h, kennung: 'mit leer' })).toThrow();
  });

  it('kennungAus: BAUDIENST_NAME ist ausdrücklich; sonst der Rechnername, auf sichere Zeichen gekürzt', () => {
    expect(kennungAus('nas', 'egal')).toEqual({ kennung: 'nas', ausdruecklich: true });
    expect(kennungAus(null, 'Alwins MacBook.local')).toEqual({
      kennung: 'Alwins-MacBook.local',
      ausdruecklich: false,
    });
    expect(kennungAus(null, 'x'.repeat(80)).kennung).toHaveLength(63);
    expect(kennungAus(null, '').kennung).toBe('rechner');
    expect(kennungAus(null, MAC_BEFEHL).kennung).not.toBe(MAC_BEFEHL);
  });
});

describe('Lauf-Sperre – freie Ordner', () => {
  it('ein freier Ordner neben Eigenem bricht das Nehmen nicht ab, wird nie berührt; ohne Einstellung ist er fremd (nichts geschrieben)', async () => {
    const ws = new FakeWebspace().datei('gebetswoche/index.php', '<?php');
    const nehmen = (freieOrdner?: string[]): Promise<NehmenErgebnis> =>
      sperreNehmen({
        sftp: ws,
        ich: NAS,
        jetzt: () => JETZT,
        zufall: () => MEIN,
        ...(freieOrdner ? { freieOrdner } : {}),
      });
    await expect(nehmen()).rejects.toThrow(/fremde Dateien.*gebetswoche/);
    expect(ws.schreibend).toEqual([]);
    const r = await nehmen(['gebetswoche']);
    expect(r.art).toBe('gehalten');
    expect(ws.schreibend.length).toBeGreaterThan(0);
    expect(ws.schreibend.filter((b) => b.includes('gebetswoche'))).toEqual([]);
  });

  it('befehlMitSperre reicht die freien Ordner an das Nehmen durch', async () => {
    const ws = new FakeWebspace().datei('gebetswoche/index.php', '<?php');
    const ausgabe: string[] = [];
    const code = await befehlMitSperre(
      {
        sftp: ws,
        prozessStart: JETZT,
        jetzt: () => JETZT,
        zufall: () => MEIN,
        freieOrdner: ['gebetswoche'],
      },
      () => Promise.resolve(0),
      (t) => ausgabe.push(t),
    );
    expect(code, ausgabe.join('|')).toBe(0);
    expect(ws.schreibend.filter((b) => b.includes('gebetswoche'))).toEqual([]);
  });
});

describe('sperreNehmen – Normalfall', () => {
  it('genommen und freigegeben: mkdir + put wer in EINEM Batch, Freigabe löscht beides – 3 Verbindungen', async () => {
    const { ws, nehmen } = aufbau();
    const r = gehalten(await nehmen());
    expect(r.hinweise).toEqual([]);
    expect(werLesen(ws.text(SPERRE_WER) ?? '')).toEqual({
      kennung: 'nas',
      zeit: iso(JETZT),
      start: iso(NAS.prozessStart),
      art: 'takt',
      zufall: MEIN,
    });
    expect(ws.schreibend).toEqual([`mkdir ${SPERRE}`, `put wer ${SPERRE_WER}`]);
    expect(await r.sperre.freigeben()).toEqual([]);
    expect(ws.namen()).toEqual([SCHREIBER]);
    expect(schreiberLesen(ws.text(SCHREIBER) ?? '')).toEqual([
      { kennung: 'nas', zeit: iso(JETZT) },
    ]);
    expect(ws.aufrufe).toBe(3);
    // Ein zweites Freigeben tut nichts.
    expect(await r.sperre.freigeben()).toEqual([]);
    expect(ws.aufrufe).toBe(3);
  });

  it('Fremdes auf dem Webspace → Abbruch ohne einen einzigen schreibenden Befehl (erst lesen, dann mkdir)', async () => {
    const { ws, nehmen } = aufbau();
    ws.datei('wp-config.php', '<?php');
    await expect(nehmen()).rejects.toThrow(/fremde Dateien.*wp-config\.php/);
    expect(ws.schreibend).toEqual([]);
  });

  it('belegt: frische Sperre einer fremden Kennung – nichts überschrieben', async () => {
    const { ws, nehmen } = aufbau();
    const text = werText(fremd());
    ws.datei(SPERRE_WER, text);
    expect(await nehmen()).toEqual({ art: 'belegt', kennung: 'mac' });
    expect(ws.text(SPERRE_WER)).toBe(text);
  });

  it('mkdir scheitert und der Ordner ist NICHT da → vorübergehender Fehler, nicht „belegt“', async () => {
    const { ws, nehmen } = aufbau();
    ws.fehler = (b) => b.startsWith('mkdir');
    await expect(nehmen()).rejects.toThrow(/ließ sich nicht nehmen/);
    expect(ws.namen()).toEqual([]);
  });

  it('Zeitüberschreitung, die doch gewirkt hat (eigenes wer) → gehalten; die Schreiber-Liste ist dann unbekannt und wird nicht geschrieben', async () => {
    const { ws, nehmen } = aufbau();
    ws.fehler = (b) => b.startsWith('put wer');
    ws.trotzdemAusfuehren = true;
    const r = gehalten(await nehmen());
    ws.fehler = () => false;
    expect(await r.sperre.freigeben()).toEqual([]);
    expect(ws.namen()).toEqual([]);
  });
});

describe('sperreNehmen – verwaist, unbekannt, toter Vorgänger', () => {
  it('verwaist (wer älter als 30 Minuten) → übernommen, mit Hinweis; danach gehört sie uns', async () => {
    const { ws, nehmen } = aufbau();
    const zeit = iso(JETZT - VERWAIST_MS - 1);
    ws.datei(SPERRE_WER, werText(fremd({ zeit })));
    const r = gehalten(await nehmen());
    expect(r.hinweise).toEqual([`Verwaiste Sperre von mac (seit ${zeit}) übernommen.`]);
    expect(werLesen(ws.text(SPERRE_WER) ?? '')?.zufall).toBe(MEIN);
  });

  it('genau 30 Minuten alt → noch belegt', async () => {
    const { ws, nehmen } = aufbau();
    ws.datei(SPERRE_WER, werText(fremd({ zeit: iso(JETZT - VERWAIST_MS) })));
    expect(await nehmen()).toEqual({ art: 'belegt', kennung: 'mac' });
  });

  it('Übernahme, die ein anderer gewinnt (zurückgelesen ist nicht unseres) → belegt', async () => {
    const { ws, nehmen } = aufbau();
    ws.datei(SPERRE_WER, werText(fremd({ zeit: iso(JETZT - 2 * VERWAIST_MS) })));
    const schneller = werText(fremd({ kennung: 'pi', zeit: iso(JETZT), zufall: 'cccccccccccc' }));
    const orig = ws.ausfuehren.bind(ws);
    ws.ausfuehren = async (befehle, o) => {
      await orig(befehle, o);
      if (befehle[0] === `put wer ${SPERRE_WER}`) ws.datei(SPERRE_WER, schneller);
    };
    expect(await nehmen()).toEqual({ art: 'belegt', kennung: 'pi' });
  });

  it.each([
    ['fehlt', null],
    ['unlesbar', 'quatsch'],
  ])(
    'wer %s → belegt („unbekannt“); ein Takt übernimmt erst nach 30 Minuten, ein Einzellauf nie',
    async (_n, inhalt) => {
      const gedaechtnis: SperrGedaechtnis = {};
      const { ws, uhr, nehmen } = aufbau({ gedaechtnis });
      if (inhalt === null) ws.ordner(SPERRE);
      else ws.datei(SPERRE_WER, inhalt);
      expect(await nehmen()).toEqual({ art: 'belegt', kennung: UNBEKANNT });
      uhr.t = JETZT + VERWAIST_MS;
      expect(await nehmen()).toEqual({ art: 'belegt', kennung: UNBEKANNT });
      uhr.t = JETZT + VERWAIST_MS + 1;
      expect(await nehmen({ ...NAS, art: 'einzel' })).toEqual({
        art: 'belegt',
        kennung: UNBEKANNT,
      });
      const r = gehalten(await nehmen());
      expect(r.hinweise[0]).toMatch(/ohne lesbaren Halter übernommen/);
      expect(gedaechtnis.unbekanntSeit).toBeUndefined();
    },
  );

  it('ohne Gedächtnis (Einzellauf/Befehl) bleibt eine Sperre ohne wer belegt', async () => {
    const { ws, uhr, nehmen } = aufbau();
    ws.ordner(SPERRE);
    expect(await nehmen()).toEqual({ art: 'belegt', kennung: UNBEKANNT });
    uhr.t = JETZT + 2 * VERWAIST_MS;
    expect(await nehmen()).toEqual({ art: 'belegt', kennung: UNBEKANNT });
  });

  it('eigener toter Vorgänger (NAS-Kennung ausdrücklich, Takt, Halter Takt derselben Kennung mit älterer Startzeit) → sofort übernommen', async () => {
    const { ws, nehmen } = aufbau();
    ws.datei(SPERRE_WER, werText(fremd({ kennung: 'nas', zeit: iso(JETZT - MIN) })));
    const r = gehalten(await nehmen());
    expect(r.hinweise[0]).toMatch(/beendeten Vorgängers \(nas, gestartet .*\) übernommen/);
  });

  it.each<[string, Ich, Partial<Halter>]>([
    ['Rechnername als Vorgabe', { ...NAS, ausdruecklich: false }, { kennung: 'nas' }],
    ['ein Einzellauf nimmt', { ...NAS, art: 'einzel' }, { kennung: 'nas' }],
    ['Halter ist ein Einzellauf', NAS, { kennung: 'nas', art: 'einzel' }],
    ['Halter ist ein Befehl vom Mac', NAS, { kennung: MAC_BEFEHL, art: 'befehl' }],
    ['Halter ist jünger', NAS, { kennung: 'nas', start: iso(NAS.prozessStart + 1) }],
    ['gleiche Startzeit', NAS, { kennung: 'nas', start: iso(NAS.prozessStart) }],
    ['andere Kennung', NAS, { kennung: 'nas2' }],
  ])('kein sofortiges Übernehmen: %s', async (_n, ich, halter) => {
    const { ws, nehmen } = aufbau();
    ws.datei(SPERRE_WER, werText(fremd({ zeit: iso(JETZT - MIN), ...halter })));
    expect((await nehmen(ich)).art).toBe('belegt');
  });
});

describe('erneuern und freigeben', () => {
  it('erneuern: eigene Sperre → neue Zeit; fremder Besitz → wirft „Sperre verloren“', async () => {
    const { ws, uhr, nehmen } = aufbau();
    const r = gehalten(await nehmen());
    uhr.t = JETZT + 5 * MIN;
    await r.sperre.erneuern();
    expect(werLesen(ws.text(SPERRE_WER) ?? '')?.zeit).toBe(iso(JETZT + 5 * MIN));
    ws.datei(SPERRE_WER, werText(fremd()));
    await expect(r.sperre.erneuern()).rejects.toThrow('Sperre verloren (sie gehört jetzt mac)');
    ws.holenFehler = (d) => d === SPERRE_WER;
    await expect(r.sperre.erneuern()).rejects.toThrow(/Sperre nicht prüfbar/);
  });

  it('freigeben nach mehr als 25 Minuten prüft den Besitz: eine fremde Sperre wird NICHT gelöscht', async () => {
    const { ws, uhr, nehmen } = aufbau();
    const r = gehalten(await nehmen());
    uhr.t = JETZT + 26 * MIN;
    const text = werText(fremd());
    ws.datei(SPERRE_WER, text);
    const h = await r.sperre.freigeben();
    expect(h).toEqual(['Die Lauf-Sperre gehört inzwischen mac – nicht gelöscht.']);
    expect(ws.text(SPERRE_WER)).toBe(text);
    expect(ws.text(SCHREIBER)).toBeNull();
  });

  it('freigeben binnen 25 Minuten nach der Besitzprüfung: ohne Lesen, ein einziger Batch', async () => {
    const { ws, uhr, nehmen } = aufbau();
    const r = gehalten(await nehmen());
    uhr.t = JETZT + 24 * MIN;
    const vorher = ws.aufrufe;
    expect(await r.sperre.freigeben()).toEqual([]);
    expect(ws.aufrufe - vorher).toBe(1);
  });

  it('ein Fehler beim Freigeben ist ein Hinweis, kein Abbruch', async () => {
    const { ws, nehmen } = aufbau();
    const r = gehalten(await nehmen());
    ws.fehler = (b) => b.startsWith('rmdir');
    const h = await r.sperre.freigeben();
    expect(h).toHaveLength(1);
    expect(h[0]).toMatch(/nicht freigegeben werden.*verwaist/);
  });
});

describe('zweiter Schreiber (.baudienst-schreiber)', () => {
  const mit = async (eintraege: { kennung: string; zeit: string }[], ich: Ich = NAS) => {
    const x = aufbau();
    x.ws.datei(SCHREIBER, schreiberText(eintraege));
    return { ...x, r: gehalten(await x.nehmen(ich)) };
  };

  it('andere Kennung binnen einer Stunde → Hinweis + zweiterSchreiber', async () => {
    const { r } = await mit([{ kennung: 'mac', zeit: iso(JETZT - 59 * MIN) }]);
    expect(r.zweiterSchreiber).toEqual({ kennung: 'mac', zeit: iso(JETZT - 59 * MIN) });
    expect(r.hinweise).toEqual([zweiterSchreiberText('mac')]);
  });

  it.each([
    ['älter als eine Stunde', 'mac', 61 * MIN],
    ['mac-befehl', MAC_BEFEHL, MIN],
    ['die eigene Kennung', 'nas', MIN],
  ])('kein Hinweis: %s', async (_n, kennung, alter) => {
    const { r } = await mit([{ kennung, zeit: iso(JETZT - alter) }]);
    expect(r.zweiterSchreiber).toBeUndefined();
    expect(r.hinweise).toEqual([]);
  });

  it('freigeben trägt die eigene Zeile ein, behält andere und streicht Einträge älter als 24 Stunden', async () => {
    const { ws, r } = await mit([
      { kennung: 'mac', zeit: iso(JETZT - 2 * 60 * MIN) },
      { kennung: 'alt', zeit: iso(JETZT - 25 * 60 * MIN) },
      { kennung: 'nas', zeit: iso(JETZT - 3 * MIN) },
    ]);
    await r.sperre.freigeben();
    expect(schreiberLesen(ws.text(SCHREIBER) ?? '')).toEqual(
      schreiberEintragen([{ kennung: 'mac', zeit: iso(JETZT - 2 * 60 * MIN) }], 'nas', JETZT),
    );
  });

  it('Befehle vom Mac (Art befehl) lesen und schreiben .baudienst-schreiber nicht', async () => {
    const leer = aufbau();
    const befehl: Ich = {
      kennung: MAC_BEFEHL,
      ausdruecklich: false,
      art: 'befehl',
      prozessStart: JETZT,
    };
    await gehalten(await leer.nehmen(befehl)).sperre.freigeben();
    expect(leer.ws.text(SCHREIBER)).toBeNull();

    const text = schreiberText([{ kennung: 'nas', zeit: iso(JETZT - MIN) }]);
    const voll = aufbau();
    voll.ws.datei(SCHREIBER, text);
    const r = gehalten(await voll.nehmen(befehl));
    expect(r.zweiterSchreiber).toBeUndefined();
    await r.sperre.freigeben();
    expect(voll.ws.text(SCHREIBER)).toBe(text);
    expect(voll.ws.schreibend.some((b) => b.includes(SCHREIBER))).toBe(false);
  });

  it('lässt sich die vorhandene Liste nicht lesen, wird sie in diesem Lauf nicht überschrieben (der Eintrag des anderen bliebe sonst weg)', async () => {
    const x = aufbau();
    const text = schreiberText([{ kennung: 'mac', zeit: iso(JETZT - MIN) }]);
    x.ws.datei(SCHREIBER, text);
    x.ws.holenFehler = (d) => d === SCHREIBER;
    const r = gehalten(await x.nehmen());
    expect(r.zweiterSchreiber).toBeUndefined();
    await r.sperre.freigeben();
    expect(x.ws.text(SCHREIBER)).toBe(text);
  });

  it('zweiterSchreiber: der jüngste andere; Lesen ist tolerant und hält je Kennung den jüngsten Eintrag', () => {
    const e = schreiberLesen(
      `mac ${iso(JETZT - 50 * MIN)}\nquatsch\npi ${iso(JETZT - 10 * MIN)}\nmac ${iso(JETZT - 40 * MIN)}\n`,
    );
    expect(e).toEqual([
      { kennung: 'mac', zeit: iso(JETZT - 40 * MIN) },
      { kennung: 'pi', zeit: iso(JETZT - 10 * MIN) },
    ]);
    expect(zweiterSchreiber(e, 'nas', JETZT)?.kennung).toBe('pi');
  });
});

describe('befehlMitSperre (npm run zurueck / weiter)', () => {
  const lauf = (ws: FakeWebspace, arbeit: () => Promise<number>) => {
    const zeilen: { text: string; fehler: boolean }[] = [];
    const code = befehlMitSperre(
      { sftp: ws, prozessStart: JETZT, jetzt: () => JETZT, zufall: () => MEIN },
      arbeit,
      (text, fehler = false) => zeilen.push({ text, fehler }),
    );
    return { code, zeilen };
  };

  it('belegt → Exit 1 mit der Zeile „arbeitet gerade“; die Arbeit läuft nicht', async () => {
    const ws = new FakeWebspace();
    ws.datei(SPERRE_WER, werText(fremd({ kennung: 'nas' })));
    const arbeit = vi.fn(() => Promise.resolve(0));
    const x = lauf(ws, arbeit);
    expect(await x.code).toBe(1);
    expect(arbeit).not.toHaveBeenCalled();
    expect(x.zeilen).toEqual([
      {
        text: 'BELEGT: Ein Bau-Dienst (nas) arbeitet gerade – in ein paar Minuten noch einmal, oder den Container stoppen.',
        fehler: true,
      },
    ]);
  });

  it('frei → die Arbeit unter der Sperre (Kennung mac-befehl), danach freigegeben – auch nach einer Ausnahme', async () => {
    const ws = new FakeWebspace();
    let halter: Halter | null = null;
    const x = lauf(ws, () => {
      halter = werLesen(ws.text(SPERRE_WER) ?? '');
      return Promise.resolve(0);
    });
    expect(await x.code).toBe(0);
    expect(halter).toMatchObject({ kennung: MAC_BEFEHL, art: 'befehl' });
    expect(ws.namen()).toEqual([]);

    const ws2 = new FakeWebspace();
    await expect(lauf(ws2, () => Promise.reject(new Error('boom'))).code).rejects.toThrow('boom');
    expect(ws2.namen()).toEqual([]);
  });

  it('Fremdes → Exit 1, nichts geschrieben', async () => {
    const ws = new FakeWebspace();
    ws.datei('index.php', 'x');
    expect(await lauf(ws, () => Promise.resolve(0)).code).toBe(1);
    expect(ws.schreibend).toEqual([]);
  });
});

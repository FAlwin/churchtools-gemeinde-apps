/**
 * Attrappen für die Tests des Hochladens: ein Webspace im Speicher (`FakeWebspace`, spricht wie `SftpPort`) und eine Website dazu
 * (`fakeWeb`, spricht wie `fetch`). Die Website folgt der `.htaccess` im Webspace – so prüft ein Test, was ein Besucher sähe.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AusfuehrenOptionen, SftpPort } from './sftp';
import { PRUEF_KOPF, htaccessLesen, type Eintrag } from './webspace';

export class FakeWebspace implements SftpPort {
  /** Pfad → Inhalt (`null` = Ordner). Die Wurzel gibt es immer. */
  readonly dateien = new Map<string, Buffer | null>();
  /** Jeder schreibende Befehl (put, mkdir, rm, rmdir, rename), in der Reihenfolge – `get` nicht. */
  readonly schreibend: string[] = [];
  /** Alle Aufrufe (zum Zählen). */
  aufrufe = 0;
  /** Lässt einen Befehl scheitern: Rückgabe `true` = Fehler (nach `fehlerNach` Mal für diesen Befehl). */
  fehler: (befehl: string) => boolean = () => false;
  /** Beim Scheitern trotzdem ausführen (Zeitüberschreitung nach dem Erfolg). */
  trotzdemAusfuehren = false;
  holenFehler: (datei: string) => boolean = () => false;

  constructor() {
    this.dateien.set('', null);
  }

  datei(pfad: string, inhalt: string | Buffer): this {
    const teile = pfad.split('/');
    for (let i = 1; i < teile.length; i++) this.dateien.set(teile.slice(0, i).join('/'), null);
    this.dateien.set(pfad, Buffer.from(inhalt));
    return this;
  }
  ordner(pfad: string): this {
    this.dateien.set(pfad, null);
    return this;
  }
  text(pfad: string): string | null {
    const d = this.dateien.get(pfad);
    return d ? d.toString('utf8') : null;
  }
  namen(ordner = ''): string[] {
    const vorne = ordner ? ordner + '/' : '';
    return [...this.dateien.keys()]
      .filter((k) => k !== '' && k.startsWith(vorne) && !k.slice(vorne.length).includes('/'))
      .map((k) => k.slice(vorne.length))
      .sort();
  }
  /** Alles unterhalb eines Ordners (Pfade). */
  unter(ordner: string): string[] {
    return [...this.dateien.keys()].filter((k) => k.startsWith(ordner + '/')).sort();
  }

  liste(ordner: string): Promise<Eintrag[]> {
    this.aufrufe++;
    const pfad = ordner === '.' ? '' : ordner;
    if (!this.dateien.has(pfad) || this.dateien.get(pfad) !== null)
      return Promise.reject(new Error(`SFTP (Liste ${ordner}) fehlgeschlagen – nicht gefunden`));
    const eintraege: Eintrag[] = [
      { name: '.', ordner: true, groesse: 4096 },
      { name: '..', ordner: true, groesse: 4096 },
      ...this.namen(pfad).map((n) => {
        const d = this.dateien.get(pfad ? `${pfad}/${n}` : n);
        return { name: n, ordner: d === null, groesse: d?.length ?? 4096 };
      }),
    ];
    return Promise.resolve(eintraege);
  }

  holen(datei: string): Promise<Buffer> {
    this.aufrufe++;
    const d = this.dateien.get(datei);
    if (this.holenFehler(datei) || !d)
      return Promise.reject(new Error(`SFTP (Holen ${datei}) fehlgeschlagen – nicht gefunden`));
    return Promise.resolve(d);
  }

  async ausfuehren(befehle: string[], o: AusfuehrenOptionen = {}): Promise<void> {
    this.aufrufe++;
    for (const roh of befehle) {
      const tolerant = roh.startsWith('-');
      const [verb, ...a] = (tolerant ? roh.slice(1) : roh).split(' ');
      const scheitern = this.fehler(roh);
      if (scheitern && !this.trotzdemAusfuehren) {
        if (tolerant) continue;
        throw new Error(`SFTP fehlgeschlagen – ${roh}`);
      }
      // Lesen (`get`, `ls`) zählt nicht als schreibend; jeder VERSUCH zu schreiben schon (auch einer, der dann scheitert).
      if (verb !== 'get' && verb !== 'ls') this.schreibend.push(roh);
      try {
        await this.einzeln(verb, a, o);
      } catch (e) {
        if (!tolerant) throw e;
      }
      if (scheitern && !tolerant)
        throw new Error(`SFTP fehlgeschlagen (Zeitüberschreitung) – ${roh}`);
    }
  }

  private async einzeln(verb: string, a: string[], o: AusfuehrenOptionen): Promise<void> {
    const eltern = (p: string): string => p.split('/').slice(0, -1).join('/');
    if (verb === 'mkdir') {
      if (this.dateien.has(a[0]) || !this.dateien.has(eltern(a[0]))) throw new Error('mkdir');
      this.dateien.set(a[0], null);
    } else if (verb === 'put') {
      if (!this.dateien.has(eltern(a[1])) || this.dateien.get(a[1]) === null)
        throw new Error('put');
      this.dateien.set(a[1], await readFile(join(o.lokalerOrdner ?? '.', a[0])));
    } else if (verb === 'rm') {
      if (!this.dateien.get(a[0])) throw new Error('rm');
      this.dateien.delete(a[0]);
    } else if (verb === 'rmdir') {
      if (this.dateien.get(a[0]) !== null || this.unter(a[0]).length > 0) throw new Error('rmdir');
      this.dateien.delete(a[0]);
    } else if (verb === 'get') {
      // Wie `sftp`: die Datei vom Webspace in den lokalen Ordner (nur Dateien; fehlt sie, scheitert der Befehl).
      const d = this.dateien.get(a[0]);
      if (!d || this.holenFehler(a[0])) throw new Error('get');
      await writeFile(join(o.lokalerOrdner ?? '.', a[1]), d);
    } else if (verb === 'rename') {
      const d = this.dateien.get(a[0]);
      if (!d) throw new Error('rename');
      this.dateien.set(a[1], d);
      this.dateien.delete(a[0]);
    } else throw new Error(`Befehl ${verb} unbekannt`);
  }
}

export interface WebOptionen {
  /** Ersetzt die Antwort für einen Pfad (z. B. falsche Bytes, 404). `undefined` = normal antworten. */
  ueberschreiben?: (pfad: string) => Response | undefined;
  /** Bekommt jeden abgerufenen Pfad. */
  protokoll?: string[];
}

/**
 * Eine Website, die der `.htaccess` im Webspace folgt (nur die Regeln, auf die es hier ankommt). Wie die echte `.htaccess` (W5-4b-1):
 * `/v<N>/…` gibt es nur für Abrufe mit dem Prüf-Kopf des Dienstes, sonst 404.
 */
export function fakeWeb(ws: FakeWebspace, basis: string, opt: WebOptionen = {}): typeof fetch {
  const antwort = (daten: Buffer | undefined, status: number): Response =>
    new Response(daten ? new Uint8Array(daten) : 'nein', { status });
  return ((adresse: string, init?: RequestInit) => {
    const url = adresse;
    const pfad = url.startsWith(basis) ? url.slice(basis.length) : url;
    opt.protokoll?.push(pfad);
    const ueber = opt.ueberschreiben?.(pfad);
    if (ueber) return Promise.resolve(ueber);
    const direkt = /^\/(v[0-9]+)\/(.*)$/.exec(pfad);
    if (direkt) {
      const kopf = (init?.headers ?? {}) as Record<string, string>;
      if (!kopf[PRUEF_KOPF]) return Promise.resolve(antwort(undefined, 404));
      const ziel =
        direkt[2] === '' || direkt[2].endsWith('/') ? `${direkt[2]}index.html` : direkt[2];
      const d = ws.dateien.get(`${direkt[1]}/${ziel}`) ?? undefined;
      return Promise.resolve(antwort(d, d ? 200 : 404));
    }
    const h = ws.text('.htaccess');
    const online = h ? htaccessLesen(h) : null;
    if (!online) return Promise.resolve(antwort(undefined, 403));
    const rel = pfad.slice(1);
    const ziel = rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel;
    const d = ws.dateien.get(`v${online.version}/${ziel}`) ?? undefined;
    if (d) return Promise.resolve(antwort(d, 200));
    return Promise.resolve(
      antwort(ws.dateien.get(`v${online.version}/404.html`) ?? undefined, 404),
    );
  }) as typeof fetch;
}

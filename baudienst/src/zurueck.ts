/**
 * **Zurückschalten** (W5-3): stellt die `.htaccess` auf die vorherige vorhandene Version (`v<N>` unter der, die gerade online ist).
 * Gleicher Weg wie beim Umschalten: `.htaccess.neu` hochladen, `rename` darüber. Nichts wird gelöscht.
 *
 * Danach steht in der `.htaccess` der Fingerabdruck der alten Version (er steht in deren `.dateien`). Der nächste Lauf vergleicht ihn
 * mit dem lokalen Stand – ist der ein anderer, wird er als neue Version hochgeladen. **Das Zurückschalten hält also nur, bis sich
 * der Bau ändert** (oder bis der Dienst ausgesetzt wird); es ist für den Notfall gedacht, nicht als Dauerzustand.
 */
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pruefDateien } from './hochladen';
import type { SftpPort } from './sftp';
import {
  DATEIEN,
  FREMD_MELDUNG,
  HTACCESS,
  HTACCESS_NEU,
  dateienLesen,
  fremdeEintraege,
  htaccess,
  htaccessLesen,
  versionName,
  versionen,
} from './webspace';

export interface ZurueckUmgebung {
  sftp: SftpPort;
  websiteAdresse: string;
  holen?: typeof fetch;
  zufall?: () => string;
  log?: (text: string) => void;
}

export interface ZurueckErgebnis {
  ergebnis: 'zurueckgeschaltet' | 'abgebrochen';
  version: number | null;
  meldung: string;
}

export async function zurueckschalten(u: ZurueckUmgebung): Promise<ZurueckErgebnis> {
  const holenHttp = u.holen ?? fetch;
  const log = u.log ?? (() => undefined);
  const abbruch = (meldung: string): ZurueckErgebnis => ({
    ergebnis: 'abgebrochen',
    version: null,
    meldung,
  });
  const status = async (pfad: string): Promise<number | null> => {
    try {
      const res = await holenHttp(`${u.websiteAdresse}${pfad}`, {
        redirect: 'manual',
        headers: { 'cache-control': 'no-cache' },
        signal: AbortSignal.timeout(30_000),
      });
      return res.status;
    } catch {
      return null;
    }
  };
  /** Die Länge der Antwort bei Status 200, sonst `null`. */
  const laengeVon = async (pfad: string): Promise<number | null> => {
    try {
      const res = await holenHttp(`${u.websiteAdresse}${pfad}`, {
        redirect: 'manual',
        headers: { 'cache-control': 'no-cache' },
        signal: AbortSignal.timeout(30_000),
      });
      return res.status === 200 ? (await res.arrayBuffer()).byteLength : null;
    } catch {
      return null;
    }
  };
  let tmp: string | null = null;
  const schalten = async (text: string): Promise<void> => {
    tmp ??= await mkdtemp(join(tmpdir(), 'baudienst-'));
    await writeFile(join(tmp, HTACCESS_NEU), text);
    await u.sftp.ausfuehren(
      [`put ${HTACCESS_NEU} ${HTACCESS_NEU}`, `rename ${HTACCESS_NEU} ${HTACCESS}`],
      { lokalerOrdner: tmp },
    );
  };

  try {
    const wurzel = await u.sftp.liste('.');
    const fremd = fremdeEintraege(wurzel);
    if (fremd.length > 0)
      return abbruch(
        `${FREMD_MELDUNG}: ${fremd.slice(0, 5).join(', ')}${fremd.length > 5 ? ' …' : ''}.`,
      );
    if (!wurzel.some((e) => e.name === HTACCESS && !e.ordner))
      return abbruch(
        'Auf dem Webspace ist keine .htaccess – es ist nichts online, das zurückgeschaltet werden könnte.',
      );
    const alt = await u.sftp.holen(HTACCESS);
    const online = htaccessLesen(alt.toString('utf8'));
    if (!online)
      return abbruch(
        'Die .htaccess auf dem Webspace stammt nicht vom Bau-Dienst – nichts geändert.',
      );

    const davor = versionen(wurzel).filter((n) => n < online.version);
    if (davor.length === 0)
      return abbruch(
        `Unter ${versionName(online.version)} gibt es keine ältere Version – nichts geändert.`,
      );
    const ziel = Math.max(...davor);
    const liste = dateienLesen(
      (await u.sftp.holen(`${versionName(ziel)}/${DATEIEN}`)).toString('utf8'),
    );
    if (!liste)
      return abbruch(`${versionName(ziel)} hat keine lesbare ${DATEIEN} – nichts geändert.`);
    // Die Version muss ganz da sein (kein halber Upload): Prüfdateien per HTTP, Status 200 und die Größe aus der Liste.
    for (const d of liste.dateien.filter((x) => pruefDateien(liste.dateien).includes(x.pfad))) {
      const laenge = await laengeVon(`/${versionName(ziel)}/${d.pfad}`);
      if (laenge !== d.groesse)
        return abbruch(
          `${versionName(ziel)} ist unvollständig oder nicht erreichbar (${d.pfad}) – nichts geändert.`,
        );
    }

    await schalten(htaccess(ziel, liste.fingerabdruck));
    log(`.htaccess zeigt auf ${versionName(ziel)}`);

    const unbekannt = `gibt-es-nicht-${(u.zufall ?? (() => randomBytes(4).toString('hex')))()}`;
    if ((await status('/')) !== 200 || (await status(`/${unbekannt}`)) !== 404) {
      let rest = 'Die vorherige .htaccess wurde zurückgeschrieben.';
      try {
        await schalten(alt.toString('utf8'));
      } catch {
        rest =
          'ACHTUNG: Das Zurückschreiben der .htaccess ist fehlgeschlagen – Webspace bitte prüfen!';
      }
      return abbruch(
        `Nach dem Zurückschalten auf ${versionName(ziel)} stimmt etwas nicht. ${rest}`,
      );
    }
    return {
      ergebnis: 'zurueckgeschaltet',
      version: ziel,
      meldung: `Zurückgeschaltet von ${versionName(online.version)} auf ${versionName(ziel)}. Der nächste Lauf lädt den lokalen Stand wieder hoch, wenn er sich davon unterscheidet.`,
    };
  } catch (e) {
    return abbruch(`${e instanceof Error ? e.message : 'Unerwarteter Fehler'} – nichts geändert.`);
  } finally {
    if (tmp) await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}

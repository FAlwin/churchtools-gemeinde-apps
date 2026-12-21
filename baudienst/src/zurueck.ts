/**
 * **Zurückschalten** (W5-3): stellt die `.htaccess` auf die vorherige vorhandene Version (`v<N>` unter der, die gerade online ist).
 * Gleicher Weg wie beim Umschalten: `.htaccess.neu` hochladen, `rename` darüber. Nichts wird gelöscht.
 *
 * **Angehalten (W5-4b-1):** Danach steht in der `.htaccess` der Fingerabdruck der alten Version – ohne weitere Vorkehrung würde der
 * nächste Takt den lokalen Stand sofort wieder hochladen und das Zurückschalten überschreiben. Darum legt dieser Befehl die Marke
 * `.angehalten` an; mit ihr lädt der Dienst nichts hoch (`hochladen.ts`), bis `npm run weiter` sie löscht.
 *
 * **Reihenfolge: erst die Marke, dann das Umschalten** – nicht umgekehrt. Scheitert etwas nach der Marke, bleibt höchstens
 * „angehalten, aber noch nicht zurückgeschaltet“: unschön, aber sicher (der Dienst fasst nichts an, `weiter` hebt es auf). Andersherum
 * (erst umschalten, dann die Marke) bliebe bei einem Abbruch dazwischen „zurückgeschaltet, aber nicht angehalten“: der nächste Takt
 * überschriebe die Notbremse binnen Minuten – genau der Zustand, den die Marke verhindern soll. Scheitert schon die Marke selbst,
 * ist noch nichts geschaltet.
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
  ANGEHALTEN,
  PRUEF_KOPF,
  dateienLesen,
  fremdeEintraege,
  htaccess,
  htaccessLesen,
  markeText,
  versionName,
  versionen,
} from './webspace';

export interface ZurueckUmgebung {
  sftp: SftpPort;
  websiteAdresse: string;
  holen?: typeof fetch;
  zufall?: () => string;
  jetzt?: () => number;
  /** Der Grund, der in der Marke steht (kurz, nichts Geheimes). */
  grund?: string;
  log?: (text: string) => void;
  /** Vor dem ersten Schreiben (W5-4d-1): die Lauf-Sperre prüfen und erneuern. Wirft = nichts ändern (vorübergehend). */
  vorUmschalten?: () => Promise<void>;
  /** `BAUDIENST_FREIE_ORDNER`: geduldete fremde Ordner in der Wurzel (nie angefasst). */
  freieOrdner?: readonly string[];
}

export interface ZurueckErgebnis {
  ergebnis: 'zurueckgeschaltet' | 'abgebrochen';
  version: number | null;
  meldung: string;
  /**
   * Nur bei `abgebrochen` (W5-4b-2, für den Knopf): `true` = **endgültig** – ein neuer Versuch ändert nichts (fremde Dateien, keine
   * `.htaccess`, keine ältere Version …) oder ist nicht mehr möglich (die Marke liegt schon, ein zweites Zurückschalten ginge noch
   * eine Version weiter zurück). `false`/fehlt = **vorübergehend** (Netz, SFTP, HTTP-Prüfung vor dem ersten Schreiben): wiederholen.
   */
  endgueltig?: boolean;
}

export async function zurueckschalten(u: ZurueckUmgebung): Promise<ZurueckErgebnis> {
  const holenHttp = u.holen ?? fetch;
  const log = u.log ?? (() => undefined);
  let markeGelegt = false;
  const abbruch = (meldung: string, endgueltig = false): ZurueckErgebnis => ({
    ergebnis: 'abgebrochen',
    version: null,
    // Nach der Marke gibt es keinen zweiten Versuch (er sähe „schon angehalten“): Der Zustand ist sicher, der Rest Handarbeit.
    endgueltig: endgueltig || markeGelegt,
    meldung: markeGelegt
      ? `${meldung} Die Marke ${ANGEHALTEN} bleibt: Der Dienst lädt nichts hoch, bis „npm run weiter“ sie löscht.`
      : meldung,
  });
  const status = async (pfad: string): Promise<number | null> => {
    try {
      const res = await holenHttp(`${u.websiteAdresse}${pfad}`, {
        redirect: 'manual',
        headers: { 'cache-control': 'no-cache', [PRUEF_KOPF]: '1' },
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
        headers: { 'cache-control': 'no-cache', [PRUEF_KOPF]: '1' },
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
    const fremd = fremdeEintraege(wurzel, u.freieOrdner);
    if (fremd.length > 0)
      return abbruch(
        `${FREMD_MELDUNG}: ${fremd.slice(0, 5).join(', ')}${fremd.length > 5 ? ' …' : ''}.`,
        true,
      );
    if (!wurzel.some((e) => e.name === HTACCESS && !e.ordner))
      return abbruch(
        'Auf dem Webspace ist keine .htaccess – es ist nichts online, das zurückgeschaltet werden könnte.',
        true,
      );
    const alt = await u.sftp.holen(HTACCESS);
    const online = htaccessLesen(alt.toString('utf8'));
    if (!online)
      return abbruch(
        'Die .htaccess auf dem Webspace stammt nicht vom Bau-Dienst – nichts geändert.',
        true,
      );

    const davor = versionen(wurzel).filter((n) => n < online.version);
    if (davor.length === 0)
      return abbruch(
        `Unter ${versionName(online.version)} gibt es keine ältere Version – nichts geändert.`,
        true,
      );
    const ziel = Math.max(...davor);
    const liste = dateienLesen(
      (await u.sftp.holen(`${versionName(ziel)}/${DATEIEN}`)).toString('utf8'),
    );
    if (!liste)
      return abbruch(`${versionName(ziel)} hat keine lesbare ${DATEIEN} – nichts geändert.`, true);
    // Die Version muss ganz da sein (kein halber Upload): Prüfdateien per HTTP, Status 200 und die Größe aus der Liste.
    for (const d of liste.dateien.filter((x) => pruefDateien(liste.dateien).includes(x.pfad))) {
      const laenge = await laengeVon(`/${versionName(ziel)}/${d.pfad}`);
      if (laenge !== d.groesse)
        return abbruch(
          `${versionName(ziel)} ist unvollständig oder nicht erreichbar (${d.pfad}) – nichts geändert.`,
        );
    }

    // Die Lauf-Sperre muss noch uns gehören (W5-4d-1) – geprüft vor dem ersten Schreiben (Marke), nicht erst vor dem Umschalten.
    if (u.vorUmschalten) await u.vorUmschalten();
    // Die Marke zuerst (Begründung oben). Liegt sie schon da, bleibt ihre Zeit erhalten.
    if (!wurzel.some((e) => e.name === ANGEHALTEN)) {
      tmp ??= await mkdtemp(join(tmpdir(), 'baudienst-'));
      await writeFile(
        join(tmp, ANGEHALTEN),
        markeText((u.jetzt ?? Date.now)(), u.grund ?? 'zurückgeschaltet per Befehl'),
      );
      await u.sftp.ausfuehren([`put ${ANGEHALTEN} ${ANGEHALTEN}`], { lokalerOrdner: tmp });
      markeGelegt = true;
      log(`${ANGEHALTEN} angelegt`);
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
      meldung: `Zurückgeschaltet von ${versionName(online.version)} auf ${versionName(ziel)}. Der Dienst ist angehalten (${ANGEHALTEN}) und lädt nichts hoch – „npm run weiter --workspace=baudienst“ stellt ihn wieder an.`,
    };
  } catch (e) {
    return abbruch(
      `${e instanceof Error ? e.message : 'Unerwarteter Fehler'}${markeGelegt ? '.' : ' – nichts geändert.'}`,
    );
  } finally {
    if (tmp) await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}

/**
 * **Hochladen** (Bauplan Website W5-3): bringt den lokal gebauten Stand (`ZIEL_ORDNER/aktuell/`) auf den Webspace und schaltet erst
 * um, wenn alles da und geprüft ist. Aufbau des Webspace und Begründung der Versionsordner: `webspace.ts`.
 *
 * **Reihenfolge – und warum:**
 * 1. Wurzel des Webspace lesen. **Fremdes** (`fremdeEintraege`) → Abbruch, ohne einen schreibenden Befehl.
 * 1b. **Angehalten** (W5-4b-1): Liegt die Marke `.angehalten` im Wurzelordner, endet der Lauf hier mit `angehalten` – nichts wird
 *    hochgeladen, nichts umgeschaltet, auch keine `.htaccess` erneuert. Der Dienst baut lokal weiter (das ist `lauf.ts`).
 * 2. Was ist online? `.htaccess` holen, Kommentarzeile lesen. Gleicher Fingerabdruck und die Version existiert → „online
 *    unverändert“ – **und** der Text der `.htaccess` ist genau der erwartete (`htaccess(version, fingerabdruck)`); weicht er ab
 *    (neue Regeln in einer neuen Fassung des Dienstes), wird nur die `.htaccess` neu umgeschaltet (Schritte 6–7, keine neue Version).
 *    Eine `.htaccess` ohne unsere Zeile gehört jemand anderem → Abbruch.
 * 3. Neue Version = größte vorhandene + 1.
 * 4. `v<neu>/` hochladen – die Dateiliste `.dateien` zuerst (so lässt sich auch ein abgebrochener Upload später gezielt löschen).
 * 5. **Prüfen vor dem Umschalten** (ein Erfolgssignal ist kein Beleg): Wichtige Dateien per HTTP direkt aus `/v<neu>/…` holen, Status
 *    200 UND byte-gleich. Sonst `v<neu>` löschen – die alte Version bleibt online.
 * 5b. **Lauf-Sperre erneuern** (W5-4d-1, `vorUmschalten`): Gehört die Sperre nicht mehr diesem Lauf (oder lässt es sich nicht prüfen), wird
 *    nicht umgeschaltet – Abbruch, `v<neu>` wird wie bei jedem Abbruch vor dem Umschalten gelöscht.
 * 6. Umschalten: `.htaccess.neu` hochladen, `rename` über `.htaccess` (atomar). Scheitert der Befehl, wird NACHGESEHEN, welche
 *    Version jetzt eingetragen ist – ein Zeitüberschreitung kann auch heißen „hat geklappt“.
 * 7. Nachprüfen: `/` liefert die neue Startseite, eine unbekannte Adresse 404. Sonst die alte `.htaccess` zurück.
 * 8. Aufräumen: ältere Versionen weg, nur die neue, die online gewesene und die direkt vorherige bleiben. Gelöscht wird nur nach der
 *    `.dateien` der Version (kein rekursives `rm` auf dem Webspace); stimmt etwas nicht, bleibt sie liegen (Hinweis). Ein Fehler hier
 *    macht den Lauf nicht kaputt.
 */
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STAND_DATEI } from './ziel';
import { ZEIT_HOCHLADEN_MS, type SftpPort } from './sftp';
import {
  DATEIEN,
  FREMD_MELDUNG,
  HTACCESS,
  HTACCESS_NEU,
  ANGEHALTEN,
  PRUEF_KOPF,
  dateienLesen,
  dateienListe,
  fremdeEintraege,
  htaccess,
  htaccessLesen,
  markeLesen,
  naechsteVersion,
  ordnerVon,
  sicherPfad,
  versionName,
  versionen,
  type Eintrag,
} from './webspace';

/** Zeitgrenze je Prüfabruf. */
export const PRUEF_ZEIT_MS = 30_000;

export type HochladenArt = 'hochgeladen' | 'online-unveraendert' | 'abgebrochen' | 'angehalten';
export interface HochladenErgebnis {
  ergebnis: HochladenArt;
  /** Die neue (bzw. bei „unverändert“ die aktuelle) Versionsnummer; `null`, wenn es keine gibt. */
  version: number | null;
  meldung: string;
  hinweise: string[];
  dauerMs: number;
  /** Nur bei `angehalten`: die Zeit aus der Marke (ISO), falls lesbar. */
  angehaltenSeit?: string;
}

export interface HochladenUmgebung {
  sftp: SftpPort;
  /** Lokaler Ordner mit dem Stand (`ZIEL_ORDNER/aktuell`). */
  aktuellOrdner: string;
  /** Fingerabdruck dieses Stands (aus dem Bau). */
  fingerabdruck: string;
  /** `https://neu.ecg-donrath.de`, ohne Schrägstrich am Ende. */
  websiteAdresse: string;
  holen?: typeof fetch;
  /** Für die Adresse, die es nicht gibt (Standard: Zufall). */
  zufall?: () => string;
  jetzt?: () => number;
  log?: (text: string) => void;
  /** Direkt vor dem Umschalten (W5-4d-1): die Lauf-Sperre prüfen und erneuern (`GehalteneSperre.erneuern`). Wirft = nicht umschalten. */
  vorUmschalten?: () => Promise<void>;
  /** `BAUDIENST_FREIE_ORDNER`: geduldete fremde Ordner in der Wurzel (nie angefasst). */
  freieOrdner?: readonly string[];
}

interface LokaleDatei {
  pfad: string;
  groesse: number;
}

/** Eine Meldung, die den Lauf beendet. */
class Abbruch extends Error {}

/** Alle Dateien unter `ordner` (relativ, `/`-getrennt, sortiert). Nur Dateien und Ordner – alles andere (Symlink …) bricht ab. */
export async function lokaleDateien(ordner: string, vorne = ''): Promise<LokaleDatei[]> {
  const aus: LokaleDatei[] = [];
  for (const e of await readdir(join(ordner, vorne), { withFileTypes: true })) {
    const pfad = vorne ? `${vorne}/${e.name}` : e.name;
    if (e.isDirectory()) aus.push(...(await lokaleDateien(ordner, pfad)));
    else if (e.isFile()) {
      const inhalt = await readFile(join(ordner, pfad));
      aus.push({ pfad, groesse: inhalt.length });
    } else
      throw new Abbruch(`Im Bau liegt etwas, das keine Datei ist: ${pfad} – nichts geschrieben.`);
  }
  return aus.sort((a, b) => (a.pfad < b.pfad ? -1 : a.pfad > b.pfad ? 1 : 0));
}

/** Die Dateien, die vor dem Umschalten per HTTP geprüft werden: Startseite, Stylesheet, Skript, eine Schrift, ein Bild (je falls da). */
export function pruefDateien(dateien: readonly LokaleDatei[]): string[] {
  const erste = (f: (p: string) => boolean): string[] => {
    const d = dateien.find((x) => f(x.pfad));
    return d ? [d.pfad] : [];
  };
  return [
    'index.html',
    ...erste((p) => /^assets\/.+\.css$/.test(p)),
    ...erste((p) => /^assets\/.+\.js$/.test(p)),
    ...erste((p) => /^schriften\/.+\.woff2$/.test(p)),
    ...erste((p) => p.startsWith('bilder/')),
  ];
}

/** Die Befehle, die eine Version anhand ihrer Dateiliste löschen: erst die Dateien, dann die Ordner von innen nach außen. */
export function loeschBefehle(version: number, pfade: readonly string[]): string[] {
  const v = versionName(version);
  return [
    ...pfade.map((p) => `-rm ${v}/${p}`),
    `-rm ${v}/${DATEIEN}`,
    ...[...ordnerVon(pfade)].reverse().map((o) => `-rmdir ${v}/${o}`),
    `-rmdir ${v}`,
  ];
}

export async function hochladen(u: HochladenUmgebung): Promise<HochladenErgebnis> {
  const jetzt = u.jetzt ?? Date.now;
  const log = u.log ?? (() => undefined);
  const holenHttp = u.holen ?? fetch;
  const start = jetzt();
  const hinweise: string[] = [];
  const fertig = (
    ergebnis: HochladenArt,
    version: number | null,
    meldung: string,
  ): HochladenErgebnis => ({ ergebnis, version, meldung, hinweise, dauerMs: jetzt() - start });

  let tmp: string | null = null;
  /** Die Version, die dieser Lauf angelegt hat – und ob sie gelöscht werden darf (nicht, solange unklar ist, ob sie online ist). */
  let angelegt: { version: number; pfade: string[] } | null = null;
  let loeschenErlaubt = true;

  const textHochladen = async (name: string, inhalt: string): Promise<string> => {
    tmp ??= await mkdtemp(join(tmpdir(), 'baudienst-'));
    await writeFile(join(tmp, name), inhalt);
    return tmp;
  };

  const abrufen = async (adresse: string): Promise<Response | null> => {
    try {
      return await holenHttp(adresse, {
        redirect: 'manual',
        // Der Kopf öffnet `/v<N>/…` für den Dienst (sonst 404 für Besucher, siehe `htaccess`).
        headers: { 'cache-control': 'no-cache', [PRUEF_KOPF]: '1' },
        signal: AbortSignal.timeout(PRUEF_ZEIT_MS),
      });
    } catch {
      return null;
    }
  };
  /** Die Datei unter `adresse` ist byte-gleich mit `lokal`? Liefert die Abweichung als Text oder `null`. */
  const vergleichen = async (
    adresse: string,
    lokal: Buffer,
    name: string,
  ): Promise<string | null> => {
    const res = await abrufen(adresse);
    if (!res) return `${name}: nicht erreichbar`;
    if (res.status !== 200) return `${name}: HTTP ${res.status}`;
    const daten = Buffer.from(await res.arrayBuffer());
    return daten.equals(lokal) ? null : `${name}: Inhalt weicht ab`;
  };

  /** Eine Version anhand der Liste im Speicher oder auf dem Webspace löschen; Reste werden gemeldet, nie erzwungen. */
  const versionLoeschen = async (version: number, pfade: readonly string[]): Promise<boolean> => {
    await u.sftp.ausfuehren(loeschBefehle(version, pfade), { zeitMs: ZEIT_HOCHLADEN_MS });
    const rest = await u.sftp.liste('.');
    return !rest.some((e) => e.name === versionName(version));
  };

  const aufraeumen = async (
    neu: number,
    alt: number | null,
    vorhanden: number[],
  ): Promise<void> => {
    const davor = vorhanden.filter((n) => n < neu);
    const direkt = davor.length ? Math.max(...davor) : null;
    for (const n of davor) {
      if (n === direkt || n === alt) continue;
      const v = versionName(n);
      let inhalt: ReturnType<typeof dateienLesen> = null;
      try {
        inhalt = dateienLesen((await u.sftp.holen(`${v}/${DATEIEN}`)).toString('utf8'));
      } catch {
        inhalt = null;
      }
      if (!inhalt) {
        hinweise.push(`${v} hat keine lesbare ${DATEIEN} und bleibt liegen (von Hand löschen).`);
        continue;
      }
      try {
        if (
          await versionLoeschen(
            n,
            inhalt.dateien.map((d) => d.pfad),
          )
        )
          log(`${v} gelöscht`);
        else
          hinweise.push(
            `${v} war nach dem Löschen nicht ganz leer und bleibt liegen (von Hand prüfen).`,
          );
      } catch (e) {
        hinweise.push(
          `${v} konnte nicht gelöscht werden: ${e instanceof Error ? e.message : 'unbekannt'}`,
        );
      }
    }
  };

  try {
    // 0. Lokales: ein Stand, nur sichere Namen – bevor irgendetwas die Leitung berührt.
    const dateien = await lokaleDateien(u.aktuellOrdner);
    if (!dateien.some((d) => d.pfad === 'index.html'))
      throw new Abbruch('Im Bau fehlt die index.html – nichts hochgeladen.');
    for (const d of dateien) {
      sicherPfad(d.pfad);
      if (d.pfad === DATEIEN || d.pfad.endsWith(`/${DATEIEN}`) || d.pfad === STAND_DATEI)
        throw new Abbruch(`Im Bau liegt eine reservierte Datei (${d.pfad}) – nichts hochgeladen.`);
    }

    // 1. Wurzel lesen, Fremdes.
    const wurzel: Eintrag[] = await u.sftp.liste('.');
    const fremd = fremdeEintraege(wurzel, u.freieOrdner);
    if (fremd.length > 0)
      throw new Abbruch(
        `${FREMD_MELDUNG}: ${fremd.slice(0, 5).join(', ')}${fremd.length > 5 ? ' …' : ''}.`,
      );
    log('Webspace gelesen, nichts Fremdes darauf');

    // 1b. Angehalten? Allein die Datei zählt; ein Lesefehler beim Inhalt hebt das Anhalten nie auf.
    if (wurzel.some((e) => e.name === ANGEHALTEN)) {
      let seit: string | undefined;
      try {
        seit = markeLesen((await u.sftp.holen(ANGEHALTEN)).toString('utf8'))?.seit;
      } catch {
        seit = undefined;
      }
      return {
        ...fertig('angehalten', null, 'Online-Stellen ist angehalten – nichts hochgeladen.'),
        ...(seit ? { angehaltenSeit: seit } : {}),
      };
    }

    // 2. Was ist online?
    let alteHtaccess: Buffer | null = null;
    let online: ReturnType<typeof htaccessLesen> = null;
    if (wurzel.some((e) => e.name === HTACCESS)) {
      alteHtaccess = await u.sftp.holen(HTACCESS);
      online = htaccessLesen(alteHtaccess.toString('utf8'));
      if (!online)
        throw new Abbruch(
          'Auf dem Webspace liegt eine .htaccess, die nicht vom Bau-Dienst stammt – nichts geschrieben.',
        );
    }
    const vorhanden = versionen(wurzel);
    // Die Version ist online und aktuell. Stimmt auch der TEXT der `.htaccess`? Sonst (neue Regeln) nur sie erneuern.
    const erneuern =
      online !== null &&
      online.fingerabdruck === u.fingerabdruck &&
      vorhanden.includes(online.version) &&
      alteHtaccess?.toString('utf8') !== htaccess(online.version, online.fingerabdruck);
    if (
      online &&
      online.fingerabdruck === u.fingerabdruck &&
      vorhanden.includes(online.version) &&
      !erneuern
    )
      return fertig(
        'online-unveraendert',
        online.version,
        `Online unverändert (${versionName(online.version)}) – nichts hochgeladen.`,
      );

    // 3. Neue Version – oder bei „erneuern“ die schon online stehende.
    const neu = erneuern && online ? online.version : naechsteVersion(vorhanden);
    const v = versionName(neu);
    const pfade = dateien.map((d) => d.pfad);

    if (!erneuern) {
      // 4. Hochladen. `.dateien` zuerst.
      // `mkdir` allein, und `angelegt` erst danach: Scheitert es (weil der Ordner doch schon da ist), ist er nicht unserer – dann darf
      // das Aufräumen ihn auch nicht löschen (am echten Server gesehen: eine falsch gelesene Liste hätte sonst die ONLINE-Version gelöscht).
      await u.sftp.ausfuehren([`mkdir ${v}`]);
      angelegt = { version: neu, pfade };
      const liste = dateienListe(u.fingerabdruck, dateien);
      const textOrdner = await textHochladen(DATEIEN, liste);
      await u.sftp.ausfuehren([`put ${DATEIEN} ${v}/${DATEIEN}`], { lokalerOrdner: textOrdner });
      await u.sftp.ausfuehren(
        [
          ...ordnerVon(pfade).map((o) => `mkdir ${v}/${o}`),
          ...pfade.map((p) => `put ${p} ${v}/${p}`),
        ],
        { lokalerOrdner: u.aktuellOrdner, zeitMs: ZEIT_HOCHLADEN_MS },
      );
      log(`${v}: ${dateien.length} Dateien hochgeladen`);

      // 5. Prüfen, bevor umgeschaltet wird.
      for (const p of pruefDateien(dateien)) {
        const abweichung = await vergleichen(
          `${u.websiteAdresse}/${v}/${p}`,
          await readFile(join(u.aktuellOrdner, p)),
          p,
        );
        if (abweichung)
          throw new Abbruch(
            `Prüfung von ${v} fehlgeschlagen (${abweichung}) – nicht umgeschaltet, die bisherige Version bleibt.`,
          );
      }
      log(`${v}: Prüfabrufe bestanden`);
    }

    // 5b. Die Lauf-Sperre muss noch diesem Lauf gehören – sonst nicht umschalten (`v<neu>` wird im Abbruch gelöscht).
    if (u.vorUmschalten) {
      try {
        await u.vorUmschalten();
      } catch (e) {
        throw new Abbruch(
          `${e instanceof Error ? e.message : 'Sperre nicht prüfbar'} – nicht umgeschaltet, die bisherige Version bleibt.`,
        );
      }
    }

    // 6. Umschalten. Ab hier ist unklar, was online ist, bis nachgesehen wurde.
    loeschenErlaubt = false;
    const schaltOrdner = await textHochladen(HTACCESS_NEU, htaccess(neu, u.fingerabdruck));
    let schaltFehler: unknown = null;
    try {
      await u.sftp.ausfuehren(
        [`put ${HTACCESS_NEU} ${HTACCESS_NEU}`, `rename ${HTACCESS_NEU} ${HTACCESS}`],
        {
          lokalerOrdner: schaltOrdner,
        },
      );
    } catch (e) {
      schaltFehler = e;
    }
    if (schaltFehler) {
      // Der Befehl kann trotz Fehler gewirkt haben (Zeitüberschreitung) – nachsehen, nicht raten.
      let eingetragen: number | null | 'unbekannt' = 'unbekannt';
      try {
        const text = (await u.sftp.holen(HTACCESS)).toString('utf8');
        // Beim Erneuern steht die Version schon vorher drin – dort entscheidet der Text, nicht die Nummer.
        eingetragen =
          erneuern && text !== htaccess(neu, u.fingerabdruck)
            ? null
            : (htaccessLesen(text)?.version ?? null);
      } catch {
        eingetragen = 'unbekannt';
      }
      if (eingetragen === 'unbekannt')
        throw new Abbruch(
          `Umschalten auf ${v} fehlgeschlagen und der Stand auf dem Webspace ist unklar – ${v} bleibt liegen, bitte nachsehen.`,
        );
      if (eingetragen !== neu) {
        loeschenErlaubt = true;
        await u.sftp.ausfuehren([`-rm ${HTACCESS_NEU}`]).catch(() => undefined);
        throw new Abbruch(`Umschalten auf ${v} fehlgeschlagen – die bisherige Version bleibt.`);
      }
      hinweise.push('Der Umschaltbefehl meldete einen Fehler, hat aber gewirkt.');
    }
    log(`.htaccess zeigt auf ${v}`);

    // 7. Nachprüfen.
    const lokalIndex = await readFile(join(u.aktuellOrdner, 'index.html'));
    const unbekannt = `gibt-es-nicht-${(u.zufall ?? (() => randomBytes(4).toString('hex')))()}`;
    let nachFehler = await vergleichen(`${u.websiteAdresse}/`, lokalIndex, 'Startseite');
    if (!nachFehler) {
      const res = await abrufen(`${u.websiteAdresse}/${unbekannt}`);
      if (!res) nachFehler = 'unbekannte Adresse: nicht erreichbar';
      else if (res.status !== 404) nachFehler = `unbekannte Adresse: HTTP ${res.status} statt 404`;
    }
    if (nachFehler) {
      let zurueck = 'Die alte .htaccess wurde zurückgeschrieben.';
      try {
        if (alteHtaccess) {
          const ordner = await textHochladen(HTACCESS_NEU, alteHtaccess.toString('utf8'));
          await u.sftp.ausfuehren(
            [`put ${HTACCESS_NEU} ${HTACCESS_NEU}`, `rename ${HTACCESS_NEU} ${HTACCESS}`],
            { lokalerOrdner: ordner },
          );
        } else await u.sftp.ausfuehren([`rm ${HTACCESS}`]);
        loeschenErlaubt = true;
      } catch {
        zurueck =
          'ACHTUNG: Das Zurückschreiben der alten .htaccess ist fehlgeschlagen – Webspace bitte prüfen!';
      }
      throw new Abbruch(`Nach dem Umschalten stimmt etwas nicht (${nachFehler}). ${zurueck}`);
    }
    loeschenErlaubt = false;
    angelegt = null; // Ab jetzt ist `v<neu>` die Website – nie mehr aufräumen.
    log('Nachprüfung bestanden');

    if (erneuern) return fertig('hochgeladen', neu, `Regeln der .htaccess erneuert (${v}).`);

    // 8. Aufräumen (Fehler hier sind nur Hinweise).
    try {
      await aufraeumen(neu, online?.version ?? null, vorhanden);
    } catch (e) {
      hinweise.push(
        `Aufräumen alter Versionen fehlgeschlagen: ${e instanceof Error ? e.message : 'unbekannt'}`,
      );
    }
    return fertig('hochgeladen', neu, `Hochgeladen: ${v} (${dateien.length} Dateien) ist online.`);
  } catch (e) {
    const text =
      e instanceof Abbruch
        ? e.message
        : `${e instanceof Error ? e.message : 'Unerwarteter Fehler'} – die bisherige Version bleibt.`;
    if (angelegt && loeschenErlaubt) {
      const a = angelegt;
      try {
        if (!(await versionLoeschen(a.version, a.pfade)))
          hinweise.push(
            `${versionName(a.version)} konnte nicht ganz gelöscht werden und bleibt liegen.`,
          );
      } catch {
        hinweise.push(`${versionName(a.version)} konnte nicht gelöscht werden und bleibt liegen.`);
      }
    }
    return fertig('abgebrochen', null, text);
  } finally {
    if (tmp) await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}

/**
 * **Die Lauf-Sperre auf dem Webspace** (Bauplan Website W5-4d-1): Es schreibt immer nur **einer** – der Dienst im Takt (NAS), ein
 * Einzellauf (`npm run lokal`) oder ein Befehl vom Mac (`npm run zurueck`/`weiter`). Ohne Sperre könnte ein `zurueck` einen laufenden
 * NAS-Lauf überholen (die Marke `.angehalten` wird nur zu Beginn des Hochladens gelesen, umgeschaltet wird später), und zwei Takte
 * würden sich Versionsnummern streitig machen. Reine Logik über `SftpPort`; Uhr, Zufall und Prozess-Startzeit kommen von außen.
 *
 * **Die Sperre** ist der Ordner `.baudienst-sperre/` im Wurzelordner (`mkdir` gelingt nur einem – gemessen: ein zweites `mkdir`
 * endet mit dem allgemeinen „Failure“, das NICHT „schon da“ sagt). Darin `wer`, EINE Zeile (`werText`): Kennung, Zeit (Nehmen bzw.
 * letzte Erneuerung), Startzeit des Prozesses, Art (`takt` | `einzel` | `befehl`), ein Zufallswert (macht den Halter eindeutig).
 *
 * **Nehmen** (`sperreNehmen`):
 * 1. **Erst lesen, dann schreiben:** `liste('.')` und `fremdeEintraege` – Fremdes → Abbruch ohne einen einzigen schreibenden Befehl
 *    (W5-0: ein falscher Zugang landete in einer Live-WordPress-Seite).
 * 2. EIN Batch: `mkdir .baudienst-sperre`, `put wer …`, dazu `-get .baudienst-schreiber` (falls da). `sftp` bricht beim ersten Fehler
 *    ab – scheitert `mkdir`, läuft das `put` nicht.
 * 3. **Scheitert der Batch: nachsehen, nicht raten.** Ordner nicht da → vorübergehender Fehler (wirft), **nicht** belegt. Ordner da →
 *    `wer` holen: unser Zufallswert (eine Zeitüberschreitung kann trotzdem gewirkt haben) → gehalten. Sonst:
 *    - `wer` älter als 30 Minuten → **verwaist**: übernehmen (eigenes `wer` darüber, zurücklesen, Zufallswert vergleichen) + Hinweis;
 *    - **eigener toter Vorgänger** (`toterVorgaenger`): nur mit ausdrücklicher Kennung (`BAUDIENST_NAME`, NAS: `nas`), nur ein Takt,
 *      nur über einen Takt derselben Kennung mit ÄLTERER Prozess-Startzeit → sofort übernehmen. Nie beim Rechnernamen als Vorgabe (zwei
 *      Fenster auf dem Mac hätten dieselbe Kennung – der jüngere hielte den älteren für tot, und beide liefen), nie für Befehle/Einzelläufe;
 *    - `wer` fehlt oder ist unlesbar → **belegt** („unbekannt“): weder sofort übernehmen noch für immer gesperrt – ein Takt merkt sich
 *      im Speicher (`SperrGedaechtnis`), seit wann er das sieht, und übernimmt nach 30 Minuten; ein Einzellauf/Befehl meldet belegt;
 *    - sonst → **belegt** mit der Kennung des Halters.
 *
 * **Erneuern** (`erneuern`, direkt vor dem Umschalten): `wer` lesen, Besitz prüfen, Zeit erneuern. Gehört sie nicht mehr uns (oder lässt
 * es sich nicht prüfen) → wirft; der Aufrufer schaltet dann nicht um.
 *
 * **Freigeben** (`freigeben`, am Ende – auch nach Fehlern): nur, wenn sie uns noch gehört. Wurde der Besitz in den letzten 25 Minuten
 * (eigene Uhr) geprüft, entfällt das Lesen (vor 30 Minuten kann niemand rechtmäßig übernehmen). Eine fremde Sperre wird nie gelöscht.
 * Ein Fehler beim Freigeben ist ein Hinweis, kein Abbruch (nach 30 Minuten wäre sie verwaist). Wirft nie.
 *
 * **Zweiter Schreiber:** Die bleibende Datei `.baudienst-schreiber` (eine Zeile `<Kennung> <ISO-Zeit>` je Kennung, älter als 24 Stunden
 * fällt weg) schreibt jeder Dienst-Lauf (`takt`/`einzel`) beim Freigeben im selben Batch – **nie** die Befehle vom Mac (`mac-befehl`), sonst
 * verwischten sie den Nachweis. Steht dort eine andere Kennung (nicht die eigene, nicht `mac-befehl`) binnen einer Stunde, meldet der Lauf
 * „Ein zweiter Bau-Dienst (<Kennung>) schreibt auf diesen Webspace.“ (`zweiterSchreiber`). Wurde die Datei nicht sicher gelesen, wird sie
 * in diesem Lauf nicht geschrieben – sonst löschte ein Lesefehler genau den Eintrag des anderen.
 *
 * **Verbindungen** (je ~1 s und eine Anmeldung): im Normalfall 3 – Liste, Nehmen-Batch, Freigabe-Batch. Erneuern kostet 2 mehr, aber nur,
 * wenn wirklich umgeschaltet wird.
 */
import { randomBytes } from 'node:crypto';
import { zweiterSchreiberText } from '@shared/website/bauStatus';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SftpPort } from './sftp';
import {
  FREMD_MELDUNG,
  SCHREIBER,
  SPERRE,
  SPERRE_WER,
  fremdeEintraege,
  type Eintrag,
} from './webspace';

/** Eine Sperre, deren `wer`-Zeit älter ist, gilt als verwaist und darf übernommen werden. */
export const VERWAIST_MS = 30 * 60_000;
/** So lange gilt eine Besitzprüfung beim Freigeben noch (eigene Uhr) – mit Abstand unter `VERWAIST_MS`. */
export const BESITZ_GILT_MS = 25 * 60_000;
/** Ein anderer Dienst, der binnen dieser Zeit geschrieben hat, ist ein „zweiter Schreiber“. */
export const ZWEITER_MS = 3_600_000;
/** Einträge in `.baudienst-schreiber`, die älter sind, fallen weg. */
export const SCHREIBER_HALTEN_MS = 24 * 3_600_000;
/** Die Kennung der Befehle vom Mac (`npm run zurueck`/`weiter`) – für `BAUDIENST_NAME` reserviert. */
export const MAC_BEFEHL = 'mac-befehl';
/** So sehen Kennungen aus (dieselbe Regel wie `BAUDIENST_NAME` und das Schema im Status). */
export const KENNUNG = /^[A-Za-z0-9._-]{1,63}$/;
/** Steht in der Meldung, wenn `wer` fehlt oder unlesbar ist. */
export const UNBEKANNT = 'unbekannt';

export type HalterArt = 'takt' | 'einzel' | 'befehl';

/** Wer die Sperre hält (Inhalt von `wer`). Zeiten als ISO-Text. */
export interface Halter {
  kennung: string;
  zeit: string;
  start: string;
  art: HalterArt;
  zufall: string;
}

const ISO = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z`;
const ZUFALL = /^[0-9a-f]{8,64}$/;
const WER_ZEILE = new RegExp(
  String.raw`^([A-Za-z0-9._-]{1,63}) (${ISO}) (${ISO}) (takt|einzel|befehl) ([0-9a-f]{8,64})$`,
);
const SCHREIBER_ZEILE = new RegExp(String.raw`^([A-Za-z0-9._-]{1,63}) (${ISO})$`);

/** Der Inhalt von `wer`: eine Zeile, nur sichere Zeichen. Wirft bei unzulässigen Angaben (nie schreiben, was sich nicht lesen ließe). */
export function werText(h: Halter): string {
  const text = `${h.kennung} ${h.zeit} ${h.start} ${h.art} ${h.zufall}`;
  if (!WER_ZEILE.test(text)) throw new Error('Unzulässige Angaben für die Lauf-Sperre.');
  return text + '\n';
}

/** Gegenstück zu `werText` – tolerant: alles Unlesbare (auch eine fremde Kennung mit unsicheren Zeichen) ergibt `null`. */
export function werLesen(text: string): Halter | null {
  const m = WER_ZEILE.exec((text.split(/\r?\n/)[0] ?? '').trim());
  if (!m || Number.isNaN(Date.parse(m[2])) || Number.isNaN(Date.parse(m[3]))) return null;
  return { kennung: m[1], zeit: m[2], start: m[3], art: m[4] as HalterArt, zufall: m[5] };
}

/** Eine Zeile in `.baudienst-schreiber`. */
export interface SchreiberEintrag {
  kennung: string;
  zeit: string;
}

/** Die Einträge von `.baudienst-schreiber` – unlesbare Zeilen fallen weg, je Kennung der jüngste. */
export function schreiberLesen(text: string): SchreiberEintrag[] {
  const je = new Map<string, SchreiberEintrag>();
  for (const zeile of text.split(/\r?\n/)) {
    const m = SCHREIBER_ZEILE.exec(zeile.trim());
    if (!m || Number.isNaN(Date.parse(m[2]))) continue;
    const alt = je.get(m[1]);
    if (!alt || Date.parse(m[2]) > Date.parse(alt.zeit))
      je.set(m[1], { kennung: m[1], zeit: m[2] });
  }
  return [...je.values()].sort((a, b) => (a.kennung < b.kennung ? -1 : 1));
}

/** Der Text von `.baudienst-schreiber` (nach Kennung sortiert). */
export function schreiberText(eintraege: readonly SchreiberEintrag[]): string {
  return [...eintraege]
    .sort((a, b) => (a.kennung < b.kennung ? -1 : 1))
    .map((e) => `${e.kennung} ${e.zeit}\n`)
    .join('');
}

/** Die eigene Zeile eintragen (`jetzt`), Einträge älter als 24 Stunden fallen weg. */
export function schreiberEintragen(
  alt: readonly SchreiberEintrag[],
  kennung: string,
  jetzt: number,
): SchreiberEintrag[] {
  return [
    ...alt.filter(
      (e) => e.kennung !== kennung && jetzt - Date.parse(e.zeit) <= SCHREIBER_HALTEN_MS,
    ),
    { kennung, zeit: new Date(jetzt).toISOString() },
  ];
}

/** Ein anderer Dienst (nicht die eigene Kennung, nie `mac-befehl`), der binnen einer Stunde geschrieben hat – der jüngste. */
export function zweiterSchreiber(
  eintraege: readonly SchreiberEintrag[],
  eigene: string,
  jetzt: number,
): SchreiberEintrag | null {
  let bester: SchreiberEintrag | null = null;
  for (const e of eintraege) {
    if (e.kennung === eigene || e.kennung === MAC_BEFEHL) continue;
    if (jetzt - Date.parse(e.zeit) > ZWEITER_MS) continue;
    if (!bester || Date.parse(e.zeit) > Date.parse(bester.zeit)) bester = e;
  }
  return bester;
}

/**
 * Die Kennung des Dienstes: `BAUDIENST_NAME` (ausdrücklich) oder der Rechnername, auf sichere Zeichen gekürzt (Vorgabe – dann nie
 * „toter Vorgänger“, siehe Kopf).
 */
export function kennungAus(
  name: string | null,
  rechner: string,
): { kennung: string; ausdruecklich: boolean } {
  if (name) return { kennung: name, ausdruecklich: true };
  const k = rechner.replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 63);
  return { kennung: k === '' || k === MAC_BEFEHL ? 'rechner' : k, ausdruecklich: false };
}

/** Wer nimmt die Sperre. */
export interface Ich {
  kennung: string;
  /** Die Kennung stammt aus `BAUDIENST_NAME` (nicht der Rechnername als Vorgabe). */
  ausdruecklich: boolean;
  art: HalterArt;
  /** Startzeit des Prozesses (ms), einmal beim Start gemerkt. */
  prozessStart: number;
}

/** Was ein Takt-Prozess sich zwischen den Läufen merkt (einmal je Prozess). */
export interface SperrGedaechtnis {
  /** Seit wann (ms) eine Sperre ohne lesbares `wer` gesehen wird. */
  unbekanntSeit?: number;
}

export interface SperreUmgebung {
  sftp: SftpPort;
  ich: Ich;
  /** Nur für den Takt: Speicher für „`wer` fehlt seit …“. */
  gedaechtnis?: SperrGedaechtnis;
  jetzt?: () => number;
  zufall?: () => string;
  /** `BAUDIENST_FREIE_ORDNER`: geduldete fremde Ordner in der Wurzel (nie angefasst). */
  freieOrdner?: readonly string[];
}

/** Eine gehaltene Sperre. */
export interface GehalteneSperre {
  /** Direkt vor dem Umschalten: Besitz prüfen, Zeit erneuern. Wirft, wenn sie nicht (nachweislich) uns gehört. */
  erneuern: () => Promise<void>;
  /** Am Ende, auch nach Fehlern. Wirft nie; Rückgabe = Hinweise. Ein zweiter Aufruf tut nichts. */
  freigeben: () => Promise<string[]>;
}

export type NehmenErgebnis =
  | {
      art: 'gehalten';
      sperre: GehalteneSperre;
      /** Übernahme einer verwaisten Sperre o. Ä., der zweite Schreiber. */
      hinweise: string[];
      zweiterSchreiber?: SchreiberEintrag;
    }
  | { art: 'belegt'; kennung: string };

/** Darf ein Takt die Sperre seines eigenen beendeten Vorgängers sofort übernehmen? (Regeln im Kopf.) */
export function toterVorgaenger(ich: Ich, halter: Halter): boolean {
  return (
    ich.ausdruecklich &&
    ich.art === 'takt' &&
    ich.kennung !== MAC_BEFEHL &&
    halter.art === 'takt' &&
    halter.kennung === ich.kennung &&
    Date.parse(halter.start) < ich.prozessStart
  );
}

const meldungVon = (e: unknown): string => (e instanceof Error ? e.message : 'unbekannter Fehler');

function fremdPruefen(wurzel: readonly Eintrag[], freieOrdner?: readonly string[]): void {
  const fremd = fremdeEintraege(wurzel, freieOrdner);
  if (fremd.length > 0)
    throw new Error(
      `${FREMD_MELDUNG}: ${fremd.slice(0, 5).join(', ')}${fremd.length > 5 ? ' …' : ''}.`,
    );
}

/** Die Sperre nehmen. Wirft bei Fremdem und bei vorübergehenden Fehlern (dann gibt es keine Sperre). */
export async function sperreNehmen(u: SperreUmgebung): Promise<NehmenErgebnis> {
  const jetzt = u.jetzt ?? Date.now;
  const zufall = (u.zufall ?? (() => randomBytes(8).toString('hex')))();
  if (!ZUFALL.test(zufall)) throw new Error('Unzulässiger Zufallswert für die Lauf-Sperre.');
  const iso = (ms: number): string => new Date(ms).toISOString();
  const mitSchreiber = u.ich.art !== 'befehl';
  const meinWer = (): string =>
    werText({
      kennung: u.ich.kennung,
      zeit: iso(jetzt()),
      start: iso(u.ich.prozessStart),
      art: u.ich.art,
      zufall,
    });
  const merken = u.ich.art === 'takt' ? u.gedaechtnis : undefined;

  const tmp = await mkdtemp(join(tmpdir(), 'baudienst-sperre-'));
  let behalten = false;
  /** `wer` vom Webspace – `null`, wenn es fehlt, unlesbar ist oder sich nicht holen lässt. */
  const werHolen = async (): Promise<Halter | null> => {
    try {
      return werLesen((await u.sftp.holen(SPERRE_WER)).toString('utf8'));
    } catch {
      return null;
    }
  };
  /** Was in `.baudienst-schreiber` stand – `null` = nicht sicher gelesen (dann wird die Datei in diesem Lauf nicht geschrieben). */
  const schreiberNach = async (
    batchOk: boolean,
    da: boolean,
  ): Promise<SchreiberEintrag[] | null> => {
    if (!mitSchreiber || !batchOk) return null;
    if (!da) return [];
    try {
      return schreiberLesen(await readFile(join(tmp, 'schreiber'), 'utf8'));
    } catch {
      return null;
    }
  };

  const gehalten = (
    schreiber: SchreiberEintrag[] | null,
    hinweise: string[],
    geprueftAm: number,
  ): NehmenErgebnis => {
    if (merken) delete merken.unbekanntSeit;
    behalten = true;
    let geprueft = geprueftAm;
    let frei = false;
    const zweiter = schreiber ? zweiterSchreiber(schreiber, u.ich.kennung, jetzt()) : null;
    const sperre: GehalteneSperre = {
      async erneuern() {
        let h: Halter | null;
        try {
          h = werLesen((await u.sftp.holen(SPERRE_WER)).toString('utf8'));
        } catch (e) {
          throw new Error(`Sperre nicht prüfbar (${meldungVon(e)})`);
        }
        if (!h || h.zufall !== zufall)
          throw new Error(`Sperre verloren${h ? ` (sie gehört jetzt ${h.kennung})` : ''}`);
        geprueft = jetzt();
        // Die neue Zeit ist eine Verlängerung, kein Nachweis: Scheitert das Schreiben, gilt die alte Zeit weiter (Besitz ist geprüft).
        try {
          await writeFile(join(tmp, 'wer'), meinWer());
          await u.sftp.ausfuehren([`put wer ${SPERRE_WER}`], { lokalerOrdner: tmp });
        } catch {
          // nichts – siehe oben
        }
      },
      async freigeben() {
        if (frei) return [];
        frei = true;
        try {
          if (jetzt() - geprueft > BESITZ_GILT_MS) {
            let h: Halter | null;
            try {
              h = werLesen((await u.sftp.holen(SPERRE_WER)).toString('utf8'));
            } catch (e) {
              return [
                `Die Lauf-Sperre wurde nicht freigegeben – ihr Besitz ließ sich nicht prüfen (${meldungVon(e)}); nach 30 Minuten gilt sie als verwaist.`,
              ];
            }
            if (!h || h.zufall !== zufall)
              return [
                `Die Lauf-Sperre gehört inzwischen ${h ? h.kennung : 'jemand anderem'} – nicht gelöscht.`,
              ];
          }
          const befehle: string[] = [];
          if (schreiber) {
            await writeFile(
              join(tmp, 'schreiber-neu'),
              schreiberText(schreiberEintragen(schreiber, u.ich.kennung, jetzt())),
            );
            // Tolerant: Ein Fehler hier darf die Freigabe nicht verhindern (sonst sperrte sich der Dienst 30 Minuten selbst).
            befehle.push(`-put schreiber-neu ${SCHREIBER}`);
          }
          befehle.push(`rm ${SPERRE_WER}`, `rmdir ${SPERRE}`);
          await u.sftp.ausfuehren(befehle, { lokalerOrdner: tmp });
          return [];
        } catch (e) {
          return [
            `Die Lauf-Sperre konnte nicht freigegeben werden (${meldungVon(e)}) – nach 30 Minuten gilt sie als verwaist.`,
          ];
        } finally {
          await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
        }
      },
    };
    return {
      art: 'gehalten',
      sperre,
      hinweise: zweiter ? [...hinweise, zweiterSchreiberText(zweiter.kennung)] : hinweise,
      ...(zweiter ? { zweiterSchreiber: zweiter } : {}),
    };
  };

  /** Eine verwaiste Sperre übernehmen: eigenes `wer` darüber, zurücklesen, Zufallswert vergleichen. */
  const uebernehmen = async (schreiberDa: boolean, hinweis: string): Promise<NehmenErgebnis> => {
    await writeFile(join(tmp, 'wer'), meinWer());
    let ok = true;
    try {
      await u.sftp.ausfuehren(
        [
          `put wer ${SPERRE_WER}`,
          ...(mitSchreiber && schreiberDa ? [`-get ${SCHREIBER} schreiber`] : []),
        ],
        { lokalerOrdner: tmp },
      );
    } catch {
      ok = false; // Kann trotzdem gewirkt haben – das Zurücklesen entscheidet.
    }
    const zurueck = await werHolen();
    if (zurueck?.zufall !== zufall)
      return { art: 'belegt', kennung: zurueck?.kennung ?? UNBEKANNT };
    return gehalten(await schreiberNach(ok, schreiberDa), [hinweis], jetzt());
  };

  try {
    // 1. Erst lesen: Fremdes → Abbruch, bevor irgendetwas geschrieben wird.
    const wurzel = await u.sftp.liste('.');
    fremdPruefen(wurzel, u.freieOrdner);
    const schreiberDa = wurzel.some((e) => e.name === SCHREIBER && !e.ordner);

    // 2. Nehmen – ein Batch.
    await writeFile(join(tmp, 'wer'), meinWer());
    let fehler: unknown = null;
    try {
      await u.sftp.ausfuehren(
        [
          `mkdir ${SPERRE}`,
          `put wer ${SPERRE_WER}`,
          ...(mitSchreiber && schreiberDa ? [`-get ${SCHREIBER} schreiber`] : []),
        ],
        { lokalerOrdner: tmp },
      );
    } catch (e) {
      fehler = e;
    }
    if (!fehler) return gehalten(await schreiberNach(true, schreiberDa), [], jetzt());

    // 3. Gescheitert: nachsehen, nicht raten.
    const nachher = await u.sftp.liste('.');
    fremdPruefen(nachher);
    if (!nachher.some((e) => e.name === SPERRE && e.ordner))
      throw new Error(`Die Lauf-Sperre ließ sich nicht nehmen (${meldungVon(fehler)})`);
    const nachherSchreiber = nachher.some((e) => e.name === SCHREIBER && !e.ordner);
    const halter = await werHolen();
    const t = jetzt();
    if (halter?.zufall === zufall) return gehalten(null, [], t); // Hat trotz Fehler gewirkt; die Schreiber-Liste ist unbekannt.

    if (!halter) {
      if (merken) {
        merken.unbekanntSeit ??= t;
        if (t - merken.unbekanntSeit > VERWAIST_MS)
          return await uebernehmen(
            nachherSchreiber,
            `Verwaiste Lauf-Sperre ohne lesbaren Halter übernommen (gesehen seit ${iso(merken.unbekanntSeit)}).`,
          );
      }
      return { art: 'belegt', kennung: UNBEKANNT };
    }
    if (merken) delete merken.unbekanntSeit;
    if (t - Date.parse(halter.zeit) > VERWAIST_MS)
      return await uebernehmen(
        nachherSchreiber,
        `Verwaiste Sperre von ${halter.kennung} (seit ${halter.zeit}) übernommen.`,
      );
    if (toterVorgaenger(u.ich, halter))
      return await uebernehmen(
        nachherSchreiber,
        `Sperre des beendeten Vorgängers (${halter.kennung}, gestartet ${halter.start}) übernommen.`,
      );
    return { art: 'belegt', kennung: halter.kennung };
  } finally {
    if (!behalten) await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Die Zeile, wenn ein Befehl vom Mac auf eine fremde Sperre trifft. */
export const befehlBelegt = (kennung: string): string =>
  `Ein Bau-Dienst (${kennung}) arbeitet gerade – in ein paar Minuten noch einmal, oder den Container stoppen.`;

/**
 * **Ein Befehl vom Mac unter der Sperre** (`zurueckStart.ts`, `weiterStart.ts`): Kennung `mac-befehl`, Art `befehl`. Belegt → Zeile
 * `befehlBelegt`, Exit 1; Fehler beim Nehmen (Fremdes, Netz) → Exit 1. Sonst die Arbeit, danach freigeben (auch nach einer Ausnahme).
 * Rückgabe: Exit-Code.
 */
export async function befehlMitSperre(
  u: Omit<SperreUmgebung, 'ich' | 'gedaechtnis'> & { prozessStart: number },
  arbeit: (sperre: GehalteneSperre) => Promise<number>,
  ausgabe: (text: string, fehler?: boolean) => void,
): Promise<number> {
  let s: NehmenErgebnis;
  try {
    s = await sperreNehmen({
      ...u,
      ich: {
        kennung: MAC_BEFEHL,
        ausdruecklich: false,
        art: 'befehl',
        prozessStart: u.prozessStart,
      },
    });
  } catch (e) {
    ausgabe(`ABGEBROCHEN: ${meldungVon(e)} – nichts geändert.`, true);
    return 1;
  }
  if (s.art === 'belegt') {
    ausgabe(`BELEGT: ${befehlBelegt(s.kennung)}`, true);
    return 1;
  }
  for (const h of s.hinweise) ausgabe(`Hinweis: ${h}`);
  try {
    return await arbeit(s.sperre);
  } finally {
    for (const h of await s.sperre.freigeben()) ausgabe(`Hinweis: ${h}`);
  }
}

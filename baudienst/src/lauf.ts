/**
 * **Ein Lauf des Bau-Dienstes** (Bauplan Website W5-2, lokal): liest die Veröffentlicht-Kategorien aus ChurchTools, baut die
 * Website (`websiteBauen`, W5-1) und schreibt sie in `ZIEL_ORDNER/aktuell`. Hochladen (W5-3, `hochladen.ts`, verkabelt in `ablauf.ts`) ist ein eigener Schritt danach; Takt und Container: `takt.ts` (W5-4b-1), Image W5-4c/d.
 *
 * **Reihenfolge – und warum:**
 * 1. Zielordner prüfen (`fremdesPruefen`) und Reste eines abgebrochenen Laufs wegräumen – vor allem anderen, auch vor dem Vergleich
 *    des Fingerabdrucks.
 * 2. Anmelden, Modul und Kategorien finden, jede Veröffentlicht-Kategorie lesen (**nur lesend**, `nurLesend`).
 * 3. `bauStand` – `ok: false` bricht ab. **Blockierende Warnungen** (`unlesbar`: eine Seite oder das Menü ist gerade nicht lesbar)
 *    brechen ebenfalls ab, **ohne zu schreiben**: Sonst verschwände die Seite von der Website, nur weil ChurchTools gestottert hat
 *    („vorübergehend ist nicht ungültig“). Alles andere sind Hinweise, es wird gebaut.
 * 4. Zeitzone der Gemeinde, **Beiträge und Termine holen** (`inhalteHolen`, W5-5-3: ohne Anmeldung, nur was eine Seite zeigt),
 *    `websiteBauen`. Scheitert das Holen – Fehler, unlesbare Antwort, nicht öffentlicher Kalender –, bricht der Lauf ab, **ohne zu
 *    schreiben**: Eine leere Liste aus einem Aussetzer ließe Beiträge und Termine von der Website verschwinden.
 * 5. **Unverändert?** Gleicher Fingerabdruck wie beim letzten Bau **und** `aktuell` ist da → nichts tun, nichts holen (außer beim erzwungenen Neubau `erzwingen`: dort entfällt der Vergleich). (Fehlt
 *    `aktuell`, wird neu gebaut – sonst bliebe die Website nach einem gelöschten Ordner für immer leer.)
 *    **Es gibt keinen zweiten Fingerabdruck für Beiträge und Termine:** Der Fingerabdruck von `websiteBauen` geht über alles
 *    Gerenderte samt Bildliste und enthält damit genau die gezeigten Beiträge und Termine. Ein Abdruck der Rohdaten würde bei
 *    Unsichtbarem (anderer Verfasser, weitere Termine hinter der Anzahl, wechselnde Bildreihenfolge) einen kompletten Upload
 *    auslösen. Rückt „heute“ um Mitternacht weiter, ändert sich die Liste – der nächste Takt baut dann von selbst neu.
 * 6. Alles in `.neu-<zeit>` schreiben (Dateien, Bilder, Schriften, Lizenzen); erst wenn es ganz da ist, tauschen. Scheitert etwas,
 *    wird `.neu-<zeit>` gelöscht und `aktuell` bleibt unberührt.
 *
 * Bilder kommen **anonym** über `ctBildAdresse` (nicht mehr als `BILD_GLEICHZEITIG` gleichzeitig – ChurchTools bremst, #300), eigene
 * Schriften nur mit der Sitzung (`ctVerbindung.datei`). Jede geholte Datei wird am **Inhalt** erkannt, nicht am Erfolgscode: Eine
 * Anmeldeseite kommt als `200 text/html` – ein Bild muss mit `RIFF`, eine Schrift mit `wOF2` beginnen.
 */
import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapLimit } from '@shared/ct/mapLimit';
import {
  kategorieAusListe,
  kategorienLesen,
  modulSuchen,
  type ModulPort,
} from '@shared/ct/modulDaten';
import { CtFehler, type CtVerbindung } from '@shared/ct/ctVerbindung';
import { heuteImKalender, zeitzoneAusKonfig } from '@shared/ct/zeit';
import { bauStand, blockierendeWarnungen } from '@shared/website/bau/bauStand';
import { websiteBauen, type BauErgebnis } from '@shared/website/bau/websiteBauen';
import { ctBildAdresse } from '@shared/website/bilder';
import { kuerzelLesen, kuerzelVeroeffentlicht } from '@shared/website/einrichten';
import type { OnlineKategorie } from '@shared/website/freigabe';
import { juengsteFreigabe } from '@shared/website/bauStatus';
import { InhalteUnlesbar } from '@shared/website/beitraegeTermine';
import { KalenderNichtOeffentlich, inhalteHolen } from '@shared/website/inhalteHolen';
import { websiteLesen } from '@shared/website/speicher';
import type { Einstellungen } from './einstellungen';
import {
  AKTUELL,
  STAND_DATEI,
  aufraeumen,
  fremdesPruefen,
  istOrdner,
  neuAnlegen,
  pfadUnter,
  tauschen,
} from './ziel';

/** Das Kürzel der Erweiterung in ChurchTools (`shorty`). */
export const MODUL_KUERZEL = 'website';
/** So viele Bilder gleichzeitig (ChurchTools bremst bei zu vielen Anfragen, #300). */
export const BILD_GLEICHZEITIG = 4;
/** Zeitgrenze je Datei. */
export const DATEI_ZEIT_MS = 30_000;
/** Gilt, wenn ChurchTools keine Zeitzone nennt. */
export const STANDARD_ZEITZONE = 'Europe/Berlin';

export type Ergebnis = 'gebaut' | 'unveraendert' | 'abgebrochen';
export interface LaufErgebnis {
  ergebnis: Ergebnis;
  meldung: string;
  /** Nicht blockierende Warnungen aus dem Bau (nur Texte). */
  hinweise: string[];
  seiten: number;
  bilder: number;
  dauerMs: number;
  /** Fingerabdruck des Stands in `aktuell/` – nur bei `gebaut` und `unveraendert` (W5-3 braucht ihn zum Hochladen). */
  fingerabdruck?: string;
  /** Die jüngste Freigabe, die der Lauf gelesen hat (`juengsteFreigabe`) – für den Status (W5-4a); fehlt, wenn der Lauf vorher abbrach. */
  freigabeZeit?: string;
  /** Die Zeitzone der Gemeinde, wie der Lauf sie gelesen hat (oder der Rückfall) – der Takt rechnet damit „täglich 03:00“. Fehlt, wenn der Lauf vorher abbrach. */
  zeitzone?: string;
}

/** Der Stand des letzten Baus in `.baudienst.json`. */
export interface StandDatei {
  fingerabdruck: string;
  zeit: string;
}

export interface LaufUmgebung {
  einstellungen: Pick<Einstellungen, 'basis' | 'gruppe' | 'zielOrdner' | 'noindex'>;
  /** Die Verbindung zu ChurchTools (Lese-Konto). Der Lauf braucht davon nur Lesendes. */
  ct: Pick<CtVerbindung, 'modulPort' | 'roh' | 'datei' | 'daten' | 'oeffentlich'>;
  /** Inhalt von `shared/website/website.css` und `website.js` (Standard: von der Platte, `standardQuellen`). */
  cssText: string;
  skriptText: string;
  /** Ordner mit den mitgelieferten Schriften und Lizenzen (Standard: `shared/website/schriften/`). */
  schriftenOrdner?: string;
  /** Für die anonymen Bilder (Standard: `fetch`). */
  holen?: typeof fetch;
  /** Erzwungener Neubau (W5-4b-1, täglich 03:00): der Vergleich mit dem lokalen Stand (Schritt 5) wird übersprungen. */
  erzwingen?: boolean;
  jetzt?: () => number;
  log?: (text: string) => void;
}

const QUELLEN = new URL('../../shared/website/', import.meta.url);

/** CSS, Skript und Schriftenordner aus `shared/website/` – die EINE Quelle, auch für die Vorschau. */
export async function standardQuellen(): Promise<
  Pick<LaufUmgebung, 'cssText' | 'skriptText' | 'schriftenOrdner'>
> {
  return {
    cssText: await readFile(new URL('website.css', QUELLEN), 'utf8'),
    skriptText: await readFile(new URL('website.js', QUELLEN), 'utf8'),
    schriftenOrdner: fileURLToPath(new URL('schriften/', QUELLEN)),
  };
}

/** Eine Meldung, die den Lauf beendet – ihr Text ist für Menschen gedacht und nennt nie den Schlüssel. */
class Abbruch extends Error {}

/** Der Speicher-Anschluss ohne Schreiben: Der Bau-Dienst darf in ChurchTools nichts ändern. */
export function nurLesend(p: ModulPort): ModulPort {
  return {
    ...p,
    schreibe: () => Promise.reject(new Abbruch('Der Bau-Dienst arbeitet nur lesend.')),
  };
}

/**
 * Die Veröffentlicht-Kategorien, die der Dienst lesen darf: `veroeffentlicht-g<WEBSITE_GRUPPE>` ist die Website (`bereich: null`),
 * jede andere `veroeffentlicht-g<n>` ein Bereich. Bei gleichem Kürzel die kleinste ID (`kategorieAusListe`, wie überall).
 * Andere Kürzel (`entwuerfe-…`) werden ignoriert.
 */
export function veroeffentlichtKategorien(
  liste: readonly { id: number; shorty: string }[],
  gruppe: number,
): { bereich: number | null; kategorie: number }[] {
  const gruppen = new Set<number>();
  for (const k of liste) {
    const l = kuerzelLesen(k.shorty);
    if (l?.art === 'veroeffentlicht') gruppen.add(l.gruppe);
  }
  return [...gruppen]
    .sort((a, b) => a - b)
    .flatMap((g) => {
      const kategorie = kategorieAusListe(liste, kuerzelVeroeffentlicht(g));
      return kategorie === null ? [] : [{ bereich: g === gruppe ? null : g, kategorie }];
    });
}

const ist = (daten: Uint8Array, kopf: string): boolean =>
  kopf.length <= daten.length && [...kopf].every((c, i) => daten[i] === c.charCodeAt(0));

/** Eine Antwort als Bild prüfen: 200, `image/…`, Dateikopf `RIFF` (WebP). */
async function bildPruefen(res: Response, name: string): Promise<Uint8Array> {
  const typ = res.headers.get('content-type') ?? '';
  if (res.status !== 200) throw new Abbruch(`Bild ${name} nicht geladen (HTTP ${res.status}).`);
  const daten = new Uint8Array(await res.arrayBuffer());
  if (!typ.startsWith('image/') || !ist(daten, 'RIFF'))
    throw new Abbruch(`Bild ${name} nicht geladen (kein Bild geliefert).`);
  return daten;
}

/** Eine Antwort als Schrift prüfen: 200, `font/woff2` oder `application/octet-stream`, Dateikopf `wOF2`. */
async function schriftPruefen(res: Response, nr: string): Promise<Uint8Array> {
  const typ = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const fehler = new Abbruch(`Schrift ${nr} nicht geladen.`);
  if (res.status !== 200 || (typ !== 'font/woff2' && typ !== 'application/octet-stream'))
    throw fehler;
  const daten = new Uint8Array(await res.arrayBuffer());
  if (!ist(daten, 'wOF2')) throw fehler;
  return daten;
}

async function schreiben(wurzel: string, pfad: string, inhalt: string | Uint8Array): Promise<void> {
  const ziel = pfadUnter(wurzel, pfad);
  await mkdir(dirname(ziel), { recursive: true });
  await writeFile(ziel, inhalt);
}

/** Alles aus `bau` in den Ordner `neu` schreiben – Dateien, Bilder, Schriften, Lizenzen. Wirft beim ersten Fehler. */
async function inhaltSchreiben(neu: string, bau: BauErgebnis, u: LaufUmgebung): Promise<void> {
  const holen = u.holen ?? fetch;
  for (const d of bau.dateien) await schreiben(neu, d.pfad, d.inhalt);

  const bildHolen = async (b: BauErgebnis['bilder'][number]): Promise<void> => {
    const adresse = ctBildAdresse(u.einstellungen.basis, b.bild, b.breite);
    if (!adresse) throw new Abbruch(`Bild ${b.pfad} hat keine ChurchTools-Adresse.`);
    let res: Response;
    try {
      // Anonym: kein Cookie, kein Schlüssel – das Bild ist öffentlich lesbar.
      res = await holen(adresse, { signal: AbortSignal.timeout(DATEI_ZEIT_MS) });
    } catch {
      throw new Abbruch(`Bild ${b.pfad} nicht geladen (ChurchTools nicht erreichbar).`);
    }
    await schreiben(neu, b.pfad, await bildPruefen(res, b.pfad));
  };
  // Die Arbeiter werfen nie: Der erste Fehler wird gemerkt, die übrigen holen nichts mehr, und erst wenn ALLE fertig sind, wird er
  // geworfen – sonst schriebe ein noch laufender Arbeiter in einen Ordner, den der Aufräumer schon gelöscht hat.
  const erster: { fehler: Error | null } = { fehler: null };
  await mapLimit([...bau.bilder], BILD_GLEICHZEITIG, async (b) => {
    if (erster.fehler) return;
    try {
      await bildHolen(b);
    } catch (e) {
      erster.fehler ??= e instanceof Error ? e : new Abbruch('Bild nicht geladen.');
    }
  });
  if (erster.fehler) throw erster.fehler;

  for (const s of bau.schriften) {
    if (s.art === 'eigene') {
      let res: Response;
      try {
        const meta = await u.ct.daten<{ fileUrl?: unknown } | null>(`/files/${s.datei}/meta`);
        const url = meta?.fileUrl;
        if (typeof url !== 'string' || !url) throw new Abbruch(`Schrift ${s.datei} nicht geladen.`);
        res = await u.ct.datei(url);
      } catch (e) {
        if (e instanceof Abbruch) throw e;
        const grund = e instanceof CtFehler ? ` (${e.message})` : '';
        throw new Abbruch(`Schrift ${s.datei} nicht geladen${grund}.`);
      }
      await schreiben(neu, s.pfad, await schriftPruefen(res, s.datei));
    } else {
      // `auswahl` und `lizenz`: aus `shared/website/schriften/` kopieren.
      if (!u.schriftenOrdner) throw new Abbruch('Kein Ordner mit den mitgelieferten Schriften.');
      const ziel = pfadUnter(neu, s.pfad);
      await mkdir(dirname(ziel), { recursive: true });
      try {
        await copyFile(join(u.schriftenOrdner, s.datei), ziel);
      } catch {
        throw new Abbruch(`Mitgelieferte Datei ${s.datei} fehlt.`);
      }
    }
  }
}

async function standLesen(ziel: string): Promise<StandDatei | null> {
  try {
    const x = JSON.parse(await readFile(join(ziel, STAND_DATEI), 'utf8')) as Partial<StandDatei>;
    return typeof x.fingerabdruck === 'string'
      ? { fingerabdruck: x.fingerabdruck, zeit: String(x.zeit ?? '') }
      : null;
  } catch {
    return null;
  }
}

/** Ein Lauf. Wirft nie: Jeder Fehler ist ein Ergebnis (`abgebrochen`). */
export async function lauf(u: LaufUmgebung): Promise<LaufErgebnis> {
  const jetzt = u.jetzt ?? Date.now;
  const log = u.log ?? (() => undefined);
  const start = jetzt();
  const ziel = u.einstellungen.zielOrdner;
  let freigabeZeit: string | undefined;
  let zeitzoneGelesen: string | undefined;
  const fertig = (
    ergebnis: Ergebnis,
    meldung: string,
    extra: Partial<Pick<LaufErgebnis, 'hinweise' | 'seiten' | 'bilder' | 'fingerabdruck'>> = {},
  ): LaufErgebnis => ({
    ergebnis,
    meldung,
    hinweise: extra.hinweise ?? [],
    seiten: extra.seiten ?? 0,
    bilder: extra.bilder ?? 0,
    dauerMs: jetzt() - start,
    ...(extra.fingerabdruck ? { fingerabdruck: extra.fingerabdruck } : {}),
    ...(freigabeZeit ? { freigabeZeit } : {}),
    ...(zeitzoneGelesen ? { zeitzone: zeitzoneGelesen } : {}),
  });

  let neu: string | null = null;
  try {
    // 1. Ziel prüfen – vor allem anderen.
    await fremdesPruefen(ziel);
    await aufraeumen(ziel);

    // 2. Lesen (nur lesend).
    const port = nurLesend(u.ct.modulPort(MODUL_KUERZEL));
    const modul = await modulSuchen(port, 'Die Erweiterung „Website“');
    const liste = await kategorienLesen(port, modul);
    const online: OnlineKategorie[] = [];
    for (const k of veroeffentlichtKategorien(liste, u.einstellungen.gruppe))
      online.push({ ...k, stand: await websiteLesen(port, modul, k.kategorie) });
    freigabeZeit = juengsteFreigabe(online.flatMap((o) => o.stand.staende)) ?? undefined;

    // 3. Online-Stand; Fehler und blockierende Warnungen brechen ab.
    const stand = bauStand(online);
    if (!stand.ok) return fertig('abgebrochen', `${stand.meldung} Nichts geschrieben.`);
    const blockiert = blockierendeWarnungen(stand.warnungen);
    if (blockiert.length > 0)
      return fertig(
        'abgebrochen',
        `Etwas ist gerade nicht lesbar – nichts geschrieben, die bisherige Website bleibt: ${blockiert.map((w) => w.text).join(' ')}`,
        { hinweise: stand.warnungen.filter((w) => !blockiert.includes(w)).map((w) => w.text) },
      );

    // 4. Zeitzone, Beiträge und Termine (ohne Anmeldung; „heute“ in der Zeitzone der Gemeinde), bauen. Der Renderer kennt keine
    //    Uhr: Der Tag kommt von hier, vergangene Tage sortiert schon der Abruf aus (`from=heute`).
    const zeitzone = zeitzoneAusKonfig(await u.ct.roh('/config')) ?? STANDARD_ZEITZONE;
    zeitzoneGelesen = zeitzone;
    const inhalte = await inhalteHolen(stand.seiten, {
      holen: (pfad) => u.ct.oeffentlich(pfad),
      heute: heuteImKalender(new Date(jetzt()), zeitzone),
    });
    const bau = websiteBauen(stand, {
      cssText: u.cssText,
      skriptText: u.skriptText,
      zeitzone,
      noindex: u.einstellungen.noindex || undefined,
      beitraege: inhalte.beitraege,
      termine: inhalte.termine,
      sliderFolien: [],
      livestream: undefined,
    });
    const hinweise = bau.warnungen.map((w) => w.text);
    const zahlen = {
      hinweise,
      seiten: stand.seiten.length,
      bilder: bau.bilder.length,
      fingerabdruck: bau.fingerabdruck,
    };

    // 5. Unverändert? (Nicht beim erzwungenen Neubau – dort wird alles neu geholt, auch Bilder und Schriften.)
    const letzter = await standLesen(ziel);
    if (
      !u.erzwingen &&
      letzter?.fingerabdruck === bau.fingerabdruck &&
      (await istOrdner(join(ziel, AKTUELL)))
    )
      return fertig('unveraendert', 'Unverändert – nichts geschrieben.', zahlen);

    // 6. Neu schreiben, dann tauschen.
    const zeit = jetzt();
    neu = await neuAnlegen(ziel, zeit);
    await inhaltSchreiben(neu, bau, u);
    await fremdesPruefen(ziel); // Während des Baus kann jemand etwas hineingelegt haben.
    await tauschen(ziel, neu, zeit);
    neu = null;
    log(`Stand ${bau.fingerabdruck} liegt in ${AKTUELL}/`);
    try {
      const datei: StandDatei = {
        fingerabdruck: bau.fingerabdruck,
        zeit: new Date(jetzt()).toISOString(),
      };
      const vorlaeufig = join(ziel, '.neu-stand');
      await writeFile(vorlaeufig, JSON.stringify(datei, null, 2) + '\n');
      await rename(vorlaeufig, join(ziel, STAND_DATEI));
    } catch {
      hinweise.push(
        `Der Stand konnte nicht in ${STAND_DATEI} vermerkt werden – der nächste Lauf baut deshalb noch einmal.`,
      );
    }
    return fertig('gebaut', `Gebaut: ${zahlen.seiten} Seiten, ${zahlen.bilder} Bilder.`, {
      ...zahlen,
      hinweise,
    });
  } catch (e) {
    if (neu) await rm(neu, { recursive: true, force: true }).catch(() => undefined);
    // `InhalteUnlesbar` sagt schon „die bisherige Website bleibt“, `KalenderNichtOeffentlich` nennt, was zu tun ist.
    if (e instanceof InhalteUnlesbar) return fertig('abgebrochen', e.message);
    if (e instanceof KalenderNichtOeffentlich)
      return fertig('abgebrochen', `${e.message} Die bisherige Website bleibt.`);
    const text =
      e instanceof Abbruch
        ? e.message
        : e instanceof CtFehler
          ? `ChurchTools: ${e.message}`
          : `Unerwarteter Fehler: ${e instanceof Error ? e.message : 'unbekannt'}`;
    return fertig(
      'abgebrochen',
      /nichts geschrieben/.test(text) ? text : `${text} Nichts geändert.`,
    );
  }
}

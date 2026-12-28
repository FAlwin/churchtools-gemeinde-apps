/**
 * **Der Live-Verlauf eines Termins – die Rechnung dazu** (Live-Ansicht 2, L4-3, Alwin 23.11.2026, A14/A19, T4/T8/T9).
 * ChurchTools führt nur die aktuelle Stelle und den letzten Wechsel; für Plus/Minus je Punkt, die Prognose und den
 * Rückblick hält die Erweiterung die Wechsel selbst fest (`Wechsel`, gespeichert in `shared/dienstplan/liveVerlaufSpeicher.ts`).
 * **Alles, was daraus gerechnet wird, steht in dieser Datei** (T8) – die Anzeige rechnet nichts nach:
 *  - `zusammenfuehren`: zwei Stände des Verlaufs zu einem (gleicher Zeitpunkt + Stelle = derselbe Wechsel, kein Doppel).
 *  - `laeufeAus`: aus den Wechseln die **wirksamen Läufe** – mit der **Fehlklick-Regel** (A19): Kommt man auf einen Punkt
 *    zurück und war alles dazwischen kürzer als 30 Sekunden dran, läuft der Punkt mit seiner alten Zeit weiter, die kurzen
 *    Stopps zählen nicht (sie stehen unter `uebersprungen`, für den Rückblick L4-4). Die Regel wird **abgeleitet**, nicht
 *    gespeichert: Jedes Gerät rechnet aus denselben Wechseln dasselbe.
 *  - `wirksamerStand`: der Live-Stand von ChurchTools mit dem **wirksamen** Beginn und der **wirksamen** Zusatzzeit.
 *  - `abweichungen`, `warumPunkte`, `prognose`: ± je Punkt, die drei größten Abweichungen, „Ende voraussichtlich“.
 *  - `beginnJePunkt`: der tatsächliche bzw. voraussichtliche Beginn je Punkt – dieselbe Rechnung wie `prognose`.
 *  - `beginnLauf`: mit welchem Lauf ein Punkt (oder Live) wirklich begann, wenn es dazwischen noch einmal zurückging.
 *  - `wechselBeiKlick`, `nachzutragen`, `resetWechsel`: die Wechsel, die ein Klick bzw. ein offenes Gerät festhält (bzw. das Zurücksetzen).
 *  - `gelaufenJePunkt`: die gelaufene Dauer je Punkt – die EINE Rechnung hinter ± (`abweichungen`), Rückblick und Ø
 *    (`liveRueckblick.ts`, L4-4).
 *  - **Start nur am Termintag, Zurücksetzen, nicht gemessene Läufe** (Alwin 03.12.2026, nach dem 29.11.: Jemand hatte am Donnerstag
 *    vorher „Starten“ gedrückt, Live nie beendet – Soundcheck „−3760:41“, durchgeklickte Punkte mit sinnlosem ±). Alles **abgeleitet,
 *    nichts gespeichert** (bis auf den Vermerk `reset` am Wechsel), alles in `laeufeAus`, damit ±, Rückblick, Ø und Beginn es erben:
 *    - `reset` („Zurücksetzen“ in der Live-Ansicht): Ein Wechsel mit `reset` verwirft alle Läufe und `uebersprungen` davor.
 *    - `Lauf.nichtGemessen`: `vorTermin` (der Lauf begann vor 0:00 des Termintags, Option `ab`, `termintagBeginn`), `ueberlang` (länger
 *      als 3 h UND länger als das 4-Fache der Plan-Dauer, Option `liste`; ohne Plan-Dauer nur die 3 h) und `durchgeklickt` (abgeschlossen,
 *      unter `FEHLKLICK_MS`, nicht per Fehlklick-Regel fortgesetzt). Ein solcher Lauf bleibt in der Liste (`wirksamerStand` und die
 *      Fehlklick-Regel sehen ihn wie bisher), zählt aber nicht als gemessen: `gelaufenJePunkt` liefert `gemessen: false`, und damit
 *      gibt es kein ± (`abweichungen`), keinen Eintrag im Ø (`schnittAus`) und keinen „am meisten …“ (`rueckblickAus`).
 *  - `Ausnahme`, `ausnahmenZusammenfuehren`, `ausnahmeSetzen`, `ausgenommen`: **Aus dem Schnitt nehmen** (A9, L4-4) – Markierungen
 *    am Verlauf eines Termins, die zwei Geräte sich nicht wegschreiben.
 *
 * **Fehlklick und ChurchTools:** CT setzt `switchdate` bei jedem Wechsel neu, zurückschreiben geht nicht. Damit CT-App und
 * CT-Web dieselbe Restzeit zeigen, gleicht das klickende Gerät sie über `addseconds` aus (gemessen L4-0: nimmt Sekunden;
 * `switchdate` bleibt dabei): `ausgleich = alte Zusatzzeit − schon gelaufene Sekunden`. Der Ausgleich steht im Wechsel
 * (`ausgleich`), damit auch Geräte, die nur lesen, die logische Zusatzzeit (±1 Min) richtig herausrechnen.
 */
import { letzterPlanPunkt, planEnde, type LivePunkt, type LiveStand } from './liveAgenda';
import { utcAus } from './zeit';

/** Kürzer als so lange dran = Fehlklick (A19). Genau 30 Sekunden zählen schon als gelaufen. */
export const FEHLKLICK_MS = 30_000;

/** Ein Wechsel der Live-Agenda: ab `zeit` war `stelle` dran. */
export interface Wechsel {
  /** `pos_id` danach: 0 = nicht gestartet, 1…n = der Punkt an dieser Stelle, n + 1 = Ende. */
  stelle: number;
  /** ID des Punkts (`null` bei „nicht gestartet“ und „Ende“). Bleibt auch richtig, wenn sich der Ablauf später ändert. */
  punktId: number | null;
  titel: string;
  /** `switchdate` (ms, Uhr von ChurchTools). */
  zeit: number;
  /** Zusatzzeit (Sekunden), die der verlassene Punkt beim Verlassen hatte – nötig, um ihn nach einem Fehlklick fortzusetzen. */
  zusatzDavor?: number;
  /** `addseconds`, auf das das klickende Gerät nach einer Fehlklick-Rückkehr ausgeglichen hat (sonst fehlt es). */
  ausgleich?: number;
  /** „Neu starten“: der Wechsel zählt als normaler Wechsel, auch wenn die Fehlklick-Regel zuträfe. */
  neu?: true;
  /** Der Punkt ist ein Lied – für den Schnitt im Rückblick (alle Lieder zählen zusammen als „Lied“, T5). */
  lied?: true;
  /**
   * Welches Lied lief (`songId`, Name) – für die „Dauer der Ablaufpunkte“ je Lied (Alwin 21.12.2026). Nur bei Lied-Punkten; ältere
   * Verläufe haben es nicht (dann liest die Übersicht den Ablauf nach). Bei Überlänge entfällt der Name wie der Titel, die ID bleibt.
   */
  liedId?: number;
  liedName?: string;
  /** „Zurücksetzen“: Der Wechsel auf Stelle 0 verwirft alles, was davor gelaufen ist (`laeufeAus`). Geht beim Zusammenführen nie verloren. */
  reset?: true;
}

const schluessel = (w: Pick<Wechsel, 'zeit' | 'stelle'>) => `${w.zeit}:${w.stelle}`;

/** Gibt es zu diesem Zeitpunkt und dieser Stelle schon einen Wechsel? */
export const hatWechsel = (verlauf: readonly Wechsel[], zeit: number, stelle: number): boolean =>
  verlauf.some((w) => w.zeit === zeit && w.stelle === stelle);

/**
 * **Zwei Stände des Verlaufs zu einem** – nach Zeit sortiert. Derselbe Wechsel (gleiche Zeit UND Stelle) steht nur einmal da:
 * Felder, die nur eine Seite kennt, bleiben erhalten, bei beiden gewinnt `b` (der neuere Stand); „neu“ und „reset“ gehen nie wieder
 * verloren. So verlieren sich zwei Geräte, die gleichzeitig schreiben, nichts – sie führen zusammen, nicht ersetzen.
 */
export function zusammenfuehren(a: readonly Wechsel[], b: readonly Wechsel[]): Wechsel[] {
  const karte = new Map<string, Wechsel>();
  for (const w of [...a, ...b]) {
    const da = karte.get(schluessel(w));
    if (!da) {
      karte.set(schluessel(w), { ...w });
      continue;
    }
    const neu: Wechsel = { ...da };
    if (w.titel !== '') neu.titel = w.titel;
    if (w.punktId !== null) neu.punktId = w.punktId;
    if (w.zusatzDavor !== undefined) neu.zusatzDavor = w.zusatzDavor;
    if (w.ausgleich !== undefined) neu.ausgleich = w.ausgleich;
    if (w.neu === true) neu.neu = true;
    if (w.lied === true) neu.lied = true;
    if (w.liedId !== undefined) neu.liedId = w.liedId;
    if (w.liedName !== undefined && w.liedName !== '') neu.liedName = w.liedName;
    if (w.reset === true) neu.reset = true;
    karte.set(schluessel(w), neu);
  }
  return [...karte.values()].sort((x, y) => x.zeit - y.zeit || x.stelle - y.stelle);
}

/** Steckt alles, was in `neue` steht, in `verlauf` (gleicher Wechsel, alle gesetzten Felder gleich bzw. „neu“ gesetzt)? */
export function enthaelt(verlauf: readonly Wechsel[], neue: readonly Wechsel[]): boolean {
  return neue.every((n) => {
    const w = verlauf.find((x) => schluessel(x) === schluessel(n));
    if (!w) return false;
    if (n.zusatzDavor !== undefined && w.zusatzDavor !== n.zusatzDavor) return false;
    if (n.ausgleich !== undefined && w.ausgleich !== n.ausgleich) return false;
    if (n.lied === true && w.lied !== true) return false;
    // Lied-ID und -name sind nur Beiwerk für die Auswertung („Dauer der Ablaufpunkte“), kein Grund zum Nachtragen: Bei Überlänge
    // entfallen sie beim Speichern, und ein älterer Schreiber (alte Brücke, offener Tab vom Stand davor) lässt sie weg. Würde ein
    // fehlendes `liedId` als „fehlt“ gelten, schriebe dieses Gerät den Wechsel jede Minute neu – und der alte Schreiber nähme ihn
    // wieder heraus. Fehlt die ID, liest die Auswertung den Ablauf nach. Nur eine ANDERE ID ist ein anderer Wechsel.
    if (n.liedId !== undefined && w.liedId !== undefined && w.liedId !== n.liedId) return false;
    if (n.reset === true && w.reset !== true) return false;
    return n.neu !== true || w.neu === true;
  });
}

/**
 * **Gelesenes übernehmen** – EINE Regel für die Live-Ansicht (`useVerlauf`) und die ProPresenter-Brücke (A17-2c-2): Der
 * bekannte Verlauf wird mit dem Gelesenen vereint; was bekannt ist und im Gelesenen **fehlt**, ist (wieder) auszustehen –
 * auch schon Bestätigtes. ChurchTools prüft beim Schreiben keine Version: Ein anderes Gerät kann einen Wert überschreiben,
 * nachdem das eigene Nachlesen gelungen war. Wer den Wechsel noch kennt, schreibt ihn so wieder hinein – samt `ausgleich`
 * und `zusatzDavor`, die ein bloßes Nachtragen aus dem Stand von ChurchTools nicht kennt.
 */
export function gelesenUebernehmen(
  bekannt: readonly Wechsel[],
  gelesen: readonly Wechsel[],
): { alle: Wechsel[]; ausstehend: Wechsel[] } {
  const alle = zusammenfuehren(bekannt, gelesen);
  return { alle, ausstehend: alle.filter((w) => !enthaelt(gelesen, [w])) };
}

// ── Läufe und die Fehlklick-Regel ────────────────────────────────────────────

/** Ein wirksamer Lauf: ein Punkt, der dran war – bei einem Fehlklick vom ersten Beginn an gerechnet. */
export interface Lauf {
  stelle: number;
  punktId: number | null;
  titel: string;
  /** Wirksamer Beginn (ms) – nach einer Fehlklick-Rückkehr der frühere. */
  seit: number;
  /** Wirksames Ende (ms); `null`, solange er läuft. */
  bis: number | null;
  /** Der Wechsel, der den Lauf zuletzt geöffnet hat (`switchdate`) – so erkennt man, ob der Lauf zum Stand von CT gehört. */
  oeffnung: number;
  /** Zuletzt durch eine Fehlklick-Rückkehr geöffnet. */
  fortgesetzt: boolean;
  /** Zusatzzeit beim letzten Verlassen (Sekunden). */
  zusatzSek: number;
  /** `addseconds` direkt nach der Fehlklick-Rückkehr (Ausgleich), sonst 0. */
  ausgleich: number;
  /** Alle Wechsel, die diesen Lauf geöffnet oder fortgesetzt haben. */
  wechsel: Wechsel[];
  /** Der Punkt ist ein Lied (für den Schnitt, T5). */
  lied: boolean;
  /** Welches Lied (aus dem Wechsel, siehe `Wechsel.liedId`) – fehlt bei alten Verläufen. */
  liedId?: number;
  liedName?: string;
  /** Warum der Lauf nicht als gemessen zählt (kein ±, kein Ø) – `undefined`: er zählt. Abgeleitet in `laeufeAus`. */
  nichtGemessen?: NichtGemessen;
  /** Seine Dauer ist nachgetragen (`Korrektur`): Er beginnt früher bzw. später als geklickt, sein Ende ist der Klick. */
  nachgetragen?: true;
}

/** Warum ein Lauf nicht gemessen ist: vor dem Termintag begonnen, viel zu lang, oder durchgeklickt (kürzer als `FEHLKLICK_MS`). */
export type NichtGemessen = 'vorTermin' | 'ueberlang' | 'durchgeklickt';

/** Länger als 3 Stunden dran – und zugleich länger als das 4-Fache der Plan-Dauer – ist kein echter Lauf (`ueberlang`). */
export const UEBERLANG_MS = 3 * 60 * 60 * 1000;
export const UEBERLANG_FAKTOR = 4;

/** Was `laeufeAus` über den Verlauf hinaus kennt, um Läufe als „nicht gemessen“ zu erkennen (beides optional). */
export interface LaeufeOptionen {
  /** Beginn des Termintags (ms, 0:00 Ortszeit der Gemeinde, `termintagBeginn`): Läufe, die davor begannen, zählen nicht. */
  ab?: number;
  /** Die Punkte des Ablaufs – ihre Plan-Dauer für die Regel „überlang“. Ohne sie gilt nur die 3-Stunden-Grenze. */
  liste?: readonly LivePunkt[];
  /** Nachgetragene Dauern (`Korrektur`, Alwin 21.12.2026) – angewandt nach der Fehlklick-Regel, siehe `nachtragenAnwenden`. */
  korrekturen?: readonly Korrektur[];
}

/** 0:00 Uhr des Tages `tag` (`JJJJ-MM-TT`) in der Zeitzone der Gemeinde, als Zeitpunkt (ms) – der Beginn des Termintags. */
export const termintagBeginn = (tag: string, zeitzone: string): number =>
  Date.parse(utcAus(`${tag.slice(0, 10)}T00:00`, zeitzone));

export interface Laeufe {
  laeufe: Lauf[];
  /** Die Wechsel der kurzen Stopps, die nach der Fehlklick-Regel nicht zählen (für den Rückblick „übersprungen“). */
  uebersprungen: Wechsel[];
}

const neuerLauf = (w: Wechsel): Lauf => ({
  stelle: w.stelle,
  punktId: w.punktId,
  titel: w.titel,
  seit: w.zeit,
  bis: null,
  oeffnung: w.zeit,
  fortgesetzt: false,
  zusatzSek: 0,
  ausgleich: 0,
  wechsel: [w],
  lied: w.lied === true,
  ...(w.liedId === undefined ? {} : { liedId: w.liedId }),
  ...(w.liedName ? { liedName: w.liedName } : {}),
});

const dauerMs = (l: Lauf) => (l.bis ?? l.seit) - l.seit;

/**
 * **Die wirksamen Läufe** – aus den Wechseln, nach Zeit sortiert. Ein Wechsel auf Stelle `t` ist eine **Fortsetzung**
 * (Fehlklick, A19), wenn davor schon ein Lauf auf `t` war und **jeder Lauf dazwischen** (auch der gerade verlassene) kürzer
 * als `FEHLKLICK_MS` dran war. Dann läuft der alte Lauf weiter (sein Beginn bleibt, die Zeit dazwischen gehört ihm), die
 * Läufe dazwischen entfallen. Trägt der Wechsel `neu` („Neu starten“), beginnt der Punkt stattdessen einen neuen Lauf ab dem
 * Wechsel: Die kurzen Stopps dazwischen bleiben Fehlklicks (nicht gelaufen), der frühere Lauf zählt weiter. Gilt für Weiter→Zurück, Zurück→Weiter und
 * mehrere Schritte; ab 30 Sekunden ist es ein normaler Wechsel. Nur Stellen ab 1 (Punkte und „Ende“) können fortgesetzt
 * werden, nicht „nicht gestartet“.
 *
 * **Reset und „nicht gemessen“** (Alwin 03.12.2026, siehe Dateikopf): Ein Wechsel mit `reset` verwirft alle Läufe und
 * `uebersprungen` davor. Danach bekommt jeder Lauf, der nicht zählt, seinen Grund (`Lauf.nichtGemessen`, `optionen`).
 *
 * **Nachgetragene Dauern** (`optionen.korrekturen`, Alwin 21.12.2026) wirken nach der Fehlklick-Regel und vor „nicht gemessen“
 * (`nachtragenAnwenden`) – die Fehlklick-Regel sieht also immer die echten Klicks.
 */
export function laeufeAus(verlauf: readonly Wechsel[], optionen: LaeufeOptionen = {}): Laeufe {
  const laeufe: Lauf[] = [];
  const uebersprungen: Wechsel[] = [];
  const sortiert = [...verlauf].sort((x, y) => x.zeit - y.zeit || x.stelle - y.stelle);
  for (const w of sortiert) {
    if (w.reset === true) {
      // „Zurücksetzen“: Was davor lief, zählt nicht mehr – auch nicht als Fehlklick (`uebersprungen`).
      laeufe.length = 0;
      uebersprungen.length = 0;
      laeufe.push(neuerLauf(w));
      continue;
    }
    const letzter = laeufe[laeufe.length - 1];
    if (letzter) {
      letzter.bis = w.zeit;
      if (w.zusatzDavor !== undefined) letzter.zusatzSek = w.zusatzDavor;
    }
    let k = -1;
    if (w.stelle >= 1) {
      for (let j = laeufe.length - 1; j >= 0; j--) {
        const l = laeufe[j];
        if (j < laeufe.length - 1 && l.stelle === w.stelle) {
          k = j;
          break;
        }
        if (dauerMs(l) >= FEHLKLICK_MS) break;
      }
    }
    if (k >= 0) {
      // Die kurzen Stopps dazwischen sind Fehlklicks – sie zählen auch bei „Neu starten“ nicht.
      for (const weg of laeufe.splice(k + 1)) uebersprungen.push(...weg.wechsel);
      const l = laeufe[k];
      if (w.neu !== true) {
        l.bis = null;
        l.oeffnung = w.zeit;
        l.fortgesetzt = true;
        l.ausgleich = w.ausgleich ?? 0;
        l.wechsel.push(w);
        if (w.lied === true) l.lied = true;
        if (l.liedId === undefined && w.liedId !== undefined) l.liedId = w.liedId;
        if (!l.liedName && w.liedName) l.liedName = w.liedName;
      } else {
        // „Neu starten“: Der frühere Lauf bleibt, wie er war (er endete mit dem ersten kurzen Stopp); der Punkt bekommt
        // einen neuen Lauf ab dem Rückkehr-Wechsel.
        laeufe.push(neuerLauf(w));
      }
    } else {
      laeufe.push(neuerLauf(w));
    }
  }
  nachtragenAnwenden(laeufe, nachgetragen(optionen.korrekturen ?? []));
  const planSek = new Map<number, number>();
  for (const p of optionen.liste ?? []) {
    if (!p.weggelassen && !p.liedOhneDauer && p.dauerSek > 0) planSek.set(p.id, p.dauerSek);
  }
  for (const l of laeufe) {
    const grund = nichtGemessenGrund(l, optionen.ab, planSek);
    if (grund) l.nichtGemessen = grund;
  }
  return { laeufe, uebersprungen };
}

/** Warum der Lauf nicht gemessen ist (`undefined`: er zählt). Der laufende Lauf (`bis` = `null`) hat nur den Grund `vorTermin`. */
function nichtGemessenGrund(
  l: Lauf,
  ab: number | undefined,
  planSek: ReadonlyMap<number, number>,
): NichtGemessen | undefined {
  if (ab !== undefined && l.seit < ab) return 'vorTermin';
  // Eine nachgetragene Dauer hat jemand bewusst eingetragen – sie zählt (auch kurz oder lang).
  if (l.bis === null || l.nachgetragen) return undefined;
  const dauer = l.bis - l.seit;
  const plan = l.punktId === null ? undefined : planSek.get(l.punktId);
  if (dauer > UEBERLANG_MS && (plan === undefined || dauer > plan * 1000 * UEBERLANG_FAKTOR)) {
    return 'ueberlang';
  }
  if (dauer < FEHLKLICK_MS && !l.fortgesetzt) return 'durchgeklickt';
  return undefined;
}

/**
 * **Der Live-Stand mit wirksamem Beginn und wirksamer Zusatzzeit.** Gehört der Stand von ChurchTools zu einem Lauf, der durch
 * einen Fehlklick fortgesetzt wurde, gilt der frühere Beginn und die Zusatzzeit von damals (plus das, was seither mit
 * „−1 / +1 Min“ dazukam – der Ausgleich in `addseconds` ist herausgerechnet). Sonst bleibt der Stand, wie er ist.
 * Mit diesem Stand rechnet die Anzeige alles (`liveLage` samt Zeitkonto) – ChurchTools bleibt die Quelle für Stelle und Uhr.
 */
export function wirksamerStand(stand: LiveStand | null, laeufe: readonly Lauf[]): LiveStand | null {
  if (!stand || stand.stelle === null || stand.seit === null) return stand;
  const l = laeufe[laeufe.length - 1];
  if (!l || l.bis !== null || !l.fortgesetzt) return stand;
  if (l.stelle !== stand.stelle || l.oeffnung !== stand.seit) return stand;
  return { ...stand, seit: l.seit, zusatzSek: l.zusatzSek + (stand.zusatzSek - l.ausgleich) };
}

// ── Plus/Minus, Prognose, „Warum“ ────────────────────────────────────────────

/**
 * **Wie lange ein Punkt gelaufen ist** – die EINE Rechnung hinter ± (`abweichungen`), Rückblick und Ø (L4-4): die Summe aller
 * wirksamen Läufe dieses Punkts (Schlüssel: Punkt-ID). Ein Fehlklick-Lauf zählt vom ersten Beginn an, die kurzen Stopps
 * dazwischen gar nicht (`laeufeAus`). `laeuft`: Ein Lauf des Punkts ist noch offen und zählt bis `jetzt`.
 *
 * **`gemessen`** (Alwin 03.12.2026): Zählt von den Läufen des Punkts mindestens einer (`Lauf.nichtGemessen` fehlt), gilt der Punkt als
 * gemessen – dann ist `ms` die Summe seiner Läufe **ohne** die „vor dem Termintag“ und „überlang“ (ein kurzer, durchgeklickter Lauf
 * desselben Punkts zählt weiter mit: Er ist echte Zeit auf dem Punkt, z. B. bei „Neu starten“). Ist keiner gemessen, ist `gemessen`
 * `false` – dann ist `ms` die Summe aller Läufe, nur zur Anzeige („Gelaufen“), und es gibt kein ±, keinen Eintrag im Ø und keinen
 * „am meisten …“.
 */
export function gelaufenJePunkt(
  laeufe: readonly Lauf[],
  jetzt: number,
): Map<number, { ms: number; laeuft: boolean; gemessen: boolean }> {
  const alle = new Map<
    number,
    { ms: number; msZaehlt: number; laeuft: boolean; gemessen: boolean }
  >();
  for (const l of laeufe) {
    if (l.punktId === null) continue;
    const ms = Math.max(0, (l.bis ?? jetzt) - l.seit);
    const alt = alle.get(l.punktId) ?? { ms: 0, msZaehlt: 0, laeuft: false, gemessen: false };
    const unbrauchbar = l.nichtGemessen === 'vorTermin' || l.nichtGemessen === 'ueberlang';
    alle.set(l.punktId, {
      ms: alt.ms + ms,
      msZaehlt: alt.msZaehlt + (unbrauchbar ? 0 : ms),
      laeuft: alt.laeuft || l.bis === null,
      gemessen: alt.gemessen || l.nichtGemessen === undefined,
    });
  }
  return new Map(
    [...alle].map(([id, g]) => [
      id,
      { ms: g.gemessen ? g.msZaehlt : g.ms, laeuft: g.laeuft, gemessen: g.gemessen },
    ]),
  );
}

/** Plus/Minus eines Punkts: geplante minus gelaufene Dauer (Sekunden; + gespart, − überzogen). */
export interface Abweichung {
  sek: number;
  /** Der Punkt läuft gerade (nur im „Warum“, wenn er überzieht – in der Liste zeigt nur Erledigtes sein ±). */
  laeuft: boolean;
}

/**
 * **± je Punkt** (A14): geplante Dauer (ursprünglicher Plan, `addseconds` zählt nie mit – A13) minus gelaufene Dauer, über
 * alle wirksamen Läufe dieses Punkts. Ein Fehlklick-Lauf zählt vom ersten Beginn an, die kurzen Stopps dazwischen gar nicht.
 * Schlüssel ist die Punkt-ID. Weggelassene Punkte und Lieder ohne Dauer haben keine Plan-Zeit und kein ±. `jetzt` = Uhr
 * von ChurchTools; der laufende Punkt kommt nur vor, wenn er überzieht (dann mit `laeuft`). **Nur Punkte vor der aktuellen
 * `stelle`** (alle bei „Ende“): Ein Punkt, der in der Liste noch kommt, hat noch kein ± – auch wenn er schon einmal kurz lief;
 * ohne Stelle („nicht gestartet“) gibt es keins. **Nicht gemessene Punkte** (`gelaufenJePunkt`: vor dem Termintag, überlang,
 * durchgeklickt) haben kein ±.
 */
export function abweichungen(
  liste: readonly LivePunkt[],
  laeufe: readonly Lauf[],
  jetzt: number,
  stelle: number | null,
): Map<number, Abweichung> {
  const gelaufen = gelaufenJePunkt(laeufe, jetzt);
  const aus = new Map<number, Abweichung>();
  for (const [i, p] of liste.entries()) {
    if (stelle === null || i + 1 > stelle) continue;
    const g = gelaufen.get(p.id);
    if (!g || !g.gemessen || p.weggelassen || p.liedOhneDauer) continue;
    const sek = Math.round(p.dauerSek - g.ms / 1000) + 0; // `+ 0`: kein „−0“
    // Ein laufender Punkt gehört erst dazu, wenn er überzieht – vorher gibt es nichts zu verbuchen.
    if (g.laeuft && sek >= 0) continue;
    aus.set(p.id, { sek, laeuft: g.laeuft });
  }
  return aus;
}

/** **„Warum“** (A14): die (höchstens) drei Punkte mit der größten Abweichung, Plus oder Minus; bei Gleichstand der frühere. */
export function warumPunkte(
  liste: readonly LivePunkt[],
  abweichung: ReadonlyMap<number, Abweichung>,
  anzahl = 3,
): { punkt: LivePunkt; sek: number }[] {
  return liste
    .flatMap((punkt, i) => {
      const a = abweichung.get(punkt.id);
      return a && a.sek !== 0 ? [{ punkt, sek: a.sek, i }] : [];
    })
    .sort((x, y) => Math.abs(y.sek) - Math.abs(x.sek) || x.i - y.i)
    .slice(0, anzahl)
    .map(({ punkt, sek }) => ({ punkt, sek }));
}

/** Auf die Minute gerundet – wie die Uhrzeiten im Ablauf; EINE Rundung für Ende und Beginn „voraussichtlich“. */
const aufMinute = (ms: number) => Math.round(ms / 60_000) * 60_000;

/**
 * **Mit welchem Zeitkonto die Voraussicht für den Punkt `p` rechnet** (Alwin 25.12.2026): Läuft noch der Vorlauf
 * (`jetzt.vorBeginn`), beginnt nach ihm nichts früher als geplant – ein Vorsprung aus dem Vorlauf zählt für die Punkte
 * ab Beginn nicht, ein Rückstand schiebt sie nach hinten. Punkte im Vorlauf selbst und alles nach dem Beginn dürfen
 * früher werden.
 */
export const voraussichtKonto = (p: LivePunkt, konto: number, jetzt: LivePunkt | null): number =>
  jetzt?.vorBeginn === true && !p.vorBeginn ? Math.min(konto, 0) : konto;

/** Voraussichtlicher Beginn eines kommenden Punkts (ms, sekundengenau): Plan-Beginn minus `voraussichtKonto`. */
const voraussichtBeginn = (
  planBeginn: number,
  p: LivePunkt,
  konto: number,
  jetzt: LivePunkt | null,
) => planBeginn - voraussichtKonto(p, konto, jetzt) * 1000;

/**
 * **„Ende voraussichtlich“** (A14): Plan-Ende minus Zeitkonto – „wenn der Rest nach Plan läuft“. Auf die Minute gerundet
 * (wie die Uhrzeiten im Ablauf). `null` ohne Konto oder ohne Plan-Zeit. Gerechnet wie der „voraussichtliche Beginn“ je
 * Punkt (`beginnJePunkt`): Mit `jetzt` im Vorlauf zählt ein Vorsprung nicht; `konto` in der Antwort ist das, womit
 * gerechnet wurde.
 */
export function prognose(
  liste: readonly LivePunkt[],
  konto: number | null,
  jetzt: LivePunkt | null = null,
): { ende: number; plan: number; konto: number } | null {
  const plan = planEnde(liste);
  const letzter = letzterPlanPunkt(liste);
  if (plan === null || !letzter || konto === null) return null;
  const beginn = voraussichtBeginn(letzter.planBeginn, letzter, konto, jetzt);
  return {
    ende: aufMinute(beginn + letzter.dauerSek * 1000),
    plan: aufMinute(plan),
    konto: voraussichtKonto(letzter, konto, jetzt),
  };
}

/**
 * Die zweite Zeit unter der geplanten Uhrzeit eines Punkts: wann er **wirklich** begonnen hat (ms, ungerundet) bzw.
 * **voraussichtlich** beginnt (auf die Minute gerundet).
 */
export interface PunktBeginn {
  art: 'tatsaechlich' | 'voraussichtlich';
  ms: number;
  /** Gegen den Plan-Beginn – `spaeter` ist dieselbe Seite wie ein Rückstand im Zeitkonto. */
  richtung: 'spaeter' | 'frueher';
}

/** Erst ab dieser Abweichung vom Plan gibt es eine zweite Zeit. */
export const BEGINN_ABWEICHUNG_MS = 60_000;

/**
 * **Mit welchem Lauf etwas wirklich begann** – die EINE Regel für den Beginn eines Punkts (`beginnJePunkt`) und des ganzen
 * Live (`rueckblickAus`). Anlass: Gottesdienst 27.12.2026, „Abschluss“ stand 40 s zu früh offen, danach lief die Predigt noch
 * 43 Minuten – gezeigt wurde der frühe Klick.
 *
 * Der erste Kandidat gilt, bis es zurückging und die **früheren Punkte danach länger dran waren** als alles ab `platzAb`
 * seit dem Beginn – dann war der Klick verfrüht, und der nächste Kandidat ist der Beginn. Nur „nach dem letzten früheren
 * Punkt“ reicht nicht: Wer mitten in der Predigt kurz auf „Zurück“ kommt, verschöbe sonst ihren Beginn. Gibt es danach
 * keinen Kandidaten mehr, bleibt der bisherige.
 *
 * Früher heißt: vor `platzAb` im heutigen Ablauf (`liste`, auch nach dem Umsortieren). „Nicht gestartet“ liegt vor allen
 * Punkten, „Ende“ danach; inzwischen gelöschte Punkte zählen nicht.
 */
export function beginnLauf(
  laeufe: readonly Lauf[],
  liste: readonly LivePunkt[],
  platzAb: number,
  kandidat: (l: Lauf) => boolean,
): Lauf | null {
  const platz = new Map(liste.map((p, i) => [p.id, i]));
  let beginn: Lauf | null = null;
  let vorsprungMs = 0; // seit `beginn`: Zeit ab `platzAb` minus Zeit davor
  for (const l of laeufe) {
    if (kandidat(l) && (beginn === null || vorsprungMs < 0)) {
      beginn = l;
      vorsprungMs = 0;
    }
    const wo =
      l.punktId !== null ? platz.get(l.punktId) : l.stelle < 1 ? -1 : Number.POSITIVE_INFINITY;
    if (beginn === null || wo === undefined) continue;
    vorsprungMs += wo < platzAb ? -dauerMs(l) : dauerMs(l);
  }
  return beginn;
}

/**
 * **Der tatsächliche bzw. voraussichtliche Beginn je Punkt** (Alwin 25.12.2026: „wann es tatsächlich beginnen wird“) –
 * nur, was mindestens eine Minute vom Plan abweicht. Schlüssel ist die Punkt-ID.
 *  - Erledigte und der laufende Punkt: der Beginn eines brauchbaren Laufs, bei mehreren nach `beginnLauf`. Ein Lauf vor dem
 *    Termintag oder nur durchgeklickt zählt nicht; ein überlanger schon (nur seine Dauer ist unbrauchbar, der Beginn war ein
 *    Klick). Der laufende Punkt ohne jeden Lauf im Verlauf beginnt mit `seit` des wirksamen Stands.
 *  - Kommende: Plan-Beginn minus Zeitkonto (`voraussichtBeginn`), auch nach „Zurück“, wenn sie schon einmal liefen.
 *  - Nichts ohne Start (auch wenn es nach der Uhr ein Konto gibt), für weggelassene Punkte und ohne Plan-Zeit. Nach einem
 *    Start vor dem Termintag gibt es keine Voraussicht – das Konto zählt dann Tage.
 *
 * `stelle` = die laufende Stelle (1…n), am Ende n + 1, ohne Start `null`. `stand` ist der wirksame Stand.
 */
export function beginnJePunkt(e: {
  liste: readonly LivePunkt[];
  laeufe: readonly Lauf[];
  stand: LiveStand | null;
  stelle: number | null;
  konto: number | null;
  termintag: number;
}): Map<number, PunktBeginn> {
  const { liste, laeufe, stand, stelle, termintag } = e;
  const aus = new Map<number, PunktBeginn>();
  if (stelle === null) return aus;
  const jetzt = liste[stelle - 1] ?? null;
  const seit = stand?.seit ?? null;
  const konto = seit !== null && seit >= termintag ? e.konto : null;
  for (const [i, p] of liste.entries()) {
    if (p.planBeginn === null) continue; // auch weggelassene haben keine
    let art: PunktBeginn['art'] = 'tatsaechlich';
    let roh: number | null = null;
    if (i + 1 <= stelle) {
      const lauf = beginnLauf(
        laeufe,
        liste,
        i,
        (l) =>
          l.punktId === p.id &&
          l.nichtGemessen !== 'vorTermin' &&
          l.nichtGemessen !== 'durchgeklickt',
      );
      if (lauf) roh = lauf.seit;
      else if (i + 1 === stelle && konto !== null && !laeufe.some((l) => l.punktId === p.id))
        roh = seit;
    } else if (jetzt && konto !== null) {
      art = 'voraussichtlich';
      roh = voraussichtBeginn(p.planBeginn, p, konto, jetzt);
    }
    // Die Schwelle gilt ungerundet – gerundet würden schon 31 s zu einer Minute.
    if (roh === null || Math.abs(roh - p.planBeginn) < BEGINN_ABWEICHUNG_MS) continue;
    const ms = art === 'voraussichtlich' ? aufMinute(roh) : roh;
    aus.set(p.id, { art, ms, richtung: roh > p.planBeginn ? 'spaeter' : 'frueher' });
  }
  return aus;
}

/**
 * Was die Live-Liste je Punkt als **Dauer** zeigt (Alwin 07.12.2026, Gottesdienst 06.12.: „mir fehlt die Dauer der einzelnen Punkte“):
 *  - `plan`: noch nicht dran (oder ohne bekannten Lauf) – die geplante Dauer, grau.
 *  - `laeuft`: der aktuelle Punkt – gelaufene Zeit gegen den **ursprünglichen** Plan (`addseconds` ändert nur den Kreis, A13);
 *    kein ± (A14) – ein Überziehen steht im „Warum“ und im Kreis.
 *  - `gelaufen`: erledigt – gelaufene Zeit und ±; `gemessen: false` (vor dem Termintag, überlang, durchgeklickt) zeigt „–“ statt ±.
 * Weggelassene Punkte und Lieder ohne Dauer haben keinen Eintrag. Gelaufen und ± kommen aus `gelaufenJePunkt` und `abweichungen` –
 * dieselbe Rechnung wie Rückblick und Ø (T8). Hat der laufende Punkt noch keinen Lauf im Verlauf (kein Gerät mit Schreibrecht hat
 * ihn festgehalten), zählt er ab `stand.seit`. `stand` ist der wirksame Stand (`wirksamerStand`).
 */
export type PunktDauer =
  | { art: 'plan'; planSek: number }
  | { art: 'laeuft'; planSek: number; gelaufenSek: number }
  | {
      art: 'gelaufen';
      planSek: number;
      gelaufenSek: number;
      pm: number | null;
      gemessen: boolean;
      /** Die Dauer ist nachgetragen (`Korrektur`) – die Anzeige trägt das Etikett „nachgetragen“. */
      nachgetragen: boolean;
    };

export function dauerJePunkt(
  liste: readonly LivePunkt[],
  laeufe: readonly Lauf[],
  jetzt: number,
  stand: LiveStand | null,
): Map<number, PunktDauer> {
  const stelle = stand?.stelle ?? null;
  const gelaufen = gelaufenJePunkt(laeufe, jetzt);
  const abw = abweichungen(liste, laeufe, jetzt, stelle);
  const korrigiert = new Set(laeufe.flatMap((l) => (l.nachgetragen ? [l.punktId] : [])));
  const aus = new Map<number, PunktDauer>();
  for (const [i, p] of liste.entries()) {
    if (p.weggelassen || p.liedOhneDauer) continue;
    const planSek = p.dauerSek;
    const pos = i + 1;
    const g = gelaufen.get(p.id);
    const pm = abw.get(p.id)?.sek ?? null;
    if (stelle !== null && pos === stelle) {
      // Kein ± am laufenden Punkt (A14) – ein Überziehen steht im „Warum“ und im Kreis.
      const ms = g ? g.ms : stand?.seit != null ? jetzt - stand.seit : 0;
      aus.set(p.id, { art: 'laeuft', planSek, gelaufenSek: Math.max(0, Math.round(ms / 1000)) });
    } else if (stelle !== null && pos < stelle && g) {
      aus.set(p.id, {
        art: 'gelaufen',
        planSek,
        gelaufenSek: Math.round(g.ms / 1000),
        pm,
        gemessen: g.gemessen,
        nachgetragen: korrigiert.has(p.id),
      });
    } else {
      aus.set(p.id, { art: 'plan', planSek });
    }
  }
  return aus;
}

// ── Festhalten ───────────────────────────────────────────────────────────────

/** Der Wechsel auf `stelle` zum Zeitpunkt `zeit` – mit Punkt-ID und Titel aus der Liste. */
export function wechselAus(
  liste: readonly LivePunkt[],
  stelle: number,
  zeit: number,
  zusatzDavor?: number,
): Wechsel {
  const p = stelle >= 1 ? liste[stelle - 1] : undefined;
  return {
    stelle,
    punktId: p?.id ?? null,
    titel: p?.title ?? '',
    zeit,
    ...(zusatzDavor === undefined ? {} : { zusatzDavor }),
    ...(p?.lied === true ? { lied: true as const } : {}),
    ...(p?.lied === true && p.liedId !== undefined ? { liedId: p.liedId } : {}),
    ...(p?.lied === true && p.liedName ? { liedName: p.liedName } : {}),
  };
}

/**
 * **Der Wechsel „Zurücksetzen“** (Alwin 03.12.2026): Stelle 0 mit dem Vermerk `reset` – `laeufeAus` verwirft damit alles davor.
 * Er trägt den `switchdate`, den ChurchTools nach dem Zurücksetzen nennt (`neu`, damit `nachzutragen` ihn nicht noch einmal
 * einträgt); ist der nicht neuer als alles, was schon im Verlauf steht (oder fehlt er), kommt er eine Millisekunde danach – bei
 * gleichem Zeitpunkt würde der Reset VOR den bisherigen Wechseln sortiert und nichts verwerfen. `vorher` = der Stand davor.
 */
export function resetWechsel(
  verlauf: readonly Wechsel[],
  vorher: LiveStand | null,
  neu: LiveStand,
  jetzt: number,
): Wechsel {
  const letzte = Math.max(0, vorher?.seit ?? 0, ...verlauf.map((w) => w.zeit));
  const zeit = Math.max(neu.seit ?? jetzt, letzte + 1);
  return { ...wechselAus([], 0, zeit), reset: true };
}

/** Was ein Fehlklick-Ausgleich braucht: bis wann der Punkt schon lief und welche Zusatzzeit er hatte. */
export interface Fortsetzung {
  seit: number;
  zusatzSek: number;
  /** Auf dieses `addseconds` ist auszugleichen: alte Zusatzzeit − schon gelaufene Sekunden. */
  ausgleich: number;
}

/**
 * **Was ein Klick festhält** (T4/T9): Ist der Wechsel von `vorher` auf `neu` ein Wechsel (anderer Zeitpunkt oder Stelle),
 * kommt er in den Verlauf – und, falls der verlassene Punkt noch fehlt (das Gerät war nicht dabei), auch dieser. Dazu die
 * Fehlklick-Prüfung: Wird der Wechsel nach der Regel (`laeufeAus`) zur Fortsetzung, steht in `fortsetzung`, worauf CT per
 * `addseconds` auszugleichen ist. `vorherZusatz` = wirksame Zusatzzeit des verlassenen Punkts (`wirksamerStand`).
 */
export function wechselBeiKlick(
  verlauf: readonly Wechsel[],
  liste: readonly LivePunkt[],
  vorher: LiveStand | null,
  vorherZusatz: number,
  neu: LiveStand,
): { neue: Wechsel[]; fortsetzung: Fortsetzung | null } {
  if (neu.stelle === null || neu.seit === null) return { neue: [], fortsetzung: null };
  if (vorher && vorher.stelle === neu.stelle && vorher.seit === neu.seit) {
    return { neue: [], fortsetzung: null };
  }
  const neue: Wechsel[] = [];
  if (vorher && vorher.stelle !== null && vorher.seit !== null) {
    if (!hatWechsel(verlauf, vorher.seit, vorher.stelle)) {
      neue.push(wechselAus(liste, vorher.stelle, vorher.seit));
    }
  }
  const wechsel = wechselAus(liste, neu.stelle, neu.seit, vorher ? vorherZusatz : undefined);
  neue.push(wechsel);
  const l = laeufeAus(zusammenfuehren(verlauf, neue)).laeufe;
  const letzter = l[l.length - 1];
  if (!letzter || !letzter.fortgesetzt || letzter.oeffnung !== neu.seit) {
    return { neue, fortsetzung: null };
  }
  return {
    neue,
    fortsetzung: {
      seit: letzter.seit,
      zusatzSek: letzter.zusatzSek,
      ausgleich: Math.round(letzter.zusatzSek - (neu.seit - letzter.seit) / 1000) + 0,
    },
  };
}

/**
 * **Was ein offenes Live-Gerät nachträgt**: Steht der Stand von ChurchTools (Stelle + `switchdate`) noch nicht im Verlauf –
 * jemand hat in der CT-App oder im CT-Web geschaltet, oder das klickende Gerät hat es nicht geschafft –, ist es dieser eine
 * Wechsel. Gleicher `switchdate` und gleiche Stelle = derselbe Wechsel, also kein Doppel. `davorZusatz` = die Zusatzzeit des
 * Punkts davor, wenn das Gerät ihn gesehen hat.
 */
export function nachzutragen(
  verlauf: readonly Wechsel[],
  liste: readonly LivePunkt[],
  stand: LiveStand | null,
  davorZusatz?: number,
): Wechsel | null {
  if (!stand || stand.stelle === null || stand.seit === null) return null;
  if (hatWechsel(verlauf, stand.seit, stand.stelle)) return null;
  return wechselAus(liste, stand.stelle, stand.seit, davorZusatz);
}

// ── Einträge am Verlauf: je Schlüssel gilt der neueste ──────────────────────
//
// Die gemeinsame Mechanik für „Aus dem Schnitt nehmen“ (`Ausnahme`) und „Dauer nachtragen“ (`Korrektur`): Jeder Eintrag trägt
// einen Zeitpunkt, je Schlüssel gilt der neueste; eine Rücknahme ist selbst ein Eintrag mit neuerem Zeitpunkt (ein Löschen käme
// gegen ein Gerät, das den alten Eintrag noch kennt, beim Zusammenführen nicht durch). So schreiben sich zwei Geräte nichts weg.

interface Eintragsart<T extends { zeit: number }> {
  schluessel: (x: T) => string;
  /** Bei gleichem Zeitpunkt: gewinnt `x` gegen `da`? (Damit ist das Ergebnis auf jedem Gerät dasselbe.) */
  vorrang: (x: T, da: T) => boolean;
  /** Sagen beide dasselbe? */
  gleich: (a: T, b: T) => boolean;
}

function eintraegeZusammenfuehren<T extends { zeit: number }>(
  art: Eintragsart<T>,
  a: readonly T[],
  b: readonly T[],
): T[] {
  const karte = new Map<string, T>();
  for (const x of [...a, ...b]) {
    const da = karte.get(art.schluessel(x));
    if (!da || x.zeit > da.zeit || (x.zeit === da.zeit && art.vorrang(x, da))) {
      karte.set(art.schluessel(x), { ...x });
    }
  }
  return [...karte.values()];
}

/** Ein Zeitpunkt, der **sicher neuer** ist als der bisherige Eintrag – auch wenn die Uhr dieses Geräts nachgeht. */
function neuerZeitpunkt<T extends { zeit: number }>(
  art: Eintragsart<T>,
  bisher: readonly T[],
  neu: T,
  jetzt: number,
): number {
  const alt = bisher.find((x) => art.schluessel(x) === art.schluessel(neu));
  return alt ? Math.max(jetzt, alt.zeit + 1) : jetzt;
}

/** Steckt jeder Eintrag aus `neue` in `verlauf` – oder steht dort schon ein neuerer (bzw. gleich alter mit Vorrang)? */
function eintraegeEnthalten<T extends { zeit: number }>(
  art: Eintragsart<T>,
  verlauf: readonly T[],
  neue: readonly T[],
): boolean {
  return neue.every((n) => {
    const w = verlauf.find((x) => art.schluessel(x) === art.schluessel(n));
    return (
      !!w && (w.zeit > n.zeit || (w.zeit === n.zeit && (art.gleich(w, n) || art.vorrang(w, n))))
    );
  });
}

// ── Aus dem Schnitt nehmen (A9, L4-4) ────────────────────────────────────────

/**
 * **Eine Markierung „nicht im Schnitt“** am Verlauf eines Termins (A9): `punkt` = ein Punkt (ID), `null` = der ganze Termin.
 * `aus: true` nimmt heraus, `aus: false` ist die **Rücknahme** – sie bleibt als Eintrag stehen und trägt einen neueren
 * Zeitpunkt: So kommt sie auch gegen ein Gerät durch, das noch die alte Markierung kennt (ein Löschen käme nicht durch, die
 * alte Markierung wöge es beim Zusammenführen wieder auf). Je Schlüssel gilt die **neueste** Markierung.
 */
export interface Ausnahme {
  punkt: number | null;
  /** Wann markiert wurde (ms, Uhr des Geräts) – bestimmt, welche von zwei Markierungen gilt. */
  zeit: number;
  aus: boolean;
}

const AUSNAHME: Eintragsart<Ausnahme> = {
  schluessel: (a) => (a.punkt === null ? 'termin' : String(a.punkt)),
  // Bei gleichem Zeitpunkt gewinnt „heraus“ – nie geht eine Markierung verloren, nur weil zwei Geräte gleichzeitig schrieben.
  vorrang: (x, da) => x.aus && !da.aus,
  gleich: (a, b) => a.aus === b.aus,
};

/**
 * **Zwei Stände der Markierungen zu einem**: je Punkt (bzw. Termin) die neuere; bei gleichem Zeitpunkt gewinnt „heraus“ –
 * nie geht eine Markierung verloren, nur weil zwei Geräte im selben Augenblick schrieben.
 */
export function ausnahmenZusammenfuehren(
  a: readonly Ausnahme[],
  b: readonly Ausnahme[],
): Ausnahme[] {
  return eintraegeZusammenfuehren(AUSNAHME, a, b).sort(
    (x, y) => (x.punkt ?? -1) - (y.punkt ?? -1) || x.zeit - y.zeit,
  );
}

/**
 * **Eine Markierung setzen** (`aus`) – sie bekommt einen Zeitpunkt, der **sicher neuer** ist als die bisherige (auch wenn die
 * Uhr dieses Geräts nachgeht), damit die Rücknahme gegen die Markierung immer gewinnt.
 */
export function ausnahmeSetzen(
  bisher: readonly Ausnahme[],
  punkt: number | null,
  aus: boolean,
  jetzt: number,
): Ausnahme[] {
  const zeit = neuerZeitpunkt(AUSNAHME, bisher, { punkt, zeit: jetzt, aus }, jetzt);
  return ausnahmenZusammenfuehren(bisher, [{ punkt, zeit, aus }]);
}

/** Was gilt: ist der ganze Termin heraus, und welche Punkte (IDs). */
export function ausgenommen(ausnahmen: readonly Ausnahme[]): {
  termin: boolean;
  punkte: ReadonlySet<number>;
} {
  return {
    termin: ausnahmen.some((x) => x.punkt === null && x.aus),
    punkte: new Set(ausnahmen.flatMap((x) => (x.punkt !== null && x.aus ? [x.punkt] : []))),
  };
}

/** Steckt jede Markierung aus `neue` in `verlauf` – oder steht dort schon eine neuere für denselben Schlüssel? */
export function ausnahmenEnthalten(
  verlauf: readonly Ausnahme[],
  neue: readonly Ausnahme[],
): boolean {
  // Bei gleichem Zeitpunkt gilt „heraus“ (`ausnahmenZusammenfuehren`) – dann ist auch eine gleichzeitige Rücknahme „drin“.
  return eintraegeEnthalten(AUSNAHME, verlauf, neue);
}

// ── Dauer nachtragen (Alwin 20./21.12.2026) ──────────────────────────────────

/**
 * **Eine nachgetragene Dauer** am Verlauf eines Termins (Fund aus dem Gottesdienst am 20.12.2026: zwei Punkte nicht
 * weitergeklickt, im Verlauf mit 0:01). `sek` = die Dauer des Punkts in Sekunden, `null` = **Rücknahme** („Gemessene Dauer
 * wiederherstellen“) – sie bleibt als Eintrag stehen, wie bei `Ausnahme`. Je Punkt gilt die neueste.
 *
 * **Die Regel (Alwin 21.12.2026: „die Punkte davor rücken“):** Spätere Klicks bleiben echte Messungen. Der Punkt behält sein
 * Ende (den Klick, mit dem es weiterging) und beginnt entsprechend früher (bzw. später, wenn man kürzt); **alles davor bis zum
 * Live-Beginn rückt mit**, die Dauern dort bleiben. Damit erben ±, „Warum“, Rückblick (auch der Beginn) und „Ø bisher“ die
 * Korrektur ohne eigene Rechnung. Zeitkonto, „Ende voraussichtlich“ und die Restzeit rechnen nur mit dem laufenden Punkt –
 * sie ändert die Korrektur nicht. ChurchTools' eigene Live-Agenda bleibt, wie geklickt (`switchdate` lässt sich nicht
 * zurückschreiben). Nur Punkte, die schon einmal dran waren und gerade nicht laufen.
 */
export interface Korrektur {
  punkt: number;
  /** Wann eingetragen (ms, Uhr des Geräts) – bestimmt, welche von zwei Korrekturen gilt. */
  zeit: number;
  /** Die Dauer in Sekunden; `null` = zurückgenommen. */
  sek: number | null;
}

const KORREKTUR: Eintragsart<Korrektur> = {
  schluessel: (k) => String(k.punkt),
  // Gleicher Zeitpunkt (zwei Geräte im selben Augenblick): die längere Dauer, eine Rücknahme zuletzt – auf jedem Gerät gleich.
  vorrang: (x, da) => (x.sek ?? -1) > (da.sek ?? -1),
  gleich: (a, b) => a.sek === b.sek,
};

/** **Zwei Stände der Korrekturen zu einem** – je Punkt die neuere (`eintraegeZusammenfuehren`). */
export function korrekturenZusammenfuehren(
  a: readonly Korrektur[],
  b: readonly Korrektur[],
): Korrektur[] {
  return eintraegeZusammenfuehren(KORREKTUR, a, b).sort((x, y) => x.punkt - y.punkt);
}

/** **Eine Dauer nachtragen** (`sek`) oder zurücknehmen (`null`) – mit einem Zeitpunkt, der sicher neuer ist als der bisherige. */
export function korrekturSetzen(
  bisher: readonly Korrektur[],
  punkt: number,
  sek: number | null,
  jetzt: number,
): Korrektur {
  const neu: Korrektur = { punkt, zeit: jetzt, sek: sek === null ? null : Math.round(sek) };
  return { ...neu, zeit: neuerZeitpunkt(KORREKTUR, bisher, neu, jetzt) };
}

/** Steckt jede Korrektur aus `neue` in `verlauf` – oder steht dort schon eine neuere für denselben Punkt? */
export function korrekturenEnthalten(
  verlauf: readonly Korrektur[],
  neue: readonly Korrektur[],
): boolean {
  return eintraegeEnthalten(KORREKTUR, verlauf, neue);
}

/** Was gilt: je Punkt (ID) die nachgetragene Dauer in Sekunden – zurückgenommene fehlen. */
export function nachgetragen(korrekturen: readonly Korrektur[]): Map<number, number> {
  const aus = new Map<number, number>();
  for (const k of korrekturenZusammenfuehren([], korrekturen)) {
    if (k.sek !== null && k.sek >= 0) aus.set(k.punkt, k.sek);
  }
  return aus;
}

/**
 * Die Korrekturen auf die Läufe anwenden (in `laeufeAus`, nach der Fehlklick-Regel) – siehe `Korrektur`. Von hinten nach vorn:
 * Der **letzte abgeschlossene** Lauf eines Punkts bekommt so viel Zeit, dass alle abgeschlossenen Läufe des Punkts zusammen die
 * nachgetragene Dauer ergeben (bei „Neu starten“ mehrere); sein Ende bleibt, sein Beginn rückt, und um genau so viel rücken alle
 * Läufe davor. Läuft der Punkt gerade (offener Lauf), wirkt seine Korrektur nicht – die Restzeit bleibt, wie geklickt.
 */
function nachtragenAnwenden(laeufe: Lauf[], dauer: ReadonlyMap<number, number>): void {
  if (dauer.size === 0) return;
  const laeuftGerade = new Set(
    laeufe.flatMap((l) => (l.bis === null && l.punktId !== null ? [l.punktId] : [])),
  );
  const erledigt = new Set<number>();
  for (let k = laeufe.length - 1; k >= 0; k--) {
    const l = laeufe[k];
    if (l.punktId === null || l.bis === null || erledigt.has(l.punktId)) continue;
    erledigt.add(l.punktId);
    const sek = dauer.get(l.punktId);
    if (sek === undefined || laeuftGerade.has(l.punktId)) continue;
    // Frühere Läufe desselben Punkts zählen mit – und gelten ebenfalls als nachgetragen, damit die Summe die eingetragene Dauer
    // ist (ein „durchgeklickter“ oder „überlanger“ früherer Lauf fiele sonst heraus).
    let andere = 0;
    for (let j = 0; j < k; j++) {
      const x = laeufe[j];
      if (x.punktId !== l.punktId || x.bis === null) continue;
      andere += x.bis - x.seit;
      x.nachgetragen = true;
    }
    const neuSeit = l.bis - Math.max(0, sek * 1000 - andere);
    const verschiebung = neuSeit - l.seit;
    l.seit = neuSeit;
    l.nachgetragen = true;
    for (let j = 0; j < k; j++) {
      laeufe[j].seit += verschiebung;
      if (laeufe[j].bis !== null) laeufe[j].bis = (laeufe[j].bis as number) + verschiebung;
    }
  }
}

/** Was das Fenster „Dauer nachtragen“ vorab zeigt: wann der Punkt endet (bleibt), wann er und Live dann beginnen. */
export interface NachtragenVorschau {
  /** Ende des Punkts (ms) – der Klick, mit dem es weiterging; bleibt. */
  ende: number;
  seitVorher: number;
  seitNachher: number;
  /** Beginn von Live (erster Lauf eines Punkts) vorher und nachher (ms). */
  liveVorher: number;
  liveNachher: number;
}

/**
 * **Die Vorschau im Fenster „Dauer nachtragen“** – dieselbe Rechnung wie die Anzeige (`laeufeAus` mit und ohne die neue
 * Korrektur). `null`, wenn der Punkt keinen abgeschlossenen Lauf hat oder gerade läuft (dann gibt es nichts nachzutragen).
 */
export function nachtragenVorschau(
  verlauf: readonly Wechsel[],
  optionen: LaeufeOptionen,
  punkt: number,
  sek: number,
): NachtragenVorschau | null {
  const vorher = laeufeAus(verlauf, optionen).laeufe;
  const korrekturen = korrekturenZusammenfuehren(optionen.korrekturen ?? [], [
    { punkt, zeit: Number.MAX_SAFE_INTEGER, sek },
  ]);
  const nachher = laeufeAus(verlauf, { ...optionen, korrekturen }).laeufe;
  const letzter = (ls: Lauf[]) => ls.filter((l) => l.punktId === punkt && l.bis !== null).at(-1);
  const v = letzter(vorher);
  const n = letzter(nachher);
  if (!v || !n || !n.nachgetragen || v.bis === null) return null;
  const live = (ls: Lauf[]) => ls.find((l) => l.punktId !== null)?.seit ?? v.seit;
  return {
    ende: v.bis,
    seitVorher: v.seit,
    seitNachher: n.seit,
    liveVorher: live(vorher),
    liveNachher: live(nachher),
  };
}

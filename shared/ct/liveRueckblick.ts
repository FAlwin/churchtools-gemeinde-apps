/**
 * **Rückblick und Schnitt des Live-Verlaufs** (Live-Ansicht 2, L4-4, Alwin 23.11.2026, A6/A8/A9/A18, T5): was nach dem Live
 * aus dem Verlauf eines Termins (`liveVerlauf.ts`) und aus den Verläufen aller bisherigen Termine zu zeigen ist. Auch hier
 * rechnet **nur diese Datei** (T8); die Anzeige zeigt nur.
 *
 *  - `terminBeendet`: Live ist zu Ende, wenn zuletzt der „Ende“-Wechsel stand (nicht, wenn danach wieder zurückgegangen wurde).
 *    Ohne Ende kennt man die Dauer des letzten Punkts nicht – dann gibt es keinen Rückblick und der Termin zählt auch
 *    nicht für den Schnitt (sonst verfälschte ein vergessenes „Ende“ ihn).
 *  - `rueckblickAus`: Beginn und Ende gegen den Plan, am meisten eingeholt/überzogen, je Punkt Plan / Gelaufen / ±. Die
 *    gelaufene Dauer ist dieselbe Rechnung wie beim ± in der Live-Ansicht (`gelaufenJePunkt` / `abweichungen`).
 *    **Nicht gemessene Punkte** (Alwin 03.12.2026, `Lauf.nichtGemessen` in `liveVerlauf.ts`: vor dem Termintag, überlang,
 *    durchgeklickt) behalten ihre Zeile und ihr „Gelaufen“, haben aber kein ± (`abweichungSek` `null`, „—“) und zählen nicht für
 *    „am meisten eingeholt/überzogen“. Ist der erste Lauf nach dem Vorlauf nicht gemessen, ist der Beginn unbekannt (`beginn: null`).
 *    `ab` (`termintagBeginn`) kennt nur der Aufrufer, der den Termin kennt – für den Rückblick eines Termins, nicht für den Ø.
 *  - `schnittAus`: **Ø bisher** (T5) – beim Anzeigen aus allen Verläufen gerechnet, kein zweiter Speicher. Schlüssel ist
 *    der Punkt-Titel, **alle Lieder zählen zusammen als „Lied“**. Es zählen nur Termine mit Ende, ohne die aus dem Schnitt
 *    genommenen (ganzer Termin oder einzelner Punkt, A9) und nur Punkte, deren Titel im Verlauf steht (bei Überlänge
 *    entfallen die Titel, `liveVerlaufSpeicher.ts`) – und nur **gemessene** Punkte (siehe oben). Der Ø kennt weder den Termintag noch
 *    die Plan-Dauer je Termin: Er wendet Reset, „überlang“ (nur die 3 Stunden) und „durchgeklickt“ an, nicht „vor dem Termintag“.
 *  - `dauerUebersicht`: **Dauer der Ablaufpunkte** (Alwin 21.12.2026) – dieselbe Prüfung je Termin wie der Ø (`gemessenePunkte`),
 *    dazu je Lied (Lied-ID aus dem Verlauf, bei älteren Verläufen aus dem nachgelesenen Ablauf), kürzester/längster Lauf und
 *    auffällige Läufe. Der Ø beim Planen bleibt davon unberührt: „Lied“ zählt dort weiter alle Lieder zusammen.
 */
import { endeStelle, planEnde, type LivePunkt } from './liveAgenda';
import type { CtAgendaItem } from './typen';
import {
  abweichungen,
  ausgenommen,
  gelaufenJePunkt,
  beginnLauf,
  laeufeAus,
  type Ausnahme,
  type Korrektur,
  type Lauf,
  type Wechsel,
} from './liveVerlauf';

/** Der Verlauf eines Termins samt Markierungen, wie der Speicher ihn liefert. */
export interface VerlaufTermin {
  wechsel: readonly Wechsel[];
  ausnahmen: readonly Ausnahme[];
  /** Nachgetragene Dauern (Alwin 21.12.2026) – fehlt bei Ständen ohne. */
  korrekturen?: readonly Korrektur[];
}

/** Ist Live zu Ende? Zuletzt steht der Lauf „Ende“ (Stelle ≥ 1 ohne Punkt) und ist noch offen. */
export function terminBeendet(laeufe: readonly Lauf[]): boolean {
  const l = laeufe[laeufe.length - 1];
  return !!l && l.stelle >= 1 && l.punktId === null && l.bis === null;
}

/**
 * Der Schlüssel, unter dem ein Punkt im Schnitt zählt: alle Lieder gemeinsam (`lied`), sonst der Titel (ohne Groß-/Klein-
 * schreibung und Randleerzeichen). `null` ohne Titel – so ein Punkt zählt nicht.
 */
export function schnittSchluessel(titel: string, lied: boolean): string | null {
  if (lied) return 'lied';
  const t = titel.trim().toLocaleLowerCase('de');
  return t === '' ? null : `titel:${t}`;
}

export interface SchnittWert {
  /** Durchschnitt in Sekunden (gerundet). */
  sek: number;
  /** Aus wie vielen Terminen. */
  n: number;
}
export type Schnitt = ReadonlyMap<string, SchnittWert>;

/** Ein gemessener Punkt eines beendeten Termins – was in „Ø bisher“ und in die „Dauer der Ablaufpunkte“ eingeht. */
export interface GemessenerPunkt {
  punktId: number;
  /** Titel aus dem Verlauf (`''`, wenn er bei Überlänge entfallen ist). */
  titel: string;
  lied: boolean;
  /** Welches Lied – aus dem Verlauf, fehlt bei älteren (siehe `Wechsel.liedId`). */
  liedId?: number;
  liedName?: string;
  /** Beginn des ersten Laufs (ms). */
  seit: number;
  /** Gelaufen (ms), wie `gelaufenJePunkt` es für gemessene Punkte rechnet. */
  ms: number;
  /** Aus dem Schnitt genommen (A9) – der Punkt oder der ganze Termin. */
  ausgenommen: boolean;
}

/**
 * **Die gemessenen Punkte eines Termins** – die EINE Prüfung hinter `schnittAus` und `dauerUebersicht`: `null`, wenn Live nicht mit
 * „Ende“ abgeschlossen ist; sonst jeder Punkt mit mindestens einem gemessenen Lauf. Aus dem Schnitt Genommenes bleibt mit
 * `ausgenommen` drin – die Übersicht zeigt es grau, der Schnitt lässt es weg.
 */
export function gemessenePunkte(v: VerlaufTermin): GemessenerPunkt[] | null {
  const aus = ausgenommen(v.ausnahmen);
  const { laeufe } = laeufeAus(v.wechsel, { korrekturen: v.korrekturen });
  if (!terminBeendet(laeufe)) return null;
  const gelaufen = gelaufenJePunkt(laeufe, 0);
  const erster = new Map<number, Lauf>();
  const lied = new Map<number, { liedId?: number; liedName?: string }>();
  for (const l of laeufe) {
    if (l.punktId === null) continue;
    if (!erster.has(l.punktId)) erster.set(l.punktId, l);
    const da = lied.get(l.punktId) ?? {};
    lied.set(l.punktId, {
      liedId: da.liedId ?? l.liedId,
      liedName: da.liedName || l.liedName,
    });
  }
  const punkte: GemessenerPunkt[] = [];
  for (const [id, g] of gelaufen) {
    const l = erster.get(id);
    if (!l || !g.gemessen) continue;
    const { liedId, liedName } = lied.get(id) ?? {};
    punkte.push({
      punktId: id,
      titel: l.titel,
      lied: l.lied,
      ...(liedId === undefined ? {} : { liedId }),
      ...(liedName ? { liedName } : {}),
      seit: l.seit,
      ms: g.ms,
      ausgenommen: aus.termin || aus.punkte.has(id),
    });
  }
  return punkte;
}

/** **Ø bisher** aus allen Verläufen (T5) – siehe Dateikopf. */
export function schnittAus(verlaeufe: Iterable<VerlaufTermin>): Schnitt {
  const summe = new Map<string, { ms: number; n: number }>();
  for (const v of verlaeufe) {
    for (const p of gemessenePunkte(v) ?? []) {
      if (p.ausgenommen || p.titel === '') continue;
      const schluessel = schnittSchluessel(p.titel, p.lied);
      if (schluessel === null) continue;
      const alt = summe.get(schluessel) ?? { ms: 0, n: 0 };
      summe.set(schluessel, { ms: alt.ms + p.ms, n: alt.n + 1 });
    }
  }
  return new Map(
    [...summe].map(([k, v]) => [k, { sek: Math.round(v.ms / v.n / 1000), n: v.n }] as const),
  );
}

// ── Dauer der Ablaufpunkte (Übersicht über alle Termine, Alwin 21.12.2026) ──────

/** Ein Lied, wie es im Ablauf stand. */
export interface LiedAngabe {
  id: number;
  name: string;
}

/** Die Lieder eines Ablaufs: Punkt-ID → Lied – zum Nachlesen für Verläufe, die das Lied noch nicht kennen. */
export function liederImAblauf(items: readonly CtAgendaItem[]): Map<number, LiedAngabe> {
  return new Map(
    items.flatMap((i) =>
      i.song ? [[i.id, { id: i.song.songId, name: i.song.title.trim() }] as const] : [],
    ),
  );
}

/**
 * **Ein Lauf ist auffällig** („deutlich länger/kürzer“, Entwurf `dauer-ablaufpunkte.html`): mehr als ein Viertel
 * (`AUFFAELLIG_ANTEIL`) **und** mindestens eine Minute (`AUFFAELLIG_SEK`) neben dem **üblichen** Lauf – dem Median, nicht dem Ø: Ein
 * einzelner sehr langer Lauf zöge den Ø so weit hoch, dass er selbst nicht mehr auffiele. Erst ab drei Läufen (`AUFFAELLIG_AB`).
 */
export const AUFFAELLIG_ANTEIL = 0.25;
export const AUFFAELLIG_SEK = 60;
export const AUFFAELLIG_AB = 3;

export type Auffaellig = 'laenger' | 'kuerzer';

export interface DauerLauf {
  terminId: number;
  punktId: number;
  /** Beginn des Laufs (ms) – die Liste steht danach, der jüngste zuerst. */
  seit: number;
  /** Gelaufen (ms) – der Ø rechnet damit, genau wie „Ø bisher“; `sek` ist gerundet für die Anzeige. */
  ms: number;
  sek: number;
  /** Welches Lied (nur in der Zeile „Alle Lieder“ von Belang); `null`, wenn es nicht bekannt ist. */
  liedName: string | null;
  /** Aus dem Schnitt genommen – steht da, zählt aber nirgends. */
  ausgenommen: boolean;
  auffaellig: Auffaellig | null;
}

export interface DauerZeile {
  /** `titel:…` (wie `schnittSchluessel`), `lied` für alle Lieder, `lied:<songId>` für ein Lied. */
  schluessel: string;
  name: string;
  lied: boolean;
  /** Ø in Sekunden (gerundet) über die zählenden Läufe. */
  sek: number;
  /** So oft ist der Punkt gelaufen (zählende Läufe – bei Liedern meist mehrere je Termin). */
  anzahl: number;
  kuerzester: DauerLauf;
  laengster: DauerLauf;
  /** Alle Läufe, auch die aus dem Schnitt genommenen, der jüngste zuerst. */
  laeufe: DauerLauf[];
  laenger: number;
  kuerzer: number;
}

export interface DauerUebersicht {
  /** Die Punkte (ohne Lieder), längster Ø zuerst. */
  punkte: DauerZeile[];
  /** Alle Lieder zusammen – `null` ohne gezählten Lied-Lauf. */
  alleLieder: DauerZeile | null;
  /** Jedes Lied für sich, längster Ø zuerst. */
  lieder: DauerZeile[];
  /** Termine, deren Live mit „Ende“ abgeschlossen ist. */
  termine: number;
  /** Termine mit Live-Verlauf, aber ohne „Ende“ – sie zählen nicht. */
  ohneEnde: number;
  /** Lied-Läufe, bei denen nicht bekannt ist, welches Lied lief – sie zählen nur bei „Alle Lieder“. */
  liedUnbekannt: number;
}

const median = (zahlen: readonly number[]): number => {
  const s = [...zahlen].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function zeileAus(
  schluessel: string,
  name: string,
  lied: boolean,
  laeufe: DauerLauf[],
): DauerZeile | null {
  const zaehlt = laeufe.filter((l) => !l.ausgenommen);
  if (zaehlt.length === 0) return null;
  const ueblich = median(zaehlt.map((l) => l.sek));
  const mit = laeufe
    .map((l): DauerLauf => {
      const d = l.sek - ueblich;
      const auffaellig =
        !l.ausgenommen &&
        zaehlt.length >= AUFFAELLIG_AB &&
        Math.abs(d) >= AUFFAELLIG_SEK &&
        Math.abs(d) > ueblich * AUFFAELLIG_ANTEIL;
      return { ...l, auffaellig: auffaellig ? (d > 0 ? 'laenger' : 'kuerzer') : null };
    })
    .sort((a, b) => b.seit - a.seit);
  const gezaehlt = mit.filter((l) => !l.ausgenommen);
  return {
    schluessel,
    name,
    lied,
    sek: Math.round(gezaehlt.reduce((s, l) => s + l.ms, 0) / gezaehlt.length / 1000),
    anzahl: gezaehlt.length,
    kuerzester: gezaehlt.reduce((a, b) => (b.sek < a.sek ? b : a)),
    laengster: gezaehlt.reduce((a, b) => (b.sek > a.sek ? b : a)),
    laeufe: mit,
    laenger: mit.filter((l) => l.auffaellig === 'laenger').length,
    kuerzer: mit.filter((l) => l.auffaellig === 'kuerzer').length,
  };
}

/** Hat der Verlauf überhaupt einen Punkt, der lief (sonst ist er kein „Termin ohne Ende“, sondern nie gestartet)? */
const liefEtwas = (v: VerlaufTermin) => v.wechsel.some((w) => w.stelle >= 1 && w.punktId !== null);

/**
 * **Die Termine, deren Lieder nachzulesen sind** (Alwin 21.12.2026, „auch rückwirkend“): Verläufe von vor dem Mitschreiben kennen
 * nur „Lied“ – für sie liest die Übersicht den Ablauf (`liederImAblauf`). Nur beendete Termine mit gemessenem Lied ohne ID oder Name.
 */
export function termineZumNachlesen(
  termine: Iterable<{ terminId: number; verlauf: VerlaufTermin }>,
): number[] {
  const ids: number[] = [];
  for (const t of termine) {
    const punkte = gemessenePunkte(t.verlauf);
    if (punkte?.some((p) => p.lied && (p.liedId === undefined || !p.liedName))) {
      ids.push(t.terminId);
    }
  }
  return ids;
}

/**
 * **Dauer der Ablaufpunkte** über alle gegebenen Termine (Alwin 21.12.2026): je Punkt-Titel und je Lied Ø, kürzester und längster
 * Lauf, wie oft, und auffällige Läufe – dazu alle Lieder zusammen. Dieselben Regeln wie „Ø bisher“ (`gemessenePunkte`); anders
 * als dort brauchen Lieder keinen Titel (sie zählen über „Lied“ bzw. die Lied-ID). Welches Lied lief, kommt aus dem Verlauf, sonst
 * aus `nachgelesen` (Termin → Punkt-ID → Lied, nur mit derselben ID oder wenn der Verlauf keine kennt).
 */
export function dauerUebersicht(
  termine: Iterable<{ terminId: number; verlauf: VerlaufTermin }>,
  nachgelesen: ReadonlyMap<number, ReadonlyMap<number, LiedAngabe>> = new Map(),
): DauerUebersicht {
  const gruppen = new Map<
    string,
    { name: string; seit: number; lied: boolean; laeufe: DauerLauf[] }
  >();
  const dazu = (schluessel: string, name: string, lied: boolean, l: DauerLauf) => {
    const g = gruppen.get(schluessel) ?? { name, seit: l.seit, lied, laeufe: [] };
    // Der Name des jüngsten Laufs gilt (ein Titel kann sich in der Schreibweise ändern, ein Lied umbenannt werden).
    if (l.seit >= g.seit) Object.assign(g, { name, seit: l.seit });
    g.laeufe.push(l);
    gruppen.set(schluessel, g);
  };
  let anzahlTermine = 0;
  let ohneEnde = 0;
  let liedUnbekannt = 0;
  for (const { terminId, verlauf } of termine) {
    const punkte = gemessenePunkte(verlauf);
    if (!punkte) {
      if (liefEtwas(verlauf)) ohneEnde++;
      continue;
    }
    anzahlTermine++;
    for (const p of punkte) {
      const basis = {
        terminId,
        punktId: p.punktId,
        seit: p.seit,
        ms: p.ms,
        sek: Math.round(p.ms / 1000),
        ausgenommen: p.ausgenommen,
        auffaellig: null,
      };
      if (!p.lied) {
        const schluessel = schnittSchluessel(p.titel, false);
        if (schluessel !== null)
          dazu(schluessel, p.titel.trim(), false, { ...basis, liedName: null });
        continue;
      }
      const ablauf = nachgelesen.get(terminId)?.get(p.punktId);
      const passt =
        ablauf && (p.liedId === undefined || ablauf.id === p.liedId) ? ablauf : undefined;
      const id = p.liedId ?? passt?.id;
      const name = p.liedName || passt?.name || null;
      const lauf = { ...basis, liedName: name };
      dazu('lied', 'Alle Lieder', true, lauf);
      if (id === undefined) {
        if (!p.ausgenommen) liedUnbekannt++;
      } else {
        dazu(`lied:${id}`, name ?? 'Lied ohne Namen', true, lauf);
      }
    }
  }
  const zeilen = [...gruppen].flatMap(([k, g]) => {
    const z = zeileAus(k, g.name, g.lied, g.laeufe);
    return z ? [z] : [];
  });
  const nachDauer = (a: DauerZeile, b: DauerZeile) =>
    b.sek - a.sek || a.name.localeCompare(b.name, 'de');
  return {
    punkte: zeilen.filter((z) => !z.lied).sort(nachDauer),
    alleLieder: zeilen.find((z) => z.schluessel === 'lied') ?? null,
    lieder: zeilen.filter((z) => z.lied && z.schluessel !== 'lied').sort(nachDauer),
    termine: anzahlTermine,
    ohneEnde,
    liedUnbekannt,
  };
}

export interface RueckblickZeile {
  punkt: LivePunkt;
  /** Geplante Dauer (Sekunden); `null` bei einem Lied ohne Dauer. */
  planSek: number | null;
  gelaufenSek: number;
  /** ±: geplant minus gelaufen (+ gespart, − überzogen); `null` ohne Plan-Zeit. */
  abweichungSek: number | null;
  /** Aus dem Schnitt genommen (A9) – die Zeile bleibt stehen, zählt aber nicht für Ø und die größten Abweichungen. */
  ausgenommen: boolean;
  /** Die Dauer ist nachgetragen (`Korrektur`). */
  nachgetragen: boolean;
}

export interface Rueckblick {
  /**
   * Beginn des Live (erster Punkt nach dem Vorlauf), ± = Plan-Beginn minus tatsächlicher Beginn (+ früher, − später).
   * `null`, wenn der Beginn unbekannt ist (der erste Lauf nach dem Vorlauf ist nicht gemessen).
   */
  beginn: { zeit: number; abweichungSek: number | null } | null;
  /** Das „Ende“ von Live, ± wie beim Beginn gegen das Plan-Ende. */
  ende: { zeit: number; abweichungSek: number | null };
  /** Am meisten eingeholt (größtes Plus) bzw. überzogen (größtes Minus) – nur Punkte, die im Schnitt zählen. */
  eingeholt: { punkt: LivePunkt; sek: number } | null;
  ueberzogen: { punkt: LivePunkt; sek: number } | null;
  /** Alle Punkte, die gelaufen sind, in der Reihenfolge des Ablaufs. */
  zeilen: RueckblickZeile[];
  /** Der ganze Termin ist aus dem Schnitt genommen. */
  terminAusgenommen: boolean;
}

const sekunden = (ms: number) => Math.round(ms / 1000) + 0; // `+ 0`: kein „−0“

/** **Der Rückblick** eines Termins – `null`, solange Live nicht zu Ende ist. */
export function rueckblickAus(
  liste: readonly LivePunkt[],
  verlauf: VerlaufTermin,
  /** Beginn des Termintags (`termintagBeginn`) – Läufe, die davor begannen, zählen nicht als gemessen. */
  ab?: number,
): Rueckblick | null {
  const { laeufe } = laeufeAus(verlauf.wechsel, { ab, liste, korrekturen: verlauf.korrekturen });
  if (!terminBeendet(laeufe)) return null;
  const korrigiert = new Set(laeufe.flatMap((l) => (l.nachgetragen ? [l.punktId] : [])));
  const endeLauf = laeufe[laeufe.length - 1];
  const aus = ausgenommen(verlauf.ausnahmen);
  const gelaufen = gelaufenJePunkt(laeufe, endeLauf.seit);
  const plusminus = abweichungen(liste, laeufe, endeLauf.seit, endeStelle(liste));
  const zeilen: RueckblickZeile[] = liste.flatMap((punkt) => {
    const g = gelaufen.get(punkt.id);
    if (!g) return [];
    return [
      {
        punkt,
        planSek: punkt.liedOhneDauer ? null : punkt.dauerSek,
        gelaufenSek: Math.round(g.ms / 1000),
        abweichungSek: plusminus.get(punkt.id)?.sek ?? null,
        ausgenommen: aus.punkte.has(punkt.id),
        nachgetragen: korrigiert.has(punkt.id),
      },
    ];
  });
  const zaehlt = zeilen.filter((z) => !z.ausgenommen && z.abweichungSek !== null);
  const groesste = (vorzeichen: 1 | -1) =>
    zaehlt
      .filter((z) => z.abweichungSek! * vorzeichen > 0)
      .reduce<RueckblickZeile | null>(
        (best, z) =>
          !best || Math.abs(z.abweichungSek!) > Math.abs(best.abweichungSek!) ? z : best,
        null,
      );
  const mit = (z: RueckblickZeile | null) => (z ? { punkt: z.punkt, sek: z.abweichungSek! } : null);
  // Beginn: der erste gelaufene Punkt nach dem Vorlauf (Soundcheck, Countdown …), sonst der erste überhaupt. Ging es danach
  // noch einmal länger in den Vorlauf zurück, war der Klick verfrüht (`beginnLauf`).
  const punktLaeufe = laeufe.filter((l) => l.punktId !== null);
  const vonListe = (l: Lauf) => liste.find((p) => p.id === l.punktId);
  const ersterLauf =
    beginnLauf(
      laeufe,
      liste,
      liste.findIndex((p) => !p.vorBeginn),
      (l) => vonListe(l)?.vorBeginn === false,
    ) ?? punktLaeufe[0];
  const ersterPlan = ersterLauf ? (vonListe(ersterLauf)?.planBeginn ?? null) : null;
  const plan = planEnde(liste);
  return {
    beginn:
      ersterLauf && ersterLauf.nichtGemessen === undefined
        ? {
            zeit: ersterLauf.seit,
            abweichungSek: ersterPlan === null ? null : sekunden(ersterPlan - ersterLauf.seit),
          }
        : null,
    ende: {
      zeit: endeLauf.seit,
      abweichungSek: plan === null ? null : sekunden(plan - endeLauf.seit),
    },
    eingeholt: mit(groesste(1)),
    ueberzogen: mit(groesste(-1)),
    zeilen,
    terminAusgenommen: aus.termin,
  };
}

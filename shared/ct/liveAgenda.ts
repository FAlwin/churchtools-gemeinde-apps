/**
 * **Die Live-Agenda von ChurchTools** (Bauplan E6b-2, L1) – welcher Punkt gerade dran ist, seit wann, mit wie viel
 * Zusatzzeit. ChurchTools führt diesen Stand selbst (Ablaufpläne → „Live-Agenda ansehen“); der Dienstplaner liest und
 * schreibt **denselben** Stand, damit beide Ansichten immer dasselbe zeigen (Alwin, 02.11.2026: kein eigener Speicher).
 *
 * Gemessen 02.11.2026 (`dienstplaner-planung/docs/messung-e6b-2-live.md`), alles über die **alte** Schnittstelle:
 *  - Lesen `loadAgendaLivePosition` (`event_id`, `agenda_id`) → `pos_id`, `switchdate`, `addseconds`, `currentTime`,
 *    alle Werte als Zeichenketten bzw. `null`. Die Live-Agenda von ChurchTools fragt alle **2,5 s**.
 *  - Schreiben `saveAgendaLivePosition` (`event_id`, `pos_id`, `addseconds`, `start_preparation_timer`). `switchdate`
 *    setzt ChurchTools nur neu, wenn sich `pos_id` ändert; `addseconds` ist der **Gesamtwert**, kein Schritt.
 *  - `pos_id` ist eine **Stelle in einer Liste**, keine Punkt-ID: 0 = „noch nicht gestartet“, dann alle Punkte ohne
 *    Überschriften **einschließlich der weggelassenen** (Auge), zuletzt „Ende“. Zurück auf `null` geht nicht.
 *  - ChurchTools prüft beim Speichern **nichts** (auch nicht bei Personen ohne Admin, Dienst oder Recht). Wer steuern
 *    darf, entscheidet allein die Oberfläche – bei ChurchTools wie hier (`darfLiveSteuern`, im Dienstplaner `darfLiveSteuernMit`).
 *
 * **Live-Ansicht 2, L4-2** (Alwin, 23.11.2026): Die **Betriebsart** (`Betriebsart`, einstellbar für alle) bestimmt, wie lange
 * „Jetzt“ ohne Klick nach der Uhr läuft (T2, ohne Schreiben); das **Zeitkonto** (`konto`, T3/A5) ersetzt die alte Gesamt-
 * Abweichung: sekundengenau, laufend, gerechnet gegen den **ursprünglichen** Plan – `addseconds` ändert nur den Kreis, nie
 * das Konto (A13). Beides rechnet **nur diese Datei** (T8); die Anzeige rechnet nichts nach.
 *
 * Unsere Regeln darüber hinaus (Alwin, 02.11.2026): „Weiter“ überspringt weggelassene Punkte (ChurchTools nur Lieder
 * ohne Dauer), gezählt werden sie trotzdem; solange niemand gestartet hat, läuft „Jetzt“ nach der Uhr; ändert sich
 * der Ablauf während Live, zieht das steuernde Gerät die Stelle nach (`stelleNachziehen`).
 */
import type { AltAnfragePort } from './altSchnittstelle';
import { ablaufBeginn, dauerText, istWeggelassen } from './ablaufZeile';
import { ctId } from './ctId';
import type { Dienst } from './dienste';
import type { CtAgendaItem } from './typen';
import type { InfoGruppe } from '../types/index';

/** Der Live-Stand, wie ChurchTools ihn liefert. */
export interface LiveStand {
  /** `pos_id`: 0 = nicht gestartet, 1…n = der Punkt an dieser Stelle, n + 1 = Ende; `null` = nie gestartet. */
  stelle: number | null;
  /** `switchdate` (ms, Uhr von ChurchTools): wann zuletzt der Punkt gewechselt wurde. */
  seit: number | null;
  /** `addseconds`: Zusatzzeit des aktuellen Punkts in Sekunden (+/− in Minutenschritten, Gesamtwert). */
  zusatzSek: number;
  /** `currentTime` (ms): die Uhr von ChurchTools beim Antworten – zum Abgleich mit der Uhr des Geräts. */
  serverZeit: number;
}

/**
 * **Wie die Live-Ansicht ohne Klick läuft** (Alwin, 23.11.2026, A3/A4 – eine Einstellung für alle, Standard `bis-beginn`):
 *  - `bis-beginn`: Bis zum Beginn des Termins folgt „Jetzt“ der Uhr (nur die Punkte vor Beginn); ab Beginn bleibt die Ansicht
 *    am letzten Punkt stehen, bis jemand „Weiter“ drückt – die Restzeit läuft rot ins Minus.
 *  - `immer-uhr`: wie bisher – „Jetzt“ folgt der Uhr durch den ganzen Ablauf, bis jemand „Starten“ drückt.
 *  - `klicken`: nie automatisch – schon der erste Punkt vor Beginn muss gestartet werden.
 */
export const BETRIEBSARTEN = ['bis-beginn', 'immer-uhr', 'klicken'] as const;
export type Betriebsart = (typeof BETRIEBSARTEN)[number];
export const STANDARD_BETRIEBSART: Betriebsart = 'bis-beginn';

/** Ein Punkt der Live-Liste – Überschriften gehören nicht dazu. */
export interface LivePunkt {
  id: number;
  title: string;
  /** Dauer in Sekunden (Rohwert von ChurchTools). */
  dauerSek: number;
  /** Lied ohne Dauer: hängt am vorigen Punkt und wird mit „Weiter“ übersprungen (wie in ChurchTools). */
  liedOhneDauer: boolean;
  /**
   * Der Punkt ist ein Lied (hat ein Lied aus ChurchTools, mit oder ohne Dauer) – für den Schnitt im Rückblick, in dem alle
   * Lieder als „Lied“ zusammenzählen (L4-4, T5). Fehlt es (alte Stände), gilt der Punkt als kein Lied.
   */
  lied?: boolean;
  /**
   * Welches Lied (`song.songId` und `song.title` aus dem Ablauf) – für die „Dauer der Ablaufpunkte“ je Lied (21.12.2026). Fehlt
   * bei Punkten ohne Lied und in alten Ständen.
   */
  liedId?: number;
  liedName?: string;
  /** An diesem Termin weggelassen (Auge): wird übersprungen, zählt aber mit (gleiche Stelle wie ChurchTools). */
  weggelassen: boolean;
  /** Geplanter Beginn an diesem Termin (ms); `null` ohne Zeit oder wenn weggelassen. */
  planBeginn: number | null;
  /** Vor dem Beginn des Termins (`isBeforeEvent`: Soundcheck, Vorbereitung, Countdown). */
  vorBeginn: boolean;
}

/** Was „Live“ gerade zeigt. `dann: 'ende'` heißt: danach ist der Ablauf vorbei. */
export type LiveLage =
  | {
      /** Noch niemand hat gestartet – „Jetzt“ ist, was laut Plan gerade dran ist. */
      art: 'nach-plan';
      /** `null` vor dem ersten und nach dem letzten Punkt. */
      jetzt: LivePunkt | null;
      mit: LivePunkt[];
      dann: LivePunkt | 'ende' | null;
      /** Bis der Punkt laut Plan vorbei ist; `null` ohne „Jetzt“. */
      restSek: number | null;
      /** Laut Plan ist alles vorbei. */
      vorbei: boolean;
      /** Die Betriebsart, nach der gerechnet wurde (für die Texte der Anzeige). */
      betriebsart: Betriebsart;
      /**
       * Die Ansicht bewegt sich nicht mehr von selbst und wartet auf einen Klick: bei `klicken` immer, bei `bis-beginn` ab
       * der Beginn-Grenze (dann bleibt „Jetzt“ stehen und die Restzeit läuft ins Minus).
       */
      wartet: boolean;
      /** „Weiter“/„Zurück“ gehen vom gezeigten „Jetzt“ aus (nur `bis-beginn` mit Beginn-Grenze) – sonst startet „Starten“ vorn. */
      weiterAbJetzt: boolean;
      /** Zeitkonto in Sekunden (+ gespart, − Rückstand); `null` ohne „Jetzt“ und wenn alles nur nach der Uhr läuft. */
      konto: number | null;
    }
  | {
      art: 'laeuft';
      stelle: number;
      jetzt: LivePunkt;
      /** Lieder ohne Dauer direkt danach – sie gehören zu „Jetzt“. */
      mit: LivePunkt[];
      dann: LivePunkt | 'ende';
      /** Dauer samt Zusatzzeit. */
      dauerSek: number;
      /** Was übrig ist – negativ, wenn die Zeit um ist (läuft weiter, bis jemand „Weiter“ drückt). */
      restSek: number;
      /** Zeitkonto in Sekunden (+ gespart, − Rückstand), laufend; `null` ohne Plan-Zeit. Siehe `kontoSek`. */
      konto: number | null;
    }
  | {
      art: 'ende';
      /** Wann der Ablauf vorbei war (ms, Uhr von ChurchTools). */
      seit: number | null;
      /** Endstand des Zeitkontos (+ gespart, − Rückstand); `null` ohne Plan-Zeit. */
      konto: number | null;
    };

/** Wohin geschrieben wird: Stelle und Zusatzzeit (Gesamtwert). */
export interface LiveZiel {
  stelle: number;
  zusatzSek: number;
}

export type LiveGrund =
  /** Niemand mehr angemeldet (401). Nichts ist passiert. */
  | 'abgemeldet'
  /** ChurchTools verweigert (403). */
  | 'kein-recht'
  /** Gespeichert gemeldet, nachgelesen steht aber etwas anderes da (z. B. jemand anderes hat gleichzeitig geschaltet). */
  | 'nicht-angekommen'
  /** ChurchTools antwortet, aber anders als gemessen – die alte Schnittstelle hat sich vermutlich geändert. */
  | 'unlesbar'
  /** Netz, Zeitüberschreitung, 5xx – der letzte Stand bleibt stehen, es wird wieder versucht. */
  | 'voruebergehend';

// ── Lesen der Antwort ────────────────────────────────────────────────────────

const ganzzahl = (x: unknown): number | null => {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN;
  return Number.isInteger(n) ? n : null;
};

/**
 * Die Antwort von `loadAgendaLivePosition` lesen. `null`, wenn sie nicht so aussieht wie gemessen (dann hat sich die
 * alte Schnittstelle vermutlich geändert – nie raten). Nie gestartet: `pos_id`, `switchdate`, `addseconds` sind `null`.
 */
export function liveStandAus(roh: unknown): LiveStand | null {
  if (typeof roh !== 'object' || roh === null || Array.isArray(roh)) return null;
  const r = roh as Record<string, unknown>;
  const serverZeit = ganzzahl(r.currentTime);
  if (serverZeit === null) return null;
  const stelle = r.pos_id === null || r.pos_id === undefined ? null : ganzzahl(r.pos_id);
  if (stelle !== null && stelle < 0) return null;
  if (r.pos_id !== null && r.pos_id !== undefined && stelle === null) return null;
  const seit = typeof r.switchdate === 'string' ? Date.parse(r.switchdate) : NaN;
  return {
    stelle,
    seit: Number.isNaN(seit) ? null : seit,
    zusatzSek: ganzzahl(r.addseconds) ?? 0,
    serverZeit,
  };
}

// ── Die Uhr: Versatz und Sekundentakt ────────────────────────────────────────
//
// Fund vom 20.12.2026 (Gottesdienst, Aufnahmen iPhone/iPad): Die Restzeit zählte ungleichmäßig – mal stand eine Sekunde
// nur 0,5 s, die nächste 1,5 s, immer zu früh und im Takt der Abfrage. Ursachen: Nach jeder Abfrage wurde die Uhr außer der
// Reihe neu gesetzt, der Sekundentakt lag irgendwo in der Sekunde, und der Versatz wurde erst NACH dem Warten gemessen –
// die schwankende Laufzeit steckte darin und verschob die Anzeige bei jeder Abfrage. Die Regeln dagegen stehen hier.

/**
 * **Eine Messung des Uhrversatzes:** um wie viele ms die Uhr des Geräts der von ChurchTools vorausgeht (`versatz`) und wie
 * weit sie höchstens danebenliegen kann (`unsicher`, ms). ChurchTools stempelt `currentTime` irgendwann zwischen Senden und
 * Empfangen – also liegt der wahre Versatz sicher in `versatz ± unsicher`.
 */
export interface UhrMessung {
  versatz: number;
  unsicher: number;
}

/**
 * Den Versatz aus einer Antwort messen – wie NTP aus der **Mitte** von Senden und Empfangen; die halbe Laufzeit ist die
 * Unsicherheit. Ohne Sendezeit (`null`, etwa nach Schreiben + Nachlesen) ist die Unsicherheit unbekannt: unendlich – jede
 * echte Messung löst sie ab.
 */
export function uhrMessung(
  stand: LiveStand,
  gesendet: number | null,
  empfangen: number,
): UhrMessung {
  if (gesendet === null) return { versatz: empfangen - stand.serverZeit, unsicher: Infinity };
  return {
    versatz: (gesendet + empfangen) / 2 - stand.serverZeit,
    unsicher: Math.max(0, empfangen - gesendet) / 2,
  };
}

/**
 * **Welche Messung gilt:** die genauere (kleinere Unsicherheit) – eine ungenauere ändert nichts, sonst springt die Anzeige
 * mit jeder langsamen Antwort. Nur wenn beide nicht mehr zusammenpassen (ihre Bereiche überschneiden sich nicht), hat sich
 * eine Uhr verstellt: Dann gilt die neue.
 */
export function uhrAbgleich(alt: UhrMessung | null, neu: UhrMessung): UhrMessung {
  if (alt === null || neu.unsicher < alt.unsicher) return neu;
  if (Math.abs(neu.versatz - alt.versatz) > alt.unsicher + neu.unsicher) return neu;
  return alt;
}

/**
 * **Wie lange bis zum nächsten Sekundentakt** (ms, Uhr des Geräts). Restzeit und Zeitkonto runden (`Math.round`) Abstände zu
 * ganzen Sekunden (`switchdate` und Plan-Zeiten haben keine Bruchteile) – ihre Anzeige springt also bei **,500** in der Uhr
 * von ChurchTools. Der Takt liegt genau dazwischen, bei **,000**: So ändert jeder Takt die Zahl genau einmal, und eine
 * Schwankung von Versatz oder Zeitgeber unter einer halben Sekunde ändert nichts. Immer > 0.
 */
export function msBisTakt(geraet: number, versatz: number): number {
  const inSekunde = (((geraet - versatz) % 1000) + 1000) % 1000;
  return 1000 - inSekunde;
}

// ── Die Liste ────────────────────────────────────────────────────────────────

/**
 * Die Punkte, wie ChurchTools sie für die Live-Agenda zählt: alle außer Überschriften, in der Reihenfolge des Ablaufs,
 * **auch die weggelassenen** (gemessen L0). Bewusst `type === 'header'` und nicht `isHeaderType`: Die Stelle muss genau
 * die von ChurchTools sein, und dessen Live-Agenda prüft genau so (`cs_liveview.js`).
 */
export function liveListe(items: readonly CtAgendaItem[], eventId: number): LivePunkt[] {
  return items
    .filter((i) => i.type !== 'header')
    .map((i) => {
      const dauerSek = i.duration ?? 0;
      const weggelassen = istWeggelassen(i, eventId);
      const beginn = weggelassen ? null : ablaufBeginn(i, eventId);
      return {
        id: i.id,
        title: i.title,
        dauerSek,
        liedOhneDauer: dauerSek === 0 && !!i.song,
        lied: !!i.song,
        ...(i.song ? { liedId: i.song.songId, liedName: i.song.title } : {}),
        weggelassen,
        planBeginn: beginn === null ? null : Date.parse(beginn),
        vorBeginn: i.isBeforeEvent === true,
      };
    });
}

/** Die Stelle „Ende“ – nach dem letzten Punkt. */
export const endeStelle = (liste: readonly LivePunkt[]) => liste.length + 1;

/** Wird mit „Weiter“/„Zurück“ übersprungen: Lieder ohne Dauer (ChurchTools) und weggelassene Punkte (unsere Regel). */
const uebersprungen = (p: LivePunkt) => p.liedOhneDauer || p.weggelassen;

/** Wohin „Weiter“ führt: zum nächsten Punkt, der nicht übersprungen wird – sonst ans Ende. Vom Ende aus bleibt es dort. */
export function naechsteStelle(liste: readonly LivePunkt[], stelle: number | null): number {
  const ende = endeStelle(liste);
  let s = Math.min(stelle ?? 0, ende);
  if (s >= ende) return ende;
  s++;
  while (s < ende && uebersprungen(liste[s - 1])) s++;
  return s;
}

/** Wohin „Zurück“ führt: zum vorigen Punkt, der nicht übersprungen wird – vor dem ersten auf „nicht gestartet“ (0). */
export function vorigeStelle(liste: readonly LivePunkt[], stelle: number | null): number {
  let s = Math.min(stelle ?? 0, endeStelle(liste));
  if (s <= 0) return 0;
  s--;
  while (s > 0 && uebersprungen(liste[s - 1])) s--;
  return s;
}

/** Was nach dem Punkt an `index` kommt: die mitlaufenden Lieder ohne Dauer und der nächste eigene Punkt. */
function folge(
  liste: readonly LivePunkt[],
  index: number,
): { mit: LivePunkt[]; dann: LivePunkt | 'ende' } {
  const mit: LivePunkt[] = [];
  for (let i = index + 1; i < liste.length; i++) {
    const p = liste[i];
    if (!uebersprungen(p)) return { mit, dann: p };
    if (!p.weggelassen) mit.push(p);
  }
  return { mit, dann: 'ende' };
}

/** Der letzte Punkt mit Plan-Zeit – mit seiner Dauer endet der Ablauf. */
export function letzterPlanPunkt(
  liste: readonly LivePunkt[],
): (LivePunkt & { planBeginn: number }) | null {
  for (let i = liste.length - 1; i >= 0; i--) {
    const p = liste[i];
    if (p.planBeginn !== null) return { ...p, planBeginn: p.planBeginn };
  }
  return null;
}

/** Geplantes Ende des Ablaufs (ms): Beginn plus Dauer des letzten Punkts mit Plan-Zeit. */
export function planEnde(liste: readonly LivePunkt[]): number | null {
  const p = letzterPlanPunkt(liste);
  return p ? p.planBeginn + p.dauerSek * 1000 : null;
}

/**
 * **Das Zeitkonto in Sekunden** (T3/A5): geplantes Ende des Punkts minus voraussichtliches Ende – positiv = gespart,
 * negativ = Rückstand. Voraussichtlich endet der Punkt `seit` + geplante Dauer; ist die Zeit um, endet er „jetzt“ (ein
 * überzogener Punkt verbraucht das Konto sofort, nicht erst beim Klick). Gerechnet gegen den **ursprünglichen** Plan:
 * `addseconds` (−1/+1 Min) fehlt hier mit Absicht – es ändert nur den Kreis (A13). `null` ohne Plan-Zeit.
 */
export function kontoSek(p: LivePunkt, seit: number, jetzt: number): number | null {
  if (p.planBeginn === null) return null;
  const planEnde = p.planBeginn + p.dauerSek * 1000;
  const voraussichtlich = Math.max(seit + p.dauerSek * 1000, jetzt);
  return Math.round((planEnde - voraussichtlich) / 1000) + 0; // `+ 0`: kein „−0“
}

/** Der Beginn des Termins (ms): der erste Punkt nach dem Vorlauf, der eine Plan-Zeit hat. `null`, wenn es keinen gibt. */
export function beginnGrenze(liste: readonly LivePunkt[]): number | null {
  return liste.find((p) => !p.vorBeginn && p.planBeginn !== null)?.planBeginn ?? null;
}

/**
 * „Jetzt“ nach der Uhr – solange niemand gestartet hat (Alwin, 02.11.2026), je nach Betriebsart (L4-2, T2):
 * `immer-uhr` durch den ganzen Ablauf, `bis-beginn` nur durch die Punkte vor Beginn (danach bleibt es stehen), `klicken` nie.
 * Ohne erkennbaren Beginn (kein Punkt danach mit Zeit) verhält sich `bis-beginn` wie `immer-uhr` – sonst bliebe „Jetzt“ für
 * immer am letzten Punkt hängen.
 */
function nachPlan(liste: readonly LivePunkt[], jetzt: number, art: Betriebsart): LiveLage {
  const grenze = beginnGrenze(liste);
  const bisBeginn = art === 'bis-beginn' && grenze !== null;
  const nurUhr = art === 'immer-uhr' || (art === 'bis-beginn' && grenze === null);
  const wartet = art === 'klicken' || (bisBeginn && grenze !== null && jetzt >= grenze);
  let index = -1;
  if (art !== 'klicken') {
    for (let i = 0; i < liste.length; i++) {
      const p = liste[i];
      // Weggelassene haben keine Plan-Zeit; ein Lied ohne Dauer beginnt mit dem nächsten Punkt und wird von ihm abgelöst.
      if (p.planBeginn === null) continue;
      // Nach dem Vorlauf läuft bei `bis-beginn` nichts mehr von selbst.
      if (bisBeginn && !p.vorBeginn) break;
      if (p.planBeginn <= jetzt) index = i;
      else break;
    }
  }
  const ohne = (dann: LivePunkt | 'ende' | null, vorbei = false): LiveLage => ({
    art: 'nach-plan',
    jetzt: null,
    mit: [],
    dann,
    restSek: null,
    vorbei,
    betriebsart: art,
    wartet,
    weiterAbJetzt: bisBeginn,
    konto: null,
  });
  if (index < 0) return ohne(liste.find((p) => !uebersprungen(p)) ?? null);
  const p = liste[index];
  const beginn = p.planBeginn ?? jetzt;
  const rest = Math.round((beginn + p.dauerSek * 1000 - jetzt) / 1000);
  const { mit, dann } = folge(liste, index);
  if (nurUhr && rest <= 0 && dann === 'ende') return ohne(null, true);
  return {
    art: 'nach-plan',
    jetzt: p,
    mit,
    dann,
    restSek: rest,
    vorbei: false,
    betriebsart: art,
    wartet,
    weiterAbJetzt: bisBeginn,
    // Nach Plan gilt der Punkt als pünktlich begonnen: 0 – oder Rückstand, wenn er stehen bleibt und überzieht. Läuft alles
    // nur nach der Uhr (`immer-uhr`), gibt es nichts zu verbuchen: kein Konto.
    konto: nurUhr ? null : kontoSek(p, beginn, jetzt),
  };
}

/**
 * **Was „Live“ zeigt** – aus der Liste, dem Stand und der Zeit `jetzt` **in der Uhr von ChurchTools** (Gerät minus
 * Versatz, `uhrMessung`). Ohne Stand (nie gelesen oder nie gestartet) und bei Stelle 0 läuft es nach der Uhr – wie weit, sagt die
 * `betriebsart` (L4-2).
 *
 * Abweichung: ChurchTools rechnet den Plan-Beginn selbst aus den Dauern davor – samt weggelassener Punkte. Wir nehmen
 * die Zeit, die ChurchTools für diesen Termin nennt (`startTimes`), also dieselbe wie im Ablauf; mit weggelassenen
 * Punkten kann die Zahl deshalb von der Live-Agenda abweichen.
 */
export function liveLage(
  liste: readonly LivePunkt[],
  stand: LiveStand | null,
  jetzt: number,
  betriebsart: Betriebsart,
): LiveLage {
  const stelle = stand?.stelle ?? null;
  if (stand === null || stelle === null || stelle === 0) return nachPlan(liste, jetzt, betriebsart);
  if (stelle >= endeStelle(liste)) {
    const geplant = planEnde(liste);
    return {
      art: 'ende',
      seit: stand.seit,
      // Endstand des Zeitkontos: Plan-Ende minus Zeitpunkt des letzten Klicks.
      konto:
        stand.seit !== null && geplant !== null
          ? Math.round((geplant - stand.seit) / 1000) + 0
          : null,
    };
  }
  const index = stelle - 1;
  const p = liste[index];
  const dauerSek = p.dauerSek + stand.zusatzSek;
  const vergangen = stand.seit === null ? 0 : (jetzt - stand.seit) / 1000;
  const { mit, dann } = folge(liste, index);
  return {
    art: 'laeuft',
    stelle,
    jetzt: p,
    mit,
    dann,
    dauerSek,
    restSek: Math.round(dauerSek - vergangen),
    konto: stand.seit === null ? null : kontoSek(p, stand.seit, jetzt),
  };
}

/**
 * **Das Zeitkonto als Text** (A5): „+0:20“ = gespart, „−2:10“ = Rückstand, „±0:00“ genau im Plan – auf die Sekunde, mit dem
 * echten Minus (U+2212) wie `restText`. Die Farbe (grün/rot) wählt die Anzeige nach dem Vorzeichen von `konto`.
 */
export function kontoText(sek: number): string {
  const s = Math.round(sek);
  const a = Math.abs(s);
  const zeit = `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
  return s > 0 ? `+${zeit}` : s < 0 ? `−${zeit}` : `±${zeit}`;
}

/** Das Wort unter dem Zeitkonto: „gespart“, „Rückstand“ oder „im Plan“. */
export const kontoWort = (sek: number): string =>
  Math.round(sek) > 0 ? 'gespart' : Math.round(sek) < 0 ? 'Rückstand' : 'im Plan';

/**
 * Restzeit als „2:12“ – ist die Zeit um, mit Minus davor: „−0:45“ (läuft weiter, bis jemand weiterschaltet). Das Vorzeichen
 * ist überall dasselbe wie beim Zeitkonto: „−“ rot = Rückstand (Alwin, 23.11.2026, A5; vorher „+0:45“). Das Zeichen ist das
 * echte Minus (U+2212), nicht der Bindestrich.
 */
export function restText(sek: number): string {
  const a = Math.abs(Math.round(sek));
  const text = `${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
  return sek < 0 ? `−${text}` : text;
}

/**
 * **Geplante Dauer** in der Live-Liste (Alwin 07.12.2026): volle Minuten wie im Ablauf („5 Min“, „1 Std. 5 Min“ – `dauerText`),
 * sonst wie die Restzeit („0:45“).
 */
export function planDauerText(sek: number): string {
  return sek % 60 === 0 ? dauerText(sek / 60) : restText(sek);
}

/**
 * Wie lang die Zahl im Ring der Live-Ansicht ist – danach richtet sich ihre Schriftgröße: „kurz“ bis „−12:34“, „lang“ bis
 * „−123:45“, darüber „sehr-lang“ (bei altem Start z. B. „−5169:45“, ragte über den Ring – Fund 07.12.2026).
 */
export function ringLaenge(text: string): 'kurz' | 'lang' | 'sehr-lang' {
  return text.length <= 6 ? 'kurz' : text.length === 7 ? 'lang' : 'sehr-lang';
}

// ── Steuern ──────────────────────────────────────────────────────────────────

/** Ein Platz am Termin, wie `include=eventServices` ihn liefert – nur, was die Regel braucht. */
export interface LivePlatz {
  serviceId?: unknown;
  personId?: unknown;
  isValid?: unknown;
}

/**
 * **Ist diese Person zum Steuern eingeteilt?** Genau die Regel von ChurchTools (`cs_liveview.js`, Alwin 02.11.2026 „genau
 * wie CT“): an diesem Termin auf einem gültigen Platz eingeteilt, in einem Dienst mit „Live-Agenda steuern“. Admins nicht
 * automatisch. Zugesagt muss man nicht haben – ChurchTools fragt das nicht. Ob man im Dienstplaner steuern darf, sagt
 * erst `darfLiveSteuernMit` – dort kommen Leitungen und Verantwortliche dazu (21.12.2026).
 */
export function darfLiveSteuern(
  termin: { eventServices?: readonly LivePlatz[] | null },
  dienste: ReadonlyMap<number, Pick<Dienst, 'liveSteuern'>>,
  ichId: number | null,
): boolean {
  if (ichId === null) return false;
  return (termin.eventServices ?? []).some((p) => {
    if (p.isValid === false || ctId(p.personId) !== ichId) return false;
    const dienst = ctId(p.serviceId);
    return dienst !== null && dienste.get(dienst)?.liveSteuern === true;
  });
}

/**
 * **Darf diese Person den Termin als Leitung steuern** (Alwin 21.12.2026: „Leiter der Dienstgruppen, die weiterklicken
 * können, und die Organisatoren müssen nicht eingeteilt sein“)? Ja, wenn sie
 * 1. **Verantwortliche** (Admin) dieses Termins ist (`terminAdmin`), **oder**
 * 2. einen Dienst mit „Live-Agenda steuern“ **planen darf** (`planbar` = `darfDienstPlanen` ohne Termin-Admin: Planer der
 *    Dienstgruppe oder Leitung der ChurchTools-Gruppe des Dienstes), der an **diesem** Termin einen gültigen Platz hat – sonst
 *    dürfte die Technik-Leitung jeden Termin steuern, auch ohne Technik.
 *
 * Ob das gilt, schaltet die Einstellung „Auch Leitungen und Verantwortliche“ (`darfLiveSteuernMit`). ChurchTools prüft beim
 * Weiterschalten nichts (Dateikopf) – in seiner eigenen Live-Agenda bleiben es die Eingeteilten.
 */
export function darfLiveLeiten(
  termin: { eventServices?: readonly LivePlatz[] | null },
  dienste: ReadonlyMap<number, Pick<Dienst, 'liveSteuern'>>,
  planbar: (dienstId: number) => boolean,
  terminAdmin: boolean,
): boolean {
  if (terminAdmin) return true;
  return (termin.eventServices ?? []).some((p) => {
    if (p.isValid === false) return false;
    const dienst = ctId(p.serviceId);
    return dienst !== null && dienste.get(dienst)?.liveSteuern === true && planbar(dienst);
  });
}

/** Ob Leitungen und Verantwortliche ohne Einteilung steuern, wenn nichts (Lesbares) gespeichert ist: ja (Alwin 21.12.2026). */
export const STANDARD_LEITUNG_STEUERT = true;

/**
 * **Darf ich im Dienstplaner steuern?** – die EINE Verknüpfung für die Live-Ansicht: eingeteilt (`darfLiveSteuern`) oder, wenn
 * die Einstellung es erlaubt (`leitungSteuert`), als Leitung (`darfLiveLeiten`).
 */
export function darfLiveSteuernMit(
  eingeteilt: boolean,
  leitung: boolean,
  leitungSteuert: boolean,
): boolean {
  return eingeteilt || (leitung && leitungSteuert);
}

/**
 * **Die Dienstgruppen, in denen diese Person an diesem Termin eingeteilt ist** (Live-Ansicht 2, A16): gültiger Platz, Dienst
 * mit bekannter Dienstgruppe – dieselbe Zählung der Plätze wie `darfLiveSteuern`. Ohne Angabe oder ohne Einteilung leer.
 */
export function eigeneDienstgruppen(
  termin: { eventServices?: readonly LivePlatz[] | null },
  dienste: ReadonlyMap<number, Pick<Dienst, 'dienstgruppeId'>>,
  ichId: number | null,
): number[] {
  if (ichId === null) return [];
  const ids = new Set<number>();
  for (const p of termin.eventServices ?? []) {
    if (p.isValid === false || ctId(p.personId) !== ichId) continue;
    const dienst = ctId(p.serviceId);
    const gruppe = dienst === null ? null : (dienste.get(dienst)?.dienstgruppeId ?? null);
    if (gruppe !== null) ids.add(gruppe);
  }
  return [...ids];
}

/**
 * **Welche Infos die Live-Ansicht zeigt** (A16): nur die der Dienstgruppen, in denen man an diesem Termin eingeteilt ist
 * (`eigene`, aus `eigeneDienstgruppen`) – und die man sehen darf (`sichtbar`). Ist man nirgends eingeteilt, gilt wie
 * bisher die Wahl unter „Spalten“ (`gewaehlt`). Eine Stelle für „Jetzt“ und die Liste.
 */
export function liveInfoGruppen(
  eigene: readonly number[],
  sichtbar: readonly InfoGruppe[],
  gewaehlt: readonly InfoGruppe[],
): readonly InfoGruppe[] {
  return eigene.length > 0 ? sichtbar.filter((g) => eigene.includes(g.id)) : gewaehlt;
}

/**
 * Von welcher Stelle aus „Weiter“/„Zurück“ rechnen: normalerweise die im Stand; zeigt „Jetzt“ nach der Uhr einen Punkt und
 * gehen die Knöpfe von dort aus (`weiterAbJetzt`, Betriebsart „bis Beginn“), dessen Stelle – damit „Weiter“ den Punkt nach
 * dem gezeigten startet und nicht ganz vorn anfängt.
 */
function ausgangsStelle(
  liste: readonly LivePunkt[],
  stand: LiveStand | null,
  lage: LiveLage | null,
): number | null {
  if (lage?.art === 'nach-plan' && lage.weiterAbJetzt && lage.jetzt) {
    const i = liste.indexOf(lage.jetzt);
    if (i >= 0) return i + 1;
  }
  return stand?.stelle ?? null;
}

/** „Weiter“: nächster Punkt, Zusatzzeit zurück auf 0 (wie ChurchTools). `lage` = was gerade gezeigt wird. */
export const weiterZiel = (
  liste: readonly LivePunkt[],
  stand: LiveStand | null,
  lage: LiveLage | null = null,
): LiveZiel => ({
  stelle: naechsteStelle(liste, ausgangsStelle(liste, stand, lage)),
  zusatzSek: 0,
});

/** „Zurück“: voriger Punkt, Zusatzzeit zurück auf 0. */
export const zurueckZiel = (
  liste: readonly LivePunkt[],
  stand: LiveStand | null,
  lage: LiveLage | null = null,
): LiveZiel => ({
  stelle: vorigeStelle(liste, ausgangsStelle(liste, stand, lage)),
  zusatzSek: 0,
});

/** „+1 Min“ / „−1 Min“: dieselbe Stelle, Zusatzzeit als neuer Gesamtwert (ChurchTools speichert keinen Schritt). */
export const zusatzZiel = (stand: LiveStand, minuten: number): LiveZiel => ({
  stelle: stand.stelle ?? 0,
  zusatzSek: stand.zusatzSek + minuten * 60,
});

/**
 * **Die Stelle nach einer Ablauf-Änderung nachziehen** (Alwin, 02.11.2026): ChurchTools merkt sich nur die Nummer –
 * wird davor ein Punkt gelöscht oder eingefügt, zeigt dieselbe Nummer einen anderen Punkt (gemessen L0). Das steuernde
 * Gerät kennt den Punkt und rechnet die neue Nummer aus. Ist der Punkt gelöscht, gilt der nächste noch vorhandene;
 * gibt es keinen mehr, das Ende. „Nicht gestartet“ bleibt, das Ende bleibt das Ende.
 */
export function stelleNachziehen(
  alt: readonly LivePunkt[],
  neu: readonly LivePunkt[],
  stelle: number,
): number {
  if (stelle <= 0) return stelle;
  if (stelle >= endeStelle(alt)) return endeStelle(neu);
  const stellen = new Map(neu.map((p, i) => [p.id, i + 1]));
  for (let i = stelle - 1; i < alt.length; i++) {
    const s = stellen.get(alt[i].id);
    if (s !== undefined) return s;
  }
  return endeStelle(neu);
}

// ── Lesen und Schreiben über die alte Schnittstelle ──────────────────────────

function grundAus(p: AltAnfragePort, e: unknown): LiveGrund {
  const s = p.status(e);
  if (s === 401) return 'abgemeldet';
  return s === 403 ? 'kein-recht' : 'voruebergehend';
}

/** Den Live-Stand eines Termins lesen. Ein Fehler zerstört nichts – der Aufrufer behält seinen letzten Stand. */
export async function liveLesen(
  p: AltAnfragePort,
  eventId: number,
  agendaId: number,
): Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: LiveGrund }> {
  let roh: unknown;
  try {
    roh = await p.anfrage('loadAgendaLivePosition', {
      event_id: String(eventId),
      agenda_id: String(agendaId),
    });
  } catch (e) {
    return { ok: false, grund: grundAus(p, e) };
  }
  const stand = liveStandAus(roh);
  return stand ? { ok: true, stand } : { ok: false, grund: 'unlesbar' };
}

/**
 * **Weiterschalten, Zurück, Zusatzzeit** – schreiben, dann **nachlesen**: Erst wenn ChurchTools genau diese Stelle und
 * Zusatzzeit nennt, ist es ein Erfolg (ein Erfolgssignal ist kein Beleg). Geschrieben wird nie zweimal. Ein Fehler beim
 * Nachlesen ist „vorübergehend“ – ob es ankam, zeigt dann die nächste Abfrage.
 */
export async function liveSchreiben(
  p: AltAnfragePort,
  eventId: number,
  agendaId: number,
  ziel: LiveZiel,
): Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: LiveGrund }> {
  try {
    await p.anfrage('saveAgendaLivePosition', {
      event_id: String(eventId),
      pos_id: String(ziel.stelle),
      addseconds: String(ziel.zusatzSek),
      // Der Vorbereitungs-Zähler von ChurchTools (Stelle 0 mit Zusatzzeit) – nutzen wir nicht.
      start_preparation_timer: '0',
    });
  } catch (e) {
    return { ok: false, grund: grundAus(p, e) };
  }
  const l = await liveLesen(p, eventId, agendaId);
  if (!l.ok) return l;
  return l.stand.stelle === ziel.stelle && l.stand.zusatzSek === ziel.zusatzSek
    ? l
    : { ok: false, grund: 'nicht-angekommen' };
}

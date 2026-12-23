/**
 * Server-Synchronisierung der Anmerkungen (Striche + Textfelder + Zoom) PRO KONTO.
 * localStorage bleibt der schnelle Arbeits-/Offline-Cache; dieser Layer spiegelt vom/zum Server:
 *  - pullAnnotations(): Server → localStorage (beim Öffnen einer Setlist)
 *  - pushField(): localStorage-Änderung → Server (gebündelt/debounced, Feld-Merge)
 *  - migrateLocalAnnotations(): einmalig bestehende Geräte-Anmerkungen aufs Konto hochladen
 *
 *  - resumePendingAnnotations(): beim Start nachholen, was beim letzten Mal nicht durchging (#256)
 *
 * **Zwei Ebenen der Absicherung gegen verlorene Anmerkungen:** Innerhalb einer Sitzung wird ein
 * fehlgeschlagener Upload zurückgelegt und wiederholt (#245); über einen App-Neustart hinweg trägt der
 * Merker `worship_anno_pending_v1` in localStorage die offenen Schlüssel (#256). Beide Wege schützen
 * dieselbe Stelle: `pullAnnotations` darf eine Seite mit ausstehendem Upload NICHT überschreiben.
 */
import { apiFetch } from './api';
import { istExtension } from './ctRuntime';
import { verwaisteEntfernen } from './verwaisteEintraege';
import { holeAnmerkungen, schreibeAnmerkung } from './personenAblage';
import { createPendingKeys } from './pendingKeys';
import { onAppHidden } from './appHidden';
import { erstelleSchreibSchlange } from './schreibSchlange';
import {
  ANNO_DRAW_NS,
  ANNO_LAGE_NS,
  TEAM_VIEW_LAGE_NS,
  TEAM_VIEW_NS,
  ANNO_ZOOM_NS,
  ANNO_KEY_RE,
  normalizeAnnoKey as normalizeKey,
  songIdOfAnnoKey,
} from '@shared/keys/index';
import type {
  AnnotationText,
  GespeicherterZoom,
  PageAnnotation,
  StrichLage,
} from '@shared/types/index';
import { jsonOderNull, lokalSchreiben } from '../utils/lokalSpeicher';
import { ohneTextSuffix, textSchluessel } from '../utils/annotationKeys';
import { versionKopien } from '../utils/versionMigration';
import { mergeStrokes, stricheEinpassen } from '../utils/strokes';
import { einpassMass, textEinpassen } from '../utils/anmerkungenUebernehmen';
import { lageFuerBild, satzAusLage, strichLageAus } from '@ui/lied/strichLage';
import type { Satzplan } from '@ui/lied/rollenAbbildung';

// Namensräume und Grammatik aus @shared/keys – EINZIGE Quelle für Client und Server (#250).
const DRAW = ANNO_DRAW_NS;
const ZOOM = ANNO_ZOOM_NS;
const LAGE = ANNO_LAGE_NS;
const MIGRATED_FLAG = 'worship_anno_migrated_v1';
// Die Grammatik liegt in @shared/keys (#250) – hier nur re-exportiert, damit Bestandsimporte
// (`services/annotations`.KEY_RE) weiter funktionieren.
export const KEY_RE = ANNO_KEY_RE;

// Anmerkungs-Typen (AnnotationText, PageAnnotation) kommen aus @shared/types – einzige Quelle
// für Client + Server, damit beim Server-Roundtrip kein Feld verloren geht.

/**
 * Der Transportweg – **die Weiche** zwischen Server-Variante und ChurchTools-Extension (#334).
 *
 * Nur das Holen und Schreiben unterscheidet sich; Warteschlange, Wiederholen und Nachholen in dieser
 * Datei gelten für beide Wege. In der Extension liegen die Anmerkungen in den Personen-Dateien
 * (`personenAblage.ts`). `keepalive` gibt es dort nicht: Browser begrenzen solche Anfragen auf 64 KB,
 * eine Zeichnung ist größer – sie wird über den Merker beim nächsten Start nachgeholt (#256).
 */
const weg = istExtension
  ? {
      holen: holeAnmerkungen,
      schreiben: (key: string, body: PageAnnotation): Promise<unknown> =>
        schreibeAnmerkung(key, body),
    }
  : {
      holen: (songIds: number[]) =>
        apiFetch<Record<string, PageAnnotation>>(`/api/annotations?songs=${songIds.join(',')}`),
      schreiben: (key: string, body: PageAnnotation, keepalive = false): Promise<unknown> =>
        apiFetch(`/api/annotations/${encodeURIComponent(key)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
          // keepalive: Request überlebt das Backgrounding der Seite (App-Wechsel/Schließen).
          ...(keepalive ? { keepalive: true } : {}),
        }),
    };

/**
 * Sync wieder einschalten – MUSS nach jeder erfolgreichen Anmeldung passieren (#211). Ohne das
 * blieb der Abgleich nach einem automatischen Abmelden für den Rest der Seiten-Lebensdauer aus:
 * Anmerkungen wurden dann nur noch lokal gespeichert und gingen geräteübergreifend still verloren.
 */
export function resetSync(): void {
  schlange.einschalten();
}

/** localStorage-Key → Server-Eintrags-Schlüssel (song<id>_v<version>_<seite>). */
function serverKeyOf(lsKey: string): string {
  return ohneTextSuffix(lsKey.replace(DRAW, '').replace(ZOOM, '').replace(LAGE, ''));
}

// ── Pull: Server → localStorage ──────────────────────────────
/** Holt alle Anmerkungen des Kontos zu diesen Liedern und spiegelt sie in localStorage. */
export async function pullAnnotations(songIds: number[]): Promise<void> {
  if (schlange.istAus() || songIds.length === 0) return;
  try {
    const data = await weg.holen(songIds);
    // Seiten mit wartender, gerade hochladender oder laut Merker (nach einem Neustart, #256) noch fehlender
    // lokaler Änderung NICHT überschreiben – sonst gehen frische Anmerkungen an den alten Server-Stand verloren.
    const geschuetzt = schlange.schutz();
    for (const [key, a] of Object.entries(data)) {
      if (geschuetzt(key)) continue;
      // `lokalSchreiben` wirft nie (#457): Ein voller Gerätespeicher bräche sonst den ganzen Abgleich ab.
      if (a.strokes) lokalSchreiben(DRAW + key, a.strokes);
      else localStorage.removeItem(DRAW + key);
      if (a.texts && a.texts.length)
        lokalSchreiben(textSchluessel(DRAW + key), JSON.stringify(a.texts));
      else localStorage.removeItem(textSchluessel(DRAW + key));
      if (a.zoom) lokalSchreiben(ZOOM + key, JSON.stringify(a.zoom));
      else localStorage.removeItem(ZOOM + key);
      if (a.strichLage) lokalSchreiben(LAGE + key, JSON.stringify(a.strichLage));
      else localStorage.removeItem(LAGE + key);
    }
    // Ganz geleerte Seiten (anderes Gerät, Erweiterung) auch hier entfernen – Regel und Schutz dort.
    verwaisteEntfernen({
      kontoSchluessel: (ls) =>
        ls.startsWith(DRAW) || ls.startsWith(ZOOM) || ls.startsWith(LAGE) ? serverKeyOf(ls) : null,
      liedVon: songIdOfAnnoKey,
      songIds,
      aufDemKonto: (key) => key in data,
      geschuetzt,
      freigegeben: localStorage.getItem(MIGRATED_FLAG) !== null,
    });
  } catch (e) {
    schlange.fehlerBewerten(e);
  }
}

// ── Ausstehende Uploads: überleben das Schließen der App (#256) ──────────────
/**
 * Schlüssel, deren Upload noch aussteht – **in localStorage**, damit er einen App-Neustart übersteht.
 *
 * Vorher lebte die Warteschlange nur im Speicher: Zeichnete jemand offline und wurde die App danach
 * beendet, war beim nächsten Start nicht mehr bekannt, dass etwas fehlt – der erste `pullAnnotations`
 * spiegelte den älteren Server-Stand über den lokalen und der Strich verschwand sichtbar.
 *
 * Gespeichert werden nur die SCHLÜSSEL; die Anmerkung selbst liegt ohnehin im localStorage.
 */
// Der Mechanismus liegt in `pendingKeys.ts` – die Einstellungen brauchen ihn genauso (#275).
const pendingStore = createPendingKeys('worship_anno_pending_v1');

/**
 * Die Anmerkung eines Schlüssels aus dem localStorage zusammensetzen.
 *
 * Von der Wiederaufnahme UND der einmaligen Migration genutzt – vorher baute die Migration das
 * gleiche Objekt selbst zusammen (dieselbe Fehlerklasse, die dieses Projekt mehrfach getroffen hat).
 */
function annotationFromStorage(key: string): PageAnnotation | null {
  const out: PageAnnotation = {};
  const strokes = localStorage.getItem(DRAW + key);
  if (strokes) out.strokes = strokes;
  const texts = jsonOderNull<AnnotationText[]>(localStorage.getItem(textSchluessel(DRAW + key)));
  if (texts && texts.length) out.texts = texts;
  const zoom = jsonOderNull<GespeicherterZoom>(localStorage.getItem(ZOOM + key));
  if (zoom) out.zoom = zoom;
  const lage = jsonOderNull<StrichLage>(localStorage.getItem(LAGE + key));
  if (lage) out.strichLage = lage;
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * Beim Start: Uploads nachholen, die beim letzten Mal nicht durchgingen (#256).
 *
 * MUSS vor dem ersten `pullAnnotations` laufen – sonst überschreibt der Pull genau die Seiten, die
 * hier noch hochzuladen sind. Ein Schlüssel ohne lokale Daten (Anmerkung wurde inzwischen gelöscht)
 * wird nur aus dem Merker entfernt.
 */
export async function resumePendingAnnotations(): Promise<void> {
  if (schlange.istAus()) return;
  for (const key of pendingStore.read()) {
    const body = annotationFromStorage(key);
    if (!body) {
      pendingStore.unmark(key);
      continue;
    }
    schlange.einreihen(key, body);
  }
  await schlange.abschicken();
}

// ── Push: localStorage-Änderung → Server (gebündelt) ─────────
/**
 * Meldet dem Nutzer, dass eine Anmerkung NICHT gespeichert werden konnte (#245). Registriert wird der
 * Handler in `App.tsx` (Toast) – wie der Zwilling für die Einstellungen (#213).
 */
let syncErrorHandler: ((msg: string) => void) | null = null;
export function setAnnotationsSyncErrorHandler(fn: ((msg: string) => void) | null): void {
  syncErrorHandler = fn;
}

/**
 * Warteschlange, Wiederholen, Merker und Fehlerzweige liegen in `schreibSchlange.ts` – EIN Baustein mit
 * `userSettings.ts` (#846). Die Anmerkungen gehen **je Seite** hoch.
 *
 * Zurücklegen nach einem Fehlschlag (#245) feldweise, und **neuere Werte gewinnen**: Hat der Nutzer während des
 * laufenden Requests weiter gezeichnet, steht das neue `strokes` schon in der Warteschlange – es darf nicht vom
 * alten überschrieben werden. Ergänzt werden nur Felder, die inzwischen NICHT neu gesetzt wurden.
 */
const schlange = erstelleSchreibSchlange<PageAnnotation>({
  merker: pendingStore,
  schreiben: (stapel, keepalive) => {
    const [[key, body]] = stapel; // je Seite ein Stapel mit genau einem Eintrag
    return weg.schreiben(key, body, keepalive);
  },
  buendeln: 'je-schluessel',
  zusammenfuehren: (neuer, fehlgeschlagen) => ({ ...fehlgeschlagen, ...neuer }),
  melden: (meldung) => syncErrorHandler?.(meldung),
});

/** Alle noch ausstehenden Uploads SOFORT abschicken – beim Verlassen/Backgrounding der App.
 *  Ohne das friert iOS die 600-ms-Debounce-Timer ein und ein gerade gesetzter Zoom erreicht
 *  den Server nie („Zoom bleibt nicht gespeichert" nach App-Neustart). */
export function flushPendingAnnotations(): void {
  schlange.jetztAbschicken();
}

onAppHidden(flushPendingAnnotations);

/** Eine Feld-Änderung (strokes/texts/zoom) einer Seite zum Server schreiben (debounced, Feld-Merge). */
export function pushField(lsKey: string, field: keyof PageAnnotation, value: unknown): void {
  const key = serverKeyOf(lsKey);
  if (!KEY_RE.test(key)) return; // nur Lied-Seiten synchronisieren (Dokumente bleiben lokal)
  schlange.vormerken(key, (bisher) => ({ ...bisher, [field]: value }));
}

// ── Migration: bestehende Geräte-Anmerkungen einmalig aufs Konto ──
/** Lädt vorhandene lokale Anmerkungen einmalig aufs Konto (danach gesetzter Merker). */
export async function migrateLocalAnnotations(): Promise<void> {
  if (schlange.istAus() || localStorage.getItem(MIGRATED_FLAG)) return;
  // Alle Ebenen-Schlüssel im Speicher finden; die Anmerkung selbst baut `annotationFromStorage`
  // (dieselbe Funktion wie bei der Wiederaufnahme – nicht ein zweites Mal zusammengesetzt, #256).
  // Die ORIGINAL-Schlüssel sammeln (so, wie sie im Speicher stehen) – gelesen wird darunter, und
  // erst beim Hochladen wird auf das aktuelle Schema gehoben. Umgekehrt fände `annotationFromStorage`
  // nichts: Bei einem Altbestand liegen die Daten unter `song12_3`, nicht unter `song12_voriginal_3`.
  const found = new Set<string>();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (k.startsWith(DRAW)) {
      found.add(ohneTextSuffix(k.slice(DRAW.length)));
    } else if (k.startsWith(ZOOM)) {
      const base = k.slice(ZOOM.length);
      if (/^p\d+$/.test(base)) continue; // alte seiten-globale Zoom-Keys ignorieren
      found.add(base);
    }
  }
  const entries: Record<string, PageAnnotation> = {};
  for (const raw of found) {
    const body = annotationFromStorage(raw);
    if (!body) continue;
    const ziel = normalizeKey(raw);
    // Sollten Alt- und Neuschlüssel derselben Seite beide existieren, gewinnt Feld für Feld der
    // zuerst gefundene – die Felder werden zusammengelegt statt einander zu verwerfen.
    entries[ziel] = { ...body, ...(entries[ziel] ?? {}) };
  }
  // Nur gültige Lied-Schlüssel hochladen (Dokument-Anmerkungen bleiben lokal).
  const keys = Object.keys(entries).filter((k) => KEY_RE.test(k));
  // Netzbedingter Fehlschlag = später nochmal versuchen. Der Merker darf dann NICHT fallen (#246):
  // Der Vorgang läuft genau einmal pro Gerät – wurde er bei schlechtem Netz „erledigt", landen die
  // bestehenden Geräte-Anmerkungen NIE auf dem Konto, still und ohne Meldung. Vorher wurde der
  // Merker bedingungslos gesetzt und nur 401 brach vorzeitig ab.
  let retryLater = false;
  // Pro Schlüssel hochladen (kleine Requests, einmaliger Vorgang).
  for (const key of keys) {
    try {
      await weg.schreiben(key, entries[key]);
    } catch (e) {
      const art = schlange.fehlerBewerten(e);
      // Kein Recht / nicht angemeldet → Merker NICHT setzen, mit dem Recht bzw. der Anmeldung wird es nachgeholt.
      if (art === 'kein-recht' || art === 'abgemeldet') return;
      // Zu groß fürs Konto (gemeldet): ein erneuter Versuch scheitert genauso → diesen Schlüssel endgültig
      // überspringen (lokal bleibt er erhalten) und den Vorgang trotzdem abschließen.
      if (art === 'zu-gross') continue;
      retryLater = true; // Netz-/Serverfehler → nächster Start versucht es erneut
    }
  }
  if (!retryLater) lokalSchreiben(MIGRATED_FLAG, '1');
}

// ── Umbenannte Version: Anmerkungen mitnehmen ─────────────────
/**
 * **Die eigenen Anmerkungen einer Version auf ihren neuen Schlüssel mitnehmen** (30.10.2026).
 *
 * Ein neuer Versionsname ist ein neuer Schlüssel (`versionAendern` in `shared/ct/notenblaetter.ts`). Die Anmerkungen
 * lagen danach unter dem alten und waren unsichtbar – auf jedem Gerät. Die Einstellungen nimmt seit #812
 * `einstellungenMitnehmen` mit; hier dasselbe für Striche, Texte und Zoom.
 *
 * Welche Schlüssel dazugehören, entscheidet `versionKopien` – dieselbe Regel wie beim Schlüssel-Umzug vom 07.10.2026
 * (kopieren, nicht umbenennen; was unter dem neuen Schlüssel schon steht, gewinnt). Nur der EIGENE Namensraum geht
 * mit; die Team-Ansicht spiegelt fremde Notizen und holt sie selbst neu. Auf das Konto geht es über `pushField` –
 * denselben Weg wie jeder Strich, also mit Warteschlange, Merker über den Neustart und Wiederholen.
 *
 * Gibt die Zahl der Seiten zurück, die mitgenommen wurden.
 */
export function anmerkungenMitnehmen(songId: number, alt: string, neu: string): number {
  if (alt === neu) return 0;
  const vorhanden: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k) vorhanden.push(k);
  }
  const eigene = versionKopien(vorhanden, songId, alt, neu).filter(
    ({ von }) => von.startsWith(DRAW) || von.startsWith(ZOOM) || von.startsWith(LAGE),
  );
  const seiten = new Set<string>();
  for (const { von, nach } of eigene) {
    const wert = localStorage.getItem(von);
    if (wert !== null && lokalSchreiben(nach, wert)) seiten.add(serverKeyOf(nach));
  }
  for (const key of seiten) {
    const body = annotationFromStorage(key);
    if (!body) continue;
    for (const [feld, wert] of Object.entries(body)) {
      pushField(DRAW + key, feld as keyof PageAnnotation, wert);
    }
  }
  return seiten.size;
}

// ── Anmerkungen kopieren: aus einer anderen Ebene oder Datei, oder aus den Team-Notizen ──
/** Wie kopiert wird: dazulegen (Eigene bleiben) oder ersetzen (die Seiten des Ziels zuerst leeren). */
export type KopierArt = 'dazu' | 'ersetzen';

/** Die Leinwand-Arbeit, im Test ersetzbar (jsdom hat keine echte Leinwand). */
export interface KopierWerkzeug {
  einpassen: typeof stricheEinpassen;
  zusammenlegen: typeof mergeStrokes;
}
const LEINWAND: KopierWerkzeug = { einpassen: stricheEinpassen, zusammenlegen: mergeStrokes };

/**
 * **Anmerkungen Seite für Seite kopieren** – die EINE Stelle dafür (21.12.2026). `von`/`nach` sind Strich-Schlüssel
 * mit Namensraum; die Texte liegen unter `textSchluessel`. Die Quelle bleibt unverändert.
 *
 * Zwei Aufrufer: „Anmerkungen übernehmen“ (eigene Anmerkungen einer anderen Version oder Datei, mit `blatt` – die
 * Striche werden ins Blatt eingepasst, die Texte rücken mit) und das Übernehmen der Team-Notizen
 * (`useTeamNotesImport`, ohne `blatt`: dieselbe Ansicht, nichts umzurechnen). Vorher stand diese Schleife dort von
 * Hand; eine dritte Kopie hätte die Lehre aus #457 (`lokalSchreiben` wirft nie) oder den Feld-Merge vergessen können.
 *
 * Geschrieben wird wie jeder Strich: ins Gerät und über `pushField` zum Konto (Dokument-Seiten bleiben dabei lokal,
 * das entscheidet `pushField`). Text-IDs werden neu vergeben, damit sie sich mit vorhandenen nicht beißen.
 *
 * Zurück kommt `zuruecknehmen`: stellt jede geschriebene Seite her, wie sie vorher war (für „Rückgängig“).
 */
export async function anmerkungenKopieren(
  paare: { von: string; nach: string }[],
  art: KopierArt,
  blatt?: { b: number; h: number },
  werkzeug: KopierWerkzeug = LEINWAND,
  umgesetzt?: Umgesetzt,
): Promise<{ seiten: number; zuruecknehmen: () => void; fehler?: true }> {
  const vorher: Vorher[] = [];
  let neueId = Date.now();
  // Mit umgesetzten Strichen (N7d) bekommen auch Seiten Striche, die in den Paaren nicht vorkommen; beim Ersetzen das
  // ganze Blatt.
  const ziele = [
    ...new Set([
      ...paare.map((p) => p.nach),
      ...(umgesetzt?.striche.keys() ?? []),
      ...(umgesetzt && art === 'ersetzen' ? umgesetzt.blatt : []),
    ]),
  ];
  if (umgesetzt) {
    // Erst die eigene Ebene in den Satz des Blatts umziehen (wie beim ersten Strich, N7b) – sonst stünde das Übernommene
    // in neuem Satz und die übrigen eigenen Seiten noch im alten. „Rückgängig“ legt ALLE berührten Seiten zurück: Eine
    // Seite, die beim Umzug etwas an eine andere abgegeben hat, allein zurückzulegen, verlöre es.
    const beruehrt = [...new Set([...(umgesetzt.umzug ?? []).map((u) => u.key), ...ziele])];
    for (const k of beruehrt) vorher.push(vorherVon(k, localStorage.getItem(textSchluessel(k))));
    const praefix = umgesetzt.praefix;
    if (umgesetzt.umzug?.length && !stricheUmziehen(umgesetzt.umzug, pushField))
      return { seiten: 0, zuruecknehmen: () => {}, fehler: true };
    const v = vorgemerkt.get(praefix);
    vorgemerkt.delete(praefix);
    if (umgesetzt.umzug?.length) v?.fertig?.();
  }
  let geschrieben = 0;
  for (const nach of ziele) {
    const von = paare.find((p) => p.nach === nach)?.von;
    const ihreTexte = von
      ? (jsonOderNull<AnnotationText[]>(localStorage.getItem(textSchluessel(von))) ?? [])
      : [];
    let striche: string | null;
    let texte: AnnotationText[];
    if (umgesetzt) {
      striche = umgesetzt.striche.get(nach) ?? null;
      // Verankerte Notizen zeigt das Blatt schon in beiden Ansichten (N3a) – kopiert stünden sie doppelt.
      texte = ihreTexte
        .filter((t) => umgesetzt.verankerteMit || !t.anker)
        .map((t) => ({ ...t, id: neueId++ }));
    } else {
      const ihreStriche = von ? localStorage.getItem(von) : null;
      striche = ihreStriche;
      let mass: { anteilB: number; anteilH: number } | null = null;
      if (blatt && ihreStriche) {
        const eingepasst = await werkzeug.einpassen(ihreStriche, blatt);
        striche = eingepasst?.bild ?? null;
        if (eingepasst) mass = einpassMass(eingepasst.quelle, blatt);
      }
      // Ohne Blattmaß (Team-Notizen übernehmen): dasselbe Lied, dieselbe Ebene – nichts umzurechnen, der Teil-Anker
      // bleibt (OSN N6). Mit Blattmaß (andere Version oder Datei) gilt er nicht, `textEinpassen` lässt ihn weg.
      texte = ihreTexte.map((t) => ({ ...(blatt ? textEinpassen(t, mass) : t), id: neueId++ }));
    }

    // Beim Dazulegen müssen beide Bilder im selben Satz stehen: die eigenen so, wie das Blatt sie jetzt zeigt (N7d).
    const alteStriche = umgesetzt ? umgesetzt.eigene(nach) : localStorage.getItem(nach);
    const alteTexteRoh = localStorage.getItem(textSchluessel(nach));
    const alteTexte = jsonOderNull<AnnotationText[]>(alteTexteRoh) ?? [];
    const neueStriche =
      art === 'ersetzen' ? striche : await werkzeug.zusammenlegen(alteStriche, striche);
    const neueTexte = art === 'ersetzen' ? texte : [...alteTexte, ...texte];
    if (neueStriche === alteStriche && neueTexte.length === alteTexte.length && !texte.length)
      continue; // nichts zu tun – auch kein Hochladen
    if (!umgesetzt) vorher.push(vorherVon(nach, alteTexteRoh));
    geschrieben++;
    // Umgesetzt stehen die Striche im Satz des Blatts – mit dessen Lage. Sonst ist der Satz unbekannt (Altbestand).
    stricheSchreiben(nach, neueStriche, umgesetzt ? umgesetzt.inSatz : null);
    texteSchreiben(nach, neueTexte);
  }
  return {
    seiten: geschrieben,
    zuruecknehmen: () => {
      for (const v of vorher) seiteZuruecklegen(v);
    },
  };
}

/**
 * Striche, die schon in den Satz des Blatts umgesetzt sind (OSN N7d – „Nur Text“ ↔ „Akkorde & Text“): je Zielseite das
 * Bild, der Satz, in dem es steht, und die eigenen Striche je Seite in diesem Satz (der Leser des Blatts).
 */
export interface Umgesetzt {
  striche: ReadonlyMap<string, string>;
  inSatz: SatzMitLage;
  eigene: (key: string) => string | null;
  /** Präfix der eigenen Ebene und – falls sie noch in einem alten Satz steht – ihr Umzug (Ergebnis des Lesers). */
  praefix: string;
  umzug: UmzugSeite[] | null;
  /**
   * Alle Seiten des Blatts: Beim Ersetzen gilt es für das ganze Blatt – die Striche wandern am Teil auf andere Seiten,
   * „diese Seiten“ gibt es dann nicht mehr.
   */
  blatt: readonly string[];
  /**
   * Auch verankerte Text-Notizen kopieren (Team-Notizen, OSN N7d-2). Aus der eigenen anderen Ansicht nicht: Die zeigt
   * das Blatt schon (N3a). Aus einer fremden Ebene gingen sie sonst still verloren.
   */
  verankerteMit?: boolean;
}

/** Wie eine Seite vor dem Kopieren aussah – roh, samt Lage, damit „Rückgängig“ nichts zu Altbestand macht. */
interface Vorher {
  nach: string;
  striche: string | null;
  lage: string | null;
  texte: string | null;
}

function vorherVon(nach: string, texte: string | null): Vorher {
  const lk = lageSchluessel(nach);
  return {
    nach,
    striche: localStorage.getItem(nach),
    lage: lk ? localStorage.getItem(lk) : null,
    texte,
  };
}

/** Eine Seite genau so zurücklegen, wie sie war – Bild, Lage und Texte (Gerät und Konto). */
function seiteZuruecklegen(v: Vorher): void {
  lokalSchreiben(v.nach, v.striche);
  pushField(v.nach, 'strokes', v.striche);
  const lk = lageSchluessel(v.nach);
  if (lk) {
    lokalSchreiben(lk, v.lage);
    pushField(v.nach, 'strichLage', jsonOderNull<StrichLage>(v.lage));
  }
  texteSchreiben(v.nach, jsonOderNull<AnnotationText[]>(v.texte) ?? []);
}

function texteSchreiben(key: string, texte: AnnotationText[]): void {
  lokalSchreiben(textSchluessel(key), texte.length ? JSON.stringify(texte) : null);
  pushField(key, 'texts', texte);
}

// ── Striche samt Lage (OSN N7 – „Striche am Teil“) ──────────────────────────
/** In welchem Satz ein Strich-Bild gerade steht: der A4-Satzplan des Lieds und sein Lage-Stempel. */
export interface SatzMitLage {
  satz: Satzplan;
  lage: string;
}

/** Der Gerätespeicher-Schlüssel der Lage zu einem Strich-Schlüssel – nur für die EIGENEN Striche (`DRAW`). */
function lageSchluessel(drawKey: string): string | null {
  return drawKey.startsWith(DRAW) ? LAGE + drawKey.slice(DRAW.length) : null;
}

/**
 * **Striche einer Seite schreiben – Bild und Lage zusammen** (OSN N7). Die EINE Stelle für jedes Strich-Speichern
 * (Blättern, Rolle, Übernehmen): Ein Bild, das ohne seine Lage geschrieben würde, behielte die alte – die passt dann
 * zwar nicht mehr (Abdruck), aber eine dritte Stelle, die das vergisst, soll es gar nicht erst geben.
 * `inSatz` = der Satz, in dem das Bild gerade steht; `null` = unbekannt (die Seite gilt dann als Altbestand).
 * Gerätespeicher wirft nie (#457).
 */
export function stricheSchreiben(
  drawKey: string,
  bild: string | null,
  inSatz: SatzMitLage | null,
  push: StrichPush = pushField,
): void {
  const lk = lageSchluessel(drawKey);
  // Umzug beim ersten Schreiben (N7b): Zeigt die Seite Striche, die erst umgerechnet wurden, zieht vorher das ganze
  // Lied in den jetzigen Satz um – sonst stünde das Umgerechnete hier und das Original noch auf den anderen Seiten.
  let lage = bild && inSatz ? strichLageAus(inSatz.satz, inSatz.lage, bild) : null;
  const v = lk && inSatz ? vorgemerkt.get(praefixVon(drawKey)) : undefined;
  if (v && inSatz && v.lage === inSatz.lage) {
    if (v.seiten === null) {
      // Noch nicht gerechnet: Zu sehen war, was gespeichert ist – es bleibt in seinem alten Satz.
      const alt = strichLageLesen(drawKey);
      lage = bild && alt ? strichLageAus(satzAusLage(alt), alt.lage, bild) : null;
    } else {
      vorgemerkt.delete(praefixVon(drawKey));
      // Ging der Umzug schief, steht noch alles in seinem alten Satz. Die Seite selbst zeigt aber schon das
      // Umgerechnete: ohne Lage gespeichert bleibt sie, wie sie ist – lieber doppelt als verloren (Regel 3).
      if (!stricheUmziehen(v.seiten, push)) lage = null;
      v.fertig?.();
    }
  }
  lokalSchreiben(drawKey, bild);
  push(drawKey, 'strokes', bild);
  if (!lk) return;
  lokalSchreiben(lk, lage ? JSON.stringify(lage) : null);
  push(drawKey, 'strichLage', lage);
}

type StrichPush = (lsKey: string, field: 'strokes' | 'strichLage', value: unknown) => void;

/** Eine Seite nach dem Umzug: ihr Schlüssel, ihr Bild (`null` = leeren) und die Lage, unter der es gespeichert wird. */
export interface UmzugSeite {
  key: string;
  bild: string | null;
  lage: StrichLage | null;
}

/**
 * Ein vorgemerkter Umzug je Ebene (Präfix der Seitenschlüssel): für welche Lage, und was dann auf den Seiten steht –
 * `null` = wird noch gerechnet. Der Leser (`utils/stricheImSatz.ts`) merkt vor, `stricheSchreiben` führt aus.
 */
interface Vorgemerkt {
  lage: string;
  seiten: UmzugSeite[] | null;
  /** Nach dem Umzug: die Anzeige soll wieder lesen, was gespeichert ist. */
  fertig?: () => void;
}
const vorgemerkt = new Map<string, Vorgemerkt>();

/** Den Präfix einer Ebene aus einem Seitenschlüssel (`…_<seite>` → `…_`). */
function praefixVon(drawKey: string): string {
  return drawKey.replace(/\d+$/, '');
}

/** Einen Umzug vormerken (oder mit `null` vergessen). Nur der Leser ruft das. */
export function umzugVormerken(praefix: string, v: Vorgemerkt | null): void {
  if (v) vorgemerkt.set(praefix, v);
  else vorgemerkt.delete(praefix);
}

/**
 * **Den Umzug ausführen** (Regel 3): erst ALLE Seiten im Gerät schreiben und nachlesen – erst wenn alle stehen, geht
 * etwas zum Konto. Scheitert eine (Speicher voll), kommt der alte Stand zurück und nichts wird hochgeladen. Viele
 * Seiten sind zugleich Quelle und Ziel; ein schrittweises „erst Ziele, dann leeren“ verlöre sonst, was eine Seite
 * gerade an eine andere abgegeben hat.
 */
function stricheUmziehen(seiten: UmzugSeite[], push: StrichPush): boolean {
  const vorher = seiten.map((s) => {
    const lk = lageSchluessel(s.key)!;
    return { s, lk, bild: localStorage.getItem(s.key), lage: localStorage.getItem(lk) };
  });
  let ok = true;
  for (const { s, lk } of vorher) {
    const lage = s.lage ? JSON.stringify(s.lage) : null;
    ok =
      lokalSchreiben(s.key, s.bild) &&
      lokalSchreiben(lk, lage) &&
      localStorage.getItem(s.key) === s.bild &&
      localStorage.getItem(lk) === lage;
    if (!ok) break;
  }
  if (!ok) {
    for (const v of vorher) {
      lokalSchreiben(v.s.key, v.bild);
      lokalSchreiben(v.lk, v.lage);
    }
    return false;
  }
  for (const s of seiten) {
    push(s.key, 'strokes', s.bild);
    push(s.key, 'strichLage', s.lage);
  }
  return true;
}

/**
 * Der Lage-Schlüssel zum LESEN: wie `lageSchluessel`, dazu der Spiegel der angesehenen fremden Ebene (OSN N7d-2). Nur
 * hier – geschrieben wird über `lageSchluessel`, und das kennt bewusst nur die eigenen Striche.
 */
function lageLeseSchluessel(drawKey: string): string | null {
  if (drawKey.startsWith(TEAM_VIEW_NS))
    return TEAM_VIEW_LAGE_NS + drawKey.slice(TEAM_VIEW_NS.length);
  return lageSchluessel(drawKey);
}

/**
 * Die Lage, die für die Striche dieser Seite gilt – `null` bei Altbestand oder wenn sie nicht zum Bild passt. Auch für
 * die Seiten der angesehenen fremden Ebene (`TEAM_VIEW_NS`).
 */
export function strichLageLesen(drawKey: string): StrichLage | null {
  const lk = lageLeseSchluessel(drawKey);
  if (!lk) return null;
  return lageFuerBild(
    jsonOderNull<StrichLage>(localStorage.getItem(lk)),
    localStorage.getItem(drawKey),
  );
}

/**
 * **Festmachen vor dem Umstellen** (OSN N7, wie die Texte in N3): Striche ohne gültige Lage bekommen die Lage, in der
 * sie gerade zu sehen sind. Nur das Feld wird geschrieben, das Bild bleibt unangetastet. Gibt zurück, ob geschrieben wurde.
 */
export function stricheFestmachen(drawKey: string, inSatz: SatzMitLage): boolean {
  const lk = lageSchluessel(drawKey);
  const bild = localStorage.getItem(drawKey);
  if (!lk || !bild || strichLageLesen(drawKey)) return false;
  const lage = strichLageAus(inSatz.satz, inSatz.lage, bild);
  lokalSchreiben(lk, JSON.stringify(lage));
  pushField(drawKey, 'strichLage', lage);
  return true;
}

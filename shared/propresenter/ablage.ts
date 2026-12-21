/**
 * **Die Ablage der ProPresenter-Brücke** (A17-2a, Datenvertrag im Bauplan A17): Kategorie `dienstplaner-propresenter`
 * („ProPresenter“) im Dienstplaner-Modul, über ihr Kürzel gefunden. **Jeder Wert hat genau einen Schreiber:**
 *
 * | Wert | schreibt | Inhalt |
 * | --- | --- | --- |
 * | Rechner (je PP-Rechner, eigene Kennung) | nur die Brücke | Lebenszeichen, Versionen, Termin, Playlist, letzter Abgleich, Pause, offene Änderungen, Quittung |
 * | Merkliste (je Termin und Rechner) | nur die Brücke | PP-UUID ↔ Ablaufpunkt (nach jedem eigenen Schreiben nachgelesen) |
 * | Auftrag (je Termin) | nur der Dienstplaner | „Playlist aktualisieren“: ID, wer, wann – gilt für alle Brücken dieses Termins |
 *
 * Werte tragen keinen Namen in ChurchTools – sie werden an `art` und Inhalt erkannt (Termin, Kennung). Die **Kennung** legt die
 * Brücke beim ersten Start selbst an (Entscheidung Alwin 09.12.2026); der Name aus ProPresenter `/version` ist nur Anzeige –
 * Umbenennen oder zwei gleich benannte Rechner stören so nicht.
 *
 * Hier stehen nur Regeln (Format, Lesen eines Werts, „verbunden“, Stand des Auftrags) – Lesen und Schreiben über ChurchTools
 * kommen mit der Brücke (A17-2c). Ein Wert in fremder Form zählt nicht; ein zu großer Wert wird nicht still gekürzt (`null`).
 */
import { z } from 'zod';
import { inhaltAus, MAX_ZEICHEN, type KategorieAngabe, type Wert } from '../ct/modulDaten';
import { kategorieName } from '../dienstplan/kategorieNamen';
import { PAUSE_GRUENDE, type PauseGrund } from './abgleich';
import { istSchluessel, type MerkEintrag } from './typen';

export const PP_KATEGORIE: KategorieAngabe = {
  kuerzel: 'dienstplaner-propresenter',
  name: kategorieName('ProPresenter'),
  beschreibung:
    'Angelegt vom Dienstplaner – lesen: alle, die den Dienstplaner nutzen; ändern: das Konto der ProPresenter-Brücke, Planer und wer die Live-Agenda steuert. Lebenszeichen und Merkliste je ProPresenter-Rechner, Aufträge „Playlist aktualisieren“ je Termin.',
};

export const PP_VERWEIGERT =
  'Die Ablage „Dienstplaner: ProPresenter“ dürfen nur das Konto der Brücke, Planer und wer die Live-Agenda steuert ändern.';

export const RECHNER_ART = { art: 'dienstplaner-pp-rechner', fassung: 1 } as const;
export const MERK_ART = { art: 'dienstplaner-pp-merk', fassung: 1 } as const;
export const AUFTRAG_ART = { art: 'dienstplaner-pp-auftrag', fassung: 1 } as const;

/** So lange gilt eine Brücke nach ihrem letzten Lebenszeichen als verbunden (ms). Sie meldet sich höchstens alle 2 Minuten. */
export const VERBUNDEN_MS = 5 * 60_000;

/** Höchstens so viele offene Änderungen stehen im Lebenszeichen, jede höchstens so lang – der Wert fasst 10.000 Zeichen. */
export const OFFEN_HOECHSTENS = 20;
export const OFFEN_ZEICHEN = 120;
/** Fehlertexte (Abgleich, Quittung) höchstens so lang, Name/Versionen/Playlist-Name höchstens `KURZ_ZEICHEN`. */
export const FEHLER_ZEICHEN = 500;
export const KURZ_ZEICHEN = 200;

const KENNUNG = /^[a-z0-9][a-z0-9-]{7,63}$/;

/** Eine Kennung für einen neuen Rechner – die Brücke legt sie beim ersten Start an und bewahrt sie in ihrer Einstellungsdatei. */
export function neueKennung(zufall: () => string = () => crypto.randomUUID()): string {
  return zufall().toLowerCase();
}

export const istKennung = (k: string): boolean => KENNUNG.test(k);

// ── Rechner (Lebenszeichen + Quittung) ───────────────────────────────────────────────────────────────────────────────────

export interface Quittung {
  /** Die ID des Auftrags, auf den sie antwortet. */
  auftrag: string;
  ergebnis: 'erledigt' | 'fehlgeschlagen';
  zeit: number;
  text?: string;
}

export interface Rechner {
  kennung: string;
  /** Name des Rechners aus ProPresenter (`/version`) – nur Anzeige. */
  name: string;
  /** Lebenszeichen: wann die Brücke zuletzt geschrieben hat (ms). */
  zeit: number;
  /** `pp`: der Text aus ProPresenter (`host_description` von `/version`, z. B. „ProPresenter 22“) – `null`, wenn nicht lesbar. */
  version: { bruecke: string; pp: string | null };
  /** Der Termin der Brücke und der Name ihrer Playlist – `null`: kein Termin mit Ablauf. */
  termin: { id: number; playlist: string | null } | null;
  /** Letzter Abgleich – `null`: noch keiner. */
  abgleich: { zeit: number; ok: boolean; text?: string } | null;
  pause: PauseGrund[];
  /** Was beim nächsten Abgleich geschrieben würde (kurze Texte), solange pausiert. */
  offen: string[];
  quittung: Quittung | null;
}

const quittungSchema = z.object({
  auftrag: z.string().min(1).max(100),
  ergebnis: z.enum(['erledigt', 'fehlgeschlagen']),
  zeit: z.number().int(),
  text: z.string().optional(),
});

const rechnerSchema = z.object({
  art: z.literal(RECHNER_ART.art),
  fassung: z.literal(RECHNER_ART.fassung),
  kennung: z.string().regex(KENNUNG),
  name: z.string(),
  zeit: z.number().int(),
  version: z.object({ bruecke: z.string(), pp: z.string().nullable() }),
  termin: z.object({ id: z.number().int(), playlist: z.string().nullable() }).nullable(),
  abgleich: z
    .object({ zeit: z.number().int(), ok: z.boolean(), text: z.string().optional() })
    .nullable(),
  pause: z.array(z.enum(PAUSE_GRUENDE)),
  offen: z.array(z.string()),
  quittung: quittungSchema.nullable(),
});

const kuerzen = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/**
 * Der Text des Lebenszeichens – passt immer in einen Wert: Offene Änderungen werden gekürzt (Anzahl und Länge), Name und
 * Fehlertexte (Abgleich, Quittung) auch – eine lange Antwort von ProPresenter oder ChurchTools (z. B. eine HTML-Seite zu
 * einem 502) ließe das Schreiben sonst scheitern, und der Dienstplaner zeigte „meldet sich nicht“, obwohl die Brücke läuft.
 */
export function rechnerText(r: Rechner): string {
  const offen = r.offen.slice(0, OFFEN_HOECHSTENS).map((t) => kuerzen(t, OFFEN_ZEICHEN));
  if (r.offen.length > OFFEN_HOECHSTENS)
    offen[OFFEN_HOECHSTENS - 1] = `… und ${r.offen.length - OFFEN_HOECHSTENS + 1} weitere`;
  const text = (ohneTexte: boolean) =>
    JSON.stringify({
      ...RECHNER_ART,
      ...r,
      name: kuerzen(r.name, KURZ_ZEICHEN),
      version: {
        bruecke: kuerzen(r.version.bruecke, KURZ_ZEICHEN),
        pp: r.version.pp === null ? null : kuerzen(r.version.pp, KURZ_ZEICHEN),
      },
      termin: r.termin && {
        id: r.termin.id,
        playlist: r.termin.playlist === null ? null : kuerzen(r.termin.playlist, KURZ_ZEICHEN),
      },
      abgleich: r.abgleich && mitText(r.abgleich, ohneTexte),
      quittung: r.quittung && mitText(r.quittung, ohneTexte),
      offen: ohneTexte ? [`${r.offen.length} offene Änderungen`] : offen,
    });
  // Zeichen, die JSON maskiert (Anführungszeichen, Steuerzeichen), können den gekürzten Text noch verlängern – dann ohne Texte.
  const voll = text(false);
  return voll.length <= MAX_ZEICHEN ? voll : text(true);
}

function mitText<T extends { text?: string }>(x: T, ohne: boolean): T {
  if (x.text === undefined) return x;
  return { ...x, text: ohne ? '' : kuerzen(x.text, FEHLER_ZEICHEN) };
}

/** Ein Lebenszeichen aus einem Wert – `null`, wenn er nicht von uns ist. */
export function rechnerAus(wert: Wert): Rechner | null {
  const s = rechnerSchema.safeParse(inhaltAus<unknown>(wert, RECHNER_ART.art, RECHNER_ART.fassung));
  if (!s.success) return null;
  const { art: _a, fassung: _f, ...r } = s.data;
  return r;
}

/** Alle Lebenszeichen der Kategorie (je Kennung der Wert mit der kleinsten ID). */
export function rechnerListe(werte: readonly Wert[]): { wert: Wert; rechner: Rechner }[] {
  const je = new Map<string, { wert: Wert; rechner: Rechner }>();
  for (const wert of [...werte].sort((a, b) => a.id - b.id)) {
    const rechner = rechnerAus(wert);
    if (rechner && !je.has(rechner.kennung)) je.set(rechner.kennung, { wert, rechner });
  }
  return [...je.values()];
}

/** „Verbunden“: Lebenszeichen jünger als 5 Minuten. Sonst „meldet sich nicht“ (mit der Zeit der letzten Meldung). */
export const verbunden = (r: Pick<Rechner, 'zeit'>, jetzt: number): boolean =>
  jetzt - r.zeit < VERBUNDEN_MS;

// ── Merkliste ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Merkliste {
  terminId: number;
  kennung: string;
  /** UUID der Playlist in ProPresenter. */
  playlist: string;
  eintraege: MerkEintrag[];
}

const merkSchema = z.object({
  art: z.literal(MERK_ART.art),
  fassung: z.literal(MERK_ART.fassung),
  terminId: z.number().int(),
  kennung: z.string().regex(KENNUNG),
  playlist: z.string().min(1),
  e: z.array(
    z.object({
      u: z.string().min(1),
      k: z.string().refine(istSchluessel).nullable(),
      g: z.string().nullable(),
    }),
  ),
});

/** Der Text der Merkliste – `null`, wenn er nicht in einen Wert passt (dann nicht schreiben, nie still kürzen). */
export function merkText(m: Merkliste): string | null {
  const text = JSON.stringify(merkInhalt(m));
  return text.length <= MAX_ZEICHEN ? text : null;
}

/** Die Merkliste in ihrer gespeicherten Form – dieselbe in der Ablage und im Spiegel der Brücke. */
export function merkInhalt(m: Merkliste) {
  return {
    ...MERK_ART,
    terminId: m.terminId,
    kennung: m.kennung,
    playlist: m.playlist,
    e: m.eintraege.map((x) => ({ u: x.uuid, k: x.key, g: x.gesendet })),
  };
}

/** Eine Merkliste aus einem Wert – `null`, wenn er nicht von uns ist. */
export function merkAus(wert: Wert): Merkliste | null {
  return merkAusInhalt(inhaltAus<unknown>(wert, MERK_ART.art, MERK_ART.fassung));
}

/** Eine Merkliste aus dem gelesenen Inhalt (Ablage oder Spiegel der Brücke) – `null`: nicht in unserer Form. */
export function merkAusInhalt(inhalt: unknown): Merkliste | null {
  const s = merkSchema.safeParse(inhalt);
  if (!s.success) return null;
  return {
    terminId: s.data.terminId,
    kennung: s.data.kennung,
    playlist: s.data.playlist,
    eintraege: s.data.e.map((x) => ({ uuid: x.u, key: x.k, gesendet: x.g })),
  };
}

/** Die Merkliste dieses Termins und Rechners (bei zweien die mit der kleinsten ID) – `null`: keine. */
export function merkVon(
  werte: readonly Wert[],
  terminId: number,
  kennung: string,
): { wert: Wert; merk: Merkliste } | null {
  for (const wert of [...werte].sort((a, b) => a.id - b.id)) {
    const merk = merkAus(wert);
    if (merk && merk.terminId === terminId && merk.kennung === kennung) return { wert, merk };
  }
  return null;
}

// ── Auftrag „Playlist aktualisieren“ ─────────────────────────────────────────────────────────────────────────────────────

export interface Auftrag {
  terminId: number;
  /** Eindeutig je Knopfdruck – die Quittung nennt sie. */
  id: string;
  /** Wer gedrückt hat (Anzeige). */
  wer: { personId: number; name: string };
  zeit: number;
}

const auftragSchema = z.object({
  art: z.literal(AUFTRAG_ART.art),
  fassung: z.literal(AUFTRAG_ART.fassung),
  terminId: z.number().int(),
  id: z.string().min(1).max(100),
  wer: z.object({ personId: z.number().int(), name: z.string() }),
  zeit: z.number().int(),
});

export const auftragText = (a: Auftrag): string => JSON.stringify({ ...AUFTRAG_ART, ...a });

/** Ein Auftrag aus einem Wert – `null`, wenn er nicht von uns ist. */
export function auftragAus(wert: Wert): Auftrag | null {
  const s = auftragSchema.safeParse(inhaltAus<unknown>(wert, AUFTRAG_ART.art, AUFTRAG_ART.fassung));
  if (!s.success) return null;
  const { art: _a, fassung: _f, ...a } = s.data;
  return a;
}

/** Der Auftrag dieses Termins (bei zweien der neueste) – `null`: keiner (oder zurückgenommen = Wert gelöscht). */
export function auftragVon(
  werte: readonly Wert[],
  terminId: number,
): { wert: Wert; auftrag: Auftrag } | null {
  let bester: { wert: Wert; auftrag: Auftrag } | null = null;
  for (const wert of werte) {
    const auftrag = auftragAus(wert);
    if (!auftrag || auftrag.terminId !== terminId) continue;
    if (!bester || auftrag.zeit > bester.auftrag.zeit) bester = { wert, auftrag };
  }
  return bester;
}

/** Muss die Brücke den Auftrag noch ausführen? Nur, wenn ihre letzte Quittung nicht schon auf ihn antwortet. */
export const auftragOffen = (a: Auftrag, r: Pick<Rechner, 'quittung'>): boolean =>
  r.quittung?.auftrag !== a.id;

/** Was der Dienstplaner zu einem Auftrag zeigt, je Rechner. */
export type AuftragStand =
  | { stand: 'unterwegs' }
  | { stand: 'erledigt'; zeit: number }
  | { stand: 'fehlgeschlagen'; zeit: number; text: string }
  | { stand: 'meldet-sich-nicht'; seit: number };

/**
 * **Stand eines Auftrags bei einem Rechner:** Antwortet seine Quittung auf genau diesen Auftrag, gilt sie (die Brücke quittiert
 * erst nach dem Nachlesen der Playlist). Sonst unterwegs – außer die Brücke meldet sich nicht; dann bleibt der Auftrag liegen.
 * `null`: Der Rechner ist auf einem anderen Termin – er liest diesen Auftrag gar nicht, er gehört nicht in die Anzeige.
 */
export function auftragStand(a: Auftrag, r: Rechner, jetzt: number): AuftragStand | null {
  if (r.termin?.id !== a.terminId) return null;
  const q = r.quittung;
  if (q && q.auftrag === a.id) {
    return q.ergebnis === 'erledigt'
      ? { stand: 'erledigt', zeit: q.zeit }
      : { stand: 'fehlgeschlagen', zeit: q.zeit, text: q.text ?? '' };
  }
  return verbunden(r, jetzt)
    ? { stand: 'unterwegs' }
    : { stand: 'meldet-sich-nicht', seit: r.zeit };
}

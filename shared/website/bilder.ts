/**
 * **Die Bilder der Website** (Bauplan Website W4-1, E-W33): Sie liegen als Dateien an einer Seite einer **Wiki-Kategorie** in
 * ChurchTools (die „Bildablage“). Hier steht, was dazu in `shared/` gehört – die Adresse eines Bildes und das Sicherstellen
 * der Ablage; Rechte (`rechte.ts`) und der Anschluss (`website/src/rechte.ts`) sind woanders.
 *
 * **Die Kennung:** `BildRef.id` einer ChurchTools-Datei ist `"<dateiId>/<hash>"` – der Teil der `imageUrl` nach `/images/`
 * (gemessen: `<basis>/images/<dateiId>/<hash>`, öffentlich, der Hash bleibt stabil). Alles andere (z. B. `'platzhalter'`) ist
 * kein ChurchTools-Bild.
 *
 * **Die EINE Adress-Funktion ist `ctBildAdresse`:** Die Vorschau nutzt sie jetzt, der Bau-Dienst (W5) nutzt sie später – nicht
 * ein zweites Mal nachbauen (sonst zeigt die Website andere Bilder als die Vorschau).
 */
import { ctId } from '../ct/ctId';
import { werteLesen, type ModulPort } from '../ct/modulDaten';
import { NAMENS_TRENNER } from './einrichten';
import { UNKLAR_TEXT, benutztText, type Benutzung } from './bildBenutzung';
import { BILDER_ART, bilderAusWerten, bilderSetzen, type WebsiteBilder } from './mailWerte';
import type { SpeicherOrt } from './speicher';
import type { BildRef } from './modell';

/** `<dateiId>/<hash>` – die Dateinummer, dann der Hash (hex). */
const CT_BILD_ID = /^\d+\/[0-9a-f]{16,128}$/;

/** Ist das die Kennung einer ChurchTools-Datei (und kein Platzhalter)? */
export const istCtBild = (bild: BildRef): boolean => CT_BILD_ID.test(bild.id);

/**
 * **Die Adresse eines Bildes in der gewünschten Breite** (verkleinert, WebP) – `null` für alles, was keine ChurchTools-Kennung
 * ist (z. B. `'platzhalter'`): Der Aufrufer nimmt dann sein Ersatzbild. `basis`: die Adresse der Instanz ohne Schrägstrich am Ende.
 */
export function ctBildAdresse(basis: string, bild: BildRef, breite: number): string | null {
  if (!istCtBild(bild)) return null;
  return `${basis.replace(/\/+$/, '')}/images/${bild.id}?w=${Math.round(breite)}&h=auto&fit=max&fm=webp&q=80`;
}

// ── Die Dateien der Bildablage (W4-2a) ─────────────────────────────────────────────────────────────────────────────────

/** Ein Bild der Ablage, wie das Fenster „Bild wählen“ es zeigt. `bild` ist das, was im Baustein gespeichert wird. */
export interface AblageBild {
  bild: BildRef;
  /** Die Dateinummer in ChurchTools – daran erkennt man den Eintrag nach dem Hochladen wieder. */
  dateiId: number;
  name: string;
  /** Bytes; `null`, wenn ChurchTools sie nicht nennt. */
  groesse: number | null;
  /** Wann hochgeladen (ISO) – `null`, wenn ChurchTools es nicht nennt. */
  erstellt: string | null;
}

/** `<dateiId>/<hash>` aus der `imageUrl` einer Datei (`<basis>/images/<dateiId>/<hash>`, ggf. mit `?…`) – sonst `null`. */
export function bildIdAusAdresse(adresse: unknown): string | null {
  if (typeof adresse !== 'string') return null;
  const m = /\/images\/(\d+\/[0-9a-f]{16,128})(?:[?#].*)?$/.exec(adresse);
  return m ? m[1] : null;
}

const masse = (n: unknown): number | undefined =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 20000 ? n : undefined;

/**
 * **Die Bilder aus der Dateiliste einer Wiki-Seite** (`GET /files/wiki_<kategorie>/<seite>`, gemessen 11.12.2026): nur Einträge
 * mit gültiger Bild-Kennung in der `imageUrl` – alles andere (Schriftdateien, PDFs …) ist kein Bild und bleibt weg –, **neueste
 * zuerst** (`createdDate`, bei Gleichstand oder ohne Angabe die Dateinummer absteigend). Maße aus `imageMetadata`, wenn sie passen.
 */
export function ablageBilderAus(roh: unknown): AblageBild[] {
  if (!Array.isArray(roh)) return [];
  const bilder: AblageBild[] = [];
  for (const e of roh as Record<string, unknown>[]) {
    if (e === null || typeof e !== 'object') continue;
    const id = bildIdAusAdresse(e.imageUrl);
    const dateiId = ctId(e.id);
    if (id === null || dateiId === null) continue;
    const meta = (e.imageMetadata ?? {}) as Record<string, unknown>;
    const angelegt = (e.meta as Record<string, unknown> | undefined)?.createdDate;
    bilder.push({
      bild: ohneLeere({ id, breite: masse(meta.width), hoehe: masse(meta.height) }),
      dateiId,
      name: typeof e.name === 'string' && e.name !== '' ? e.name : `Bild ${dateiId}`,
      groesse: typeof e.size === 'number' && e.size >= 0 ? e.size : null,
      erstellt:
        typeof angelegt === 'string' && !Number.isNaN(Date.parse(angelegt)) ? angelegt : null,
    });
  }
  const zeit = (b: AblageBild): number => (b.erstellt === null ? 0 : Date.parse(b.erstellt));
  return bilder.sort((a, b) => zeit(b) - zeit(a) || b.dateiId - a.dateiId);
}

/** Ein `BildRef` ohne die Felder, die `undefined` sind (das Modell kennt sie nur, wenn sie da sind). */
function ohneLeere(b: BildRef): BildRef {
  const r: BildRef = { id: b.id };
  if (b.breite !== undefined) r.breite = b.breite;
  if (b.hoehe !== undefined) r.hoehe = b.hoehe;
  return r;
}

/** Der Pfad der Dateien der Bildablage: `/files/wiki_<kategorie>/<seite>`. */
export const ablagePfad = (a: { kategorie: number; seite: string }): string =>
  `/files/wiki_${a.kategorie}/${encodeURIComponent(a.seite)}`;

/** Der Anschluss an die Dateien der Ablage – in der Erweiterung `ctDaten` und `ctHochladen`, in Tests ein Nachbau. */
export interface AblagePort {
  /** `GET /api<pfad>`, `data` ausgepackt. */
  lesen(pfad: string): Promise<unknown>;
  /** Die Datei hochladen (Feld `files[]`); die Antwort von ChurchTools, ausgepackt oder nicht. */
  hochladen(pfad: string, datei: File, fortschritt?: (anteil: number) => void): Promise<unknown>;
  /** `DELETE /api<pfad>` (W4-2b: `/files/<dateiId>`, gemessen 204). Wirft bei jedem Fehler. */
  loeschen(pfad: string): Promise<unknown>;
  fehler(status: number, meldung: string): Error;
}

/** Die Bilder der Ablage, frisch gelesen. Ein Lesefehler wird geworfen – nie „leer“. */
export async function ablageBilderLesen(
  p: AblagePort,
  a: { kategorie: number; seite: string },
): Promise<AblageBild[]> {
  return ablageBilderAus(await p.lesen(ablagePfad(a)));
}

/** Die Dateinummer aus der Antwort auf das Hochladen (`{ data: [ {id …} ] }` oder schon ausgepackt). */
function dateiIdAusAntwort(antwort: unknown): number | null {
  const rumpf = (antwort ?? {}) as { data?: unknown };
  const liste = Array.isArray(antwort) ? antwort : rumpf.data;
  const erste = Array.isArray(liste) ? (liste[0] as { id?: unknown } | undefined) : undefined;
  return ctId(erste?.id);
}

/**
 * **Ein Bild hochladen – und erst glauben, wenn es in der Liste steht** (Lehre vom 11.08.2026: ein 200 ist kein Beleg).
 * 1. Vorher die Liste lesen (scheitert das, wird **nichts** hochgeladen) und die Bild-Kennungen merken.
 * 2. Hochladen. Ein Fehler (Zeitgrenze, 5xx, Netz) wird gemerkt, **nicht sofort geworfen**: Vielleicht ist die Datei trotzdem
 *    angekommen.
 * 3. Die Liste neu lesen. Neu ist die Datei, deren Nummer die Antwort nannte, sonst das neueste Bild, das vorher nicht da war.
 *    Gefunden → Erfolg, auch nach einem Fehler beim Hochladen. Nicht gefunden → der gemerkte Fehler, sonst eine Meldung.
 *
 * Liefert das Bild und die frische Liste (damit das Fenster nicht noch einmal lesen muss).
 */
export async function ablageBildHochladen(
  p: AblagePort,
  a: { kategorie: number; seite: string },
  datei: File,
  fortschritt?: (anteil: number) => void,
): Promise<{ neu: AblageBild; liste: AblageBild[] }> {
  const vorher = new Set((await ablageBilderLesen(p, a)).map((b) => b.bild.id));
  let antwort: unknown = null;
  let fehler: Error | null = null;
  try {
    antwort = await p.hochladen(ablagePfad(a), datei, fortschritt);
  } catch (e) {
    fehler = e instanceof Error ? e : new Error(String(e));
  }
  let liste: AblageBild[];
  try {
    liste = await ablageBilderLesen(p, a);
  } catch {
    if (fehler !== null) throw fehler;
    throw p.fehler(
      502,
      `„${datei.name}“ ist vermutlich hochgeladen, die Liste der Bilder lässt sich aber gerade nicht lesen. Bitte öffne das Fenster gleich noch einmal.`,
    );
  }
  const genannt = dateiIdAusAntwort(antwort);
  const neu =
    (genannt !== null ? liste.find((b) => b.dateiId === genannt) : undefined) ??
    liste.find((b) => !vorher.has(b.bild.id));
  if (neu) return { neu, liste };
  if (fehler !== null) throw fehler;
  throw p.fehler(
    502,
    `ChurchTools meldet „${datei.name}“ als hochgeladen, in der Bildablage ist es aber nicht zu finden. Bitte noch einmal versuchen.`,
  );
}

/**
 * **Ein Bild aus der Ablage löschen – nur, wenn es nirgends mehr steckt, und erst glauben, wenn es aus der Liste verschwunden
 * ist** (W4-2b, E-W34; Lehre vom 11.08.2026: ein 204 ist kein Beleg).
 * 1. **Frisch prüfen** (`pruefen`, in der Erweiterung `bildBenutzungLesen`): benutzt oder unklar → es wird **nichts gelöscht**.
 * 2. `DELETE /files/<dateiId>`. Ein Fehler wird gemerkt, **nicht sofort geworfen** – vielleicht ist es trotzdem angekommen.
 * 3. Die Liste neu lesen. Steht das Bild nicht mehr darin → Erfolg (auch nach einem Fehler). Steht es noch darin → der gemerkte
 *    Fehler, sonst eine Meldung. Lässt sich die Liste nicht lesen → eine Meldung „unklar“, **kein** Erfolg.
 *
 * Liefert die frische Liste.
 */
export async function ablageBildLoeschen(
  p: AblagePort,
  a: { kategorie: number; seite: string },
  bild: AblageBild,
  pruefen: () => Promise<Benutzung>,
): Promise<AblageBild[]> {
  const lage = await pruefen();
  if (lage.art === 'benutzt')
    throw p.fehler(409, `„${bild.name}“ wurde nicht gelöscht. ${benutztText(lage.wo)}`);
  if (lage.art === 'unklar')
    throw p.fehler(409, `„${bild.name}“ wurde nicht gelöscht. ${UNKLAR_TEXT}`);
  let fehler: Error | null = null;
  try {
    await p.loeschen(`/files/${bild.dateiId}`);
  } catch (e) {
    fehler = e instanceof Error ? e : new Error(String(e));
  }
  let liste: AblageBild[];
  try {
    liste = await ablageBilderLesen(p, a);
  } catch {
    throw p.fehler(
      502,
      `Ob „${bild.name}“ gelöscht ist, lässt sich gerade nicht prüfen. Bitte öffne das Fenster gleich noch einmal.`,
    );
  }
  if (!liste.some((b) => b.dateiId === bild.dateiId)) return liste;
  if (fehler !== null) throw fehler;
  throw p.fehler(
    502,
    `ChurchTools meldet „${bild.name}“ als gelöscht, es steht aber noch in der Bildablage. Bitte noch einmal versuchen.`,
  );
}

// ── Die Bildablage sicherstellen ───────────────────────────────────────────────────────────────────────────────────────

/** Der Anschluss ans Wiki: der Speicher-Anschluss plus ein `POST`, der die Antwort (`data`) zurückgibt. */
export interface BilderPort extends ModulPort {
  anlegen<T>(pfad: string, json: unknown, verweigert: string): Promise<T>;
}

export const BILDER_SEITE_TITEL = 'Bilder';
export const BILDER_VERWEIGERT =
  'Die Bildablage anlegen darf nur, wer in ChurchTools Wiki-Kategorien anlegen darf (ein Admin).';

/** Der Name der Wiki-Kategorie: „Website: Bilder · Gruppenname“. */
export const bilderKategorieName = (gruppenName: string): string =>
  `Website: Bilder${NAMENS_TRENNER}${gruppenName}`;

const kategorienImWiki = async (p: BilderPort): Promise<number[]> =>
  ((await p.daten<{ id?: unknown }[] | null>('/wiki/categories')) ?? []).flatMap((k) => {
    const id = ctId(k?.id);
    return id === null ? [] : [id];
  });

const seitenImWiki = async (p: BilderPort, kategorie: number): Promise<string[]> =>
  ((await p.daten<{ identifier?: unknown }[] | null>(`/wiki/categories/${kategorie}/pages`)) ?? [])
    .map((s) => s?.identifier)
    .filter((i): i is string => typeof i === 'string' && i !== '');

/**
 * **Die Bildablage da haben – ohne zu raten, jeder Schritt nachgelesen** (ein 201 ist kein Beleg, Lehre vom 11.08.2026):
 * 1. Der Wert `website-bilder` nennt Kategorie und Seite. Gibt es beide im Wiki noch → wiederverwenden, nichts anlegen.
 * 2. Sonst: fehlt die Kategorie, wird sie angelegt (ChurchTools legt dabei selbst eine Seite „main“ an) und **in der Liste
 *    gesucht**; fehlt die Seite „Bilder“, wird sie angelegt und **in der Seitenliste gesucht**. Wird etwas nicht gefunden, wirft
 *    es – und es wird kein Wert geschrieben.
 * 3. Erst dann der Wert (`bilderSetzen`, liest selbst nach).
 *
 * Vorübergehende Fehler werden geworfen, **nichts wird gelöscht oder zurückgenommen**; ein zweiter Versuch macht weiter. (Ist
 * nur die Kategorie entstanden, bevor ein Fehler kam, legt der nächste Versuch eine zweite an – die erste bleibt leer stehen
 * und lässt sich in ChurchTools von Hand löschen.)
 */
export async function bildablageSicherstellen(
  p: BilderPort,
  o: SpeicherOrt,
  gruppenName: string,
): Promise<WebsiteBilder> {
  const bekannt = bilderAusWerten(await werteLesen(o.p, o.modul, o.kategorie));
  let kategorie: number | null = null;
  if (bekannt && (await kategorienImWiki(p)).includes(bekannt.kategorie)) {
    kategorie = bekannt.kategorie;
    if ((await seitenImWiki(p, kategorie)).includes(bekannt.seite)) return bekannt;
  }
  const name = bilderKategorieName(gruppenName);
  if (kategorie === null) {
    const neu = await p.anlegen<{ id?: unknown } | null>(
      '/wiki/categories',
      { name, sortKey: 999, inMenu: false, fileAccessWithoutPermission: false },
      BILDER_VERWEIGERT,
    );
    const id = ctId(neu?.id);
    if (id === null || !(await kategorienImWiki(p)).includes(id))
      throw p.fehler(502, `ChurchTools hat die Wiki-Kategorie „${name}“ nicht angelegt.`);
    kategorie = id;
  }
  const seite = await p.anlegen<{ identifier?: unknown } | null>(
    `/wiki/categories/${kategorie}/pages`,
    {
      title: BILDER_SEITE_TITEL,
      text: 'Hier liegen die Bilder der Website. Bitte nichts von Hand ändern oder löschen – die Erweiterung „Website“ verwaltet diese Seite.',
      isMarkdown: true,
      onStartpage: false,
    },
    BILDER_VERWEIGERT,
  );
  const kennung = typeof seite?.identifier === 'string' ? seite.identifier : '';
  if (kennung === '' || !(await seitenImWiki(p, kategorie)).includes(kennung))
    throw p.fehler(
      502,
      `ChurchTools hat die Seite „${BILDER_SEITE_TITEL}“ in „${name}“ nicht angelegt.`,
    );
  await bilderSetzen(o, kategorie, kennung);
  return { art: BILDER_ART, fassung: 1, kategorie, seite: kennung };
}

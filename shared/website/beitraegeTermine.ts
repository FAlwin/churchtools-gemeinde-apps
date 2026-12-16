/**
 * **Beiträge und Termine aus ChurchTools → die neutralen Formen des Renderers** (Bauplan Website W5-5-2). Reine Funktionen über
 * die Antwort: kein Netz, keine Uhr, kein Zufall, nichts aus dem Browser – der Bau-Dienst holt (`inhalteHolen.ts`, W5-5-3), die Vorschau in der
 * Erweiterung zeigt Vorschau-Daten (W5-5-4), beide gehen durch **diese eine** Abbildung. Wer die Rohform ein zweites Mal liest,
 * liest sie irgendwann anders.
 *
 * **Die Eingabe muss OHNE Anmeldung geholt sein.** Welche Beiträge und Termine öffentlich sind, entscheidet ChurchTools – wer sie
 * ohne Anmeldung abruft, bekommt genau das; diese Regel wird hier **nicht nachgebaut** (eine zweite Regel würde irgendwann von der
 * ersten abweichen, und ein interner Termin stünde im Netz). Die Rohform kennt `isInternal`, gelesen wird es nicht.
 *
 * **Nie still leer.** Ist die Antwort keine Liste oder fehlt einem Eintrag Nummer, Zeitpunkt oder Kalender, hat sich die Form
 * geändert – dann wird **geworfen** (`InhalteUnlesbar`, die Meldung nennt nie Inhalte): Der Bau-Dienst lässt die bisherige Website
 * stehen, statt sie leer zu überschreiben. Eine **leere Liste** ist gültig (`[]`): es gibt eben nichts.
 *
 * **Der Verfasser** eines Beitrags (`actor`: Name, Bild) wird **nie** gelesen oder übernommen – auch sein Bild nicht, es hat die
 * gleiche `/images/…`-Adresse wie die Bilder des Beitrags (die kommen nur aus `images`/`imagesMeta`).
 *
 * **Ein Termin-Link** (`base.link`) wird bewusst nicht übernommen. Beginn und Ende kommen immer aus `calculated` (bei
 * Wiederholungen die Zeiten des jeweiligen Vorkommens, nicht der Serie).
 *
 * Das Ergebnis ist fertig und **fest sortiert**: Beiträge neueste zuerst (bei gleichem Zeitpunkt die höhere Nummer zuerst), Termine
 * nach Beginn (bei Gleichstand die kleinere Termin-Nummer zuerst) – die Reihenfolge der Eingabe ändert nichts.
 */
import { ctId } from '../ct/ctId';
import { bildIdAusAdresse, masse, ohneLeere } from './bilder';
import type { BildRef } from './modell';
import type { Beitrag, BeitragBild, Termin } from './render';

/** Die Antwort von ChurchTools ist nicht so, wie wir sie lesen. Die Meldung nennt nie Inhalte (Namen, Texte). */
export class InhalteUnlesbar extends Error {
  constructor(meldung: string) {
    super(meldung);
    this.name = 'InhalteUnlesbar';
  }
}

type Roh = Record<string, unknown>;
const istObjekt = (v: unknown): v is Roh =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const objekt = (v: unknown): Roh | undefined => (istObjekt(v) ? v : undefined);
/** Ein nicht leerer Text (Leerraum zählt als leer), sonst `undefined`. */
const text = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;

/** Ein Zeitpunkt, mit dem sich rechnen lässt (`Date.parse` rechnet nur, es liest keine Uhr). `NaN`, wenn nicht. */
const zeitMs = (v: unknown): number => (typeof v === 'string' ? Date.parse(v) : Number.NaN);

function liste(roh: unknown, was: string): unknown[] {
  if (!Array.isArray(roh))
    throw new InhalteUnlesbar(
      `Die ${was} aus ChurchTools haben nicht die erwartete Form (keine Liste) – die bisherige Website bleibt.`,
    );
  return roh;
}

const kaputt = (was: string, n: number, feld: string): InhalteUnlesbar =>
  new InhalteUnlesbar(
    `${was} Nr. ${n + 1} aus ChurchTools hat kein brauchbares Feld „${feld}“ – die Form hat sich geändert, die bisherige Website bleibt.`,
  );

// ── Beiträge ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Die Dateinummer einer Bildkennung `<dateiId>/<hash>`. */
const dateiNummer = (b: BildRef): number => Number(b.id.split('/')[0]);

/**
 * Die Bilder eines Beitrags: in der Reihenfolge von `images` (fehlt es oder ist es leer: `imagesMeta`), Kennung per
 * `bildIdAusAdresse` (was keine ist, fällt weg), ohne Doppelte; die Beschreibung aus `imagesMeta` über **dieselbe Bildkennung**
 * zugeordnet (leer oder `null` → kein Feld). Maße gibt die Liste nicht her.
 */
function beitragBilder(roh: Roh): BeitragBild[] {
  const meta: Roh[] = [];
  if (Array.isArray(roh.imagesMeta))
    for (const m of roh.imagesMeta as unknown[]) {
      const eintrag = objekt(m);
      if (eintrag) meta.push(eintrag);
    }
  const beschreibung = new Map<string, string>();
  for (const m of meta) {
    const id = bildIdAusAdresse(m.imageUrl);
    const t = text(m.description);
    if (id !== null && t !== undefined && !beschreibung.has(id)) beschreibung.set(id, t);
  }
  const adressen =
    Array.isArray(roh.images) && roh.images.length > 0 ? roh.images : meta.map((m) => m.imageUrl);
  const gesehen = new Set<string>();
  const bilder: BeitragBild[] = [];
  for (const a of adressen) {
    const id = bildIdAusAdresse(a);
    if (id === null || gesehen.has(id)) continue;
    gesehen.add(id);
    const b = beschreibung.get(id);
    bilder.push(b === undefined ? { bild: { id } } : { bild: { id }, beschreibung: b });
  }
  return bilder;
}

/**
 * Die Beiträge aus der Antwort von `GET /posts` (`data`). `datum` = `publishedDate`, sonst `publicationDate`, sonst
 * `meta.createdDate` (der erste, der nicht `null` ist – ist er dann nicht lesbar, wirft es). Wirft `InhalteUnlesbar` bei einer
 * Antwort ohne Liste und bei einem Eintrag ohne Nummer oder Zeitpunkt.
 */
export function beitraegeAusCt(roh: unknown): Beitrag[] {
  const eintraege = liste(roh, 'Beiträge').map((e, n) => {
    const p = objekt(e);
    if (!p) throw kaputt('Beitrag', n, 'Beitrag');
    const nummer = ctId(p.id);
    if (nummer === null) throw kaputt('Beitrag', n, 'id');
    const roheZeit = [p.publishedDate, p.publicationDate, objekt(p.meta)?.createdDate].find(
      (z) => z !== null && z !== undefined,
    );
    if (Number.isNaN(zeitMs(roheZeit))) throw kaputt('Beitrag', n, 'Zeitpunkt');
    const gruppe = objekt(p.group);
    const gruppenId = ctId(gruppe?.domainIdentifier);
    const gruppenName = text(gruppe?.title);
    const beitrag: Beitrag = {
      id: String(nummer),
      titel: typeof p.title === 'string' ? p.title.trim() : '',
      text: typeof p.content === 'string' ? p.content : '',
      datum: roheZeit as string,
      ...(gruppenId !== null ? { gruppenId } : {}),
      ...(gruppenName !== undefined ? { gruppenName } : {}),
      bilder: beitragBilder(p),
    };
    return { beitrag, nummer, ms: zeitMs(roheZeit) };
  });
  return eintraege.sort((a, b) => b.ms - a.ms || b.nummer - a.nummer).map((e) => e.beitrag);
}

/**
 * **Die Reihenfolge der Bilder festigen** (gemessen 15.12.2026): ChurchTools nennt den `sortKey` der Bilder nicht; haben mehrere
 * denselben, kommt **jeder Abruf in anderer Reihenfolge**. Entscheidung 16.12.2026: Die Website zeigt die Reihenfolge von
 * ChurchTools; nur wenn ChurchTools keine feste hat, gilt die des Hochladens (die Dateinummer wächst mit dem Hochladen).
 *
 * Dazu zwei Abrufe hintereinander vergleichen: Hat ein Beitrag in beiden **dieselben Bilder in verschiedener Reihenfolge**, hat
 * ChurchTools keine feste – seine Bilder werden nach Dateinummer aufsteigend geordnet. Sonst bleibt die erste Fassung. Rein,
 * die Eingaben bleiben unverändert. Benutzt wird sie von `inhalteHolen.ts` (Bau-Dienst, W5-5-3).
 */
export function bildreihenfolgeFestigen(erste: Beitrag[], zweite: Beitrag[]): Beitrag[] {
  const nachNummer = new Map(zweite.map((b) => [b.id, b]));
  return erste.map((b) => {
    const z = nachNummer.get(b.id);
    if (!z || z.bilder.length !== b.bilder.length) return b;
    const idsA = b.bilder.map((x) => x.bild.id);
    const idsB = z.bilder.map((x) => x.bild.id);
    const gleicheMenge = new Set(idsB).size === idsB.length && idsA.every((i) => idsB.includes(i));
    if (!gleicheMenge || idsA.every((i, n) => i === idsB[n])) return b;
    const bilder = [...b.bilder].sort(
      (x, y) =>
        dateiNummer(x.bild) - dateiNummer(y.bild) ||
        (x.bild.id < y.bild.id ? -1 : x.bild.id > y.bild.id ? 1 : 0),
    );
    return { ...b, bilder };
  });
}

// ── Termine ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Der Ort: `name` (Rückfall `meetingAt`), sonst „Straße, PLZ Ort“ aus dem, was da ist; nichts da → `undefined`. */
function terminOrt(adresse: unknown): string | undefined {
  const a = objekt(adresse);
  if (!a) return undefined;
  const benannt = text(a.name) ?? text(a.meetingAt);
  if (benannt !== undefined) return benannt;
  const plzOrt = [text(a.zip), text(a.city)].filter((z) => z !== undefined).join(' ');
  return (
    [text(a.street), plzOrt].filter((z) => z !== undefined && z !== '').join(', ') || undefined
  );
}

/** Das Bild eines Termins (`image.imageUrl`, Maße aus `imageMetadata`, wenn brauchbar). */
function terminBild(roh: unknown): BildRef | undefined {
  const b = objekt(roh);
  const id = b ? bildIdAusAdresse(b.imageUrl) : null;
  if (!b || id === null) return undefined;
  const meta = objekt(b.imageMetadata) ?? {};
  return ohneLeere({ id, breite: masse(meta.width), hoehe: masse(meta.height) });
}

/** Ein ganztägiger Termin nennt nur den Tag (`JJJJ-MM-TT`, Ende einschließlich) – auch wenn jemand Uhrzeit mitgeliefert hätte. */
const ganzerTag = (z: string): string => (/^\d{4}-\d{2}-\d{2}/.test(z) ? z.slice(0, 10) : z);

/**
 * Die Termine aus der Antwort von `GET /calendars/appointments` (`data`). Beginn und Ende aus `calculated` (UTC; ganztägig nur der
 * Tag); `base` und `calculated` stehen in `appointment` – das äußere Paar ist veraltet und nur der Rückfall. Wirft
 * `InhalteUnlesbar` bei einer Antwort ohne Liste und bei einem Eintrag ohne Nummer, Kalender, Beginn oder Ende.
 */
export function termineAusCt(roh: unknown): Termin[] {
  const eintraege = liste(roh, 'Termine').map((e, n) => {
    const t = objekt(e);
    if (!t) throw kaputt('Termin', n, 'Termin');
    const innen = objekt(t.appointment);
    const base = objekt(innen?.base) ?? objekt(t.base);
    const berechnet = objekt(innen?.calculated) ?? objekt(t.calculated);
    const nummer = ctId(base?.id);
    if (!base || nummer === null) throw kaputt('Termin', n, 'id');
    const kalender = ctId(objekt(base.calendar)?.id);
    if (kalender === null) throw kaputt('Termin', n, 'calendar');
    const beginnRoh = berechnet?.startDate;
    const endeRoh = berechnet?.endDate;
    if (Number.isNaN(zeitMs(beginnRoh)) || Number.isNaN(zeitMs(endeRoh)))
      throw kaputt('Termin', n, 'Zeitpunkt');
    const ganztaegig = base.allDay === true;
    const tag = (z: unknown) => (ganztaegig ? ganzerTag(z as string) : (z as string));
    const ort = terminOrt(base.address);
    const untertitel = text(base.subtitle);
    const beschreibung =
      text(base.description) === undefined ? undefined : (base.description as string);
    const bild = terminBild(base.image);
    const termin: Termin = {
      titel: typeof base.title === 'string' ? base.title.trim() : '',
      beginn: tag(beginnRoh),
      ende: tag(endeRoh),
      ganztaegig,
      kalenderId: kalender,
      ...(ort !== undefined ? { ort } : {}),
      ...(untertitel !== undefined ? { untertitel } : {}),
      ...(beschreibung !== undefined ? { beschreibung } : {}),
      ...(bild !== undefined ? { bild } : {}),
    };
    return { termin, nummer, ms: zeitMs(beginnRoh) };
  });
  return eintraege.sort((a, b) => a.ms - b.ms || a.nummer - b.nummer).map((e) => e.termin);
}

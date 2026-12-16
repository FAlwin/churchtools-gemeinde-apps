/**
 * **Rohdaten für Tests** (W5-5-2): Beiträge und Termine in der Form, in der ChurchTools sie liefert (gemessen am 15./16.12.2026) –
 * vollständig, mit allem, was dazugehört, auch mit dem, was die Website NICHT lesen darf (Verfasser, interner Termin, Link). Die
 * Tests bauen ihre Daten damit und prüfen gegen `beitraegeAusCt`/`termineAusCt`, nie gegen handgeschriebene Endformen.
 * Alle Namen und Adressen sind erfunden.
 */

/** Die (erfundene) Adresse der ChurchTools-Instanz in den Bildadressen. */
export const CT_BASIS = 'https://ct.beispiel.example';
const HASH = 'abcdef0123456789abcdef0123456789';

/** Die Adresse einer Bilddatei, wie sie in `images`/`imageUrl` steht: `<basis>/images/<dateiId>/<hash>`. */
export const ctBildUrl = (dateiId: number, hash = HASH): string =>
  `${CT_BASIS}/images/${dateiId}/${hash}`;

/** Der Verfasser in den Rohdaten – ein klar erfundener Name und eine Bildadresse, die so aussieht wie die der Beitragsbilder. */
export const VERFASSER = {
  name: 'Zacharias Verfasserlos',
  bildDatei: 9990,
};

export interface BeitragOptionen {
  id?: number;
  titel?: string | null;
  inhalt?: string | null;
  gruppe?: { title: string; domainIdentifier: string } | null;
  /** Dateinummern der Bilder, in der Reihenfolge von `images`. */
  bilder?: number[];
  /** Beschreibung je Dateinummer (`imagesMeta[].description`). */
  beschreibungen?: Record<number, string | null>;
  /** Überschreibt Felder der Rohform (flach). */
  roh?: Record<string, unknown>;
}

/** Ein Beitrag in der Rohform von `GET /posts` – mit Verfasser. */
export function ctBeitrag(o: BeitragOptionen = {}): Record<string, unknown> {
  const bilder = o.bilder ?? [];
  return {
    id: o.id ?? 22,
    group:
      o.gruppe === null ? null : (o.gruppe ?? { title: 'Gemeindeinfos', domainIdentifier: '460' }),
    actor: {
      title: VERFASSER.name,
      imageUrl: ctBildUrl(VERFASSER.bildDatei),
      domainType: 'person',
      domainIdentifier: '4711',
    },
    title: o.titel === undefined ? 'Gartentag im Advent' : o.titel,
    content: o.inhalt === undefined ? 'Liebe Gemeinde,\n\nDanke für alles!' : o.inhalt,
    images: bilder.map((n) => ctBildUrl(n)),
    imagesMeta: bilder.map((n) => ({
      imageUrl: ctBildUrl(n),
      aspectRatio: 1.49953,
      description: o.beschreibungen?.[n] ?? null,
      annotation: null,
    })),
    publishedDate: '2026-12-15T10:16:03Z',
    publicationDate: null,
    meta: { createdDate: '2026-12-14T09:00:00Z', createdPerson: { title: VERFASSER.name } },
    ...o.roh,
  };
}

export interface TerminOptionen {
  id?: number;
  titel?: string;
  untertitel?: string | null;
  kalender?: number;
  beschreibung?: string | null;
  adresse?: Record<string, unknown> | null;
  /** Dateinummer des Terminbildes. */
  bild?: number | null;
  ganztaegig?: boolean;
  beginn?: string;
  ende?: string;
  /** Überschreibt Felder von `base` (flach). */
  base?: Record<string, unknown>;
}

/**
 * Ein Termin in der Rohform von `GET /calendars/appointments`: `base` und `calculated` stehen in `appointment`, das äußere Paar
 * (veraltet) trägt **andere** Werte – damit ein Test merkt, wenn die falsche Stelle gelesen wird.
 */
export function ctTermin(o: TerminOptionen = {}): Record<string, unknown> {
  const ganztaegig = o.ganztaegig ?? false;
  const base = {
    id: o.id ?? 301,
    title: o.titel ?? 'Gebetsabend',
    subtitle: o.untertitel === undefined ? null : o.untertitel,
    address:
      o.adresse === undefined
        ? {
            name: 'Gemeindehaus, kleiner Saal',
            street: null,
            zip: null,
            city: null,
            meetingAt: null,
          }
        : o.adresse,
    calendar: { id: o.kalender ?? 7, name: 'Gemeinde' },
    description: o.beschreibung === undefined ? null : o.beschreibung,
    image: o.bild
      ? { imageUrl: ctBildUrl(o.bild), imageMetadata: { width: 1200, height: 800 } }
      : null,
    link: 'https://beispiel.example/anmeldung',
    isInternal: false,
    allDay: ganztaegig,
    // Beginn und Ende der SERIE – bei einer Wiederholung ein anderer Tag als das Vorkommen in `calculated`.
    startDate: ganztaegig ? '2026-01-07' : '2026-01-07T18:30:00Z',
    endDate: ganztaegig ? '2026-01-07' : '2026-01-07T20:00:00Z',
    ...o.base,
  };
  const calculated = ganztaegig
    ? { startDate: o.beginn ?? '2026-12-16', endDate: o.ende ?? '2026-12-16' }
    : {
        startDate: o.beginn ?? '2026-12-16T18:30:00Z',
        endDate: o.ende ?? '2026-12-16T20:00:00Z',
      };
  return {
    appointment: { base, calculated },
    base: { id: 1, title: 'Veraltet', calendar: { id: 99 } },
    calculated: { startDate: '2000-01-01T00:00:00Z', endDate: '2000-01-01T01:00:00Z' },
  };
}

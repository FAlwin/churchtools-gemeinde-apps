/**
 * **Der Datenbereich des eigenen ChurchTools-Moduls** (#335, Phase 3b-4) – Kategorien und Werte der
 * Erweiterung. Darauf bauen die Gemeinde-Einstellungen und das Verzeichnis „Wer teilt" der
 * Team-Notizen. Seit der Ablage in ChurchTools (09.10.2026) für **beide** Auslieferungen: Der Server
 * liest und schreibt dasselbe Verzeichnis, damit App und Erweiterung dieselben Team-Notizen sehen.
 *
 * Gemessen auf der Test-Instanz (Plan §2c), nicht angenommen:
 *  - Das Modul findet man nur über die Liste (`shorty` = Kürzel); `GET /custommodules/<kürzel>` → 400.
 *  - Kategorie anlegen braucht `customModuleId`, `name`, `shorty` (≤ 50 Zeichen).
 *  - Ein Wert ist Text, höchstens 10.000 Zeichen. Anlegen 201, Ändern (`PUT`) 200, Löschen 204,
 *    nochmal löschen 404.
 *  - Ohne Recht „view custom category" kommt eine **leere** Liste, kein Fehler. Fehlendes Recht beim
 *    Schreiben → 401/403 (je Anschluss als „kein Recht" erkannt).
 */

/** Gemessen (Plan §2b): Mehr nimmt ChurchTools in einem Wert nicht an. */
export const MAX_ZEICHEN = 10_000;

export interface Wert {
  id: number;
  dataCategoryId: number;
  value: string;
}

/** Eine Kategorie, wie die App sie anlegt. */
export interface KategorieAngabe {
  kuerzel: string;
  name: string;
  beschreibung: string;
}

/** Der Anschluss an ChurchTools – Browser (Erweiterung) oder Server (Sitzung der Person). */
export interface ModulPort {
  /** Das Kürzel des Moduls (Erweiterung: aus der Adresse, Server: aus der Konfiguration). */
  kuerzel(): string | null;
  /** `GET /api<pfad>`, `data` ausgepackt. */
  daten<T>(pfad: string): Promise<T>;
  /** Schreibender Aufruf mit JSON-Rumpf; `verweigert` ist die Meldung bei fehlendem Recht. */
  schreibe(
    pfad: string,
    auftrag: { method: 'POST' | 'PUT' | 'DELETE'; json?: unknown; verweigert: string },
  ): Promise<void>;
  fehler(status: number, meldung: string): Error;
  istKeinRecht(e: unknown): boolean;
  istNichtGefunden(e: unknown): boolean;
}

/**
 * Die ID des eigenen Moduls. Kein Modul mit dem Kürzel → 404 mit dem Namen des Aufrufers („Die Musik App“,
 * „Der Dienstplaner“) – das Modul gehört nicht immer der Musik-App.
 */
export async function modulSuchen(p: ModulPort, wer: string): Promise<number> {
  const kuerzel = p.kuerzel();
  const module = await p.daten<{ id: number; shorty: string }[]>('/custommodules');
  const modul = (module ?? []).find((m) => m.shorty === kuerzel);
  if (!modul) throw p.fehler(404, `${wer} ist in ChurchTools nicht zu finden.`);
  return modul.id;
}

/**
 * Die Kategorie mit diesem Kürzel – `null`, wenn es sie nicht gibt oder man sie nicht sehen darf.
 *
 * ChurchTools nimmt **dasselbe Kürzel zweimal** an (gemessen 14.10.2026: zweimal 201). Dann nehmen alle
 * Geräte dieselbe – die mit der **kleinsten ID** –, sonst schreibt der eine hier und liest der andere dort.
 */
export async function kategorieSuchen(
  p: ModulPort,
  modul: number,
  kuerzel: string,
): Promise<number | null> {
  return kategorieAusListe(await kategorienLesen(p, modul), kuerzel);
}

/** Eine Kategorie, wie ChurchTools sie in der Liste liefert (`description` braucht nur das Umbenennen). */
export interface KategorieEintrag {
  id: number;
  shorty: string;
  name?: string;
  description?: string | null;
}

/** Alle Kategorien des Moduls, die man sehen darf (ohne Recht: leer, kein Fehler – gemessen). */
export async function kategorienLesen(p: ModulPort, modul: number): Promise<KategorieEintrag[]> {
  return (await p.daten<KategorieEintrag[]>(`/custommodules/${modul}/customdatacategories`)) ?? [];
}

/** Die Regel aus `kategorieSuchen` für eine schon geladene Liste: bei gleichem Kürzel die kleinste ID. */
export function kategorieAusListe(
  liste: readonly { id: number; shorty: string }[],
  kuerzel: string,
): number | null {
  const ids = liste.filter((k) => k.shorty === kuerzel).map((k) => k.id);
  return ids.length ? Math.min(...ids) : null;
}

/**
 * Die Kategorie finden – oder anlegen und **danach nachsehen**, ob sie dasteht (ein 201 ist kein Beleg,
 * Lehre vom 11.08.2026). Anlegen darf nur, wer in ChurchTools „create custom category" hat (Admins).
 */
export async function kategorieSicherstellen(
  p: ModulPort,
  modul: number,
  k: KategorieAngabe,
  verweigert: string,
): Promise<number> {
  const da = await kategorieSuchen(p, modul, k.kuerzel);
  if (da !== null) return da;
  await p.schreibe(`/custommodules/${modul}/customdatacategories`, {
    method: 'POST',
    json: { customModuleId: modul, name: k.name, shorty: k.kuerzel, description: k.beschreibung },
    verweigert,
  });
  const neu = await kategorieSuchen(p, modul, k.kuerzel);
  if (neu === null)
    throw p.fehler(502, `ChurchTools hat die Kategorie „${k.name}" nicht angelegt.`);
  return neu;
}

/**
 * **Den Namen vorhandener Kategorien nachziehen** (Bauplan Z-K): Heißt eine Kategorie in ChurchTools noch anders, als die App
 * sie heute nennt, bekommt sie den neuen Namen. Gemessen am 14.12.2026 (`messung-z0.md`, Z0c): `PUT` auf die Kategorie mit
 * dem vollen Rumpf ändert nur den Namen – ID, Kürzel, Beschreibung, Werte und Rechte bleiben.
 *
 * **Leise und vorsichtig, nie ein Fehler für den Aufrufer:**
 *  - Gesucht wird über das **Kürzel** (bei doppeltem Kürzel gilt die kleinste ID, wie überall). Das Kürzel ändert sich nie.
 *  - Geschrieben wird nur, wenn der Name **abweicht** und die ID in `darfUmbenennen` steht (`edit custom category`, aus
 *    `kategorienBearbeitenIn`). Ohne Recht kein Aufruf, kein Hinweis – dann bleibt der alte Name, bis es jemand mit Recht tut.
 *  - Ein Lesefehler führt **nie** zu einem Schreibvorgang. Ein Schreibfehler wird **nicht wiederholt** und beendet den Lauf
 *    (kein Hämmern auf ein System, das gerade nicht will); die Kategorien danach bleiben für den nächsten Start.
 *  - Nach dem Schreiben wird neu gelesen und der Name verglichen (ein 200 ist kein Beleg, Lehre vom 11.08.2026). Stimmt er
 *    nicht, steht eine Warnung im Log – ohne Namen und ohne Personen.
 *
 * Liefert die Zahl der Kategorien, die nachweislich den neuen Namen haben; wirft nie.
 */
export async function kategorieNamenNachziehen(
  p: ModulPort,
  modul: number,
  soll: readonly KategorieAngabe[],
  darfUmbenennen: readonly number[],
): Promise<number> {
  if (!darfUmbenennen.length || !soll.length) return 0;
  try {
    const liste = await kategorienLesen(p, modul);
    const zuTun: { id: number; shorty: string; name: string; beschreibung: string | null }[] = [];
    for (const k of soll) {
      const id = kategorieAusListe(liste, k.kuerzel);
      if (id === null || !darfUmbenennen.includes(id)) continue;
      const da = liste.find((x) => x.id === id);
      if (!da || da.name === k.name) continue;
      zuTun.push({ id, shorty: da.shorty, name: k.name, beschreibung: da.description ?? null });
    }
    if (!zuTun.length) return 0;
    const gemacht: typeof zuTun = [];
    for (const z of zuTun) {
      try {
        await p.schreibe(`/custommodules/${modul}/customdatacategories/${z.id}`, {
          method: 'PUT',
          json: {
            id: z.id,
            customModuleId: modul,
            shorty: z.shorty,
            name: z.name,
            description: z.beschreibung,
          },
          verweigert: 'Der Name der Kategorie darf nicht geändert werden.',
        });
        gemacht.push(z);
      } catch {
        console.warn('Kategorienamen: Umbenennen nicht möglich – bleibt beim alten Namen.');
        break;
      }
    }
    if (!gemacht.length) return 0;
    const jetzt = await kategorienLesen(p, modul);
    const stimmt = gemacht.filter((z) => jetzt.find((x) => x.id === z.id)?.name === z.name).length;
    if (stimmt < gemacht.length) {
      console.warn('Kategorienamen: ChurchTools hat nicht alle Namen übernommen.');
    }
    return stimmt;
  } catch {
    console.warn('Kategorienamen: nicht nachgezogen (ChurchTools nicht lesbar).');
    return 0;
  }
}

export function wertePfad(modul: number, kategorie: number): string {
  return `/custommodules/${modul}/customdatacategories/${kategorie}/customdatavalues`;
}

export async function werteLesen(p: ModulPort, modul: number, kategorie: number): Promise<Wert[]> {
  return (await p.daten<Wert[]>(wertePfad(modul, kategorie))) ?? [];
}

export async function wertAnlegen(
  p: ModulPort,
  modul: number,
  kategorie: number,
  value: string,
  verweigert: string,
): Promise<void> {
  await p.schreibe(wertePfad(modul, kategorie), {
    method: 'POST',
    json: { dataCategoryId: kategorie, value },
    verweigert,
  });
}

export async function wertAendern(
  p: ModulPort,
  modul: number,
  kategorie: number,
  id: number,
  value: string,
  verweigert: string,
): Promise<void> {
  await p.schreibe(`${wertePfad(modul, kategorie)}/${id}`, {
    method: 'PUT',
    json: { id, dataCategoryId: kategorie, value },
    verweigert,
  });
}

/** Einen Wert löschen. „Schon weg" (404) ist kein Fehler. */
export async function wertLoeschen(
  p: ModulPort,
  modul: number,
  kategorie: number,
  id: number,
  verweigert: string,
): Promise<void> {
  try {
    await p.schreibe(`${wertePfad(modul, kategorie)}/${id}`, { method: 'DELETE', verweigert });
  } catch (e) {
    if (!p.istNichtGefunden(e)) throw e;
  }
}

/**
 * **Der Wert einer Art** (`art` im JSON) – bei mehreren der mit der kleinsten ID, wie überall. Werte anderer Arten und Werte ohne
 * JSON zählen nicht: In einer Kategorie können mehrere Arten nebeneinander liegen (Status und Wunsch des Bau-Dienstes).
 */
export function wertDerArt(werte: readonly Wert[], art: string): Wert | null {
  for (const w of [...werte].sort((a, b) => a.id - b.id)) {
    try {
      if ((JSON.parse(w.value) as { art?: unknown } | null)?.art === art) return w;
    } catch {
      // kein JSON – nicht unser Wert
    }
  }
  return null;
}

/** Den Inhalt eines Werts lesen, wenn er von uns ist (`art` + `fassung` passen) – sonst `null`. */
export function inhaltAus<T>(wert: Wert, art: string, fassung: number): T | null {
  try {
    const roh = JSON.parse(wert.value) as { art?: unknown; fassung?: unknown } | null;
    if (roh?.art !== art || roh.fassung !== fassung) return null;
    return roh as T;
  } catch {
    return null;
  }
}

/**
 * Bleibt so, bis jemand in ChurchTools etwas ändert: kein Recht, kein Modul (falsches Kürzel). Ein
 * Neuladen hilft nicht – also gelten die Vorgaben. Alles andere (Netz, Drosselung, 5xx) ist
 * vorübergehend und muss geworfen werden.
 */
export function istDauerhaftLeer(p: ModulPort, e: unknown): boolean {
  return p.istKeinRecht(e) || p.istNichtGefunden(e);
}

/**
 * **Das Urteil nach dem Nachlesen** eines versionierten Werts – eine Regel für alle, die mit „Version im Wert“ schreiben
 * (Dienstplaner-Entwürfe, Personenliste, `versionierterWert`): Steht dort genau unser Stand (gleiche Version UND Zeit, `gleich`
 * = die Sonderbedingung der Art, bei Entwürfen „dieselbe Person“), ist es angekommen (`ok`). Steht dort etwas auf mindestens
 * unserer Version, war ein anderer gleichzeitig dran (`konflikt`). Sonst gilt `sonst` (nicht angekommen, vorübergehend …).
 */
export function nachleseUrteil<G extends string>(
  jetzt: { version: number; zeit: string } | null,
  neu: { version: number; zeit: string },
  gleich: boolean,
  sonst: G,
): 'ok' | 'konflikt' | G {
  if (jetzt && jetzt.version === neu.version && jetzt.zeit === neu.zeit && gleich) return 'ok';
  if (jetzt && jetzt.version >= neu.version) return 'konflikt';
  return sonst;
}

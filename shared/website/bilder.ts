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

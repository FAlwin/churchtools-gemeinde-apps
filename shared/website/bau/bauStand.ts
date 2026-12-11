/**
 * **Der Online-Stand für den Bau – ohne Entwurf** (Bauplan Website W5-1).
 *
 * Der Bau-Dienst liest mit einem Lese-Konto nur die „Veröffentlicht“-Kategorien; **Entwürfe darf er nicht lesen**. Deshalb gibt
 * es hier nicht `onlineSicht` (`freigabe.ts`): Das fragt den Entwurf, welchem Bereich eine Seite gehört. Dieselbe Frage
 * beantwortet der Bau allein aus dem, was online liegt:
 *
 * | Fall                                                    | Der Bau                                                                  |
 * |---------------------------------------------------------|--------------------------------------------------------------------------|
 * | Seite steht in genau einer Kategorie                    | wird ausgeliefert                                                        |
 * | dieselbe Seite in mehreren Kategorien                   | **nur die jüngste Kopie** (`zeit` im Kopf), die anderen: Warnung         |
 * | gleiche `zeit`                                          | die Kategorie der Website vor den Untergruppen (aufsteigend nach ID)     |
 * | die jüngste Kopie ist nicht lesbar                      | Seite **nicht** ausgeliefert, Warnung – **kein Rückfall** auf eine ältere |
 * | Menü / Einstellungen in der Kategorie einer Untergruppe | ignoriert, Warnung (sie gelten nur aus der Kategorie der Website)         |
 * | Einstellungen fehlen oder sind unlesbar                 | **Fehler**: „es wird nichts gebaut“ – kein halber Bau                    |
 * | Kategorie der Website fehlt ganz                        | derselbe Fehler                                                          |
 * | Menü fehlt                                              | gültig, ohne Menü (Warnung)                                              |
 * | Menüpunkt zeigt auf eine nicht ausgelieferte Seite      | fällt weg (samt Unterpunkten), Warnung mit Titel                         |
 * | Unlesbares (`probleme` im `WebsiteStand`)               | nicht ausgeliefert, als Warnung gemeldet                                 |
 *
 * **Blockierende Warnungen:** Jede Warnung hat eine Art (`BauWarnung`); `unlesbar` (Unlesbares, unlesbare jüngste Kopie) **blockiert** den
 * Bau-Dienst (`istBlockierend`): Er schreibt dann nichts – sonst verschwände eine Seite, nur weil ChurchTools gerade gestottert hat.
 *
 * **Warum „jüngste Kopie“ dasselbe meint wie die Freigabe:** Freigeben und Bereichswechsel schreiben zuerst in die Kategorie des
 * Bereichs (mit der Zeit des Schreibens im Kopf, `einheitSpeichern`) und löschen erst danach aus den anderen. Bleibt dabei eine
 * Kopie liegen (`bleibtIn`), ist die in der Ziel-Kategorie die jüngere. `onlineSicht` nimmt mit dem Entwurf die Kopie im Bereich
 * der Seite – ohne Entwurf ist das die jüngste. Nur eine Seite, deren Entwurf gelöscht ist, kann abweichen (`onlineSicht` nimmt
 * dort den ersten Fundort, hier gilt die jüngste Kopie) – ein Randfall, den der Bau nach der dokumentierten Regel entscheidet
 * (`docs/betrieb/WEBSITE.md`, „Regel für den Bau-Dienst“).
 *
 * **Das Ergebnis hängt nicht von der Reihenfolge der Eingabe ab:** Kategorien werden vorab sortiert (Website zuerst, dann die
 * Bereiche aufsteigend), die Seiten nach `pfad` und `id`. Browserfrei und ohne Zugriff auf Netz oder Dateien.
 */
import { zeigtAufSeiteOffline, type OnlineKategorie } from '../freigabe';
import type { Einstellungen, Menue, MenueEintrag, Seite } from '../modell';
import type { EinheitStand } from '../speicher';

/**
 * Was beim Bauen auffiel – mit **Art**, damit der Bau-Dienst entscheiden kann, ob er trotzdem schreibt. Nur `unlesbar` blockiert
 * (`istBlockierend`): Ist etwas in ChurchTools gerade nicht lesbar, fehlte es sonst auf der Website, nur weil ChurchTools
 * gestottert hat („vorübergehend ist nicht ungültig“). Alles andere ist ein Hinweis, der Bau läuft.
 */
export type BauWarnungArt =
  | 'unlesbar' // eine Seite, das Menü oder ein Wert ist nicht lesbar (`probleme`, unlesbare jüngste Kopie)
  | 'mehrfach' // dieselbe Seite in mehreren Bereichen
  | 'ignoriert' // etwas liegt am falschen Ort und wird übergangen (Menü in einer Untergruppe, zweite Kategorie der Website)
  | 'menue' // Menü fehlt, Menüpunkt zeigt ins Leere
  | 'startseite' // keine oder mehrere Startseiten
  | 'pfad' // zwei Seiten mit demselben Pfad
  | 'bild' // Bild ohne ChurchTools-Kennung
  | 'schrift' // Schrift mit unbrauchbarer Kennung
  | 'pruefung'; // Hinweis der Gesamtprüfung (`pruefeWebsite`)
export interface BauWarnung {
  art: BauWarnungArt;
  text: string;
}
/** Hält diese Warnung den Bau-Dienst vom Schreiben ab? Die EINE Stelle für diese Regel. */
export const istBlockierend = (w: BauWarnung): boolean => w.art === 'unlesbar';
export const blockierendeWarnungen = (ws: readonly BauWarnung[]): BauWarnung[] =>
  ws.filter(istBlockierend);

/** Der Bau kann losgehen: die Seiten, das Menü und die Einstellungen, die online gelten – plus alles, was auffiel. */
export interface BauStandOk {
  ok: true;
  /** Nur ausgelieferte Seiten, nach `pfad` und `id` sortiert. */
  seiten: Seite[];
  /** Leer, wenn keins veröffentlicht ist (dann ohne Menü). */
  menue: Menue;
  einstellungen: Einstellungen;
  warnungen: BauWarnung[];
}
/** Es wird nichts gebaut – `meldung` sagt warum. */
export interface BauStandFehler {
  ok: false;
  meldung: string;
  warnungen: BauWarnung[];
}
export type BauStand = BauStandOk | BauStandFehler;

/** Die Meldung, wenn die Einstellungen der Website nicht veröffentlicht (oder nicht lesbar) sind. */
export const KEINE_EINSTELLUNGEN =
  'Die Einstellungen der Website sind nicht veröffentlicht – es wird nichts gebaut.';

const bereichName = (bereich: number | null): string =>
  bereich === null ? 'Website' : `Untergruppe ${bereich}`;

/** Aufsteigend; ohne `localeCompare`, damit die Reihenfolge nie von der Sprache des Rechners abhängt. */
const vergleiche = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Die Zeit im Kopf als Zahl; Unlesbares ist „uralt“ (verliert gegen jede echte Zeit). */
function zeitWert(zeit: string): number {
  const t = Date.parse(zeit);
  return Number.isNaN(t) ? -Infinity : t;
}

interface Kopie {
  bereich: number | null;
  stand: EinheitStand;
  /** `undefined`, wenn die Seite nicht lesbar ist (Kopf da, Inhalt nicht). */
  seite: Seite | undefined;
}

/** Menü ohne Punkte, die auf nicht ausgelieferte Seiten zeigen (Warnung je Punkt). Unterpunkte werden mitgeprüft. */
function menueFiltern(menue: Menue, imNetz: ReadonlySet<string>, warnungen: BauWarnung[]): Menue {
  const eintraege: MenueEintrag[] = [];
  for (const e of menue.eintraege) {
    if (zeigtAufSeiteOffline(e.ziel, imNetz)) {
      const n = e.unter?.length ?? 0;
      warnungen.push({
        art: 'menue',
        text:
          `Der Menüpunkt „${e.titel}“ zeigt auf eine Seite, die nicht veröffentlicht ist – er fällt weg` +
          (n > 0 ? ` (samt ${n} Unterpunkt${n === 1 ? '' : 'en'}).` : '.'),
      });
      continue;
    }
    if (!e.unter) {
      eintraege.push(e);
      continue;
    }
    const unter = e.unter.filter((u) => {
      if (!zeigtAufSeiteOffline(u.ziel, imNetz)) return true;
      warnungen.push({
        art: 'menue',
        text: `Der Menüpunkt „${e.titel} › ${u.titel}“ zeigt auf eine Seite, die nicht veröffentlicht ist – er fällt weg.`,
      });
      return false;
    });
    eintraege.push({ ...e, unter });
  }
  return { eintraege };
}

/**
 * **Was online gilt** – aus den gelesenen Veröffentlicht-Kategorien (`{ bereich, kategorie, stand }`, `bereich === null` ist die
 * Website). Siehe die Tabelle oben. Wirft nie; ein Fehler ist ein Ergebnis (`ok: false`).
 */
export function bauStand(online: readonly OnlineKategorie[]): BauStand {
  const warnungen: BauWarnung[] = [];
  const kategorien = [...online].sort(
    (a, b) => (a.bereich ?? -1) - (b.bereich ?? -1) || a.kategorie - b.kategorie,
  );

  // Die Kategorie der Website: die erste; weitere (ein Fehler der Einrichtung) werden gemeldet und ignoriert.
  const webseiten = kategorien.filter((k) => k.bereich === null);
  for (const extra of webseiten.slice(1))
    warnungen.push({
      art: 'ignoriert',
      text: `Es gibt mehr als eine Veröffentlicht-Kategorie der Website (Kategorie ${extra.kategorie}); sie wird ignoriert.`,
    });
  const website = webseiten[0];
  const nutzbar = kategorien.filter((k) => k.bereich !== null || k === website);

  for (const k of nutzbar) {
    for (const p of k.stand.probleme)
      warnungen.push({ art: 'unlesbar', text: `${bereichName(k.bereich)}: ${p.text}` });
    if (k.bereich !== null && (k.stand.menue || k.stand.einstellungen))
      warnungen.push({
        art: 'ignoriert',
        text: `${bereichName(k.bereich)}: Menü oder Einstellungen liegen in der Kategorie einer Untergruppe und werden ignoriert.`,
      });
  }

  if (!website?.stand.einstellungen) return { ok: false, meldung: KEINE_EINSTELLUNGEN, warnungen };

  // Je Seiten-ID alle Kopien (Reihenfolge: Website, dann Untergruppen aufsteigend – die Reihenfolge bei gleicher Zeit).
  const kopien = new Map<string, Kopie[]>();
  for (const k of nutzbar)
    for (const st of k.stand.staende) {
      if (st.einheit !== 'seite') continue;
      const seite = st.lesbar ? k.stand.seiten.find((s) => s.id === st.id) : undefined;
      kopien.set(st.id, [...(kopien.get(st.id) ?? []), { bereich: k.bereich, stand: st, seite }]);
    }

  const seiten: Seite[] = [];
  for (const [id, alle] of kopien) {
    // Array.prototype.sort ist stabil: bei gleicher Zeit bleibt die Reihenfolge von oben.
    const nachZeit = [...alle].sort((a, b) => {
      const za = zeitWert(a.stand.zeit);
      const zb = zeitWert(b.stand.zeit);
      return za === zb ? 0 : zb > za ? 1 : -1;
    });
    const gilt = nachZeit[0];
    const titel = gilt.seite?.titel ?? nachZeit.find((c) => c.seite)?.seite?.titel ?? `„${id}“`;
    const name = gilt.seite ? `„${gilt.seite.titel}“` : titel;
    if (nachZeit.length > 1)
      warnungen.push({
        art: 'mehrfach',
        text:
          `Die Seite ${name} steht in mehreren Bereichen (${alle.map((c) => bereichName(c.bereich)).join(', ')}). ` +
          `Es gilt die jüngste Kopie (${bereichName(gilt.bereich)}); ${nachZeit
            .slice(1)
            .map((c) => bereichName(c.bereich))
            .join(', ')} wird nicht ausgeliefert.`,
      });
    if (gilt.seite) seiten.push(gilt.seite);
    else
      warnungen.push({
        art: 'unlesbar',
        text: `Die Seite ${name} (${bereichName(gilt.bereich)}) ist nicht lesbar und wird nicht ausgeliefert.`,
      });
  }
  seiten.sort((a, b) => vergleiche(a.pfad, b.pfad) || vergleiche(a.id, b.id));

  let menue: Menue = { eintraege: [] };
  if (website.stand.menue)
    menue = menueFiltern(website.stand.menue, new Set(seiten.map((s) => s.id)), warnungen);
  else
    warnungen.push({
      art: 'menue',
      text: 'Das Menü ist nicht veröffentlicht – die Website wird ohne Menü gebaut.',
    });

  return { ok: true, seiten, menue, einstellungen: website.stand.einstellungen, warnungen };
}

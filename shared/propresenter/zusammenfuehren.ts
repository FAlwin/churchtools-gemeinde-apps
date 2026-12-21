/**
 * **Aktualisieren wie Planning Center** (A17-1, übertragen aus dem Prototyp `pp-test3-erweiterung/zusammenfuehren.js`).
 * ProPresenter kennt für Playlists nur ganz lesen und ganz schreiben (§8). Also: gelesene Playlist + Merkliste vom letzten
 * Schreiben + Soll-Liste aus dem Ablauf → die ganze Playlist, die zurückgeschrieben wird. Keine Aufrufe, prüfbar ohne PP.
 *
 * - Unsere Einträge erkennen wir NUR an der Merkliste (jedes `PUT` vergibt neue UUIDs, §8) – nie am Namen.
 * - **Vorbereitet** = als Platzhalter geschickt, jetzt etwas anderes (der Operator hat ein Lied/Medium daraufgelegt; die UUID
 *   bleibt dabei gleich, §8). Vorbereitetes bleibt, wie es ist.
 * - **Fremde** Einträge (vom Operator selbst angelegt) bleiben und hängen hinter dem Eintrag, hinter dem sie standen.
 * - Unsere Einträge folgen der Reihenfolge des Ablaufs.
 * - Im Ablauf gelöscht: Platzhalter fällt weg, Vorbereitetes bleibt **markiert** stehen.
 */
import { type MerkEintrag, type PpEintrag, type Schluessel, type SollEintrag } from './typen';

/** Ein Eintrag der neuen Playlist, mit dem, was danach in die Merkliste gehört. */
export interface NeuerEintrag {
  key: Schluessel | null;
  eintrag: PpEintrag;
  gesendet: string | null;
}

export interface Zusammengefuehrt {
  neu: NeuerEintrag[];
  /** Was sich ändert, in kurzen Sätzen – leer = nichts zu schreiben. */
  aenderungen: string[];
}

/**
 * **Ein gelesener Eintrag so, wie ProPresenter ihn zurücknimmt** (der Kniff aus §8): Lieder mit eigenem Arrangement brauchen
 * `id.uuid` = Präsentations-UUID, sonst 404 – und weil das `PUT` ganz oder gar nicht gilt, scheiterte die ganze Playlist.
 */
export function zurueck(e: PpEintrag): PpEintrag {
  const k = structuredClone(e);
  if (k.type === 'presentation' && k.presentation_info) {
    k.id.uuid = k.presentation_info.presentation_uuid;
  }
  return k;
}

/** Der Zusatz, mit dem ein vorbereiteter Eintrag stehen bleibt, dessen Punkt im Ablauf gelöscht wurde. */
export const GELOESCHT_ZUSATZ = ' (im Ablauf gelöscht)';

/**
 * **Markiert einen vorbereiteten Eintrag als „im Ablauf gelöscht“** – einmal, nicht bei jedem Aktualisieren erneut.
 * ⚠️ **Gemessen 11.12.2026 (A17-2d): Bei Präsentationen kommt der Zusatz in ProPresenter nicht an.** Geschickt wird er
 * (`zurueck` lässt den Namen stehen, der Test über `zusammenfuehren` verlangt ihn), nach dem `PUT` trägt der Eintrag
 * aber wieder nur den Namen der Präsentation. Er bleibt richtig stehen (und die Brücke schreibt danach nicht jede Minute
 * neu), die Markierung ist nur unsichtbar. Ein anderes Zeichen steht im Bauplan als offen.
 */
export function alsGeloeschtMarkiert(e: PpEintrag): PpEintrag {
  const k = zurueck(e);
  if (!k.id.name.endsWith(GELOESCHT_ZUSATZ)) k.id.name += GELOESCHT_ZUSATZ;
  return k;
}

export function zusammenfuehren(
  ist: readonly PpEintrag[],
  merkliste: readonly MerkEintrag[],
  soll: readonly SollEintrag[],
): Zusammengefuehrt {
  // Nur Einträge mit Schlüssel sind unsere. Fremde stehen nach dem Schreiben mit `key: null` in der Merkliste – ohne diesen
  // Filter galten sie ab dem ZWEITEN Aktualisieren als „im Ablauf gelöscht“ und verschwanden (gefunden 07.12., §11).
  const merk = merkliste.filter((m): m is MerkEintrag & { key: Schluessel } => m.key !== null);
  const unsere = new Map(merk.map((m) => [m.uuid, m]));

  const anUns = new Map<Schluessel, { eintrag: PpEintrag; vorbereitet: boolean }>();
  /** Fremde Einträge je Vorgänger (`''` = ganz vorn). */
  const fremdNach = new Map<Schluessel | '', PpEintrag[]>();
  const fremd = (k: Schluessel | '') => {
    let liste = fremdNach.get(k);
    if (!liste) fremdNach.set(k, (liste = []));
    return liste;
  };
  let anker: Schluessel | '' = '';
  for (const e of ist) {
    const m = unsere.get(e.id.uuid);
    if (m) {
      anUns.set(m.key, {
        eintrag: e,
        vorbereitet: m.gesendet === 'placeholder' && e.type !== 'placeholder',
      });
      anker = m.key;
    } else fremd(anker).push(e);
  }

  const sollKeys = new Set(soll.map((s) => s.key));
  const aenderungen: string[] = [];

  // Im Ablauf gelöscht: Platzhalter fällt weg, Vorbereitetes bleibt markiert stehen; Fremdes dahinter rutscht zum Vorgänger.
  const altReihe = merk.map((m) => m.key);
  altReihe.forEach((k, stelle) => {
    const da = anUns.get(k);
    if (sollKeys.has(k) || !da) return;
    const vorher =
      altReihe
        .slice(0, stelle)
        .reverse()
        .find((x) => sollKeys.has(x) && anUns.has(x)) ?? '';
    if (da.vorbereitet) {
      fremd(vorher).push(alsGeloeschtMarkiert(da.eintrag));
      aenderungen.push(`im Ablauf gelöscht, aber vorbereitet – bleibt: ${da.eintrag.id.name}`);
    } else aenderungen.push(`entfernt: ${da.eintrag.id.name}`);
    fremd(vorher).push(...(fremdNach.get(k) ?? []));
    fremdNach.delete(k);
  });

  const neu: NeuerEintrag[] = [];
  const haenge = (k: Schluessel | '') => {
    for (const e of fremdNach.get(k) ?? [])
      neu.push({ key: null, eintrag: zurueck(e), gesendet: null });
  };
  haenge('');
  for (const s of soll) {
    const da = anUns.get(s.key);
    if (da && da.vorbereitet) {
      neu.push({ key: s.key, eintrag: zurueck(da.eintrag), gesendet: 'placeholder' });
    } else {
      if (!da) aenderungen.push(`neu: ${s.eintrag.id.name}`);
      else if (da.eintrag.id.name !== s.eintrag.id.name || da.eintrag.type !== s.eintrag.type) {
        aenderungen.push(`geändert: ${da.eintrag.id.name} → ${s.eintrag.id.name}`);
      }
      neu.push({ key: s.key, eintrag: s.eintrag, gesendet: s.eintrag.type });
    }
    haenge(s.key);
  }

  const istReihe = ist
    .map((e) => unsere.get(e.id.uuid)?.key)
    .filter((k): k is Schluessel => !!k && sollKeys.has(k));
  const sollReihe = soll.map((s) => s.key).filter((k) => anUns.has(k));
  if (istReihe.join() !== sollReihe.join())
    aenderungen.push('Reihenfolge an den Ablauf angeglichen');
  return { neu, aenderungen };
}

/**
 * **Die Merkliste nach dem Schreiben:** ProPresenter hat allen Einträgen neue UUIDs gegeben; die nachgelesene Playlist steht
 * in derselben Reihenfolge wie die geschickte. Stimmt die Zahl nicht, wirft es – dann ist unklar, was wozu gehört, und die
 * alte Merkliste bleibt („ein Erfolgssignal ist kein Beleg“).
 */
export function merklisteNachSchreiben(
  geschickt: readonly Pick<NeuerEintrag, 'key' | 'gesendet'>[],
  nachgelesen: readonly PpEintrag[],
): MerkEintrag[] {
  if (nachgelesen.length !== geschickt.length) {
    throw new Error(`Nachlesen: ${nachgelesen.length} statt ${geschickt.length} Einträge`);
  }
  return nachgelesen.map((e, i) => ({
    uuid: e.id.uuid,
    key: geschickt[i].key,
    gesendet: geschickt[i].gesendet,
  }));
}

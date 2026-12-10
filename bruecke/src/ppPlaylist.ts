/**
 * **Die Playlist in ProPresenter** (A17-2c-1): lesen, anlegen, ganz schreiben – samt Nachlesen – und was die Soll-Liste aus
 * ProPresenter braucht (Bibliotheken, Arrangements). Nur Aufrufe; die Regeln stehen in `shared/propresenter/`.
 *
 * Gemessen (Messung A17 §8/§9, §13 e):
 * - Eine Playlist kennt nur ganz lesen (`GET /v1/playlist/{uuid}` → `items`) und ganz schreiben (`PUT`, Rumpf = die Einträge).
 *   Jedes `PUT` vergibt allen Einträgen neue UUIDs – deshalb danach **nachlesen** und die Merkliste neu setzen.
 * - Anlegen `POST /v1/playlists` `{ name, type: 'playlist' }`; sie steht unten in der Bibliothek. Löschen kann die API nicht.
 * - Was live ist: `GET /v1/playlist/active` (dieselbe Form wie die Meldung `playlist/active` im Strom).
 * - Nach einem Schreiben während etwas live lief, schalten die Pfeiltasten nicht mehr weiter, bis jemand neu anklickt (§9):
 *   Reparatur = Playlist fokussieren und dieselbe Folie neu auslösen; bei einem Eintrag ohne Folie denselben Eintrag.
 */
import type { PpLive } from '@shared/propresenter/mitschalten';
import type {
  PpArrangement,
  PpBibliothek,
  PpEintrag,
  Schluessel,
} from '@shared/propresenter/typen';
import { merklisteNachSchreiben, type NeuerEintrag } from '@shared/propresenter/zusammenfuehren';
import type { MerkEintrag } from '@shared/propresenter/typen';
import { PpFehler, type PpVerbindung } from './pp';

type Anfrage = PpVerbindung['anfrage'];

const JSON_KOPF = { 'content-type': 'application/json' };

/** Was ProPresenter als live meldet – aus `GET /v1/playlist/active` und der Meldung `playlist/active` im Strom. */
export function ppLiveAus(data: unknown): PpLive {
  const p = (
    data as { presentation?: { playlist?: { uuid?: unknown }; item?: { uuid?: unknown } } }
  )?.presentation;
  const text = (x: unknown) => (typeof x === 'string' && x ? x : null);
  return { playlist: text(p?.playlist?.uuid), item: text(p?.item?.uuid) };
}

export const liveLesen = async (anfrage: Anfrage): Promise<PpLive> =>
  ppLiveAus(await anfrage<unknown>('/v1/playlist/active'));

/** Name des Rechners und Fassung von ProPresenter (`GET /version`) – nur Anzeige im Lebenszeichen. */
export async function versionLesen(
  anfrage: Anfrage,
): Promise<{ name: string | null; pp: string | null }> {
  const v = await anfrage<{ name?: unknown; host_description?: unknown }>('/version');
  const text = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : null);
  return { name: text(v?.name), pp: text(v?.host_description) };
}

/** Alle Bibliotheken samt ihren Präsentationen – für den Lied-Katalog. */
export async function bibliothekenLesen(anfrage: Anfrage): Promise<PpBibliothek[]> {
  const liste = (await anfrage<{ uuid: string }[]>('/v1/libraries')) ?? [];
  const bibliotheken: PpBibliothek[] = [];
  for (const b of liste)
    bibliotheken.push((await anfrage<PpBibliothek>(`/v1/library/${b.uuid}`)) ?? {});
  return bibliotheken;
}

/** Die Arrangements einer Präsentation – `undefined`, wenn sie nicht lesbar ist (dann ohne Arrangement, also „Master“). */
export async function arrangementsLesen(
  anfrage: Anfrage,
  uuid: string,
): Promise<PpArrangement[] | undefined> {
  try {
    const p = await anfrage<{ presentation?: { arrangements?: PpArrangement[] } }>(
      `/v1/presentation/${uuid}`,
    );
    return p?.presentation?.arrangements ?? [];
  } catch (f) {
    // Nicht erreichbar ist kein „ohne Arrangement“ – dann soll die Runde scheitern, nicht „Master“ schreiben.
    if (f instanceof PpFehler && f.status === null) throw f;
    return undefined;
  }
}

export interface PlaylistStand {
  name: string;
  items: PpEintrag[];
}

/** Eine Playlist lesen – `null`, wenn es sie in ProPresenter nicht (mehr) gibt (404). */
export async function playlistLesen(anfrage: Anfrage, uuid: string): Promise<PlaylistStand | null> {
  try {
    const p = await anfrage<{ id?: { name?: string }; items?: PpEintrag[] }>(
      `/v1/playlist/${uuid}`,
    );
    return { name: p?.id?.name ?? '', items: p?.items ?? [] };
  } catch (f) {
    if (f instanceof PpFehler && f.status === 404) return null;
    throw f;
  }
}

/** Eine Playlist anlegen und **nachsehen**, ob sie dasteht (ein 200 ist kein Beleg). Liefert ihre UUID. */
export async function playlistAnlegen(anfrage: Anfrage, name: string): Promise<string> {
  const neu = await anfrage<{ id?: { uuid?: unknown } }>('/v1/playlists', {
    method: 'POST',
    headers: JSON_KOPF,
    body: JSON.stringify({ name, type: 'playlist' }),
  });
  const uuid = typeof neu?.id?.uuid === 'string' ? neu.id.uuid : null;
  if (!uuid)
    throw new PpFehler(502, 'ProPresenter hat die Playlist angelegt, aber keine Kennung genannt.');
  if (!(await playlistLesen(anfrage, uuid))) {
    throw new PpFehler(502, `ProPresenter hat die Playlist „${name}“ nicht angelegt.`);
  }
  return uuid;
}

/**
 * **Die ganze Playlist schreiben, nachlesen und die neue Merkliste bilden.** Wirft, wenn ProPresenter ablehnt oder das
 * Nachgelesene nicht zur geschickten Liste passt – dann bleibt die alte Merkliste (`merklisteNachSchreiben`).
 */
export async function playlistSchreiben(
  anfrage: Anfrage,
  uuid: string,
  neu: readonly NeuerEintrag[],
): Promise<{ merk: MerkEintrag[]; items: PpEintrag[] }> {
  await anfrage(`/v1/playlist/${uuid}`, {
    method: 'PUT',
    headers: JSON_KOPF,
    body: JSON.stringify(neu.map((n) => n.eintrag)),
  });
  const nach = await playlistLesen(anfrage, uuid);
  if (!nach) throw new PpFehler(404, 'Nachlesen: Die Playlist ist in ProPresenter verschwunden.');
  return { merk: merklisteNachSchreiben(neu, nach.items), items: nach.items };
}

/** Welche Folie gerade live ist – vor dem Schreiben gemerkt, für die Reparatur danach. */
export interface LiveFolie {
  presentation: string;
  index: number;
}

export async function folieLesen(anfrage: Anfrage): Promise<LiveFolie | null> {
  const s = await anfrage<{
    presentation_index?: { presentation_id?: { uuid?: unknown }; index?: unknown };
  }>('/v1/presentation/slide_index').catch(() => null);
  const pi = s?.presentation_index;
  const uuid = pi?.presentation_id?.uuid;
  return typeof uuid === 'string' && typeof pi?.index === 'number'
    ? { presentation: uuid, index: pi.index }
    : null;
}

/**
 * **Reparatur nach einem Schreiben, während etwas live lief** (§9): Playlist fokussieren, dann dieselbe Folie neu auslösen –
 * oder, ohne Folie, denselben Eintrag an seiner neuen Stelle. Ein leerer Platzhalter lässt sich nicht auslösen (400) – dann
 * bleibt die Auswahl oben, die Pfeiltasten gehen weiter. Liefert eine Zeile fürs Protokoll; Fehler zerstören nichts.
 */
export async function reparieren(
  anfrage: Anfrage,
  uuid: string,
  folie: LiveFolie | null,
  liveKey: Schluessel | null,
  geschickt: readonly NeuerEintrag[],
): Promise<string> {
  await anfrage(`/v1/playlist/${uuid}/focus`).catch(() => null);
  if (folie) {
    const ok = await anfrage(`/v1/presentation/${folie.presentation}/${folie.index}/trigger`).then(
      () => true,
      () => false,
    );
    return ok
      ? `Reparatur: Folie ${folie.index} neu ausgelöst`
      : 'Reparatur: Folie ließ sich nicht neu auslösen';
  }
  const stelle = liveKey ? geschickt.findIndex((n) => n.key === liveKey) : -1;
  if (stelle < 0) return 'Reparatur: nur Playlist fokussiert';
  const ok = await anfrage(`/v1/playlist/${uuid}/${stelle}/trigger`).then(
    () => true,
    () => false,
  );
  return ok
    ? `Reparatur: Eintrag „${geschickt[stelle].eintrag.id.name}“ neu ausgelöst`
    : `Reparatur: „${geschickt[stelle].eintrag.id.name}“ lässt sich nicht auswählen – Auswahl steht oben`;
}

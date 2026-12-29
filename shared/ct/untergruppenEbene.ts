/**
 * **„Wie viele Ebenen von Untergruppen?“** (ER-6b) – die Zahl an einer Gruppe, ohne die Rechte für ihre Untergruppen nur dastehen
 * und nicht wirken. Gemessen 29.12.2026 (`messung-er6b.md`, Recht 2b).
 *
 * Die neue Schnittstelle kennt die Zahl nicht. Gelesen und gesetzt wird sie über die **alte** (`churchauth/ajax`), wie es die
 * Rechteverwaltung von ChurchTools selbst tut – die kann jederzeit wegfallen. Darum (Entscheidung Alwin, 29.12.2026): immer
 * nachlesen; lässt sie sich nicht lesen, ist sie „nicht prüfbar“, nie „0“.
 *
 * **Nur von 0 auf 1, nie senken.** 2, 3 und 999 („alle“) zählen als erfüllt und bleiben.
 */
import type { Blick, EigenerPunkt, RechtePunkt } from './einrichtung';
import { ctId } from './ctId';
import { GruppenartFehler, listeHolen, rechteAus, type RechtRoh } from './gruppenart';
import { gruppenRollenAus, type RolleRoh } from './rollenRechte';

/** Der Anschluss – für Tests austauschbar (die echte Fassung: `ui/ct/untergruppenEbene.ts`). */
export interface EbenenPort {
  /** Die Zahl der Gruppe; wirft, wenn sie sich nicht lesen lässt. */
  lesen(gruppe: number): Promise<number>;
  /** Setzt „Eine Ebene“. Ob es angekommen ist, sagt nur das Lesen danach. */
  aufEins(gruppe: number): Promise<void>;
  /** Danach wird frisch gelesen. */
  vergiss(): void;
}

const unlesbar = () =>
  new GruppenartFehler(
    'unlesbar',
    'Wie viele Ebenen von Untergruppen gelten, ließ sich in ChurchTools nicht lesen.',
    'Die Ebenen der Untergruppen',
  );

/**
 * Gruppe → Ebenen aus der Antwort von `getMasterData`. Sie enthält auch die Rechte aller Personen – übernommen werden nur diese
 * Zahlen. Eine Gruppe ohne lesbare Zahl fehlt in der Liste.
 */
export function ebenenAus(daten: unknown): Map<number, number> {
  const gruppen = (daten as { churchauth?: { group?: unknown } } | null)?.churchauth?.group;
  if (!gruppen || typeof gruppen !== 'object') throw unlesbar();
  return new Map(
    Object.entries(gruppen as Record<string, { permission_deep_no?: unknown } | null>).flatMap(
      ([gruppe, g]) => {
        const [id, zahl] = [ctId(gruppe), ctId(g?.permission_deep_no)];
        return id !== null && zahl !== null && zahl >= 0 ? [[id, zahl] as const] : [];
      },
    ),
  );
}

export function ebeneVon(ebenen: ReadonlyMap<number, number>, gruppe: number): number {
  const zahl = ebenen.get(gruppe);
  if (zahl === undefined) throw unlesbar();
  return zahl;
}

// ── Was sonst noch wirkt ───────────────────────────────────────────────────────────────────────────────────────

interface RechtName {
  authId?: unknown;
  name?: unknown;
  selections?: unknown;
}

/** Wie ein Recht in einer Gruppe heißt, mit der Auswahl, falls es eine hat. */
function rechtNamen(definitionen: unknown): (authId: number, dataId: number | null) => string {
  const module = (definitionen as { modules?: unknown } | null)?.modules;
  const alle = (Array.isArray(module) ? (module as { permissions?: unknown }[]) : []).flatMap(
    (m) => (Array.isArray(m?.permissions) ? (m.permissions as RechtName[]) : []),
  );
  return (authId, dataId) => {
    const recht = alle.find((r) => ctId(r?.authId) === authId);
    const name = typeof recht?.name === 'string' && recht.name ? recht.name : `Recht ${authId}`;
    if (dataId === null) return name;
    const auswahl = (
      Array.isArray(recht?.selections)
        ? (recht.selections as { dataId?: unknown; name?: unknown }[])
        : []
    ).find((s) => ctId(s?.dataId) === dataId)?.name;
    return `${name} (${typeof auswahl === 'string' ? auswahl : dataId})`;
  };
}

const hoechstens = (da: number | null, soll: number | null) =>
  da !== null && soll !== null && da > 0 && da <= soll;

/** Rechte für Untergruppen, die an der Gruppe stehen und ruhen – ohne das, was `eigene` selbst will. Je Rolle ein Satzteil. */
async function ruhende(
  b: Blick,
  gruppe: number,
  eigene: readonly RechtePunkt[],
): Promise<string[]> {
  const roh = await listeHolen<RolleRoh>(b.ct, `/groups/${gruppe}/roles`, 'Die Rollen des Teams');
  const namen = gruppenRollenAus(roh);
  const saetze: string[] = [];
  let nameVon: ReturnType<typeof rechtNamen> | null = null;
  for (const rolle of roh.map((r) => ctId(r.id))) {
    if (rolle === null) continue;
    const zeilen = await listeHolen<RechtRoh>(
      b.ct,
      `/permissions/group_role/${rolle}`,
      'Die Rechte des Teams',
    );
    const da = rechteAus(zeilen).filter((r) => r.untergruppen && !r.entzogen);
    if (da.length === 0) continue;
    const gewollt = (
      await Promise.all(eigene.filter((p) => p.ziel.id === rolle).map((p) => b.nummern(p)))
    ).flat();
    const fremd = da.filter(
      (r) =>
        !gewollt.some(
          (s) =>
            s.untergruppen === true &&
            s.authId === r.authId &&
            // Eine niedrigere Stufe desselben Rechts weckt nichts, was nicht ohnehin kommt.
            (s.dataId === r.dataId || (s.stufe === true && hoechstens(r.dataId, s.dataId))),
        ),
    );
    if (fremd.length === 0) continue;
    nameVon ??= rechtNamen(await b.ct.holen<unknown>('/permissions/definitions?scope=internal'));
    const n = nameVon;
    saetze.push(
      `„${namen.find((x) => x.id === rolle)?.name ?? `Rolle ${rolle}`}“: ${fremd.map((r) => n(r.authId, r.dataId)).join(', ')}`,
    );
  }
  return saetze;
}

/** Steht die Gruppe schon auf mehr als einer Ebene, reichen neue Rechte entsprechend tiefer. */
export async function tieferFolge(port: EbenenPort, gruppe: number): Promise<string[]> {
  let zahl: number;
  try {
    zahl = await port.lesen(gruppe);
  } catch (e) {
    if (!(e instanceof GruppenartFehler)) throw e;
    // Das Recht selbst lässt sich trotzdem setzen – nur diese Auskunft fehlt, und das steht da.
    return ['Wie tief es in die Untergruppen reicht, ließ sich nicht lesen.'];
  }
  if (zahl < 2) return [];
  return [
    `Reicht hier ${zahl >= 999 ? 'in alle Ebenen' : `${zahl} Ebenen tief in die`} Untergruppen, weil das Team in ChurchTools so eingestellt ist.`,
  ];
}

/**
 * **Der Punkt „Eine Ebene von Untergruppen“** für eine Gruppe. `eigene`: die Punkte, deren Rechte ihn brauchen. Kommt alles davon
 * schon vom Gruppentyp (der hat seine eigene Zahl), ist er nicht nötig.
 */
export function ebenePunkt(
  port: EbenenPort,
  gruppe: number,
  eigene: readonly RechtePunkt[],
  a: Pick<EigenerPunkt, 'id' | 'titel' | 'zeilen' | 'zweck' | 'link'>,
): EigenerPunkt {
  return {
    ...a,
    art: 'eigen',
    unklarVonHand: true,
    stimmt: async () => (await port.lesen(gruppe)) >= 1,
    async entfaellt(b) {
      for (const p of eigene) if (!(await b.untenVomTyp(p))) return false;
      return true;
    },
    async folgen(b) {
      const saetze = await ruhende(b, gruppe, eigene);
      return saetze.length
        ? [
            `Damit gelten auch Rechte, die hier schon für Untergruppen eingetragen sind. ${saetze.join('. ')}.`,
          ]
        : [];
    },
    async tun() {
      // Frisch gelesen: Nur eine echte 0 wird angehoben, alles andere bleibt.
      port.vergiss();
      if ((await port.lesen(gruppe)) === 0) await port.aufEins(gruppe);
    },
  };
}

/**
 * **Der Spiegel der Merkliste** (A17-6a): eine Datei `merkliste.json` im Ordner der Brücke. Sie schließt die Lücke, die die
 * Ablage allein lässt: ProPresenter vergibt bei jedem Schreiben allen Einträgen neue UUIDs (§8). Startete die Brücke nach
 * dem Schreiben, aber bevor die neue Merkliste in der Ablage stand, neu, kam die alte Merkliste zurück – die Brücke hielt
 * ihre eigenen Einträge für fremd und verdoppelte die Playlist.
 *
 * - **Vor** dem Schreiben nach ProPresenter steht im Spiegel, was geschickt wird (`sendung`, mit der Merkliste davor),
 *   **nach** dem Nachlesen die neue Merkliste – beides vor der Ablage.
 * - **Nach einem Neustart** (genauer: beim Laden der Merkliste eines Termins) entscheidet `merkZuordnen`, welche Liste gilt.
 *
 * Hier stehen nur Format und Regel – Lesen und Schreiben der Datei macht die Brücke (`bruecke/src/spiegel.ts`).
 * Der Datenvertrag der Ablage bleibt unverändert.
 */
import { z } from 'zod';
import { merkAusInhalt, merkInhalt, type Merkliste } from './ablage';
import { istSchluessel, type PpEintrag, type Schluessel } from './typen';
import { merklisteNachSchreiben } from './zusammenfuehren';

export const SPIEGEL_ART = { art: 'bruecke-merkliste', fassung: 1 } as const;

/** Was gerade nach ProPresenter geschickt wird – genug, um die nachgelesene Playlist der Reihe nach zuzuordnen. */
export interface Sendung {
  terminId: number;
  kennung: string;
  playlist: string;
  eintraege: { key: Schluessel | null; gesendet: string | null }[];
}

export interface Spiegel {
  merk: Merkliste | null;
  sendung: Sendung | null;
}

const spiegelSchema = z.object({
  art: z.literal(SPIEGEL_ART.art),
  fassung: z.literal(SPIEGEL_ART.fassung),
  merk: z.unknown(),
  sendung: z
    .object({
      terminId: z.number().int(),
      kennung: z.string().min(1),
      playlist: z.string().min(1),
      e: z.array(
        z.object({ k: z.string().refine(istSchluessel).nullable(), g: z.string().nullable() }),
      ),
    })
    .nullable(),
});

export function spiegelText(s: Spiegel): string {
  return (
    JSON.stringify(
      {
        ...SPIEGEL_ART,
        merk: s.merk && merkInhalt(s.merk),
        sendung: s.sendung && {
          terminId: s.sendung.terminId,
          kennung: s.sendung.kennung,
          playlist: s.sendung.playlist,
          e: s.sendung.eintraege.map((x) => ({ k: x.key, g: x.gesendet })),
        },
      },
      null,
      1,
    ) + '\n'
  );
}

/** Den Spiegel aus dem Text der Datei – `null`, wenn er nicht in unserer Form ist (dann gilt allein die Ablage). */
export function spiegelAus(text: string): Spiegel | null {
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch {
    return null;
  }
  const s = spiegelSchema.safeParse(roh);
  if (!s.success) return null;
  const merk = s.data.merk === null ? null : merkAusInhalt(s.data.merk);
  if (s.data.merk !== null && !merk) return null;
  const d = s.data.sendung;
  return {
    merk,
    sendung: d && {
      terminId: d.terminId,
      kennung: d.kennung,
      playlist: d.playlist,
      eintraege: d.e.map((x) => ({ key: x.k, gesendet: x.g })),
    },
  };
}

export type Zuordnung = {
  merk: Merkliste;
  /** Woher sie kommt – `sendung`: der Reihe nach aus dem, was zuletzt geschickt wurde. */
  quelle: 'spiegel' | 'ablage' | 'sendung';
};

/**
 * **Welche Merkliste gilt für diese Playlist?** `kandidaten` nach Vorrang (Spiegel vor Ablage), alle für denselben Termin.
 *
 * 1. Die Liste, von deren UUIDs **mindestens eine** in der Playlist steht – bei zweien die mit mehr Treffern, bei Gleichstand
 *    die erste. Nicht „alle“: Löscht der Operator einen Eintrag, darf die Brücke nicht stehen bleiben.
 * 2. Die Playlist ist leer: Es gibt nichts zu verdoppeln – die erste Liste gilt (Wiederbefüllen nach „Alles löschen“).
 * 3. Die zuletzt geschickte Sendung, wenn die Playlist genau so viele Einträge hat: der Reihe nach zuordnen
 *    (`merklisteNachSchreiben`) – nie nach Namen. Das ist der Neustart zwischen Schreiben und Festhalten.
 * 4. Eine leere Liste, wenn seitdem nichts geschickt wurde: Alles in der Playlist ist fremd (vom Operator).
 * 5. Sonst `null`: nicht zuzuordnen – dann wird **nicht** geschrieben.
 */
export function merkZuordnen(
  items: readonly PpEintrag[],
  playlist: string,
  kandidaten: readonly { merk: Merkliste; quelle: 'spiegel' | 'ablage' }[],
  sendung: Sendung | null,
): Zuordnung | null {
  const passend = kandidaten.filter((k) => k.merk.playlist === playlist);
  const gesendet = sendung?.playlist === playlist ? sendung : null;
  const da = new Set(items.map((e) => e.id.uuid));

  let beste: { k: (typeof passend)[number]; treffer: number } | null = null;
  for (const k of passend) {
    const treffer = k.merk.eintraege.filter((e) => da.has(e.uuid)).length;
    if (treffer > 0 && (!beste || treffer > beste.treffer)) beste = { k, treffer };
  }
  if (beste) return beste.k;
  if (items.length === 0 && passend.length) return passend[0];
  if (gesendet && gesendet.eintraege.length === items.length) {
    return {
      merk: {
        terminId: gesendet.terminId,
        kennung: gesendet.kennung,
        playlist,
        eintraege: merklisteNachSchreiben(gesendet.eintraege, items),
      },
      quelle: 'sendung',
    };
  }
  const leer = passend.find((k) => k.merk.eintraege.length === 0);
  if (leer && !gesendet) return leer;
  return null;
}

/** Die Meldung, wenn keine Liste passt – im Lebenszeichen, also auch im Dienstplaner zu sehen. */
export const nichtZuzuordnen = (name: string): string =>
  `Playlist „${name}“ nicht zuzuordnen – in ProPresenter löschen, dann entsteht sie neu.`;

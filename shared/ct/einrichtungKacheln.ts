/**
 * **Kacheln der Einrichtung** (Variante B, Alwin 28.12.2026): Statt jedes Punkts zeigt eine App ihre Einheiten – beim
 * Dienstplaner die Dienstgruppen – mit einem Stand je Kachel und einem Satz, was fehlt und bei wem. Hier stehen die Regeln, für
 * Prüfliste, Vorschau, Durchlauf und Ende dieselben; die Oberfläche ist `ui/einrichtung/`.
 *
 * Eine Kachel ist nur eine Sicht: Gewählt, gezählt und geschrieben wird immer der einzelne Punkt. Gehört er zu zwei Kacheln
 * (eine Gruppe besetzt zwei Dienstgruppen), steht er in beiden und zählt einmal.
 */
import { entzogenBei, istVonHand, type Befund, type Punkt } from './einrichtung';

export interface Kachel {
  id: string;
  titel: string;
  /** Klein darunter, z. B. „2 Gruppen“. */
  unter?: string;
}

/** Was eine App angibt, um Kacheln zu bekommen. */
export interface KachelAngabe {
  einheit: { eine: string; viele: string };
  liste: readonly Kachel[];
  /** Zu welchen Kacheln ein Punkt gehört – leer: Er gilt für alle. */
  zu: (punktId: string) => readonly string[];
  /** Was bei einem offenen Punkt fehlt, je ein Satz ohne Punkt am Ende. Mit `kachel`: nur, was sie betrifft. */
  luecken: (b: Befund, kachel?: string) => readonly string[];
  /** Wen ein Punkt betrifft; `null`: niemand Bestimmten (eine Ablage). */
  wer: (p: Punkt) => { kreis: string; alle: string; einer: string } | null;
  /** Vor dem ersten Einrichten: was danach geht. */
  danach: string;
}

/** Vom Dringendsten zum Ruhigsten. */
const RANG = ['fehlt', 'vonHand', 'nichtPruefbar', 'weggelassen', 'ok'] as const;
export type KachelStand = (typeof RANG)[number];

export interface KachelLage extends Kachel {
  stand: KachelStand;
  befunde: Befund[];
  /** Was fehlt und bei wem, als Sätze. */
  luecken: string[];
  weggelassen: number;
}

const standVon = (b: Befund): KachelStand =>
  b.stand.art === 'fehlt' && istVonHand(b.punkt) ? 'vonHand' : b.stand.art;

const schlimmster = (staende: readonly KachelStand[]): KachelStand =>
  RANG.find((r) => staende.includes(r)) ?? 'ok';

/** Was für alle gilt und darum in keiner Kachel steht. */
export const gemeinsame = <T extends Punkt>(k: KachelAngabe, punkte: readonly T[]): T[] =>
  punkte.filter((p) => k.zu(p.id).length === 0);

/** Die Titel der anderen Kacheln, in denen derselbe Punkt auch steht. */
export const auchIn = (k: KachelAngabe, punktId: string, kachel: string): string[] =>
  k.liste.filter((x) => x.id !== kachel && k.zu(punktId).includes(x.id)).map((x) => x.titel);

export function kachelLagen(k: KachelAngabe, befunde: readonly Befund[]): KachelLage[] {
  return k.liste.map((x) => {
    const eigene = befunde.filter((b) => k.zu(b.punkt.id).includes(x.id));
    const staende = eigene.map((b) => {
      const stand = standVon(b);
      if (stand !== 'fehlt' && stand !== 'vonHand') return stand;
      // Eine geteilte Rolle, der nur etwas für die andere Kachel fehlt, macht diese nicht rot.
      return k.luecken(b, x.id).length ? stand : 'ok';
    });
    return {
      ...x,
      stand: schlimmster(staende),
      befunde: eigene,
      luecken: lueckenSaetze(k, eigene, x.id),
      weggelassen: staende.filter((s) => s === 'weggelassen').length,
    };
  });
}

const und = (l: readonly string[]) =>
  l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}`;

/** Alle Lücken, gleiche zusammengefasst: „Was fehlt, bei wem“. Mit `kachel`: nur, was sie betrifft. */
export function lueckenSaetze(
  k: KachelAngabe,
  befunde: readonly Befund[],
  kachel?: string,
): string[] {
  const je = new Map<string, Punkt[]>();
  for (const b of befunde)
    if (b.stand.art === 'fehlt')
      for (const l of k.luecken(b, kachel)) je.set(l, [...(je.get(l) ?? []), b.punkt]);
  const kreise = befunde.flatMap((b) => k.wer(b.punkt)?.kreis ?? []);
  return [...je].map(([was, punkte]) => {
    const wer = punkte.flatMap((p) => k.wer(p) ?? []);
    if (wer.length === 0) return `${was}.`;
    // „Bei allen“ nur, wenn es wirklich jeden Punkt dieses Kreises trifft.
    const ganz = (kreis: string) =>
      wer.filter((w) => w.kreis === kreis).length === kreise.filter((x) => x === kreis).length;
    if (wer.every((w) => ganz(w.kreis))) return `${was}, ${wer[0].alle}.`;
    const einzeln = [...new Set(wer.map((w) => w.einer))];
    return einzeln.length > 2
      ? `${was}, bei ${einzeln.length} Rollen.`
      : `${was}, bei ${und(einzeln)}.`;
  });
}

export interface KachelUebersicht {
  stand: KachelStand;
  titel: string;
  /** Sätze unter der Überschrift. */
  saetze: string[];
  kacheln: KachelLage[];
  /** Alle Kacheln stehen gleich da – dann genügt das Raster. */
  einheitlich: boolean;
}

const HOECHSTENS = 3;

/**
 * **Das Urteil** – für die Prüfliste und das Ende eines Laufs dasselbe. „Alle … sind bereit“ steht hier nur, wenn nichts fehlt,
 * nichts ungeprüft, nichts weggelassen und nichts von Hand offen ist.
 */
export function kachelUebersicht(k: KachelAngabe, befunde: readonly Befund[]): KachelUebersicht {
  const kacheln = kachelLagen(k, befunde);
  const n = kacheln.length;
  const mit = (...s: KachelStand[]) => kacheln.filter((x) => s.includes(x.stand)).length;
  const stand = schlimmster(befunde.map(standVon));
  const [fehlt, unklar] = [mit('fehlt'), mit('nichtPruefbar')];
  const einheitlich = new Set(kacheln.map((x) => x.stand)).size < 2;
  const von = (x: number) => `${x} von ${n} ${k.einheit.viele}`;
  const luecken = lueckenSaetze(
    k,
    befunde.filter((b) => standVon(b) === 'fehlt' || k.wer(b.punkt)?.kreis),
  );
  const saetze: string[] = [];
  let titel: string;
  switch (stand) {
    case 'fehlt':
      if (fehlt === 0) titel = 'Es fehlt etwas, das für alle gilt';
      else if (n === 1) titel = `In „${kacheln[0].titel}“ fehlt etwas`;
      else if (fehlt === n)
        titel = `In allen ${n} ${k.einheit.viele} fehlt ${luecken.length === 1 ? 'dasselbe' : 'etwas'}`;
      else titel = `${von(fehlt)} ${fehlt === 1 ? 'braucht' : 'brauchen'} etwas`;
      // Bei einzelnen steht der Grund in ihrer Zeile – fehlt mehreren dasselbe, sagt es trotzdem ein Satz.
      if (fehlt === 0 || fehlt === n || (fehlt > 1 && luecken.length === 1)) {
        saetze.push(...luecken.slice(0, HOECHSTENS));
        if (luecken.length > HOECHSTENS)
          saetze.push(`Und ${luecken.length - HOECHSTENS} weitere, siehe unten.`);
      }
      break;
    case 'vonHand': {
      const zahl = befunde.filter((b) => standVon(b) === 'vonHand').length;
      titel = zahl === 1 ? 'Ein Schritt bleibt für dich' : `${zahl} Schritte bleiben für dich`;
      if (befunde.every((b) => ['ok', 'vonHand'].includes(standVon(b))))
        saetze.push('Alles, was die App selbst einrichten kann, ist eingerichtet.');
      break;
    }
    case 'nichtPruefbar':
      titel =
        unklar > 0 && n > 1
          ? `${von(unklar)} ${unklar === 1 ? 'ließ' : 'ließen'} sich nicht ganz prüfen`
          : 'Nicht alles ließ sich prüfen';
      saetze.push('Ob dort etwas fehlt, ist offen. Prüfe später noch einmal.');
      break;
    case 'weggelassen':
      titel = 'Eingerichtet, wie du es gewählt hast';
      break;
    default:
      titel =
        n === 1 ? `„${kacheln[0].titel}“ ist bereit` : `Alle ${n} ${k.einheit.viele} sind bereit`;
  }
  if (stand === 'fehlt' || stand === 'vonHand') {
    const offen = befunde.filter((b) => b.stand.art === 'nichtPruefbar').length;
    if (offen > 0)
      saetze.push(
        `${offen === 1 ? 'Ein Punkt ließ' : `${offen} Punkte ließen`} sich nicht prüfen.`,
      );
  }
  const weg = befunde.filter((b) => b.stand.art === 'weggelassen').length;
  if (weg > 0) saetze.push(`${weg === 1 ? 'Einen Punkt' : `${weg} Punkte`} hast du weggelassen.`);
  return { stand, titel, saetze, kacheln, einheitlich };
}

/** Wie es nach einem Lauf steht: Eingerichtetes stimmt (bis auf Entzogenes), Abgewähltes ist weggelassen, der Rest bleibt, wie er geprüft wurde. */
export function nachLauf(
  befunde: readonly Befund[],
  fertig: ReadonlySet<string>,
  abgewaehlt: readonly string[],
): Befund[] {
  return befunde.map((b) =>
    fertig.has(b.punkt.id)
      ? entzogenBei(b).length > 0
        ? { ...b, stand: { art: 'fehlt', rechte: [], entzogen: entzogenBei(b) } }
        : { ...b, stand: { art: 'ok' } }
      : abgewaehlt.includes(b.punkt.id)
        ? { ...b, stand: { art: 'weggelassen' } }
        : b,
  );
}

export type LaufArt = 'ok' | 'laeuft' | 'offen';

/**
 * Der Durchlauf je Kachel. `folge`: die gewählten Punkte, wie sie drankommen. Gerade läuft nur die Kachel des nächsten Punkts –
 * erst kommen alle Ablagen, sonst drehten sich alle Kacheln zugleich.
 */
export function laufKacheln(
  k: KachelAngabe,
  folge: readonly Punkt[],
  fertig: ReadonlySet<string>,
): { kacheln: (Kachel & { art: LaufArt; nurAblagen: boolean })[]; gemeinsam: LaufArt | null } {
  const dran = folge.find((p) => !fertig.has(p.id));
  const art = (punkte: readonly Punkt[], laeuft: boolean): LaufArt =>
    punkte.every((p) => fertig.has(p.id)) ? 'ok' : laeuft ? 'laeuft' : 'offen';
  const erste = dran && k.liste.find((x) => k.zu(dran.id).includes(x.id))?.id;
  const alle = gemeinsame(k, folge);
  return {
    kacheln: k.liste.flatMap((x) => {
      const eigene = folge.filter((p) => k.zu(p.id).includes(x.id));
      return eigene.length
        ? [
            {
              ...x,
              art: art(eigene, x.id === erste),
              // Abgewählt: Ihre Ablagen legt die App trotzdem an, eingerichtet wird sie damit nicht.
              nurAblagen: eigene.every((p) => p.art === 'ablage'),
            },
          ]
        : [];
    }),
    gemeinsam: alle.length ? art(alle, dran !== undefined && erste === undefined) : null,
  };
}

/** „3 von 9 Dienstgruppen fertig“ – ohne Kacheln (nur Gemeinsames) schlicht „Wird eingerichtet …“. */
export function laufTitel(
  k: KachelAngabe,
  punkte: readonly Punkt[],
  fertig: ReadonlySet<string>,
): string {
  const kacheln = laufKacheln(k, punkte, fertig).kacheln.filter((x) => !x.nurAblagen);
  if (kacheln.length === 0) return 'Wird eingerichtet …';
  const n = kacheln.filter((x) => x.art === 'ok').length;
  return kacheln.length === 1
    ? `„${kacheln[0].titel}“ wird eingerichtet …`
    : `${n} von ${kacheln.length} ${k.einheit.viele} fertig`;
}

/** Wie viele Kacheln etwas von den Punkten abbekommen – eine Ablage allein zählt nicht, die ist nur Vorarbeit. */
export const kachelZahl = (k: KachelAngabe, befunde: readonly Befund[]): number =>
  new Set(befunde.flatMap((b) => (b.punkt.art === 'ablage' ? [] : k.zu(b.punkt.id)))).size;

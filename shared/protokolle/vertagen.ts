/**
 * **Punkte vertagen** (Scheibe V1a) – ein Tagesordnungspunkt, der nicht oder nur halb besprochen wurde, kommt „aufs
 * nächste Mal“: Er wird bei jeder kommenden Sitzung angeboten, bis ihn jemand übernimmt (`angebotenBei`). Er ist dafür ein
 * **Vorschlag** (`vorschlaege.ts`) mit dem freiwilligen Zusatz `vertagt`; beim Übernehmen kommen die Notizen aus der alten
 * Sitzung mit.
 *
 * - **Je Vertagung ein eigener Vorschlag mit fester ID** aus Sitzung und Block-ID: Doppelklick und zweiter Versuch legen
 *   nichts doppelt an.
 * - Im alten Protokoll steht „vertagt“, solange es den Vorschlag gibt und er nicht zurückgezogen ist – auch wenn er
 *   inzwischen gestrichen, übernommen oder weitergeschoben wurde.
 * - Zurückholen geht, solange er offen ist; streichen ist das Ablehnen der Leitung.
 */
import { tagMonatName } from '../ct/datum';
import { pruefsumme } from '../ct/teile';
import { gemeindeZeitzone, tagAusIso } from '../ct/zeit';
import { BLOCK, punktEbene, terminDatum, textAus, type Block } from './dokument';
import {
  SchonEntschieden,
  TITEL_MAX,
  vertagtVon,
  vorschlagBlockId,
  type Vorschlag,
  type Vertagt,
  type Vorschlagend,
} from './vorschlaege';

/** Die feste ID einer Vertagung – gleich lang, egal wie oft schon vertagt wurde. */
export const vertagId = (sitzung: string, punkt: string): string =>
  `vertagt-${sitzung}-${pruefsumme(punkt)}`;

/** „2‑mal“ mit geschütztem Bindestrich – am Handy brach es sonst dahinter um. (Im PDF ein normaler, `pdfSatz.ts`.) */
export const malText = (n: number): string => `${n}\u2011mal`;

/**
 * **Wie oft vertagt** – `mal` beim Anlegen, dazu jedes spätere „Nächstes Mal“ (`verschoben`). Zurückgezogene Runden zählen
 * nicht: gezählt wird erst ab dem letzten Vertagen. Kein vertagter Punkt: 0.
 */
export function malVertagt(v: Pick<Vorschlag, 'vertagt' | 'verlauf'>): number {
  const x = vertagtVon(v);
  if (!x) return 0;
  const ab = v.verlauf.map((e) => e.art).lastIndexOf('vertagt');
  return x.mal + v.verlauf.slice(ab + 1).filter((e) => e.art === 'verschoben').length;
}

export interface VertagenAuftrag {
  gruppe: number;
  /** Kopf-ID des Protokolls, in dem der Punkt steht. */
  sitzung: string;
  /** Beginn dieser Sitzung (ISO). */
  beginn: string;
  /** Titel dieser Sitzung. */
  sitzungTitel?: string;
  /** Block-ID der Überschrift. */
  punkt: string;
  titel: string;
  /** Die Vorschläge der Gruppe – kam der Punkt selbst aus einer Vertagung, wird weitergezählt. */
  vorschlaege: readonly Vorschlag[];
  ich: Vorschlagend;
  am: string;
}

/**
 * **Vertagen.** Ohne `bisher` entsteht der Vorschlag; ein zurückgezogener wird wieder geöffnet (mit aktuellem Titel).
 * Alles andere bleibt, wie es ist – auch ein schon offener (zweiter Versuch).
 */
export function punktVertagen(bisher: Vorschlag | undefined, q: VertagenAuftrag): Vorschlag {
  if (bisher && bisher.stand !== 'zurueckgezogen') return bisher;
  const davor = q.vorschlaege.find((v) => vorschlagBlockId(v) === q.punkt && vertagtVon(v));
  const titel = q.titel.trim().slice(0, TITEL_MAX);
  return {
    art: 'vorschlag',
    fassung: 1,
    id: vertagId(q.sitzung, q.punkt),
    gruppe: q.gruppe,
    titel,
    text: '',
    von: q.ich.person,
    name: q.ich.name,
    ziel: { art: 'naechste', nach: q.beginn },
    stand: 'offen',
    grund: '',
    sitzung: null,
    verlauf: [
      ...(bisher?.verlauf ?? []),
      { am: q.am, von: q.ich.person, name: q.ich.name, art: 'vertagt' },
    ],
    vertagt: {
      sitzung: q.sitzung,
      punkt: q.punkt,
      beginn: q.beginn,
      mal: davor ? malVertagt(davor) + 1 : 1,
      ...(q.sitzungTitel?.trim() ? { titel: q.sitzungTitel.trim() } : {}),
    },
  };
}

/** **Zurückholen** – nur solange offen; schon zurückgezogen bleibt, wie er ist. */
export function punktZurueckholen(v: Vorschlag, ich: Vorschlagend, am: string): Vorschlag {
  if (v.stand === 'zurueckgezogen') return v;
  if (v.stand === 'abgelehnt') throw new SchonEntschieden('Der Punkt wurde schon gestrichen.');
  if (v.stand !== 'offen')
    throw new SchonEntschieden('Der Punkt wurde schon in eine andere Sitzung übernommen.');
  return {
    ...v,
    stand: 'zurueckgezogen',
    verlauf: [...v.verlauf, { am, von: ich.person, name: ich.name, art: 'zurueckgezogen' }],
  };
}

/**
 * **Das Protokoll `sitzung` wird gelöscht** – die vertagten Punkte, die es übernommen hat, sind dann nirgends mehr. Sie
 * kommen zurück in die Sammlung. Nicht, wenn der Punkt von dort schon weiter vertagt (oder danach gestrichen) wurde: Dann
 * gibt es den neueren Vorschlag, und er stünde doppelt da. Liefert nur die zu ändernden.
 */
export function wiederSammeln(
  liste: readonly Vorschlag[],
  sitzung: string,
  ich: Vorschlagend,
  am: string,
): Vorschlag[] {
  const weiter = vertagtePunkte(liste, sitzung);
  return liste.flatMap((v) => {
    const x = vertagtVon(v);
    const drin =
      (v.stand === 'imProtokoll' && v.sitzung === sitzung) ||
      (v.stand === 'angenommen' && v.ziel.art === 'sitzung' && v.ziel.sitzung === sitzung);
    if (!x || !drin || weiter.has(vorschlagBlockId(v))) return [];
    return [
      {
        ...v,
        stand: 'offen' as const,
        ziel: { art: 'naechste' as const, nach: x.beginn },
        sitzung: null,
        verlauf: [...v.verlauf, { am, von: ich.person, name: ich.name, art: 'geaendert' as const }],
      },
    ];
  });
}

/** Die vertagten Punkte des Protokolls `sitzung`: Block-ID der Überschrift → Vorschlag. */
export function vertagtePunkte(
  liste: readonly Vorschlag[],
  sitzung: string,
): Map<string, Vorschlag> {
  const je = new Map<string, Vorschlag>();
  for (const v of liste) {
    const x = vertagtVon(v);
    if (x && x.sitzung === sitzung && v.stand !== 'zurueckgezogen') je.set(x.punkt, v);
  }
  return je;
}

const istPunkt = (b: Block): boolean => punktEbene(b) === 0;

/** Die Blöcke eines Tagesordnungspunkts: seine Überschrift und alles bis zur nächsten. `null`: Den Punkt gibt es nicht. */
export function punktInhalt(dokument: readonly Block[], blockId: string): Block[] | null {
  const von = dokument.findIndex((b) => b.id === blockId && istPunkt(b));
  if (von < 0) return null;
  const bis = dokument.findIndex((b, i) => i > von && istPunkt(b));
  return dokument.slice(von, bis < 0 ? dokument.length : bis);
}

const hatVerweis = (bloecke: readonly Block[]): boolean =>
  bloecke.some((b) => b.type === BLOCK.verweis || hatVerweis(b.children ?? []));

/** Lässt sich der Punkt vertagen? Ein Tagesordnungspunkt mit Titel, der kein fester Punkt ist. */
export function istVertagbar(dokument: readonly Block[], blockId: string): boolean {
  const inhalt = punktInhalt(dokument, blockId);
  return !!inhalt && !!textAus(inhalt[0].content).trim() && !hatVerweis(inhalt);
}

/**
 * **„vertagt aus „Leitungssitzung“ vom 21. Oktober“** – die eine Formulierung für Kasten, Karte und die Zeile im
 * übernommenen Punkt. Fehlt der Titel oder ist er kaputt: „aus der Sitzung vom …“.
 */
export function herkunftText(x: Vertagt, zeitzone: string, mitJahr = false): string {
  const titel: unknown = x.titel;
  const aus = typeof titel === 'string' && titel.trim() ? `„${titel.trim()}“` : 'der Sitzung';
  const tag = tagAusIso(x.beginn, zeitzone);
  return `vertagt aus ${aus} vom ${tagMonatName(tag)}${mitJahr ? ` ${tag.slice(0, 4)}` : ''}`;
}

/** Die Zeile „vertagt aus …“ bzw. „vorgeschlagen von …“ eines übernommenen Vorschlags. */
const VERMERK = /^vorschlag-.*-von$/;
/** Die Zeile eines FRÜHEREN Vertagens – nicht eine mitgebrachte „vorgeschlagen von“ (die trägt `-notiz-`). */
const VERTAGT_VERMERK = /^vorschlag-vertagt-(?:(?!-notiz-).)*-von$/;
/** Aus der letzten Sitzung mitgebracht. */
const MITGEBRACHT = /^vorschlag-.*-notiz-\d+/;

export interface OhneNotiz {
  blockId: string;
  titel: string;
  /** Es stehen nur Notizen darunter, die aus der letzten Sitzung mitgekommen sind. */
  mitgebracht: boolean;
}

/**
 * **Die Tagesordnungspunkte ohne Notiz** dieses Protokolls (`sitzung`) – feste und schon vertagte sind nicht dabei.
 * `vorbereitet` sagt, ob ein Absatz wörtlich aus einer Vorlage kommt (`ausVorlage`) – der ist keine Notiz.
 */
export function ohneNotiz(
  dokument: readonly Block[],
  vorschlaege: readonly Vorschlag[],
  sitzung: string,
  vorbereitet: (titel: string, text: string) => boolean = () => false,
): OhneNotiz[] {
  const vertagt = vertagtePunkte(vorschlaege, sitzung);
  const texte = new Map(vorschlaege.map((v) => [`${vorschlagBlockId(v)}-text`, v.text]));
  const aus: OhneNotiz[] = [];
  for (const kopf of dokument.filter(istPunkt)) {
    const titel = textAus(kopf.content).trim();
    const inhalt = punktInhalt(dokument, kopf.id)!;
    if (!titel || vertagt.has(kopf.id) || hatVerweis(inhalt)) continue;
    let notiz = false;
    let mitgebracht = false;
    const besuche = (b: Block): void => {
      const text = textAus(b.content).trim();
      const keine =
        (b.type === 'paragraph' && !text) ||
        b.type === 'divider' ||
        (punktEbene(b) ?? 0) > 0 ||
        VERMERK.test(b.id) ||
        (texte.has(b.id) && texte.get(b.id)!.trim() === text) ||
        (b.type === 'paragraph' && vorbereitet(titel, text));
      if (!keine) {
        if (MITGEBRACHT.test(b.id)) mitgebracht = true;
        else notiz = true;
      }
      (b.children ?? []).forEach(besuche);
    };
    [...(kopf.children ?? []), ...inhalt.slice(1)].forEach(besuche);
    if (!notiz) aus.push({ blockId: kopf.id, titel, mitgebracht });
  }
  return aus;
}

/** Was der Editor wörtlich übernehmen kann; alles andere wird ein Absatz mit seinem Text. */
const WOERTLICH: ReadonlySet<string> = new Set([
  'paragraph',
  'heading',
  'bulletListItem',
  'numberedListItem',
  'checkListItem',
  'quote',
  'divider',
  'table',
]);

const kopie = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const stueck = (text: string, styles: Record<string, unknown> = {}) => ({
  type: 'text',
  text,
  styles,
});
const zeile = (id: string, text: string, styles?: Record<string, unknown>): Block => ({
  id,
  type: 'paragraph',
  content: text ? [stueck(text, styles)] : [],
  children: [],
});

/**
 * **Die Blöcke eines übernommenen vertagten Punkts:** Überschrift, klein „vertagt aus … vom …“, die Notizen aus
 * `quelle` (`punktInhalt` des alten Protokolls; `null`: gibt es nicht mehr) und zuletzt die leere Zeile. Beschlüsse,
 * To-Dos und Termine kommen als Text mit – sonst zählten sie doppelt. Feste Punkte und Reihen bleiben weg.
 */
export function vertagtBloecke(
  v: Vorschlag,
  quelle: readonly Block[] | null,
  zeitzone = gemeindeZeitzone(),
): Block[] {
  const x = vertagtVon(v)!;
  const id = vorschlagBlockId(v);
  const tag = tagAusIso(x.beginn, zeitzone);
  const vom = tagMonatName(tag);
  const mal = malVertagt(v);
  let n = 0;

  const notiz = (b: Block): Block[] => {
    const kinder = (): Block[] => (b.children ?? []).flatMap(notiz);
    if (b.type === BLOCK.verweis || b.type === BLOCK.themenreihe || VERTAGT_VERMERK.test(b.id))
      return kinder();
    // Eine „vorgeschlagen von“-Zeile bleibt als Vermerk erkennbar (sie ist keine Notiz).
    const neu = `${id}-notiz-${++n}${VERMERK.test(b.id) ? '-von' : ''}`;
    const als = (vorne: string): Block[] => {
      if (!textAus(b.content).trim()) return kinder();
      const inhalt = Array.isArray(b.content)
        ? kopie(b.content as unknown[])
        : [stueck(textAus(b.content))];
      return [
        { id: neu, type: 'paragraph', content: [stueck(vorne), ...inhalt], children: kinder() },
      ];
    };
    if (b.type === BLOCK.beschluss) return als(`Beschluss vom ${vom}: `);
    if (b.type === BLOCK.aufgabe) return als(`To-Do vom ${vom}: `);
    if (b.type === BLOCK.termin) {
      const d = terminDatum(b.props);
      return als(d ? `Termin am ${tagMonatName(d)}: ` : 'Termin: ');
    }
    if (!WOERTLICH.has(b.type)) return als('');
    return [
      {
        id: neu,
        type: b.type,
        ...(b.props ? { props: kopie(b.props) } : {}),
        ...(b.content !== undefined ? { content: kopie(b.content) } : {}),
        children: kinder(),
      },
    ];
  };

  const alt = quelle?.[0];
  const unter = (alt?.children ?? []).flatMap(notiz);
  const notizen = (quelle?.slice(1) ?? []).flatMap(notiz);
  const leer = (b: Block): boolean =>
    b.type === 'paragraph' && !textAus(b.content).trim() && !b.children?.length;
  while (notizen.length && leer(notizen[0])) notizen.shift();
  while (notizen.length && leer(notizen[notizen.length - 1])) notizen.pop();

  return [
    {
      id,
      type: 'heading',
      props: { level: 1 },
      content: alt && textAus(alt.content).trim() ? kopie(alt.content) : [stueck(v.titel)],
      children: unter,
    },
    zeile(
      `${id}-von`,
      `${herkunftText(x, zeitzone, true)}${mal > 1 ? ` · ${malText(mal)} vertagt` : ''}`,
      { italic: true },
    ),
    ...notizen,
    zeile(`${id}-text`, ''),
  ];
}

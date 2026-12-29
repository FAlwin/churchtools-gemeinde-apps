/**
 * **Einrichtung einer Erweiterung: Soll, Prüfung, Durchführung** (Bauplan „Einrichtung“, ER-2) – ohne Oberfläche, für alle
 * Erweiterungen. Jede App beschreibt ihre Punkte einmal als Daten (`Punkt`); dieselbe Liste speist die Vorschau im
 * Assistenten, die Durchführung und später die Prüfliste.
 *
 * **Regeln** (Alwin, 17.12.2026):
 *  - Prüfen **liest nur**. Geschrieben wird erst in `einrichtungAusfuehren`, und das ruft die Oberfläche nur nach der Vorschau.
 *  - **Nie entziehen** – Rechte werden nur ergänzt (`rechteErgaenzenAn`). Was in ChurchTools als entzogen steht, bleibt so und
 *    wird gemeldet.
 *  - **Jeder Schritt wird nachgelesen**, ein 204 zählt nicht. ChurchTools nimmt sogar ein Recht an einer Ablage an, die es
 *    nicht gibt (gemessen 23.12.2026) – darum kommen die Nummern der Ablagen immer aus der frischen Liste.
 *  - **„Nicht prüfbar“ ist nie „fehlt“.** Ein Lesefehler führt nie zu einem Schreibvorgang.
 *  - Ein zweiter Lauf schreibt nichts: Jeder Punkt sieht zuerst nach.
 *
 * Messung: `einrichtung-planung/docs/messung-er2.md`.
 */
import { ctId } from './ctId';
import {
  entzogenText,
  fehlendeRechte,
  GruppenartFehler,
  listeHolen,
  modulRechtVerlangen,
  rechteErgaenzenAn,
  rechteLage,
  rechtTraegerLesen,
  zielSchluessel,
  type CtPort,
  type RechtRoh,
  type RechtZiel,
  type SollRecht,
} from './gruppenart';
import {
  kategorieAusListe,
  kategorienLesen,
  kategorieSicherstellen,
  type KategorieAngabe,
  type KategorieEintrag,
  type ModulPort,
} from './modulDaten';
import { Angehalten, laufPort, OHNE_WARTEN, type Lauf } from './lauf';
import { datenRechteNummernAus, type DatenRechteNummern, type RolleRoh } from './rollenRechte';
import { merkeVersprechen } from './versprechenMerker';

/** Ein Lesevorgang: gelesen (`wert`) oder nicht lesbar (`ok: false` – Recht, Netz, Server, unbekannte Gestalt). */
export type Gelesen<T> = { ok: true; wert: T } | { ok: false };

// ── Das Soll ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Ein Recht am eigenen Modul: am ganzen Modul (`kategorie: null`) oder an einer Ablage (ihr Kürzel). */
export interface RechtSoll {
  recht: keyof DatenRechteNummern;
  kategorie: string | null;
}

/**
 * Ein Recht **außerhalb** der eigenen Erweiterung (ER-3): am Kernmodul (z. B. eine Dienstkategorie planen) oder in der Gruppe
 * der Rolle (`gruppenrecht`, z. B. „Dienste sehen“). Die Nummer liest der Kern je Instanz aus den Definitionen; kennt
 * ChurchTools das Recht nicht, ist nur der Punkt „nicht prüfbar“.
 */
export interface FremdesRecht {
  modul: string;
  schluessel: string;
  /** Wie es in Vorschau, Prüfliste und Meldungen heißt. */
  text: string;
  /** Wofür es gilt (z. B. die Dienstgruppe). Pflicht bei Rechten mit Auswahl: ohne entstünde eine leere Zeile. */
  dataId: number | null;
  /**
   * Statt `dataId`, wenn es die Auswahl vielleicht noch nicht gibt (ein Gruppentyp, den derselbe Lauf anlegt): wird bei jedem
   * Nachsehen frisch gelesen. `null`: gibt es nicht – dann fehlt das Recht, und gesetzt wird nichts.
   */
  auswahl?: { lesen(): Promise<number | null>; fehlt: string };
  /** Steht nur in den Definitionen der Gruppenrechte (`scope=internal`) und geht nur an Rollen, nie an Personen. */
  gruppenrecht?: true;
  /** `dataId` ist eine Stufe: Eine höhere zählt als vorhanden und wird nicht angefasst. */
  stufe?: true;
  /** Gilt in den Untergruppen der Gruppe, nicht in ihr selbst (nur an Rollen). */
  untergruppen?: true;
}

export type JedesRecht = RechtSoll | FremdesRecht;

export const istFremd = (r: JedesRecht): r is FremdesRecht => 'modul' in r;

/** Womit ein Punkt der App selbst nachsehen kann – mit demselben Stand, den der Kern gerade liest. */
export interface Blick {
  ct: Pick<CtPort, 'holen'>;
  /** Die Rechte eines Punkts mit den Nummern dieser Instanz (ohne das, was es noch nicht gibt). */
  nummern(p: RechtePunkt): Promise<SollRecht[]>;
  /** Kommt alles, was der Punkt für Untergruppen will, schon vom Gruppentyp? */
  untenVomTyp(p: RechtePunkt): Promise<boolean>;
}

interface PunktBasis {
  /** Bleibt gleich, solange der Punkt dasselbe meint – darunter merkt sich die App bewusst Weggelassenes. */
  id: string;
  titel: string;
  /** Kurz, was danach geht („darf die App nutzen“) – steht in der Vorschau statt „Rechte kommen dazu“. */
  zweck?: string;
  /** Kommt in der Durchführung nach allem anderen dran, auch nach Eigenem. */
  zuletzt?: true;
  /**
   * Lässt sich der Punkt nicht prüfen, bleibt er für Menschen („Das bleibt für dich“), statt die Einrichtung offen zu halten – für
   * Wege, die ChurchTools jederzeit abschalten kann, und für Ablagen, die nicht jeder sieht, der einrichtet. Bei Eigenem gilt das
   * auch, wenn ChurchTools ihn im Lauf nicht annimmt.
   */
  unklarVonHand?: true;
  /**
   * Was das Einrichten **außerdem** auslöst – steht in der Vorschau offen an der Zeile. Gelesen nur, wenn etwas fehlt; lässt es
   * sich nicht lesen (wirft), ist der ganze Punkt „nicht prüfbar“ und bleibt liegen.
   */
  folgen?(b: Blick, fehlt: readonly JedesRecht[]): Promise<readonly string[]>;
}

/** Eine Ablage (Kategorie im Speicher der Erweiterung), die es geben muss. */
export interface AblagePunkt extends PunktBasis {
  art: 'ablage';
  kategorie: KategorieAngabe;
}

/** Rechte, die an einem Ziel (Status, Rolle in einer Gruppe …) stehen müssen. */
export interface RechtePunkt extends PunktBasis {
  art: 'rechte';
  ziel: RechtZiel;
  /**
   * Nur bei einer Rolle in einer Gruppe (`group_role`), dort Pflicht: die Gruppe. Dieselbe Rolle am **Gruppentyp** kann die
   * Rechte schon tragen – sie wirken, stehen aber nicht in der Liste der Gruppenrolle (gemessen 26.12.2026). Über die Gruppe
   * findet der Kern sie. Fehlt die Angabe, ist ein fehlendes Recht „nicht prüfbar“.
   */
  gruppe?: number;
  rechte: readonly JedesRecht[];
}

/** Etwas, das nur die App selbst kennt (z. B. der gewählte Kalender). `stimmt` liest frisch und wirft bei Lesefehlern. */
export interface EigenerPunkt extends PunktBasis {
  art: 'eigen';
  /** Was der Punkt tut, je Zeile. */
  zeilen: readonly string[];
  /**
   * Die App kann das nur prüfen, nicht einrichten (z. B. eine Eintragung beim Anbieter der Website). Zählt im Gesamtstand
   * mit, wird beim Durchführen aber nie angefasst; „Beheben …“ gibt es dafür nicht.
   */
  vonHand?: true;
  /** Was dasteht, wenn es fehlt – statt „fehlt, das trägst du von Hand ein“. */
  offenText?: string;
  /** Wohin man dafür in ChurchTools muss. */
  link?: { text: string; adresse: string };
  stimmt(): Promise<boolean>;
  /** Braucht es den Punkt gerade gar nicht? Gefragt nur, wenn er nicht stimmt; dann zählt er als eingerichtet. */
  entfaellt?(b: Blick): Promise<boolean>;
  tun(): Promise<void>;
}

const eigenerStimmt = async (p: EigenerPunkt, b: Blick): Promise<boolean> =>
  (await p.stimmt()) || (await p.entfaellt?.(b)) === true;

export type Punkt = AblagePunkt | RechtePunkt | EigenerPunkt;

export const istVonHand = (p: Punkt): boolean => p.art === 'eigen' && p.vonHand === true;

const RECHT_TEXT: Record<keyof DatenRechteNummern, string> = {
  modulSehen: 'Erweiterung sehen',
  kategorieSehen: 'Ablage sehen',
  datenSehen: 'Daten sehen',
  datenAnlegen: 'Daten erstellen',
  datenAendern: 'Daten bearbeiten',
  datenLoeschen: 'Daten löschen',
};

/** Ein Recht in Worten: „Erweiterung sehen“, „Gemeinde-Stream: Zugang – Daten sehen“. */
export function rechtText(r: JedesRecht, ablagen: readonly KategorieAngabe[]): string {
  if (istFremd(r)) return r.text;
  if (r.kategorie === null) return RECHT_TEXT[r.recht];
  const name = ablagen.find((k) => k.kuerzel === r.kategorie)?.name ?? r.kategorie;
  return `${name} – ${RECHT_TEXT[r.recht]}`;
}

/** Was ein Punkt in ChurchTools bewirkt, Zeile für Zeile – für Vorschau und Prüfliste. */
export function punktZeilen(p: Punkt, ablagen: readonly KategorieAngabe[]): string[] {
  if (p.art === 'ablage') return [p.kategorie.beschreibung];
  if (p.art === 'eigen') return [...p.zeilen];
  return p.rechte.map((r) => rechtText(r, ablagen));
}

// ── Was in ChurchTools steht ───────────────────────────────────────────────────────────────────────────────────

/** Die Lage des Moduls: Nummern der Rechte und die Ablagen, die man sieht. */
export interface ModulLage {
  nummern: DatenRechteNummern;
  kategorien: KategorieEintrag[];
  /**
   * Es gibt Ablagen, die man selbst nicht sieht: ChurchTools nennt sie bei den Rechten zur Auswahl, die Liste aber nicht. Dann
   * sehen „fehlt“ und „versteckt“ gleich aus – also ist eine nicht gefundene Ablage „nicht prüfbar“, und es wird keine zweite
   * angelegt. (Mit einem Super-Admin nicht nachstellbar – er sieht jede Ablage, 23.12.2026.) Ablagen, die `fremd` erkennt,
   * zählen nicht: Sie gehören der Erweiterung, aber nicht zu dieser Einrichtung (Anmeldungen: die Nachweise).
   */
  versteckte: boolean;
  /** Die Nummer eines Rechts außerhalb der Erweiterung. Wirft, wenn ChurchTools es nicht kennt oder nicht nennt. */
  fremdeNummer(r: FremdesRecht): Promise<number>;
}

interface Auswahlzeile {
  dataId?: unknown;
  name?: unknown;
}

/** Erkennt am Namen Ablagen, die nicht zu dieser Einrichtung gehören. */
export type FremdeAblage = (name: string) => boolean;

/** Die Ablagen, die ChurchTools bei „Kategorien sehen“ zur Auswahl stellt (ohne „-- Alle --“ und ohne fremde). */
function auswahlIds(definitionen: unknown, authId: number, fremd: FremdeAblage): number[] {
  const module = (definitionen as { modules?: unknown } | null)?.modules;
  if (!Array.isArray(module)) return [];
  for (const m of module as { permissions?: unknown }[]) {
    if (!Array.isArray(m?.permissions)) continue;
    const r = (m.permissions as { authId?: unknown; selections?: unknown }[]).find(
      (x) => ctId(x?.authId) === authId,
    );
    if (r)
      return (Array.isArray(r.selections) ? (r.selections as Auswahlzeile[]) : [])
        .filter((s) => !(typeof s?.name === 'string' && fremd(s.name)))
        .map((s) => ctId(s?.dataId))
        .filter((id): id is number => id !== null && id >= 0);
  }
  return [];
}

/** Liest die Lage frisch. Wirft bei jedem Lesefehler – ohne sie ist nichts prüfbar. */
export async function modulLageLesen(
  ct: Pick<CtPort, 'holen'>,
  p: ModulPort,
  modul: number,
  fremd: FremdeAblage = () => false,
): Promise<ModulLage> {
  const definitionen = await ct.holen<unknown>('/permissions/definitions');
  const nummern = datenRechteNummernAus(definitionen, p.kuerzel() ?? '');
  if (!nummern)
    throw new GruppenartFehler(
      'unlesbar',
      'Die Rechte der Erweiterung ließen sich nicht lesen.',
      'Die Rechte der Erweiterung',
    );
  const kategorien = await kategorienLesen(p, modul);
  const sichtbar = new Set(kategorien.map((k) => k.id));
  const versteckte = auswahlIds(definitionen, nummern.kategorieSehen, fremd).some(
    (id) => !sichtbar.has(id),
  );
  const gruppenrechte = merkeVersprechen<unknown>();
  const fremdeNummer = async (r: FremdesRecht) =>
    modulRechtVerlangen(
      r.gruppenrecht
        ? await gruppenrechte.hole('', () => ct.holen('/permissions/definitions?scope=internal'))
        : definitionen,
      r.modul,
      r.schluessel,
      r.text,
    ).authId;
  return { nummern, kategorien, versteckte, fremdeNummer };
}

/** Die Rechte eines Punkts mit Nummern. `ohneAblage`: Rechte an Ablagen, die es (noch) nicht gibt. */
async function sollMitNummern(
  p: RechtePunkt,
  lage: Pick<ModulLage, 'nummern' | 'fremdeNummer'>,
  kategorien: readonly KategorieEintrag[],
): Promise<{
  soll: (SollRecht & { quelle: JedesRecht })[];
  ohneAblage: JedesRecht[];
  /** Rechte, deren Auswahl es in ChurchTools noch nicht gibt. */
  ohneAuswahl: FremdesRecht[];
}> {
  const soll: (SollRecht & { quelle: JedesRecht })[] = [];
  const ohneAblage: JedesRecht[] = [];
  const ohneAuswahl: FremdesRecht[] = [];
  for (const r of p.rechte) {
    if (istFremd(r)) {
      const dataId = r.auswahl ? await r.auswahl.lesen() : r.dataId;
      if (r.auswahl && dataId === null) ohneAuswahl.push(r);
      else
        soll.push({
          authId: await lage.fremdeNummer(r),
          dataId,
          name: r.text,
          stufe: r.stufe,
          untergruppen: r.untergruppen,
          quelle: r,
        });
      continue;
    }
    const dataId = r.kategorie === null ? null : kategorieAusListe(kategorien, r.kategorie);
    if (r.kategorie !== null && dataId === null) ohneAblage.push(r);
    else soll.push({ authId: lage.nummern[r.recht], dataId, name: RECHT_TEXT[r.recht], quelle: r });
  }
  return { soll, ohneAblage, ohneAuswahl };
}

// ── Prüfen ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type PunktStand =
  | { art: 'ok' }
  /**
   * `rechte`: welche genau fehlen (nur bei Rechte-Punkten). `entzogen`: welche in ChurchTools bewusst entzogen sind – die
   * fehlen auch, aber die App setzt sie nicht. `folgen`: was das Einrichten außerdem auslöst.
   */
  | {
      art: 'fehlt';
      rechte: readonly JedesRecht[];
      entzogen?: readonly JedesRecht[];
      folgen?: readonly string[];
    }
  /** `versteckt`: Es gibt Ablagen der Erweiterung, die man nicht sehen darf – erneut prüfen hilft da nicht. */
  | { art: 'nichtPruefbar'; versteckt?: true }
  /** Fehlt, wurde aber bewusst abgewählt – zählt nicht als offen. */
  | { art: 'weggelassen'; folgen?: readonly string[] };

export interface Befund {
  punkt: Punkt;
  stand: PunktStand;
}

/** Was an diesem Punkt in ChurchTools bewusst entzogen ist. */
export const entzogenBei = (b: Befund): readonly JedesRecht[] =>
  b.stand.art === 'fehlt' ? (b.stand.entzogen ?? []) : [];

/** Der Satz dazu. */
export const entzogenSatz = (b: Befund, ablagen: readonly KategorieAngabe[]): string => {
  const e = entzogenBei(b);
  return entzogenText(e.map((r) => `„${rechtText(r, ablagen)}“`).join(', '), e.length);
};

/** Fehlt etwas, das die App ergänzen kann? Nicht bei Punkten von Hand und nicht, wenn nur Entzogenes fehlt. */
export const istBehebbar = (b: Befund): boolean =>
  b.stand.art === 'fehlt' &&
  !istVonHand(b.punkt) &&
  (b.stand.rechte.length > 0 || entzogenBei(b).length === 0);

/** Was die App nicht (oder gerade nicht) selbst tun kann und darum einem Menschen sagt, ohne deswegen offen zu bleiben. */
export const bleibtFuerMenschen = (b: Befund): boolean =>
  b.stand.art !== 'ok' &&
  (istVonHand(b.punkt) || (b.punkt.unklarVonHand === true && b.stand.art === 'nichtPruefbar'));

/** Die Rolle des Gruppentyps, die zu einer Rolle in einer Gruppe gehört. Wirft, wenn sie sich nicht finden lässt. */
async function typRolleLesen(ct: Pick<CtPort, 'holen'>, p: RechtePunkt): Promise<number> {
  const rollen =
    p.gruppe === undefined
      ? []
      : await listeHolen<RolleRoh>(ct, `/groups/${p.gruppe}/roles`, p.titel);
  const id = ctId(rollen.find((r) => ctId(r.id) === p.ziel.id)?.groupTypeRoleId);
  if (id === null)
    throw new GruppenartFehler(
      'unlesbar',
      `${p.titel}: Die Rolle ließ sich in ChurchTools nicht finden.`,
      p.titel,
    );
  return id;
}

/** Wie viele Ebenen von Untergruppen der Gruppentyp einer Typ-Rolle mit seinen Rechten erreicht. Wirft, wenn es sich nicht lesen lässt. */
async function typTiefeLesen(
  ct: Pick<CtPort, 'holen'>,
  typRolle: number,
  was: string,
): Promise<number> {
  const rollen = await listeHolen<{ id?: unknown; groupTypeId?: unknown }>(ct, '/group/roles', was);
  const typ = ctId(rollen.find((r) => ctId(r.id) === typRolle)?.groupTypeId);
  const typen = await listeHolen<{ id?: unknown; permissionDepth?: unknown }>(
    ct,
    '/group/grouptypes',
    was,
  );
  const tiefe = typ === null ? null : ctId(typen.find((t) => ctId(t.id) === typ)?.permissionDepth);
  if (tiefe === null)
    throw new GruppenartFehler(
      'unlesbar',
      `${was}: Wie weit die Rechte des Gruppentyps reichen, ließ sich nicht lesen.`,
      was,
    );
  return tiefe;
}

/**
 * Was auch der Gruppentyp nicht gibt. Seine Rechte für Untergruppen zählen nur, wenn er sie wenigstens eine Ebene weit weitergibt –
 * sonst stehen sie da und wirken nicht (gemessen 29.12.2026).
 */
async function fehltAmTyp<S extends SollRecht>(
  ct: Pick<CtPort, 'holen'>,
  p: RechtePunkt,
  soll: readonly S[],
): Promise<S[]> {
  const typRolle = await typRolleLesen(ct, p);
  const zeilen = await listeHolen<RechtRoh>(
    ct,
    `/permissions/group_type_role/${typRolle}`,
    p.titel,
  );
  const fehlt = fehlendeRechte(zeilen, soll);
  const nurUnten = soll.filter((s) => s.untergruppen && !fehlt.includes(s));
  if (nurUnten.length === 0 || (await typTiefeLesen(ct, typRolle, p.titel)) >= 1) return fehlt;
  return soll.filter((s) => fehlt.includes(s) || nurUnten.includes(s));
}

/**
 * **Was am Ziel eines Punkts wirklich fehlt** – die eine Rechnung für Prüfen und Durchführen. Bei einer Rolle in einer Gruppe
 * zählt auch, was an derselben Rolle des Gruppentyps steht. Gelesen wird die nur, wenn an der Gruppenrolle etwas fehlt; jeder
 * Lesefehler wirft (nie „fehlt“). `entzogen`: steht an der Gruppenrolle als entzogen – das bleibt, auch wenn der Typ es gibt.
 */
async function offeneRechte<S extends SollRecht>(
  ct: Pick<CtPort, 'holen'>,
  p: RechtePunkt,
  soll: readonly S[],
): Promise<{ fehlt: S[]; entzogen: S[] }> {
  const lage = rechteLage(
    await listeHolen<RechtRoh>(ct, `/permissions/${p.ziel.art}/${p.ziel.id}`, p.titel),
    soll,
  );
  if (lage.fehlt.length === 0 || p.ziel.art !== 'group_role') return lage;
  return { ...lage, fehlt: await fehltAmTyp(ct, p, lage.fehlt) };
}

const blickAuf = (
  ct: Pick<CtPort, 'holen'>,
  lage: Pick<ModulLage, 'nummern' | 'fremdeNummer' | 'kategorien'>,
): Blick => {
  const nummern = async (p: RechtePunkt) => (await sollMitNummern(p, lage, lage.kategorien)).soll;
  return {
    ct,
    nummern,
    untenVomTyp: async (p) => {
      const unten = (await nummern(p)).filter((s) => s.untergruppen);
      return unten.length === 0 || (await fehltAmTyp(ct, p, unten)).length === 0;
    },
  };
};

async function punktPruefen(
  ct: Pick<CtPort, 'holen'>,
  lage: ModulLage,
  p: Punkt,
): Promise<PunktStand> {
  const stand = await standLesen(ct, lage, p);
  if (!p.folgen || stand.art !== 'fehlt' || !istBehebbar({ punkt: p, stand })) return stand;
  const folgen = await p.folgen(blickAuf(ct, lage), stand.rechte);
  return folgen.length ? { ...stand, folgen } : stand;
}

async function standLesen(
  ct: Pick<CtPort, 'holen'>,
  lage: ModulLage,
  p: Punkt,
): Promise<PunktStand> {
  if (p.art === 'eigen')
    return (await eigenerStimmt(p, blickAuf(ct, lage)))
      ? { art: 'ok' }
      : { art: 'fehlt', rechte: [] };
  if (p.art === 'ablage') {
    if (kategorieAusListe(lage.kategorien, p.kategorie.kuerzel) !== null) return { art: 'ok' };
    return lage.versteckte
      ? { art: 'nichtPruefbar', versteckt: true }
      : { art: 'fehlt', rechte: [] };
  }
  const { soll, ohneAblage, ohneAuswahl } = await sollMitNummern(p, lage, lage.kategorien);
  const offen = await offeneRechte(ct, p, soll);
  const fehlen = [...offen.fehlt.map((r) => r.quelle), ...ohneAuswahl];
  const entzogen = offen.entzogen.map((r) => r.quelle);
  // Was nachweislich fehlt, wird gemeldet – auch wenn eine andere Ablage nicht zu sehen ist.
  if (fehlen.length + entzogen.length === 0 && ohneAblage.length > 0 && lage.versteckte)
    return { art: 'nichtPruefbar', versteckt: true };
  const alle = lage.versteckte ? fehlen : [...fehlen, ...ohneAblage];
  if (entzogen.length) return { art: 'fehlt', rechte: alle, entzogen };
  return alle.length ? { art: 'fehlt', rechte: alle } : { art: 'ok' };
}

/**
 * **Alle Punkte prüfen – nur lesend, einer nach dem anderen** (wenig Last). Lässt sich die Lage des Moduls nicht lesen, wirft
 * sie (dann ist gar nichts prüfbar); scheitert ein einzelner Punkt, ist nur der „nicht prüfbar“.
 *
 * `weggelassen`: Punkte (`id`), die jemand in der Vorschau bewusst abgewählt hat. `lauf`: wartet bei einer Bremse, statt alle
 * übrigen Punkte „nicht prüfbar“ zu nennen.
 */
export async function einrichtungPruefen(
  ct: CtPort,
  p: ModulPort,
  modul: number,
  punkte: readonly Punkt[],
  weggelassen: readonly string[] = [],
  fremd?: FremdeAblage,
  lauf: Lauf = OHNE_WARTEN,
): Promise<Befund[]> {
  const lage = await lauf.lesen(() => modulLageLesen(ct, p, modul, fremd));
  const lesen = laufPort(ct, () => lauf.pruefeHalt());
  const befunde: Befund[] = [];
  for (const punkt of punkte) {
    lauf.fortschritt(befunde.length, punkte.length);
    let stand: PunktStand;
    try {
      stand = await lauf.lesen(() => punktPruefen(lesen, lage, punkt));
    } catch (e) {
      // Angehalten ist kein Befund.
      if (e instanceof Angehalten) throw e;
      stand = { art: 'nichtPruefbar' };
    }
    if (stand.art === 'fehlt' && istBehebbar({ punkt, stand }) && weggelassen.includes(punkt.id))
      stand = stand.folgen ? { art: 'weggelassen', folgen: stand.folgen } : { art: 'weggelassen' };
    befunde.push({ punkt, stand });
  }
  return befunde;
}

/**
 * Was nach einem Lauf als weggelassen gemerkt bleibt: das jetzt Abgewählte und früher Weggelassenes, das jetzt nicht
 * eingerichtet wird. Was es nicht mehr gibt (`bekannt`), fällt heraus – außer die Punkte ließen sich nicht lesen (`null`).
 */
export function weggelassenNach(
  frueher: readonly string[],
  abgewaehlt: readonly string[],
  eingerichtet: readonly string[],
  bekannt: readonly string[] | null,
): string[] {
  const bleibt = frueher.filter(
    (id) => !eingerichtet.includes(id) && (bekannt === null || bekannt.includes(id)),
  );
  return [...new Set([...bleibt, ...abgewaehlt])];
}

/** Das Etikett über der Prüfliste. Was nachweislich fehlt, geht vor „nicht prüfbar“. */
export function gesamtStand(
  befunde: readonly Befund[],
): { art: 'ok' } | { art: 'offen'; zahl: number } | { art: 'nichtPruefbar' } {
  const zahl = befunde.filter((b) => b.stand.art === 'fehlt').length;
  if (zahl > 0) return { art: 'offen', zahl };
  return befunde.some((b) => b.stand.art === 'nichtPruefbar')
    ? { art: 'nichtPruefbar' }
    : { art: 'ok' };
}

/**
 * **Wer die Erweiterung außerdem sehen darf** – Status und Rollen mit „Erweiterung sehen“, die in keinem Punkt vorkommen. Nur
 * ein Hinweis, kein Urteil: Die Übersicht von ChurchTools nennt keine Standardrechte, keine öffentlichen Rechte und keine
 * Super-Admins. Einzelne Personen fehlen hier mit Absicht (wer eine Erweiterung anlegt, bekommt das Recht von selbst).
 */
export async function weitereTraeger(
  ct: CtPort,
  modulSehen: number,
  punkte: readonly Punkt[],
): Promise<RechtZiel[]> {
  const gewollt = new Set(
    punkte.flatMap((p) => (p.art === 'rechte' ? [zielSchluessel(p.ziel)] : [])),
  );
  return (await rechtTraegerLesen(ct, modulSehen)).filter(
    (z) => z.art !== 'person' && !gewollt.has(zielSchluessel(z)),
  );
}

// ── Durchführen ────────────────────────────────────────────────────────────────────────────────────────────────

/** Die Reihenfolge der Durchführung: erst Ablagen, dann Rechte, dann Eigenes, dann `zuletzt` – sonst die der App. */
export function inReihenfolge(punkte: readonly Punkt[]): Punkt[] {
  const rang = (p: Punkt) => (p.zuletzt ? 3 : { ablage: 0, rechte: 1, eigen: 2 }[p.art]);
  return [...punkte].sort((a, b) => rang(a) - rang(b));
}

/**
 * Eine Ablage suchen oder anlegen. Steht sie danach nicht da, ist das „nicht übernommen“ und keine Störung: ChurchTools hat
 * geantwortet, Warten hilft nicht.
 */
async function ablageAnlegen(
  p: ModulPort,
  modul: number,
  k: KategorieAngabe,
  verweigert: string,
): Promise<void> {
  const was = `die Ablage „${k.name}“`;
  await kategorieSicherstellen(
    {
      ...p,
      fehler: () =>
        new GruppenartFehler(
          'nichtUebernommen',
          `ChurchTools hat ${was} nicht übernommen. Bitte noch einmal versuchen.`,
          was,
        ),
    },
    modul,
    k,
    verweigert,
  );
}

/** Einen Punkt mit Rechten oder etwas Eigenem einrichten: erst nachsehen, dann ergänzen, dann nachlesen. */
async function punktEinrichten(
  ct: ReturnType<typeof laufPort>,
  lage: ModulLage,
  kategorien: readonly KategorieEintrag[],
  punkt: RechtePunkt | EigenerPunkt,
): Promise<void> {
  if (punkt.art === 'rechte') {
    const { soll, ohneAblage, ohneAuswahl } = await sollMitNummern(punkt, lage, kategorien);
    if (ohneAblage.length > 0)
      throw new GruppenartFehler(
        'anders',
        `${punkt.titel}: Die Ablage dazu ist in ChurchTools nicht zu finden. Es wurden keine Rechte gesetzt.`,
        '',
      );
    if (ohneAuswahl.length > 0)
      throw new GruppenartFehler(
        'anders',
        `${punkt.titel}: ${ohneAuswahl[0].auswahl?.fehlt ?? ''} Es wurden keine Rechte gesetzt.`,
        '',
      );
    // Was schon am Gruppentyp steht, wird nicht noch einmal gesetzt – sonst täte der Lauf mehr, als die Vorschau zeigt.
    // Entzogenes bleibt, wie es ist: Die Vorschau hat es gesagt, der Lauf geht weiter.
    const { fehlt } = await offeneRechte(ct, punkt, soll);
    if (fehlt.length > 0) await rechteErgaenzenAn(ct, punkt.ziel, fehlt, `(${punkt.titel})`);
    return;
  }
  const blick = blickAuf(ct, { ...lage, kategorien: [...kategorien] });
  if (!(await eigenerStimmt(punkt, blick))) {
    try {
      await punkt.tun();
    } finally {
      // Die App schreibt an diesem Anschluss vorbei – das Gemerkte gilt danach nicht mehr.
      ct.vergiss();
    }
    if (!(await eigenerStimmt(punkt, blick)))
      throw new GruppenartFehler(
        'nichtUebernommen',
        `ChurchTools hat „${punkt.titel}“ nicht übernommen. Bitte noch einmal versuchen.`,
        punkt.titel,
      );
  }
}

/**
 * **Die gewählten Punkte einrichten** – nacheinander, jeder nachgelesen. Bricht beim ersten Fehler ab und wirft ihn; nichts wird
 * zurückgenommen. Nur ein Punkt `unklarVonHand` bleibt dann liegen (ohne `onFertig`). Erneut aufrufen ist gefahrlos: Was schon stimmt, wird nicht noch einmal geschrieben.
 *
 * `nachAblagen` läuft, sobald alle Ablagen da sind, und vor den Rechten: Dort merkt sich die App die Auswahl, damit nach einem
 * Abbruch „Weiter einrichten“ geht.
 *
 * `lauf`: Bremst ChurchTools oder antwortet es kurz nicht, wird der **ganze Punkt** nach einer Pause wiederholt – er liest dann alles
 * frisch und ergänzt nur, was noch fehlt; eine Ablage wird erst gesucht.
 */
export async function einrichtungAusfuehren(
  roh: CtPort,
  p: ModulPort,
  modul: number,
  punkte: readonly Punkt[],
  a: {
    /** Meldung, wenn ChurchTools das Anlegen einer Ablage ablehnt. */
    verweigert: string;
    nachAblagen?: () => Promise<void>;
    onFertig?: (id: string) => void;
    fremd?: FremdeAblage;
    lauf?: Lauf;
  },
): Promise<void> {
  const lauf = a.lauf ?? OHNE_WARTEN;
  const ct = laufPort(roh, () => lauf.pruefeHalt());
  /** Jeder Versuch beginnt ohne Gemerktes, wenn der vorige scheiterte. */
  const versuchen = (tun: () => Promise<void>) =>
    lauf.schritt(async () => {
      try {
        await tun();
      } catch (e) {
        ct.vergiss();
        throw e;
      }
    });
  const lage = await lauf.lesen(() => modulLageLesen(ct, p, modul, a.fremd));
  const folge = inReihenfolge(punkte).filter((x) => !istVonHand(x));
  for (const punkt of folge) {
    if (punkt.art !== 'ablage') continue;
    if (kategorieAusListe(lage.kategorien, punkt.kategorie.kuerzel) === null) {
      if (lage.versteckte)
        throw new GruppenartFehler(
          'anders',
          `Ob es ${punkt.titel} schon gibt, lässt sich nicht prüfen: ChurchTools zeigt dir nicht alle Ablagen dieser Erweiterung. Bitte jemanden mit allen Rechten, die Einrichtung zu öffnen.`,
          '',
        );
      await versuchen(() => ablageAnlegen(p, modul, punkt.kategorie, a.verweigert));
    }
    a.onFertig?.(punkt.id);
  }
  if (a.nachAblagen) await versuchen(a.nachAblagen);
  const kategorien = await lauf.lesen(() => kategorienLesen(p, modul));
  for (const punkt of folge) {
    if (punkt.art === 'ablage') continue;
    try {
      await versuchen(() => punktEinrichten(ct, lage, kategorien, punkt));
    } catch (e) {
      // ChurchTools nimmt es auf diesem Weg nicht an: Das bleibt für Menschen, der Rest läuft weiter. Störungen halten an.
      if (punkt.art === 'eigen' && punkt.unklarVonHand && e instanceof GruppenartFehler) continue;
      throw e;
    }
    a.onFertig?.(punkt.id);
  }
}

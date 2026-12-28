/**
 * **Die Grundeinrichtung der Anmeldungen in ChurchTools** (ER-6a): laden, was der Assistent und die Prüfliste brauchen, die
 * Auswahl speichern und durchführen. Die Regeln stehen in `@shared/ct/einrichtung` und
 * `@shared/anmeldung/einrichtungSoll`; hier ist nur der Anschluss. Vorbild: `gebetsabend/src/einrichtungDaten.ts`.
 *
 * Geschrieben wird nur in `einrichten` – nach der Vorschau. Nichts davon läuft beim Öffnen.
 */
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { ctPortMit } from '@ui/ct/ctPort';
import { angemeldeteId } from '@ui/ct/ich';
import { modulId, modulPort, versionPort } from '@ui/ct/modulPort';
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  weggelassenNach,
  type Befund,
  type EigenerPunkt,
  type Punkt,
} from '@shared/ct/einrichtung';
import {
  GruppenartFehler,
  gruppenartAnlegen,
  gruppenartSuchen,
  rechtTraegerAus,
  type RechtZiel,
} from '@shared/ct/gruppenart';
import { istDauerhaftLeer, kategorieAusListe, kategorienLesen } from '@shared/ct/modulDaten';
import { modulRechteAus } from '@shared/ct/modulRechte';
import {
  darfVerwalten,
  datenRechteNummernAus,
  gruppenRollenAus,
  rollenLesen,
} from '@shared/ct/rollenRechte';
import { OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { dokumentLesen, dokumentSpeichern, type SpeicherGrund } from '@shared/ct/versionierterWert';
import {
  ANMELDUNG_ART,
  AUSWAHL_DOKUMENT,
  EINRICHTUNG_KATEGORIEN,
  GRUPPENART_PUNKT,
  TRAEGER_PUNKT,
  VORGABEN_PUNKT,
  auswahlAus,
  fremdeAblage,
  gruppenAusSummary,
  punkteAus,
  vorschlag,
  type Auswahl,
  type EinrichtungsLage,
  type GruppenWahl,
} from '@shared/anmeldung/einrichtungSoll';
import { EINSTELLUNGEN_KATEGORIE } from '@shared/anmeldung/einstellungenKategorie';
import { istAnmeldungArt } from '@shared/anmeldung/uebersicht';
import {
  stammName,
  vorgabenText,
  vorgabenVollstaendig,
  type NeuePersonVorgaben,
  type Stammdaten,
} from '@shared/anmeldung/vorbereiten';
import { stammdaten } from './einrichten';
import {
  gemeindeVorgaben,
  gemeindeWert,
  pruefeFormularSeite,
  vorgabenSpeichern,
  type SeitenPruefung,
} from './gemeinde';
import { gemerkt, gemerktVergessen } from './gemerkt';

const WER = 'Die Erweiterung „Anmeldungen“';
const ct = () =>
  ctPortMit('Dir fehlt in ChurchTools das Recht dafür („Berechtigungen verwalten“).');
const ANLEGEN_VERWEIGERT =
  'Ablagen anlegen darf in ChurchTools nur, wer bei der Erweiterung „Anmeldungen“ das Recht „Kategorien erstellen“ hat.';
const SPEICHERN_VERWEIGERT = `Dir fehlt in ChurchTools das Recht, in „${EINSTELLUNGEN_KATEGORIE.name}“ zu speichern (Daten erstellen und bearbeiten).`;

export interface Eintrag {
  id: number;
  name: string;
}

// ── Die Lage: Was gibt es, was darf ich? ───────────────────────────────────────────────────────────────────────

/**
 * Welche Ablagen man sieht und was man einrichten darf. `mitAuswahl`: auch nachsehen, ob eine Einrichtung angefangen ist
 * (nur nötig, solange die Startseite „Erst einrichten“ zeigt). Vorübergehendes wirft.
 */
export async function ladeLage(mitAuswahl: () => Promise<boolean>): Promise<EinrichtungsLage> {
  const [global, kategorien] = await Promise.all([
    gemerkt<Record<string, unknown>>('/permissions/global'),
    modulId(WER)
      .then((m) => kategorienLesen(modulPort, m))
      .catch((e: unknown) => {
        if (istDauerhaftLeer(modulPort, e)) return [];
        throw e;
      }),
  ]);
  const da = (kuerzel: string) => kategorieAusListe(kategorien, kuerzel) !== null;
  const einstellungen = da(EINSTELLUNGEN_KATEGORIE.kuerzel);
  const verwalten = darfVerwalten(global);
  return {
    einstellungen,
    alleAblagen: EINRICHTUNG_KATEGORIEN.every((k) => da(k.kuerzel)),
    darfAnlegen: modulRechteAus(global?.[modulPort.kuerzel() ?? '']).anlegen,
    verwalten,
    angefangen:
      einstellungen && verwalten && (await mitAuswahl())
        ? (await auswahlLesen()).auswahl?.fertig === false
        : false,
  };
}

// ── Die gespeicherte Auswahl ───────────────────────────────────────────────────────────────────────────────────

function speicherFehler(grund: SpeicherGrund): Error {
  switch (grund) {
    case 'abgemeldet':
      return new ApiError(401, 'Du bist nicht mehr bei ChurchTools angemeldet.');
    case 'kein-recht':
      return new ApiError(403, SPEICHERN_VERWEIGERT);
    case 'konflikt':
      return new ApiError(
        409,
        'Jemand anderes hat die Einrichtung gerade geändert. Es wurde nichts überschrieben. Bitte noch einmal versuchen.',
      );
    case 'zu-gross':
      return new ApiError(422, 'Die Auswahl ist zu groß für ChurchTools.');
    case 'nicht-angekommen':
      return new NichtUebernommen('die Auswahl');
    default:
      return new ApiError(503, 'ChurchTools antwortet gerade nicht. Bitte noch einmal versuchen.');
  }
}

/** Die gespeicherte Auswahl, frisch. Ohne Ablage gibt es keine; ein Lesefehler wird geworfen. */
export async function auswahlLesen(): Promise<{
  modul: number;
  kategorie: number | null;
  version: number | null;
  auswahl: Auswahl | null;
}> {
  const modul = await modulId(WER);
  const kategorie = kategorieAusListe(
    await kategorienLesen(modulPort, modul),
    EINSTELLUNGEN_KATEGORIE.kuerzel,
  );
  if (kategorie === null) return { modul, kategorie, version: null, auswahl: null };
  const l = await dokumentLesen<unknown>(versionPort, modul, kategorie, AUSWAHL_DOKUMENT);
  if (!l.ok) throw speicherFehler(l.grund);
  return {
    modul,
    kategorie,
    version: l.daten?.version ?? null,
    auswahl: auswahlAus(l.daten?.inhalt),
  };
}

const gleich = (a: Auswahl | null, b: Auswahl) =>
  a !== null && JSON.stringify(a) === JSON.stringify(auswahlAus(b));

async function ich(): Promise<{ personId: number; name: string }> {
  const w = await ctDaten<{ firstName?: string; lastName?: string }>('/whoami');
  return {
    personId: angemeldeteId(w),
    name: [w.firstName, w.lastName].filter(Boolean).join(' '),
  };
}

async function auswahlSpeichern(auswahl: Auswahl): Promise<void> {
  const stand = await auswahlLesen();
  // Unverändert: nichts schreiben – ein zweiter Durchlauf hinterlässt keine Spur.
  if (gleich(stand.auswahl, auswahl)) return;
  if (stand.kategorie === null)
    throw new GruppenartFehler(
      'anders',
      `Die Ablage „${EINSTELLUNGEN_KATEGORIE.name}“ ist in ChurchTools nicht zu finden. Die Auswahl wurde nicht gespeichert.`,
      '',
    );
  const r = await dokumentSpeichern(
    versionPort,
    stand.modul,
    stand.kategorie,
    AUSWAHL_DOKUMENT,
    auswahl,
    await ich(),
    stand.version,
    SPEICHERN_VERWEIGERT,
  );
  if (!r.ok) throw speicherFehler(r.grund);
}

// ── Wer „Anmeldungen sehen“ heute hat ──────────────────────────────────────────────────────────────────────────

interface Traeger {
  ziele: RechtZiel[];
  /** Zu welcher Gruppe die Gruppenrollen gehören. */
  gruppen: GruppenWahl[];
}

/** Frisch gelesen; wirft, wenn es sich nicht lesen lässt – das ist nie „niemand“. */
async function traegerLesen(): Promise<Traeger> {
  const nummern = datenRechteNummernAus(
    await ct().holen<unknown>('/permissions/definitions'),
    modulPort.kuerzel() ?? '',
  );
  const summary =
    nummern &&
    (await ct().holen<unknown>(
      `/permissions/global/auths/${nummern.modulSehen}/assignment-summary`,
    ));
  const ziele = rechtTraegerAus(summary);
  if (!ziele)
    throw new GruppenartFehler('unlesbar', 'Wer das Recht hat, ließ sich nicht lesen.', '');
  return { ziele, gruppen: gruppenAusSummary(summary) };
}

/** Abgemeldet bleibt abgemeldet; alles andere heißt „nicht lesbar“. */
async function traegerOderNull(): Promise<Traeger | null> {
  try {
    return await traegerLesen();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw e;
    return null;
  }
}

/** Steht in der Liste, wenn sich die heutigen Träger nicht lesen ließen – immer „nicht prüfbar“. */
const traegerUnlesbar: EigenerPunkt = {
  art: 'eigen',
  id: TRAEGER_PUNKT,
  titel: 'Wer die Anmeldungen heute schon sieht',
  zeilen: ['Alle mit „Anmeldungen sehen“ brauchen auch die Rechte an den Ablagen.'],
  stimmt: async () => {
    await traegerLesen();
    throw new GruppenartFehler('unlesbar', 'Bitte erneut prüfen.', '');
  },
  tun: () => Promise.resolve(),
};

// ── Namen ──────────────────────────────────────────────────────────────────────────────────────────────────────

export async function ladeGruppen(): Promise<Eintrag[]> {
  const [roh, arten] = await Promise.all([
    ctAlleSeiten<{ id?: unknown; name?: unknown; information?: { groupTypeId?: unknown } }>(
      '/groups?group_status_ids[]=1',
    ),
    gemerkt<Eintrag[]>('/group/grouptypes'),
  ]);
  // Veranstaltungen sind selbst Gruppen – als Team stehen sie nicht zur Wahl.
  const anmeldung = arten.find((a) => istAnmeldungArt(a.name))?.id;
  return roh
    .flatMap((g) =>
      typeof g.id === 'number' &&
      typeof g.name === 'string' &&
      (anmeldung === undefined || g.information?.groupTypeId !== anmeldung)
        ? [{ id: g.id, name: g.name }]
        : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Die Rollen einer Gruppe. Gibt es sie nicht mehr (oder nicht für einen selbst), ist die Liste leer; Aussetzer werfen. */
export async function ladeRollen(gruppe: number): Promise<Eintrag[]> {
  try {
    return gruppenRollenAus(await rollenLesen(modulPort, gruppe));
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return [];
    throw e;
  }
}

/** Rollen je Gruppe. */
export type RollenJe = Record<number, Eintrag[]>;

export async function ladeRollenJe(gruppen: readonly number[]): Promise<RollenJe> {
  const je: RollenJe = {};
  for (const g of new Set(gruppen)) je[g] = await ladeRollen(g);
  return je;
}

export interface NamenQuelle {
  status: Eintrag[];
  gruppen: Eintrag[];
  rollen: RollenJe;
  /** Gruppenart-Rollen: „„Leiter“ in jeder Gruppe der Art „Nachweis““. */
  artRollen: Eintrag[];
  personen: Eintrag[];
  /** Welche Gruppenrolle zu welcher Gruppe gehört. */
  gruppeJeRolle: GruppenWahl[];
}

/** Wie ein Ziel heißt. Was ChurchTools nicht (mehr) nennt, behält seine Nummer. */
export function zielName(q: NamenQuelle, z: RechtZiel, auswahl: readonly GruppenWahl[]): string {
  const von = (l: readonly Eintrag[]) => l.find((x) => x.id === z.id)?.name;
  if (z.art === 'status') return `Status „${von(q.status) ?? z.id}“`;
  if (z.art === 'person') return von(q.personen) ?? `Person ${z.id}`;
  if (z.art === 'group_type_role') return von(q.artRollen) ?? `Gruppentyp-Rolle ${z.id}`;
  const g = [...auswahl, ...q.gruppeJeRolle].find((x) => x.rollen.includes(z.id))?.id;
  const rolle = g === undefined ? undefined : von(q.rollen[g] ?? []);
  const gruppe = q.gruppen.find((x) => x.id === g)?.name;
  return `„${rolle ?? `Rolle ${z.id}`}“ in „${gruppe ?? (g === undefined ? 'einer Gruppe' : `Gruppe ${g}`)}“`;
}

/** Namen sind Beiwerk: Lassen sie sich nicht lesen, steht die Nummer da. */
const oderLeer = <T>(p: Promise<T[]>): Promise<T[]> => p.catch(() => []);

async function ladeArtRollen(traeger: readonly RechtZiel[]): Promise<Eintrag[]> {
  if (!traeger.some((z) => z.art === 'group_type_role')) return [];
  const [rollen, arten] = await Promise.all([
    gemerkt<{ id: number; name?: string; nameTranslated?: string; groupTypeId?: number }[]>(
      '/group/roles',
    ),
    gemerkt<{ id: number; name: string; nameTranslated?: string }[]>('/group/grouptypes'),
  ]);
  return rollen.map((r) => {
    const art = arten.find((a) => a.id === r.groupTypeId);
    return {
      id: r.id,
      name: `„${r.nameTranslated || r.name || `Rolle ${r.id}`}“ in jeder Gruppe vom Typ „${art?.nameTranslated || art?.name || r.groupTypeId}“`,
    };
  });
}

async function ladePersonen(traeger: readonly RechtZiel[]): Promise<Eintrag[]> {
  const ids = traeger.filter((z) => z.art === 'person').map((z) => z.id);
  if (!ids.length) return [];
  const roh = await ctAlleSeiten<{ id: number; firstName?: string; lastName?: string }>(
    `/persons?${ids.map((id) => `ids[]=${id}`).join('&')}`,
  );
  return roh.flatMap((p) => {
    const name = [p.firstName, p.lastName].filter(Boolean).join(' ');
    return name ? [{ id: p.id, name }] : [];
  });
}

// ── Eigene Punkte ──────────────────────────────────────────────────────────────────────────────────────────────

const gleicheVorgaben = (a: NeuePersonVorgaben | null | undefined, b: NeuePersonVorgaben) =>
  !!a &&
  a.statusId === b.statusId &&
  a.campusId === b.campusId &&
  a.departmentId === b.departmentId;

/** Status, Standort und Bereich für neue Personen. Unvollständig (`Partial`) kann er nur fehlen, nie „stimmen“. */
export function vorgabenPunkt(wahl: Partial<NeuePersonVorgaben>, s: Stammdaten): EigenerPunkt {
  return {
    art: 'eigen',
    id: VORGABEN_PUNKT,
    titel: 'Angaben für neue Personen',
    zeilen: [
      vorgabenVollstaendig(wahl)
        ? vorgabenText(wahl, s)
        : 'Status, Standort und Bereich sind noch nicht alle gewählt',
    ],
    async stimmt() {
      const wert = await gemeindeWert();
      return vorgabenVollstaendig(wahl) && gleicheVorgaben(wert?.neuePersonen, wahl);
    },
    async tun() {
      if (vorgabenVollstaendig(wahl)) await vorgabenSpeichern(wahl);
    },
  };
}

/** Der Gruppentyp „Anmeldung“. Immer frisch gelesen – die gemerkten Stammdaten wüssten nach dem Anlegen nichts davon. */
export const gruppenartPunkt = (): EigenerPunkt => {
  const p = ctPortMit(
    'ChurchTools erlaubt dir nicht, Gruppentypen anzulegen. Bitte jemanden mit allen Rechten, die Einrichtung zu öffnen, oder leg den Gruppentyp nach der Anleitung von Hand an.',
  );
  return {
    art: 'eigen',
    id: GRUPPENART_PUNKT,
    titel: `Gruppentyp „${ANMELDUNG_ART.name}“`,
    zeilen: [
      'Jede Veranstaltung mit Anmeldung ist in ChurchTools eine Gruppe von diesem Typ',
      'Mit den Rollen Teilnehmer und Leiter, ohne Beiträge',
    ],
    stimmt: async () => (await gruppenartSuchen(p, istAnmeldungArt)).id !== null,
    async tun() {
      try {
        await gruppenartAnlegen(p, ANMELDUNG_ART, istAnmeldungArt);
      } finally {
        gemerktVergessen();
      }
    },
  };
};

const vonHand = (
  id: string,
  titel: string,
  zeile: string,
  stimmt: () => Promise<boolean>,
): EigenerPunkt => ({
  art: 'eigen',
  id: `formular:${id}`,
  titel,
  zeilen: [zeile],
  vonHand: true,
  stimmt,
  tun: () => Promise.resolve(),
});

/** Was am Formular zu prüfen ist – einrichten kann es nur ein Mensch (Webspace, Systemeinstellungen von ChurchTools). */
export function formularPunkte(adresse: string | null): EigenerPunkt[] {
  const eingetragen = vonHand(
    'adresse',
    'Adresse des Formulars',
    adresse ?? 'Eintragen unter „Einstellungen“, eine Seite zurück',
    async () => !!(await gemeindeWert())?.formularAdresse,
  );
  if (!adresse) return [eingetragen];
  let lauf: Promise<SeitenPruefung> | null = null;
  const pruefung = () => (lauf ??= pruefeFormularSeite(adresse));
  const unlesbar = (was: string) => new GruppenartFehler('unlesbar', was, was);
  return [
    eingetragen,
    vonHand(
      'seite',
      'Die Seite antwortet',
      `${adresse} – antwortet sie nicht, ist das Formular dort vielleicht nicht hochgeladen, oder die Seite ist gerade gestört`,
      async () => {
        // Der Browser sagt nur „hat nicht geklappt“ – das kann auch ein Aussetzer sein, also nie „fehlt“.
        if (!(await pruefung()).erreichbar) throw unlesbar('Die Seite');
        return true;
      },
    ),
    vonHand(
      'herkunft',
      'ChurchTools lässt das Formular zu',
      `In den Systemeinstellungen von ChurchTools muss ${new URL(adresse).origin} als erlaubte Herkunft stehen (CORS)`,
      async () => {
        const { erlaubt } = await pruefung();
        if (erlaubt === null) throw unlesbar('Die erlaubten Herkünfte');
        return erlaubt;
      },
    ),
  ];
}

// ── Laden, prüfen, einrichten ──────────────────────────────────────────────────────────────────────────────────

export interface EinrichtungsStand {
  /** Gespeichert, sonst der Vorschlag aus den heutigen Trägern. */
  auswahl: Auswahl;
  gespeichert: boolean;
  /** `null`: ließ sich nicht lesen. */
  traeger: RechtZiel[] | null;
  namen: NamenQuelle;
  stammdaten: Stammdaten;
  vorgaben: Partial<NeuePersonVorgaben>;
  formularAdresse: string | null;
}

export async function ladeStand(): Promise<EinrichtungsStand> {
  const [stamm, gruppen, { auswahl }, traeger, wert] = await Promise.all([
    stammdaten(),
    ladeGruppen(),
    auswahlLesen(),
    traegerOderNull(),
    gemeindeWert(),
  ]);
  const ziele = traeger?.ziele ?? [];
  const wahl = auswahl ?? vorschlag(ziele, traeger?.gruppen ?? []);
  const [rollen, artRollen, personen, vorgaben] = await Promise.all([
    ladeRollenJe([...wahl.gruppen, ...(traeger?.gruppen ?? [])].map((g) => g.id)),
    oderLeer(ladeArtRollen(ziele)),
    oderLeer(ladePersonen(ziele)),
    gemeindeVorgaben(stamm),
  ]);
  return {
    auswahl: wahl,
    gespeichert: auswahl !== null,
    traeger: traeger ? ziele : null,
    namen: {
      status: stamm.status.map((s) => ({ id: s.id, name: stammName(s) })),
      gruppen,
      rollen,
      artRollen,
      personen,
      gruppeJeRolle: traeger?.gruppen ?? [],
    },
    stammdaten: stamm,
    vorgaben,
    formularAdresse: wert?.formularAdresse ?? null,
  };
}

/** Alles, was die App selbst einrichten kann – für Vorschau und Prüfliste dieselbe Liste. */
export function allePunkte(
  s: EinrichtungsStand,
  auswahl: Auswahl,
  vorgaben: Partial<NeuePersonVorgaben>,
  rollen: RollenJe = s.namen.rollen,
): Punkt[] {
  const namen = { ...s.namen, rollen };
  return [
    ...punkteAus(
      auswahl,
      s.traeger ?? [],
      (z) => zielName(namen, z, auswahl.gruppen),
      s.namen.gruppeJeRolle,
    ),
    ...(s.traeger === null ? [traegerUnlesbar] : []),
    // Erst die Vorgaben: Darf jemand keine Gruppentypen anlegen, ist alles andere schon gespeichert.
    vorgabenPunkt(vorgaben, s.stammdaten),
    gruppenartPunkt(),
  ];
}

export const pruefen = async (
  punkte: readonly Punkt[],
  weggelassen: readonly string[],
  lauf: Lauf = OHNE_WARTEN,
): Promise<Befund[]> =>
  einrichtungPruefen(
    ct(),
    modulPort,
    await lauf.lesen(() => modulId(WER)),
    punkte,
    weggelassen,
    fremdeAblage,
    lauf,
  );

/**
 * **Durchführen** – nur, was in der Vorschau gewählt ist. Die Auswahl wird vorher mit `fertig: false` gemerkt (sobald die
 * Ablagen da sind), damit nach einem Abbruch „Weiter einrichten“ geht.
 *
 * `merken: false` („Beheben …“ ohne gespeicherte Auswahl und ohne etwas abzuwählen): Es gibt nichts zu merken – sonst
 * scheiterte das Ergänzen von Rechten bei allen, die in den Einstellungen selbst nicht schreiben dürfen.
 */
export async function einrichten(a: {
  auswahl: Auswahl;
  punkte: readonly Punkt[];
  abgewaehlt: readonly string[];
  /** Alle Punkte der Vorschau; `null`, wenn die heutigen Träger nicht lesbar waren. */
  bekannt: readonly string[] | null;
  merken: boolean;
  vollstaendig: boolean;
  onFertig: (id: string) => void;
  lauf?: Lauf;
}): Promise<void> {
  const lauf = a.lauf ?? OHNE_WARTEN;
  const weggelassen = weggelassenNach(
    a.auswahl.weggelassen,
    a.abgewaehlt,
    a.punkte.map((p) => p.id),
    a.bekannt,
  );
  const mit = (fertig: boolean): Auswahl => ({ ...a.auswahl, weggelassen, fertig });
  const merken =
    (a.merken || a.abgewaehlt.length > 0) &&
    !gleich((await lauf.lesen(auswahlLesen)).auswahl, mit(true));
  await einrichtungAusfuehren(ct(), modulPort, await lauf.lesen(() => modulId(WER)), a.punkte, {
    verweigert: ANLEGEN_VERWEIGERT,
    // Ohne Punkte kann nichts mittendrin abbrechen – dann genügt das Speichern am Ende.
    nachAblagen: merken && a.punkte.length ? () => auswahlSpeichern(mit(false)) : undefined,
    onFertig: a.onFertig,
    fremd: fremdeAblage,
    lauf,
  });
  if (merken) await lauf.schritt(() => auswahlSpeichern(mit(a.vollstaendig)));
}

export interface PruefStand {
  befunde: Befund[];
  /** Es ist noch keine Auswahl gespeichert – geprüft wird, wer die Anmeldungen heute sieht. */
  ohneAuswahl: boolean;
  /** Status, Standort oder Bereich fehlen: „Beheben …“ muss erst danach fragen. */
  vorgabenOffen: boolean;
  /** Noch nie (fertig) eingerichtet: „Beheben …“ muss erst fragen, wer Zugriff bekommt – sonst bekäme ihn niemand. */
  neu: boolean;
}

/** Für die Prüfliste – liest nur, frisch. */
export async function ladePruefung(lauf: Lauf = OHNE_WARTEN): Promise<PruefStand> {
  const s = await lauf.lesen(ladeStand);
  const punkte = [...allePunkte(s, s.auswahl, s.vorgaben), ...formularPunkte(s.formularAdresse)];
  const befunde = await pruefen(punkte, s.auswahl.weggelassen, lauf);
  const ablageFehlt = befunde.some(
    (b) =>
      b.punkt.art === 'ablage' &&
      b.punkt.kategorie.kuerzel === EINSTELLUNGEN_KATEGORIE.kuerzel &&
      b.stand.art === 'fehlt',
  );
  return {
    befunde,
    neu: ablageFehlt || (s.gespeichert && !s.auswahl.fertig),
    ohneAuswahl: !s.gespeichert,
    vorgabenOffen: !vorgabenVollstaendig(s.vorgaben),
  };
}

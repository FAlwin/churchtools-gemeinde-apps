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
import { ladeKalender } from '@ui/ct/kalenderListe';
import { modulId, modulPort, versionPort } from '@ui/ct/modulPort';
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';
import {
  ladePersonen,
  ladeRollenJe,
  oderLeer,
  traegerOderNull,
  traegerUnlesbar,
} from '@ui/einrichtung/traeger';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  weggelassenNach,
  type Befund,
  type EigenerPunkt,
  type FremdeAblage,
  type Punkt,
  type RechtePunkt,
} from '@shared/ct/einrichtung';
import {
  artRollenNamen,
  zielName,
  type Eintrag,
  type NamenQuelle,
  type NamenRoh,
  type RollenJe,
} from '@shared/ct/einrichtungAuswahl';
import {
  GruppenartFehler,
  gruppenartAnlegen,
  gruppenartSuchen,
  type RechtZiel,
} from '@shared/ct/gruppenart';
import {
  istDauerhaftLeer,
  kategorieAusListe,
  kategorienLesen,
  type KategorieAngabe,
} from '@shared/ct/modulDaten';
import { modulRechteAus } from '@shared/ct/modulRechte';
import { darfVerwalten } from '@shared/ct/rollenRechte';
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
  punkteAus,
  vorschlag,
  type Auswahl,
  type EinrichtungsLage,
} from '@shared/anmeldung/einrichtungSoll';
import { WEG_ZUR_ERLAUBTEN_HERKUNFT } from '@shared/anmeldung/erlaubteHerkunft';
import { EINSTELLUNGEN_KATEGORIE } from '@shared/anmeldung/einstellungenKategorie';
import {
  anmeldenPunkte,
  niemandFuerAnmelden,
  speichernPunkt,
  type AnmeldenLage,
  type OffeneVeranstaltung,
} from '@shared/anmeldung/anmeldenSoll';
import {
  istNachweisPunkt,
  nachweisAblagen,
  nachweisPunkte,
  type NachweisLage,
} from '@shared/anmeldung/nachweisSoll';
import type { RechtsLinks } from '@shared/anmeldung/rechtsLinks';
import { teamRollen } from '@shared/anmeldung/teamSoll';
import { istAnmeldungArt } from '@shared/anmeldung/uebersicht';
import {
  stammName,
  vorgabenText,
  vorgabenVollstaendig,
  type NeuePersonVorgaben,
  type Stammdaten,
} from '@shared/anmeldung/vorbereiten';
import { einladungPunkt, kinderAltersgruppe, ladeAnmelden, ladeOffene } from './anmeldenDaten';
import { stammdaten } from './einrichten';
import {
  gemeindeVorgaben,
  gemeindeWert,
  pruefeFormularSeite,
  vorgabenSpeichern,
  type SeitenPruefung,
} from './gemeinde';
import { gemerkt, gemerktVergessen } from './gemerkt';
import { anmeldungTypFrisch, ladeNachweise } from './nachweisDaten';
import { punkteDerTeams, teamStandVergessen } from './teamDaten';

const WER = 'Die Erweiterung „Anmeldungen“';
const ct = () =>
  ctPortMit('Dir fehlt in ChurchTools das Recht dafür („Berechtigungen verwalten“).');
const ANLEGEN_VERWEIGERT =
  'Ablagen anlegen darf in ChurchTools nur, wer bei der Erweiterung „Anmeldungen“ das Recht „Kategorien erstellen“ hat.';
const SPEICHERN_VERWEIGERT = `Dir fehlt in ChurchTools das Recht, in „${EINSTELLUNGEN_KATEGORIE.name}“ zu speichern (Daten erstellen und bearbeiten).`;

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

/** Steht in der Liste, wenn sich die heutigen Träger nicht lesen ließen – immer „nicht prüfbar“. */
const ohneTraeger = traegerUnlesbar(ct, {
  id: TRAEGER_PUNKT,
  titel: 'Wer die Anmeldungen heute schon sieht',
  zeilen: ['Alle mit „Anmeldungen sehen“ brauchen auch die Rechte an den Ablagen.'],
});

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

async function ladeArtRollen(traeger: readonly RechtZiel[]): Promise<Eintrag[]> {
  if (!traeger.some((z) => z.art === 'group_type_role')) return [];
  const [rollen, arten] = await Promise.all([
    gemerkt<(NamenRoh & { groupTypeId?: number })[]>('/group/roles'),
    gemerkt<NamenRoh[]>('/group/grouptypes'),
  ]);
  return artRollenNamen(rollen, arten);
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
      `In ChurchTools muss ${new URL(adresse).origin} als erlaubte Herkunft stehen: ${WEG_ZUR_ERLAUBTEN_HERKUNFT}`,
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
  /** `null`: Die Kalender darf man nicht sehen. */
  kalender: Eintrag[] | null;
  stammdaten: Stammdaten;
  vorgaben: Partial<NeuePersonVorgaben>;
  formularAdresse: string | null;
  /** Gibt es die Erweiterung „Anmelden“, und wer sieht sie? */
  anmelden: AnmeldenLage;
  /** Die festgehaltene Einladungsgruppe – ist eine da, wird sie immer mit geprüft. */
  einladungGruppe: number | null;
  links: RechtsLinks | undefined;
  /** Freigegebene Veranstaltungen, die noch nicht vorbei sind. `null`: ließen sich nicht lesen. */
  offene: OffeneVeranstaltung[] | null;
  nachweise: NachweisLage;
}

/** Die Vertrauenspersonen sehen die Erweiterung spätestens nach dem Lauf – sie zählen gleich mit, sonst fehlte danach wieder etwas. */
const vertrauen = (l: NachweisLage): RechtZiel[] =>
  l.art === 'da' ? [{ art: 'group_type_role', id: l.leiter }] : [];

export async function ladeStand(): Promise<EinrichtungsStand> {
  const [stamm, gruppen, { auswahl }, traeger, wert, kalender, anmelden, offene, nachweise] =
    await Promise.all([
      stammdaten(),
      ladeGruppen(),
      auswahlLesen(),
      traegerOderNull(ct()),
      gemeindeWert(),
      ladeKalender(),
      ladeAnmelden(ct()),
      ladeOffene(),
      ladeNachweise(ct()),
    ]);
  const ziele = traeger?.ziele ?? [];
  const wahl = auswahl ?? vorschlag(ziele, traeger?.gruppen ?? []);
  const [rollen, artRollen, personen, vorgaben] = await Promise.all([
    ladeRollenJe([...wahl.gruppen, ...(traeger?.gruppen ?? []), ...wahl.teams].map((g) => g.id)),
    oderLeer(ladeArtRollen([...ziele, ...vertrauen(nachweise)])),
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
    kalender,
    stammdaten: stamm,
    vorgaben,
    formularAdresse: wert?.formularAdresse ?? null,
    anmelden,
    einladungGruppe: wert?.einladungGruppe ?? null,
    links: wert?.links,
    offene,
    nachweise,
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
  const grund = punkteAus(
    auswahl,
    [...(s.traeger ?? []), ...vertrauen(s.nachweise)],
    (z) => zielName(namen, z, auswahl.gruppen),
    s.namen.gruppeJeRolle,
  );
  return [
    ...grund,
    ...(s.traeger === null ? [ohneTraeger] : []),
    ...punkteDerTeams(auswahl.teams, {
      zielName: (z) => zielName(namen, z, teamRollen(auswahl.teams)),
      gruppen: namen.gruppen,
      kalender: s.kalender,
    }),
    // Erst die Vorgaben: Darf jemand keine Gruppentypen anlegen, ist alles andere schon gespeichert.
    vorgabenPunkt(vorgaben, s.stammdaten),
    gruppenartPunkt(),
    ...anmeldenPunkte(auswahl.anmelden, s.anmelden, (z) => zielName(namen, z, [])),
    ...(auswahl.einladung || s.einladungGruppe !== null ? [einladungPunkt(vorgaben)] : []),
    ...(s.anmelden.art === 'da' ? [kinderAltersgruppe()] : []),
    ...nachweisPunkte(
      s.nachweise,
      grund.filter((p): p is RechtePunkt => p.art === 'rechte'),
      anmeldungTypFrisch,
    ),
  ];
}

/** Wie die Ablagen in Vorschau und Prüfliste heißen. */
export const alleAblagen = (s: Pick<EinrichtungsStand, 'nachweise'>): KategorieAngabe[] => [
  ...EINRICHTUNG_KATEGORIEN,
  ...nachweisAblagen(s.nachweise),
];

/**
 * Ein Durchgang des Kerns. `fremd`: Nur die Ablagen des eigenen Teils zählen als „unsichtbar“ – die Nachweise halten die
 * Grundeinrichtung nicht auf und umgekehrt.
 */
interface Teil {
  punkte: Punkt[];
  fremd: FremdeAblage;
}
const nurNachweise: FremdeAblage = (name) => !fremdeAblage(name);

/** Die Grundeinrichtung, dann die Nachweise; `zuletzt` bleibt auch über die Teile hinweg am Schluss. */
function teile(punkte: readonly Punkt[]): Teil[] {
  const von = (passt: (p: Punkt) => boolean) => punkte.filter(passt);
  return [
    { punkte: von((p) => !istNachweisPunkt(p.id) && !p.zuletzt), fremd: fremdeAblage },
    { punkte: von((p) => istNachweisPunkt(p.id)), fremd: nurNachweise },
    { punkte: von((p) => !istNachweisPunkt(p.id) && !!p.zuletzt), fremd: fremdeAblage },
  ].filter((t) => t.punkte.length > 0);
}

export const pruefen = async (
  punkte: readonly Punkt[],
  weggelassen: readonly string[],
  lauf: Lauf = OHNE_WARTEN,
): Promise<Befund[]> => {
  teamStandVergessen();
  const modul = await lauf.lesen(() => modulId(WER));
  const je = new Map<string, Befund>();
  for (const t of teile(punkte)) {
    const davor = je.size;
    const teilLauf: Lauf = {
      ...lauf,
      fortschritt: (n) => lauf.fortschritt(davor + n, punkte.length),
    };
    for (const b of await einrichtungPruefen(
      ct(),
      modulPort,
      modul,
      t.punkte,
      weggelassen,
      t.fremd,
      teilLauf,
    ))
      je.set(b.punkt.id, b);
  }
  // In der Reihenfolge der Punkte, nicht der Teile.
  return punkte.flatMap((p) => je.get(p.id) ?? []);
};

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
  /** Alle Punkte der Vorschau; `null`, wenn Träger oder Nachweise nicht lesbar waren (dann bleibt Weggelassenes gemerkt). */
  bekannt: readonly string[] | null;
  merken: boolean;
  vollstaendig: boolean;
  onFertig: (id: string) => void;
  lauf?: Lauf;
}): Promise<void> {
  const lauf = a.lauf ?? OHNE_WARTEN;
  teamStandVergessen();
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
  const modul = await lauf.lesen(() => modulId(WER));
  // Ohne Punkte kann nichts mittendrin abbrechen – dann genügt das Speichern am Ende.
  for (const [i, t] of teile(a.punkte).entries())
    await einrichtungAusfuehren(ct(), modulPort, modul, t.punkte, {
      verweigert: ANLEGEN_VERWEIGERT,
      nachAblagen: merken && i === 0 ? () => auswahlSpeichern(mit(false)) : undefined,
      onFertig: a.onFertig,
      fremd: t.fremd,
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
  /** Die Erweiterung „Anmelden“ gibt es in ChurchTools nicht – dann ist dort auch nichts offen. */
  ohneAnmelden: boolean;
  /** „Anmelden“ ist da, aber kein Status ist dafür ausgewählt – kein Mangel, muss aber gesagt werden (E101). */
  anmeldenNiemand: boolean;
  ablagen: KategorieAngabe[];
}

/** Für die Prüfliste – liest nur, frisch. */
export async function ladePruefung(lauf: Lauf = OHNE_WARTEN): Promise<PruefStand> {
  const s = await lauf.lesen(ladeStand);
  const punkte = [
    ...allePunkte(s, s.auswahl, s.vorgaben),
    ...formularPunkte(s.formularAdresse),
    ...(s.formularAdresse ? [speichernPunkt(s.offene, s)] : []),
  ];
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
    ohneAnmelden: s.anmelden.art === 'fehlt',
    anmeldenNiemand: niemandFuerAnmelden(s.auswahl.anmelden, s.anmelden),
    ablagen: alleAblagen(s),
  };
}

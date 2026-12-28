/**
 * **Die geführte Einrichtung der Musik-App in ChurchTools** (ER-5a) – laden, was Assistent und Prüfliste brauchen, die Auswahl
 * speichern und durchführen. Nur in der Erweiterung; die Regeln stehen in `@shared/ct/einrichtung` und `@shared/musik/`, hier
 * ist nur der Anschluss. Vorbild: `gebetsabend/src/einrichtungDaten.ts`.
 *
 * Geschrieben wird nur in `einrichten` und `zugangGeben` – beide ruft die Oberfläche erst nach der Vorschau.
 */
import { ctPortMit } from '@ui/ct/ctPort';
import { NichtUebernommen } from '@ui/ct/fehler';
import { versionPortFuer } from '@ui/ct/modulPort';
import { ladeGruppen, ladeStatus, type Gruppe } from '@ui/einrichtung/laden';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  modulLageLesen,
  weggelassenNach,
  type Befund,
  type EigenerPunkt,
  type Punkt,
} from '@shared/ct/einrichtung';
import { EINSTELLUNGEN_KATEGORIE } from '@shared/ct/einstellungen';
import { GruppenartFehler, rechtTraegerLesen, type RechtZiel } from '@shared/ct/gruppenart';
import { OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { modulRechteAus } from '@shared/ct/modulRechte';
import {
  darfVerwalten,
  datenRechteNummernAus,
  rollenLesen,
  type RolleRoh,
} from '@shared/ct/rollenRechte';
import type { StatusEintrag } from '@shared/ct/status';
import { dokumentLesen, dokumentSpeichern, type SpeicherGrund } from '@shared/ct/versionierterWert';
import { zugangLesen, zugangsPunkt } from '@shared/musik/eigenerZugang';
import {
  AUSWAHL_DOKUMENT,
  auswahlAus,
  punkteAus,
  rollenZurWahl,
  teamRollenAus,
  vorschlag,
  type Auswahl,
  type Namen,
} from '@shared/musik/einrichtungSoll';
import { DEFAULT_SITE_CONFIG, type SiteConfig } from '@shared/types/index';
import { ApiError } from './api';
import { einstellungenLesen, einstellungenSpeichern } from './ctEinstellungen';
import { meinStatus } from './ctLesen';
import { ctDaten } from './ctRuntime';
import { istDauerhaftLeer, kategorieSuchen, modulId, modulPort } from './ctModulDaten';
import { erweiterungsKuerzel } from './modus';

export type { Gruppe } from '@ui/einrichtung/laden';

const NAME = EINSTELLUNGEN_KATEGORIE.name;
const ct = () =>
  ctPortMit('Dir fehlt in ChurchTools das Recht dafür („Berechtigungen verwalten“).');
const versionPort = versionPortFuer(erweiterungsKuerzel);
const ANLEGEN_VERWEIGERT =
  'Ablagen anlegen darf in ChurchTools nur, wer bei der Musik App das Recht „Kategorien erstellen“ hat.';
const SPEICHERN_VERWEIGERT = `Dir fehlt in ChurchTools das Recht, in „${NAME}“ zu speichern.`;

/** Wer einrichtet. Abgemeldet ist ein Fehler, nie „niemand“. */
async function ich(): Promise<{ personId: number; name: string }> {
  const { user } = await meinStatus();
  if (!user) throw new ApiError(401, 'Du bist nicht mehr bei ChurchTools angemeldet.');
  return { personId: user.id, name: `${user.firstName} ${user.lastName}`.trim() };
}

/**
 * Die eigenen Rechte, frisch. Ohne „Berechtigungen verwalten“ antwortet ChurchTools auf Fragen nach fremden Rechten leer – das
 * sähe aus wie „fehlt“. Darum hier Schluss: nicht prüfbar, und es wird nichts geschrieben.
 */
async function eigeneRechte(): Promise<Record<string, unknown>> {
  const global = await ctDaten<Record<string, unknown> | null>('/permissions/global');
  if (!darfVerwalten(global))
    throw new ApiError(
      403,
      'Dafür brauchst du in ChurchTools das Recht „Berechtigungen verwalten“.',
    );
  return global ?? {};
}

// ── Kurz nachsehen (für die Zeile in den Einstellungen) ────────────────────────────────────────────────────────

/**
 * - `offen`: Die Ablage der Einstellungen ist nicht zu sehen oder nicht zu lesen – nicht eingerichtet, oder es fehlt ein Recht.
 * - `angefangen`: Die Einrichtung ist nicht zu Ende.
 * - `ohneAuswahl`: Die App läuft, ist aber von Hand eingerichtet.
 */
export type KurzStand = 'offen' | 'angefangen' | 'ohneAuswahl' | 'fertig';

/** Mit wenigen Anfragen, ohne die Rechte zu prüfen. Vorübergehendes wirft – das ist nie „offen“. */
export async function kurzStand(): Promise<KurzStand> {
  try {
    const kategorie = await kategorieSuchen(await modulId(), EINSTELLUNGEN_KATEGORIE.kuerzel);
    if (kategorie === null) return 'offen';
    const global = await ctDaten<Record<string, unknown> | null>('/permissions/global');
    if (!modulRechteAus(global?.[erweiterungsKuerzel() ?? '']).sehen.includes(kategorie))
      return 'offen';
  } catch (e) {
    if (istDauerhaftLeer(e)) return 'offen';
    throw e;
  }
  const { auswahl } = await auswahlLesen();
  if (!auswahl) return 'ohneAuswahl';
  return auswahl.fertig ? 'fertig' : 'angefangen';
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

/** Frisch gelesen. Ohne Ablage gibt es keine; ein Lesefehler wird geworfen. */
async function auswahlLesen() {
  const modul = await modulId();
  const kategorie = await kategorieSuchen(modul, EINSTELLUNGEN_KATEGORIE.kuerzel);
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

const ablageFehlt = () =>
  new GruppenartFehler(
    'anders',
    `Die Ablage „${NAME}“ ist in ChurchTools nicht zu finden. Es wurde nichts gespeichert.`,
    '',
  );

const gleich = (a: Auswahl | null, b: Auswahl) =>
  a !== null && JSON.stringify(a) === JSON.stringify(auswahlAus(b));

async function auswahlSpeichern(auswahl: Auswahl): Promise<void> {
  const stand = await auswahlLesen();
  // Unverändert: nichts schreiben – ein zweiter Durchlauf hinterlässt keine Spur.
  if (gleich(stand.auswahl, auswahl)) return;
  if (stand.kategorie === null) throw ablageFehlt();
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

// ── Die Team-Gruppen ───────────────────────────────────────────────────────────────────────────────────────────

/** Gewählte Gruppen mit ihren Rollen (`groupTypeRoleId`) – dieselben Felder wie unter Verwaltung, Anmerkungen. */
export interface TeamWahl {
  gruppe: number;
  rollen: number[];
}

type TeamFelder = Pick<SiteConfig, 'musicianGroupIds' | 'noteRoles'>;

export const teamFelder = (team: readonly TeamWahl[]): TeamFelder => ({
  musicianGroupIds: team.map((t) => t.gruppe),
  noteRoles: team
    .filter((t) => t.rollen.length > 0)
    .map((t) => ({ groupId: t.gruppe, roles: [...t.rollen] })),
});

const teamAus = (c: TeamFelder | null): TeamWahl[] =>
  (c?.musicianGroupIds ?? []).map((gruppe) => ({
    gruppe,
    rollen: c?.noteRoles?.find((r) => r.groupId === gruppe)?.roles ?? [],
  }));

/** Gleich unabhängig von der Reihenfolge. */
function gleichesTeam(a: readonly TeamWahl[], b: readonly TeamWahl[]): boolean {
  const text = (l: readonly TeamWahl[]) =>
    l
      .map((t) => `${t.gruppe}:${[...t.rollen].sort((x, y) => x - y).join(',')}`)
      .sort()
      .join('|');
  return text(a) === text(b);
}

const TEAM_PUNKT = 'team:gruppen';

/**
 * Der Punkt „Gruppen für Team-Notizen“: liest die Einstellungen der App frisch, ändert nur Gruppen und Rollen, alles andere
 * bleibt. Ohne Ablage schreibt er nicht – sonst entstünde sie hier an der Vorschau vorbei.
 */
export function teamPunkt(team: readonly TeamWahl[], namen: readonly string[]): EigenerPunkt {
  return {
    art: 'eigen',
    id: TEAM_PUNKT,
    titel: team.length === 0 ? 'Keine Team-Notizen' : 'Gruppen für Team-Notizen',
    zeilen: team.length === 0 ? ['Team-Notizen werden ausgeschaltet.'] : namen,
    async stimmt() {
      const kategorie = await kategorieSuchen(await modulId(), EINSTELLUNGEN_KATEGORIE.kuerzel);
      if (kategorie === null) {
        // Nicht da oder nur nicht zu sehen? Im zweiten Fall „nicht prüfbar“, nie „fehlt“.
        if ((await modulLageLesen(ct(), modulPort, await modulId())).versteckte)
          throw ablageFehlt();
        return team.length === 0;
      }
      return gleichesTeam(teamAus(await einstellungenLesen()), team);
    },
    async tun() {
      if ((await kategorieSuchen(await modulId(), EINSTELLUNGEN_KATEGORIE.kuerzel)) === null)
        throw ablageFehlt();
      await einstellungenSpeichern({
        ...DEFAULT_SITE_CONFIG,
        ...(await einstellungenLesen()),
        ...teamFelder(team),
      });
    },
  };
}

// ── Laden ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Die Rollen einer Gruppe. Gibt es sie nicht mehr (oder nicht für einen selbst), ist die Liste leer; Aussetzer werfen. */
export async function ladeRollen(gruppe: number): Promise<RolleRoh[]> {
  try {
    return (await rollenLesen(modulPort, gruppe)) ?? [];
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return [];
    throw e;
  }
}

export type RollenJe = ReadonlyMap<number, readonly RolleRoh[]>;

async function ladeRollenJe(gruppen: readonly number[]): Promise<RollenJe> {
  const je = new Map<number, RolleRoh[]>();
  for (const g of gruppen) je.set(g, await ladeRollen(g));
  return je;
}

/** Wer die App heute sieht. Lässt sich das nicht lesen, wirft es – sonst stünde „Mitglied“ da, obwohl die App schon läuft. */
async function heutigeTraeger(): Promise<RechtZiel[]> {
  const nummern = datenRechteNummernAus(
    await ct().holen<unknown>('/permissions/definitions'),
    erweiterungsKuerzel() ?? '',
  );
  if (!nummern) throw new GruppenartFehler('unlesbar', 'Die Rechte ließen sich nicht lesen.', '');
  return rechtTraegerLesen(ct(), nummern.modulSehen);
}

/** Alles, woraus Assistent und Prüfliste ihre Punkte bauen. */
export interface Grundlage {
  person: number;
  modul: number;
  status: StatusEintrag[];
  gruppen: Gruppe[];
  rollen: RollenJe;
  team: TeamWahl[];
}

async function ladeGrundlage(person: number): Promise<Grundlage> {
  const [modul, status, gruppen, einstellungen] = await Promise.all([
    modulId(),
    ladeStatus(),
    ladeGruppen(),
    einstellungenLesen(),
  ]);
  const team = teamAus(einstellungen);
  return {
    person,
    modul,
    status,
    gruppen,
    team,
    rollen: await ladeRollenJe(team.map((t) => t.gruppe)),
  };
}

export const gruppenName = (g: Pick<Grundlage, 'gruppen'>, id: number): string =>
  g.gruppen.find((x) => x.id === id)?.name ?? `Gruppe ${id}`;

const namenAus = (g: Grundlage, rollen: RollenJe): Namen => ({
  status: (id) => g.status.find((s) => s.id === id)?.name ?? null,
  gruppe: (id) => gruppenName(g, id),
  rolle: (r) =>
    rollenZurWahl(rollen.get(r.gruppe) ?? []).find((x) => x.typRolle === r.typRolle)?.name ?? null,
});

/** Die Punkte zu einer Auswahl. `rollen` und `team` können im Assistenten schon weiter sein als das Gespeicherte. */
export function punkteFuer(
  g: Grundlage,
  status: readonly number[],
  team: readonly TeamWahl[] = g.team,
  rollen: RollenJe = g.rollen,
): Punkt[] {
  const namen = namenAus(g, rollen);
  return [
    ...punkteAus({ status, team: teamRollenAus(teamFelder(team), rollen) }, namen),
    zugangsPunkt(ct(), modulPort, g.modul, g.person),
    ...(gleichesTeam(team, g.team)
      ? []
      : [
          teamPunkt(
            team,
            team.map((t) => gruppenName(g, t.gruppe)),
          ),
        ]),
  ];
}

export interface AssistentStand extends Grundlage {
  /** Gespeichert, sonst der Vorschlag. */
  auswahl: Auswahl;
}

export async function ladeAssistent(): Promise<AssistentStand> {
  const [{ personId }] = await Promise.all([ich(), eigeneRechte()]);
  const [grundlage, { auswahl }] = await Promise.all([ladeGrundlage(personId), auswahlLesen()]);
  return { ...grundlage, auswahl: auswahl ?? vorschlag(grundlage.status, await heutigeTraeger()) };
}

export type PruefStand =
  /** Noch nichts da. `darfAnlegen`: Hat die Person „Kategorien erstellen“? */
  | { art: 'neu'; darfAnlegen: boolean }
  /** Die Ablagen gibt es, der Person fehlen aber Rechte daran. */
  | { art: 'zugang'; punkt: Punkt }
  | { art: 'angefangen' }
  | { art: 'ohneAuswahl' }
  | { art: 'liste'; befunde: Befund[] };

/** Was beim Öffnen der Zeile „Einrichtung“ zu sehen ist – nur lesend, frisch. */
export async function ladePruefung(lauf: Lauf = OHNE_WARTEN): Promise<PruefStand> {
  const { modul, person, zugang, darfAnlegen } = await lauf.lesen(async () => {
    const [m, { personId }, global] = await Promise.all([modulId(), ich(), eigeneRechte()]);
    return {
      modul: m,
      person: personId,
      zugang: await zugangLesen(ct(), modulPort, m, personId),
      darfAnlegen: modulRechteAus(global[erweiterungsKuerzel() ?? '']).anlegen,
    };
  });
  if (!zugang.einstellungenDa) return { art: 'neu', darfAnlegen };
  if (zugang.luecke)
    return { art: 'zugang', punkt: zugangsPunkt(ct(), modulPort, modul, person, true) };
  const { auswahl } = await lauf.lesen(auswahlLesen);
  if (!auswahl) return { art: 'ohneAuswahl' };
  if (!auswahl.fertig) return { art: 'angefangen' };
  const g = await lauf.lesen(() => ladeGrundlage(person));
  return {
    art: 'liste',
    befunde: await pruefen(punkteFuer(g, auswahl.status), auswahl.weggelassen, lauf),
  };
}

// ── Prüfen und Durchführen ─────────────────────────────────────────────────────────────────────────────────────

export const pruefen = async (
  punkte: readonly Punkt[],
  weggelassen: readonly string[],
  lauf: Lauf = OHNE_WARTEN,
): Promise<Befund[]> =>
  einrichtungPruefen(ct(), modulPort, await modulId(), punkte, weggelassen, undefined, lauf);

/** Nur die eigenen Rechte ergänzen („Rechte geben“) – die Auswahl bleibt unberührt. */
export const zugangGeben = async (
  punkte: readonly Punkt[],
  onFertig: (id: string) => void,
  lauf: Lauf = OHNE_WARTEN,
): Promise<void> =>
  einrichtungAusfuehren(ct(), modulPort, await modulId(), punkte, {
    verweigert: ANLEGEN_VERWEIGERT,
    onFertig,
    lauf,
  });

/**
 * Durchführen. Die Auswahl und die Team-Gruppen werden gemerkt, sobald die Ablagen da sind (`fertig: false`) – bricht es danach
 * ab, gibt es „Weiter einrichten“ mit denselben Antworten. War mit genau dieser Auswahl schon alles fertig („Beheben“), bleibt
 * sie unberührt.
 *
 * `alle`: die Punkte der ganzen Auswahl, `punkte`: die in der Vorschau gewählten.
 */
export async function einrichten(
  auswahl: Auswahl,
  alle: readonly Punkt[],
  punkte: readonly Punkt[],
  abgewaehlt: readonly string[],
  onFertig: (id: string) => void,
  vollstaendig = true,
  lauf: Lauf = OHNE_WARTEN,
): Promise<void> {
  const weggelassen = weggelassenNach(
    auswahl.weggelassen,
    // Die Team-Gruppen stehen in den Einstellungen der App – wer sie nicht ändern will, lässt nichts weg.
    abgewaehlt.filter((id) => id !== TEAM_PUNKT),
    punkte.map((p) => p.id),
    // Was eine andere Person bei sich weggelassen hat, bleibt gemerkt.
    [...alle.map((p) => p.id), ...auswahl.weggelassen.filter((id) => id.startsWith('verwaltung:'))],
  );
  const mit = (fertig: boolean): Auswahl => ({ ...auswahl, weggelassen, fertig });
  const schonFertig = gleich((await lauf.lesen(auswahlLesen)).auswahl, mit(true));
  const team = punkte.find((p): p is EigenerPunkt => p.id === TEAM_PUNKT && p.art === 'eigen');
  await einrichtungAusfuehren(ct(), modulPort, await modulId(), punkte, {
    verweigert: ANLEGEN_VERWEIGERT,
    nachAblagen: punkte.length
      ? async () => {
          if (!schonFertig) await auswahlSpeichern(mit(false));
          if (team && !(await team.stimmt())) await team.tun();
        }
      : undefined,
    onFertig,
    lauf,
  });
  if (!schonFertig) await lauf.schritt(() => auswahlSpeichern(mit(vollstaendig)));
}

/**
 * **Die Einrichtung des Dienstplaners in ChurchTools** (ER-3): laden, was der Assistent und die Prüfliste brauchen, die
 * Auswahl speichern und durchführen. Die Regeln stehen in `@shared/ct/einrichtung` und
 * `@shared/dienstplan/einrichtungSoll`; hier ist nur der Anschluss. Vorbild: `anmeldungen/src/einrichtungDaten.ts`.
 *
 * Geschrieben wird nur in `einrichten` – nach der Vorschau. Nichts davon läuft beim Öffnen.
 */
import { ctBasis } from '@ui/ct/basis';
import { ctPortMit } from '@ui/ct/ctPort';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { ladeKalender } from '@ui/ct/kalenderListe';
import { ctAlleSeiten } from '@ui/ct/verbindung';
import { ctId } from '@shared/ct/ctId';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  modulLageLesen,
  weggelassenNach,
  type Befund,
  type EigenerPunkt,
  type Punkt,
} from '@shared/ct/einrichtung';
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';
import { GruppenartFehler, modulRechtVerlangen } from '@shared/ct/gruppenart';
import { OHNE_WARTEN, type Lauf } from '@shared/ct/lauf';
import { kategorieAusListe, kategorienLesen } from '@shared/ct/modulDaten';
import { gruppenRollenAus, type RolleRoh } from '@shared/ct/rollenRechte';
import { merkeVersprechen } from '@shared/ct/versprechenMerker';
import type { SpeicherGrund } from '@shared/ct/versionierterWert';
import {
  gruppenIdsDerDienste,
  personenIdsAusRecht,
  PLANER_RECHT,
  planerRechtPfad,
} from '@shared/dienstplan/abfrageAutomatik';
import { mehrPunkte, mehrZeilen, type MehrZeile } from '@shared/dienstplan/einrichtungMehr';
import {
  auswahlAus,
  erstEinrichtung,
  EVENTS_PUNKT,
  fremdeAblage,
  GRUNDRECHTE,
  gruppenMitAblage,
  KALENDER_PUNKT,
  leitungPunktId,
  personenIn,
  planungsrechtId,
  punkteAus,
  rollenLagen,
  vorschlagFuer,
  type Auswahl,
  type GruppenWahl,
  type MitgliedRoh,
  type Namen,
  type Rolle,
} from '@shared/dienstplan/einrichtungSoll';
import {
  dokumentStandLesen,
  dokumentStandSpeichern,
  type DokumentStand,
  type EinstellungDokument,
} from '@shared/dienstplan/einstellungDokument';
import { EINSTELLUNGEN_KATEGORIE } from '@shared/dienstplan/liveEinstellungen';
import { STAMMDATEN_ADRESSE } from './NichtsZuPlanen';
import { modulId, port } from './ladeEntwuerfe';
import type { Start } from './start';

const ct = () =>
  ctPortMit('Dir fehlt in ChurchTools das Recht dafür („Berechtigungen verwalten“).');
const ANLEGEN_VERWEIGERT =
  'Ablagen anlegen darf in ChurchTools nur, wer bei der Erweiterung „Dienstplaner“ das Recht „Kategorien erstellen“ hat.';
const SPEICHERN_VERWEIGERT = `Dir fehlt in ChurchTools das Recht, in „${EINSTELLUNGEN_KATEGORIE.name}“ zu speichern (Daten erstellen und bearbeiten).`;

// ── Die gespeicherte Auswahl ───────────────────────────────────────────────────────────────────────────────────

const DOKUMENT: EinstellungDokument<Auswahl> = {
  art: { art: 'dienstplaner-einrichtung', fassung: 1 },
  aus: auswahlAus,
  standard: () => ({ dienstgruppen: [], weggelassen: [], fertig: false }),
  verweigert: SPEICHERN_VERWEIGERT,
};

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

/** Frisch gelesen. Ein Lesefehler wirft – er ist nie „noch keine Auswahl“. */
async function auswahlLesen(): Promise<DokumentStand<Auswahl>> {
  const s = await dokumentStandLesen(DOKUMENT, port, modulId);
  if (s.fehler) throw speicherFehler(s.fehler);
  return s;
}

/** Die gespeicherte Auswahl – `null`: keine da (oder keine lesbare Form). */
const gespeicherte = (s: DokumentStand<Auswahl>): Auswahl | null =>
  s.gespeichert && !s.unlesbar ? s.inhalt : null;

const gleich = (a: Auswahl | null, b: Auswahl) =>
  a !== null && JSON.stringify(a) === JSON.stringify(auswahlAus(b));

async function auswahlSpeichern(auswahl: Auswahl, start: Start): Promise<void> {
  const stand = await auswahlLesen();
  // Unverändert: nichts schreiben – ein zweiter Durchlauf hinterlässt keine Spur.
  if (gleich(gespeicherte(stand), auswahl)) return;
  // Das Speichern legte die Ablage sonst selbst an – gibt es eine, die man nicht sieht, wäre es die zweite.
  const da = kategorieAusListe(
    await kategorienLesen(port, await modulId()),
    EINSTELLUNGEN_KATEGORIE.kuerzel,
  );
  if (da === null)
    throw new GruppenartFehler(
      'anders',
      `Die Ablage „${EINSTELLUNGEN_KATEGORIE.name}“ ist in ChurchTools nicht zu finden. Die Auswahl wurde nicht gespeichert.`,
      '',
    );
  const r = await dokumentStandSpeichern(
    DOKUMENT,
    port,
    modulId,
    auswahl,
    { personId: start.ichId, name: start.vorname },
    stand.gespeichert?.version ?? null,
  );
  if (!r.ok) throw speicherFehler(r.grund);
}

/** Für die Startseite: Gibt es hier etwas einzurichten? Fragt nur Admins; ein Lesefehler wirft (dann bleibt die Karte weg). */
export async function ladeErstEinrichtung(): Promise<ReturnType<typeof erstEinrichtung>> {
  const kuerzel = (await kategorienLesen(port, await modulId())).map((k) => k.shorty);
  const auswahl = kuerzel.includes(EINSTELLUNGEN_KATEGORIE.kuerzel)
    ? gespeicherte(await auswahlLesen())
    : null;
  const lage = erstEinrichtung(kuerzel, auswahl);
  // „Nichts zu sehen“ ist nicht „nichts da“: Gibt es Ablagen, die man selbst nicht sieht, wird nicht eingeladen.
  if (
    lage === 'neu' &&
    (await modulLageLesen(ct(), port, await modulId(), fremdeAblage)).versteckte
  )
    return null;
  return lage;
}

// ── Gruppen, Rollen, Mitglieder ────────────────────────────────────────────────────────────────────────────────

interface GruppenDaten {
  name: string;
  rollen: Rolle[];
  /** Die Rolle am Gruppentyp je Rolle der Gruppe – so nennen Mitgliedschaften ihre Rolle. */
  typRolle: Map<number, number>;
}

/**
 * Gibt es die Gruppe nicht mehr (oder nicht für einen selbst), ist die Liste leer, damit der Assistent sich öffnen lässt – die
 * Prüfpunkte werten das als „nicht prüfbar“. Aussetzer werfen.
 */
async function rollenRoh(gruppe: number): Promise<RolleRoh[]> {
  try {
    const roh = await ct().holen<unknown>(`/groups/${gruppe}/roles`);
    if (!Array.isArray(roh))
      throw new ApiError(502, 'ChurchTools hat die Rollen einer Gruppe nicht geliefert.');
    return roh as RolleRoh[];
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return [];
    throw e;
  }
}

async function ladeGruppen(ids: readonly number[]): Promise<Map<number, GruppenDaten>> {
  const daten = new Map<number, GruppenDaten>();
  if (ids.length === 0) return daten;
  const namen = await ctAlleSeiten<{ id?: unknown; name?: unknown }>(
    `/groups?${ids.map((id) => `ids[]=${id}`).join('&')}`,
  );
  for (const id of ids) {
    const roh = await rollenRoh(id);
    const name = namen.find((g) => ctId(g.id) === id)?.name;
    daten.set(id, {
      name: typeof name === 'string' ? name : `Gruppe ${id}`,
      rollen: gruppenRollenAus(roh),
      typRolle: new Map(
        roh.flatMap((r) => {
          const [rolle, typ] = [ctId(r.id), ctId(r.groupTypeRoleId)];
          return rolle !== null && typ !== null ? [[rolle, typ] as const] : [];
        }),
      ),
    });
  }
  return daten;
}

// ── Laden ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface EinrichtungsStand {
  /** Dienstgruppen mit Diensten und die ChurchTools-Gruppen, aus denen sie besetzt werden. */
  dienstgruppen: { id: number; name: string; gruppen: number[] }[];
  gruppen: Map<number, GruppenDaten>;
  /** Gespeichert, sonst der Vorschlag. */
  auswahl: Auswahl;
  gespeichert: boolean;
  /** Nur geladen, wenn die zusätzlichen Rechte sie brauchen; `null`: nicht geladen oder nicht zu sehen. */
  kalender: Eintrag[] | null;
}

/** `mitKalendern`: für die Frage „Wer darf noch mehr?“. Sonst nur, wenn dazu schon etwas mit Kalendern gewählt ist. */
export async function ladeStand(start: Start, mitKalendern = false): Promise<EinrichtungsStand> {
  const dienste = [...start.dienste.values()];
  const dienstgruppen = start.dienstgruppen
    .filter((g) => dienste.some((d) => d.dienstgruppeId === g.id))
    .map(({ id, name }) => ({ id, name, gruppen: gruppenIdsDerDienste(dienste, id) }));
  const [stand, kategorien] = await Promise.all([
    auswahlLesen(),
    modulId().then((m) => kategorienLesen(port, m)),
  ]);
  const gemerkt = gespeicherte(stand);
  const gruppen = await ladeGruppen([...new Set([...dienstgruppen.flatMap((d) => d.gruppen)])]);
  const vorschlag = (d: (typeof dienstgruppen)[number]) =>
    vorschlagFuer(d.id, d.gruppen, (g) => gruppen.get(g)?.rollen ?? []);
  // Es gelten die Gruppen von heute: Kommt nach dem Speichern eine dazu, steht sie mit dem Vorschlag da und ist in der
  // Prüfliste offen – ihre Rechte hängen an ihr selbst, niemand sonst gäbe sie ihr. Gespeichertes gilt, auch bewusst leeres.
  // Eine gelöschte Rolle fällt heraus (nur, wenn die Rollen lesbar sind) – im Assistenten ließe sie sich nicht abwählen.
  const ohneGeloeschte = (g: GruppenWahl): GruppenWahl => {
    const da = gruppen.get(g.id)?.rollen ?? [];
    const gibtEs = (id: number) => da.length === 0 || da.some((r) => r.id === id);
    return { ...g, mitarbeit: g.mitarbeit.filter(gibtEs), planer: g.planer.filter(gibtEs) };
  };
  const auswahl: Auswahl | null = gemerkt && {
    ...gemerkt,
    dienstgruppen: dienstgruppen.flatMap((d) => {
      const alt = gemerkt.dienstgruppen.find((x) => x.id === d.id);
      if (!alt) return [];
      return [
        {
          id: d.id,
          gruppen: vorschlag(d).gruppen.map((g) =>
            ohneGeloeschte(alt.gruppen.find((x) => x.id === g.id) ?? g),
          ),
        },
      ];
    }),
  };
  const { ablauf, infos } = gemerkt?.mehr ?? {};
  const kalender = mitKalendern || ablauf || infos ? await ladeKalender() : null;
  // Ohne gespeicherte Auswahl zählt, was es schon gibt; ganz am Anfang sind es alle Dienstgruppen.
  const vorhanden = gruppenMitAblage(dienstgruppen, new Set(kategorien.map((k) => k.shorty)));
  const anfang = dienstgruppen.filter((d) => !vorhanden.length || vorhanden.includes(d.id));
  return {
    dienstgruppen,
    gruppen,
    auswahl: auswahl ?? {
      dienstgruppen: anfang.map(vorschlag),
      weggelassen: [],
      fertig: false,
    },
    gespeichert: auswahl !== null,
    // Eine leere Liste heißt „nichts zu sehen“, nicht „alle gelöscht“.
    kalender: kalender?.length ? kalender : null,
  };
}

export const namenAus = (s: Pick<EinrichtungsStand, 'dienstgruppen' | 'gruppen'>): Namen => ({
  dienstgruppe: (id) => s.dienstgruppen.find((d) => d.id === id)?.name ?? `Dienstgruppe ${id}`,
  gruppe: (id) => s.gruppen.get(id)?.name ?? `Gruppe ${id}`,
  rolle: (gruppe, id) => s.gruppen.get(gruppe)?.rollen.find((r) => r.id === id) ?? null,
});

// ── Was nur geprüft wird ───────────────────────────────────────────────────────────────────────────────────────

const unlesbar = (was: string) =>
  new GruppenartFehler('unlesbar', `${was} ließ sich nicht lesen.`, was);

/** Liest für einen Prüflauf jede Mitgliederliste und die Definitionen einmal. */
function pruefQuelle() {
  const mitglieder = merkeVersprechen<MitgliedRoh[]>();
  const definitionen = merkeVersprechen<unknown>();
  const rechtNummer = async (r: { modul: string; recht: string; name: string }) => {
    const roh = await definitionen.hole('', () => ct().holen('/permissions/definitions'));
    return { roh, authId: modulRechtVerlangen(roh, r.modul, r.recht, r.name).authId };
  };
  return {
    mitglieder: (gruppe: number) =>
      mitglieder.hole(String(gruppe), () => ctAlleSeiten<MitgliedRoh>(`/groups/${gruppe}/members`)),
    rechtNummer,
    /** Wer ein Recht wirklich hat, aus allen Quellen (Status, Gruppentyp, Gruppe, Person). */
    async personenMit(authId: number, dataId: number | null): Promise<number[]> {
      const l = personenIdsAusRecht(
        await ct().holen<unknown>(planerRechtPfad(authId, dataId)),
        dataId,
      );
      if (l === null) throw unlesbar('Wer das Recht hat');
      return l;
    },
  };
}

/** Die Kalender, für die es das Recht einzeln gibt – aus der Auswahl, die ChurchTools bei dem Recht nennt. */
function kalenderAus(definitionen: unknown, authId: number): number[] {
  const module = (definitionen as { modules?: { permissions?: unknown }[] } | null)?.modules ?? [];
  const recht = module
    .flatMap((m) => (Array.isArray(m.permissions) ? (m.permissions as unknown[]) : []))
    .find((p) => ctId((p as { authId?: unknown }).authId) === authId) as
    | { selections?: unknown }
    | undefined;
  if (!Array.isArray(recht?.selections)) throw unlesbar('Die Liste der Kalender');
  return (recht.selections as { dataId?: unknown }[])
    .map((s) => ctId(s.dataId))
    .filter((id): id is number => id !== null && id > 0);
}

const nurPruefen = (
  p: Pick<EigenerPunkt, 'id' | 'titel' | 'link'>,
  text: string,
  stimmt: () => Promise<true | string>,
): EigenerPunkt => {
  // Was genau fehlt, weiß erst die Prüfung – die Oberfläche liest die Zeilen danach.
  let genauer: string | null = null;
  return {
    ...p,
    art: 'eigen',
    vonHand: true,
    get zeilen() {
      return genauer ? [text, genauer] : [text];
    },
    async stimmt() {
      genauer = null;
      const r = await stimmt();
      if (r !== true) genauer = r;
      return r === true;
    },
    tun: () => Promise.resolve(),
  };
};

/** Die Punkte, die der Assistent nur prüft: wer plant, und die zwei Grundrechte, ohne die niemand Termine sieht. */
export function pruefPunkte(s: EinrichtungsStand, auswahl: Auswahl): EigenerPunkt[] {
  const q = pruefQuelle();
  const namen = namenAus(s);
  /** Wer in diesen Rollen ist. Wirft, wenn sich eine nicht zuordnen lässt – sonst sähe „nicht lesbar“ wie „niemand“ aus. */
  const inRollen = async (gruppe: number, rollen: readonly number[]) => {
    const g = s.gruppen.get(gruppe);
    const typ = rollen.map((r) => g?.typRolle.get(r));
    if (!g?.rollen.length || typ.includes(undefined))
      throw unlesbar(`Die Rollen der Gruppe „${namen.gruppe(gruppe)}“`);
    return personenIn(await q.mitglieder(gruppe), new Set(typ.filter((t) => t !== undefined)));
  };

  const leitungen = auswahl.dienstgruppen.map((d) => {
    const name = namen.dienstgruppe(d.id);
    const erste = d.gruppen[0]?.id;
    return nurPruefen(
      {
        id: leitungPunktId(d.id),
        titel: `Jemand kann „${name}“ planen`,
        link:
          erste === undefined
            ? { text: 'Stammdaten der Events öffnen', adresse: STAMMDATEN_ADRESSE() }
            : {
                text: `Gruppe „${namen.gruppe(erste)}“ öffnen`,
                adresse: `${ctBasis()}/groups/${erste}`,
              },
      },
      'Planen kann, wer die Gruppe eines Dienstes leitet oder das Planungsrecht hat.',
      async () => {
        if (erste === undefined)
          return 'Keinem Dienst ist eine Gruppe zugeordnet. Trag sie beim Dienst in ChurchTools ein.';
        const alle = new Set<number>();
        let offen: GruppenartFehler | null = null;
        for (const g of d.gruppen) {
          const rollen = s.gruppen.get(g.id)?.rollen ?? [];
          // Eine Rolle ohne Leitung plant erst mit dem Planungsrecht – wurde das abgewählt, zählt sie nicht.
          const planend = [
            ...g.planer.filter((r) => !auswahl.weggelassen.includes(planungsrechtId(r))),
            ...rollen.filter((r) => r.leitung).map((r) => r.id),
          ];
          try {
            if ((await inRollen(g.id, planend)).length > 0) return true;
          } catch (e) {
            // Eine andere Gruppe kann es noch belegen; sonst bleibt es „nicht prüfbar“.
            if (!(e instanceof GruppenartFehler)) throw e;
            offen = e;
            continue;
          }
          for (const p of await inRollen(
            g.id,
            rollen.map((r) => r.id),
          ))
            alle.add(p);
        }
        // Von Hand eingerichtet: Jemand aus dem Team hat das Planungsrecht schon.
        const { authId } = await q.rechtNummer(PLANER_RECHT);
        if ((await q.personenMit(authId, d.id)).some((p) => alle.has(p))) return true;
        if (offen) throw offen;
        return 'Gib in der Gruppe jemandem eine Rolle mit Leitung oder eine der Rollen, die du unter „Wer plant?“ gewählt hast.';
      },
    );
  });

  /** Je gewählter Rolle: wie viele ihrer Personen nicht unter `erlaubt` sind. */
  const wemFehlt = async (erlaubt: ReadonlySet<number>): Promise<true | string> => {
    const luecken = new Set<string>();
    let offen: GruppenartFehler | null = null;
    let geprueft = 0;
    for (const d of auswahl.dienstgruppen)
      for (const g of d.gruppen) {
        if (!s.gruppen.get(g.id)?.rollen.length)
          offen = unlesbar(`Die Rollen der Gruppe „${namen.gruppe(g.id)}“`);
        for (const rolle of new Set([...g.mitarbeit, ...g.planer])) {
          let personen: number[];
          try {
            personen = await inRollen(g.id, [rolle]);
          } catch (e) {
            if (!(e instanceof GruppenartFehler)) throw e;
            offen = e;
            continue;
          }
          geprueft++;
          const ohne = personen.filter((p) => !erlaubt.has(p)).length;
          if (ohne > 0)
            luecken.add(
              `„${namen.rolle(g.id, rolle)?.name ?? `Rolle ${rolle}`}“ in „${namen.gruppe(g.id)}“ (${ohne} von ${personen.length} Personen)`,
            );
        }
      }
    if (luecken.size > 0) return `Es fehlt bei: ${[...luecken].join(', ')}`;
    if (offen) throw offen;
    // Ohne eine einzige gewählte Rolle ist nichts belegt.
    if (geprueft === 0) throw unlesbar('Wer mitmacht');
    return true;
  };
  const link = { text: 'ChurchTools öffnen', adresse: ctBasis() };
  return [
    ...leitungen,
    nurPruefen(
      { id: EVENTS_PUNKT, titel: `Recht ${GRUNDRECHTE.events.name}`, link },
      `Ohne dieses Recht zeigt ChurchTools keine Termine. Du gibst es in der Rechteverwaltung von ChurchTools, am einfachsten dem Status eurer Mitglieder.`,
      async () => {
        const { authId } = await q.rechtNummer(GRUNDRECHTE.events);
        return wemFehlt(new Set(await q.personenMit(authId, null)));
      },
    ),
    nurPruefen(
      { id: KALENDER_PUNKT, titel: `Recht „${GRUNDRECHTE.kalender.name}“`, link },
      'Jede Person braucht mindestens den Kalender, in dem eure Termine stehen. Geprüft wird, ob sie überhaupt einen sieht.',
      async () => {
        const { roh, authId } = await q.rechtNummer(GRUNDRECHTE.kalender);
        const erlaubt = new Set<number>();
        for (const kalender of kalenderAus(roh, authId))
          for (const p of await q.personenMit(authId, kalender)) erlaubt.add(p);
        return wemFehlt(erlaubt);
      },
    ),
  ];
}

// ── Prüfen und einrichten ──────────────────────────────────────────────────────────────────────────────────────

/** Alle Punkte einer Auswahl – für Vorschau und Prüfliste dieselbe Liste. */
export const allePunkte = (s: EinrichtungsStand, auswahl: Auswahl): Punkt[] => [
  ...punkteAus(auswahl, namenAus(s)),
  ...mehrPunkte(auswahl.mehr ?? {}, rollenLagen(auswahl, namenAus(s)), namenAus(s), s.kalender),
  ...pruefPunkte(s, auswahl),
];

export const pruefen = async (
  punkte: readonly Punkt[],
  weggelassen: readonly string[],
  lauf: Lauf = OHNE_WARTEN,
): Promise<Befund[]> =>
  einrichtungPruefen(
    ct(),
    port,
    await lauf.lesen(modulId),
    punkte,
    weggelassen,
    fremdeAblage,
    lauf,
  );

/**
 * **Durchführen** – nur, was in der Vorschau gewählt ist. Die Auswahl wird vorher mit `fertig: false` gemerkt (sobald die
 * Ablagen da sind), damit nach einem Abbruch „Weiter einrichten“ geht.
 *
 * `merken: false` („Beheben …“ ohne gespeicherte Auswahl und ohne etwas abzuwählen): Es gibt nichts zu merken.
 */
export async function einrichten(a: {
  start: Start;
  auswahl: Auswahl;
  punkte: readonly Punkt[];
  abgewaehlt: readonly string[];
  bekannt: readonly string[];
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
    !gleich(gespeicherte(await lauf.lesen(auswahlLesen)), mit(true));
  await einrichtungAusfuehren(ct(), port, await lauf.lesen(modulId), a.punkte, {
    verweigert: ANLEGEN_VERWEIGERT,
    // Ohne Punkte kann nichts mittendrin abbrechen – dann genügt das Speichern am Ende.
    nachAblagen:
      merken && a.punkte.length ? () => auswahlSpeichern(mit(false), a.start) : undefined,
    onFertig: a.onFertig,
    fremd: fremdeAblage,
    lauf,
  });
  if (merken) await lauf.schritt(() => auswahlSpeichern(mit(a.vollstaendig), a.start));
}

export interface PruefStand {
  befunde: Befund[];
  auswahl: Auswahl;
  /** Es ist noch keine Auswahl gespeichert – geprüft wird der Vorschlag. */
  ohneAuswahl: boolean;
  /** Noch nie (fertig) eingerichtet: „Beheben …“ stellt dann erst die Fragen. */
  neu: boolean;
  namen: Namen;
  /** Die gewählten zusätzlichen Rechte zum Lesen. `undefined`: noch nie danach gefragt. */
  mehr: MehrZeile[] | undefined;
}

/** Für die Prüfliste – liest nur, frisch. */
export async function ladePruefung(start: Start, lauf: Lauf = OHNE_WARTEN): Promise<PruefStand> {
  const s = await lauf.lesen(() => ladeStand(start));
  const befunde = await pruefen(allePunkte(s, s.auswahl), s.auswahl.weggelassen, lauf);
  const namen = namenAus(s);
  return {
    befunde,
    auswahl: s.auswahl,
    ohneAuswahl: !s.gespeichert,
    neu: s.gespeichert
      ? !s.auswahl.fertig
      : !befunde.some((b) => b.punkt.art === 'ablage' && b.stand.art === 'ok'),
    namen,
    mehr:
      s.auswahl.mehr &&
      mehrZeilen(s.auswahl.mehr, rollenLagen(s.auswahl, namen), namen, s.kalender),
  };
}

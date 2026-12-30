/**
 * **Wer dabei ist, wartet, angefragt hat oder abgesagt hat** – aus den Mitgliedern der Gruppe und ihrem Verlauf (A7-1). Aus
 * `liste.ts` herausgelöst (H3, 30.12.2026); dort entstehen daraus die Anmeldungen. Gemessen 19.10.2026, siehe dort.
 */
import { ohneEmail } from '../ct/personEmail';
import type { AdresseAntwort } from './adresse';
import { SYSTEMFELDER } from './formular';
import { rohWert } from './feldwert';
import { anmeldetagAus } from './zahlung';
import { zugangZustand, type EinladungStatus, type ZugangZustand } from './zugangStatus';

/** Im Verlauf stehen die Felder mit ihrem Namen – so heißt die Anmelde-Nr. dort. */
const NR_NAME = SYSTEMFELDER.find((f) => f.id === 'nr')!.name;
const AUFSCHLUESSELUNG_NAME = SYSTEMFELDER.find((f) => f.id === 'aufschluesselung')!.name;

/** Ein Gruppenfeld der Veranstaltung, wie ChurchTools es beschreibt (`GET /groups/{id}/memberfields`). */
export interface CtGruppenfeld {
  id: number;
  name: string;
  fieldTypeCode?: string;
  options?: { id: string | number; name: string }[];
  securityLevel?: number;
  useInRegistrationForm?: boolean;
}

/**
 * **Die Gruppenfelder je Nummer** aus `GET /groups/{id}/memberfields` – nur die eigenen Felder der Gruppe (`type: 'group'`),
 * nicht die Personenfelder. Eine Stelle für die Liste (`gruppenfelderLaden`) und das Eintragen beim Öffnen (N3c).
 */
export function gruppenfelderAus(
  roh: readonly { type?: string; field?: CtGruppenfeld }[] | null | undefined,
): Map<number, CtGruppenfeld> {
  const felder = new Map<number, CtGruppenfeld>();
  for (const f of roh ?? []) if (f.type === 'group' && f.field) felder.set(f.field.id, f.field);
  return felder;
}

/** Ein Mitglied, wie `GET /groups/{id}/members` es liefert (nur, was die Liste braucht). */
export interface MitgliedRoh {
  personId?: number;
  person?: { title?: string; domainAttributes?: { firstName?: string; lastName?: string } };
  groupTypeRoleId?: number;
  groupMemberStatus?: string;
  memberStartDate?: string | null;
  /** Gesetzt = beendet (der Status bleibt dabei „active“ bzw. „waiting“, gemessen 23.10.2026). */
  memberEndDate?: string | null;
  waitinglistPosition?: number | null;
  fields?: { id?: unknown; value?: unknown }[];
}

/** Ein Eintrag aus `GET /groups/{id}/members/history`. */
export interface VerlaufRoh {
  /** Steigt mit jedem Eintrag – ordnet Einträge derselben Sekunde (gemessen 19.10.2026: Entfernen + Wieder-Aufnehmen). */
  id?: number;
  memberId?: number;
  /** `sign-up` = über das Formular, `default` = vom Team. */
  origin?: string;
  current?: { membershipStatus?: string | null; fields?: Record<string, unknown> | null } | null;
  previous?: { membershipStatus?: string | null; fields?: Record<string, unknown> | null } | null;
  meta?: { createdDate?: string; createdPerson?: { id?: number } | null };
}

/**
 * Was es über die Person selbst gibt (`GET /persons?ids[]=…`) – je nach Rechten auch nichts. Der Name wird für
 * Abgesagte gebraucht: Im Verlauf steht er nicht.
 */
export interface PersonDaten {
  name: string;
  email: string | null;
  geburtstag: string | null;
  /** Straße, PLZ, Ort aus dem Profil (F4b) – `null`, wenn leer oder nicht zu sehen. */
  adresse: AdresseAntwort | null;
  /** `sexId` aus dem Profil (E77) – fehlt, wenn nicht zu sehen. Lesbar über `anredeVonPerson`. */
  sexId?: number | null;
  /** `invitationStatus` aus dem Profil (L5) – `null`/fehlt, wenn nicht zu sehen oder ein unbekannter Wert. */
  einladung?: EinladungStatus | null;
}

/** Werte der Gruppenfelder je Feldnummer – lesbar (Auswahl als Text), leere weggelassen. */
export type Werte = Record<number, string>;

/** Wie jemand dabei ist: bestätigt (mit Platz), auf der Warteliste oder erst angefragt (H3). */
export type TeilnahmeStatus = 'aktiv' | 'wartet' | 'angefragt';

const STATUS: Record<string, TeilnahmeStatus> = {
  active: 'aktiv',
  waiting: 'wartet',
  requested: 'angefragt',
};
const statusAus = (ct: string | null | undefined): TeilnahmeStatus | 'sonst' =>
  STATUS[ct ?? ''] ?? 'sonst';

/**
 * **Zum Löschen vorgemerkt** – so steht jemand in ChurchTools, der über den Link in der Mail abgesagt hat, solange die
 * Leitung Anmeldungen bestätigt (gemessen 30.12.2026, auch schon Bestätigte und Wartende). Für die Liste ist das eine
 * Absage. Ein Ablauf in ChurchTools darf sie danach ganz entfernen; abgesagt hat trotzdem die Person, nicht der Ablauf.
 */
export const VORGEMERKT = 'to_delete';

/** Ein Mitglied, wie Liste und Nachprüfung es brauchen. */
export interface ListenMitglied {
  personId: number;
  vor: string;
  nach: string;
  status: TeilnahmeStatus | 'sonst';
  warteplatz: number | null;
  /** Tag der Anmeldung (`YYYY-MM-DD`) aus dem Verlauf, sonst aus der Aufschlüsselung (H3), sonst das Eintrittsdatum. */
  angemeldetAm: string | null;
  /** Vom Team eingetragen, nicht über das Formular (Verlauf: `origin: default`, A7-4). */
  vonHand: boolean;
  email: string | null;
  /** Gelesen und **ohne** E-Mail (`ohneEmail`, E69) – fehlt, wenn die Person eine hat oder nicht gelesen wurde. */
  ohneEmail?: true;
  geburtstag: string | null;
  /** Aus dem Profil (F4b), nicht aus der Anmeldung – der aktuelle Stand. */
  adresse: AdresseAntwort | null;
  /** Anrede aus dem Profil (E77) – wie die Adresse. */
  sexId?: number | null;
  /** Zugang zu ChurchTools (L5, `zugangZustand`) – fehlt, wenn er sich nicht sagen lässt. */
  zugang?: ZugangZustand;
  werte: Werte;
}

/** Eine abgesagte Person (aus dem Verlauf). */
export interface Absage {
  personId: number;
  name: string;
  /** Tag der Absage (`YYYY-MM-DD`) – leer, wenn er sich nicht sagen lässt (Verlauf nicht lesbar). */
  am: string;
  /** Selbst abgesagt (Link in der Mail) – sonst vom Team entfernt. */
  selbst: boolean;
  warVorher: TeilnahmeStatus;
  werte: Werte;
  /** Erster Anmeldetag laut Verlauf – für den Betrag beim Zurückholen (A7-4c). */
  angemeldetAm: string | null;
  email: string | null;
  geburtstag: string | null;
}

export interface Mitgliederstand {
  mitglieder: ListenMitglied[];
  absagen: Absage[];
}

/** Der Zugang einer Person als Feld (fehlt, wenn er sich nicht sagen lässt) – die EINE Stelle, an der er entsteht. */
const zugangVon = (p: PersonDaten | undefined, imGruppe: boolean | null) => {
  const z = zugangZustand(p?.einladung ?? null, imGruppe);
  return z ? { zugang: z } : {};
};

/** Der Tag eines Zeitpunkts (`YYYY-MM-DD`) – `null`, wenn es keiner ist. */
export const tag = (iso: string | null | undefined) =>
  typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null;

/**
 * Ein Wert lesbar: Auswahl als Name der Antwort, Ankreuzen nur, wenn angekreuzt, leere weg. Eine Mehrfachauswahl
 * (`multiselect`, F5c) kommt als Liste der Options-Nummern und wird zu „A, B“ – genau wie die alte Text-Spalte, also
 * liest alles danach (`mehrfachAntworten`, Anzeige, Summe, Rückweg) beide gleich.
 */
function lesbar(feld: CtGruppenfeld | undefined, wert: unknown): string | null {
  const roh = rohWert(wert);
  if (Array.isArray(roh)) {
    const namen = roh.map((id) => feld?.options?.find((o) => String(o.id) === id)?.name ?? id);
    return namen.length ? namen.join(', ') : null;
  }
  const text = roh?.trim() ?? '';
  if (!text) return null;
  if (feld?.fieldTypeCode === 'checkbox') return text === '1' || text === 'true' ? '1' : null;
  if (feld?.options?.length) {
    const o = feld.options.find((x) => String(x.id) === text);
    if (o) return o.name;
  }
  return text;
}

/** Wer laut Verlauf nicht mehr dabei ist – für sie werden die Personendaten (Name) mitgeladen. */
export function abgesagteIds(verlauf: VerlaufRoh[], roh: MitgliedRoh[]): number[] {
  const da = new Set(roh.map((m) => m.personId));
  const ids = new Set<number>();
  for (const v of verlauf)
    if (typeof v.memberId === 'number' && !da.has(v.memberId) && v.previous?.membershipStatus)
      ids.add(v.memberId);
  return [...ids];
}

/**
 * **Mitglieder und Absagen** aus dem, was ChurchTools liefert. `leitung`: Rollen der Leitung – sie belegt keinen Platz
 * und hat keine Anmeldung (#623).
 */
export function mitgliederstandAus(
  roh: MitgliedRoh[],
  verlauf: VerlaufRoh[],
  felder: ReadonlyMap<number, CtGruppenfeld>,
  leitung: ReadonlySet<number>,
  personen: ReadonlyMap<number, PersonDaten>,
  /** Wer aktiv in der Einladungsgruppe ist (L5) – `null`: nicht lesbar. Ohne Angabe wie `null`. */
  moechteZugang: ReadonlySet<number> | null = null,
): Mitgliederstand {
  const nachName = new Map([...felder.values()].map((f) => [f.name, f]));
  // Verlauf der Reihe nach (ChurchTools liefert die neuesten zuerst); in derselben Sekunde nach der Nummer.
  const reihe = [...verlauf]
    .filter((v) => typeof v.memberId === 'number' && v.meta?.createdDate)
    .sort(
      (a, b) =>
        a.meta!.createdDate!.localeCompare(b.meta!.createdDate!) || (a.id ?? 0) - (b.id ?? 0),
    );
  // Anmeldetag: der erste Eintrag, mit dem jemand dazukam. Wer vom Team wieder aufgenommen wird („Rückgängig“ nach
  // einer Absage, A7-3), behält ihn; wer sich nach einer Absage neu anmeldet – über das Formular oder von Hand mit
  // einer neuen Anmelde-Nr. (A7-4, echt geprüft 22.10.2026) –, bekommt einen neuen.
  const dazu = new Map<number, string>();
  const vonHand = new Set<number>();
  const warWeg = new Set<number>();
  const weg = new Map<number, VerlaufRoh>();
  const wegFelder = new Map<number, Record<string, unknown>>();
  const nrBeimGehen = new Map<number, unknown>();
  const nrIn = (f: Record<string, unknown> | null | undefined) => f?.[NR_NAME] ?? null;
  const dabei = (s: string | null | undefined) => (s && s !== VORGEMERKT ? s : null);
  for (const v of reihe) {
    const vorher = dabei(v.previous?.membershipStatus);
    const jetzt = dabei(v.current?.membershipStatus);
    const id = v.memberId!;
    if (!vorher && jetzt) {
      const neu =
        warWeg.has(id) &&
        (v.origin === 'sign-up' ||
          (nrIn(v.current?.fields) !== null && nrIn(v.current?.fields) !== nrBeimGehen.get(id)));
      if (!dazu.has(id) || neu) {
        dazu.set(id, v.meta!.createdDate!);
        if (v.origin === 'default') vonHand.add(id);
        else vonHand.delete(id);
      }
      warWeg.delete(id);
    }
    // Erst vorgemerkt, dann entfernt: Wann und wer steht im ersten Eintrag, die Antworten zuletzt im zweiten.
    const zuletzt = v.previous?.fields ?? {};
    if (!jetzt && Object.keys(zuletzt).length) wegFelder.set(id, zuletzt);
    if (!vorher && !jetzt && v.previous?.membershipStatus && !weg.has(id)) weg.set(id, v);
    if (vorher && !jetzt) {
      weg.set(id, v);
      warWeg.add(id);
      nrBeimGehen.set(id, nrIn(v.previous?.fields));
    }
  }

  /** Der Anmeldetag: Verlauf, dann die Zeile des Formulars (H3, `anmeldetagZeile`), zuletzt das Eintrittsdatum. */
  const aufFeld = nachName.get(AUFSCHLUESSELUNG_NAME)?.id;
  const anmeldetag = (id: number, werte: Werte, eintritt?: string | null) =>
    tag(dazu.get(id)) ??
    (aufFeld === undefined ? null : anmeldetagAus(werte[aufFeld])) ??
    tag(eintritt);

  // Ist nur das Entfernen zu sehen (der Verlauf davor fehlt), war es der Link in der Mail – nur er merkt vor.
  const selbstGegangen = (id: number, v: VerlaufRoh | undefined) =>
    !v || v.previous?.membershipStatus === VORGEMERKT || v.meta?.createdPerson?.id === id;

  const mitglieder: ListenMitglied[] = [];
  const absagen: Absage[] = [];
  const da = new Set<number>();
  for (const m of roh) {
    if (typeof m.personId !== 'number' || leitung.has(m.groupTypeRoleId ?? -1)) continue;
    da.add(m.personId);
    const werte: Werte = {};
    for (const f of m.fields ?? []) {
      const id = Number(f.id);
      const w = lesbar(felder.get(id), f.value);
      if (w !== null) werte[id] = w;
    }
    const attr = m.person?.domainAttributes;
    const p = personen.get(m.personId);
    // Beendet oder zum Löschen vorgemerkt, aber noch in der Liste von ChurchTools: eine Absage – so bleiben Name und
    // Zahlung sichtbar.
    const vorgemerkt = m.groupMemberStatus === VORGEMERKT;
    if (m.memberEndDate || vorgemerkt) {
      const v = vorgemerkt ? weg.get(m.personId) : undefined;
      const war = statusAus(v ? v.previous?.membershipStatus : m.groupMemberStatus);
      absagen.push({
        personId: m.personId,
        name: p?.name || m.person?.title || `Person ${m.personId}`,
        am: tag(v?.meta?.createdDate) ?? tag(m.memberEndDate) ?? '',
        selbst: vorgemerkt && selbstGegangen(m.personId, v),
        warVorher: war === 'sonst' ? 'aktiv' : war,
        werte,
        angemeldetAm: anmeldetag(m.personId, werte, m.memberStartDate),
        email: p?.email ?? null,
        geburtstag: p?.geburtstag ?? null,
      });
      continue;
    }
    mitglieder.push({
      personId: m.personId,
      vor: attr?.firstName ?? m.person?.title ?? '',
      nach: attr?.lastName ?? '',
      status: statusAus(m.groupMemberStatus),
      warteplatz: m.groupMemberStatus === 'waiting' ? (m.waitinglistPosition ?? null) : null,
      angemeldetAm: anmeldetag(m.personId, werte, m.memberStartDate),
      vonHand: vonHand.has(m.personId),
      email: p?.email ?? null,
      ...(ohneEmail(p) ? { ohneEmail: true as const } : {}),
      geburtstag: p?.geburtstag ?? null,
      adresse: p?.adresse ?? null,
      ...(p?.sexId != null ? { sexId: p.sexId } : {}),
      ...zugangVon(p, moechteZugang?.has(m.personId) ?? null),
      werte,
    });
  }

  for (const [personId, v] of weg) {
    // Wieder dabei (später neu angemeldet) → keine Absage.
    if (da.has(personId)) continue;
    const vorher = v.previous!;
    const werte: Werte = {};
    for (const [name, wert] of Object.entries(wegFelder.get(personId) ?? {})) {
      const f = nachName.get(name);
      // Im Verlauf steht die Auswahl schon als Text – nur leere und nicht angekreuzte weglassen.
      const w = f ? lesbar(f.options?.length ? undefined : f, wert) : null;
      if (f && w !== null) werte[f.id] = w;
    }
    const war = statusAus(vorher.membershipStatus);
    absagen.push({
      personId,
      name: personen.get(personId)?.name || `Person ${personId}`,
      am: tag(v.meta!.createdDate) ?? '',
      selbst: selbstGegangen(personId, v),
      warVorher: war === 'sonst' ? 'aktiv' : war,
      werte,
      angemeldetAm: anmeldetag(personId, werte),
      email: personen.get(personId)?.email ?? null,
      geburtstag: personen.get(personId)?.geburtstag ?? null,
    });
  }
  return { mitglieder, absagen };
}

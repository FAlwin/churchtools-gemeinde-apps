/**
 * **Die Liste der Anmeldungen** (A7-1, Entwurf `a7-anmeldungen-v2`) – aus den Mitgliedern der Gruppe und ihrem
 * Verlauf, ohne Oberfläche. Gemessen 19.10.2026 (`messung-a7-2026-10-19.md`):
 *
 * - `GET /groups/{id}/members`: Gruppenfelder je Nummer; Auswahl-Felder als **Options-ID** (`'96'`), Ankreuzen `'1'`/`'0'`.
 * - `GET /groups/{id}/members/history`: jede Änderung `previous → current`, Felder **mit Namen** und lesbar. Absagen
 *   (`active|waiting → null`) behalten alle Antworten; der **Anmeldetag** steht im Eintrag, mit dem jemand dazukam –
 *   `memberStartDate` wird beim Nachrücken auf den Tag des Nachrückens gesetzt.
 *
 * Zusammengehalten wird eine Anmeldung über die Anmelde-Nr. (A6-5a); ohne Nr. (vor dem 17.10.2026) steht jede Person
 * für sich. Was es einmal je Anmeldung gibt (Kontakt, Unterschrift, Betrag …), steht bei der ersten Person (Variante A,
 * `senden.ts`) – hat sie abgesagt, kommt es aus dem Verlauf.
 */
import { tagPunkt } from '../ct/datum';
import { ohneEmail } from '../ct/personEmail';
import type { AdresseAntwort } from './adresse';
import {
  alterAm,
  ctAblage,
  ctZusatzSpalten,
  nurText,
  SYSTEMFELDER,
  type Feld,
  type OeffentlicheEinstellungen,
} from './formular';
import { wahlAntworten } from './bedingungen';
import { rohWert } from './feldwert';
import { freiAnzeige, freiSchluessel } from './freieAntwort';
import { centAusEuroText, kannEtwasKosten } from './preis';
import { eigeneZahlungArt, istEigeneZahlung } from './zahlung';
import { listeGelesen, listeGelesenText, type ListeGelesen } from './zeilenListe';
import { zugangZustand, type EinladungStatus, type ZugangZustand } from './zugangStatus';

/** Im Verlauf stehen die Felder mit ihrem Namen – so heißt die Anmelde-Nr. dort. */
const NR_NAME = SYSTEMFELDER.find((f) => f.id === 'nr')!.name;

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

/** Ein Mitglied, wie Liste und Nachprüfung es brauchen. */
export interface ListenMitglied {
  personId: number;
  vor: string;
  nach: string;
  status: 'aktiv' | 'wartet' | 'sonst';
  warteplatz: number | null;
  /** Tag der Anmeldung (`YYYY-MM-DD`) aus dem Verlauf, sonst das Eintrittsdatum. */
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
  /** Tag der Absage (`YYYY-MM-DD`). */
  am: string;
  /** Selbst abgesagt (Link in der Mail) – sonst vom Team entfernt. */
  selbst: boolean;
  warVorher: 'aktiv' | 'wartet';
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

const tag = (iso: string | null | undefined) =>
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
  const nrBeimGehen = new Map<number, unknown>();
  const nrIn = (f: Record<string, unknown> | null | undefined) => f?.[NR_NAME] ?? null;
  for (const v of reihe) {
    const vorher = v.previous?.membershipStatus ?? null;
    const jetzt = v.current?.membershipStatus ?? null;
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
    if (vorher && !jetzt) {
      weg.set(id, v);
      warWeg.add(id);
      nrBeimGehen.set(id, nrIn(v.previous?.fields));
    }
  }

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
    // Beendet, aber noch in der Liste von ChurchTools: wie eine Absage – so bleiben Name und Zahlung sichtbar.
    if (m.memberEndDate) {
      absagen.push({
        personId: m.personId,
        name: p?.name || m.person?.title || `Person ${m.personId}`,
        am: tag(m.memberEndDate) ?? '',
        selbst: false,
        warVorher: m.groupMemberStatus === 'waiting' ? 'wartet' : 'aktiv',
        werte,
        angemeldetAm: tag(dazu.get(m.personId)) ?? tag(m.memberStartDate),
        email: p?.email ?? null,
        geburtstag: p?.geburtstag ?? null,
      });
      continue;
    }
    mitglieder.push({
      personId: m.personId,
      vor: attr?.firstName ?? m.person?.title ?? '',
      nach: attr?.lastName ?? '',
      status:
        m.groupMemberStatus === 'active'
          ? 'aktiv'
          : m.groupMemberStatus === 'waiting'
            ? 'wartet'
            : 'sonst',
      warteplatz: m.groupMemberStatus === 'waiting' ? (m.waitinglistPosition ?? null) : null,
      angemeldetAm: tag(dazu.get(m.personId)) ?? tag(m.memberStartDate),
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
    for (const [name, wert] of Object.entries(vorher.fields ?? {})) {
      const f = nachName.get(name);
      // Im Verlauf steht die Auswahl schon als Text – nur leere und nicht angekreuzte weglassen.
      const w = f ? lesbar(f.options?.length ? undefined : f, wert) : null;
      if (f && w !== null) werte[f.id] = w;
    }
    absagen.push({
      personId,
      name: personen.get(personId)?.name || `Person ${personId}`,
      am: tag(v.meta!.createdDate) ?? '',
      selbst: v.meta?.createdPerson?.id === personId,
      warVorher: vorher.membershipStatus === 'waiting' ? 'wartet' : 'aktiv',
      werte,
      angemeldetAm: tag(dazu.get(personId)),
      email: personen.get(personId)?.email ?? null,
      geburtstag: personen.get(personId)?.geburtstag ?? null,
    });
  }
  return { mitglieder, absagen };
}

// ── Anmeldungen (über die Anmelde-Nr.) ──────────────────────────────────────────────────────────

export interface ListenPerson {
  personId: number;
  vor: string;
  nach: string;
  /** Alter am ersten Tag der Veranstaltung (wie bei den Preisen). */
  alter: number | null;
  geburtstag: string | null;
  status: 'aktiv' | 'wartet';
  warteplatz: number | null;
  /** E-Mail-Adresse der Person in ChurchTools (A7-5: an wen die Rundmail je Anmeldung geht). */
  email: string | null;
  /** Gelesen und ohne E-Mail (E69) – wie `ListenMitglied.ohneEmail`. */
  ohneEmail?: true;
  /** Straße, PLZ, Ort aus dem Profil (F4b). */
  adresse: AdresseAntwort | null;
  /** Anrede aus dem Profil (E77). */
  sexId?: number | null;
  /** Zugang zu ChurchTools (L5) – wie `ListenMitglied.zugang`. */
  zugang?: ZugangZustand;
  werte: Werte;
}

/**
 * **Eine Zahlung** (A7-2/A7-3) – die der Anmeldung (bei der ersten Person) und je Nachgerückter bzw. später dazu
 * angemeldeter Person (A7-4b) eine eigene (Alwin, 19.10.2026: „als ob ein Kind neu angemeldet wurde“). Steht in den Feldern „Betrag“, „Aufschlüsselung“, „Bezahlt“ …
 * der Person, bei der sie liegt.
 */
export interface Zahlung {
  /** Bei wem sie steht – `null`, wenn die Person abgesagt hat (dann aus dem Verlauf, nur zum Ansehen). */
  personId: number | null;
  wofuer: 'anmeldung' | 'nachgerueckt' | 'dazu' | 'zurueck';
  /** Vorname der Person, bei der sie steht. */
  name: string;
  betragCent: number | null;
  aufschluesselung: string | null;
  bezahlt: boolean;
  bezahltAm: string | null;
  zahlart: string | null;
  /** Kostet etwas, wer sie trägt, hat einen Platz, und „Bezahlt“ ist nicht angekreuzt. */
  offen: boolean;
}

export interface ListenAnmeldung {
  /** Anmelde-Nr., ohne Nr. `p<Person>`. */
  schluessel: string;
  nr: string | null;
  /** „Angemeldet von“, sonst die erste Person. */
  wer: string;
  email: string | null;
  angemeldetAm: string | null;
  /** Die erste Person wurde vom Team eingetragen (A7-4). */
  vonHand: boolean;
  /** Die erste Person (mit Betrag, Kontakt …) zuerst. */
  personen: ListenPerson[];
  abgesagt: Absage[];
  /** Was es einmal je Anmeldung gibt – bei der ersten Person, nach ihrer Absage aus dem Verlauf. */
  einmal: Werte;
  einmalAusVerlauf: boolean;
  /** Die Zahlung der Anmeldung zuerst, dann die eigenen der Nachgerückten. Leer, wenn nichts kostet und nichts steht. */
  zahlungen: Zahlung[];
  /** Alle Zahlungen zusammen; `null`, wenn keine einen Betrag hat. */
  betragCent: number | null;
  /** Aufschlüsselung, Tag und Zahlart der Zahlung der Anmeldung (für Liste und Mail). */
  aufschluesselung: string | null;
  /** Alle Zahlungen mit Betrag sind bezahlt. */
  bezahlt: boolean;
  bezahltAm: string | null;
  zahlart: string | null;
  /** Bei wem die Zahlung der Anmeldung steht – `null`, wenn die Person abgesagt hat (dann aus dem Verlauf). */
  zahlungBei: number | null;
  /** Mindestens eine Zahlung ist offen. */
  zahlungOffen: boolean;
}

/**
 * Feldnummern dessen, was es einmal je Anmeldung gibt (Systemfelder und Felder der Anmeldung) – auch für die Übergabe,
 * wenn die erste Person absagt (A7-3).
 */
export function einmalFelder(e: OeffentlicheEinstellungen): number[] {
  const ids = (['kontakt', 'betrag', 'aufschluesselung', 'auswahl', 'extras'] as const).map(
    (k) => e.ctFelder[k],
  );
  for (const f of e.formular.anmeldung) {
    ids.push(e.ctFelder[f.id]);
    for (const z of ctZusatzSpalten(f)) ids.push(e.ctFelder[z.schluessel]);
  }
  return ids.filter((x): x is number => typeof x === 'number');
}

const euro = (w: string | undefined) => (w === undefined ? null : centAusEuroText(w));

/**
 * **Die Anmeldungen einer Veranstaltung** – eine je Anmelde-Nr., ohne Nr. eine je Person. `stichtag`: erster Tag der
 * Veranstaltung (für das Alter), sonst heute.
 */
export function anmeldungenAus(
  e: OeffentlicheEinstellungen,
  stand: Mitgliederstand,
  stichtag: string,
): ListenAnmeldung[] {
  const nrFeld = e.ctFelder.nr;
  const nrVon = (w: Werte) => (nrFeld === undefined ? undefined : w[nrFeld]) || null;
  const einmal = einmalFelder(e);
  const traegt = (w: Werte) => einmal.some((id) => w[id] !== undefined);

  const gruppen = new Map<string, ListenMitglied[]>();
  for (const m of stand.mitglieder) {
    if (m.status === 'sonst') continue;
    const k = nrVon(m.werte) ?? `p${m.personId}`;
    gruppen.set(k, [...(gruppen.get(k) ?? []), m]);
  }

  const kostet = kannEtwasKosten(e.preis);
  const liste: ListenAnmeldung[] = [];
  for (const [schluessel, ms] of gruppen) {
    const nr = nrVon(ms[0].werte);
    const abgesagt = nr ? stand.absagen.filter((a) => nrVon(a.werte) === nr) : [];
    const aufVon = (w: Werte) =>
      e.ctFelder.aufschluesselung === undefined ? undefined : w[e.ctFelder.aufschluesselung];
    // Eine eigene Zahlung (nachgerückt A7-3, dazu angemeldet A7-4b) macht die Person nicht zur ersten.
    const erste = ms.find((m) => traegt(m.werte) && !istEigeneZahlung(aufVon(m.werte)));
    // Hat die erste Person abgesagt, steht das Einmalige nur noch im Verlauf (die neueste Absage, die es trägt).
    const ausVerlauf = erste
      ? undefined
      : [...abgesagt].sort((a, b) => b.am.localeCompare(a.am)).find((a) => traegt(a.werte));
    const w = erste?.werte ?? ausVerlauf?.werte ?? {};
    const reihe = erste ? [erste, ...ms.filter((m) => m !== erste)] : ms;
    const personen: ListenPerson[] = reihe.map((m) => ({
      personId: m.personId,
      vor: m.vor,
      nach: m.nach,
      alter: m.geburtstag ? alterAm(m.geburtstag.slice(0, 10), stichtag) : null,
      geburtstag: m.geburtstag,
      status: m.status === 'wartet' ? 'wartet' : 'aktiv',
      warteplatz: m.warteplatz,
      email: m.email,
      ...(m.ohneEmail ? { ohneEmail: true as const } : {}),
      adresse: m.adresse,
      ...(m.sexId != null ? { sexId: m.sexId } : {}),
      ...(m.zugang ? { zugang: m.zugang } : {}),
      werte: m.werte,
    }));
    const kontakt = e.ctFelder.kontakt === undefined ? undefined : w[e.ctFelder.kontakt];
    const hatPlatz = (id: number | null) =>
      id === null
        ? personen.some((p) => p.status === 'aktiv')
        : personen.some((p) => p.personId === id && p.status === 'aktiv');
    const zahlungAus = (
      werte: Werte,
      personId: number | null,
      wofuer: Zahlung['wofuer'],
      name: string,
      platz: boolean,
    ): Zahlung => {
      const f = e.ctFelder;
      const betragCent = f.betrag === undefined ? null : euro(werte[f.betrag]);
      const bezahlt = f.bezahlt !== undefined && werte[f.bezahlt] === '1';
      return {
        personId,
        wofuer,
        name,
        betragCent,
        aufschluesselung: aufVon(werte) ?? null,
        bezahlt,
        bezahltAm:
          (f.bezahltAm === undefined ? undefined : werte[f.bezahltAm]?.slice(0, 10)) ?? null,
        zahlart: (f.zahlart === undefined ? undefined : werte[f.zahlart]) ?? null,
        offen: kostet && betragCent !== null && betragCent > 0 && !bezahlt && platz,
      };
    };
    // Ohne Einmaliges (z. B. ältere Anmeldung ohne Betrag) die erste Person der Zeile.
    const zahlungBei = ausVerlauf ? null : (erste ?? reihe[0]).personId;
    const haupt = zahlungAus(
      w,
      zahlungBei,
      'anmeldung',
      ausVerlauf ? ausVerlauf.name.split(' ')[0] : reihe[0].vor,
      hatPlatz(null),
    );
    const eigene = reihe
      .filter(
        (m) =>
          m.personId !== zahlungBei &&
          e.ctFelder.betrag !== undefined &&
          m.werte[e.ctFelder.betrag] !== undefined,
      )
      .map((m) =>
        zahlungAus(
          m.werte,
          m.personId,
          eigeneZahlungArt(aufVon(m.werte)) ?? 'anmeldung',
          m.vor,
          hatPlatz(m.personId),
        ),
      );
    const zahlungen =
      kostet || haupt.betragCent !== null || eigene.length ? [haupt, ...eigene] : [];
    const mitBetrag = zahlungen.filter((z) => z.betragCent !== null && z.betragCent > 0);
    const angemeldet = ms
      .map((m) => m.angemeldetAm)
      .filter((x): x is string => !!x)
      .sort()[0];
    liste.push({
      schluessel,
      nr,
      wer: kontakt || `${reihe[0].vor} ${reihe[0].nach}`.trim(),
      email: reihe.find((m) => m.email)?.email ?? null,
      angemeldetAm: angemeldet ?? null,
      vonHand: reihe[0]?.vonHand ?? false,
      personen,
      abgesagt,
      einmal: w,
      einmalAusVerlauf: !!ausVerlauf,
      zahlungen,
      betragCent: zahlungen.some((z) => z.betragCent !== null)
        ? zahlungen.reduce((summe, z) => summe + (z.betragCent ?? 0), 0)
        : null,
      aufschluesselung: haupt.aufschluesselung,
      bezahlt: mitBetrag.length > 0 && mitBetrag.every((z) => z.bezahlt),
      bezahltAm: haupt.bezahltAm,
      zahlart: haupt.zahlart,
      zahlungBei,
      zahlungOffen: zahlungen.some((z) => z.offen),
    });
  }
  return liste.sort(
    (a, b) =>
      (a.angemeldetAm ?? '9').localeCompare(b.angemeldetAm ?? '9') ||
      a.wer.localeCompare(b.wer, 'de'),
  );
}

/** Die Zahlen oben im Reiter. */
export interface ListenZahlen {
  belegt: number;
  wartend: number;
  /** Wartende, aus deren Anmeldung schon jemand einen Platz hat (`GrenzZahlen`). */
  nachzuegler: number;
  /** Anmeldungen mit mindestens einer Person mit Platz. */
  anmeldungen: number;
  kostet: boolean;
  offenCent: number;
  offen: number;
  eingegangenCent: number;
}

export function listenZahlen(e: OeffentlicheEinstellungen, liste: ListenAnmeldung[]): ListenZahlen {
  const z: ListenZahlen = {
    belegt: 0,
    wartend: 0,
    nachzuegler: 0,
    anmeldungen: 0,
    kostet: kannEtwasKosten(e.preis),
    offenCent: 0,
    offen: 0,
    eingegangenCent: 0,
  };
  for (const a of liste) {
    const aktiv = a.personen.filter((p) => p.status === 'aktiv').length;
    z.belegt += aktiv;
    z.wartend += a.personen.length - aktiv;
    if (aktiv) {
      z.anmeldungen++;
      z.nachzuegler += a.personen.length - aktiv;
    }
    if (a.zahlungOffen) z.offen++;
    for (const zahlung of a.zahlungen) {
      if (zahlung.offen) z.offenCent += zahlung.betragCent ?? 0;
      if (zahlung.bezahlt) z.eingegangenCent += zahlung.betragCent ?? 0;
    }
  }
  return z;
}

// ── Antworten zum Ansehen ─────────────────────────────────────────────────────────────────────

/**
 * Eine Antwort, wie das Fenster sie zeigt. `striche`: Daten der Unterschrift (`unterschrift.ts`); `liste`: die Liste mit
 * Zeilen aus „(Daten)“ (F6c) – dann zeigt das Fenster eine kleine Tabelle.
 */
export interface AntwortZeile {
  frage: string;
  text: string;
  striche?: string;
  liste?: ListeGelesen;
}

/**
 * **Die Antworten zu den Feldern eines Bereichs** – nur Fragen mit eigener Spalte in ChurchTools (Name, E-Mail und
 * Geburtsdatum zeigt das Fenster aus der Person). Unbeantwortete fallen weg, ausgeblendete Felder mit Antwort
 * bleiben (die Antwort steht ja da).
 */
export function antwortZeilen(
  felder: Feld[],
  werte: Werte,
  ctFelder: OeffentlicheEinstellungen['ctFelder'],
): AntwortZeile[] {
  const zeilen: AntwortZeile[] = [];
  for (const f of felder) {
    if (nurText(f.typ) || ctAblage(f).ort !== 'gruppenfeld') continue;
    const id = ctFelder[f.id];
    const w = id === undefined ? undefined : werte[id];
    if (f.typ === 'unterschrift') {
      const daten = ctZusatzSpalten(f)[0];
      const did = ctFelder[daten.schluessel];
      const striche = did === undefined ? undefined : werte[did];
      if (w || striche) zeilen.push({ frage: f.frage, text: w ?? '', striche });
      continue;
    }
    const liste = listeVon(f, werte, ctFelder);
    if (liste) {
      zeilen.push({ frage: f.frage, text: '', liste });
      continue;
    }
    const text = antwortText(f, werte, ctFelder);
    if (text !== null) zeilen.push({ frage: f.frage, text });
  }
  return zeilen;
}

/** Wert einer weiteren Spalte eines Felds (`<Feld-ID>.daten`, `.summe` …). */
const zusatzWert = (
  werte: Werte,
  ctFelder: OeffentlicheEinstellungen['ctFelder'],
  schluessel: string,
) => {
  const id = ctFelder[schluessel];
  return id === undefined ? undefined : werte[id];
};

/**
 * **Die Liste mit Zeilen einer Antwort** (F6c, E1) – aus der Spalte „(Daten)“ über `listeGelesen`. `null`, wenn das
 * Feld keine Liste ist oder die Daten fehlen bzw. nicht lesbar sind (ältere oder von Hand geänderte Einträge) – dann
 * steht der lesbare Text da (`antwortText`).
 */
export function listeVon(
  f: Feld,
  werte: Werte,
  ctFelder: OeffentlicheEinstellungen['ctFelder'],
): ListeGelesen | null {
  if (f.typ !== 'liste' || !f.liste || ctAblage(f).ort !== 'gruppenfeld') return null;
  return listeGelesen(f.liste, listeDatenText(f, werte, ctFelder));
}

/** Der Text der Spalte „(Daten)“ einer Liste (`<Feld-ID>.daten`) – Lesen (`listeVon`) und Regeln (`antwortenAus`). */
export function listeDatenText(
  f: Feld,
  werte: Werte,
  ctFelder: OeffentlicheEinstellungen['ctFelder'],
): string | undefined {
  return zusatzWert(werte, ctFelder, `${f.id}.daten`);
}

/**
 * **Die Summe einer Liste** (F6c, E58) – aus „(Daten)“ (`listeVon`), damit auch Einträge zählen, die vor dem
 * Einschalten von „Summe zeigen“ kamen; ohne lesbare Daten das Zahl-Feld „… – Summe …“ in ChurchTools. `null` ohne
 * „Summe zeigen“ oder ohne Wert. Die EINE Quelle für Zelle, Sortierung, Filter und Summenzeile.
 */
export function listenSummeVon(
  f: Feld,
  werte: Werte,
  ctFelder: OeffentlicheEinstellungen['ctFelder'],
): number | null {
  if (f.typ !== 'liste' || !f.liste || !f.liste.spalten.some((s) => s.summe)) return null;
  const g = listeVon(f, werte, ctFelder);
  if (g) return g.summe;
  const t = zusatzWert(werte, ctFelder, `${f.id}.summe`)?.trim();
  const n = t ? Number(t) : NaN;
  return Number.isFinite(n) ? n : null;
}

/**
 * **Eine Antwort als Text** – wie das Fenster sie zeigt, die Druckliste sie druckt (A8) und die Tabelle sie zeigt:
 * Ankreuzen als „ja“, Datum deutsch, Mehrfachauswahl mit `MEHRFACH_TRENNER`, sonst der lesbare Wert; `null`, wenn nichts beantwortet
 * ist oder das Feld keine eigene Spalte in ChurchTools hat. Die freie Antwort (F3) steht hier als ihr Text, wie eine
 * eigene Antwort („FeG Siegburg“ statt „Andere Gemeinde“, Alwin 16.11.2026) – für die Regeln gilt `antwortRoh`. Eine
 * Liste mit Zeilen (F6) steht als Text aus „(Daten)“ (`listeVon`), sonst wie in ChurchTools.
 */
export function antwortText(
  f: Feld,
  werte: Werte,
  ctFelder: OeffentlicheEinstellungen['ctFelder'],
): string | null {
  // F6c: Die Liste aus „(Daten)“ – auch wenn jemand den lesbaren Text in ChurchTools geändert oder geleert hat.
  const liste = listeVon(f, werte, ctFelder);
  if (liste) return listeGelesenText(liste);
  const roh = antwortRoh(f, werte, ctFelder);
  if (roh === null) return null;
  const tid = ctFelder[freiSchluessel(f.id)];
  const text = tid === undefined ? undefined : werte[tid];
  if (f.typ === 'date') return tag(roh) ? tagPunkt(roh) : roh;
  if (f.typ !== 'multi') return f.typ === 'check' ? roh : freiAnzeige(f, roh, text);
  // Mehrfachauswahl: nur umschreiben, wenn jede Antwort erkannt ist (sonst steht der Text aus ChurchTools da).
  const teile = mehrfachAntworten(f, roh);
  return teile.join(MEHRFACH_TRENNER) === roh
    ? teile.map((a) => freiAnzeige(f, a, text)).join(MEHRFACH_TRENNER)
    : roh;
}

/**
 * **Eine Antwort, wie sie in ChurchTools steht** – die freie Antwort als ihre Beschriftung (F3). Für die Regeln
 * (`antwortenAus`: Bedingungen, Nachprüfung, „Person dazu“); angezeigt wird `antwortText`.
 */
export function antwortRoh(
  f: Feld,
  werte: Werte,
  ctFelder: OeffentlicheEinstellungen['ctFelder'],
): string | null {
  if (nurText(f.typ) || ctAblage(f).ort !== 'gruppenfeld') return null;
  const id = ctFelder[f.id];
  const w = id === undefined ? undefined : werte[id];
  if (w === undefined) return null;
  if (f.typ === 'check') return 'ja';
  if (f.typ !== 'multi') return w;
  // Nur wenn jede Antwort erkannt ist – eine aus dem Formular entfernte Antwort verschwände sonst still.
  const teile = mehrfachAntworten(f, w);
  return teile.join(', ').length === w.length ? teile.join(MEHRFACH_TRENNER) : w;
}

/**
 * Wie Fenster, Druckliste und Tabelle die Antworten einer Mehrfachauswahl trennen – ChurchTools trennt mit Komma, und
 * Antworten wie „Fr, 14.05.“ enthalten selbst eins („Fr, 14.05., Sa, 15.05.“ las sich schwer, U2-1).
 */
export const MEHRFACH_TRENNER = ' · ';

/**
 * **Welche bekannten Namen in einem Text mit Trenner stehen** – ChurchTools hält Mehrfachauswahl und Extras als Text
 * „A, B“. Gesucht wird jeder Name als ganzes Stück, damit „Sa, abends“ oder „Bettwäsche, Handtuch“ nicht am eigenen
 * Komma zerfällt. Grenze: Überlappen sich zwei Namen („Bettwäsche“ und „Bettwäsche, Handtuch“), gilt mit dem längeren
 * auch der kürzere als gewählt.
 */
export function ganzeStuecke(
  bekannt: readonly string[],
  text: string | null | undefined,
  trenner = ', ',
): string[] {
  if (!text) return [];
  const rein = `${trenner}${text}${trenner}`;
  return bekannt.filter((a) => rein.includes(`${trenner}${a}${trenner}`));
}

/**
 * **Die gewählten Antworten einer Mehrfachauswahl** – aus dem Text in ChurchTools („Fr, Sa“, A0) oder aus `antwortText`
 * („Fr · Sa“; davon zählt die Summenzeile).
 */
export function mehrfachAntworten(f: Feld, text: string | null): string[] {
  const trenner = text?.includes(MEHRFACH_TRENNER) ? MEHRFACH_TRENNER : ', ';
  return ganzeStuecke([...wahlAntworten(f), ...(f.verborgen ?? [])], text, trenner);
}

/**
 * **Die Teile einer angezeigten Mehrfachauswahl** (`antwortText`) – für die Summenzeile. Der Text einer freien
 * Antwort (F3) ist keine bekannte Antwort, zählt aber als eigene („Fotos machen 1“); ist gar nichts erkannt, zählt
 * der ganze Text.
 */
export function mehrfachAnzeigeTeile(f: Feld, text: string): string[] {
  if (text.includes(MEHRFACH_TRENNER)) return text.split(MEHRFACH_TRENNER);
  const bekannt = mehrfachAntworten(f, text);
  return bekannt.length ? bekannt : [text];
}

// ── Ohne Anmeldeformular (Messung `messung-publicgroup-2026-12-11.md`, E120) ─────────────────────

/**
 * Seit diesem Tag schreibt jede Anmeldung der Erweiterung eine **Anmelde-Nr.** (A6-5a, #612) – das Formular, „Von
 * Hand“ und später die Seite „Anmelden“ (Paket L). Ältere Anmeldungen haben keine; sie fielen sonst alle auf.
 */
export const ANMELDE_NR_SEIT = '2026-10-17';

/**
 * **An der Erweiterung vorbei angemeldet** (E120): ohne Anmelde-Nr., obwohl die Veranstaltung das Feld hat und die
 * Anmeldung nach `ANMELDE_NR_SEIT` kam. So sieht eine Anmeldung über die ChurchTools-eigene Seite
 * `/publicgroup/{id}` aus (gemessen 11.12.2026: `origin: sign-up`, Nr. leer) – oder eine Person, die jemand direkt in
 * ChurchTools eingetragen hat. Beiden fehlen Preis, Angaben und die Mail ans Team. Sperren lässt sich das nicht: Die
 * CT-Seite nutzt dieselben Schnittstellen wie das Formular. **Die eine Regel** für Nachprüfung und Start
 * („Braucht deine Aufmerksamkeit“) – nicht nachbauen.
 */
export function ohneFormular(e: OeffentlicheEinstellungen, a: ListenAnmeldung): boolean {
  return (
    e.ctFelder.nr !== undefined &&
    a.nr === null &&
    a.angemeldetAm !== null &&
    a.angemeldetAm >= ANMELDE_NR_SEIT
  );
}

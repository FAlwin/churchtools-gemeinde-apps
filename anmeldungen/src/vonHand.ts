/**
 * **Anmeldung von Hand schreiben** (A7-4a) – nach der Messung vom 19.10.2026 (`messung-a7`, „Anmeldung von Hand“):
 * - Suchen: `GET /search?query=…&domain_types[]=person` liefert nur Name und Nummer; Geburtstag und E-Mail kommen aus
 *   `GET /persons?ids[]=…`.
 * - Neu anlegen: `POST /persons` mit den Vorgaben der Veranstaltung (Status, Standort, Bereich) und der Zustimmung zum
 *   Datenschutz („außerhalb ChurchTools“, von der Person selbst oder einem Elternteil). Gleicher Name → 400 mit
 *   `args.duplicatePersonId`, nichts angelegt; `force=true` legt trotzdem an – nur auf ausdrücklichen Wunsch.
 * - Eintragen: `PUT /groups/{id}/members/{personId}` mit Rolle, Status, Warteplatz, Feldern und `only_add: true` –
 *   ist die Person inzwischen doch dabei, lehnt ChurchTools ab (403), statt ihre Anmeldung zu überschreiben
 *   (gemessen 28.10.2026; Ändern per `PUT` ist veraltet).
 * - ChurchTools selbst schickt dabei keine Mail; sind die Abläufe eingerichtet (A9-1), schickt die Routine die
 *   Bestätigung bzw. die Wartelisten-Mitteilung. Jeder Schritt wird nachgelesen.
 */
import { ctAnfrage, ctDaten } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import type { HandPlatz } from '@shared/anmeldung/vonHand';
import { NichtUebernommen, neuePersonVorgaben, teilnehmerRolle } from './einrichten';
import type { Begrenzung } from '@shared/anmeldung/begrenzung';
import { mitNachziehen } from './begrenzungNachziehen';
import { platzSchaffen, sperreOeffnen, type PlatzDa } from './grenzeAnheben';
import type { NeuePersonVorgaben } from '@shared/anmeldung/vorbereiten';
import { angemeldeteId } from '@ui/ct/ich';
import { personenRoh } from './mitglieder';
import { personenSuchen, type Gefunden } from '@ui/ct/personen';
import { mitgliedAnlegen, mitgliedEntfernen, mitgliedOderNichts } from '@ui/ct/mitglieder';
import { VORGEMERKT } from '@shared/anmeldung/mitgliederstand';
import {
  ADRESSE_TEILE,
  adresseAus,
  adresseVonPerson,
  adresseWerte,
  type AdresseAntwort,
} from '@shared/anmeldung/adresse';
import { ANREDE_CT } from '@shared/anmeldung/anrede';

/** Vor- und Nachname der angemeldeten Person – für den Vermerk „Unterschrift auf Papier“. */
export async function meinName(): Promise<string> {
  const ich = await ctDaten<{ firstName?: unknown; lastName?: unknown } | null>('/whoami');
  angemeldeteId(ich);
  return [ich?.firstName, ich?.lastName]
    .filter((x): x is string => typeof x === 'string')
    .join(' ')
    .trim();
}

// Die Suche liegt seit O6 (23.10.2026) in `ui/ct/personen`, die Oberfläche dazu in `ui/bedienung/PersonenSuche`.
export type { Gefunden } from '@ui/ct/personen';

const gleich = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();

/** **Gibt es schon jemanden mit diesem Namen?** – wie ChurchTools Doppelte erkennt (gemessen: am Namen). */
export async function gleichNamige(vor: string, nach: string): Promise<Gefunden[]> {
  return (await personenSuchen(`${vor} ${nach}`)).filter(
    (p) => gleich(p.vor, vor) && gleich(p.nach, nach),
  );
}

/** ChurchTools kennt schon eine Person mit diesem Namen (vielleicht eine, die man nicht sehen darf). */
export class GibtEsSchon extends ApiError {
  constructor(readonly personId: number | null) {
    super(400, 'In ChurchTools gibt es schon eine Person mit diesem Namen.');
    this.name = 'GibtEsSchon';
  }
}

/** Eine neue Person, wie das Team sie aufnimmt. */
export interface NeuePerson {
  vor: string;
  nach: string;
  geburtstag: string | null;
  email: string | null;
  /** Wer dem Datenschutz zugestimmt hat (außerhalb ChurchTools). */
  zugestimmt: 'selbst' | 'eltern';
}

/** `whoId` der Zustimmung (gemessen 19.10.2026): 1 die Person selbst, 2 ein Elternteil. */
const WER_STIMMT_ZU = { selbst: 1, eltern: 2 } as const;
/** `typeId` 3: außerhalb von ChurchTools (Telefon, Papier). */
const AUSSERHALB = 3;

/**
 * **Eine neue Person in ChurchTools anlegen** – die eine Stelle dafür (Von Hand und „Person eintragen“ bei den Nachweisen,
 * N4). `v`: Status, Standort, Bereich (Von Hand: die der Veranstaltung; Nachweise: die der Gemeinde). Gleicher Name →
 * `GibtEsSchon`; `trotzdem` legt ein Doppel an. Nachgelesen.
 */
export async function personAnlegen(
  v: NeuePersonVorgaben,
  p: NeuePerson,
  heute: string,
  trotzdem: boolean,
): Promise<number> {
  let id: unknown;
  try {
    const r = await ctAnfrage<{ data?: { id?: number } }>(
      `/persons${trotzdem ? '?force=true' : ''}`,
      {
        method: 'POST',
        body: JSON.stringify({
          firstName: p.vor.trim(),
          lastName: p.nach.trim(),
          ...(p.geburtstag ? { birthday: p.geburtstag } : {}),
          ...(p.email?.trim() ? { email: p.email.trim() } : {}),
          statusId: v.statusId,
          campusId: v.campusId,
          departmentIds: [v.departmentId],
          privacyPolicyAgreement: {
            date: heute,
            typeId: AUSSERHALB,
            whoId: WER_STIMMT_ZU[p.zugestimmt],
          },
        }),
      },
    );
    id = r?.data?.id;
  } catch (x) {
    const doppelt =
      x instanceof ApiError && x.status === 400
        ? (x.daten as { args?: { duplicatePersonId?: unknown } } | undefined)?.args
            ?.duplicatePersonId
        : undefined;
    if (doppelt !== undefined && doppelt !== null) throw new GibtEsSchon(Number(doppelt) || null);
    // Das Recht dafür kommt nicht vom Team – Mitarbeiter haben es oft nicht.
    if (x instanceof ApiError && x.status === 403)
      throw new ApiError(
        403,
        'Neue Personen darfst du in ChurchTools nicht anlegen. Bitte jemanden mit diesem Recht darum. Danach findest du die Person hier in der Suche.',
      );
    throw x;
  }
  if (typeof id !== 'number') throw new NichtUebernommen('die neue Person');
  const [neu] = await personenRoh([id]);
  if (!neu || !gleich(neu.firstName ?? '', p.vor) || !gleich(neu.lastName ?? '', p.nach))
    throw new NichtUebernommen('die neue Person');
  return id;
}

interface MitgliedRoh {
  groupMemberStatus?: string;
  waitinglistPosition?: number | null;
  fields?: { id?: unknown; value?: unknown }[];
}

/** Das Mitglied – oder `null`, wenn die Person (noch) nicht in der Gruppe ist (404, gemessen; `@ui/ct/mitglieder`). */
const mitgliedDa = (id: number, personId: number) => mitgliedOderNichts<MitgliedRoh>(id, personId);
const istVorgemerkt = (m: MitgliedRoh | null) => m?.groupMemberStatus === VORGEMERKT;

/** Was von Hand angemeldet wird. */
export interface VonHandPlan {
  /** Die Person aus ChurchTools – oder eine neue (`neu`). */
  person:
    | { art: 'da'; personId: number; geburtstagNachtragen: string | null }
    | { art: 'neu'; neu: NeuePerson; trotzdem: boolean };
  /** Gruppenfelder (`handFelder`) – Mehrfachauswahl als Liste der Options-Nummern (F5c). */
  felder: Record<number, string | string[]>;
  /** Feldnummer der Anmelde-Nr. – damit wird nachgelesen. */
  nrFeld: number | undefined;
  platz: HandPlatz;
  /** G3: die Begrenzung nach Anmeldungen, wenn es eine gibt – danach wird die Grenze in ChurchTools nachgezogen. */
  begrenzung?: Begrenzung;
  /**
   * **Die Adresse ins Profil** (F4c) – `null`: nichts zu schreiben (leer, gleich, oder anders ohne Häkchen).
   * `vorher`: was im Profil stand – „Rückgängig“ stellt es wieder her.
   */
  adresse: { neu: AdresseAntwort; vorher: AdresseAntwort | null } | null;
  /**
   * **Die Anrede ins Profil** (E77) – `sexId` als Text (`'2'` Frau, `'1'` Herr), `null`: nichts zu schreiben. Wie beim
   * Geburtsdatum nur, wenn im Profil noch keine steht (`anredeOffen`) – sonst ist das Feld gesperrt.
   */
  anrede: string | null;
}

export interface VonHandErgebnis {
  personId: number;
  /** Warteplatz laut ChurchTools; `null` = hat einen Platz. */
  warteplatz: number | null;
  /** Nimmt die Person wieder aus der Gruppe (eine neu angelegte Person bleibt in ChurchTools). */
  rueckgaengig: () => Promise<void>;
  /**
   * Die Adresse sollte ins Profil, ist aber nicht angekommen (keine Schreibrechte an der Person, Netz …). Die Anmeldung
   * steht trotzdem – sie ist das Wichtigere.
   */
  adresseFehlt: boolean;
  /** Dasselbe für die Anrede (E77). */
  anredeFehlt: boolean;
}

/** Steht im Profil, was geschrieben wurde? Leere Teile wurden nicht geschickt – die zählen nicht. */
const adresseDa = (soll: AdresseAntwort, ist: AdresseAntwort | null) =>
  ADRESSE_TEILE.every(
    ({ teil }) => !soll[teil].trim() || (ist?.[teil] ?? '') === soll[teil].trim(),
  );

/**
 * **Die Adresse ins Profil schreiben** (F4c) – `PATCH /persons/{id}` mit Straße, PLZ, Ort (laut API-Beschreibung
 * erlaubt, sofern man an der Person schreiben darf), nachgelesen. Wirft bei Fehler oder wenn es nicht ankam.
 * `leerAuch`: auch leere Teile schicken – nur für „Rückgängig“, das den alten Stand (vielleicht ohne Adresse)
 * wiederherstellt.
 */
async function adresseSchreiben(
  personId: number,
  a: AdresseAntwort,
  leerAuch = false,
): Promise<void> {
  const body = leerAuch
    ? Object.fromEntries(ADRESSE_TEILE.map(({ teil, ct }) => [ct, a[teil].trim()]))
    : Object.fromEntries(adresseWerte(a).map(({ ct, wert }) => [ct, wert]));
  await ctAnfrage(`/persons/${personId}`, { method: 'PATCH', body: JSON.stringify(body) });
  const [p] = await personenRoh([personId]);
  const ist = p ? adresseVonPerson(p) : null;
  const ok = leerAuch
    ? ADRESSE_TEILE.every(({ teil }) => (ist?.[teil] ?? '') === a[teil].trim())
    : adresseDa(a, ist);
  if (!ok) throw new NichtUebernommen('die Adresse');
}

/** **Die Anrede ins Profil schreiben** (E77) – `PATCH /persons/{id}` mit `sexId`, nachgelesen. Wirft, wenn es nicht ankam. */
async function anredeSchreiben(personId: number, sexId: string): Promise<void> {
  await ctAnfrage(`/persons/${personId}`, {
    method: 'PATCH',
    body: JSON.stringify({ [ANREDE_CT]: Number(sexId) }),
  });
  const [p] = await personenRoh([personId]);
  if (String(p?.sexId ?? '') !== sexId) throw new NichtUebernommen('die Anrede');
}

/**
 * **Von Hand anmelden** – Platz sicherstellen (`platzSchaffen`: Grenze mit Ja anheben, sonst kommt niemand dazu), Person
 * anlegen (falls neu), eintragen. Scheitert danach etwas, geht die Grenze zurück; eine eben angelegte Person bleibt (sie
 * ist dann beim nächsten Versuch zu finden). „Rückgängig“ setzt auch die Grenze zurück, wenn sie seitdem niemand änderte.
 */
export async function vonHandAnmelden(
  id: number,
  plan: VonHandPlan,
  heute: string,
): Promise<VonHandErgebnis> {
  // G3: Bei „höchstens … Anmeldungen“ zieht jede Änderung die Grenze nach – auch das Zurücknehmen.
  const e = { begrenzung: plan.begrenzung };
  const r = await mitNachziehen(id, e, () => anmelden(id, plan, heute));
  return { ...r, rueckgaengig: () => mitNachziehen(id, e, r.rueckgaengig) };
}

async function anmelden(id: number, plan: VonHandPlan, heute: string): Promise<VonHandErgebnis> {
  // Schon dabei (auch wartend)? Dann nichts überschreiben – das wäre eine andere Anmeldung.
  const schon = plan.person.art === 'da' ? await mitgliedDa(id, plan.person.personId) : null;
  if (schon && !istVorgemerkt(schon))
    throw new ApiError(409, 'Diese Person ist schon bei dieser Veranstaltung angemeldet.');
  const { platz } = plan;
  const da: PlatzDa | null =
    platz.status === 'active'
      ? await platzSchaffen(id, platz.dazu, platz.ja ? platz.anheben : null)
      : null;
  try {
    return await eintragen(id, plan, heute, da);
  } catch (x) {
    await da
      ?.zurueck()
      .catch((y: unknown) => console.warn('Grenze nach Fehler nicht zurückgesetzt', y));
    throw x;
  }
}

/** Die Person, wie sie eingetragen wird: neu angelegt, oder die vorhandene mit nachgetragenem Geburtsdatum. */
async function personFuer(id: number, plan: VonHandPlan, heute: string): Promise<number> {
  if (plan.person.art === 'neu') {
    const v = await neuePersonVorgaben(id);
    if (!v)
      throw new ApiError(
        422,
        'Für neue Personen fehlen Status, Standort oder Bereich. Das legt ein Gruppen-Admin beim Freigeben der Veranstaltung fest.',
      );
    return personAnlegen(v, plan.person.neu, heute, plan.person.trotzdem);
  }
  const { personId, geburtstagNachtragen } = plan.person;
  if (geburtstagNachtragen) {
    await ctAnfrage(`/persons/${personId}`, {
      method: 'PATCH',
      body: JSON.stringify({ birthday: geburtstagNachtragen }),
    }).catch((x: unknown) => {
      if (!(x instanceof ApiError && x.status === 403)) throw x;
      throw new ApiError(
        403,
        'In ChurchTools fehlt bei dieser Person das Geburtsdatum, und du darfst es dort nicht eintragen. Bitte jemanden mit diesem Recht darum. Es ist noch niemand angemeldet.',
      );
    });
    const [p] = await personenRoh([personId]);
    if (p?.birthday?.slice(0, 10) !== geburtstagNachtragen)
      throw new NichtUebernommen('das Geburtsdatum');
  }
  return personId;
}

async function eintragen(
  id: number,
  plan: VonHandPlan,
  heute: string,
  da: PlatzDa | null,
): Promise<VonHandErgebnis> {
  // G3: In ChurchTools steht bei „höchstens … Anmeldungen“ nur die Sperrzahl. Für den Eintrag muss dort ein Platz sein;
  // `mitNachziehen` setzt danach wieder die richtige.
  const oeffnen = plan.begrenzung && da?.belegt != null ? await sperreOeffnen(id, da.belegt) : null;
  const personId = await personFuer(id, plan, heute);
  const rolle = await teilnehmerRolle(id);
  await oeffnen?.();

  const wartet = plan.platz.status === 'waiting';
  // Über den Link abgesagt, in ChurchTools aber erst zum Löschen vorgemerkt (H3): ganz entfernen, sonst lehnt es ab.
  if (plan.person.art === 'da' && istVorgemerkt(await mitgliedDa(id, personId)))
    await mitgliedEntfernen(id, personId);
  await mitgliedAnlegen(id, personId, {
    groupTypeRoleId: rolle,
    groupMemberStatus: plan.platz.status,
    ...(wartet && plan.platz.warteplatz ? { waitinglistPosition: plan.platz.warteplatz } : {}),
    fields: plan.felder,
  });
  const m = await mitgliedDa(id, personId);
  const nr = plan.nrFeld === undefined ? undefined : plan.felder[plan.nrFeld];
  const nrDa =
    nr === undefined ||
    (m?.fields ?? []).some((f) => Number(f.id) === plan.nrFeld && f.value === nr);
  if (!m || m.groupMemberStatus !== plan.platz.status || !nrDa) {
    // Halb übernommen (falscher Status, Nr. fehlt): wieder heraus – ein Fehler lässt nichts halb stehen.
    if (m) await mitgliedEntfernen(id, personId);
    throw new NichtUebernommen('die Anmeldung');
  }
  const warteplatz = wartet ? (m.waitinglistPosition ?? plan.platz.warteplatz) : null;

  // F4c: erst nach dem Eintragen – fehlt das Recht an der Person, steht die Anmeldung trotzdem (sie ist wichtiger).
  let adresseGeschrieben = false;
  let adresseFehlt = false;
  if (plan.adresse) {
    try {
      await adresseSchreiben(personId, plan.adresse.neu);
      adresseGeschrieben = true;
    } catch (x) {
      console.warn('Adresse nicht ins Profil geschrieben', x);
      adresseFehlt = true;
    }
  }
  const adresseVorher = plan.adresse?.vorher ?? null;

  // E77: die Anrede wie die Adresse nach dem Eintragen – `PATCH`, nachgelesen. Nachgetragen wird nur, wo noch keine
  // stand; „Rückgängig“ nimmt sie (wie das nachgetragene Geburtsdatum) nicht zurück.
  let anredeFehlt = false;
  if (plan.anrede) {
    try {
      await anredeSchreiben(personId, plan.anrede);
    } catch (x) {
      console.warn('Anrede nicht ins Profil geschrieben', x);
      anredeFehlt = true;
    }
  }

  return {
    personId,
    warteplatz,
    adresseFehlt,
    anredeFehlt,
    rueckgaengig: async () => {
      await mitgliedEntfernen(id, personId);
      if (await mitgliedDa(id, personId)) throw new NichtUebernommen('das Zurücknehmen');
      await da?.zurueck();
      // Die alte Adresse zurück – auch „keine“ (dann werden die Felder wieder geleert).
      if (adresseGeschrieben)
        await adresseSchreiben(personId, adresseVorher ?? adresseAus(undefined), true);
    },
  };
}

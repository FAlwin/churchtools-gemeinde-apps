/**
 * **Einladung zu ChurchTools** (Paket L, L4, Entscheidungen E102, E107, E109, E114, E115) – die Regeln ohne Netz:
 *
 * - die **Einladungsgruppe „Zugang zu ChurchTools“**: eine je Gemeinde, Gruppenart „Anmeldung“, öffentlich, sofort
 *   aufnehmen, **Bestätigung per E-Mail für alle** (`all`, E121 – seit der Sicherheitsprüfung L6; E114 hatte `existing`
 *   gewählt), keine Standard-Mail, keine Mail an die Leitung, dazu ein Ablauf mit dem einen Schritt `invite-member`.
 *   Warum `all`: Mit `existing` konnte jeder per direktem API-Aufruf eine NEUE Adresse ohne Bestätigung in die öffentliche
 *   Gruppe melden – und diese Adresse wurde sofort eingeladen. Mit `all` schickt ChurchTools nur die Mail „Anmeldung
 *   abschließen“; erst wer dort auf der CT-eigenen Seite abschickt, ist Mitglied – eine bekannte Person ist dort schon
 *   vorgewählt, nur eine neue Adresse trägt Vor- und Nachnamen ein (beides gemessen 14.12.2026);
 * - der **freiwillige Haken** im öffentlichen Formular (E102, ab 16 Jahren – `einladungErlaubt`) und die **Anmeldung**
 *   des Kontakts in diese Gruppe (`einladungAnmelden`: bei `all` nur der Schlüssel samt Link-Mail).
 *
 * Die Mitgliedschaft ist der Nachweis der Einwilligung (mit Datum), austreten = widerrufen (E107). Die Gruppe trägt keine
 * Einstellungen einer Veranstaltung und keine Anmelde-Nr. – sie ist keine Veranstaltung (`istEinladungGruppe`) und löst
 * darum nie „Ohne Anmeldeformular“ aus (E120).
 */
import type { SollRecht } from '../ct/gruppenart';
import { alterAm } from '../ct/datum';
import type { Antworten, OeffentlicheEinstellungen } from './formular';
import { KIND_UNTER } from './zugang';
import { einladenSchritt, type NachweisSchritt, type NachweisSchrittRoh } from './nachweise';
import { PasstNicht, type CtFormular, type EinladungErgebnis, type FormWert } from './senden';
import type { NeuePersonVorgaben } from './vorbereiten';

/** So heißt die Gruppe in ChurchTools (Bauplan L4). */
export const EINLADUNG_NAME = 'Zugang zu ChurchTools';

/** So heißt ihr Ablauf – daran erkennt die Erweiterung ihren eigenen und lässt fremde stehen. */
export const EINLADUNG_ABLAUF_NAME = 'Anmeldungen: Einladung zu ChurchTools';

/** Der Text des Hakens im öffentlichen Formular – E102 (Alwin, 11.12.2026), ergänzt um „ab 16 Jahren“ (L6, F1). */
export const EINLADUNG_HAKEN =
  'Ich möchte mich künftig auch mit einem Zugang zu ChurchTools anmelden (ab 16 Jahren). Dazu bekomme ich eine Einladung per E-Mail.';

/**
 * **Darf der Haken gelten?** (L6, F1) – die EINE Regel für die Oberfläche (zeigen, gesetzten Haken nicht mitzählen) und den
 * Sendeweg (nichts schicken). Bei „Kinder anmelden“ ist der Kontakt ein Elternteil: keine Prüfung. Sonst ist Person 1
 * zugleich der Kontakt – fragt das Formular das Geburtsdatum und ist sie heute unter 16, gibt es keine Einladung (ChurchTools
 * trägt bei Kindern die Adresse der Eltern, `KIND_UNTER`). Ohne Geburtsdatum-Frage oder ohne Eingabe bleibt der Haken.
 */
export function einladungErlaubt(
  e: OeffentlicheEinstellungen,
  antworten: Antworten,
  heute: string,
): boolean {
  if (e.wer === 'kinder') return true;
  if (!e.formular.person.some((f) => f.id === 'birth' && f.zustand !== 'aus')) return true;
  const geburt = antworten.personen[0]?.birth;
  if (typeof geburt !== 'string') return true;
  const alter = alterAm(geburt.trim(), heute);
  return alter === null || alter >= KIND_UNTER;
}

/** Der Anfang der Beschreibung – daran erkennt die Erweiterung die Gruppe (wie die Logo-Gruppe an `LOGO_KENNUNG`). */
export const EINLADUNG_KENNUNG = 'Einladung zu ChurchTools (Erweiterung „Anmeldungen“).';

/** Die ganze Beschreibung. Sie ist öffentlich lesbar (`/publicgroups`) – darum ohne Namen. */
export const EINLADUNG_BESCHREIBUNG = `${EINLADUNG_KENNUNG} Wer hier Mitglied ist, hat beim Anmelden den Haken „Zugang zu ChurchTools“ gesetzt und bekommt von ChurchTools eine Einladung per E-Mail. Austreten nimmt die Einwilligung zurück. Bitte nicht löschen – sonst fehlt der Haken im Anmeldeformular.`;

/** Ist das die Einladungsgruppe? An der Beschreibung – sie ist dann keine Veranstaltung (E120, `istVeranstaltung`). */
export function istEinladungGruppe(beschreibung: string | null | undefined): boolean {
  return !!beschreibung && beschreibung.startsWith(EINLADUNG_KENNUNG);
}

/**
 * **Das Recht der Leitung, Personen zu ChurchTools einzuladen** (L5, E117): `+invite person` (churchdb), gruppenintern –
 * „Gruppenmitglieder zu ChurchTools einladen“. An die Leiter-Rolle der Gruppenart „Anmeldung“ gehängt, wirkt es nur in der
 * eigenen Gruppe. Nummer gemessen Test + Live am 14.12.2026 (L5-0), auf allen Instanzen gleich wie die übrigen gruppeninternen
 * Rechte. Ohne Stufe gesetzt, wie `10107` „Gruppenmitglieder hinzufügen“.
 */
export const EINLADEN_RECHT_AUTH_ID = 10103;

/** Die Soll-Rechte der Leiter-Rolle für L5 – ein Recht (`rechteErgaenzen` legt es an und liest nach). */
export const EINLADUNG_LEITER_RECHTE: readonly SollRecht[] = [
  {
    authId: EINLADEN_RECHT_AUTH_ID,
    name: 'Gruppenmitglieder zu ChurchTools einladen',
    dataId: null,
  },
];

/** Wie das Recht in der Meldung „was an der Einladung noch fehlt“ heißt. */
export const EINLADEN_RECHT_TEXT = 'das Recht der Leitung, Personen zu ChurchTools einzuladen';

/** Was die Ergebnis-Seite zur Einladung sagt – je Fall ein Satz (`FormularErgebnis`). */
export const EINLADUNG_TEXT: Record<EinladungErgebnis, string> = {
  eingeladen: 'Die Einladung zu ChurchTools kommt in einer eigenen E-Mail.',
  link: 'Für den Zugang zu ChurchTools kommt eine E-Mail mit einem Link. Dort die Anmeldung abschließen – danach folgt die Einladung.',
  bestaetigen:
    'Für den Zugang zu ChurchTools kommt eine eigene E-Mail zum Bestätigen – danach folgt die Einladung.',
  gescheitert:
    'Die Einladung zu ChurchTools hat gerade nicht geklappt – an deiner Anmeldung ändert das nichts, der Veranstalter kann dich später einladen.',
};

// ── Die Gruppe ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Was ChurchTools über die Gruppe liefert (`GET /groups/{id}`) – soweit L4 es braucht. */
export interface EinladungGruppeRoh {
  id: number;
  name?: string;
  information?: { note?: string | null; groupStatusId?: number; groupTypeId?: number };
  settings?: {
    visibility?: string;
    autoAccept?: boolean;
    emailVerificationMode?: string;
    sendDefaultSignUpMail?: boolean;
    informLeader?: boolean;
    signUpOpeningDate?: string | null;
    signUpClosingDate?: string | null;
    maxMembers?: number | null;
    newMember?: {
      statusId?: number | null;
      campusId?: number | null;
      departmentId?: number | null;
    };
  };
}

/** Was an der Gruppe noch nicht stimmt: der `PATCH`-Rumpf (flach – verschachtelt ist ein stiller No-op) und die Worte. */
export interface EinladungAenderung {
  rumpf: Record<string, unknown>;
  was: string[];
}

/**
 * **Was an der Gruppe zu ändern ist** – die EINE Regel für Schreiben und Nachlesen: Vor dem Schreiben ergibt sie den
 * `PATCH`, nach dem Nachlesen muss sie leer sein (sonst hat ChurchTools etwas nicht übernommen, ein 200 beweist nichts).
 *
 * `offen: false` lässt Status und Sichtbarkeit aus: Die Gruppe wird erst als Entwurf eingerichtet und ganz zuletzt – mit
 * Leitung und Ablauf – öffentlich, sonst käme eine Anmeldung dazwischen ohne Einladung durch.
 * `jetzt`: der Anmeldebeginn, falls noch keiner steht (ohne ihn nimmt ChurchTools keine Anmeldung an, A0).
 */
export function einladungAenderung(
  g: EinladungGruppeRoh,
  v: NeuePersonVorgaben,
  jetzt: string,
  offen: boolean,
): EinladungAenderung {
  const s = g.settings ?? {};
  const n = s.newMember ?? {};
  const rumpf: Record<string, unknown> = {};
  const was: string[] = [];
  const soll = (stimmt: boolean, teil: Record<string, unknown>, text: string) => {
    if (stimmt) return;
    Object.assign(rumpf, teil);
    was.push(text);
  };
  soll(
    istEinladungGruppe(g.information?.note),
    { note: EINLADUNG_BESCHREIBUNG },
    'die Beschreibung',
  );
  soll(s.autoAccept === true, { autoAccept: true }, '„sofort aufnehmen“');
  // E121: Bestätigung für ALLE – sonst könnte jeder eine neue Adresse ohne Mail in die öffentliche Gruppe melden und sie
  // würde sofort eingeladen (Sicherheitsprüfung L6). „Einrichten“ holt den Wert bei vorhandenen Gruppen nach, weil dieser
  // Unterschied als „unvollständig“ gemeldet wird.
  soll(
    s.emailVerificationMode === 'all',
    { emailVerificationMode: 'all' },
    'die Bestätigung per E-Mail für alle',
  );
  // Die Einladung ist die eine Mail – keine „Anmeldung zu Zugang zu ChurchTools“ dazu, keine Mail je Person an die Leitung.
  soll(
    s.sendDefaultSignUpMail === false,
    { sendDefaultSignUpMail: false },
    'keine Anmelde-Mail von ChurchTools',
  );
  soll(s.informLeader !== true, { informLeader: false }, 'keine Mail an die Leitung');
  soll(!!s.signUpOpeningDate, { signUpOpeningDate: jetzt }, 'den Beginn der Anmeldung');
  soll(!s.signUpClosingDate, { signUpClosingDate: null }, 'kein Ende der Anmeldung');
  soll(
    s.maxMembers === null || s.maxMembers === undefined,
    { maxMembers: null },
    'keine Platzgrenze',
  );
  soll(
    n.statusId === v.statusId && n.campusId === v.campusId && n.departmentId === v.departmentId,
    {
      newPersonStatusId: v.statusId,
      newPersonCampusId: v.campusId,
      newPersonDepartmentId: v.departmentId,
    },
    'die Vorgaben für neue Personen',
  );
  if (offen) {
    soll(g.information?.groupStatusId === 1, { groupStatusId: 1 }, 'den Status „aktiv“');
    soll(s.visibility === 'public', { visibility: 'public' }, 'die Sichtbarkeit „öffentlich“');
  }
  return { rumpf, was };
}

// ── Der Ablauf ──────────────────────────────────────────────────────────────────────────────────────────────────

const schluessel = (l: readonly { actionKey: string }[]) => l.map((s) => s.actionKey).join();

/**
 * Ist der vorhandene Ablauf einer, den die Erweiterung weiterpflegen darf? Leer (der letzte Versuch hat ihn angelegt, aber
 * keine Schritte mehr geschrieben) oder genau die Einladung. Hat ihn jemand in ChurchTools umgebaut, bleibt er unberührt.
 */
export function einladungAblaufErkannt(vorher: readonly NachweisSchrittRoh[]): boolean {
  return vorher.length === 0 || schluessel(vorher) === 'invite-member';
}

/** Die Schritte: nur die Einladung (`einladenSchritt` – derselbe Baustein wie bei den Nachweisen), mit alter Nummer. */
export function einladungSchritte(vorher: readonly NachweisSchrittRoh[] = []): NachweisSchritt[] {
  return [einladenSchritt(einladungAblaufErkannt(vorher) ? vorher[0] : undefined)];
}

/** Steht der Ablauf nachgelesen so da: eingeschaltet, genau die Einladung, eingeschaltet? */
export function einladungAblaufStimmt(r: {
  isEnabled?: boolean;
  steps?: readonly NachweisSchrittRoh[] | null;
}): boolean {
  const steps = r.steps ?? [];
  return (
    r.isEnabled === true &&
    schluessel(steps) === 'invite-member' &&
    steps.every((s) => s.isEnabled !== false)
  );
}

// ── Die zweite Anmeldung im Formular ────────────────────────────────────────────────────────────────────────────

/** Wer eingeladen wird: der Kontakt der Anmeldung (bei „Kinder anmelden“ der Elternteil), nie ein Kind. */
export interface EinladungKontakt {
  vor: string;
  nach: string;
  mail: string;
}

/**
 * **Die Anmeldung in die Einladungsgruppe** – nur Vorname, Nachname, E-Mail (Personenfelder, über ihre Namen im
 * Formular-Aufbau DIESER Gruppe gesucht) und die Datenschutz-Einwilligung, wenn das Formular sie hat. Keine Gruppenfelder,
 * keine Anmelde-Nr. (die gehört zur Veranstaltung, E120). Wirft `PasstNicht`, wenn ein Feld fehlt oder der Kontakt
 * unvollständig ist – dann wird nichts geschickt.
 */
export function einladungAnmeldung(
  ct: CtFormular,
  k: EinladungKontakt,
): { forms: { form: FormWert[] }[]; hasAcceptedPrivacyForSelf: true } {
  if (!k.vor || !k.nach || !k.mail.includes('@'))
    throw new PasstNicht('Name oder E-Mail-Adresse des Kontakts fehlt');
  const feld = (name: string) => {
    const x = ct.form.find((f) => f.type === 'person' && f.name === name);
    if (!x) throw new PasstNicht(`das Personenfeld „${name}“ fehlt in der Einladungsgruppe`);
    return String(x.id);
  };
  const form: FormWert[] = [
    { id: feld('firstName'), type: 'person', value: k.vor },
    { id: feld('lastName'), type: 'person', value: k.nach },
    { id: feld('email'), type: 'person', value: k.mail },
  ];
  const datenschutz = ct.form.find((f) => f.type === 'privacy');
  if (datenschutz) form.push({ id: String(datenschutz.id), type: 'privacy', value: 'true' });
  return { forms: [{ form }], hasAcceptedPrivacyForSelf: true };
}

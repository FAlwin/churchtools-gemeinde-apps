/**
 * **Abläufe in ChurchTools schreiben** (A9-1) – die Routinen „Platz“ und „Warteliste“ einer Veranstaltung,
 * dazu „Anfrage“ und „Absage“, wenn die Leitung jede Anmeldung bestätigt (H3). Was darin
 * steht, baut `shared/anmeldung/ablaeufe.ts`; hier wird nur geschrieben und nachgelesen.
 *
 * Gemessen 24.10.2026 (`messung-a9-2026-10-24.md`):
 * - `POST /routines` mit `domainContext {groupId, groupTypeRoleId, groupMemberStatus}` hängt die Routine selbst an die
 *   Gruppe; `GET /groups/{id}/members/routines` liefert sie samt Schritten.
 * - `PATCH /routines/{id}` nimmt die ganze Schrittliste; mitgeschickte Schritt-Nummern bleiben, laufende Abläufe
 *   bleiben an ihrer Stelle.
 * - Eine neue Routine erfasst nur, wer **danach** ankommt – schon Angemeldete bekommen beim Einrichten keine Mail.
 * - A9-2a (gemessen 26.10.2026): Die **Beschreibung** einer Routine (höchstens 1.000 Zeichen) hält den eigenen Mailtext;
 *   beim Neuschreiben der Schritte ohne `description` bleibt sie stehen.
 * - A9-2b (gemessen 26.10.2026): `qrCodeCheckin` legt beim Einschalten für alle schon Angemeldeten einen Code an. Mit
 *   `qrCodeCheckinAutomaticEmail: true` (Vorgabe von ChurchTools) schickt es dazu eine eigene Mail „Dein Check-in-Code“ –
 *   an alle schon Angemeldeten und danach an jede neue Person. Darum immer beides zusammen: an + eigene Mail aus.
 *   Echte Prüfung 28.10.2026: Wird die Code-Mail bei laufendem Check-in eingeschaltet, geht sie sofort an alle – der
 *   Abgleich kann sie danach nur noch abstellen.
 * - A9-3a (gemessen 28.10.2026): Löschen = „warten bis“ (`untilDate`, nur `JJJJ-MM-TT`) + „entfernen“. Ein Datum heute
 *   oder früher läuft sofort durch – ChurchTools entfernt dann beim Speichern alle, die dort warten. Schon abgeschlossene
 *   Läufe erreichen neue Schritte nicht; mit ausgeschalteter Mail und `restart: ['finished']` kommen sie ohne Mail ins
 *   Warten. `reposition` auf den Warte-Schritt gilt als „schon gewartet“ und entfernt sofort – nie benutzen. Einen
 *   Schritt, an dem Läufe warten, nimmt ChurchTools nur mit `finish` (oder `reposition`) weg, sonst 422.
 * - A9-3b (gemessen 04.11.2026, Siebte Runde): Mehrere Erinnerungen = je „warten bis“ + Mail vor dem Löschen. Ist ein
 *   Tag erreicht, geht die Mail raus und der Lauf wartet auf die nächste. Eine abgeschaltete Mail wird übersprungen.
 *   `restart: [Schritt]` startet die Läufe, die dort warten, von vorn. Eine `emailId` gehört zu genau einem Schritt.
 * - A9-5 (gemessen 05.11.2026, Neunte Runde): Wer schon vor den Routinen angemeldet war, hat **keinen** Lauf – nur mit
 *   `?with_potential_domain_objects=true` steht er als `not-started` da. `restart: ['not-started']` holt ihn nach; mit
 *   ausgeschalteter Bestätigung und fälligen Erinnerungen ohne Mail bis zum nächsten Warten.
 */
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { hatMitgliedStatus } from '@shared/ct/gruppen';
import { gemeindeZeitzone, heuteImKalender } from '@shared/ct/zeit';
import { ctAlleSeiten, ctAnfrage, ctBasis, ctDaten } from '@ui/ct/verbindung';
import type { AnmeldeOrt } from '@shared/anmeldung/oeffentlich';
import {
  ABSAGE_ROUTINE,
  ALLE_ROUTINEN,
  ANFRAGE_ROUTINE,
  OHNE_EIGENEN_TEXT,
  ROUTINEN,
  ablaufMails,
  fehltInChurchTools,
  eigenerTextAlsBeschreibung,
  eigenerTextAus,
  eigenerTextFehler,
  erinnerungen,
  erinnerungsTextAus,
  anmeldeschlussVorLoeschen,
  routinenSchritte,
  durchlassSchritte,
  warteBeschreibung,
  warteFehler,
  wegfallendeWarten,
  zweiteMailAus,
  zweiteWannAus,
  type EigeneTexte,
  type EigenerText,
  type MailArt,
  type RoutinenArt,
  type ZweiteMail,
  type ZweiteSchritte,
} from '@shared/anmeldung/ablaeufe';
import { anfrageRegelAus } from '@shared/anmeldung/anfragen';
import { loeschDatum } from '@shared/anmeldung/termin';
import { vorlagenAus, type VorlagenHinweis } from '@shared/anmeldung/mailVorlage';
import {
  STATUS,
  anmeldungenIn,
  leitungsKandidaten,
  meineId,
  systemfelderNachziehen,
  teilnehmerRolle,
  type MitgliedRoh,
} from './einrichten';
import { nachstarten } from './ablaufNachstarten';
import {
  erinnerungenIn,
  absagePasst,
  istUnsere,
  mailSchritt,
  unsereAn,
  unsereFuer,
  wartetBis,
  zweitePasst,
  type RoutineRoh,
  type ZuordnungRoh,
} from './ablaufSchritte';
import { ctFelderLesen } from './formularFelder';
import { LoeschdatumVorbei } from './loeschdatumVorbei';
import { vorlageFuerMails } from './mailVorlage';
import { platzhalterLaden } from './rundmail';

export { LoeschdatumVorbei };

const json = (body: unknown) => JSON.stringify(body);

/** Was die Erweiterung an den Einstellungen der Gruppe liest. */
interface GruppeRoh {
  name: string;
  information?: { groupStatusId?: number };
  settings?: {
    sendDefaultSignUpMail?: boolean;
    qrCodeCheckin?: boolean;
    qrCodeCheckinAutomaticEmail?: boolean;
    signUpClosingDate?: string | null;
    autoAccept?: boolean;
  };
}

/** Ist der Check-in der Gruppe an? Maßgeblich dafür, ob der Code in der Bestätigung steht (A9-2b). */
const checkinAn = (g: GruppeRoh) => g.settings?.qrCodeCheckin === true;

/** Schickt ChurchTools zum Check-in-Code eine eigene Mail? Nur `false` heißt nein (Vorgabe ist `true`). */
const qrMailAn = (g: GruppeRoh) => g.settings?.qrCodeCheckinAutomaticEmail !== false;

/** Was die Karte „Mails“ zeigt. */
export interface AblaufStand {
  /** Bestätigung nach dem Anmelden und beim Nachrücken. */
  platz: boolean;
  /** Mitteilung für die Warteliste. */
  warte: boolean;
  /** H3: „Anfrage eingegangen“ – nur, wenn die Leitung jede Anmeldung bestätigt. Fehlt: gibt es nicht. */
  anfrage?: true;
  /** Schickt ChurchTools noch seine eigene Mail beim Anmelden? */
  standardMail: boolean;
  /** Wer als Absender erscheint (Name), wenn eingerichtet. */
  absender: string | null;
  /** Dessen Personen-Nummer (A9-2a: im Fenster „Mails“ wählbar). */
  absenderId: number | null;
  /** Der eigene Text je Mail (A9-2a) – aus der Beschreibung der Routine; die Erinnerung aus der von „Platz“ (A9-3b). */
  eigen: EigeneTexte;
  /** Check-in-Code in der Bestätigung (A9-2b) – `qrCodeCheckin` der Gruppe. */
  qr: boolean;
  /** Löschdatum, wie es in ChurchTools steht (A9-3a) – `null`: es wird nicht gelöscht. */
  loeschDatum: string | null;
  /**
   * Nur vom Abgleich (A9-3a, E3): Das Löschdatum aus den Einstellungen liegt heute oder früher und steht so noch nicht in
   * ChurchTools – geschrieben wird es erst nach der Rückfrage im Fenster „Datenschutz“.
   */
  loeschenOffen?: string;
  /** Anmeldeschluss, wie er in ChurchTools steht – das Löschen kann ihn vorziehen (`anmeldeschlussVorLoeschen`). */
  anmeldeschluss: string | null;
  /** Die Erinnerungen, wie sie in ChurchTools stehen (A9-3b) – früheste zuerst; `an`: Ihre Mail geht raus. */
  erinnerungen: { datum: string; an: boolean }[];
  /** F7b: die zweite Mail – `null`: keine. */
  zweite: ZweiteMail | null;
  /** G3: die E-Mail-Vorlage der Gemeinde, wie sie in ChurchTools an unseren Mails hängt – `null`: keine. */
  vorlage: number | null;
  /** G3, nur vom Abgleich: warum die gewählte Vorlage gerade nicht an den Mails hängt. */
  vorlagenHinweis?: VorlagenHinweis;
}

/**
 * **Fehlen die Abläufe?** (A9-5) – für den Hinweis auf der Startseite, ohne alles zu lesen. Dieselbe Regel wie die Karte
 * „Mails“ (`mailsFehlen`). `anfragen`: Die Leitung bestätigt jede Anmeldung (H3).
 */
export async function ablaeufeFehlen(id: number, anfragen: boolean): Promise<boolean> {
  const [zuordnungen, rolle] = await Promise.all([
    ctDaten<ZuordnungRoh[]>(`/groups/${id}/members/routines`),
    teilnehmerRolle(id),
  ]);
  const da = (status: string) => !!unsereAn(zuordnungen, rolle, status);
  return mailsFehlen(
    {
      platz: da('active'),
      warte: da('waiting'),
      ...(da(ANFRAGE_ROUTINE.status) ? { anfrage: true as const } : {}),
    },
    anfragen,
  );
}

/**
 * **Fehlt eine unserer Mails?** Die eine Regel für Karte, Schritte und Startseite: „Platz“ und „Warteliste“ sind da und an,
 * bestätigt die Leitung jede Anmeldung (H3), auch „Anfrage“.
 */
export const mailsFehlen = (
  s: Pick<AblaufStand, 'platz' | 'warte' | 'anfrage'>,
  anfragen: boolean,
): boolean => !s.platz || !s.warte || (anfragen && !s.anfrage);

/**
 * **Mails und Löschen nachträglich einrichten** (A9-5, F1/F2) – für Veranstaltungen, die vor A9-1 freigegeben wurden
 * (oder deren Abläufe aus sind). Wie beim Freigeben, nur ohne Leitung zu wählen: Absender ist, wer einrichtet, wenn er
 * zur Leitung gehört, sonst die erste; fehlt nur „Anfrage“ (H3), bleibt der bisherige. Schon Angemeldete bekommen keine Mail (`nachstarten`); liegt das Löschdatum
 * zurück und sind noch welche da, kommt erst `LoeschdatumVorbei`.
 */
export async function ablaeufeNachholen(
  id: number,
  { loeschenBestaetigt = false, anfrage }: { loeschenBestaetigt?: boolean; anfrage?: true } = {},
): Promise<void> {
  const einrichten = (absenderId: number) =>
    ablaeufeEinrichten(id, absenderId, undefined, undefined, { loeschenBestaetigt, anfrage });
  const stand = await ablaeufeLesen(id);
  if (stand.platz && stand.warte && stand.absenderId !== null) {
    await einrichten(stand.absenderId);
    return;
  }
  const [kandidaten, ich] = await Promise.all([leitungsKandidaten(id), meineId()]);
  const leitung = new Set(kandidaten.filter((k) => k.leitung).map((k) => k.personId));
  if (leitung.size === 0)
    throw new ApiError(
      422,
      'Diese Veranstaltung hat keine Leitung – die Mails brauchen sie als Absender. Bitte in ChurchTools jemanden als Leitung eintragen.',
    );
  await einrichten(absenderAus(leitung, ich));
}

/** **Wie es steht** – für die Karte „Mails“. */
export async function ablaeufeLesen(id: number): Promise<AblaufStand> {
  const [zuordnungen, g, rolle] = await Promise.all([
    ctDaten<ZuordnungRoh[]>(`/groups/${id}/members/routines`),
    ctDaten<GruppeRoh>(`/groups/${id}`),
    teilnehmerRolle(id),
  ]);
  const platz = unsereAn(zuordnungen, rolle, 'active');
  const mail = mailSchritt(platz);
  return {
    platz: !!platz,
    warte: !!unsereAn(zuordnungen, rolle, 'waiting'),
    ...(unsereAn(zuordnungen, rolle, ANFRAGE_ROUTINE.status) ? { anfrage: true as const } : {}),
    standardMail: g.settings?.sendDefaultSignUpMail !== false,
    absender: mail?.actionData?.sender?.title ?? null,
    absenderId: mail?.actionData?.senderId ?? null,
    eigen: texteVon(zuordnungen, rolle),
    qr: checkinAn(g),
    loeschDatum: wartetBis(platz) ?? null,
    anmeldeschluss: g.settings?.signUpClosingDate ?? null,
    erinnerungen: erinnerungenIn(platz).map(({ datum, an }) => ({ datum, an })),
    zweite: zweiteVon(zuordnungen, rolle),
    vorlage: vorlagenIn(zuordnungen, rolle).find((x) => x !== null) ?? null,
  };
}

/**
 * **Was die Mails zum Einsetzen brauchen** – die Platzhalter der Gruppe und (F7a) die Namen ihrer Spalten, damit
 * `[Frage]` in der Bestätigung seinen Platzhalter findet, dazu Instanz und Gruppe für den Link zu „Deine Anmeldung“
 * (`ort`, wie im Link zur Anmeldung: `anmeldeLink`). Die EINE Stelle für Speichern, Abgleich und Vorschau: Fehlte etwas
 * an einer davon, schriebe sie eine andere Mail als die übrigen.
 */
export async function mailPlatzhalterLaden(id: number): Promise<{
  platzhalter: Map<string, string>;
  spalten: Map<number, string>;
  ort: AnmeldeOrt;
}> {
  const [platzhalter, felder] = await Promise.all([platzhalterLaden(id), ctFelderLesen(id)]);
  return {
    platzhalter,
    spalten: new Map([...felder].map(([nr, f]) => [nr, f.name])),
    ort: { instanz: new URL(ctBasis()).host, gruppeId: id },
  };
}

/** Der eigene Text aller Mails aus den Beschreibungen der Routinen – die Erinnerung steht in der von „Platz“. */
function texteVon(zuordnungen: ZuordnungRoh[], rolle: number): EigeneTexte {
  const platz = unsereFuer(zuordnungen, rolle, 'active')?.description;
  const anfrage = unsereFuer(zuordnungen, rolle, ANFRAGE_ROUTINE.status);
  return {
    platz: eigenerTextAus(platz),
    warte: eigenerTextAus(unsereFuer(zuordnungen, rolle, 'waiting')?.description),
    erinnerung: erinnerungsTextAus(platz),
    ...(anfrage ? { anfrage: eigenerTextAus(anfrage.description) } : {}),
  };
}

/** G3: die E-Mail-Vorlage je Mail-Schritt unserer Routinen. */
const vorlagenIn = (zuordnungen: ZuordnungRoh[], rolle: number): (number | null)[] =>
  ALLE_ROUTINEN.flatMap((r) => vorlagenAus(unsereFuer(zuordnungen, rolle, r.status)?.steps ?? []));

/** F7b: die zweite Mail aus den Beschreibungen beider Routinen. */
function zweiteVon(zuordnungen: ZuordnungRoh[], rolle: number): ZweiteMail | null {
  return zweiteMailAus(
    unsereFuer(zuordnungen, rolle, 'active')?.description,
    unsereFuer(zuordnungen, rolle, 'waiting')?.description,
  );
}

/**
 * **Den eigenen Text der Vorlage** (A9-2a) – bei einer Kopie („Wie eine frühere Veranstaltung“) aus den Routinen der
 * Veranstaltung, von der sie stammt. Nur ein Angebot: Ist die Vorlage weg oder nicht lesbar, gilt der Standard.
 */
async function textVonVorlage(vorlageId: number | undefined): Promise<{
  texte: EigeneTexte;
  zweite: ZweiteMail | null;
  /** G3: von Hand angehängte E-Mail-Vorlagen – die Wahl aus den Einstellungen kommt mit der Kopie selbst. */
  vorlagen: (number | null)[];
}> {
  const ohne = {
    texte: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
    zweite: null,
    vorlagen: [],
  };
  if (!vorlageId) return ohne;
  try {
    const [zuordnungen, rolle] = await Promise.all([
      ctDaten<ZuordnungRoh[]>(`/groups/${vorlageId}/members/routines`),
      teilnehmerRolle(vorlageId),
    ]);
    const zweite = zweiteVon(zuordnungen, rolle);
    // F7b: Ein Datum gehört zur alten Veranstaltung – mitgenommen, schickte die Kopie die Mail sofort an jede Anmeldung.
    return {
      texte: texteVon(zuordnungen, rolle),
      zweite: zweite?.wann.art === 'datum' ? null : zweite,
      vorlagen: vorlagenIn(zuordnungen, rolle),
    };
  } catch (x) {
    console.warn('Mailtext der Vorlage nicht gelesen', vorlageId, x);
    return ohne;
  }
}

/**
 * **Abläufe einrichten oder neu schreiben** – beim Freigeben (A9-1), beim Speichern im Fenster „Mails“ und beim
 * Abgleich (A9-2a). Reihenfolge mit Absicht: erst die Routinen, dann die Standard-Mail aus. Scheitert etwas dazwischen,
 * bekommen Angemeldete höchstens zwei Mails, nie keine. `absenderId`: Person, die als Absender erscheint (Antworten
 * gehen an sie). `eigen`: neuer eigener Text je Mail – ohne bleibt der, der in ChurchTools steht (bei einer neuen
 * Routine: der der Vorlage, `kopieVon`). `qr` (A9-2b): Check-in-Code an oder aus – ohne bleibt, was in ChurchTools
 * eingestellt ist (eine Kopie übernimmt ihn von der Vorlage).
 *
 * Löschen (A9-3a): Das Datum kommt aus Termin und Frist (`loeschDatum`). Ein **neues** Datum heute oder früher wird nur
 * mit `loeschenBestaetigt` geschrieben – sonst `LoeschdatumVorbei`, bevor irgendetwas geschrieben ist. Schon Angemeldete
 * kommen ohne Mail ins Warten (`nachstarten`). Die Anmeldung schließt spätestens am Tag vor dem Löschdatum
 * (`anmeldeschlussBegrenzen`) – geschrieben vor den Routinen, damit nie ein Löschdatum bei offener Anmeldung steht.
 *
 * H3: `anfrage: true` legt auch die Abläufe „Anfrage“ und „Absage“ an (`ANFRAGE_ROUTINE`) – vor dem Schalter, der in
 * ChurchTools dann noch aus ist. Ohne Angabe gilt der Schalter der Gruppe (Freigeben, Nachholen), und wo es sie schon gibt,
 * werden sie nachgezogen. Mit `false` (Abgleich) bleiben sie, wie sie sind.
 *
 * G3: Die E-Mail-Vorlage der Gemeinde geht bei jedem Schreiben mit. Zurück kommt, warum sie nicht dranhängt (sonst `null`).
 */
export async function ablaeufeEinrichten(
  id: number,
  absenderId: number,
  eigen?: Partial<Record<MailArt, EigenerText>> & { zweite?: ZweiteMail | null },
  qr?: boolean,
  {
    loeschenBestaetigt = false,
    heute = heuteImKalender(),
    zeitzone = gemeindeZeitzone(),
    anfrage,
  }: {
    loeschenBestaetigt?: boolean;
    heute?: string;
    zeitzone?: string;
    anfrage?: boolean;
  } = {},
): Promise<VorlagenHinweis | null> {
  // Die Erinnerung zählt mit der Bestätigung zusammen (E4) – geprüft wird darum je Beschreibung, unten.
  for (const art of ['platz', 'warte', 'erinnerung', 'anfrage'] as const) {
    const t = eigen?.[art];
    const fehler = t && eigenerTextFehler(t);
    if (fehler) throw new ApiError(422, fehler);
  }
  // Das Feld „Anmelde-Schlüssel“ muss es geben, bevor eine Mail es als Platzhalter nennt.
  const e = await systemfelderNachziehen(id);
  const [g, { platzhalter, spalten, ort }, rolle, zuordnungen] = await Promise.all([
    ctDaten<GruppeRoh>(`/groups/${id}`),
    mailPlatzhalterLaden(id),
    teilnehmerRolle(id),
    ctDaten<ZuordnungRoh[]>(`/groups/${id}/members/routines`),
  ]);
  // Je Mail der Text, der gelten soll – und ob er in die Beschreibung geschrieben werden muss.
  const vorlage = await textVonVorlage(e.kopieVon);
  const da = texteVon(zuordnungen, rolle);
  const texte = {} as Record<MailArt, EigenerText>;
  for (const art of ['platz', 'warte', 'erinnerung', 'anfrage'] as const) {
    const status = {
      platz: 'active',
      erinnerung: 'active',
      warte: 'waiting',
      anfrage: 'requested',
    };
    const routine = unsereFuer(zuordnungen, rolle, status[art]);
    texte[art] = eigen?.[art] ?? (routine ? da[art] : vorlage.texte[art]) ?? OHNE_EIGENEN_TEXT;
  }
  const mitAnfrage =
    anfrage ??
    (anfrageRegelAus(g.settings).an || !!unsereFuer(zuordnungen, rolle, ANFRAGE_ROUTINE.status));
  // F7b: erst „Warteliste“ (dort steht der Text der zweiten Mail), dann „Platz“ (ihr „Wann“ und ihre Schritte) –
  // scheitert das Zweite, steht höchstens ein Text ohne Mail da, nie eine Mail ohne Text (`zweiteMailAus`).
  const routinen = [ROUTINEN[1], ROUTINEN[0], ...(mitAnfrage ? [ANFRAGE_ROUTINE] : [])];
  // F7b: Die zweite Mail hängt an „Platz“ (dort ihre Schritte und das „Wann“) – neu angelegt: die der Vorlage.
  const zweite =
    eigen?.zweite !== undefined
      ? eigen.zweite
      : unsereFuer(zuordnungen, rolle, 'active')
        ? zweiteVon(zuordnungen, rolle)
        : vorlage.zweite;
  const haengen = vorlagenIn(zuordnungen, rolle);
  // Eine neue Routine einer Kopie übernimmt auch eine Vorlage, die dort jemand von Hand angehängt hatte.
  const { vorlage: rahmen, hinweis } = await vorlageFuerMails(
    e.mailVorlage,
    haengen,
    haengen.length ? [] : vorlage.vorlagen,
  );
  const beschreibung = (art: RoutinenArt | 'anfrage') =>
    art === 'platz'
      ? eigenerTextAlsBeschreibung(texte.platz, texte.erinnerung, zweite)
      : art === 'warte'
        ? warteBeschreibung(texte.warte, zweite)
        : eigenerTextAlsBeschreibung(texte.anfrage);
  const schreiben = {} as Record<RoutinenArt | 'anfrage', boolean>;
  for (const r of routinen) {
    const geaendert =
      eigen?.[r.art] !== undefined ||
      (r.art !== 'anfrage' && eigen?.zweite !== undefined) ||
      (r.art === 'platz' && eigen?.erinnerung !== undefined);
    const neuAnzulegen = !unsereFuer(zuordnungen, rolle, r.status);
    schreiben[r.art] = geaendert || (neuAnzulegen && beschreibung(r.art) !== null);
  }
  const datum = loeschDatum(e);
  const zuLang =
    eigenerTextFehler(texte.platz, texte.erinnerung, zweite) ??
    warteFehler(texte.warte, zweite, datum);
  if (zuLang) throw new ApiError(422, zuLang);
  const mitQr = qr ?? checkinAn(g);
  const mails = ablaufMails(e, g.name, platzhalter, { ...texte, zweite }, mitQr, spalten, ort);
  if (mails.unbekannt.length) throw new ApiError(422, fehltInChurchTools(mails.unbekannt));
  const z: ZweiteSchritte | null =
    zweite && mails.zweite ? { mail: mails.zweite, wann: zweite.wann, an: true } : null;
  const liste = erinnerungen(e, heute);
  if (datum !== null && datum <= heute && !loeschenBestaetigt) {
    const unsere = routinen.map((r) => unsereFuer(zuordnungen, rolle, r.status));
    // Gefragt wird, wenn ChurchTools beim Schreiben sofort entfernte: bei einem neuen Datum (A9-3a) und, wenn es schon so
    // drinsteht, die Abläufe aber aus sind (A9-4, D5: archiviert, dann wiederhergestellt – gehen sie wieder an, entfernt
    // ChurchTools sofort alle, gemessen 24.10.2026). Beides nur, wenn noch jemand da ist: Ohne Anmeldungen geht nichts
    // verloren (echte Prüfung 04.11.2026 – vorher fragte eine frisch freigegebene, leere Veranstaltung).
    if (unsere.some((r) => wartetBis(r) !== datum || r?.isEnabled !== true)) {
      const anzahl = await anmeldungenIn(id);
      if (anzahl > 0) throw new LoeschdatumVorbei(datum, anzahl);
    }
  }
  if (datum !== null) await anmeldeschlussBegrenzen(id, g, datum, zeitzone);

  for (const r of routinen) {
    const { routineId, routine } = await routineSichern(id, r, rolle, zuordnungen);
    const mail = mails[r.art];
    const vorher = routine?.steps ?? [];
    const vorherWann = zweiteWannAus(routine?.description);
    // Erinnerungen und die zweite Mail nur in „Platz“ (A9-3b, F7b) – Erinnerungen nur mit Löschdatum (Termin).
    const er = r.art === 'platz' && datum !== null ? { mail: mails.erinnerung, liste } : null;
    const zr = r.art === 'platz' ? z : null;
    const schritte = routinenSchritte(
      mail,
      absenderId,
      vorher,
      datum,
      true,
      er,
      zr,
      vorherWann,
      rahmen,
    );
    // Warte-Schritte, die wegfallen (Erinnerung weniger, zweite Mail aus oder an anderer Stelle): Mit Löschdatum erst ohne
    // Mail auf heute – wer dort wartet, läuft weiter (gemessen M5-5, M3); einen Schritt mit Wartenden nähme ChurchTools
    // sonst nur mit `finish` weg, und die fielen aus dem Löschen. Ohne Löschdatum (Termin entfernt) werden sie beendet.
    const weg = wegfallendeWarten(vorher, schritte);
    if (datum !== null && weg.length)
      await ctAnfrage(`/routines/${routineId}`, {
        method: 'PATCH',
        body: json({ steps: durchlassSchritte(vorher, weg, heute, rahmen) }),
      });
    const beschr = beschreibung(r.art);
    await ctAnfrage(`/routines/${routineId}`, {
      method: 'PATCH',
      body: json({
        isEnabled: true,
        steps: schritte,
        ...(datum === null && weg.length ? { finish: weg } : {}),
        ...(schreiben[r.art] ? { description: beschr } : {}),
      }),
    });
    // Nachlesen: Ein 200 allein beweist nicht, dass ChurchTools die Mail auch so verschickt.
    const nachher = await ctDaten<RoutineRoh>(`/routines/${routineId}`);
    const s = mailSchritt(nachher);
    const sollEr = er?.liste ?? [];
    const istEr = erinnerungenIn(nachher);
    if (
      nachher.isEnabled !== true ||
      !s?.isEnabled ||
      s.actionData?.subject !== mail.betreff ||
      s.actionData?.addSignOutUrl !== false ||
      s.actionData?.senderId !== absenderId ||
      (schreiben[r.art] && (nachher.description ?? null) !== beschr) ||
      (wartetBis(nachher) ?? null) !== datum ||
      (datum !== null && nachher.steps?.at(-1)?.actionKey !== 'remove-member') ||
      istEr.length !== sollEr.length ||
      istEr.some(
        (x, i) =>
          x.datum !== sollEr[i].datum ||
          x.an !== sollEr[i].an ||
          x.mail?.subject !== er?.mail.betreff ||
          x.mail?.senderId !== absenderId,
      ) ||
      (r.art === 'platz' && !zweitePasst(nachher, zr, absenderId)) ||
      vorlagenAus(nachher.steps ?? []).some((x) => x !== rahmen)
    )
      throw new NichtUebernommen('den Ablauf „' + r.name + '“');
    // Nur in einer freigegebenen Gruppe: Im Entwurf laufen Routinen nicht – neu gestartete Läufe blieben am Anfang stehen
    // und liefen beim Freigeben über die längst wieder eingeschaltete Bestätigung (echte Prüfung #866, 05.11.2026: zwei
    // Mails). Das Freigeben richtet darum nach dem Statuswechsel noch einmal ein (`FreigebenFenster`).
    if (datum !== null && g.information?.groupStatusId === STATUS.freigegeben)
      await nachstarten(routineId, mail, absenderId, nachher, datum, er, zr, heute, rahmen);
  }

  if (mitAnfrage) await absageSichern(id, rolle, zuordnungen);

  // Check-in in einem Aufruf mit der eigenen Code-Mail aus – sonst bekämen beim Einschalten alle schon Angemeldeten eine
  // Mail (gemessen 26.10.2026). Steht er schon an (auch aus ChurchTools selbst), wird nur die Code-Mail abgeschaltet.
  const check = mitQr
    ? { qrCodeCheckin: true, qrCodeCheckinAutomaticEmail: false }
    : checkinAn(g)
      ? { qrCodeCheckin: false }
      : {};
  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: json({ sendDefaultSignUpMail: false, ...check }),
  });
  const nachher = await ctDaten<GruppeRoh>(`/groups/${id}`);
  if (nachher.settings?.sendDefaultSignUpMail !== false)
    throw new NichtUebernommen('das Abschalten der Standard-Mail von ChurchTools');
  if (checkinAn(nachher) !== mitQr || (mitQr && qrMailAn(nachher)))
    throw new NichtUebernommen('den Check-in-Code');
  return hinweis;
}

/** **Die Routine für einen Status** – vorhanden oder neu angelegt (noch aus, ohne Schritte). Fremde bleiben stehen (409). */
async function routineSichern(
  id: number,
  r: { status: string; name: string },
  rolle: number,
  zuordnungen: ZuordnungRoh[],
): Promise<{ routineId: number; routine: RoutineRoh | null }> {
  const vorhanden = zuordnungen.find(
    (z) => z.groupTypeRoleId === rolle && z.groupMemberStatus === r.status,
  );
  if (vorhanden && !istUnsere(vorhanden.routine))
    throw new ApiError(
      409,
      `In ChurchTools gibt es für diese Veranstaltung schon einen eigenen Ablauf („${vorhanden.routine?.name ?? 'ohne Namen'}“). Die Erweiterung lässt ihn stehen – bitte dort entfernen oder die Mails dort pflegen.`,
    );
  if (vorhanden) return { routineId: vorhanden.id, routine: vorhanden.routine! };
  const neu = await ctAnfrage<{ data?: { id?: number } }>('/routines', {
    method: 'POST',
    body: json({
      domainType: 'group_membership',
      name: r.name,
      isEnabled: false,
      domainContext: { groupId: id, groupTypeRoleId: rolle, groupMemberStatus: r.status },
    }),
  });
  const routineId = neu?.data?.id;
  if (typeof routineId !== 'number') throw new NichtUebernommen('den Ablauf „' + r.name + '“');
  return { routineId, routine: null };
}

/** **Der Ablauf „Absage“** (H3, `ABSAGE_ROUTINE`): ein Schritt, „entfernen“. Steht er schon so da, bleibt er unberührt. */
async function absageSichern(id: number, rolle: number, zuordnungen: ZuordnungRoh[]) {
  if (absagePasst(unsereFuer(zuordnungen, rolle, ABSAGE_ROUTINE.status))) return;
  const { routineId, routine } = await routineSichern(id, ABSAGE_ROUTINE, rolle, zuordnungen);
  const alt = routine?.steps?.find((s) => s.actionKey === 'remove-member')?.id;
  await ctAnfrage(`/routines/${routineId}`, {
    method: 'PATCH',
    body: json({
      isEnabled: true,
      steps: [
        {
          ...(alt ? { id: alt } : {}),
          actionKey: 'remove-member',
          isEnabled: true,
          actionData: {},
        },
      ],
    }),
  });
  if (!absagePasst(await ctDaten<RoutineRoh>(`/routines/${routineId}`)))
    throw new NichtUebernommen('den Ablauf „' + ABSAGE_ROUTINE.name + '“');
}

/**
 * **Anmeldeschluss vor das Löschdatum** (A9-3a, Fund der echten Prüfung 28.10.2026): Steht die Anmeldung am Löschdatum
 * noch offen, bekommt eine neue Anmeldung „Du bist dabei!“ und ist im selben Augenblick entfernt (gemessen). Kein oder
 * ein späterer Anmeldeschluss wird darum auf den Tag davor gezogen; ein früherer bleibt. ChurchTools nimmt auch einen
 * Schluss vor dem Beginn an (gemessen) – dann ist die Anmeldung eben zu.
 */
async function anmeldeschlussBegrenzen(
  id: number,
  g: GruppeRoh,
  datum: string,
  zeitzone: string,
): Promise<void> {
  const schluss = anmeldeschlussVorLoeschen(g.settings?.signUpClosingDate, datum, zeitzone);
  if (schluss === null) return;
  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: json({ signUpClosingDate: schluss }),
  });
  const nachher = await ctDaten<GruppeRoh>(`/groups/${id}`);
  if (anmeldeschlussVorLoeschen(nachher.settings?.signUpClosingDate, datum, zeitzone) !== null)
    throw new NichtUebernommen('den Anmeldeschluss vor dem Löschdatum');
}

/** Absender der Bestätigungsmails: wer freigibt, wenn er zur gewählten Leitung gehört – sonst die erste gewählte. */
export function absenderAus(gewaehlt: ReadonlySet<number>, ich: number | null): number {
  if (ich !== null && gewaehlt.has(ich)) return ich;
  const erste = [...gewaehlt][0];
  if (erste === undefined)
    throw new ApiError(422, 'Bitte mindestens eine Person als Leitung wählen.');
  return erste;
}

/**
 * **Abgleich beim Öffnen einer Veranstaltung** (A9-2a): Stimmt die Mail in ChurchTools nicht mehr mit dem, was sich aus
 * den Einstellungen ergibt (Termin, Bezahlung, Kontakt, Preise oder Name geändert – auch über „Rückgängig“ oder in
 * ChurchTools selbst), wird sie neu geschrieben: mit dem Absender und dem eigenen Text, die dort stehen. Die eine Stelle
 * dafür, statt eines Aufrufs nach jedem Speichern. Nur, wo beide Abläufe eingerichtet und an sind – ältere
 * Veranstaltungen richtet erst „Jetzt einrichten“ ein (A9-5, `ablaeufeNachholen`), nie still beim Öffnen, und
 * abgeschaltete (archiviert) bleiben aus.
 */
export async function ablaeufeAbgleichen(
  id: number,
  heute = heuteImKalender(),
  zeitzone = gemeindeZeitzone(),
): Promise<AblaufStand> {
  const stand = await ablaeufeLesen(id);
  if (!stand.platz || !stand.warte || stand.absenderId === null) return stand;
  // Erst die Systemfelder, dann die Platzhalter: Ein eben angelegtes Feld (z. B. „Anmelde-Schlüssel“, 15.12.2026) fehlte
  // sonst in den Platzhaltern, und die Mail würde erst beim nächsten Öffnen neu geschrieben.
  const e = await systemfelderNachziehen(id);
  const [g, { platzhalter, spalten, ort }, rolle, zuordnungen] = await Promise.all([
    ctDaten<GruppeRoh>(`/groups/${id}`),
    mailPlatzhalterLaden(id),
    teilnehmerRolle(id),
    ctDaten<ZuordnungRoh[]>(`/groups/${id}/members/routines`),
  ]);
  // Maßgeblich ist der Check-in der Gruppe – auch, wenn ihn jemand in ChurchTools umgeschaltet hat (A9-2b).
  const mitQr = checkinAn(g);
  const soll = ablaufMails(
    e,
    g.name,
    platzhalter,
    { ...stand.eigen, zweite: stand.zweite },
    mitQr,
    spalten,
    ort,
  );
  if (soll.unbekannt.length) return stand;
  const datum = loeschDatum(e);
  // A9-3b: Termin oder Tage geändert, oder ein Tag erreicht (R7: ältere vorbeie aus) → die Erinnerungen ziehen mit.
  const sollEr = datum === null ? [] : erinnerungen(e, heute);
  const istEr = erinnerungenIn(unsereFuer(zuordnungen, rolle, 'active'));
  // G3: Die E-Mail-Vorlage muss an jeder Mail hängen – auch nach einer Änderung in ChurchTools selbst. Wer sie nicht sehen
  // darf, kann das nicht richten und schreibt darum ihretwegen nichts.
  const haengen = vorlagenIn(zuordnungen, rolle);
  const { vorlage, hinweis } = await vorlageFuerMails(e.mailVorlage, haengen);
  const mitHinweis = (s: AblaufStand): AblaufStand =>
    hinweis ? { ...s, vorlagenHinweis: hinweis } : s;
  // H3: „Anfrage“ nur, wo der Ablauf läuft – angelegt oder wieder eingeschaltet wird er nie still beim Öffnen.
  const unsere = [...ROUTINEN, ...(stand.anfrage ? [ANFRAGE_ROUTINE] : [])];
  const passt =
    (hinweis === 'unsichtbar' || haengen.every((x) => x === vorlage)) &&
    istEr.length === sollEr.length &&
    istEr.every(
      (x, i) =>
        x.datum === sollEr[i].datum &&
        x.an === sollEr[i].an &&
        x.mail?.subject === soll.erinnerung.betreff &&
        x.mail?.body === soll.erinnerung.html,
    ) &&
    !(mitQr && qrMailAn(g)) &&
    // F7b: die zweite Mail (Text geändert, Spalte umbenannt, Kontakt …).
    zweitePasst(
      unsereFuer(zuordnungen, rolle, 'active'),
      stand.zweite && soll.zweite ? { mail: soll.zweite, wann: stand.zweite.wann } : null,
      stand.absenderId,
    ) &&
    unsere.every((r) => {
      const s = mailSchritt(unsereFuer(zuordnungen, rolle, r.status))?.actionData;
      return s?.subject === soll[r.art].betreff && s?.body === soll[r.art].html;
    }) &&
    (!stand.anfrage || absagePasst(unsereFuer(zuordnungen, rolle, ABSAGE_ROUTINE.status))) &&
    // A9-3a: Termin oder Frist geändert → das Löschdatum zieht mit.
    unsere.every((r) => (wartetBis(unsereFuer(zuordnungen, rolle, r.status)) ?? null) === datum) &&
    // … und die Anmeldung schließt vorher – auch, wenn jemand den Anmeldeschluss später wieder geöffnet hat.
    (datum === null ||
      anmeldeschlussVorLoeschen(g.settings?.signUpClosingDate, datum, zeitzone) === null);
  if (passt) return mitHinweis(stand);
  // E3 (Alwin, 28.10.2026): Ein neues Löschdatum heute oder früher schreibt der Abgleich nie still – ChurchTools entfernte
  // sonst beim bloßen Öffnen alle Anmeldungen. Die Karte „Datenschutz“ zeigt es, gelöscht wird nach der Rückfrage.
  try {
    await ablaeufeEinrichten(id, stand.absenderId, undefined, undefined, {
      heute,
      zeitzone,
      anfrage: !!stand.anfrage,
    });
  } catch (x) {
    if (x instanceof LoeschdatumVorbei) return mitHinweis({ ...stand, loeschenOffen: x.datum });
    throw x;
  }
  return mitHinweis(await ablaeufeLesen(id));
}

/**
 * **Abläufe wieder einschalten** (A9-4) – nach „Rückgängig“ beim Archivieren: ChurchTools schaltet unsere Routinen beim
 * Archivieren ab und beim Zurückholen nicht wieder an (gemessen 24.10.2026). Ohne das blieben Mails und Löschen still
 * aus, und der Abgleich ließe die Veranstaltung liegen (er gleicht nur ab, wo beide an sind). Wartende Läufe sind danach
 * wieder da. Nachgelesen.
 */
export async function ablaeufeWiederAn(id: number): Promise<void> {
  const [zuordnungen, rolle] = await Promise.all([
    ctDaten<ZuordnungRoh[]>(`/groups/${id}/members/routines`),
    teilnehmerRolle(id),
  ]);
  const aus = ALLE_ROUTINEN.map((r) => unsereFuer(zuordnungen, rolle, r.status)).filter(
    (r): r is RoutineRoh => !!r && r.isEnabled !== true,
  );
  for (const r of aus)
    await ctAnfrage(`/routines/${r.id}`, { method: 'PATCH', body: json({ isEnabled: true }) });
  for (const r of aus)
    if ((await ctDaten<RoutineRoh>(`/routines/${r.id}`)).isEnabled !== true)
      throw new NichtUebernommen('das Wiedereinschalten der Abläufe');
}

/**
 * **Für wen die Vorschau rechnet** (A9-2a): die erste Person, die schon so angemeldet ist (mit Platz bzw. wartend) –
 * dann füllt ChurchTools Betrag, Nr. und Link wie echt. Sonst der Absender: Die Felder bleiben dann leer, und die
 * Absätze, die an ihnen hängen, fehlen in der Vorschau.
 */
export async function vorschauPerson(
  id: number,
  art: RoutinenArt | 'anfrage',
  ersatz: number,
): Promise<{ personId: number; echt: boolean }> {
  const [mitglieder, rolle] = await Promise.all([
    ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`),
    teilnehmerRolle(id),
  ]);
  const status = [...ROUTINEN, ANFRAGE_ROUTINE].find((r) => r.art === art)!.status;
  const m = mitglieder.find(
    (x) =>
      typeof x.personId === 'number' && x.groupTypeRoleId === rolle && hatMitgliedStatus(x, status),
  );
  return m?.personId ? { personId: m.personId, echt: true } : { personId: ersatz, echt: false };
}

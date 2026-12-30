/**
 * **Die Sende-Schleife der Anmeldung** – die EINE Stelle für das öffentliche Formular (ohne Login, A6-2, #548) und das
 * Fenster der Seite „Anmelden“ (mit Login, Paket L, L2, Entscheidung E112). Aus `formular/src/senden.ts` herausgezogen,
 * damit es **keinen zweiten Sendeweg** mit eigenen Regeln gibt: Platz oder Warteliste je Person frisch, ein Schlüssel und
 * eine `signup`-Anfrage je Person, Abmelde-Link je Person, Team-Mail, die Fehlerzweige.
 *
 * Was das Netz tut, kommt herein (`Netz`): Das Formular spricht die Instanz ohne Cookie an (`anfrage` in
 * `formular/src/senden.ts`, mit `instanzen.json`-Prüfung), die Seite „Anmelden“ mit der Sitzung (`ctAnfrage`). Die
 * Übersetzung der Statuscodes in Sätze für die Person steht hier einmal (`problemAusStatus`) – beide Wege benutzen sie.
 *
 * `zugang` schaltet nur um, was im Login anders ist (Messung L2-0 (h), 11.12.2026):
 * - **anonym:** Schlüssel mit `{}`, jede Person ist neu (Name und Mail stehen in der Anmeldung).
 * - **login:** Schlüssel mit `{personId: <ich>}` (auch für die Team-Mail), jede Form trägt die `personId` der gewählten
 *   Person; Namen kennt ChurchTools. Was `anmeldungAufbauen` dabei weglässt, steht dort.
 */
import {
  platzPlan,
  platzStandAus,
  abmeldeVorlage,
  type OeffentlicheGruppeRoh,
  type PlatzStand,
} from './oeffentlich';
import { einstellungenLesen, type Antworten, type OeffentlicheEinstellungen } from './formular';
import { optionRest } from './kontingent';
import {
  PasstNicht,
  anmeldungAufbauen,
  kontaktVon,
  mitLink,
  personenNamen,
  type Abgeschickt,
  type CtFormular,
  type PreisWahl,
} from './senden';
import { teamMailText, teamMailVon, teamPersonen } from './teamMail';
import { einladungAnmeldung, istEinladungGruppe, type EinladungKontakt } from './einladung';
import { personenAus, type AnmeldeGruppeRoh, type PersonStand } from './offene';
import type { EinladungErgebnis } from './senden';

/** Was beim Abschicken schiefgehen kann – je Fall ein Satz für die Person, die sich anmeldet. */
export class SendeProblem extends Error {
  /**
   * **Unklar, ob ChurchTools die Anfrage schon hat** (L6, F4): Zeitgrenze, Netz weg oder Status über 500 (nicht 429, nicht
   * 500). Heißt für den `signup`: Die Anmeldung kann angekommen sein – `abschickenMit` sieht nach (Login) bzw. sagt es der
   * Person ehrlich (`UNKLAR`). Gesetzt wird es dort, wo der Fehler entsteht (`anfrage`, `netz`, `problemAusStatus`); vor dem
   * `signup` (Schlüssel, Formular, Platz) ändert es nichts.
   */
  readonly unklar: boolean;
  constructor(message: string, unklar = false) {
    super(message);
    this.name = 'SendeProblem';
    this.unklar = unklar;
  }
}

export const VORUEBERGEHEND =
  'ChurchTools antwortet gerade nicht. Deine Angaben sind noch da – bitte gleich noch einmal versuchen.';
/** 500: kein „antwortet gerade nicht“ – ChurchTools hat geantwortet, mit einem Fehler (#602: so fiel er auf). */
export const SERVERFEHLER =
  'ChurchTools hat einen Fehler gemeldet. Deine Angaben sind noch da – bitte noch einmal versuchen. Klappt es wieder nicht, gib bitte dem Veranstalter Bescheid.';
export const KEIN_NETZ =
  'Keine Verbindung. Deine Angaben sind noch da – bitte die Internetverbindung prüfen und noch einmal versuchen.';
/** Beim `signup` nicht rechtzeitig geantwortet: Die Anmeldung kann angekommen sein – nicht gleich noch einmal schicken. */
export const UNKLAR =
  'ChurchTools hat nicht rechtzeitig geantwortet – vielleicht ist die Anmeldung trotzdem angekommen. Bitte schau erst in dein E-Mail-Postfach, bevor du es noch einmal versuchst.';
/** Im Login fehlt in der Antwort von ChurchTools die Personenliste – ohne sie bekäme jede Person die Adresse der angemeldeten. */
export const LISTE_FEHLT =
  'ChurchTools hat die Personen nicht mitgeliefert – bitte die Seite neu laden. Abgeschickt wurde nichts.';
export const AUSGEBUCHT =
  'Inzwischen ist kein Platz mehr frei, und es gibt keine Warteliste. Abgeschickt wurde nichts.';

/** Texte für die endgültigen Fälle – je Aufruf anders (anmelden, „Deine Anmeldung“). */
export interface AnfrageTexte {
  /** 401/403. */
  gesperrt: string;
  /** 404 – `null`: wie jeder andere abgelehnte Aufruf. */
  nichtGefunden?: string | null;
  /** Andere Ablehnung, mit der Meldung von ChurchTools (falls es eine gibt). */
  abgelehnt: (meldung: string | null) => string;
}

export const ANMELDEN: AnfrageTexte = {
  gesperrt:
    'Zu dieser Veranstaltung kann man sich gerade nicht anmelden – vielleicht ist sie voll oder schon geschlossen. Bei Fragen hilft der Veranstalter weiter.',
  abgelehnt: (text) =>
    `ChurchTools hat die Anmeldung nicht angenommen${text ? `: „${text}“` : ''}. Bitte die Angaben prüfen.`,
};

/**
 * **Was eine abgelehnte Antwort heißt** – die Zweige einzeln: 500 ist ein Fehler von ChurchTools, 429 und alles über 500
 * heißt „antwortet nicht“ (vorübergehend, nichts ist verloren), 401/403 „nicht erlaubt“, 404 je nach Aufruf, sonst die
 * Meldung von ChurchTools. Für JEDEN Aufruf, mit oder ohne Login.
 */
export async function problemAusStatus(
  status: number,
  texte: AnfrageTexte,
  meldung: () => Promise<string | null>,
): Promise<SendeProblem> {
  if (status === 500) return new SendeProblem(SERVERFEHLER);
  if (status === 429) return new SendeProblem(VORUEBERGEHEND);
  if (status > 500) return new SendeProblem(VORUEBERGEHEND, true);
  if (status === 401 || status === 403) return new SendeProblem(texte.gesperrt);
  if (status === 404 && texte.nichtGefunden) return new SendeProblem(texte.nichtGefunden);
  return new SendeProblem(texte.abgelehnt(await meldung()));
}

/** Ein Aufruf an ChurchTools. `pfad` beginnt bei `/publicgroups/…`; das Netz kennt die Adresse davor. */
export interface Netz {
  (pfad: string, init?: { method?: string; body?: string }, texte?: AnfrageTexte): Promise<unknown>;
}

/** Wer anmeldet und mit welchem Schlüssel. */
export type Zugang =
  | { art: 'anonym' }
  | {
      art: 'login';
      /** Die angemeldete Person – ihre Nummer geht in jeden Schlüssel. */
      ich: number;
      /** Die Nummern der Personen in der Reihenfolge von `Antworten.personen`. */
      personIds: number[];
    };

/** Wohin angemeldet wird: Gruppe und Instanz (für die Abmelde-Links). */
export interface Sendeort {
  gruppeId: number;
  instanz: string;
}

/** Ein neuer Schlüssel: ohne Login leer, im Login mit der eigenen Nummer (andere Nummern verbietet ChurchTools). */
export async function neuerToken(netz: Netz, zugang: Zugang, gruppeId: number): Promise<string> {
  const t = (await netz(`/publicgroups/${gruppeId}/token`, {
    method: 'POST',
    body: JSON.stringify(zugang.art === 'login' ? { personId: zugang.ich } : {}),
  })) as { data?: { token?: string } } | null;
  if (!t?.data?.token) throw new SendeProblem(VORUEBERGEHEND);
  return t.data.token;
}

/** Die öffentliche Gruppe, frisch – Plätze, Warteliste und die Einstellungen samt Belegung der Auswahl. */
export async function frischeGruppe(netz: Netz, gruppeId: number): Promise<OeffentlicheGruppeRoh> {
  const g = (await netz(`/publicgroups/${gruppeId}`)) as { data?: OeffentlicheGruppeRoh } | null;
  if (!g?.data) throw new SendeProblem(VORUEBERGEHEND);
  return g.data;
}

/** **Freie Plätze und Warteliste – frisch von ChurchTools** (#602). */
export async function platzStandVon(netz: Netz, gruppeId: number): Promise<PlatzStand> {
  return platzStandAus(await frischeGruppe(netz, gruppeId));
}

/**
 * **Ist die gewählte Option inzwischen ausgebucht?** (A6-5b) – gegen die frisch gelesenen Einstellungen (die Erweiterung
 * schreibt dort die Belegung). Dann wird nichts geschickt.
 */
function ausgebuchtSeitDemLaden(
  e: OeffentlicheEinstellungen,
  wahl: PreisWahl,
  frisch: OeffentlicheGruppeRoh,
): string | null {
  const g = e.preis.grundpreis;
  if (g.art !== 'auswahl') return null;
  const name = g.optionen[wahl.option]?.name;
  const neu = einstellungenLesen(frisch.information?.note)?.preis.grundpreis.optionen.find(
    (o) => o.name === name,
  );
  return neu && optionRest(neu) === 0 ? name : null;
}

/**
 * **Die Personenliste der Antwort auf `GET …/form?token=`** (L6, F5) – `null`, wenn keine Liste dasteht. Gemessen L1
 * (`messung-l1-2026-12-11.md`, 6a): Im Login liefert diese Antwort `requesterId` und `signUpPersons` mit `formData`.
 * Ob ChurchTools sie unter `data` oder daneben nennt, steht dort nicht – beides wird gelesen (die Tests nehmen `data`, wie
 * den Rest der Antwort). Ohne Liste weiß man nicht, welche Adresse zu wem gehört: Im Login wird dann NICHTS geschickt
 * (`abschickenMit`), statt jeder Person die Adresse der angemeldeten einzusetzen.
 */
export function signUpListe(f: unknown): unknown[] | null {
  const antwort = f as { data?: { signUpPersons?: unknown }; signUpPersons?: unknown } | null;
  const liste = antwort?.data?.signUpPersons ?? antwort?.signUpPersons;
  return Array.isArray(liste) ? (liste as unknown[]) : null;
}

/**
 * **Die E-Mail-Adressen, die ChurchTools von den Personen schon hat** – aus `signUpPersons[].formData` der Antwort auf
 * `GET …/form` (nur im Login, gemessen L1: dort steht sie je Person, wenn die Adresse im Formular der Gruppe vorkommt).
 * Je Nummer `null`, wenn keine zu lesen ist; dann gilt die Adresse des Kontakts (`LoginPersonen.mail`). Liest nur,
 * was eindeutig eine Adresse ist – eine andere Form von `formData` ergibt `null`, nie etwas Erratenes.
 */
export function bekannteMails(f: unknown, personIds: readonly number[]): (string | null)[] {
  const liste = signUpListe(f);
  const je = new Map<number, string>();
  if (liste)
    for (const z of liste) {
      const eintrag = z as {
        person?: { domainIdentifier?: unknown } | null;
        formData?: unknown;
      } | null;
      const id = Number(eintrag?.person?.domainIdentifier);
      const daten = eintrag?.formData as { email?: unknown } | null | undefined;
      const mail = typeof daten?.email === 'string' ? daten.email.trim() : '';
      if (Number.isInteger(id) && mail.includes('@')) je.set(id, mail);
    }
  return personIds.map((id) => je.get(id) ?? null);
}

/**
 * **Eine Anmeldung abschicken** – ohne Login wie gemessen (14.10.2026): Token holen, Formular-Aufbau mit den
 * Feldnummern lesen, anmelden. Die Antwort enthält keine Personen; ob jemand schon bekannt ist, sagt
 * `verificationNotice` – dann bestätigt die Person per Mail, bis dahin ändert sich nichts (im Login gibt es das nicht).
 *
 * **Jede Person einzeln** (#602, gemessen 16.10.2026): Mehrere Personen in einer Anmeldung ohne Beziehung lassen
 * ChurchTools abstürzen (500); mit Beziehung „Kind“ würde das erste Kind zur Mutter des zweiten. Deshalb je Person
 * ein eigener Token und eine eigene Anmeldung – Betrag & Co. bleiben bei der ersten (`anmeldungAufbauen`). Im Login
 * trägt jede ihre `personId` (gemessen L2-0 (h): zwei getrennte Anmeldungen, beide 200).
 */
export async function abschickenMit(
  netz: Netz,
  zugang: Zugang,
  ort: Sendeort,
  e: OeffentlicheEinstellungen,
  antworten: Antworten,
  wahl: PreisWahl,
  heute: string,
  /**
   * Adresse der Formular-Seite (ohne `#`) – „Austreten“ in der Mail führt hierher zurück (A6-4). `null`: unbekannt
   * (Seite „Anmelden“, wenn die Gemeinde keine eingetragen hat oder man sie nicht lesen darf) – dann gilt die
   * Abmelde-Seite von ChurchTools.
   */
  formularBasis: string | null,
  weiteres: {
    /** Nur diese Personen (Index) – „Noch einmal“ für die offen gebliebenen. Ohne: alle. */
    nur?: number[];
    /** Anmelde-Nr. (A6-5a) – dieselbe bei jeder Person und bei „noch einmal“. */
    nr?: string;
  } = {},
): Promise<Abgeschickt> {
  const { nur, nr } = weiteres;
  const gruppe = ort.gruppeId;
  const basis = `/publicgroups/${gruppe}`;
  // Wer bekommt einen Platz? Danach richtet sich der Betrag (A6-5a: Warteliste zahlt erst beim Nachrücken).
  const frisch = await frischeGruppe(netz, gruppe);
  let stand: PlatzStand | null = platzStandAus(frisch);
  const plan = platzPlan(stand, antworten.personen.length);
  // A6-5b: Belegt die Anmeldung die Option (jemand bekommt einen Platz), muss sie noch frei sein.
  const voll = !nur && plan.includes('platz') ? ausgebuchtSeitDemLaden(e, wahl, frisch) : null;
  if (voll)
    throw new SendeProblem(
      `„${voll}“ ist inzwischen ausgebucht. Bitte eine andere Auswahl wählen – abgeschickt wurde nichts.`,
    );
  let token = await neuerToken(netz, zugang, gruppe);
  const f = (await netz(`${basis}/form?token=${encodeURIComponent(token)}`)) as {
    data?: CtFormular;
  } | null;
  if (!f?.data?.form) throw new SendeProblem(VORUEBERGEHEND);
  // F5: Im Login steht je Person die Adresse in der Liste. Fehlt die ganze Liste, würde `anmeldungAufbauen` jeder Person
  // die Adresse der angemeldeten einsetzen (und eine fremde Adresse still überschreiben) – dann lieber nichts schicken.
  // Ist die Liste da und eine Person hat keine Adresse, bleibt es beim Rückfall auf die Adresse des Kontakts.
  if (zugang.art === 'login' && signUpListe(f) === null) throw new SendeProblem(LISTE_FEHLT);
  const mails = bekannteMails(f, zugang.art === 'login' ? zugang.personIds : []);
  // F4: Wer vor dem Abschicken schon in der Liste stand, beweist durch seinen Stand nichts über diesen Aufruf.
  const vorher = new Map(
    personenAus((frisch as AnmeldeGruppeRoh).signUpPersons).map((p) => [p.id, p.stand]),
  );
  let anmeldung;
  try {
    anmeldung = anmeldungAufbauen(e, antworten, wahl, heute, f.data, {
      nr,
      mitPlatz: plan.map((x) => x === 'platz'),
      anfrage: !!stand.anfrage,
      login:
        zugang.art === 'login'
          ? {
              ich: zugang.ich,
              personen: zugang.personIds.map((personId, i) => ({
                personId,
                mail: mails[i],
              })),
            }
          : undefined,
    });
  } catch (fehler) {
    if (fehler instanceof PasstNicht)
      throw new SendeProblem(
        'Diese Anmeldung ist gerade nicht richtig eingerichtet. Bitte dem Veranstalter Bescheid geben – abgeschickt wurde nichts.',
      );
    throw fehler;
  }
  const namen = personenNamen(e, antworten);
  const mail = kontaktVon(e, antworten).mail;
  const ergebnis: Abgeschickt = {
    personen: [],
    mail,
    ...(stand.anfrage ? { anfrage: true as const } : {}),
  };
  const reihe = nur ?? antworten.personen.map((_, i) => i);
  for (const [n, i] of reihe.entries()) {
    try {
      // Direkt davor frisch nachsehen: Ob es ein Platz oder die Warteliste wird, sagt nur dieser Stand (gemessen).
      const jetzt = stand ?? (await platzStandVon(netz, gruppe));
      const platz = platzPlan(jetzt, 1)[0];
      // H3: Bestätigt die Leitung jede Anmeldung, ist man mit einem Platz erst angefragt. Die Antwort auf `signup` ist in
      // beiden Fällen dieselbe (gemessen 30.12.2026).
      const mitPlatz = jetzt.anfrage ? 'angefragt' : 'angemeldet';
      stand = null;
      if (platz === 'kein') throw new SendeProblem(AUSGEBUCHT);
      if (n > 0) token = await neuerToken(netz, zugang, gruppe);
      let nachgesehen: PersonStand | null = null;
      let antwort: { verificationNotice?: boolean; verificationEmail?: string | null } | null;
      try {
        antwort = (await netz(`${basis}/signup`, {
          method: 'POST',
          // A6-4: „Austreten“ in der Mail von ChurchTools führt auf „Deine Anmeldung“ (gemessen 16.10.2026).
          body: JSON.stringify({
            token,
            // A9-1: der Schlüssel dieser Person für den Link zu „Deine Anmeldung“ in der Bestätigungsmail. Nur der
            // Schlüssel – den festen Teil davor setzt die Mail selbst (`abmeldePraefix`, Sicherheit 15.12.2026).
            forms: [
              formularBasis ? mitLink(anmeldung, anmeldung.forms[i], token) : anmeldung.forms[i],
            ],
            hasAcceptedPrivacyForSelf: anmeldung.hasAcceptedPrivacyForSelf,
            hasAcceptedPrivacyForOther: anmeldung.hasAcceptedPrivacyForOther,
            signOutUrlTemplate: formularBasis
              ? abmeldeVorlage(formularBasis, ort.instanz)
              : undefined,
          }),
        })) as { verificationNotice?: boolean; verificationEmail?: string | null } | null;
      } catch (x) {
        // F4: Nur dieser Aufruf. Zeitgrenze, Netz weg oder Status über 500 heißt hier „unklar“ – ChurchTools kann die
        // Anmeldung schon haben. Im Login nachsehen (dieselbe Quelle wie die Seite: `signUpPersons`); ohne Beleg gilt
        // `UNKLAR`. 429 und alles, was vor dem `signup` schiefging, bleibt wie es war.
        if (!(x instanceof SendeProblem) || !x.unklar) throw x;
        nachgesehen =
          zugang.art === 'login'
            ? await standNachgesehen(
                netz,
                gruppe,
                zugang.personIds[i],
                vorher.get(zugang.personIds[i]),
              )
            : null;
        if (!nachgesehen) throw new SendeProblem(UNKLAR, true);
        antwort = null;
      }
      if (antwort?.verificationNotice && antwort.verificationEmail)
        ergebnis.mail = antwort.verificationEmail;
      ergebnis.personen.push({
        index: i,
        name: namen[i],
        ergebnis: antwort?.verificationNotice
          ? 'bestaetigen'
          : nachgesehen
            ? nachgesehen === 'IN_GROUP'
              ? 'angemeldet'
              : // `REQUESTED` heißt angefragt oder wartend – welches von beiden, sagt der Stand davor.
                jetzt.anfrage && platz === 'platz'
                ? 'angefragt'
                : 'warteliste'
            : platz === 'platz'
              ? mitPlatz
              : 'warteliste',
      });
    } catch (fehler) {
      // Noch niemand angemeldet → wie bisher: Meldung am Formular, die Eingaben bleiben.
      if (ergebnis.personen.length === 0) throw fehler;
      // Sonst sagt die Ergebnis-Seite genau, wer drin ist; „Noch einmal“ schickt nur den Rest.
      const ausgebucht = fehler instanceof SendeProblem && fehler.message === AUSGEBUCHT;
      for (const j of reihe.slice(n))
        ergebnis.personen.push({
          index: j,
          name: namen[j],
          ergebnis: ausgebucht ? 'ausgebucht' : 'offen',
        });
      ergebnis.meldung = ausgebucht
        ? 'Inzwischen ist kein Platz mehr frei, und es gibt keine Warteliste.'
        : fehler instanceof Error
          ? fehler.message
          : 'Das hat nicht geklappt.';
      break;
    }
  }
  await teamMail(netz, zugang, gruppe, e, antworten, ergebnis, nr);
  return ergebnis;
}

/**
 * **Hat ChurchTools die Anmeldung doch angenommen?** (L6, F4, nur im Login) – nach einem unklaren Fehler beim `signup`
 * frisch lesen, was `GET /publicgroups/{id}` zur Person sagt (`signUpPersons`, wie die Seite „Anmelden“ es liest):
 * `IN_GROUP` = angemeldet, `REQUESTED` = angefragt oder auf der Warteliste. Nur ein Wechsel gegenüber dem Stand VOR dem Abschicken
 * (`vorher`) zählt als Beleg. `null`, wenn nichts zu belegen ist – auch wenn das Nachsehen selbst scheitert: Dann bleibt es
 * bei „unklar“, nie bei „nichts passiert“.
 */
async function standNachgesehen(
  netz: Netz,
  gruppeId: number,
  personId: number,
  vorher: PersonStand | undefined,
): Promise<'IN_GROUP' | 'REQUESTED' | null> {
  try {
    const g = (await frischeGruppe(netz, gruppeId)) as AnmeldeGruppeRoh;
    const jetzt = personenAus(g.signUpPersons).find((p) => p.id === personId)?.stand;
    return (jetzt === 'IN_GROUP' || jetzt === 'REQUESTED') && jetzt !== vorher ? jetzt : null;
  } catch {
    return null;
  }
}

/**
 * **Die Team-Mail** (F7c) – über „Leiter kontaktieren“ an alle Leiter der Gruppe (gemessen M2), für die Personen, die
 * dieser Aufruf angemeldet hat („Noch einmal“ schickt dann eine eigene für den Rest). Absender ist, wer anmeldet:
 * Antworten gehen an sie. **Die Anmeldung steht schon** – scheitert die Mail (Netz, keine Leitung mit Mail-Adresse →
 * 500), bleibt die Ergebnis-Seite, wie sie ist; die Leitung sieht die Anmeldung ja in der Erweiterung.
 */
async function teamMail(
  netz: Netz,
  zugang: Zugang,
  gruppe: number,
  e: OeffentlicheEinstellungen,
  antworten: Antworten,
  ergebnis: Abgeschickt,
  nr: string | undefined,
): Promise<void> {
  if (!teamMailVon(e).an) return;
  const personen = teamPersonen(ergebnis.personen);
  if (!personen.length) return;
  try {
    const k = kontaktVon(e, antworten);
    await netz(`/publicgroups/${gruppe}/mailToLeaders`, {
      method: 'POST',
      body: JSON.stringify({
        token: await neuerToken(netz, zugang, gruppe),
        name: `${k.vor} ${k.nach}`.trim() || personen[0].name,
        email: k.mail || ergebnis.mail,
        message: teamMailText(e, antworten, personen, nr),
      }),
    });
  } catch (x) {
    console.warn('Team-Mail nicht verschickt', x);
  }
}

/** Hat dieser Aufruf jemanden angemeldet (Platz, Warteliste oder per Mail zu bestätigen)? Nur dann wird eingeladen. */
export const jemandDrin = (a: Abgeschickt): boolean =>
  a.personen.some((p) => p.ergebnis !== 'offen' && p.ergebnis !== 'ausgebucht');

/**
 * **Die zweite Anmeldung: der Kontakt in die Einladungsgruppe** (Paket L, L4, E107) – nur ohne Login, nur mit dem Haken
 * (E102), erst NACH der eigentlichen Anmeldung. Ein eigener Schlüssel und ein eigener Formular-Aufbau DIESER Gruppe (andere
 * Feldnummern als die Veranstaltung; keine Anmelde-Nr. – die gehört zur Veranstaltung, E120).
 *
 * **Wirft nie.** Die Anmeldung steht schon: Scheitert die Einladung (Netz, Zeitgrenze, 5xx, fremde Instanz, Feld fehlt),
 * heißt das Ergebnis `gescheitert`, und die Ergebnis-Seite sagt in einem Satz, dass die Anmeldung trotzdem gilt. Ein
 * Fehler hier darf nie als Fehler der Anmeldung erscheinen – sonst klickte die Person noch einmal und wäre doppelt
 * angemeldet. Eine schon bekannte Person bestätigt erst per Mail (`verificationNotice`, gemessen L2-0 (a2)).
 */
export async function einladungAnmelden(
  netz: Netz,
  gruppeId: number,
  kontakt: EinladungKontakt,
): Promise<EinladungErgebnis> {
  try {
    const basis = `/publicgroups/${gruppeId}`;
    // Erst die Gruppe lesen (anonym lesbar, gemessen 14.12.2026): F6b – `einladungGruppe` steht in der öffentlichen
    // Beschreibung der Veranstaltung, wer sie bearbeitet, könnte sonst eine beliebige öffentliche Gruppe eintragen. Nur die
    // Einladungsgruppe (Kennung in der Beschreibung) bekommt etwas; sonst geht kein Schlüssel raus.
    const g = await frischeGruppe(netz, gruppeId);
    if (!istEinladungGruppe(g.information?.note))
      throw new SendeProblem('Das ist keine Einladungsgruppe – nichts geschickt');
    const modus = g.settings?.emailVerificationMode;
    if (modus === 'all') {
      // F2 (E121): Mit Bestätigung für alle ist der Schlüssel mit der Adresse das Anmelden selbst – ChurchTools schickt
      // die Mail „Anmeldung abschließen“ mit einem Link auf die EIGENE Seite; dort trägt die Person ihren Namen ein
      // (gemessen 14.12.2026: 200, kein Schlüssel in der Antwort). Kein Formular, kein `signup` von hier.
      if (!kontakt.mail.includes('@')) throw new PasstNicht('E-Mail-Adresse des Kontakts fehlt');
      await netz(`${basis}/token`, {
        method: 'POST',
        body: JSON.stringify({ email: kontakt.mail }),
      });
      return 'link';
    }
    // Altbestand (bis jemand „Einrichten“ drückt): der bisherige Weg. Alles andere ist unbekannt – nichts schicken.
    if (modus !== 'existing')
      throw new SendeProblem('Die Einladungsgruppe ist anders eingestellt – nichts geschickt');
    const token = await neuerToken(netz, { art: 'anonym' }, gruppeId);
    const f = (await netz(`${basis}/form?token=${encodeURIComponent(token)}`)) as {
      data?: CtFormular;
    } | null;
    if (!f?.data?.form) throw new SendeProblem(VORUEBERGEHEND);
    const anmeldung = einladungAnmeldung(f.data, kontakt);
    const antwort = (await netz(`${basis}/signup`, {
      method: 'POST',
      body: JSON.stringify({ token, ...anmeldung }),
    })) as { verificationNotice?: boolean } | null;
    return antwort?.verificationNotice ? 'bestaetigen' : 'eingeladen';
  } catch (x) {
    console.warn('Einladung zu ChurchTools nicht angemeldet', x);
    return 'gescheitert';
  }
}

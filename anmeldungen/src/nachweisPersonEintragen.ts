/**
 * **Person eintragen** (N4, Entwurf `n4-person-eintragen-v1`, Entscheidung Alwin 02.12.2026 nach M13) – eine Vertrauensperson
 * der Art oder ein Admin trägt eine Person von Hand in die Nachweis-Gruppe ein, auf einem von zwei Wegen:
 *
 * - **Aufforderung schicken:** eintragen – ChurchTools startet den Ablauf der Art und schickt die Aufforderung und die
 *   Einladung (M10/M11).
 * - **Einsicht gleich festhalten:** eintragen wie oben (M13: ohne Mail geht es nicht; der Aufforderungstext sagt „Hast du
 *   deinen Nachweis schon gezeigt, musst du nichts tun“) und **direkt danach** die Einsicht festhalten – mit derselben
 *   Regel wie das Fenster „Einsicht festhalten“ (`einsichtFesthalten`: Felder, „Einsicht nehmen“ erledigen, „Erneut
 *   einsehen“ auf „Gültig bis“).
 *
 * Eine Stelle je Regel: eingetragen wird über den Anschluss von „Eintragen beim Öffnen“ (`eintragPort.anlegen`, N3c),
 * Fehler werden dort unterschieden (`fehlerArt`); neue Personen legt `personAnlegen` an (Von Hand). Den Stand für die
 * Leitungen schreibt die Seite beim Neuladen danach (`nachweiseSeiteLaden`, N3a).
 *
 * **Nie austragen:** Austragen löscht die Folgeaufgaben (M10, § 72a). Scheitert das Festhalten nach dem Eintragen, bleibt die
 * Person drin – `EingetragenOhneEinsicht` sagt es, nachgetragen wird auf der Seite.
 */
import { ApiError, NichtUebernommen, Unklar } from '@ui/ct/fehler';
import { ctPortMit } from '@ui/ct/ctPort';
import { mitgliedOderNichts } from '@ui/ct/mitglieder';
import { gruppenartRollen } from '@shared/ct/gruppenart';
import { NACHWEIS_AUFGABE_ERSTE, gleicherGruppenName } from '@shared/anmeldung/nachweise';
import { eintragPort, fehlerArt } from './nachweisEintragen';
import {
  EinsichtTeilweise,
  einsichtFesthalten,
  type EinsichtEingabe,
  type EinsichtZeit,
} from './nachweisEinsicht';
import { nachweisPersonenLesen, type NachweisPerson } from './nachweisPersonen';
import { gespeicherteVorgaben } from './gemeinde';
import { personAnlegen, type NeuePerson } from './vonHand';
import { fehlerMeldung } from './zustand';
import type { NachweisArt } from './nachweisArten';

/** Die Person steht schon in der Nachweis-Gruppe (403 `member.add.already-in-group`) – nichts wurde doppelt eingetragen. */
export class SchonInDerGruppe extends Error {
  constructor(readonly personId: number) {
    super('Die Person ist schon in der Gruppe.');
    this.name = 'SchonInDerGruppe';
  }
}

/** Eingetragen (die Mail ist raus), aber die Einsicht ist nicht (ganz) festgehalten. Die Person bleibt in der Gruppe. */
export class EingetragenOhneEinsicht extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EingetragenOhneEinsicht';
  }
}

export type EintragWer =
  | { art: 'da'; personId: number; name: string }
  | { art: 'neu'; neu: NeuePerson; trotzdem: boolean };

export interface PersonEintragenEingabe {
  art: Pick<NachweisArt, 'id' | 'name' | 'einstellungen'>;
  /** Die Gruppenart „Nachweis“ – für die Teilnehmer-Rolle. */
  typId: number;
  wer: EintragWer;
  heute: string;
  /** `null`: nur die Aufforderung. Sonst die Einsicht, die direkt danach festgehalten wird. */
  einsicht: Pick<EinsichtEingabe, 'eingesehenAm' | 'ausgestelltAm' | 'ergebnis'> | null;
}

export interface PersonEintragenZeit extends EinsichtZeit {
  /** Wie oft nach der Aufgabe „Einsicht nehmen“ geschaut wird (Standard 3; gemessen M13: sie steht schon beim Antworten). */
  aufgabeVersuche?: number;
}

/** Der Satz vor dem Speichern – bei beiden Wegen (Alwin 02.12.2026 nach M13: „Mail geht mit, Text passt“). */
export const mailSatz = (vor: string) =>
  `ChurchTools schickt ${vor || 'der Person'} sofort die Mail mit der Aufforderung und eine Einladung zu ChurchTools – das lässt sich nicht zurückholen.`;

const ganz = (n: { vor: string; nach: string }) => `${n.vor.trim()} ${n.nach.trim()}`.trim();
const warteEcht = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Das Mitglied, wie das Nachlesen es braucht. */
interface MitgliedKurz {
  groupTypeRoleId?: number;
  groupMemberStatus?: string;
}

/**
 * **In die Nachweis-Gruppe eintragen** – die Zweige einzeln:
 * - 403 „schon drin“ → `SchonInDerGruppe` (kein Fehler, nichts doppelt),
 * - anderes 403 → kein Recht an dieser Art,
 * - 404 → Gruppe oder Person gibt es nicht (mehr),
 * - Drosselung, Zeitüberschreitung, 5xx, Netz → **nachsehen**, ob die Person trotzdem drin ist (dann weiter wie eingetragen);
 *   nicht drin → „nicht eingetragen, noch einmal versuchen“; lässt sich auch das nicht lesen → `Unklar` (erst nachsehen,
 *   dann wiederholen – ein zweites Eintragen lehnt ChurchTools zwar ab, aber man soll wissen, ob die Mail schon raus ist).
 * Danach nachgelesen: nur „aktiv als Teilnehmer“ zählt (ein 200 ist kein Beleg).
 */
async function eintragen(
  gruppe: number,
  personId: number,
  rolle: number,
  name: string,
  artName: string,
) {
  try {
    await eintragPort.anlegen(gruppe, personId, rolle);
  } catch (e) {
    const f = fehlerArt(e);
    if (f === 'schonDrin') throw new SchonInDerGruppe(personId);
    if (f === 'keinRecht')
      throw new ApiError(
        403,
        `Dir fehlt in ChurchTools das Recht, in „Nachweis: ${artName}“ einzutragen. Es wurde nichts eingetragen.`,
      );
    if (e instanceof ApiError && e.status === 404)
      throw new ApiError(
        404,
        'Die Nachweis-Gruppe oder die Person gibt es in ChurchTools nicht (mehr). Bitte die Seite neu laden.',
      );
    // Vorübergehend: Vielleicht ist es trotzdem angekommen – nachsehen statt raten.
    let m: MitgliedKurz | null;
    try {
      m = await mitgliedOderNichts<MitgliedKurz>(gruppe, personId);
    } catch {
      throw new Unklar(
        `ChurchTools hat nicht geantwortet. Ob ${name} eingetragen ist, ließ sich nicht prüfen – bitte die Seite neu laden und nachsehen, bevor du es noch einmal versuchst.`,
      );
    }
    if (!m)
      throw new ApiError(
        503,
        `ChurchTools hat nicht geantwortet – ${name} ist nicht eingetragen. ${fehlerMeldung(e).text}`,
      );
  }
  const m = await mitgliedOderNichts<MitgliedKurz>(gruppe, personId);
  if (!m || m.groupMemberStatus !== 'active' || m.groupTypeRoleId !== rolle)
    throw new NichtUebernommen('das Eintragen');
}

/**
 * **Person eintragen** – siehe oben. Liefert die Meldung für die Seite. Wirft `SchonInDerGruppe`, `GibtEsSchon` (neue
 * Person mit vorhandenem Namen), `EingetragenOhneEinsicht` oder einen Fehler, bei dem nichts eingetragen ist.
 */
export async function personZumNachweis(
  e: PersonEintragenEingabe,
  zeit: PersonEintragenZeit = {},
): Promise<{ personId: number; text: string }> {
  const { warte = warteEcht, aufgabeVersuche = 3, pauseMs = 1000 } = zeit;
  const { teilnehmer } = await gruppenartRollen(
    ctPortMit('Dir fehlt in ChurchTools das Recht dafür.'),
    e.typId,
  );
  if (teilnehmer === null)
    throw new ApiError(422, 'Die Gruppenart „Nachweis“ hat keine Teilnehmer-Rolle.');

  let personId: number;
  let name: string;
  if (e.wer.art === 'neu') {
    const v = await gespeicherteVorgaben();
    if (!v)
      throw new ApiError(
        422,
        'Für neue Personen ist noch nicht festgelegt, welchen Status, Standort und Bereich sie bekommen. Das legt ein Gruppen-Admin einmal für die Gemeinde fest (Startseite → Einstellungen).',
      );
    name = ganz(e.wer.neu);
    personId = await personAnlegen(v, e.wer.neu, e.heute, e.wer.trotzdem);
  } else {
    personId = e.wer.personId;
    name = e.wer.name;
  }

  await eintragen(e.art.id, personId, teilnehmer, name, e.art.name);
  if (!e.einsicht)
    return {
      personId,
      text: `${name} ist in „Nachweis: ${e.art.name}“ – ChurchTools hat die Aufforderung geschickt.`,
    };

  // ── Die Einsicht direkt danach – nie austragen, wenn es hier scheitert ──
  const ohne = (grund: string) =>
    new EingetragenOhneEinsicht(
      `${name} ist eingetragen, die Aufforderung ist raus. Die Einsicht ist noch nicht festgehalten: ${grund} Auf der Seite „Nachweise“ auf ${name} klicken und „Einsicht festhalten“ wählen.`,
    );
  let person: NachweisPerson | undefined;
  try {
    for (let i = 0; i < aufgabeVersuche; i++) {
      if (i > 0) await warte(pauseMs);
      person = (await nachweisPersonenLesen(e.art, teilnehmer))?.find(
        (p) => p.personId === personId,
      );
      if (person?.aufgabe && gleicherGruppenName(person.aufgabe.titel, NACHWEIS_AUFGABE_ERSTE))
        break;
    }
  } catch (x) {
    throw ohne(fehlerMeldung(x).text);
  }
  if (!person?.aufgabe || !gleicherGruppenName(person.aufgabe.titel, NACHWEIS_AUFGABE_ERSTE))
    throw ohne(`Die Aufgabe „${NACHWEIS_AUFGABE_ERSTE}“ ist noch nicht da.`);
  try {
    const r = await einsichtFesthalten(
      { art: e.art, person: { ...person, name }, ...e.einsicht, heute: e.heute },
      zeit,
    );
    return { personId, text: `${r.text} Die Aufforderung ging trotzdem raus.` };
  } catch (x) {
    throw ohne(x instanceof EinsichtTeilweise ? x.message : fehlerMeldung(x).text);
  }
}

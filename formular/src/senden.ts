import {
  LADE_FEHLER_TEXT,
  abmeldeDatenAus,
  apiBasis,
  type AbmeldeDaten,
  type AbmeldeOrt,
  type AnmeldeOrt,
  type PlatzStand,
} from '@shared/anmeldung/oeffentlich';
import {
  istLeitung,
  type Antworten,
  type OeffentlicheEinstellungen,
} from '@shared/anmeldung/formular';
import { kontaktVon, type Abgeschickt, type PreisWahl } from '@shared/anmeldung/senden';
import { einladungErlaubt } from '@shared/anmeldung/einladung';
import {
  ANMELDEN,
  KEIN_NETZ,
  SendeProblem,
  VORUEBERGEHEND,
  abschickenMit,
  einladungAnmelden,
  jemandDrin,
  platzStandVon,
  problemAusStatus,
  type AnfrageTexte,
  type Netz,
} from '@shared/anmeldung/sendeSchleife';
import { WARTEN_MS, zielFehler } from './laden';

/**
 * **Eine Anmeldung abschicken** (A6-2, #548) – ohne Login. Die Schleife selbst (Platz/Warteliste, ein Schlüssel und eine
 * Anfrage je Person, Team-Mail) steht seit Paket L (L2, E112) in `@shared/anmeldung/sendeSchleife`, damit die Seite
 * „Anmelden“ mit Login keinen zweiten Sendeweg hat. Hier bleibt, was nur dieses Formular ist: der Aufruf ohne Cookie,
 * mit Zeitgrenze und der Prüfung gegen `instanzen.json`.
 */
export { SendeProblem, type AnfrageTexte };

/**
 * Ein Aufruf ohne Login, mit Zeitgrenze. Vorübergehendes (Netz, Zeitgrenze, 429, 5xx) wirft `SendeProblem` mit
 * „noch einmal versuchen“ – die Eingaben bleiben. Die endgültigen Fälle sagen `texte` (A6-4: eine Stelle für beide
 * Seiten).
 */
export async function anfrage(
  url: string,
  init: RequestInit = {},
  texte: AnfrageTexte = ANMELDEN,
): Promise<unknown> {
  // Dieselbe Prüfung wie beim Laden (#843): Nur die Instanzen aus `instanzen.json` bekommen Eingaben.
  const ziel = await zielFehler(url);
  if (ziel) throw new SendeProblem(LADE_FEHLER_TEXT[ziel].text);
  const abbruch = new AbortController();
  const uhr = setTimeout(() => abbruch.abort(), WARTEN_MS);
  let r: Response;
  try {
    r = await fetch(url, {
      ...init,
      credentials: 'omit',
      signal: abbruch.signal,
      headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch {
    // F4 (L6): Zeitgrenze oder Netz weg – ChurchTools kann die Anfrage schon haben (`unklar`, sagt es beim `signup`).
    throw new SendeProblem(abbruch.signal.aborted ? VORUEBERGEHEND : KEIN_NETZ, true);
  } finally {
    clearTimeout(uhr);
  }
  if (!r.ok)
    throw await problemAusStatus(r.status, texte, () =>
      r
        .json()
        .then(
          (j: { translatedMessage?: string; message?: string }) => j.translatedMessage ?? j.message,
        )
        .then((m) => m ?? null)
        .catch(() => null),
    );
  return r.status === 204 ? null : r.json();
}

/** Das Netz dieses Formulars: die Instanz aus dem Link, ohne Cookie. */
const netzVon =
  (ort: AnmeldeOrt): Netz =>
  (pfad, init, texte) =>
    anfrage(`${apiBasis(ort)}${pfad}`, init, texte);

export async function abschicken(
  ort: AnmeldeOrt,
  e: OeffentlicheEinstellungen,
  antworten: Antworten,
  wahl: PreisWahl,
  heute: string,
  /** Adresse dieser Seite (ohne `#`) – „Austreten“ in der Mail führt hierher zurück (A6-4). */
  formularBasis: string,
  weiteres: {
    /** Nur diese Personen (Index) – „Noch einmal“ für die offen gebliebenen. Ohne: alle. */
    nur?: number[];
    /** Anmelde-Nr. (A6-5a) – dieselbe bei jeder Person und bei „noch einmal“. */
    nr?: string;
    /**
     * L4: Nummer der Einladungsgruppe, wenn der Haken „Zugang zu ChurchTools“ gesetzt ist – dann folgt NACH der Anmeldung
     * die zweite in diese Gruppe (`einladungAnmelden`). Nicht bei „noch einmal“ (`nur`): eingeladen wird einmal.
     */
    einladung?: number;
  } = {},
): Promise<Abgeschickt> {
  const { einladung, ...rest } = weiteres;
  const netz = netzVon(ort);
  const ergebnis = await abschickenMit(
    netz,
    { art: 'anonym' },
    ort,
    e,
    antworten,
    wahl,
    heute,
    formularBasis,
    rest,
  );
  // L6 (F1): Auch ein veralteter Zustand schickt keine Einladung für unter 16-Jährige – dieselbe Regel wie die Oberfläche.
  if (
    einladung !== undefined &&
    !rest.nur &&
    jemandDrin(ergebnis) &&
    einladungErlaubt(e, antworten, heute)
  )
    ergebnis.einladung = await einladungAnmelden(netz, einladung, kontaktVon(e, antworten));
  return ergebnis;
}

/**
 * **Freie Plätze und Warteliste – frisch von ChurchTools** (#602), ohne Login. Für den Hinweis beim Hinzufügen einer
 * Person und vor jeder einzelnen Anmeldung.
 */
export async function platzStand(ort: AnmeldeOrt): Promise<PlatzStand> {
  return platzStandVon(netzVon(ort), ort.gruppeId);
}

const ABSAGEN: AnfrageTexte = {
  gesperrt: 'Absagen geht gerade nicht. Bitte den Veranstalter direkt ansprechen.',
  nichtGefunden:
    'Dieser Link gilt nicht mehr – vielleicht wurde schon abgesagt. Bei Fragen hilft der Veranstalter weiter.',
  abgelehnt: (text) =>
    `ChurchTools hat die Absage nicht angenommen${text ? `: „${text}“` : ''}. Bitte den Veranstalter ansprechen.`,
};

/**
 * **Eine Person absagen** (A6-4) – ohne Login mit dem Schlüssel aus der Mail: `POST /publicgroups/{id}/signout`
 * (gemessen 16.10.2026: 204, Mitgliedschaft weg, Person bleibt). **Danach nachlesen:** Steht die Person noch da, hat
 * ChurchTools nicht abgesagt – ein „204“ allein ist kein Beleg. Gibt den neuen Stand zurück.
 */
export async function absagen(
  ort: AbmeldeOrt,
  personId: number,
  /** Die Veranstaltung, soweit lesbar – die Leitung (`istLeitung`) sagt hier nie ab (R2-1), auch wenn die Anzeige umgangen wird. */
  e?: Pick<OeffentlicheEinstellungen, 'leitung'>,
): Promise<AbmeldeDaten> {
  if (e && istLeitung(e, personId))
    throw new SendeProblem(
      'Die Leitung sagt hier nicht ab – das nähme sie aus dem Team. Bitte in ChurchTools ändern oder den Veranstalter ansprechen.',
    );
  const basis = `${apiBasis(ort)}/publicgroups/${ort.gruppeId}`;
  await anfrage(
    `${basis}/signout`,
    { method: 'POST', body: JSON.stringify({ token: ort.token, personIds: [personId] }) },
    ABSAGEN,
  );
  const neu = abmeldeDatenAus(
    await anfrage(`${basis}/signoutdata?token=${encodeURIComponent(ort.token)}`, {}, ABSAGEN),
  );
  if (!neu || neu.personen.some((p) => p.id === personId))
    throw new SendeProblem(
      'ChurchTools hat die Absage nicht übernommen. Bitte gleich noch einmal versuchen.',
    );
  return neu;
}

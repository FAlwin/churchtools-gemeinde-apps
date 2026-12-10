/**
 * **Die Mails im Freigabe-Weg senden** (Bauplan Website W3b-3, E-W20). Die Regeln (wer bekommt was, was steht drin) stehen rein
 * in `@shared/website/mail`, der Schalter und die Leitung in `@shared/website/mailWerte`; gesendet wird mit dem gemeinsamen
 * Baustein `@ui/ct/mailSenden` (derselbe wie das Anmelde-Tool). Hier steht nur das Zusammenstecken mit ChurchTools.
 *
 * **Eine Mail macht nie eine Handlung rückgängig und lässt nie eine scheitern:** Aufgerufen wird erst, **nachdem** der Status
 * geschrieben bzw. die Seite freigegeben **und nachgelesen** ist; und diese Funktionen **werfen nicht** – sie sagen im
 * Ergebnis, was geschah (`MailErgebnis`), die Oberfläche zeigt es als kurzen Hinweis. Drei Ausgänge, die der Mensch
 * unterscheiden muss:
 * - **gesendet** – ChurchTools hat die Mail angenommen (und, wo die Adresse bekannt ist, im Protokoll belegt);
 * - **nicht verschickt** – sicher nicht (abgelehnt, kein Recht, gebremst, oder schon das Vorbereiten – Schalter lesen,
 *   Leitung finden – ist gescheitert), mit dem Grund;
 * - **unklar** – ChurchTools hat nicht (rechtzeitig) geantwortet und nichts ist belegt: **nichts wird wiederholt** (doppelte Mails).
 * Ist der Schalter aus oder niemand übrig, gibt es weder Aufruf noch Hinweis (`aus`, `niemand`).
 *
 * **Bereiche (W3b-4c, E-W29):** Bei einer Seite einer Untergruppe U geht die Mail an die Leitung von U (live gelesen: Rollen,
 * Wert `website-leitung` von U, Mitglieder) **und** an die Leitung der Website – diese aus dem Wert `website-empfaenger`, den
 * `empfaengerNachziehen` beim Öffnen durch die Leitung der Website festhält (fehlt er: nur die Leitung von U, kein Fehler).
 * **Offene Lücke (ungemessen):** Ob ein Website-Redakteur, der nicht in U ist, Mitglieder und Rollen von U lesen kann. Liefert
 * ChurchTools dort `[]`, bekommt nur die Leitung der Website die Mail; ein echter Lesefehler (Netz, 5xx, 401/403) lässt – wie
 * bisher – die Planung scheitern (`nichtVerschickt` mit Grund, die Handlung selbst bleibt gültig).
 * Gesendet wird mit einer Gruppe, in der der Handelnde Mitglied ist (`mailGruppe`).
 *
 * Keine Namen, IDs oder Adressen in `console.*`.
 */
import { modulPort } from '@ui/ct/modulPort';
import { ctAlleSeiten, ctBasis } from '@ui/ct/verbindung';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { mailSenden, UnklarObVerschickt } from '@ui/ct/mailSenden';
import { erweiterungsLink } from '@ui/erweiterung/kuerzel';
import { ctId } from '@shared/ct/ctId';
import { werteLesen, type Wert } from '@shared/ct/modulDaten';
import { gruppenRollenAus, rollenLesen } from '@shared/ct/rollenRechte';
import type { Schreiber } from '@shared/ct/sperre';
import { mitgliederAus, type RohMitglied } from '@shared/organigramm/mitglieder';
import {
  freigabeMails,
  leitungsRollen,
  leitungsTypen,
  leitungVon,
  mailGruppe,
  mailText,
  ohneMich,
  zurueckEmpfaenger,
  type FreigegebeneSeite,
  type GruppenMitglied,
  type MailAnlass,
  type MailInhalt,
  type MailPerson,
} from '@shared/website/mail';
import {
  empfaengerAusWerten,
  empfaengerSetzen,
  leitungAusWerten,
  mailAnAusWerten,
} from '@shared/website/mailWerte';
import { leitetWebsite, type Zugang } from '@shared/website/zugang';

/**
 * Wohin die Mails gehören: das Modul, die Kategorie „Entwürfe“ (dort liegen Schalter, Leitung und Empfänger), die
 * Website-Gruppe und der Zugang des Handelnden (für die Absender-Gruppe, `mailGruppe`).
 */
export interface MailOrt {
  modul: number;
  entwuerfe: number;
  /**
   * Die Website-Gruppe (Obergruppe) – bei Seiten der Website wird ihre Leitung hier live gelesen. Seiten eines Bereichs lesen
   * die Leitung der Website aus dem Wert `website-empfaenger` (W3b-4c), weil ein Redakteur, der nur in einer Untergruppe ist,
   * ihre Mitglieder nicht sieht (Messung W3b-4-0).
   */
  gruppe: number;
  /** Der Zugang des Handelnden – `null`: unbekannt (dann sendet die Website-Gruppe). */
  zugang: Zugang | null;
}

/** Der Bereich einer Seite für die Mail: Gruppe (Absender, Leitung) und Name (Mailtext). `null` = die Website. */
export interface MailBereich {
  gruppe: number;
  name: string;
}

export type MailErgebnis =
  /** Der Schalter ist aus – nichts getan, nichts zu sagen. */
  | { art: 'aus' }
  /** Niemand zu benachrichtigen (nur der Handelnde selbst, oder keine Leitung gefunden) – nichts zu sagen. */
  | { art: 'niemand' }
  | { art: 'gesendet' }
  | { art: 'nichtVerschickt'; grund: string }
  | { art: 'unklar' };

const VERWEIGERT = 'Mails über ChurchTools schicken darfst du hier nicht.';
const UNKLAR =
  'ChurchTools hat beim Senden nicht geantwortet – ob die Mail rausging, ist unklar. Bitte erst nachsehen, bevor du noch einmal sendest.';

/** Der Link in die Erweiterung (die Startseite – der Reiter „Freigaben“ hat keine eigene Adresse). */
const link = (): string => erweiterungsLink(ctBasis(), modulPort.kuerzel() ?? 'website');

/** Was `GET /groups/{id}/members` je Eintrag liefert – dazu die Adresse, falls ChurchTools sie dem Leser zeigt. */
type MitgliedRoh = RohMitglied & { person?: { email?: unknown } | null };

/**
 * **Die aktiven Mitglieder der Website-Gruppe mit ihrer Rolle** – gelesen mit der Liste aller Seiten, ausgewertet wie im
 * Organigramm (`mitgliederAus`: nur aktive, nicht beendete; Rolle = `groupTypeRoleId`). Die Adresse (`person.email`) nur, wenn
 * ChurchTools sie liefert – **gemessen 23.11.2026: auch für den Admin nicht** (`person` ist nur das Kurzprofil); ohne sie kann
 * das Nachlesen im Protokoll nicht prüfen (`mailSenden` gibt dann `null`, die Website meldet „gesendet“, sobald ChurchTools
 * den Auftrag angenommen hat). Die Mitglieder samt Rollen der eigenen
 * Gruppe sind für Redakteure lesbar (gemessen W3b-0).
 */
async function gruppenMitglieder(gruppe: number): Promise<GruppenMitglied[]> {
  const roh = await ctAlleSeiten<MitgliedRoh>(`/groups/${gruppe}/members`);
  const adresse = new Map<number, string>();
  for (const r of roh) {
    const id = ctId(r.personId);
    const mail = r.person?.email;
    if (id !== null && typeof mail === 'string' && mail.trim() !== '') adresse.set(id, mail.trim());
  }
  return mitgliederAus(roh).mitglieder.map((m) => ({
    personId: m.personId,
    rolleId: m.rolleId,
    ...(adresse.has(m.personId) ? { email: adresse.get(m.personId) } : {}),
  }));
}

/**
 * **Die Leitung einer Gruppe, live gelesen** – mit dem Handelnden (herausgenommen wird erst nach der Vereinigung). Rollen aus
 * dem Wert `website-leitung` dieser Gruppe (`werteGruppe`: `null` = der Wert der Website ohne `gruppe`), sonst die Vorbelegung.
 * Wirft bei jedem Lesefehler.
 */
async function leitungLive(
  gruppe: number,
  werte: readonly Wert[],
  werteGruppe: number | null,
): Promise<{ leitung: GruppenMitglied[]; mitglieder: GruppenMitglied[] }> {
  const [rollenRoh, mitglieder] = await Promise.all([
    rollenLesen(modulPort, gruppe),
    gruppenMitglieder(gruppe),
  ]);
  const rollen = leitungsRollen(leitungAusWerten(werte, werteGruppe), gruppenRollenAus(rollenRoh));
  return { leitung: leitungVon(mitglieder, leitungsTypen(rollen, rollenRoh)), mitglieder };
}

/**
 * **Wer beim Einreichen / Löschen anfragen benachrichtigt wird** – ohne den Handelnden. Seite der Website: deren Leitung, live
 * (wie seit W3b-3). Seite des Bereichs U (W3b-4c): die Leitung von U (live) **und** die der Website aus `website-empfaenger`
 * (fehlt der Wert: nur U).
 */
async function leitungLaden(
  o: MailOrt,
  werte: readonly Wert[],
  bereich: MailBereich | null,
  ichId: number,
): Promise<MailPerson[]> {
  if (bereich === null) {
    const { leitung } = await leitungLive(o.gruppe, werte, null);
    return ohneMich([leitung], ichId);
  }
  const { leitung: imBereich } = await leitungLive(bereich.gruppe, werte, bereich.gruppe);
  const website = (empfaengerAusWerten(werte) ?? []).map((personId) => ({ personId }));
  return ohneMich([imBereich, website], ichId);
}

interface GeplanteMail {
  an: MailPerson[];
  inhalt: MailInhalt;
  /** Die Absender-Gruppe (`group_id`, `mailGruppe`). */
  gruppe: number;
}

/**
 * Der gemeinsame Lauf: Schalter lesen (aus → nichts), die Mails planen (Empfänger finden), nacheinander senden, Ausgänge
 * zusammenfassen – **unklar vor nicht verschickt vor gesendet**. Wirft nie.
 */
async function lauf(
  o: MailOrt,
  planen: (werte: readonly Wert[]) => Promise<GeplanteMail[]>,
): Promise<MailErgebnis> {
  let geplant: GeplanteMail[];
  try {
    const werte = await werteLesen(modulPort, o.modul, o.entwuerfe);
    if (!mailAnAusWerten(werte)) return { art: 'aus' };
    geplant = await planen(werte);
  } catch (e) {
    return { art: 'nichtVerschickt', grund: fehlerMeldung(e).text };
  }
  geplant = geplant.filter((m) => m.an.length > 0);
  if (geplant.length === 0) return { art: 'niemand' };

  const ausgaenge: MailErgebnis[] = [];
  for (const m of geplant) {
    try {
      await mailSenden(m.gruppe, m.an, m.inhalt.betreff, m.inhalt.html, {
        verweigert: VERWEIGERT,
        unklar: UNKLAR,
      });
      ausgaenge.push({ art: 'gesendet' });
    } catch (e) {
      ausgaenge.push(
        e instanceof UnklarObVerschickt
          ? { art: 'unklar' }
          : { art: 'nichtVerschickt', grund: fehlerMeldung(e).text },
      );
    }
  }
  return (
    ausgaenge.find((a) => a.art === 'unklar') ??
    ausgaenge.find((a) => a.art === 'nichtVerschickt') ?? { art: 'gesendet' }
  );
}

/**
 * **Einreichen / Löschen anfragen → Mail an die Leitung** – bei einer Seite eines Bereichs an dessen Leitung und die der Website
 * (W3b-4c); der Text nennt dann den Bereich.
 */
export function mailAnLeitung(
  o: MailOrt,
  anlass: { art: 'eingereicht' | 'loeschenAngefragt'; seite: string; bereich: MailBereich | null },
  ich: Schreiber,
): Promise<MailErgebnis> {
  const { bereich, ...rest } = anlass;
  const text: MailAnlass = {
    ...rest,
    wer: ich.name,
    ...(bereich ? { bereich: bereich.name } : {}),
  };
  return lauf(o, async (werte) => [
    {
      an: await leitungLaden(o, werte, bereich, ich.person),
      inhalt: mailText(text, link()),
      gruppe: mailGruppe(o.zugang, o.gruppe, bereich?.gruppe ?? null),
    },
  ]);
}

/**
 * **Zurückgeben → Mail an den Einreichenden** (`einreicher`: seine Person-ID, `null` = unbekannt; `bereich`: der Bereich der
 * Seite, nur für die Absender-Gruppe).
 */
export function mailZurueck(
  o: MailOrt,
  angaben: { seite: string; anmerkung: string; einreicher: number | null; bereich: number | null },
  ich: Schreiber,
): Promise<MailErgebnis> {
  const an = zurueckEmpfaenger(angaben.einreicher, ich.person);
  return lauf(o, () =>
    Promise.resolve(
      an === null
        ? []
        : [
            {
              gruppe: mailGruppe(o.zugang, o.gruppe, angaben.bereich),
              an: [{ personId: an }],
              inhalt: mailText(
                {
                  art: 'zurueck',
                  wer: ich.name,
                  seite: angaben.seite,
                  anmerkung: angaben.anmerkung,
                },
                link(),
              ),
            },
          ],
    ),
  );
}

/**
 * **Freigeben → Mail an die Einreichenden: eine Mail je Person** mit allen ihren freigegebenen Seiten (auch bei „Alles
 * freigeben“). `seiten` = nur die **eingereichten** Seiten, die jetzt online sind; die Absender-Gruppe folgt dem Bereich der
 * ersten Seite dieser Person.
 */
export function mailFreigaben(
  o: MailOrt,
  seiten: readonly FreigegebeneSeite[],
  ich: Schreiber,
): Promise<MailErgebnis> {
  return lauf(o, () =>
    Promise.resolve(
      freigabeMails(seiten, ich.person).map((m) => ({
        gruppe: mailGruppe(o.zugang, o.gruppe, m.bereich),
        an: [{ personId: m.personId }],
        inhalt: mailText({ art: 'freigegeben', wer: ich.name, seiten: m.seiten }, link()),
      })),
    ),
  );
}

/**
 * **Die Leitung der Website als Personen festhalten** (W3b-4c, Wert `website-empfaenger`) – beim Öffnen, **nur wer die Website
 * leitet** (`leitet === 'alle'`, auch der Admin). Die Leitung wird live bestimmt wie beim Einreichen (Rollen, Wert
 * `website-leitung` ohne `gruppe`, Mitglieder) – **mit** dem Öffnenden selbst; geschrieben wird nur, wenn es abweicht.
 *
 * **Vorübergehend ist nicht leer:** Bei jedem Lesefehler (Werte, Rollen, Mitglieder) wird **nicht** geschrieben. Ebenso nicht
 * bei einer leeren Mitgliederliste – ChurchTools liefert für Unsichtbares `200 []`, und eine sichtbare Website-Gruppe hat
 * Mitglieder. Läuft nebenher, **wirft nie**; ein Fehler erscheint höchstens als `console.warn` ohne Namen, IDs oder Adressen.
 * Der Schalter „Mails“ spielt hier keine Rolle: Der Wert sagt nur, wer die Leitung ist – gesendet wird nur, wenn er an ist.
 */
export async function empfaengerNachziehen(
  o: { modul: number; entwuerfe: number; gruppe: number },
  zugang: Zugang | null,
): Promise<void> {
  if (!leitetWebsite(zugang)) return;
  try {
    const werte = await werteLesen(modulPort, o.modul, o.entwuerfe);
    const { leitung, mitglieder } = await leitungLive(o.gruppe, werte, null);
    if (mitglieder.length === 0) return;
    await empfaengerSetzen(
      { p: modulPort, modul: o.modul, kategorie: o.entwuerfe },
      leitung.map((m) => m.personId),
    );
  } catch {
    console.warn('Website: Empfänger der Mails im Freigabe-Weg nicht nachgezogen');
  }
}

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
import type { AdresseAntwort } from './adresse';
import {
  alterAm,
  ctAblage,
  ctZusatzSpalten,
  nurText,
  type Feld,
  type OeffentlicheEinstellungen,
} from './formular';
import { wahlAntworten } from './bedingungen';
import { freiAnzeige, freiSchluessel } from './freieAntwort';
import { centAusEuroText, kannEtwasKosten } from './preis';
import { eigeneZahlungArt, istEigeneZahlung } from './zahlung';
import { listeGelesen, listeGelesenText, type ListeGelesen } from './zeilenListe';
import type { ZugangZustand } from './zugangStatus';
import {
  tag,
  type Absage,
  type ListenMitglied,
  type Mitgliederstand,
  type TeilnahmeStatus,
  type Werte,
} from './mitgliederstand';

export {
  abgesagteIds,
  gruppenfelderAus,
  mitgliederstandAus,
  type Absage,
  type CtGruppenfeld,
  type ListenMitglied,
  type MitgliedRoh,
  type Mitgliederstand,
  type PersonDaten,
  type VerlaufRoh,
  type Werte,
} from './mitgliederstand';

// ── Anmeldungen (über die Anmelde-Nr.) ──────────────────────────────────────────────────────────

export interface ListenPerson {
  personId: number;
  vor: string;
  nach: string;
  /** Alter am ersten Tag der Veranstaltung (wie bei den Preisen). */
  alter: number | null;
  geburtstag: string | null;
  status: TeilnahmeStatus;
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
  wofuer: 'anmeldung' | 'nachgerueckt' | 'dazu' | 'zurueck' | 'bestaetigt';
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

  type Dabei = ListenMitglied & { status: TeilnahmeStatus };
  const istDabei = (m: ListenMitglied): m is Dabei => m.status !== 'sonst';
  const gruppen = new Map<string, Dabei[]>();
  for (const m of stand.mitglieder.filter(istDabei)) {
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
      status: m.status,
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

export { listenZahlen, type ListenZahlen } from './listenZahlen';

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

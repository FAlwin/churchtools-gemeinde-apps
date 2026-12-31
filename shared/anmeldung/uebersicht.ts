/**
 * **Die Übersicht der Veranstaltungen** (A2, #480) – was die Startseite der Erweiterung aus den
 * ChurchTools-Daten macht: Einteilung in *Anstehend · Entwürfe · Vorbei*, Stand der Anmeldung und die
 * Hinweise für „Braucht deine Aufmerksamkeit“. Ohne Oberfläche und ohne Netz – geholt wird in
 * `anmeldungen/src/veranstaltungen.ts`.
 *
 * Eine Veranstaltung ist eine **Untergruppe der Team-Gruppe** (entschieden 12.10.2026, Messung
 * `docs/messung-a2-2026-10-12.md` im Planungsordner). Erkannt wird sie an den Einstellungen in ihrer
 * Beschreibung (`traegtEinstellungen`, altes und neues Format) oder – wenn die fehlen, weil jemand die
 * Beschreibung in ChurchTools überschrieben hat – an der Gruppenart „Anmeldung“ (A5). Andere Untergruppen
 * (z. B. „Lobpreisteam“ unter „Gottesdienst“) sind keine.
 */
import {
  einstellungenLesen,
  traegtEinstellungen,
  type OeffentlicheEinstellungen,
  type TerminAngabe,
} from './formular';
import {
  anmeldungenAus,
  listenZahlen,
  mitgliederstandAus,
  ohneFormular,
  type MitgliedRoh,
} from './liste';
import { letzterTagVon, loeschDatum } from './termin';
import { hatMitgliedStatus, istAktiveMitgliedschaft } from '../ct/gruppen';
import { grenzLage, type GrenzLage } from './begrenzung';
import { SOFORT_DABEI, hatAnfrage, type AnfrageRegel } from './anfragen';
import { preisKurz } from './preis';
import { istEinladungGruppe } from './einladung';
import { anmeldetagAus } from './zahlung';

/** Was ChurchTools über die Untergruppe liefert (`GET /groups/{id}/children`, gemessen 12.10.2026). */
export interface VeranstaltungRoh {
  id: number;
  name: string;
  /** Die Team-Gruppe, unter der sie liegt. */
  gruppeId: number;
  /** ChurchTools-Gruppenstatus: 1 aktiv, 2 Entwurf (A0 #7: für Gäste unsichtbar), sonst beendet. */
  statusId: number;
  /** Die Beschreibung (`information.note`) – darin unsere Einstellungen. */
  beschreibung: string;
  /** Gruppenart (`domainAttributes.groupTypeId`) – erkennt eine Veranstaltung ohne Einstellungen (A5). */
  typId?: number;
}

/** Was ChurchTools sonst zur Gruppe weiß (`GET /groups?ids[]=…`). */
export interface VeranstaltungDetails {
  maxPlaetze: number | null;
  /** ISO-Zeitpunkte aus `signUpOpeningDate`/`signUpClosingDate`; ohne Beginn ist die Anmeldung zu (A0). */
  anmeldungAb: string | null;
  anmeldungBis: string | null;
  warteliste: boolean;
}

/** Gezählt aus den Mitgliedern (`GET /groups/{id}/members`). */
export interface Belegung {
  /** Bestätigte – ohne Angefragte. */
  aktiv: number;
  wartend: number;
  /** Personen, die erst angefragt haben (H3) – fehlt, wenn es keine gibt. */
  angefragt?: number;
  /** Offene Anfragen (H3): Anmeldungen, aus denen jemand angefragt hat, und seit wann die älteste wartet. */
  anfragen?: { n: number; seit: string | null };
  /** Eine Anfrage hält ihren Platz frei (`AnfrageRegel`) – fehlt, wenn nicht. */
  haelt?: true;
  /**
   * Anmeldungen mit offener Zahlung – gezählt wie in der Liste und den Kennzahlen (`listenZahlen`). `null`, wenn es kein
   * Feld „bezahlt“ gibt – dann gibt es auch nichts zu zahlen.
   */
  unbezahlt: number | null;
  /** Anmeldungen an der Erweiterung vorbei (E120, `ohneFormular`) – fehlt, wenn es keine gibt. */
  ohneFormular?: number;
  /** Anmeldungen mit Platz (`listenZahlen`) – nur gezählt, wo nach Anmeldungen begrenzt wird (G3). */
  anmeldungen?: number;
  /** Wartende aus einer Anmeldung mit Platz – ebenso nur dort gezählt. */
  nachzuegler?: number;
}

export type Phase = 'entwurf' | 'anstehend' | 'vorbei';
export type Anmeldestand = 'offen' | 'bald' | 'geschlossen' | 'voll';

export interface Veranstaltung {
  id: number;
  name: string;
  gruppeId: number;
  phase: Phase;
  termin: TerminAngabe | null;
  /** Beginn als `YYYY-MM-DD` – danach wird sortiert; `null` ohne Datum. */
  tag: string | null;
  einstellungen: OeffentlicheEinstellungen;
  preis: string;
  /** Nur bei anstehenden Veranstaltungen. */
  anmeldung: Anmeldestand | null;
  anmeldungBis: string | null;
  maxPlaetze: number | null;
  /** `null`, wenn die Mitglieder nicht gelesen wurden (Entwurf, vorbei, kein Recht). */
  belegung: Belegung | null;
}

/** Eine Untergruppe mit unserer Kennung, deren Einstellungen sich nicht lesen lassen. */
export interface KaputteVeranstaltung {
  id: number;
  name: string;
  gruppeId: number;
}

/**
 * **Kennung einer Logo-Gruppe** (eigenes Logo, Alwin 14.10.2026). ChurchTools kennt je Gruppe nur EIN Bild, das
 * Titelbild belegt es schon – ein eigenes Logo liegt deshalb als Bild einer archivierten Hilfsgruppe derselben
 * Art unter dem Team (gemessen: das Bild ist ohne Login abrufbar, auch archiviert; wird die Gruppe gelöscht, ist
 * es weg). Die Beschreibung beginnt mit diesem Satz – daran wird sie erkannt und aus den Veranstaltungen
 * herausgehalten.
 */
export const LOGO_KENNUNG = 'Logo für die Anmeldungen.';

export function istLogoGruppe(beschreibung: string | null | undefined): boolean {
  return !!beschreibung && beschreibung.startsWith(LOGO_KENNUNG);
}

/**
 * **Ist das die Gruppenart „Anmeldung“?** Je Gemeinde eine andere Nummer, darum über den Namen – ohne Leerzeichen am Rand,
 * Groß/Klein egal. Die eine Regel für `anmeldungsArt` (Anlegen) und das Recht der Vertrauenspersonen (N3c, `leiterSoll`).
 */
export const istAnmeldungArt = (name: unknown): boolean =>
  typeof name === 'string' && name.trim().toLocaleLowerCase('de') === 'anmeldung';

/**
 * Ist die Untergruppe überhaupt eine Veranstaltung der Anmeldungen? An den Einstellungen in der Beschreibung –
 * oder, mit `artId`, an der Gruppenart „Anmeldung“ (dann auch, wenn die Einstellungen fehlen). Logo-Gruppen
 * haben dieselbe Art, sind aber keine Veranstaltung.
 */
export function istVeranstaltung(
  roh: Pick<VeranstaltungRoh, 'beschreibung' | 'typId'>,
  artId?: number | null,
): boolean {
  if (istLogoGruppe(roh.beschreibung)) return false;
  // L4 (E120): Die Einladungsgruppe „Zugang zu ChurchTools“ hat dieselbe Art, ist aber keine Veranstaltung.
  if (istEinladungGruppe(roh.beschreibung)) return false;
  if (traegtEinstellungen(roh.beschreibung)) return true;
  return artId !== undefined && artId !== null && roh.typId === artId;
}

/**
 * **Phase:** Entwurf (Status 2) → Entwürfe; aktiv und der letzte Tag liegt vor heute → Vorbei; sonst
 * Anstehend – auch ohne Datum, damit eine freigegebene Veranstaltung nie verschwindet. Andere Status
 * (in ChurchTools beendet/archiviert) gelten als vorbei.
 */
export function phaseVon(statusId: number, termin: TerminAngabe | null, heute: string): Phase {
  if (statusId === 2) return 'entwurf';
  if (statusId !== 1) return 'vorbei';
  if (!termin) return 'anstehend';
  return letzterTagVon(termin) < heute ? 'vorbei' : 'anstehend';
}

const lageAus = (
  e: OeffentlicheEinstellungen | undefined,
  b: Belegung,
  maxPlaetze: number | null,
): GrenzLage =>
  grenzLage(
    e,
    {
      ...belegungZahlen(b),
      anmeldungen: b.anmeldungen ?? 0,
      nachzuegler: b.nachzuegler ?? 0,
    },
    maxPlaetze,
  );

/** Belegte Plätze, Wartende und Angefragte einer Veranstaltung – so, wie ChurchTools zählt. */
export const belegungZahlen = (b: Belegung) => ({
  belegt: b.aktiv + (b.haelt ? (b.angefragt ?? 0) : 0),
  wartend: b.wartend,
  angefragt: b.angefragt ?? 0,
  haelt: b.haelt ?? false,
});

/** Alle, die sich angemeldet haben: bestätigt, angefragt oder auf der Warteliste. */
export const alleAngemeldeten = (b: Belegung) => b.aktiv + b.wartend + (b.angefragt ?? 0);

/** **Wie voll eine Veranstaltung ist** (`grenzLage`) – `null`, wenn die Mitglieder nicht gelesen wurden. */
export function lageVon(
  v: Pick<Veranstaltung, 'einstellungen' | 'belegung' | 'maxPlaetze'>,
): GrenzLage | null {
  return v.belegung && lageAus(v.einstellungen, v.belegung, v.maxPlaetze);
}

/**
 * **Stand der Anmeldung** einer anstehenden Veranstaltung, die Zweige einzeln:
 * voll (alle Plätze belegt) vor geschlossen (Anmeldeschluss vorbei) vor bald (Beginn fehlt oder liegt in
 * der Zukunft – ohne Beginn nimmt ChurchTools keine Anmeldung an, A0) vor offen.
 */
export function anmeldestand(
  d: VeranstaltungDetails,
  belegung: Belegung | null,
  jetzt: Date,
  e?: OeffentlicheEinstellungen,
): Anmeldestand {
  if (belegung !== null && lageAus(e, belegung, d.maxPlaetze).voll) return 'voll';
  if (d.anmeldungBis !== null && new Date(d.anmeldungBis) < jetzt) return 'geschlossen';
  if (d.anmeldungAb === null || new Date(d.anmeldungAb) > jetzt) return 'bald';
  return 'offen';
}

/**
 * Mitglieder zählen. **Ohne Leitung** (#623, gemessen 17.10.2026: ChurchTools zählt nur Teilnehmer – die Leitung belegt
 * keinen Platz): `leitung` sind die Rollen-IDs.
 *
 * **Offene Zahlungen mit derselben Regel wie Liste und Kennzahlen** (Fund der echten Prüfung von U1, 29.10.2026): Bis
 * dahin zählte die Startseite jede aktive Person ohne Haken „bezahlt“ – auch ohne Betrag –, die Liste dagegen
 * Anmeldungen mit offenem Betrag; beim TEST Lobpreisabend stand „5 Zahlungen offen“ neben „0,00 €“. Jetzt geht es
 * durch dieselbe Kette (`mitgliederstandAus` → `anmeldungenAus` → `listenZahlen`), aus den Mitgliedern, die hier ohnehin
 * geladen sind – ohne Feldbeschreibungen (Betrag und Haken liest `lesbar` auch so) und ohne Verlauf (eine Abfrage je
 * Veranstaltung mehr wäre es). Folge: Hat die erste Person einer Anmeldung abgesagt, steht deren Zahlung nur im Verlauf
 * und fehlt hier; die Liste zählt sie. `stichtag` braucht die Kette nur fürs Alter.
 */
export function belegungAus(
  mitglieder: MitgliedRoh[],
  e: OeffentlicheEinstellungen | undefined,
  leitung: ReadonlySet<number>,
  stichtag = '',
  /** Wie die Veranstaltung mit Anfragen umgeht (H3). */
  { haelt }: Pick<AnfrageRegel, 'haelt'> = SOFORT_DABEI,
): Belegung {
  let aktiv = 0;
  let wartend = 0;
  let angefragt = 0;
  for (const m of mitglieder) {
    if (m.groupTypeRoleId !== undefined && leitung.has(m.groupTypeRoleId)) continue;
    // Beendet zählt nicht mit, der Status bleibt dabei stehen – eine beendete Wartende hielte sonst die Anmeldung zu (G3).
    if (hatMitgliedStatus(m, 'waiting')) wartend++;
    if (hatMitgliedStatus(m, 'requested')) angefragt++;
    if (istAktiveMitgliedschaft(m)) aktiv++;
  }
  const personen = {
    aktiv,
    wartend,
    ...(angefragt ? { angefragt } : {}),
    ...(haelt ? { haelt: true as const } : {}),
  };
  if (!e) return { ...personen, unbezahlt: null };
  // Ohne Verlauf: Anmeldetag = Eintrittsdatum – reicht für `ohneFormular` (nur der Stichtag der Anmelde-Nr. zählt).
  const anmeldungen = anmeldungenAus(
    e,
    mitgliederstandAus(mitglieder, [], new Map(), leitung, new Map()),
    stichtag,
  );
  const ohne = anmeldungen.filter((a) => ohneFormular(e, a)).length;
  const zahlen = listenZahlen(e, anmeldungen, haelt);
  const offen = anmeldungen.filter(hatAnfrage);
  return {
    ...personen,
    ...(offen.length
      ? {
          anfragen: {
            n: offen.length,
            // Angefragte haben kein Eintrittsdatum: Der Tag steht in „Anmeldung vom …“ – ohne die Zeile (kostenlos) nur im
            // Verlauf, den die Startseite nicht liest.
            seit:
              offen
                .flatMap((x) => anmeldetagAus(x.aufschluesselung) ?? x.angemeldetAm ?? [])
                .sort()[0] ?? null,
          },
        }
      : {}),
    unbezahlt: e.ctFelder.bezahlt === undefined ? null : zahlen.offen,
    ...(ohne > 0 ? { ohneFormular: ohne } : {}),
    ...(e.begrenzung ? { anmeldungen: zahlen.anmeldungen, nachzuegler: zahlen.nachzuegler } : {}),
  };
}

/**
 * Eine Veranstaltung aus allem, was ChurchTools liefert. `null` = keine (oder unlesbare) Veranstaltung.
 * `gelesen`: schon gelesene Einstellungen – z. B. aus der Sicherung repariert (A5), dann steht in
 * `roh.beschreibung` noch der überschriebene Text.
 */
export function veranstaltungAus(
  roh: VeranstaltungRoh,
  details: VeranstaltungDetails,
  belegung: Belegung | null,
  heute: string,
  jetzt: Date,
  gelesen: OeffentlicheEinstellungen | null = einstellungenLesen(roh.beschreibung),
): Veranstaltung | null {
  const einstellungen = gelesen;
  if (!einstellungen) return null;
  const phase = phaseVon(roh.statusId, einstellungen.termin, heute);
  return {
    id: roh.id,
    name: roh.name,
    gruppeId: roh.gruppeId,
    phase,
    termin: einstellungen.termin,
    tag: einstellungen.termin?.beginn.slice(0, 10) ?? null,
    einstellungen,
    preis: preisKurz(einstellungen.preis),
    anmeldung: phase === 'anstehend' ? anmeldestand(details, belegung, jetzt, einstellungen) : null,
    anmeldungBis: details.anmeldungBis,
    maxPlaetze: details.maxPlaetze,
    belegung,
  };
}

/** Ohne Datum ans Ende – sonst nach Tag, bei gleichem Tag nach Name. */
function frueherZuerst(a: Veranstaltung, b: Veranstaltung): number {
  if (a.tag !== b.tag) {
    if (a.tag === null) return 1;
    if (b.tag === null) return -1;
    return a.tag < b.tag ? -1 : 1;
  }
  return a.name.localeCompare(b.name, 'de');
}

export interface Einteilung {
  anstehend: Veranstaltung[];
  entwuerfe: Veranstaltung[];
  /** Neueste zuerst. */
  vorbei: Veranstaltung[];
}

export function einteilen(liste: Veranstaltung[]): Einteilung {
  const sortiert = [...liste].sort(frueherZuerst);
  return {
    anstehend: sortiert.filter((v) => v.phase === 'anstehend'),
    entwuerfe: sortiert.filter((v) => v.phase === 'entwurf'),
    vorbei: sortiert.filter((v) => v.phase === 'vorbei').reverse(),
  };
}

export type Hinweis =
  | { art: 'kaputt'; id: number; name: string; gruppeId: number }
  | { art: 'freigabe'; v: Veranstaltung; darfFreigeben: boolean }
  /** `frei`: `null` ohne Platzgrenze. `wartend` zählt Personen, nicht Anmeldungen. */
  | { art: 'nachruecken'; v: Veranstaltung; frei: number | null; wartend: number }
  /** H3: `n` Anmeldungen warten auf ein Ja oder Nein, die älteste seit `seit`. */
  | { art: 'anfragen'; v: Veranstaltung; n: number; seit: string | null }
  /** G3: Begrenzt nach Anmeldungen, und bevor gesperrt war, kamen zu viele. */
  | { art: 'ueberbucht'; v: Veranstaltung; lage: GrenzLage }
  | { art: 'zahlungen'; v: Veranstaltung; offen: number }
  /** A9-4 (D3): Anmeldungen gelöscht, die Antworten stehen noch im Verlauf. `darf`: endgültig löschen (D4). */
  | { art: 'endgueltig'; v: Veranstaltung; seit: string; darf: boolean }
  /** A9-5 (F1): freigegeben, aber ohne Abläufe – keine eigene Bestätigung, nie gelöscht. `darf`: Routinen verwalten (F3). */
  | { art: 'einrichten'; v: Veranstaltung; darf: boolean }
  /** N3d (E25): ab 6 Wochen vor Beginn `n` verschiedene Personen ohne gültigen Nachweis – nur für die Leitung. */
  | { art: 'nachweise'; v: Veranstaltung; n: number }
  /** E120: `n` Anmeldungen an der Erweiterung vorbei (CT-Seite, direkt in ChurchTools) – ohne Preis und Angaben. */
  | { art: 'ohneFormular'; v: Veranstaltung; n: number };

/**
 * **„Braucht deine Aufmerksamkeit“**, wie im Entwurf:
 * - Einstellungen nicht lesbar (zuerst – sonst sieht niemand, dass eine Veranstaltung fehlt),
 * - Entwurf wartet auf Freigabe (freigeben darf die Leitung der Gruppe),
 * - H3: offene Anfragen – für alle, die die Veranstaltung sehen (bestätigen dürfen auch Mitarbeiter),
 * - Plätze frei, aber jemand wartet → nachrücken (das macht ChurchTools bewusst nicht von selbst),
 * - G3: mehr Anmeldungen als erlaubt (nur bei „höchstens … Anmeldungen“) – für alle, die die Veranstaltung sehen.
 * - offene Zahlungen – **nur für die Leitung**, für alle anderen wäre es Lärm.
 * - A9-4 (D3, D6): Löschdatum erreicht und keine Anmeldungen mehr → endgültig löschen – **für alle in der Gruppe**;
 *   den Knopf bekommt, wer darf (`loeschbar`, D4). Dafür braucht es die Belegung auch der vergangenen Veranstaltung.
 * - A9-5 (F1, F3): freigegeben ohne Abläufe → „Mails und Löschen einrichten“ – für alle in der Gruppe; den Knopf
 *   bekommt, wer Routinen verwalten darf (`einrichten`: Veranstaltung → darf). Wer die Veranstaltungen ohne Abläufe sind,
 *   fragt der Aufrufer ChurchTools (`ablaeufeFehlen`).
 * - N3d (E25): `nachweise` = Veranstaltung → Zahl der Personen ohne gültigen Nachweis (nur > 0; das Fenster „ab 6 Wochen vor
 *   Beginn“ entscheidet, wer hineinkommt, `imHinweisFenster`) – **nur für die Leitung**, nur anstehend.
 * - E120: `ohneFormular` = Anmeldungen an der Erweiterung vorbei (CT-Seite `/publicgroup/{id}`, direkt in ChurchTools) – für
 *   alle, die die Veranstaltung sehen, nur anstehend.
 * Sonst ist vorbei vorbei: dort gibt es keine Hinweise.
 */
export function aufmerksamkeit(
  liste: Veranstaltung[],
  kaputt: KaputteVeranstaltung[],
  leitungIn: ReadonlySet<number>,
  heute = '',
  loeschbar: ReadonlySet<number> = new Set(),
  einrichten: ReadonlyMap<number, boolean> = new Map(),
  nachweise: ReadonlyMap<number, number> = new Map(),
): Hinweis[] {
  const out: Hinweis[] = kaputt.map((k) => ({ art: 'kaputt' as const, ...k }));
  for (const v of [...liste].sort(frueherZuerst)) {
    if (v.phase === 'entwurf') {
      out.push({ art: 'freigabe', v, darfFreigeben: leitungIn.has(v.gruppeId) });
      continue;
    }
    const seit = abgelaufen(v, heute);
    if (seit) {
      out.push({ art: 'endgueltig', v, seit, darf: loeschbar.has(v.id) });
      continue;
    }
    const darfEinrichten = einrichten.get(v.id);
    if (darfEinrichten !== undefined) out.push({ art: 'einrichten', v, darf: darfEinrichten });
    if (v.phase !== 'anstehend' || !v.belegung) continue;
    const { wartend, unbezahlt } = v.belegung;
    // Dieselbe Regel wie Kachel und Warteliste – ohne Platzgrenze ist immer Platz frei.
    const lage = lageVon(v)!;
    if (v.belegung.anfragen) out.push({ art: 'anfragen', v, ...v.belegung.anfragen });
    if (lage.zuViel > 0) out.push({ art: 'ueberbucht', v, lage });
    if (lage.wartenTrotzPlatz) out.push({ art: 'nachruecken', v, frei: lage.frei, wartend });
    if (v.belegung.ohneFormular) out.push({ art: 'ohneFormular', v, n: v.belegung.ohneFormular });
    if (unbezahlt && leitungIn.has(v.gruppeId)) out.push({ art: 'zahlungen', v, offen: unbezahlt });
    const ohneNachweis = nachweise.get(v.id);
    if (ohneNachweis && leitungIn.has(v.gruppeId))
      out.push({ art: 'nachweise', v, n: ohneNachweis });
  }
  return out;
}

/**
 * **Abgelaufen** (A9-4, D3): vorbei, das Löschdatum ist erreicht und ChurchTools hat keine Anmeldungen mehr – dann bleibt
 * nur, die Gruppe samt Verlauf zu löschen. Liefert das Löschdatum oder `null`. Ohne Belegung (nicht geladen, kein Recht)
 * nie – sonst hieße es „gelöscht“, obwohl noch jemand da sein kann.
 */
export function abgelaufen(v: Veranstaltung, heute: string): string | null {
  if (v.phase !== 'vorbei' || !v.belegung || alleAngemeldeten(v.belegung) > 0) return null;
  const datum = loeschDatum(v.einstellungen);
  return datum !== null && datum <= heute ? datum : null;
}

/** Wie viele Untergruppen gibt es, die man nicht sehen darf? (Hierarchie ist für alle lesbar, A2.) */
export function verborgeneUntergruppen(
  kinderLautHierarchie: number[],
  sichtbareKinder: number[],
): number {
  const sichtbar = new Set(sichtbareKinder);
  return kinderLautHierarchie.filter((id) => !sichtbar.has(id)).length;
}

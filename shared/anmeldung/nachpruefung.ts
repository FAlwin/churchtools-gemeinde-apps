/**
 * **Nachprüfung** (A6-5c, #623; Entwurf `a6-5c-nachpruefung-v1`, Alwin 17.10.2026: „nachrechnen + markieren“) –
 * was Gäste ohne Server geschickt haben, gegen die Regeln gerechnet. Geändert wird nichts.
 *
 * Gerechnet wird mit denselben Regeln wie im Formular (`sollBetrag` → `betragAus`, `optionenBelegt`, `optionRest`) – aus dem, was in
 * ChurchTools steht: Geburtstag, Auswahl, Extras, wer einen Platz hat, Anmeldetag. Zusammengehalten über die
 * Anmelde-Nr. (A6-5a); Anmeldungen ohne Nr. (vor dem 17.10.2026) werden beim Betrag nicht geprüft – dort weiß man nicht,
 * wer dazugehörte, und jede Prüfung wäre ein Fehlalarm. Anmeldungen ohne Nr. **danach** kamen an der Erweiterung vorbei
 * (CT-Seite, direkt in ChurchTools) und stehen als eigener Befund da (`ohneFormular`, E120).
 */
import { grenzLage, type GrenzLage } from './begrenzung';
import type { OeffentlicheEinstellungen } from './formular';
import { SOFORT_DABEI, belegtPlatz, zaehltImBetrag, type AnfrageRegel } from './anfragen';
import { optionenBelegt } from './kontingent';
import type { TeilnahmeStatus } from './mitgliederstand';
import { centAusEuroText, kannEtwasKosten } from './preis';
import { istEigeneZahlung, vonHandBetrag } from './zahlung';
import { sollBetrag } from './sollbetrag';
import { listenZahlen, ohneFormular, type ListenAnmeldung, type Mitgliederstand } from './liste';
import { bedingungsBefunde, type Bedingungsbefund } from './antwortenAusListe';

/** Ein Mitglied der Veranstaltung, wie die Nachprüfung es braucht. */
export interface PruefMitglied {
  personId: number;
  name: string;
  status: TeilnahmeStatus | 'sonst';
  /** Seit wann Mitglied (`YYYY-MM-DD`) – der Anmeldetag. */
  seit: string | null;
  geburtstag: string | null;
  /** Werte der Systemfelder (Schlüssel wie `ctFelder`: nr, kontakt, betrag, aufschluesselung, auswahl, extras). */
  felder: Partial<
    Record<'nr' | 'kontakt' | 'betrag' | 'aufschluesselung' | 'auswahl' | 'extras', string>
  >;
}

/** Plätze, wie ChurchTools sie zählt (ohne Leitung). */
export interface PlatzZahlen {
  belegt: number;
  wartend: number;
  max: number | null;
  /** Erst angefragt (H3) – in `belegt` enthalten, wenn `haelt`. */
  angefragt?: number;
  haelt?: boolean;
}

/**
 * `auswahl`: Die gespeicherte Auswahl gibt es nicht (mehr) – nachrechnen geht nicht (echter Test 17.10.2026: Preise von
 * „fest“ auf „nach Auswahl“ umgestellt, ältere Anmeldungen haben keine Auswahl). Keine geratene Zahl.
 * `teil`: Erst ein Teil der Anmeldung ist bestätigt, der Betrag gilt noch für alle (H3).
 */
export type BetragsGrund =
  | 'nachgerueckt'
  | 'preise'
  | 'weniger'
  | 'abweichend'
  | 'auswahl'
  | 'teil';

export interface Betragsbefund {
  grund: BetragsGrund;
  nr: string;
  /** „Angemeldet von“, sonst die erste Person. */
  name: string;
  /** Person, bei der der Betrag steht (Link „In ChurchTools“). */
  personId: number;
  gemeldetCent: number | null;
  /** `null`, wenn sich nicht nachrechnen lässt (Grund `auswahl`, oder `preise` mit fehlender Auswahl). */
  sollCent: number | null;
  /** Bei `auswahl`: was gespeichert ist (`null` = nichts). */
  auswahl?: string | null;
  /** Bei `nachgerueckt`: wer. Bei `preise`: Anmeldetag und Tag der Preisänderung. */
  nachgerueckt?: string[];
  angemeldetAm?: string;
  preiseGeaendert?: string;
}

export interface AuswahlBelegung {
  name: string;
  belegt: number;
  /** 0 = unbegrenzt. */
  kontingent: number;
  zustand: 'frei' | 'ausgebucht' | 'ueberbucht' | 'unbegrenzt';
}

/** Eine Anmeldung an der Erweiterung vorbei (E120, `ohneFormular`). */
export interface OhneFormularBefund {
  schluessel: string;
  name: string;
  personId: number;
  angemeldetAm: string;
}

export interface Nachpruefung {
  plaetze: PlatzZahlen;
  /** G3: nur bei „höchstens … Anmeldungen“ – wie voll es danach ist; `zuViel` zählt als Hinweis. */
  begrenzt?: GrenzLage;
  /** `null`, wenn es keinen Grundpreis „nach Auswahl“ gibt. */
  auswahl: { name: string; optionen: AuswahlBelegung[] } | null;
  betraege: Betragsbefund[];
  /** Wie viele Anmeldungen beim Betrag geprüft wurden. */
  geprueft: number;
  /** Was das Formular wegen seiner Bedingungen verhindert hätte (F1e) – von Hand in ChurchTools eingetragen. */
  bedingungen: Bedingungsbefund[];
  /** Ohne Anmeldeformular angemeldet (CT-Seite oder direkt in ChurchTools, E120) – ohne Preis und Angaben. */
  ohneFormular: OhneFormularBefund[];
  /** Was Aufmerksamkeit braucht – `preise` ist nur eine Info und zählt nicht. */
  hinweise: number;
}

const SCHLUESSEL = ['nr', 'kontakt', 'betrag', 'aufschluesselung', 'auswahl', 'extras'] as const;

/**
 * Die Mitglieder für die Nachprüfung – aus demselben Stand wie die Liste (A7-1). `seit` ist der Anmeldetag aus dem
 * Verlauf: Das Eintrittsdatum setzt ChurchTools beim Nachrücken neu (gemessen 19.10.2026) – damit galten nachgerückte
 * Anmeldungen als später angemeldet (Frühbucher, „Preise nach der Anmeldung geändert“).
 */
export function pruefMitgliederAus(
  e: OeffentlicheEinstellungen,
  stand: Mitgliederstand,
): PruefMitglied[] {
  return stand.mitglieder.map((m) => {
    const felder: PruefMitglied['felder'] = {};
    for (const k of SCHLUESSEL) {
      const id = e.ctFelder[k];
      const w = id === undefined ? undefined : m.werte[id];
      if (w !== undefined) felder[k] = w;
    }
    return {
      personId: m.personId,
      name: `${m.vor} ${m.nach}`.trim(),
      status: m.status,
      seit: m.angemeldetAm,
      geburtstag: m.geburtstag,
      felder,
    };
  });
}

/** Wer in der Aufschlüsselung als „Warteliste – Betrag folgt beim Nachrücken“ steht (`wartelistenZeile`). */
function wartendeAus(aufschluesselung: string | undefined): string[] {
  return (aufschluesselung ?? '')
    .split('\n')
    .map((z) => /^(.+): Warteliste – Betrag folgt beim Nachrücken$/.exec(z.trim())?.[1])
    .filter((n): n is string => !!n);
}

/** **Die Nachprüfung einer Veranstaltung.** */
export function nachpruefen(
  e: OeffentlicheEinstellungen,
  mitglieder: PruefMitglied[],
  plaetze: PlatzZahlen,
  /** Die Anmeldungen wie in der Liste – für die Bedingungen (F1e). */
  anmeldungen: ListenAnmeldung[] = [],
  /** Wie die Veranstaltung mit Anfragen umgeht (H3). */
  { haelt }: Pick<AnfrageRegel, 'haelt'> = SOFORT_DABEI,
): Nachpruefung {
  // Belegung je Auswahl – dieselbe Zählung, die das Formular sperren lässt.
  const g = e.preis.grundpreis;
  let auswahl: Nachpruefung['auswahl'] = null;
  if (g.art === 'auswahl') {
    const belegt = optionenBelegt(
      g.optionen,
      mitglieder.map((m) => ({
        aktiv: belegtPlatz(m.status, haelt),
        nr: m.felder.nr ?? null,
        auswahl: m.felder.auswahl ?? null,
      })),
    );
    auswahl = {
      name: g.auswahlName,
      optionen: g.optionen.map((o, i) => ({
        name: o.name,
        belegt: belegt[i],
        kontingent: o.kontingent,
        zustand:
          o.kontingent <= 0
            ? 'unbegrenzt'
            : belegt[i] > o.kontingent
              ? 'ueberbucht'
              : belegt[i] === o.kontingent
                ? 'ausgebucht'
                : 'frei',
      })),
    };
  }

  // Beträge je Anmeldung (Anmelde-Nr.).
  const betraege: Betragsbefund[] = [];
  let geprueft = 0;
  if (kannEtwasKosten(e.preis)) {
    const gruppen = new Map<string, PruefMitglied[]>();
    for (const m of mitglieder) {
      if (!m.felder.nr || m.status === 'sonst') continue;
      gruppen.set(m.felder.nr, [...(gruppen.get(m.felder.nr) ?? []), m]);
    }
    for (const [nr, personen] of gruppen) {
      // Der Betrag steht bei der ersten Person der Anmeldung (Variante A); Nachgerückte (A7-3) und später dazu
      // Angemeldete (A7-4b) haben eine eigene Zahlung – sie ist nicht „die erste“, zählt aber mit.
      const erste = personen.find(
        (p) => p.felder.betrag !== undefined && !istEigeneZahlung(p.felder.aufschluesselung),
      );
      if (!erste) continue;
      const reihe = [erste, ...personen.filter((p) => p !== erste)];
      const angemeldetAm =
        reihe
          .map((p) => p.seit)
          .filter((s): s is string => !!s)
          .sort()[0] ?? null;
      if (!angemeldetAm) continue;
      // Solange niemand bestätigt ist, gilt der Betrag für die Angefragten (H3).
      const zaehlt = zaehltImBetrag(reihe);
      const s = sollBetrag(e, {
        personen: reihe.map((p) => ({ geburtstag: p.geburtstag, mitPlatz: zaehlt(p) })),
        auswahl: erste.felder.auswahl,
        extras: erste.felder.extras,
        angemeldetAm,
      });
      const soll = s.cent;
      const ersterBetrag = centAusEuroText(erste.felder.betrag);
      // Alle Zahlungen der Anmeldung zusammen – die der Anmeldung und die eigenen der Nachgerückten (A7-3).
      const gemeldet =
        ersterBetrag === null
          ? null
          : reihe.reduce(
              (summe, p) =>
                summe + (p === erste ? ersterBetrag : (centAusEuroText(p.felder.betrag) ?? 0)),
              0,
            );
      geprueft++;
      // Von Hand geändert (A7-2) und seitdem unverändert → das Team hat entschieden, kein Befund. Auch bei einer eigenen
      // Zahlung (nachgerückt, dazu angemeldet): Ihr Nachlass steckt in der Summe.
      if (
        reihe.some((p) => {
          const cent = centAusEuroText(p.felder.betrag);
          return cent !== null && cent === vonHandBetrag(p.felder.aufschluesselung);
        })
      )
        continue;
      // Die gewählte Option gibt es nicht mehr (umbenannt, entfernt) → nachrechnen geht nicht.
      const unbekannt = s.auswahlFehlt;
      if (gemeldet === soll && !unbekannt) continue;
      const nachgerueckt = wartendeAus(erste.felder.aufschluesselung).filter((name) =>
        reihe.some((p) => p.status === 'aktiv' && p.name === name),
      );
      const teil =
        reihe.some((p) => p.status === 'aktiv') && reihe.some((p) => p.status === 'angefragt');
      const spaeterePreise = !!e.preiseGeaendert && e.preiseGeaendert > angemeldetAm;
      const grund: BetragsGrund =
        nachgerueckt.length > 0 && !unbekannt
          ? 'nachgerueckt'
          : teil && !unbekannt
            ? 'teil'
            : spaeterePreise
              ? 'preise'
              : unbekannt
                ? 'auswahl'
                : gemeldet !== null && gemeldet > soll
                  ? 'weniger'
                  : 'abweichend';
      betraege.push({
        grund,
        nr,
        name: erste.felder.kontakt || erste.name,
        personId: erste.personId,
        gemeldetCent: gemeldet,
        sollCent: unbekannt ? null : soll,
        ...(grund === 'auswahl' ? { auswahl: erste.felder.auswahl ?? null } : {}),
        ...(grund === 'nachgerueckt' ? { nachgerueckt } : {}),
        ...(grund === 'preise' ? { angemeldetAm, preiseGeaendert: e.preiseGeaendert! } : {}),
      });
    }
  }

  // „Platz frei – jemand wartet“ zählt seit U2-1 nicht mehr: Er steht in der Kachel und im Reiter Warteliste, wo man
  // auch nachrücken lässt (Alwin, 29.10.2026) – die Nachprüfung wiederholt ihn nicht.
  const bedingungen = bedingungsBefunde(e, anmeldungen);
  const ohne: OhneFormularBefund[] = anmeldungen
    .filter((a) => ohneFormular(e, a))
    .map((a) => ({
      schluessel: a.schluessel,
      name: a.wer,
      personId: a.personen[0].personId,
      angemeldetAm: a.angemeldetAm!,
    }));
  const begrenzt = e.begrenzung
    ? grenzLage(
        e,
        {
          belegt: plaetze.belegt,
          wartend: plaetze.wartend,
          anmeldungen: listenZahlen(e, anmeldungen, haelt).anmeldungen,
        },
        plaetze.max,
      )
    : null;
  const hinweise =
    (begrenzt && begrenzt.zuViel > 0 ? 1 : 0) +
    (auswahl?.optionen.filter((o) => o.zustand === 'ueberbucht').length ?? 0) +
    betraege.filter((b) => b.grund !== 'preise').length +
    bedingungen.length +
    ohne.length;
  return {
    // Die Sperrzahl in ChurchTools ist keine Grenze des Teams – gezeigt wird dessen eigene für Personen.
    plaetze: begrenzt ? { ...plaetze, max: begrenzt.personen } : plaetze,
    ...(begrenzt ? { begrenzt } : {}),
    auswahl,
    betraege,
    geprueft,
    bedingungen,
    ohneFormular: ohne,
    hinweise,
  };
}

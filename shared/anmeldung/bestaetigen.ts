/**
 * **Anfragen bestätigen planen** (H3, Plan `plan-h3-angefragt.md`) – was geschrieben wird, ohne zu schreiben. Entschieden von
 * Alwin am 30.12.2026: alle Personen mit Haken, wer keinen hat, bleibt angefragt; der Betrag gilt nur für die Bestätigten;
 * reicht die Grenze nicht, steigt sie zuerst.
 *
 * **Wo der Betrag steht:** immer bei einer bestätigten Person. Drei Lagen:
 * 1. Niemand ist bestätigt → eine Zahlung für die Angehakten, bei der bisherigen ersten Person oder der ersten mit Haken.
 *    Sind alle angehakt, bleibt der Betrag vom Absenden (auch einer von Hand).
 * 2. Wer die Zahlung trägt, ist bestätigt, und die Offenen stecken nicht darin → jede neue Person bekommt eine eigene.
 * 3. Jemand ist bestätigt, aber der Betrag gilt noch für Offene (`betragOffen`: in ChurchTools bestätigt oder ein
 *    abgebrochener Lauf) → wie 1, gerechnet für alle Bestätigten samt der neuen, ohne den Anteil eigener Zahlungen.
 */
import { hatAnfrage } from './anfragen';
import { noetigeAnhebung, lageNach, type Anhebung, type Dazu, type GrenzLage } from './begrenzung';
import {
  eigeneZahlung,
  ganz,
  soll,
  type NachrueckSchritt,
  type NachrueckZahlung,
  type ZahlungNeu,
} from './bewegung';
import type { OeffentlicheEinstellungen } from './formular';
import type { ListenAnmeldung, ListenPerson, Zahlung } from './liste';
import { euroText, kannEtwasKosten } from './preis';
import { aufschluesselungText, wartelistenZeile } from './senden';
import {
  anmeldetagBehalten,
  angefragtAus,
  angefragtZeile,
  aufschluesselungMitHand,
  bestaetigtKopf,
  vonHandBetrag,
} from './zahlung';

/** Die Angefragten einer Anmeldung, wie im Fenster. */
export const angefragteVon = (x: ListenAnmeldung): ListenPerson[] =>
  x.personen.filter((p) => p.status === 'angefragt');

const hauptZahlungVon = (x: ListenAnmeldung): Zahlung | undefined =>
  x.zahlungen.find((z) => z.wofuer === 'anmeldung' && z.personId === x.zahlungBei);

/**
 * **Gilt der Betrag noch für jemanden, der erst angefragt hat, obwohl schon jemand bestätigt ist?** Dann stimmt er für die
 * Bestätigten nicht – bis er richtiggestellt ist (`bestaetigenPlan` ohne neue Personen), wird hier nichts abgesagt.
 */
export function betragOffen(e: OeffentlicheEinstellungen, x: ListenAnmeldung): boolean {
  const offene = angefragteVon(x);
  if (!kannEtwasKosten(e.preis) || !offene.length || !x.personen.some((p) => p.status === 'aktiv'))
    return false;
  const traegt = x.personen.find((p) => p.personId === x.zahlungBei);
  if (traegt?.status !== 'aktiv') return true;
  const draussen = angefragtAus(hauptZahlungVon(x)?.aufschluesselung);
  return offene.some((p) => !draussen.includes(ganz(p)));
}

/** Hat jemand abgesagt, ohne dass der Betrag das weiß? (Nur das Team rechnet beim Absagen neu und vermerkt es.) */
function fehltImBetrag(x: ListenAnmeldung, aufschluesselung: string | null | undefined): boolean {
  const vermerkt = (aufschluesselung ?? '').split('\n').filter((z) => z.startsWith('Abgesagt am '));
  return x.abgesagt.some(
    (b) => b.warVorher !== 'wartet' && !vermerkt.some((zeile) => zeile.includes(b.name)),
  );
}

/** Die Zahlung der Anmeldung, neu geschrieben – bei einer Bestätigten. */
export interface HauptNeu extends ZahlungNeu {
  vorherCent: number | null;
  /**
   * Bei wem Kontakt, Unterschrift, die Antworten der Anmeldung und der Betrag bisher stehen – sie gehen an `personId`. `null`:
   * stehen schon dort. `verlauf`: Die Person ist nicht mehr da, es steht nur noch im Verlauf (`ListenAnmeldung.einmal`).
   */
  von: number | 'verlauf' | null;
  bezahlt: boolean;
  bezahltAm: string | null;
  zahlart: string | null;
  /** Schon bezahlt – fürs Fenster, wenn sich der Betrag ändert. */
  gezahltCent: number;
}

export interface BestaetigenPlan {
  /** Wer bestätigt wird – die Person mit der Zahlung zuletzt, damit nie eine Mail mit einem falschen Betrag rausgeht. */
  schritte: NachrueckSchritt[];
  /** Die Zahlung der Anmeldung – `null`, wenn sie bleibt, wie sie ist. */
  haupt: HauptNeu | null;
  /** Für wen die Zahlung der Anmeldung danach gilt – leer, wenn jede ihre eigene bekommt. */
  hauptFuer: { personId: number; vor: string }[];
  /** Wer danach noch angefragt ist. */
  offen: { personId: number; vor: string; name: string }[];
  /** Was die Angehakten zusammen kosten: ihr Betrag in der Mail und im Fenster. */
  betragCent: number | null;
  /** Was davon schon bezahlt ist – auch mehr, wenn der Betrag sinkt. */
  gezahltCent: number;
  /** Der Betrag nach den Regeln, wenn er neu gerechnet wurde – sonst `null`. */
  gerechnetCent: number | null;
  /**
   * Der Betrag bleibt, wie er ist, passt aber nicht zu den Preisen – ohne Grund, den man hier sieht (die Abmeldung über den
   * Link steht nur im Verlauf). Was es nach den Regeln wäre; sonst `null`.
   */
  abweichungCent: number | null;
  /** Der bisherige Betrag war von Hand gesetzt und gilt nicht mehr – das Fenster fragt nach dem neuen. */
  vonHandCent: number | null;
  /** Neu gerechnet, und die Preise haben sich seit der Anfrage geändert. */
  preiseGeaendert: boolean;
  auswahlFehlt: boolean;
  /** Die Lage vorher, nur Bestätigte gezählt. */
  lage: GrenzLage;
  dazu: Dazu;
  /** Dafür muss zuerst die Grenze steigen. `null`: Es ist Platz. */
  anheben: Anhebung | null;
}

/** Plätze, wie sie **ohne** die Anfragen belegt sind – egal, ob eine Anfrage ihren Platz frei hält. */
export interface BestaetigtLage {
  belegt: number;
  max: number | null;
  wartend: number;
  grenze?: GrenzLage;
}

/**
 * **Bestätigen** – `ids`: die Angehakten; leer heißt „nur den Betrag richtigstellen“ (`betragOffen`). `vonHandCent`: was im
 * Fenster statt der Rechnung eingetragen wurde.
 */
export function bestaetigenPlan(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  ids: readonly number[],
  plaetze: BestaetigtLage,
  heute: string,
  vonHandCent: number | null = null,
): BestaetigenPlan {
  const neu = angefragteVon(x).filter((p) => ids.includes(p.personId));
  if (neu.length !== ids.length) throw new Error('Diese Person ist nicht angefragt.');
  const fest = x.personen.filter((p) => p.status === 'aktiv');
  const lage = lageNach(plaetze);
  const dazu: Dazu = { personen: neu.length, anmeldungen: neu.length && !fest.length ? 1 : 0 };
  const basis = {
    offen: angefragteVon(x)
      .filter((p) => !neu.includes(p))
      .map((p) => ({ personId: p.personId, vor: p.vor, name: ganz(p) })),
    lage,
    dazu,
    anheben: neu.length ? noetigeAnhebung(lage, dazu) : null,
    haupt: null,
    hauptFuer: [],
    betragCent: null,
    gezahltCent: 0,
    gerechnetCent: null,
    abweichungCent: null,
    vonHandCent: null,
    preiseGeaendert: false,
    auswahlFehlt: false,
  };
  const schritt = (p: ListenPerson, zahlung: NachrueckZahlung | null = null) => ({
    personId: p.personId,
    name: ganz(p),
    zahlung,
  });
  if (!kannEtwasKosten(e.preis)) return { ...basis, schritte: neu.map((p) => schritt(p)) };
  const preiseGeaendert =
    !!e.preiseGeaendert && !!x.angemeldetAm && e.preiseGeaendert > x.angemeldetAm;

  // ── Lage 2: jede eine eigene Zahlung, gerechnet, als wären die vor ihr schon dabei (Rabatt für Geschwister) ──
  if (fest.length && !betragOffen(e, x)) {
    let personen = x.personen;
    let auswahlFehlt = false;
    const schritte = neu.map((p) => {
      const z = eigeneZahlung(e, x, personen, p, bestaetigtKopf(heute), heute);
      personen = personen.map((y) => (y === p ? { ...p, status: 'aktiv' as const } : y));
      auswahlFehlt ||= z.auswahlFehlt;
      // Kostet es nichts mehr, bleibt das Feld leer – sonst stünden in der Mail Bankdaten für 0 €.
      return schritt(
        p,
        z.zahlung.betragCent > 0
          ? { art: 'eigene', beginntOffen: true, personId: p.personId, ...z.zahlung }
          : null,
      );
    });
    const cent = schritte.reduce((summe, s) => summe + (s.zahlung?.betragCent ?? 0), 0);
    return {
      ...basis,
      schritte,
      betragCent: cent,
      gerechnetCent: cent,
      preiseGeaendert,
      auswahlFehlt,
    };
  }

  // ── Lage 1 und 3: eine Zahlung für alle Bestätigten samt der neuen ──
  const alte = hauptZahlungVon(x);
  const dabei = [...fest, ...neu];
  const eigene = new Set(
    x.zahlungen.filter((z) => z !== alte && z.betragCent !== null).map((z) => z.personId),
  );
  const ohneEigene = dabei.filter((p) => !eigene.has(p.personId));
  // Wer sie schon trägt; sonst jemand, dessen Mail erst jetzt rausgeht – dann steht der Betrag darin.
  const traeger =
    ohneEigene.find((p) => p.personId === x.zahlungBei) ??
    ohneEigene.find((p) => neu.includes(p)) ??
    ohneEigene[0];
  // Der Betrag vom Absenden gilt für alle: Sind sie alle dabei, bleibt er – auch einer von Hand. Hat sich inzwischen jemand
  // über den Link abgemeldet, steckt sie noch darin.
  const unveraendert =
    !basis.offen.length &&
    !eigene.size &&
    !angefragtAus(alte?.aufschluesselung).length &&
    !fehltImBetrag(x, alte?.aufschluesselung);
  const reihenfolge = [...neu.filter((p) => p !== traeger), ...neu.filter((p) => p === traeger)];
  const hauptFuer = ohneEigene.map((p) => ({ personId: p.personId, vor: p.vor }));
  const s = soll(e, x, x.personen, (p) => dabei.includes(p), heute);
  const vonHand =
    alte?.betragCent != null && vonHandBetrag(alte.aufschluesselung) === alte.betragCent
      ? alte.betragCent
      : null;
  const gezahltCent = alte?.bezahlt ? (alte.betragCent ?? 0) : 0;
  const fertig = {
    ...basis,
    gezahltCent,
    ...(unveraendert &&
    vonHand === null &&
    !preiseGeaendert &&
    !s.auswahlFehlt &&
    alte?.betragCent != null &&
    s.cent !== alte.betragCent
      ? { abweichungCent: s.cent }
      : {}),
    schritte: reihenfolge.map((p) => schritt(p)),
    hauptFuer,
  };
  const von: HauptNeu['von'] =
    x.zahlungBei === null ? 'verlauf' : x.zahlungBei === traeger?.personId ? null : x.zahlungBei;
  if (!traeger || (unveraendert && von === null))
    return { ...fertig, betragCent: alte?.betragCent ?? null };
  const stand = {
    personId: traeger.personId,
    vorherCent: alte?.betragCent ?? null,
    von,
    bezahlt: gezahltCent > 0,
    bezahltAm: alte?.bezahltAm ?? null,
    zahlart: alte?.zahlart ?? null,
    gezahltCent,
  };
  if (unveraendert && alte?.betragCent != null)
    return {
      ...fertig,
      betragCent: alte.betragCent,
      haupt: {
        ...stand,
        betragCent: alte.betragCent,
        aufschluesselung: alte.aufschluesselung ?? '',
      },
    };

  // Der Anteil derer mit eigener Zahlung – nach den Regeln, nicht nach ihrem Betrag (der kann von Hand gesenkt sein).
  const anteil = soll(
    e,
    x,
    x.personen,
    (p) => dabei.includes(p) && eigene.has(p.personId),
    heute,
  ).cent;
  const gerechnetCent = Math.max(0, s.cent - anteil);
  const betragCent = vonHandCent ?? gerechnetCent;
  const bezahlt = gezahltCent > 0 && gezahltCent >= betragCent;
  const text = [
    aufschluesselungText(s.preis),
    ...(gerechnetCent !== s.cent ? [`Davon hier: ${euroText(gerechnetCent)}`] : []),
    ...basis.offen.map((p) => angefragtZeile(p.name)),
    ...x.personen.filter((p) => p.status === 'wartet').map((p) => wartelistenZeile(ganz(p))),
    ...anmeldetagBehalten(alte?.aufschluesselung),
    ...(gezahltCent > betragCent
      ? [`Rückzahlung ${euroText(gezahltCent - betragCent)} offen`]
      : gezahltCent > 0 && !bezahlt
        ? [
            `Schon bezahlt ${euroText(gezahltCent)}, noch offen ${euroText(betragCent - gezahltCent)}`,
          ]
        : []),
  ].join('\n');
  return {
    ...fertig,
    betragCent,
    gerechnetCent,
    vonHandCent: vonHand,
    preiseGeaendert,
    auswahlFehlt: s.auswahlFehlt,
    haupt: {
      ...stand,
      bezahlt,
      bezahltAm: bezahlt ? stand.bezahltAm : null,
      zahlart: bezahlt ? stand.zahlart : null,
      betragCent,
      aufschluesselung:
        betragCent === gerechnetCent ? text : aufschluesselungMitHand(text, betragCent, heute),
    },
  };
}

/**
 * **Den Betrag richtigstellen** – ohne jemanden zu bestätigen. `null`, wenn es nichts richtigzustellen gibt (auch, wenn alle
 * Bestätigten eine eigene Zahlung haben: Dann gilt die der Anmeldung zu Recht nur für die Offenen).
 */
export function betragRichtigstellen(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  plaetze: BestaetigtLage,
  heute: string,
): (BestaetigenPlan & { haupt: HauptNeu }) | null {
  if (!betragOffen(e, x)) return null;
  const plan = bestaetigenPlan(e, x, [], plaetze, heute);
  return plan.haupt ? { ...plan, haupt: plan.haupt } : null;
}

/**
 * **Darf jemand dazukommen** („Person dazu“, „Zurückholen“)? Sie bekäme sofort einen Platz und eine eigene Zahlung – das
 * geht erst, wenn schon jemand bestätigt ist und der Betrag nur für die Bestätigten gilt.
 */
export const darfDazu = (e: OeffentlicheEinstellungen, x: ListenAnmeldung): boolean =>
  !hatAnfrage(x) ||
  !kannEtwasKosten(e.preis) ||
  (x.personen.some((p) => p.status === 'aktiv') && !betragOffen(e, x));

/**
 * **Nachrücken und Absagen planen** (A7-3, Entwurf `a7-3-nachruecken-v1`) – was geschrieben wird, ohne zu schreiben.
 * Entschieden 19.10.2026 (Alwin):
 * - Voll → Rückfrage, dann nachrücken **und die Plätze erhöhen**.
 * - Nachgerückte bekommen **eine eigene Zahlung** („als ob ein Kind neu angemeldet wurde“): der Betrag, um den die
 *   Anmeldung nach den Regeln teurer wird (`sollBetrag` mit der Person minus ohne sie, Geschwisterrabatt eingerechnet).
 *   Nie „Soll minus bisher gemeldet“: Ein Nachlass von Hand bei anderen würde sonst nachgefordert (30.12.2026).
 * - Absagen: Die Zahlung der Anmeldung wird neu gerechnet; war schon bezahlt, steht die Rückzahlung in der
 *   Aufschlüsselung. Sagt die erste Person ab, gehen Kontakt, Unterschrift und Zahlung an die nächste.
 * - Bescheid per fertiger Mail (`bescheidMail`) – ChurchTools schickt beim Nachrücken nur „war erfolgreich“, beim
 *   Entfernen nichts (gemessen 19.10.2026).
 */
import { tagPunkt, plusTage } from '../ct/datum';
import { bankZeilen } from './bezahlung';
import { danachText, ueberGrenze, type GrenzLage } from './begrenzung';
import { fristAn } from './zahlungsziel';
import type { OeffentlicheEinstellungen } from './formular';
import {
  einmalFelder,
  ganzeStuecke,
  type Absage,
  type CtGruppenfeld,
  type ListenAnmeldung,
  type Zahlung,
} from './liste';
import { euroText, kannEtwasKosten } from './preis';
import { aufschluesselungText, wartelistenZeile } from './senden';
import { sollBetrag } from './sollbetrag';
import { absageZeile, dazuKopf, nachrueckKopf, zurueckKopf } from './zahlung';

const ganz = (p: { vor: string; nach: string }) => `${p.vor} ${p.nach}`.trim();

/** Was die Anmeldung nach den Regeln kostet, wenn `mitPlatz` sagt, wer einen Platz hat. */
function soll<P extends { geburtstag: string | null }>(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  personen: P[],
  mitPlatz: (p: P) => boolean,
  heute: string,
) {
  const f = e.ctFelder;
  return sollBetrag(e, {
    personen: personen.map((p) => ({ geburtstag: p.geburtstag, mitPlatz: mitPlatz(p) })),
    auswahl: f.auswahl === undefined ? null : x.einmal[f.auswahl],
    extras: f.extras === undefined ? null : x.einmal[f.extras],
    angemeldetAm: x.angemeldetAm ?? heute,
  });
}

/** Eine Zahlung, die geschrieben wird – bei `personId`. */
export interface ZahlungNeu {
  personId: number;
  betragCent: number;
  aufschluesselung: string;
}

// ── Nachrücken ──────────────────────────────────────────────────────────────────────────────────

export interface NachrueckPlan {
  personId: number;
  name: string;
  /** Plätze vorher; `max: null` = unbegrenzt. */
  belegt: number;
  max: number | null;
  /** Voll → so viele Plätze danach (Alwin: „dann ändert sich auch das Limit“); sonst `null`. */
  neuesMax: number | null;
  /**
   * G3, nur bei „höchstens … Anmeldungen“: was dabei über der Grenze des Teams läge („21 von 20 Anmeldungen“), sonst
   * `null`. `neuesMax` ist dann immer `null`: ChurchTools lässt auch bei gesperrter Gruppe nachrücken (gemessen 30.12.2026,
   * `messung-g3`) – so bleibt zu, und es braucht kein Recht an den Grundeinstellungen.
   */
  ueber?: string | null;
  /** G3: Begrenzt die Veranstaltung nach Anmeldungen? */
  nachAnmeldungen?: boolean;
  /** Wer vorher dran wäre (Warteliste) – Hinweis, wenn jemand übersprungen wird. */
  vorher: string[];
  /** `eigene`: neue Zahlung der Nachgerückten; `anmeldung`: sie trägt die Zahlung der Anmeldung (alle warteten). */
  zahlung:
    | (ZahlungNeu & {
        art: 'eigene' | 'anmeldung';
        /** Beginnt offen – immer, außer die Zahlung der Anmeldung hatte schon einen Betrag. */
        beginntOffen: boolean;
      })
    | null;
  /** Die gespeicherte Auswahl gibt es nicht mehr – der Betrag ist dann nicht verlässlich. */
  auswahlFehlt: boolean;
}

export function nachrueckPlan(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  personId: number,
  plaetze: {
    belegt: number;
    max: number | null;
    wartende: { personId: number; name: string }[];
    /** G3: die Lage nach der Grenze des Teams. */
    grenze?: GrenzLage;
  },
  heute: string,
): NachrueckPlan {
  const p = x.personen.find((y) => y.personId === personId);
  if (!p || p.status !== 'wartet') throw new Error('Diese Person wartet nicht.');
  const voll = plaetze.max !== null && plaetze.belegt >= plaetze.max;
  const davor = plaetze.wartende
    .slice(
      0,
      plaetze.wartende.findIndex((w) => w.personId === personId),
    )
    .map((w) => w.name);
  const g = plaetze.grenze?.nach === 'anmeldungen' ? plaetze.grenze : null;
  // Hat jemand aus dieser Anmeldung schon einen Platz, kommt keine Anmeldung dazu.
  const ueber = g && ueberGrenze(g, !x.personen.some((y) => y.status === 'aktiv'));
  const basis = {
    personId,
    name: ganz(p),
    belegt: plaetze.belegt,
    max: plaetze.max,
    neuesMax: voll && !g ? plaetze.belegt + 1 : null,
    vorher: davor,
    ...(g ? { nachAnmeldungen: true, ueber: ueber && danachText(g, ueber) } : {}),
  };
  if (!kannEtwasKosten(e.preis)) return { ...basis, zahlung: null, auswahlFehlt: false };

  if (x.zahlungBei === personId) {
    // Sie trägt die Zahlung der Anmeldung: neu gerechnet, ohne den Anteil derer, die eine eigene Zahlung haben – nach den
    // Regeln, nicht nach deren Betrag (der kann von Hand gesenkt sein).
    const s = soll(e, x, x.personen, (y) => y.status === 'aktiv' || y.personId === personId, heute);
    const eigene = new Set(x.zahlungen.map((z) => z.personId).filter((id) => id !== personId));
    const anteil = soll(
      e,
      x,
      x.personen,
      (y) => y.status === 'aktiv' && eigene.has(y.personId),
      heute,
    ).cent;
    const betragCent = Math.max(0, s.cent - anteil);
    const vorher = x.zahlungen.find((z) => z.personId === personId)?.betragCent ?? 0;
    const nochWartend = x.personen.filter((y) => y.status === 'wartet' && y.personId !== personId);
    return {
      ...basis,
      auswahlFehlt: s.auswahlFehlt,
      zahlung: {
        art: 'anmeldung',
        beginntOffen: vorher === 0,
        personId,
        betragCent,
        aufschluesselung: [
          aufschluesselungText(s.preis),
          ...(betragCent !== s.cent ? [`Davon hier: ${euroText(betragCent)}`] : []),
          ...nochWartend.map((y) => wartelistenZeile(ganz(y))),
          `${ganz(p)}: nachgerückt am ${tagPunkt(heute)}`,
        ].join('\n'),
      },
    };
  }
  const z = eigeneZahlung(e, x, x.personen, p, nachrueckKopf(heute), heute);
  return {
    ...basis,
    auswahlFehlt: z.auswahlFehlt,
    zahlung: { art: 'eigene', beginntOffen: true, personId, ...z.zahlung },
  };
}

/**
 * **Eine eigene Zahlung** (Alwin, 19.10.2026: „als ob ein Kind neu angemeldet wurde“) – um so viel wird die Anmeldung
 * nach den Regeln durch diese Person teurer: Soll mit ihr minus Soll ohne sie (Geschwisterrabatt eingerechnet). Die EINE
 * Stelle für Nachrücken (A7-3), Person dazu (A7-4b) und Zurückholen (A7-4c); die Kopfzeile sagt Liste und Nachprüfung,
 * dass sie zusätzlich gilt (`istEigeneZahlung`).
 */
function eigeneZahlung<P extends { vor: string; geburtstag: string | null; status: string }>(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  /** Alle der Anmeldung, `neu` eingeschlossen. */
  personen: P[],
  neu: P,
  kopf: string,
  heute: string,
): { zahlung: Omit<ZahlungNeu, 'personId'>; auswahlFehlt: boolean } {
  const mit = soll(e, x, personen, (y) => y.status === 'aktiv' || y === neu, heute);
  const ohne = soll(e, x, personen, (y) => y.status === 'aktiv' && y !== neu, heute);
  const betragCent = Math.max(0, mit.cent - ohne.cent);
  return {
    auswahlFehlt: mit.auswahlFehlt,
    zahlung: {
      betragCent,
      aufschluesselung: [
        kopf,
        `Anmeldung mit ${neu.vor}: ${euroText(mit.cent)}`,
        `Anmeldung ohne ${neu.vor}: ${euroText(ohne.cent)}`,
        `Für ${neu.vor}: ${euroText(betragCent)}`,
      ].join('\n'),
    },
  };
}

// ── Person dazu (A7-4b) ─────────────────────────────────────────────────────────────────────────

export interface DazuPlan {
  /** Die eigene Zahlung der neuen Person (`personId` wird beim Schreiben gesetzt) – `null`, wenn sie wartet oder
   * nichts kostet: Wer wartet, zahlt beim Nachrücken (dann rechnet `nachrueckPlan`). */
  zahlung: Omit<ZahlungNeu, 'personId'> | null;
  auswahlFehlt: boolean;
}

/**
 * **Eine Person kommt von Hand zu einer bestehenden Anmeldung dazu** (A7-4b, Entwurf `a7-4-von-hand-v1`): gleiche
 * Anmelde-Nr., eine eigene Zahlung wie beim Nachrücken (Alwin, 22.10.2026). Gerechnet mit Auswahl, Extras und
 * Anmeldetag der Anmeldung – so, wie die Nachprüfung nachrechnet.
 */
export function dazuPlan(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  neu: { vor: string; geburtstag: string | null },
  mitPlatz: boolean,
  heute: string,
  /** Kopf der eigenen Zahlung – beim Zurückholen (A7-4c) „Zurückgeholt am …“. */
  kopf: string = dazuKopf(heute),
): DazuPlan {
  if (!mitPlatz || !kannEtwasKosten(e.preis)) return { zahlung: null, auswahlFehlt: false };
  const dazu = { ...neu, status: 'aktiv' };
  return eigeneZahlung(e, x, [...x.personen, dazu], dazu, kopf, heute);
}

// ── Zurückholen (A7-4c) ─────────────────────────────────────────────────────────────────────────

export interface ZurueckPlan {
  /** Die Anmeldung, zu der die Person zurückkommt – `null`, wenn sie allein war (dann trägt sie sie wieder). */
  zuAnmeldung: ListenAnmeldung | null;
  /**
   * Die Antworten von damals (aus dem Verlauf) zum Zurückschreiben – Auswahl wieder als Options-Nummer, ohne die alte
   * Zahlung, dafür mit der neuen. Kommt sie zu einer bestehenden Anmeldung, ohne das Einmalige (das hat jetzt jemand
   * anderes).
   */
  felder: Record<number, string | string[]>;
  zahlung: { betragCent: number; aufschluesselung: string } | null;
  /** Hatte vor der Absage schon bezahlt – „am 18.10.2026 (Bar)“ (Alwin, 22.10.2026: neu rechnen, Hinweis). */
  warBezahlt: string | null;
  /** Antworten, die es in ChurchTools nicht mehr gibt (z. B. eine entfernte Auswahl) – sie bleiben leer. */
  verloren: string[];
  auswahlFehlt: boolean;
}

/**
 * **Eine Abgesagte zurückholen** (A7-4c, Entwurf `a7-4-von-hand-v1`): mit allen Antworten von damals (Verlauf), Platz
 * nach der Regel des Formulars. Besteht ihre Anmeldung noch, bekommt sie eine eigene Zahlung wie bei „Person dazu“;
 * war sie allein, wird die Zahlung der Anmeldung nach den heutigen Regeln neu gerechnet und ist offen (Alwin,
 * 22.10.2026) – mit dem Hinweis, falls schon bezahlt war.
 */
export function zurueckPlan(
  e: OeffentlicheEinstellungen,
  b: Absage,
  liste: ListenAnmeldung[],
  gruppenfelder: ReadonlyMap<number, CtGruppenfeld>,
  mitPlatz: boolean,
  heute: string,
): ZurueckPlan {
  const f = e.ctFelder;
  const nr = f.nr === undefined ? undefined : b.werte[f.nr];
  const zuAnmeldung = (nr && liste.find((x) => x.nr === nr)) || null;
  const zahlungsfelder = [f.betrag, f.aufschluesselung, f.bezahlt, f.bezahltAm, f.zahlart];
  const weg = new Set<number | undefined>([
    ...zahlungsfelder,
    ...(zuAnmeldung ? einmalFelder(e) : []),
  ]);
  const felder: Record<number, string | string[]> = {};
  const verloren: string[] = [];
  for (const [id, wert] of Object.entries(b.werte)) {
    const nummer = Number(id);
    if (weg.has(nummer)) continue;
    const feld = gruppenfelder.get(nummer);
    if (!feld) continue;
    // Im Verlauf steht eine Mehrfachauswahl als „Küche, Sonstiges“ (F5c, gemessen 17.11.2026) – zurück als Liste der
    // Options-Nummern, nur wenn jede Antwort erkannt ist.
    if (feld.fieldTypeCode === 'multiselect') {
      const namen = (feld.options ?? []).map((o) => o.name);
      const teile = ganzeStuecke(namen, wert);
      if (teile.join(', ') === wert.trim())
        felder[nummer] = teile.map((t) => String(feld.options!.find((o) => o.name === t)!.id));
      else verloren.push(`${feld.name}: ${wert}`);
      continue;
    }
    // Im Verlauf steht eine Auswahl als Text – zurück schreibt ChurchTools sie als Options-Nummer (gemessen 22.10.2026).
    if (feld.options?.length) {
      const o = feld.options.find((x) => x.name.trim() === wert.trim());
      if (o) felder[nummer] = String(o.id);
      else verloren.push(`${feld.name}: ${wert}`);
    } else felder[nummer] = wert;
  }

  const bezahlt = f.bezahlt !== undefined && b.werte[f.bezahlt] === '1';
  const am = f.bezahltAm === undefined ? undefined : b.werte[f.bezahltAm];
  const art = f.zahlart === undefined ? undefined : b.werte[f.zahlart];
  const warBezahlt = bezahlt
    ? [am && `am ${tagPunkt(am)}`, art && `(${art})`].filter(Boolean).join(' ') || 'ja'
    : null;
  const vor = b.name.split(' ')[0];

  let zahlung: ZurueckPlan['zahlung'] = null;
  let auswahlFehlt = false;
  if (zuAnmeldung) {
    const d = dazuPlan(
      e,
      zuAnmeldung,
      { vor, geburtstag: b.geburtstag },
      mitPlatz,
      heute,
      zurueckKopf(heute),
    );
    zahlung = d.zahlung;
    auswahlFehlt = d.auswahlFehlt;
  } else if (kannEtwasKosten(e.preis)) {
    // Allein: die Zahlung der Anmeldung neu – wie eine neue Anmeldung, mit Auswahl, Extras und Anmeldetag von damals.
    const s = sollBetrag(e, {
      personen: [{ geburtstag: b.geburtstag, mitPlatz }],
      auswahl: f.auswahl === undefined ? null : b.werte[f.auswahl],
      extras: f.extras === undefined ? null : b.werte[f.extras],
      angemeldetAm: b.angemeldetAm ?? heute,
    });
    auswahlFehlt = s.auswahlFehlt;
    zahlung = {
      betragCent: s.cent,
      aufschluesselung: [
        mitPlatz ? aufschluesselungText(s.preis) : wartelistenZeile(b.name),
        zurueckKopf(heute),
      ].join('\n'),
    };
  }
  if (zahlung && f.betrag !== undefined && f.aufschluesselung !== undefined) {
    felder[f.betrag] = euroText(zahlung.betragCent);
    felder[f.aufschluesselung] = zahlung.aufschluesselung;
  }
  return { zuAnmeldung, felder, zahlung, warBezahlt, verloren, auswahlFehlt };
}

// ── Absagen ─────────────────────────────────────────────────────────────────────────────────────

export interface AbsagePlan {
  personId: number;
  name: string;
  hatPlatz: boolean;
  /** Sagt die erste Person ab: wer Kontakt, Unterschrift und die Zahlung der Anmeldung bekommt. */
  uebergabeAn: number | null;
  /**
   * Was bei der Zahlung der Anmeldung neu geschrieben wird – Betrag und Aufschlüsselung mit der Zeile „Abgesagt am …“,
   * auch wenn der Betrag gleich bleibt (sonst stünde z. B. „Warteliste – Betrag folgt beim Nachrücken“ weiter da, 19.10.).
   * `null`: nichts zu schreiben (kostenlos, kein Betrag gemeldet oder niemand mehr da).
   */
  haupt:
    | (ZahlungNeu & {
        /** Was vorher bei beiden stand, wenn zwei Zahlungen zusammenkommen (`zusammen`). */
        vorherCent: number | null;
        rueckzahlungCent: number;
        /**
         * **Wer die Zahlung der Anmeldung übernimmt, hatte schon eine eigene** – es gibt je Person nur einen Platz dafür:
         * beide werden eine, mit diesem Stand. Ohne das ging die eigene samt „bezahlt“ verloren (30.12.2026).
         */
        zusammen?: {
          bezahlt: boolean;
          bezahltAm: string | null;
          zahlart: string | null;
          /** Schon bezahlt, aber weniger als der neue Betrag – dann bleibt sie offen. Sonst 0. */
          teilbezahltCent: number;
        };
      })
    | null;
  /** Bereits bezahlt, und niemand bleibt übrig: alles zurückzahlen. */
  rueckzahlungOhneRestCent: number;
  /** Die letzte Person der Anmeldung. */
  letzte: boolean;
}

const gezahltCent = (z: Zahlung | undefined) => (z?.bezahlt ? (z.betragCent ?? 0) : 0);

export function absagePlan(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  personId: number,
  heute: string,
): AbsagePlan {
  const p = x.personen.find((y) => y.personId === personId);
  if (!p) throw new Error('Diese Person gehört nicht zur Anmeldung.');
  const rest = x.personen.filter((y) => y.personId !== personId);
  const hauptZahlung = x.zahlungen.find(
    (z) => z.wofuer === 'anmeldung' && z.personId === x.zahlungBei,
  );
  const eigene = x.zahlungen.find((z) => z.personId === personId && z !== hauptZahlung);
  const bezahltWeg =
    (eigene?.bezahlt ? (eigene.betragCent ?? 0) : 0) +
    (x.zahlungBei === personId && rest.length === 0 && hauptZahlung?.bezahlt
      ? (hauptZahlung.betragCent ?? 0)
      : 0);
  const basis = {
    personId,
    name: ganz(p),
    hatPlatz: p.status === 'aktiv',
    letzte: rest.length === 0,
  };
  if (rest.length === 0)
    return { ...basis, uebergabeAn: null, haupt: null, rueckzahlungOhneRestCent: bezahltWeg };

  // Übergabe an jemanden ohne eigene Zahlung (sonst würde sie überschrieben), am liebsten mit Platz.
  const ohneEigene = rest.filter((y) => !x.zahlungen.some((z) => z.personId === y.personId));
  const uebergabeAn =
    x.zahlungBei === personId
      ? ([...ohneEigene, ...rest].find((y) => y.status === 'aktiv') ?? ohneEigene[0] ?? rest[0])
          .personId
      : null;
  const halter = uebergabeAn ?? x.zahlungBei;
  // Haben alle Übrigen eine eigene Zahlung, kommt die der Anmeldung zu der eigenen dazu.
  const eigeneHalter =
    uebergabeAn === null ? undefined : x.zahlungen.find((z) => z.personId === uebergabeAn);
  const kostet = kannEtwasKosten(e.preis);
  if ((!kostet && !eigeneHalter) || !hauptZahlung || halter === null)
    return { ...basis, uebergabeAn, haupt: null, rueckzahlungOhneRestCent: 0 };

  const vorherCent = eigeneHalter
    ? (hauptZahlung.betragCent ?? 0) + (eigeneHalter.betragCent ?? 0)
    : hauptZahlung.betragCent;
  // Wer wartete, zählte im Betrag nicht: Dann bleibt, was da steht – bei einer eigenen Zahlung genau diese.
  let neu = (eigeneHalter ? eigeneHalter.betragCent : vorherCent) ?? 0;
  if (p.status === 'aktiv' && kostet) {
    const s = soll(e, x, rest, (y) => y.status === 'aktiv', heute);
    const eigeneRest = x.zahlungen
      .filter((z) => z !== hauptZahlung && z.personId !== personId && z.personId !== halter)
      .reduce((summe, z) => summe + (z.betragCent ?? 0), 0);
    neu = Math.max(0, s.cent - eigeneRest);
  }
  const gezahlt = gezahltCent(hauptZahlung) + gezahltCent(eigeneHalter);
  const rueck = Math.max(0, gezahlt - neu) + gezahltCent(eigene);
  const bezahlt = gezahlt > 0 && gezahlt >= neu;
  const teilbezahltCent = eigeneHalter && !bezahlt ? gezahlt : 0;
  const quelle = eigeneHalter?.bezahlt ? eigeneHalter : hauptZahlung;
  const geaendert = neu !== (vorherCent ?? 0);
  // Ohne gemeldeten Betrag bleibt alles, wie es ist – sonst stünde dort plötzlich „0,00 €“.
  if (!geaendert && rueck === 0 && uebergabeAn === null && vorherCent === null)
    return { ...basis, uebergabeAn, haupt: null, rueckzahlungOhneRestCent: 0 };
  return {
    ...basis,
    uebergabeAn,
    rueckzahlungOhneRestCent: 0,
    haupt: {
      personId: halter,
      betragCent: neu,
      vorherCent,
      rueckzahlungCent: rueck,
      ...(eigeneHalter
        ? {
            zusammen: {
              bezahlt,
              bezahltAm: bezahlt ? quelle.bezahltAm : null,
              zahlart: bezahlt ? quelle.zahlart : null,
              teilbezahltCent,
            },
          }
        : {}),
      aufschluesselung: [
        // Nie mit „Nachgerückt am …“ beginnen: Das wäre wieder eine eigene Zahlung (`istEigeneZahlung`).
        ...(hauptZahlung.aufschluesselung
          ? [hauptZahlung.aufschluesselung]
          : eigeneHalter
            ? ['Zahlung der Anmeldung']
            : []),
        ...(eigeneHalter?.aufschluesselung ? [eigeneHalter.aufschluesselung] : []),
        absageZeile(ganz(p), heute, {
          neuCent: geaendert ? neu : null,
          rueckzahlungCent: rueck,
          teilbezahlt: teilbezahltCent
            ? { gezahltCent: teilbezahltCent, offenCent: neu - teilbezahltCent }
            : null,
        }),
      ].join('\n'),
    },
  };
}

// ── Mail ────────────────────────────────────────────────────────────────────────────────────────

export interface Mail {
  an: string | null;
  betreff: string;
  text: string;
}

/**
 * **Die Mail an die Familie** – nach dem Nachrücken (Betrag, Bankdaten, Frist), nach dem Absagen (Rückzahlung) oder
 * nach einer Anmeldung von Hand (A7-4: Platz mit Betrag oder Warteliste). Geschickt wird sie vom Team selbst
 * (`mailto:`); ChurchTools hat dafür keine Schnittstelle (gemessen 19.10.2026).
 */
export function bescheidMail(
  e: OeffentlicheEinstellungen,
  a: {
    art: 'nachgerueckt' | 'abgesagt' | 'angemeldet';
    veranstaltung: string;
    x: Pick<ListenAnmeldung, 'email' | 'wer' | 'nr'>;
    person: { vor: string; nach: string };
    betragCent: number;
    rueckzahlungCent: number;
    heute: string;
    /** Nur `angemeldet`: Warteplatz (`null` = hat einen Platz). */
    warteplatz?: number | null;
  },
): Mail {
  const b = e.bezahlung;
  const gruss = grussZeilen(e, a.veranstaltung);
  // G3: Bei „höchstens … Anmeldungen“ zählt ChurchTools Personen – ihr Warteplatz sagt nichts über die Reihenfolge der
  // Anmeldungen und bleibt darum weg.
  const wartePlatz = e.begrenzung ? '' : ` (Platz ${a.warteplatz})`;
  // E80: Bei Einzelpersonen meldet sich die Person selbst an – die Mail spricht sie direkt an (du).
  const du = e.wer === 'einzeln';
  const anrede = du ? a.person.vor : a.x.wer;
  const zahlen =
    a.betragCent <= 0
      ? []
      : b.iban
        ? [
            '',
            `Bitte überweise ${euroText(a.betragCent)}${
              b.fristTage > 0
                ? ` bis zum ${tagPunkt(plusTage(a.heute, b.fristTage))}`
                : fristAn(b, a.heute)
            }:`,
            ...bankZeilen(b, a.person.nach),
          ]
        : [
            '',
            `Der Betrag: ${euroText(a.betragCent)}. ${du ? 'Wie du bezahlst, sagen wir dir noch.' : 'Wie ihr bezahlt, sagen wir euch noch.'}`,
          ];
  if (a.art === 'angemeldet') {
    const wartet = a.warteplatz !== undefined && a.warteplatz !== null;
    return {
      an: a.x.email,
      betreff: `${a.veranstaltung}: ${du ? 'Deine Anmeldung' : `Anmeldung für ${a.person.vor}`}${wartet ? ' (Warteliste)' : ''}`,
      text: [
        `Hallo ${anrede},`,
        '',
        wartet
          ? du
            ? `wie besprochen haben wir dich für „${a.veranstaltung}“ angemeldet. Im Moment ist kein Platz frei – du stehst auf der Warteliste${wartePlatz}. Sobald ein Platz frei wird, melden wir uns.`
            : `wie besprochen haben wir ${a.person.vor} für „${a.veranstaltung}“ angemeldet. Im Moment ist kein Platz frei – ${a.person.vor} steht auf der Warteliste${wartePlatz}. Sobald ein Platz frei wird, melden wir uns.`
          : du
            ? `wie besprochen haben wir dich für „${a.veranstaltung}“ angemeldet – du bist dabei.`
            : `wie besprochen haben wir ${a.person.vor} für „${a.veranstaltung}“ angemeldet – ${a.person.vor} ist dabei.`,
        ...(a.x.nr ? ['', `${du ? 'Deine' : 'Eure'} Anmelde-Nr.: ${a.x.nr}`] : []),
        // Wer wartet, hat den Betrag 0 (`betragAus`) – dann gibt es keine Zahlungszeilen.
        ...zahlen,
        ...gruss,
      ].join('\n'),
    };
  }
  if (a.art === 'nachgerueckt') {
    return {
      an: a.x.email,
      betreff: `${a.veranstaltung}: ${du ? 'Du hast' : `${a.person.vor} hat`} einen Platz`,
      text: [
        `Hallo ${anrede},`,
        '',
        du
          ? `gute Nachricht: Für dich ist ein Platz frei geworden – du bist jetzt bei „${a.veranstaltung}“ dabei.`
          : `gute Nachricht: Für ${a.person.vor} ist ein Platz frei geworden – ${a.person.vor} ist jetzt bei „${a.veranstaltung}“ dabei.`,
        ...zahlen,
        ...gruss,
      ].join('\n'),
    };
  }
  return {
    an: a.x.email,
    betreff: `${a.veranstaltung}: ${du ? 'Deine Abmeldung' : `Absage für ${a.person.vor}`}`,
    text: [
      `Hallo ${anrede},`,
      '',
      du
        ? `wie besprochen haben wir dich von „${a.veranstaltung}“ abgemeldet.`
        : `wie besprochen haben wir ${a.person.vor} von „${a.veranstaltung}“ abgemeldet.`,
      ...(a.rueckzahlungCent > 0
        ? [
            '',
            `Bereits bezahlte ${euroText(a.rueckzahlungCent)} überweisen wir ${du ? 'dir' : 'euch'} zurück.`,
          ]
        : []),
      ...gruss,
    ].join('\n'),
  };
}

/**
 * **Der Standardgruß** (E80): „Viele Grüße“ und darunter der Absender – „dein Team von „V““ bei Einzelpersonen,
 * „euer Team von „V““ bei Familien und Kindern. Die eine Stelle dafür; auch das Feld „Gruß“ im Fenster „Mails“ zeigt ihn.
 */
export function standardGruss(
  e: Pick<OeffentlicheEinstellungen, 'wer'>,
  veranstaltung: string,
): string[] {
  return ['Viele Grüße', `${e.wer === 'einzeln' ? 'dein' : 'euer'} Team von „${veranstaltung}“`];
}

/**
 * Der Schluss jeder Mail an Angemeldete – „Bei Fragen: …“ und der Gruß (Bescheid A7-3/4, Rundmail A7-5, Ablauf-Mails).
 * `eigen`: ein eigener Gruß der Leitung ersetzt den Standard (beide Zeilen).
 */
export function grussZeilen(
  e: OeffentlicheEinstellungen,
  veranstaltung: string,
  eigen = '',
): string[] {
  return [
    ...(e.kontakt ? ['', `Bei Fragen: ${e.kontakt}`] : []),
    '',
    ...(eigen.trim() ? [eigen.trim()] : standardGruss(e, veranstaltung)),
  ];
}

/** Die Mail als `mailto:`-Link (Empfänger, Betreff, Text). */
export function mailtoLink(m: Mail): string {
  const teile = [`subject=${encodeURIComponent(m.betreff)}`, `body=${encodeURIComponent(m.text)}`];
  return `mailto:${m.an ? encodeURIComponent(m.an) : ''}?${teile.join('&')}`;
}

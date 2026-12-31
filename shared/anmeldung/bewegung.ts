/**
 * **Nachrücken und Absagen planen** (A7-3, Entwurf `a7-3-nachruecken-v1`) – was geschrieben wird, ohne zu schreiben.
 * Entschieden 19.10.2026 (Alwin):
 * - Voll → Rückfrage; mit Ja steigt **zuerst die Grenze**, dann rückt jemand nach (Alwin, 30.12.2026: „Erst wenn die Grenze
 *   angehoben wurde, können weitere zugelassen werden“ – nach Personen wie nach Anmeldungen, `noetigeAnhebung`).
 * - Warten mehrere aus einer Anmeldung, rücken sie auch zusammen nach (`familiePlan`, Alwin 30.12.2026).
 * - Nachgerückte bekommen **eine eigene Zahlung** („als ob ein Kind neu angemeldet wurde“): der Betrag, um den die
 *   Anmeldung nach den Regeln teurer wird (`sollBetrag` mit der Person minus ohne sie, Geschwisterrabatt eingerechnet).
 *   Nie „Soll minus bisher gemeldet“: Ein Nachlass von Hand bei anderen würde sonst nachgefordert (30.12.2026).
 * - Absagen: Die Zahlung der Anmeldung wird neu gerechnet; war schon bezahlt, steht die Rückzahlung in der
 *   Aufschlüsselung. Sagt die erste Person ab, gehen Kontakt, Unterschrift und Zahlung an die nächste.
 * - Bescheid per fertiger Mail (`bescheidMail`) – ChurchTools schickt beim Nachrücken nur „war erfolgreich“, beim
 *   Entfernen nichts (gemessen 19.10.2026).
 */
import { tagPunkt } from '../ct/datum';
import { zaehltImBetrag } from './anfragen';
import { zahlungsZeilen } from './mailZahlung';
import { lageNach, noetigeAnhebung, type Anhebung, type Dazu, type GrenzLage } from './begrenzung';
import { aufzaehlung } from './fuerWen';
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
import {
  absageZeile,
  aufschluesselungMitHand,
  aufschluesselungOhneHand,
  anmeldetagBehalten,
  dazuKopf,
  eigenerBetragZeile,
  nachlassVonHand,
  nachrueckKopf,
  ohneAngefragtZeilen,
  zurueckKopf,
} from './zahlung';

/** Vor- und Nachname, wie er in der Aufschlüsselung steht. */
export const ganz = (p: { vor: string; nach: string }) => `${p.vor} ${p.nach}`.trim();

/** Was die Anmeldung nach den Regeln kostet, wenn `mitPlatz` sagt, wer einen Platz hat. */
export function soll<P extends { geburtstag: string | null }>(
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

/** Die Zahlung, die beim Nachrücken bei einer Person steht. */
export type NachrueckZahlung = ZahlungNeu & {
  /** `eigene`: neue Zahlung der Nachgerückten; `anmeldung`: sie trägt die Zahlung der Anmeldung (alle warteten). */
  art: 'eigene' | 'anmeldung';
  /** Beginnt offen – immer, außer die Zahlung der Anmeldung hatte schon einen Betrag. */
  beginntOffen: boolean;
};

/** Eine Person rückt nach – mit ihrer Zahlung; `null`: kostenlos, oder die erste Person zahlt für sie mit. */
export interface NachrueckSchritt {
  personId: number;
  name: string;
  zahlung: NachrueckZahlung | null;
}

export interface NachrueckPlan extends NachrueckSchritt {
  /** „Alle nachrücken lassen“: die Übrigen derselben Anmeldung, in dieser Reihenfolge. Sonst leer. */
  weitere: NachrueckSchritt[];
  /**
   * Nur wenn die erste Person für alle zahlt: ihre Zahlung, wenn bloß die ersten 1, 2, … einen Platz bekommen – falls es
   * mittendrin abbricht.
   */
  zahlungTeilweise: NachrueckZahlung[];
  /** Die Lage vorher, nach der Grenze des Teams. */
  lage: GrenzLage;
  dazu: Dazu;
  /** Dafür muss zuerst die Grenze steigen – das Fenster fragt danach. `null`: Es ist Platz für alle. */
  anheben: Anhebung | null;
  /** Wer vorher dran wäre (Warteliste) – Hinweis, wenn jemand übersprungen wird. */
  vorher: string[];
  /** Die gespeicherte Auswahl gibt es nicht mehr – der Betrag ist dann nicht verlässlich. */
  auswahlFehlt: boolean;
}

/** Plätze und Warteliste, wie die Liste sie zeigt. */
export interface NachrueckLage {
  belegt: number;
  max: number | null;
  wartende: { personId: number; name: string }[];
  /** Die Lage nach der Grenze des Teams (G3) – ohne sie zählen die Plätze. */
  grenze?: GrenzLage;
}

export const nachrueckPlan = (
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  personId: number,
  plaetze: NachrueckLage,
  heute: string,
): NachrueckPlan => nachrueckPlanFuer(e, x, [personId], plaetze, heute);

/** Wer aus dieser Anmeldung wartet – wer die Zahlung der Anmeldung trägt, zuerst, sonst nach Warteplatz. */
export const wartendeVon = (x: ListenAnmeldung) =>
  x.personen
    .filter((y) => y.status === 'wartet')
    .sort(
      (a, b) =>
        Number(b.personId === x.zahlungBei) - Number(a.personId === x.zahlungBei) ||
        (a.warteplatz ?? 999) - (b.warteplatz ?? 999),
    );

/**
 * **„Alle nachrücken lassen“** (Alwin, 30.12.2026) – alle Wartenden einer Anmeldung auf einmal. Die Beträge sind dieselben
 * wie nacheinander: Wartet auch, wer die Zahlung der Anmeldung trägt, steht dort **eine** Zahlung für alle (wie bei einer
 * Anmeldung, die gleich Plätze bekam); hat diese Person schon einen Platz, bekommt jede Nachgerückte ihre eigene.
 */
export const familiePlan = (
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  plaetze: NachrueckLage,
  heute: string,
): NachrueckPlan =>
  nachrueckPlanFuer(
    e,
    x,
    wartendeVon(x).map((y) => y.personId),
    plaetze,
    heute,
  );

function nachrueckPlanFuer(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  /** In dieser Reihenfolge; trägt eine die Zahlung der Anmeldung, steht sie vorn (`wartendeVon`). */
  ids: number[],
  plaetze: NachrueckLage,
  heute: string,
): NachrueckPlan {
  const wer = ids.map((id) => {
    const p = x.personen.find((y) => y.personId === id);
    if (!p || p.status !== 'wartet') throw new Error('Diese Person wartet nicht.');
    return p;
  });
  if (!wer.length) throw new Error('Aus dieser Anmeldung wartet niemand.');
  const letzte = Math.max(...ids.map((id) => plaetze.wartende.findIndex((w) => w.personId === id)));
  const lage = lageNach({ ...plaetze, wartend: plaetze.wartende.length });
  // Hat jemand aus dieser Anmeldung schon einen Platz, kommt keine Anmeldung dazu.
  const dazu: Dazu = {
    personen: ids.length,
    anmeldungen: x.personen.some((y) => y.status === 'aktiv') ? 0 : 1,
  };
  const basis = {
    lage,
    dazu,
    anheben: noetigeAnhebung(lage, dazu),
    vorher: plaetze.wartende
      .slice(0, Math.max(0, letzte))
      .filter((w) => !ids.includes(w.personId))
      .map((w) => w.name),
  };
  const fertig = (
    zahlungen: (NachrueckZahlung | null)[],
    zahlungTeilweise: NachrueckZahlung[],
    auswahlFehlt: boolean,
  ): NachrueckPlan => {
    const [erste, ...weitere] = wer.map((p, i) => ({
      personId: p.personId,
      name: ganz(p),
      zahlung: zahlungen[i] ?? null,
    }));
    return { ...basis, ...erste, weitere, zahlungTeilweise, auswahlFehlt };
  };
  if (!kannEtwasKosten(e.preis)) return fertig([], [], false);

  if (x.zahlungBei === ids[0]) {
    // Sie trägt die Zahlung der Anmeldung: neu gerechnet, ohne den Anteil derer, die eine eigene Zahlung haben – nach den
    // Regeln, nicht nach deren Betrag (der kann von Hand gesenkt sein).
    const eigene = new Set(x.zahlungen.map((z) => z.personId).filter((id) => id !== ids[0]));
    const anteil = soll(
      e,
      x,
      x.personen,
      (y) => y.status === 'aktiv' && eigene.has(y.personId),
      heute,
    ).cent;
    const vorher = x.zahlungen.find((z) => z.personId === ids[0])?.betragCent ?? 0;
    const zahlungFuer = (anzahl: number) => {
      const mit = new Set(ids.slice(0, anzahl));
      const s = soll(e, x, x.personen, (y) => y.status === 'aktiv' || mit.has(y.personId), heute);
      const betragCent = Math.max(0, s.cent - anteil);
      const zahlung: NachrueckZahlung = {
        art: 'anmeldung',
        beginntOffen: vorher === 0,
        personId: ids[0],
        betragCent,
        aufschluesselung: [
          aufschluesselungText(s.preis),
          ...(betragCent !== s.cent ? [`Davon hier: ${euroText(betragCent)}`] : []),
          ...x.personen
            .filter((y) => y.status === 'wartet' && !mit.has(y.personId))
            .map((y) => wartelistenZeile(ganz(y))),
          ...wer.slice(0, anzahl).map((p) => `${ganz(p)}: nachgerückt am ${tagPunkt(heute)}`),
          ...anmeldetagBehalten(x.zahlungen.find((z) => z.personId === ids[0])?.aufschluesselung),
        ].join('\n'),
      };
      return { zahlung, auswahlFehlt: s.auswahlFehlt };
    };
    const alle = zahlungFuer(ids.length);
    return fertig(
      [alle.zahlung],
      ids.slice(1).map((_, i) => zahlungFuer(i + 1).zahlung),
      alle.auswahlFehlt,
    );
  }

  // Jede bekommt ihre eigene – gerechnet, als wären die vor ihr schon dabei (Geschwisterrabatt).
  let personen = x.personen;
  let auswahlFehlt = false;
  const zahlungen = wer.map((p): NachrueckZahlung => {
    const z = eigeneZahlung(e, x, personen, p, nachrueckKopf(heute), heute);
    personen = personen.map((y) => (y === p ? { ...p, status: 'aktiv' as const } : y));
    auswahlFehlt ||= z.auswahlFehlt;
    return { art: 'eigene', beginntOffen: true, personId: p.personId, ...z.zahlung };
  });
  return fertig(zahlungen, [], auswahlFehlt);
}

/**
 * **Eine eigene Zahlung** (Alwin, 19.10.2026: „als ob ein Kind neu angemeldet wurde“) – um so viel wird die Anmeldung
 * nach den Regeln durch diese Person teurer: Soll mit ihr minus Soll ohne sie (Geschwisterrabatt eingerechnet). Die EINE
 * Stelle für Nachrücken (A7-3), Person dazu (A7-4b), Zurückholen (A7-4c) und späteres Bestätigen (H3); die Kopfzeile sagt
 * Liste und Nachprüfung, dass sie zusätzlich gilt (`istEigeneZahlung`).
 */
export function eigeneZahlung<P extends { vor: string; geburtstag: string | null; status: string }>(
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
        eigenerBetragZeile(neu.vor, betragCent),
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
 * **Antworten aus dem Verlauf, wie ChurchTools sie beim Schreiben braucht** – dort stehen sie als Text, eine Auswahl
 * schreibt man als Options-Nummer. `verloren`: Antworten, die es in ChurchTools nicht mehr gibt.
 */
export function werteZumSchreiben(
  werte: Readonly<Record<number, string>>,
  gruppenfelder: ReadonlyMap<number, CtGruppenfeld>,
): { felder: Record<number, string | string[]>; verloren: string[] } {
  const felder: Record<number, string | string[]> = {};
  const verloren: string[] = [];
  for (const [id, wert] of Object.entries(werte)) {
    const nummer = Number(id);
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
  return { felder, verloren };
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
  const { felder, verloren } = werteZumSchreiben(
    Object.fromEntries(Object.entries(b.werte).filter(([id]) => !weg.has(Number(id)))),
    gruppenfelder,
  );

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
        ...anmeldetagBehalten(
          f.aufschluesselung === undefined ? null : b.werte[f.aufschluesselung],
        ),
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
  /** Alle, die gehen (H3: „Alle ablehnen“) – wer die Zahlung trägt, zuletzt. Sonst nur diese eine Person. */
  personen: { personId: number; name: string }[];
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
        /** Was vorher bei beiden stand, wenn zwei Zahlungen zusammenkommen (`stand`). */
        vorherCent: number | null;
        rueckzahlungCent: number;
        /**
         * **Das Team hatte den Betrag von Hand geändert** (Alwin, 30.12.2026: „beim Absagen fragen“): um so viel weniger
         * (negativ: mehr) als nach den Regeln, und was bei jeder Antwort gilt. Fehlt, wenn es nichts zu fragen gibt.
         */
        nachlass?: { cent: number; bleibt: boolean; behaltenCent: number; ohneCent: number };
        /**
         * Der neue Stand von „bezahlt“ – fehlt, wenn er bleibt, wie er ist. Zwei Fälle:
         * - **Wer die Zahlung der Anmeldung übernimmt, hatte schon eine eigene.** Es gibt je Person nur einen Platz dafür:
         *   Beide werden eine. Ohne das ging die eigene samt „bezahlt“ verloren (30.12.2026).
         * - Ein Nachlass entfällt, und bezahlt ist erst der kleinere Betrag: Dann ist sie wieder offen.
         */
        stand?: {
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

/** Was mit einem Betrag von Hand passiert, wenn jemand absagt. */
export type NachlassWahl = 'behalten' | 'ohne';

const gezahltCent = (z: Zahlung | undefined) => (z?.bezahlt ? (z.betragCent ?? 0) : 0);

export function absagePlan(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  /** Wer absagt – oder die Angefragten, die zusammen abgelehnt werden (H3). */
  wer: number | readonly number[],
  heute: string,
  wahl: NachlassWahl = 'behalten',
): AbsagePlan {
  const ids = typeof wer === 'number' ? [wer] : wer;
  const weg = x.personen
    .filter((y) => ids.includes(y.personId))
    .sort((a, b) => Number(a.personId === x.zahlungBei) - Number(b.personId === x.zahlungBei));
  if (!weg.length || weg.length !== ids.length)
    throw new Error('Diese Person gehört nicht zur Anmeldung.');
  const personId = weg[0].personId;
  const name = aufzaehlung(weg.map(ganz));
  const rest = x.personen.filter((y) => !weg.includes(y));
  const zahltGeht = weg.some((y) => y.personId === x.zahlungBei);
  // H3: Bezahlt wird für die Bestätigten; ist (danach) niemand bestätigt, gilt der Betrag für die Angefragten.
  const zaehlt = zaehltImBetrag(x.personen);
  const zaehltDanach = zaehltImBetrag(rest);
  const hauptZahlung = x.zahlungen.find(
    (z) => z.wofuer === 'anmeldung' && z.personId === x.zahlungBei,
  );
  const eigene = x.zahlungen.find((z) => z.personId === personId && z !== hauptZahlung);
  const bezahltWeg =
    (eigene?.bezahlt ? (eigene.betragCent ?? 0) : 0) +
    (zahltGeht && rest.length === 0 && hauptZahlung?.bezahlt ? (hauptZahlung.betragCent ?? 0) : 0);
  const basis = {
    personId,
    name,
    personen: weg.map((y) => ({ personId: y.personId, name: ganz(y) })),
    hatPlatz: weg.some((y) => y.status === 'aktiv'),
    letzte: rest.length === 0,
  };
  if (rest.length === 0)
    return { ...basis, uebergabeAn: null, haupt: null, rueckzahlungOhneRestCent: bezahltWeg };

  // Übergabe an jemanden ohne eigene Zahlung (sonst würde sie überschrieben), am liebsten an jemanden, für den sie gilt.
  const ohneEigene = rest.filter((y) => !x.zahlungen.some((z) => z.personId === y.personId));
  const uebergabeAn = zahltGeht
    ? ([...ohneEigene, ...rest].find(zaehltDanach) ?? ohneEigene[0] ?? rest[0]).personId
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
  let nachlass: NonNullable<AbsagePlan['haupt']>['nachlass'];
  // Bleibt in der Zahlung ein Betrag von Hand stehen, steht hier der nach den Regeln – für die Aufschlüsselung.
  let regelCent: number | null = null;
  // Um wie viel weniger das Team dort eingetragen hat (`nachlassVonHand`), 0 = nach den Regeln.
  let handCent = 0;
  const gerechnet = kostet && weg.some(zaehlt);
  if (gerechnet) {
    const s = soll(e, x, rest, zaehltDanach, heute);
    // Eigene Zahlungen zählen mit dem Betrag nach den Regeln: Ein Nachlass dort darf nicht bei der Zahlung der
    // Anmeldung wieder dazukommen (30.12.2026).
    const eigeneRest = x.zahlungen
      .filter((z) => z !== hauptZahlung && z.personId !== personId && z.personId !== halter)
      .reduce((summe, z) => summe + (z.betragCent ?? 0) + (nachlassVonHand(z) ?? 0), 0);
    const nachRegeln = Math.max(0, s.cent - eigeneRest);
    // Kommen zwei Zahlungen zusammen, galt der Betrag von Hand bei der Zahlung der Anmeldung nur noch der Absagenden und
    // geht mit ihr; der bei der eigenen Zahlung bleibt ohne Frage – wie bei allen anderen eigenen Zahlungen.
    handCent = nachlassVonHand(eigeneHalter ?? hauptZahlung) ?? 0;
    const behaltenCent = Math.max(0, nachRegeln - handCent);
    if (!eigeneHalter && handCent !== 0 && nachRegeln > 0)
      nachlass = {
        cent: handCent,
        bleibt: wahl === 'behalten',
        behaltenCent,
        ohneCent: nachRegeln,
      };
    const bleibt = handCent !== 0 && nachRegeln > 0 && (nachlass?.bleibt ?? true);
    neu = bleibt ? behaltenCent : nachRegeln;
    if (bleibt) regelCent = nachRegeln;
  }
  const gezahlt = gezahltCent(hauptZahlung) + gezahltCent(eigeneHalter);
  const rueck = Math.max(0, gezahlt - neu) + gezahltCent(eigene);
  const bezahlt = gezahlt > 0 && gezahlt >= neu;
  // „Bezahlt“ ändert sich, wenn zwei Zahlungen eine werden oder ohne Nachlass mehr zu zahlen ist als bezahlt wurde.
  const neuerStand = !!eigeneHalter || (!!nachlass && hauptZahlung.bezahlt && gezahlt < neu);
  const teilbezahltCent = neuerStand && !bezahlt ? gezahlt : 0;
  const quelle = eigeneHalter?.bezahlt ? eigeneHalter : hauptZahlung;
  const geaendert = neu !== (vorherCent ?? 0);
  // Ohne gemeldeten Betrag bleibt alles, wie es ist – sonst stünde dort plötzlich „0,00 €“.
  if (!geaendert && rueck === 0 && uebergabeAn === null && vorherCent === null)
    return { ...basis, uebergabeAn, haupt: null, rueckzahlungOhneRestCent: 0 };
  // Die alte Zeile „von Hand“ gilt nach dem Rechnen nicht mehr; bleibt der Nachlass, kommt unten eine neue dazu.
  // Ebenso „angefragt – Betrag folgt“ für alle, die gehen oder jetzt im Betrag stecken.
  const nichtMehrOffen = [...weg, ...rest.filter(zaehltDanach)].map(ganz);
  const bisher = (z: Zahlung) => {
    const text = ohneAngefragtZeilen(z.aufschluesselung, nichtMehrOffen);
    return gerechnet ? aufschluesselungOhneHand(text) : text;
  };
  const aufschluesselung = [
    // Nie mit „Nachgerückt am …“ beginnen: Das wäre wieder eine eigene Zahlung (`istEigeneZahlung`).
    ...(bisher(hauptZahlung)
      ? [bisher(hauptZahlung)]
      : eigeneHalter
        ? ['Zahlung der Anmeldung']
        : []),
    ...(eigeneHalter && bisher(eigeneHalter) ? [bisher(eigeneHalter)] : []),
    absageZeile(name, heute, {
      neuCent: regelCent ?? (geaendert ? neu : null),
      nachlass: nachlass ?? (regelCent === null ? null : { cent: handCent, bleibt: true }),
      rueckzahlungCent: rueck,
      teilbezahlt: teilbezahltCent
        ? { gezahltCent: teilbezahltCent, offenCent: neu - teilbezahltCent }
        : null,
    }),
  ].join('\n');
  return {
    ...basis,
    uebergabeAn,
    rueckzahlungOhneRestCent: 0,
    haupt: {
      personId: halter,
      betragCent: neu,
      vorherCent,
      rueckzahlungCent: rueck,
      ...(nachlass ? { nachlass } : {}),
      ...(neuerStand
        ? {
            stand: {
              bezahlt,
              bezahltAm: bezahlt ? quelle.bezahltAm : null,
              zahlart: bezahlt ? quelle.zahlart : null,
              teilbezahltCent,
            },
          }
        : {}),
      aufschluesselung:
        regelCent === null
          ? aufschluesselung
          : aufschluesselungMitHand(aufschluesselung, neu, heute),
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
    /** Nur `nachgerueckt`: wer mit ihr zusammen nachgerückt ist – eine Mail für alle, `betragCent` ist die Summe. */
    weitere?: { vor: string }[];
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
  const alle = [a.person, ...(a.weitere ?? [])].map((p) => p.vor);
  const du = e.wer === 'einzeln' && alle.length === 1;
  const anrede = du ? a.person.vor : a.x.wer;
  const zahlen = zahlungsZeilen(b, {
    betragCent: a.betragCent,
    nachname: a.person.nach,
    heute: a.heute,
    du,
  });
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
    const namen = aufzaehlung(alle);
    const mehrere = alle.length > 1;
    return {
      an: a.x.email,
      betreff: `${a.veranstaltung}: ${du ? 'Du hast' : mehrere ? `${namen} haben` : `${namen} hat`} einen Platz`,
      text: [
        `Hallo ${anrede},`,
        '',
        du
          ? `gute Nachricht: Für dich ist ein Platz frei geworden – du bist jetzt bei „${a.veranstaltung}“ dabei.`
          : mehrere
            ? `gute Nachricht: Für ${namen} sind Plätze frei geworden – sie sind jetzt bei „${a.veranstaltung}“ dabei.`
            : `gute Nachricht: Für ${namen} ist ein Platz frei geworden – ${namen} ist jetzt bei „${a.veranstaltung}“ dabei.`,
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

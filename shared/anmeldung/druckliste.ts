/**
 * **Drucklisten** (A8, Entwurf `a8-druckliste-v1`, abgenommen 23.10.2026) – was auf dem Blatt steht, ohne Oberfläche
 * und ohne PDF. Die Erweiterung zeigt daraus die Vorschau, `ui/teilen/listenPdf.ts` druckt dieselbe Tabelle – beide aus
 * EINER Rechnung.
 *
 * Nur das Nötige auf dem Blatt (Bauplan A8): Name, dazu die gewählten Spalten. Die Antworten kommen über
 * `antwortText` – dieselbe Regel wie im Fenster einer Anmeldung.
 */
import { tagPunkt } from '../ct/datum';
import { ctAblage, nurText, type Feld, type OeffentlicheEinstellungen } from './formular';
import {
  antwortRoh,
  antwortText,
  listenZahlen,
  mehrfachAntworten,
  type ListenAnmeldung,
  type ListenPerson,
  type Werte,
} from './liste';
import { adresseText } from './adresse';
import { eigeneNummer, nummernVon } from './eigeneFelder';
import { ueberschrift } from './bedingungen';
import { anredeVonPerson } from './anrede';
import { euroText, kannEtwasKosten } from './preis';
import { zahlungTitel } from './zahlung';
import { EINVERSTANDEN_ZEILE } from './senden';

/**
 * Eine Zeile der Tabelle – oder eine Zwischenüberschrift (z. B. „Warteliste“). `tage`: je Zelle der Tag, wie er gespeichert
 * ist (`tagRoh`), für die Excel-Datei; fehlt, wo keine Spalte einen Tag zeigt.
 */
export type DruckZeile = { zellen: string[]; tage?: (string | null)[] } | { abschnitt: string };

export interface DruckTabelle {
  /** Über der Tabelle, fett – z. B. die Zahlen für die Küche. */
  oben?: string;
  kopf: string[];
  /**
   * Je Spalte ihr Schlüssel im Katalog, leer = nur Text – daran erkennt die Excel-Datei Zahlen und Beträge
   * (`excelListe.ts`). Ohne: alles Text.
   */
  schluessel?: string[];
  zeilen: DruckZeile[];
  /** Unter der Tabelle, z. B. „8 mit Platz · 2 auf der Warteliste“. */
  summe: string;
  /** Unter der Tabelle, wenn gezählt wird (`antwortZaehlung`): je Auswahl-Spalte, wie oft jede Antwort vorkommt. */
  zaehlung?: Zaehlung[];
}

/** Die Zählung einer Auswahl-Spalte: „T-Shirt-Größe“ → „M: 3“, „L: 2“ (häufigste zuerst) – fertig zum Drucken. */
export interface Zaehlung {
  titel: string;
  zahlen: string[];
}

export type DruckSortierung = 'nachname' | 'alter' | 'anmeldung';

/** Was die Veranstaltung sich für die Teilnehmerliste merkt (Alwin, 23.10.2026: „Wahl merken“). */
export interface DruckWahl {
  spalten: string[];
  sortierung: DruckSortierung;
}

export const DRUCK_STANDARD: DruckWahl = { spalten: ['alter', 'kontakt'], sortierung: 'nachname' };

export interface DruckSpalte {
  schluessel: string;
  titel: string;
}

/** Spalten aus der Person selbst bzw. aus den Systemfeldern – dahinter folgen die Fragen des Formulars. */
const FEST: DruckSpalte[] = [
  { schluessel: 'alter', titel: 'Alter' },
  { schluessel: 'geburtstag', titel: 'Geburtsdatum' },
  { schluessel: 'kontakt', titel: 'Angemeldet von' },
  { schluessel: 'nr', titel: 'Anmelde-Nr.' },
];

/** Der Schlüssel einer Frage als Spalte – gemeinsam für Druckliste und Tabelle (U2-1). */
export const frageSchluessel = (f: Pick<Feld, 'id'>) => `frage:${f.id}`;

/**
 * Fragen mit eigener Spalte in ChurchTools, die das Formular auch stellt – der **eine** Spaltenkatalog der Fragen für
 * Druckliste und Tabelle (U2-1). Dazu Adresse (F4b) und Anrede (E77): Sie stehen an der Person, sind aber Fragen des
 * Formulars.
 */
export function fragen(e: OeffentlicheEinstellungen): Feld[] {
  return [...e.formular.person, ...e.formular.anmeldung].filter(
    (f) =>
      f.zustand !== 'aus' &&
      !nurText(f.typ) &&
      (ctAblage(f).ort === 'gruppenfeld' || f.typ === 'adresse' || f.typ === 'anrede'),
  );
}

/**
 * **Die Fragen der Listen** – die des Formulars (`fragen`) und dahinter die eigenen Felder der Gemeinde (H2,
 * `eigeneFelder.ts`). Nur für Tabelle, Filter und Druckliste: Mails und Nachweise kennen nur das Formular.
 */
export function listenFragen(e: OeffentlicheEinstellungen): Feld[] {
  return [...fragen(e), ...(e.eigeneFelder ?? [])];
}

const fragtGeburtstag = (e: OeffentlicheEinstellungen) =>
  e.formular.person.some((f) => f.id === 'birth' && f.zustand !== 'aus');

/**
 * **Welche Spalten es gibt** – Alter und Geburtsdatum nur, wenn das Formular nach dem Geburtsdatum fragt, dann
 * „Angemeldet von“, Anmelde-Nr. und jede Frage des Formulars (Telefon, Allergien, Fotos …).
 */
export function teilnehmerSpalten(e: OeffentlicheEinstellungen): DruckSpalte[] {
  const mitGeburt = fragtGeburtstag(e);
  return [
    ...FEST.filter((s) => mitGeburt || (s.schluessel !== 'alter' && s.schluessel !== 'geburtstag')),
    ...listenFragen(e).map((f) => ({ schluessel: frageSchluessel(f), titel: ueberschrift(f) })),
  ];
}

/**
 * **Gemerkte Spalten bereinigen** – was es nicht mehr gibt (Frage gelöscht, Geburtsdatum nicht mehr gefragt), fällt
 * weg. Die eine Regel für Druckliste und Tabelle (U2-3).
 */
export function nurVorhandene(spalten: string[], katalog: { schluessel: string }[]): string[] {
  const da = new Set(katalog.map((s) => s.schluessel));
  return spalten.filter((s) => da.has(s));
}

/** Die gemerkte Wahl, bereinigt (`nurVorhandene`). */
export function druckWahlFuer(e: OeffentlicheEinstellungen): DruckWahl {
  const w = e.druck ?? DRUCK_STANDARD;
  return { spalten: nurVorhandene(w.spalten, teilnehmerSpalten(e)), sortierung: w.sortierung };
}

const nameVon = (p: ListenPerson) => (p.nach ? `${p.nach}, ${p.vor}` : p.vor);

/** Was in einer Spalte der Teilnehmerliste steht – auch die Zelle der Tabelle „je Person“ (U2-2). */
export function teilnehmerZelle(
  e: OeffentlicheEinstellungen,
  s: string,
  x: ListenAnmeldung,
  p: ListenPerson,
): string {
  if (s === 'alter') return p.alter === null ? '' : String(p.alter);
  if (s === 'geburtstag') return p.geburtstag ? tagPunkt(p.geburtstag) : '';
  if (s === 'kontakt') return x.wer;
  if (s === 'nr') return x.nr ?? '';
  const f = listenFragen(e).find((y) => frageSchluessel(y) === s);
  if (!f) return '';
  return frageAntwort(e, f, x, p) ?? '';
}

/**
 * **Die Antwort auf eine Frage** – Fragen der Person aus ihren Werten, was es einmal je Anmeldung gibt (Telefon,
 * Erziehungsberechtigte …) aus der Anmeldung; so steht es bei jeder Person der Anmeldung. Ohne Person (Tabelle je
 * Anmeldung, U2-1) gibt es nur die Fragen der Anmeldung.
 */
export function frageAntwort(
  e: OeffentlicheEinstellungen,
  f: Feld,
  x: ListenAnmeldung,
  p: ListenPerson | null,
): string | null {
  return frageLesen(e, f, x, p, antwortText);
}

/**
 * **Die Antwort, wie sie in ChurchTools steht** (`antwortRoh`: die freie Antwort als ihre Beschriftung) – für die Filter
 * der Tabelle (R2): Gefiltert wird nach den Antworten des Formulars, nicht nach dem frei eingetippten Text. Dieselbe
 * Regel „wessen Werte“ wie `frageAntwort`.
 */
export function frageAntwortRoh(
  e: OeffentlicheEinstellungen,
  f: Feld,
  x: ListenAnmeldung,
  p: ListenPerson | null,
): string | null {
  return frageLesen(e, f, x, p, antwortRoh);
}

function frageLesen(
  e: OeffentlicheEinstellungen,
  f: Feld,
  x: ListenAnmeldung,
  p: ListenPerson | null,
  lesen: typeof antwortText,
): string | null {
  // F4b: Die Adresse steht an der Person – mit Person ihre, je Anmeldung die der ersten (alle bekamen dieselbe).
  if (f.typ === 'adresse')
    return e.formular.person.includes(f) && !p
      ? null
      : adresseText((p ?? x.personen[0])?.adresse ?? undefined) || null;
  // E77: Die Anrede gibt es nur je Person – aus dem Profil, in den Worten des Felds, sonst keine Antwort.
  if (f.typ === 'anrede') return p ? anredeVonPerson(p, f) : null;
  return frageWert(e, f, x, p, lesen);
}

/**
 * **Wessen Werte eine Frage liest** – Fragen der Person aus ihren Werten, Fragen der Anmeldung aus der Anmeldung; ohne
 * Person keine Frage je Person. Die EINE Regel für Antwort, Rohwert und Liste mit Zeilen (F6c: `listeVon`,
 * `listenSummeVon`) – auch für die eigenen Felder der Gemeinde (H2).
 */
export function frageWert<T>(
  e: OeffentlicheEinstellungen,
  f: Feld,
  x: ListenAnmeldung,
  p: ListenPerson | null,
  lesen: (f: Feld, werte: Werte, ctFelder: OeffentlicheEinstellungen['ctFelder']) => T | null,
): T | null {
  if (eigeneNummer(f) !== null) {
    // Ein eigenes Feld steht je Person; ohne Person nur, wenn die Anmeldung genau eine hat („Eine Person“).
    const q = p ?? (x.personen.length === 1 ? x.personen[0] : null);
    return q && lesen(f, q.werte, nummernVon([f]));
  }
  const jePerson = e.formular.person.includes(f);
  if (jePerson && !p) return null;
  return lesen(f, jePerson && p ? p.werte : x.einmal, e.ctFelder);
}

/** **Der Tag hinter einer Zelle**, wie er gespeichert ist (`YYYY-MM-DD`) – `null`, wenn die Spalte keinen Tag zeigt. */
export function tagRoh(
  e: OeffentlicheEinstellungen,
  s: string,
  x: ListenAnmeldung,
  p: ListenPerson | null,
): string | null {
  const f = listenFragen(e).find((y) => frageSchluessel(y) === s);
  const roh =
    s === 'geburtstag'
      ? p?.geburtstag
      : s === 'am'
        ? x.angemeldetAm
        : f?.typ === 'date'
          ? frageAntwortRoh(e, f, x, p)
          : null;
  return /^\d{4}-\d{2}-\d{2}/.exec(roh ?? '')?.[0] ?? null;
}

/** Steht in der Summe, wenn die Warteliste fehlt – die Excel-Datei sagt es anders (`excelListe.ts`). */
export const NICHT_GEDRUCKT = '(nicht gedruckt)';

const deutsch = new Intl.Collator('de', { sensitivity: 'base' });
const vergleich = (x: string, y: string) => deutsch.compare(x, y);

type Eintrag = { x: ListenAnmeldung; p: ListenPerson; i: number };

/** Nach Nachname, dann Vorname – mit deutschen Umlauten. */
const nachName = (u: Eintrag, w: Eintrag) =>
  vergleich(u.p.nach, w.p.nach) || vergleich(u.p.vor, w.p.vor);

/**
 * **Eine Zeile je Person** – gemeinsam für Teilnehmer, Küche und Abholliste. Ohne `mitWarteliste` nur, wer einen Platz
 * hat; mit stehen die Wartenden in einem eigenen Abschnitt darunter, nach ihrem Platz auf der Warteliste. `nur` lässt
 * Personen weg (Küche: nur wer einen Hinweis hat); die Zahlen der Summe zählen trotzdem alle.
 */
function personenZeilen(
  liste: ListenAnmeldung[],
  mitWarteliste: boolean,
  reihe: (u: Eintrag, w: Eintrag) => number,
  zellen: (x: ListenAnmeldung, p: ListenPerson) => string[],
  nur: (x: ListenAnmeldung, p: ListenPerson) => boolean = () => true,
  tage: (x: ListenAnmeldung, p: ListenPerson) => (string | null)[] = () => [],
): { zeilen: DruckZeile[]; mitPlatz: number; wartend: number; summe: string } {
  // Reihenfolge der Liste = Reihenfolge der Anmeldungen.
  const alle = liste.flatMap((x, i) => x.personen.map((p) => ({ x, p, i })));
  const mitPlatz = alle.filter((y) => y.p.status === 'aktiv');
  const wartend = alle
    .filter((y) => y.p.status === 'wartet')
    .sort((u, w) => (u.p.warteplatz ?? 999) - (w.p.warteplatz ?? 999));
  const zeile = (y: Eintrag) => {
    const t = tage(y.x, y.p);
    return { zellen: zellen(y.x, y.p), ...(t.some(Boolean) ? { tage: t } : {}) };
  };
  const zeilen: DruckZeile[] = [...mitPlatz]
    .sort(reihe)
    .filter((y) => nur(y.x, y.p))
    .map(zeile);
  const gedruckteWartende = wartend.filter((y) => nur(y.x, y.p));
  if (mitWarteliste && gedruckteWartende.length > 0) {
    zeilen.push({ abschnitt: 'Warteliste' });
    for (const y of gedruckteWartende) {
      const z = zeile(y);
      if (y.p.warteplatz) z.zellen[0] = `${y.p.warteplatz}. ${z.zellen[0]}`;
      zeilen.push(z);
    }
  }
  const teile = [`${mitPlatz.length} mit Platz`];
  if (wartend.length > 0)
    teile.push(
      mitWarteliste
        ? `${wartend.length} auf der Warteliste`
        : `${wartend.length} auf der Warteliste ${NICHT_GEDRUCKT}`,
    );
  return {
    zeilen,
    mitPlatz: mitPlatz.length,
    wartend: wartend.length,
    summe: teile.join(' · '),
  };
}

/** **Die Teilnehmerliste** – eine Zeile je Person, Spalten und Sortierung nach Wahl. */
export function teilnehmerTabelle(
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  wahl: DruckWahl,
  mitWarteliste: boolean,
  zaehlen = false,
): DruckTabelle {
  const spalten = teilnehmerSpalten(e).filter((s) => wahl.spalten.includes(s.schluessel));
  const reihe = (u: Eintrag, w: Eintrag) => {
    if (wahl.sortierung === 'alter') {
      const d = (u.p.alter ?? 999) - (w.p.alter ?? 999);
      if (d) return d;
    } else if (wahl.sortierung === 'anmeldung') return u.i - w.i;
    return nachName(u, w);
  };
  const { zeilen, summe } = personenZeilen(
    liste,
    mitWarteliste,
    reihe,
    (x, p) => [nameVon(p), ...spalten.map((s) => teilnehmerZelle(e, s.schluessel, x, p))],
    undefined,
    (x, p) => [null, ...spalten.map((s) => tagRoh(e, s.schluessel, x, p))],
  );
  return {
    kopf: ['Name', ...spalten.map((s) => s.titel)],
    schluessel: ['', ...spalten.map((s) => s.schluessel)],
    zeilen,
    summe,
    ...(zaehlen ? { zaehlung: antwortZaehlung(e, liste, wahl.spalten, mitWarteliste) } : {}),
  };
}

const OHNE_ANGABE = 'ohne Angabe';

/** Fragetypen mit festen Antworten – nur bei ihnen ergibt „Unten zählen“ einen Sinn (Freitext hat so viele Antworten wie Leute). */
const ZAEHLBAR = new Set<Feld['typ']>(['radio', 'select', 'multi', 'check', 'janein']);

/** Welche der Spalten Auswahl-Fragen sind, die sich zählen lassen – in der Reihenfolge der Spalten. */
export function zaehlbareFragen(e: OeffentlicheEinstellungen, spalten: string[]): Feld[] {
  return spalten.flatMap((k) => {
    const f = listenFragen(e).find((y) => frageSchluessel(y) === k);
    return f && ZAEHLBAR.has(f.typ) ? [f] : [];
  });
}

/**
 * **Unten zählen** (Paket D, Fund 7) – je gewählter Auswahl-Spalte, wie oft jede Antwort unter den gedruckten Personen
 * vorkommt, die häufigste zuerst; wer nichts angegeben hat, steht als „ohne Angabe“ dabei (außer beim Ankreuzen: dort
 * heißt nicht angekreuzt nicht „fehlt“). Die EINE Rechnung für Vorschau und PDF – beide lesen `DruckTabelle.zaehlung`.
 * Gezählt wird die Antwort, wie sie in ChurchTools steht (`frageAntwortRoh`): eine freie Antwort zählt als ihre
 * Beschriftung, nicht als jeder eingetippte Text.
 */
export function antwortZaehlung(
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  spalten: string[],
  mitWarteliste: boolean,
): Zaehlung[] {
  const dabei = liste.flatMap((x) =>
    x.personen
      .filter((p) => p.status === 'aktiv' || (mitWarteliste && p.status === 'wartet'))
      .map((p) => ({ x, p })),
  );
  return zaehlbareFragen(e, spalten)
    .map((f) => {
      const zaehler = new Map<string, number>();
      const plus = (a: string) => zaehler.set(a, (zaehler.get(a) ?? 0) + 1);
      for (const { x, p } of dabei) {
        const roh = frageAntwortRoh(e, f, x, p);
        if (!roh) {
          if (f.typ !== 'check') plus(OHNE_ANGABE);
        } else if (f.typ === 'check') plus('Angekreuzt');
        else if (f.typ === 'multi') {
          const teile = mehrfachAntworten(f, roh);
          for (const a of teile.length > 0 ? teile : [roh]) plus(a);
        } else plus(roh);
      }
      const zahlen = [...zaehler]
        // „ohne Angabe“ steht immer zuletzt, sonst die häufigste Antwort zuerst, bei Gleichstand nach Alphabet.
        .sort(
          ([a, n], [b, m]) =>
            Number(a === OHNE_ANGABE) - Number(b === OHNE_ANGABE) || m - n || vergleich(a, b),
        )
        .map(([a, n]) => `${a}: ${n}`);
      return { titel: ueberschrift(f), zahlen };
    })
    .filter((z) => z.zahlen.length > 0);
}

// ── Weitere Listen (A8-2) ─────────────────────────────────────────────────────────────────────

export type ListenArt = 'teilnehmer' | 'kueche' | 'zimmer' | 'abhol' | 'zahlungen';

/** Ein eingeschaltetes Feld des Formulars mit fester Bedeutung (Baustein). */
const baustein = (e: OeffentlicheEinstellungen, id: string): Feld | undefined =>
  [...e.formular.person, ...e.formular.anmeldung].find((f) => f.id === id && f.zustand !== 'aus');

export interface ListenAngebot {
  art: ListenArt;
  titel: string;
  /** Passt zum Formular – steht vorn; sonst hinter „＋ weitere“. */
  passt: boolean;
  /** Was fehlt, wenn sie nicht passt – steht im Fenster. */
  hinweis: string | null;
}

/**
 * **Welche Listen es gibt** (Alwin, 23.10.2026): Teilnehmer immer; Küche bei „Allergien & Essen“; Zimmer bei Auswahl im
 * Preis (Titel = Name der Auswahl); Abholliste bei „Erziehungsberechtigte“; Zahlungen, wenn es etwas kostet (A8-3). Jede Liste geht immer – ohne passende Frage
 * bleibt die Spalte leer zum Ausfüllen von Hand.
 */
export function listenAngebot(e: OeffentlicheEinstellungen): ListenAngebot[] {
  const g = e.preis.grundpreis;
  const zimmer = g.art === 'auswahl';
  return [
    { art: 'teilnehmer', titel: 'Teilnehmer', passt: true, hinweis: null },
    {
      art: 'kueche',
      titel: 'Küche & Allergien',
      passt: !!baustein(e, 'allergy'),
      hinweis:
        'Im Formular gibt es keine Frage zu Allergien – die Spalte „Hinweis“ bleibt leer zum Eintragen von Hand.',
    },
    {
      art: 'zimmer',
      titel: (zimmer && g.auswahlName.trim()) || 'Zimmer',
      passt: zimmer,
      hinweis:
        'Im Preis gibt es keine Auswahl – die Spalte „Zimmer“ bleibt leer zum Eintragen von Hand.',
    },
    {
      art: 'abhol',
      titel: 'Abholliste',
      passt: !!baustein(e, 'eltern'),
      hinweis:
        'Im Formular gibt es keine Erziehungsberechtigten – statt ihrer steht da, wer angemeldet hat.',
    },
    {
      art: 'zahlungen',
      titel: 'Zahlungen',
      passt: kannEtwasKosten(e.preis),
      hinweis:
        'Diese Veranstaltung kostet nichts – Beträge stehen nur da, wo jemand sie von Hand gesetzt hat.',
    },
  ].map((l) => ({ ...l, art: l.art as ListenArt, hinweis: l.passt ? null : l.hinweis }));
}

/** Ab diesem Alter zählt die Küche jemanden nicht mehr als Kind (Entwurf: „Kinder unter 12 · unter 3“). */
const KIND_UNTER = 12;
const KLEIN_UNTER = 3;

/**
 * **Küche & Allergien** – oben die Zahlen (Personen, mit Geburtsdatum auch Kinder unter 12 und unter 3), darunter nur,
 * wer einen Hinweis hat. Ohne Frage nach Allergien: alle, mit leerer Spalte zum Eintragen.
 */
export function kuecheTabelle(
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  mitWarteliste: boolean,
): DruckTabelle {
  const f = baustein(e, 'allergy');
  const mitAlter = fragtGeburtstag(e);
  const hinweis = (p: ListenPerson) => (f ? (antwortText(f, p.werte, e.ctFelder) ?? '') : '');
  const r = personenZeilen(
    liste,
    mitWarteliste,
    nachName,
    (_, p) => [
      nameVon(p),
      ...(mitAlter ? [p.alter === null ? '' : String(p.alter)] : []),
      hinweis(p),
    ],
    (_, p) => !f || hinweis(p) !== '',
  );
  const gezaehlt = liste.flatMap((x) =>
    x.personen.filter((p) => p.status === 'aktiv' || mitWarteliste),
  );
  const zahlen = [`${gezaehlt.length} Personen`];
  if (mitAlter) {
    const unter = (n: number) => gezaehlt.filter((p) => p.alter !== null && p.alter < n).length;
    zahlen.push(
      `${unter(KIND_UNTER)} Kinder unter ${KIND_UNTER}`,
      `${unter(KLEIN_UNTER)} unter ${KLEIN_UNTER}`,
    );
  }
  const mitHinweis = r.zeilen.filter((z) => 'zellen' in z).length;
  if (f) zahlen.push(`${mitHinweis} mit Hinweis`);
  return {
    oben: zahlen.join(' · '),
    kopf: ['Name', ...(mitAlter ? ['Alter'] : []), 'Hinweis'],
    schluessel: ['', ...(mitAlter ? ['alter'] : []), ''],
    // Eine leere Tabelle sähe auf Papier nach einem Fehler aus (echter Test 23.10.2026: niemand hatte etwas angegeben).
    zeilen:
      f && mitHinweis === 0
        ? [{ abschnitt: `Niemand hat bei „${f.frage}“ etwas angegeben.` }]
        : r.zeilen,
    summe: r.summe,
  };
}

/**
 * **Zimmer** – mit Auswahl im Preis je Option die Anmeldungen mit ihren Personen; ohne Auswahl alle Anmeldungen. Die
 * Spalte „Zimmer“ bleibt leer: Dort trägt das Team ein, wer wo schläft.
 */
export function zimmerTabelle(
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  mitWarteliste: boolean,
): DruckTabelle {
  const g = e.preis.grundpreis;
  const feld = e.ctFelder.auswahl;
  const dabei = (p: ListenPerson) => p.status === 'aktiv' || mitWarteliste;
  const anmeldungen = liste
    .map((x) => ({ x, personen: x.personen.filter(dabei) }))
    .filter((y) => y.personen.length > 0)
    .sort((u, w) => vergleich(u.x.wer, w.x.wer));
  const zeile = (y: (typeof anmeldungen)[number]): DruckZeile => ({
    zellen: [
      y.x.wer,
      y.personen.map((p) => (p.status === 'wartet' ? `${p.vor} (Warteliste)` : p.vor)).join(', '),
      '',
    ],
  });
  const zeilen: DruckZeile[] = [];
  if (g.art === 'auswahl') {
    const option = (y: (typeof anmeldungen)[number]) =>
      (feld === undefined ? undefined : y.x.einmal[feld]) ?? '';
    const namen = g.optionen.map((o) => o.name);
    for (const name of [...namen, '']) {
      const hier = anmeldungen.filter((y) =>
        name ? option(y) === name : !namen.includes(option(y)),
      );
      if (hier.length === 0) continue;
      zeilen.push({ abschnitt: name || 'Ohne Auswahl' }, ...hier.map(zeile));
    }
  } else zeilen.push(...anmeldungen.map(zeile));
  const personen = anmeldungen.reduce((n, y) => n + y.personen.length, 0);
  return {
    kopf: ['Anmeldung', 'Personen', 'Zimmer'],
    zeilen,
    summe: `${anmeldungen.length} Anmeldungen · ${personen} Personen`,
  };
}

/**
 * **Abholliste** – je Kind, wer es abholen darf (Erziehungsberechtigte mit Telefon), dazu eine leere Spalte „Abgeholt
 * von / Uhrzeit“. Ohne Baustein „Erziehungsberechtigte“ steht da, wer angemeldet hat, mit Telefon, wenn gefragt.
 */
export function abholTabelle(
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  mitWarteliste: boolean,
): DruckTabelle {
  const eltern = baustein(e, 'eltern');
  const tel = baustein(e, 'tel');
  const wer = (x: ListenAnmeldung) => {
    if (eltern) {
      const t = antwortText(eltern, x.einmal, e.ctFelder);
      if (t)
        return t
          .split('\n')
          .filter((z) => z !== EINVERSTANDEN_ZEILE)
          .join('\n');
    }
    const telefon = tel ? antwortText(tel, x.einmal, e.ctFelder) : null;
    return [x.wer, telefon].filter(Boolean).join(', ');
  };
  const r = personenZeilen(liste, mitWarteliste, nachName, (x, p) => [nameVon(p), wer(x), '']);
  return {
    kopf: ['Kind', 'Abholen dürfen', 'Abgeholt von / Uhrzeit'],
    zeilen: r.zeilen,
    summe: r.summe,
  };
}

/**
 * **Zahlungen** (A8-3) – je Zahlung eine Zeile: die der Anmeldung und die eigenen (nachgerückt, dazu angemeldet,
 * zurückgeholt), wie im Fenster einer Anmeldung. Bezahlt mit Tag und Zahlart, sonst „offen“; steht wer zahlt auf der
 * Warteliste, „wartet“; ohne Betrag bleibt es leer. Unten die Summen – dieselbe Rechnung wie oben im Reiter (`listenZahlen`).
 */
export function zahlungenTabelle(
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  mitWarteliste: boolean,
): DruckTabelle {
  const gedruckt = liste
    .filter((x) => x.personen.some((p) => p.status === 'aktiv' || mitWarteliste))
    .sort((u, w) => vergleich(u.wer, w.wer));
  const zeilen: DruckZeile[] = gedruckt.flatMap((x) =>
    x.zahlungen.map((z) => ({
      zellen: [
        x.nr ? `${x.wer} · ${x.nr}` : x.wer,
        zahlungTitel(z),
        z.betragCent === null ? '' : euroText(z.betragCent),
        z.bezahlt
          ? [z.bezahltAm ? tagPunkt(z.bezahltAm) : 'bezahlt', z.zahlart].filter(Boolean).join(' · ')
          : z.offen
            ? 'offen'
            : // „wartet“ nur, wenn wer zahlt auf der Warteliste steht – ohne Betrag (ältere Anmeldung, kostenlos) bleibt
              // es leer wie im Reiter (echter Test 23.10.2026: Anmeldungen mit Platz standen als „wartet“ da).
              x.personen.find((p) => p.personId === z.personId)?.status === 'wartet'
              ? 'wartet'
              : '',
      ],
    })),
  );
  const z = listenZahlen(e, gedruckt);
  return {
    kopf: ['Anmeldung', 'Wofür', 'Betrag', 'Bezahlt'],
    schluessel: ['', '', 'betrag', ''],
    zeilen,
    summe: [
      `${euroText(z.eingegangenCent + z.offenCent)} zusammen`,
      `${euroText(z.eingegangenCent)} da`,
      `${euroText(z.offenCent)} offen (${z.offen} ${z.offen === 1 ? 'Anmeldung' : 'Anmeldungen'})`,
    ].join(' · '),
  };
}

/** Die Tabelle zur gewählten Liste. */
export function druckTabelle(
  art: ListenArt,
  e: OeffentlicheEinstellungen,
  liste: ListenAnmeldung[],
  wahl: DruckWahl,
  mitWarteliste: boolean,
  zaehlen = false,
): DruckTabelle {
  const t =
    art === 'kueche'
      ? kuecheTabelle(e, liste, mitWarteliste)
      : art === 'zimmer'
        ? zimmerTabelle(e, liste, mitWarteliste)
        : art === 'abhol'
          ? abholTabelle(e, liste, mitWarteliste)
          : art === 'zahlungen'
            ? zahlungenTabelle(e, liste, mitWarteliste)
            : teilnehmerTabelle(e, liste, wahl, mitWarteliste, zaehlen);
  // Ganz leer (z. B. alle warten, gedruckt wird nur mit Platz): ein Satz statt einer leeren Tabelle – wie bei der Küche.
  if (t.zeilen.length === 0)
    t.zeilen = [
      {
        abschnitt: mitWarteliste
          ? 'Niemand auf dieser Liste.'
          : 'Niemand mit Platz – „Auch Warteliste“ nimmt die Wartenden dazu.',
      },
    ];
  return t;
}

/** Dateiname des PDF: „Kinderfreizeit – Teilnehmer“ ohne Zeichen, die Dateisysteme nicht mögen. */
export function druckDateiname(veranstaltung: string, liste: string): string {
  return `${veranstaltung} – ${liste}`
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

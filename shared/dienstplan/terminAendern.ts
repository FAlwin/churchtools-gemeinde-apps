/**
 * **Termin bearbeiten wie in ChurchTools** (Dienstplaner T3a, Entwurf `termin-bearbeiten-t3.html` Variante B, Messung
 * `dienstplaner-planung/docs/messung-t3.md`) – die Regeln ohne ChurchTools-Anschluss: wer was ändern darf, was im
 * Fenster steht, was sich geändert hat und was die Rückfrage bei einer Serie zeigt. Geschrieben wird in
 * `dienstplaner/src/terminAendern.ts`; Rumpf, Teilen und Serien-Regeln kommen aus `@shared/ct/terminSerie`.
 *
 * Gemessen (02.12.2026): Das Event folgt immer seinem **Kalendereintrag** – Titel, Beginn, Ende und Kalender lassen sich
 * nur dort ändern (`PUT /events/{id}` mit `name`/`startDate` wird still ignoriert). Dafür braucht man das Recht „Kalender
 * bearbeiten“ (`churchcal` „edit category“) für den Kalender; Termin-Admin und `edit events` reichen nicht. Weitere Infos
 * gehören dem Event (`description`) und folgen der Regel aus T1 (`darfTerminAendern`).
 */
import { kalenderVon } from '../ct/ablaufRecht';
import { plusTage, tageBis, tagKurz, tagMonat } from '../ct/datum';
import { minute, ortszeitAus, tagAusIso, utcAus } from '../ct/zeit';

/** Titel, Zeit und Kalender eines Termins, wie ChurchTools sie führt (Zeit als ISO in UTC). */
export interface TerminFelder {
  titel: string;
  beginn: string;
  ende: string;
  kalender: number;
}

/** Was das Fenster zeigt: Zeit in Ortszeit der Gemeinde (`JJJJ-MM-TT`, `HH:mm`). */
export interface FensterFelder {
  titel: string;
  tag: string;
  von: string;
  bis: string;
  kalender: number;
}

/** Ein Event aus `GET /events/{id}` – nur, was hier gebraucht wird. */
export interface EventFrisch {
  name?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  appointmentId?: unknown;
  calendar?: { domainIdentifier?: unknown; title?: unknown };
}

/**
 * **Titel, Zeit, Kalender und Kalendereintrag eines Events.** `null`, wenn ChurchTools etwas davon nicht nennt – ohne
 * Kalendereintrag (`appointmentId`) lässt sich nichts ändern. Das Ende fehlt bei manchen Terminen: dann gilt der Beginn.
 */
export function standVonEvent(
  ev: EventFrisch | null | undefined,
): { appointmentId: number; felder: TerminFelder } | null {
  const kalender = ev ? kalenderVon(ev) : null;
  if (
    !ev ||
    typeof ev.name !== 'string' ||
    typeof ev.startDate !== 'string' ||
    typeof ev.appointmentId !== 'number' ||
    kalender === null
  )
    return null;
  return {
    appointmentId: ev.appointmentId,
    felder: {
      titel: ev.name,
      beginn: ev.startDate,
      ende:
        typeof ev.endDate === 'string' && Date.parse(ev.endDate) > Date.parse(ev.startDate)
          ? ev.endDate
          : ev.startDate,
      kalender,
    },
  };
}

/** Die Felder fürs Fenster – Zeit in Ortszeit der Gemeinde. */
export function fensterFelder(f: TerminFelder, zeitzone: string): FensterFelder {
  const b = ortszeitAus(f.beginn, zeitzone);
  return {
    titel: f.titel,
    tag: b.slice(0, 10),
    von: b.slice(11, 16),
    bis: ortszeitAus(f.ende, zeitzone).slice(11, 16),
    kalender: f.kalender,
  };
}

/**
 * **Aus den Feldern des Fensters wieder Zeitpunkte.** Das Fenster kennt nur **ein** Datum: Das Ende liegt so viele Tage
 * nach dem Beginn wie in `vorlage` (bei einem Termin über Mitternacht bleibt das so; sonst am selben Tag). In Ortszeit
 * gerechnet, damit eine Zeitumstellung nichts verschiebt.
 */
export function felderAusFenster(
  w: FensterFelder,
  vorlage: Pick<TerminFelder, 'beginn' | 'ende'>,
  zeitzone: string,
): TerminFelder {
  const versatz = tageBis(tagAusIso(vorlage.beginn, zeitzone), tagAusIso(vorlage.ende, zeitzone));
  return {
    titel: w.titel,
    beginn: utcAus(`${w.tag}T${w.von}`, zeitzone),
    ende: utcAus(`${plusTage(w.tag, versatz)}T${w.bis}`, zeitzone),
    kalender: w.kalender,
  };
}

/** Eine Meldung, wenn die Eingabe nicht gespeichert werden kann – sonst `null`. */
export function felderFehler(w: FensterFelder): string | null {
  if (w.titel.trim() === '') return 'Bitte einen Titel eingeben.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.tag)) return 'Bitte ein Datum wählen.';
  if (!/^\d{2}:\d{2}$/.test(w.von) || !/^\d{2}:\d{2}$/.test(w.bis))
    return 'Bitte Beginn und Ende angeben.';
  return null;
}

/** Ist das Ende vor dem Beginn (nach der Umrechnung)? Dann lehnt ChurchTools ab – das Fenster sagt es vorher. */
export const endeVorBeginn = (f: Pick<TerminFelder, 'beginn' | 'ende'>): boolean =>
  Date.parse(f.ende) < Date.parse(f.beginn);

/** Was sich gegenüber `alt` geändert hat – Zeit auf die Minute verglichen (ChurchTools führt Sekunden anders). */
export function aenderungen(
  alt: TerminFelder,
  neu: TerminFelder,
): { titel: boolean; zeit: boolean; kalender: boolean; irgendeine: boolean } {
  const titel = neu.titel.trim() !== alt.titel.trim();
  const zeit = minute(neu.beginn) !== minute(alt.beginn) || minute(neu.ende) !== minute(alt.ende);
  const kalender = neu.kalender !== alt.kalender;
  return { titel, zeit, kalender, irgendeine: titel || zeit || kalender };
}

/**
 * **Nur schreiben, was man selbst geändert hat.** Hat jemand den Termin inzwischen in ChurchTools geändert (`frisch` ≠
 * `gesehen`), darf ein Feld, das man im Fenster nicht angefasst hat, diese Änderung nicht zurückdrehen: Jedes Feld,
 * das im Fenster noch so steht wie beim Öffnen (`gesehen`), nimmt den frischen Wert. Beginn und Ende gelten einzeln.
 */
export function zusammenfuehren(
  gesehen: TerminFelder,
  frisch: TerminFelder,
  gewollt: TerminFelder,
): TerminFelder {
  const gleich = (a: string, b: string) => minute(a) === minute(b);
  return {
    titel: gewollt.titel.trim() === gesehen.titel.trim() ? frisch.titel : gewollt.titel,
    beginn: gleich(gewollt.beginn, gesehen.beginn) ? frisch.beginn : gewollt.beginn,
    ende: gleich(gewollt.ende, gesehen.ende) ? frisch.ende : gewollt.ende,
    kalender: gewollt.kalender === gesehen.kalender ? frisch.kalender : gewollt.kalender,
  };
}

/**
 * **Hat ChurchTools übernommen, was geschrieben wurde?** Titel, Beginn, Ende (auf die Minute) und Kalender – am frisch
 * gelesenen Event. Ein Erfolgssignal ist kein Beleg (Lehre vom 11.08.2026).
 */
export function uebernommen(stand: TerminFelder, soll: TerminFelder): boolean {
  return (
    stand.titel.trim() === soll.titel.trim() &&
    minute(stand.beginn) === minute(soll.beginn) &&
    minute(stand.ende) === minute(soll.ende) &&
    stand.kalender === soll.kalender
  );
}

// ── Rechte ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * **Darf man in diesem Kalender Termine bearbeiten** (`churchcal` „edit category“, `schreibbareKalender`)? Admin hat alle.
 * `kalender: null` (unbekannt) heißt nein – ohne Kalender gibt es keinen Eintrag, den man ändern könnte.
 */
export function darfKalenderBearbeiten(
  kalenderRecht: readonly number[] | undefined,
  kalender: number | null,
): boolean {
  return kalender !== null && !!kalenderRecht && kalenderRecht.includes(kalender);
}

export interface TerminRechte {
  /** Zeigt die Termin-Ansicht den Stift „Termin bearbeiten“? */
  stift: boolean;
  /** Titel, Datum, Beginn, Ende und Kalender sind bearbeitbar. */
  felder: boolean;
  /** „Weitere Infos“ sind bearbeitbar. */
  infos: boolean;
  /** Die Zeile „Verantwortlich“ gibt es (T3c): Termin ändern **und** Stammdaten bearbeiten – sonst fehlt sie ganz. */
  verantwortlich: boolean;
}

/**
 * **Wer darf was im Fenster „Termin bearbeiten“** (gemessen 02.12.2026): Infos, wer den Termin ändern darf
 * (`aenderbar`, T1); Titel, Zeit und Kalender nur, wer den Kalender des Termins bearbeiten darf – und nur, wenn der
 * Termin einen Kalendereintrag hat. Den Stift sieht, wer eins von beiden darf. Die Verantwortlichen (T3c) ändert, wer den
 * Termin ändern darf **und** das Stammdaten-Recht hat.
 */
export function terminRechte(q: {
  aenderbar: boolean;
  kalenderRecht: readonly number[] | undefined;
  kalender: number | null;
  hatEintrag: boolean;
  /** `churchservice` „edit masterdata“ (`darfStammdaten`) – fehlt es (Tests, ältere Aufrufer), gilt „nein“. */
  stammdaten?: boolean;
}): TerminRechte {
  const imKalender = darfKalenderBearbeiten(q.kalenderRecht, q.kalender);
  return {
    stift: q.aenderbar || imKalender,
    felder: imKalender && q.hatEintrag,
    infos: q.aenderbar,
    // Verantwortliche (T3c, gemessen 02.12.2026): zusätzlich zum Ändern des Termins braucht es „edit masterdata“ – ohne
    // antwortet ChurchTools mit 401. Die Zeile wird dann gar nicht angeboten (Alwin).
    verantwortlich: q.aenderbar && q.stammdaten === true,
  };
}

/** Der Satz über den ausgegrauten Feldern – je nachdem, warum sie grau sind. */
export function graueFelderSatz(hatEintrag: boolean, kalenderName: string): string {
  return hatEintrag
    ? `Titel, Zeit und Kalender darf nur ändern, wer den Kalender „${kalenderName}“ bearbeiten darf.`
    : 'Zu diesem Termin gibt es keinen Kalendereintrag – Titel, Zeit und Kalender lassen sich nur in ChurchTools ändern.';
}

// ── Rückfrage bei einer Serie ──────────────────────────────────────────────────────────────────────────────────

/** Was die Rückfrage über die Serie wissen muss. */
export interface SerienInfo {
  /** Der erste Termin der Serie – dort fehlt „Dieser und alle folgenden“ (wie in ChurchTools). */
  erster: boolean;
  /** Wie viele Termine die Serie hat (aus `calculatedDates`), `null` wenn ChurchTools sie nicht nennt. */
  anzahl: number | null;
  /** Erster und letzter Tag der Serie (`JJJJ-MM-TT`), `null` ohne Angabe. */
  von: string | null;
  bis: string | null;
}

/** Die Serie aus den berechneten Terminen (Beginn je Termin, ISO). */
export function serienInfo(
  termine: readonly string[],
  erster: boolean,
  zeitzone: string,
): SerienInfo {
  const tage = termine.map((t) => tagAusIso(t, zeitzone)).sort();
  return {
    erster,
    anzahl: tage.length > 0 ? tage.length : null,
    von: tage[0] ?? null,
    bis: tage.at(-1) ?? null,
  };
}

/** Der Umfang, den die Rückfrage anbietet. */
export type SerienUmfang = 'diese' | 'ab' | 'serie';

export interface SerienOption {
  umfang: SerienUmfang;
  titel: string;
  text: string;
}

/**
 * Die Wahl „Was soll sich ändern?“ – wie ChurchTools (`messung-t3.md` §1): „Nur dieser Termin“ (Vorgabe), „Dieser und alle
 * folgenden“ (fehlt am ersten Termin), „Ganze Serie“. `tag` = der Tag dieses Termins (`JJJJ-MM-TT`).
 */
export function serienOptionen(tag: string, serie: SerienInfo): SerienOption[] {
  const optionen: SerienOption[] = [
    {
      umfang: 'diese',
      titel: 'Nur dieser Termin',
      text: `Der ${tagMonat(tag)} wird aus der Serie herausgelöst.`,
    },
  ];
  if (!serie.erster)
    optionen.push({
      umfang: 'ab',
      titel: 'Dieser und alle folgenden',
      text: `Die Serie wird geteilt, ab ${tagMonat(tag)} gilt das Neue.`,
    });
  optionen.push({
    umfang: 'serie',
    titel: 'Ganze Serie',
    text:
      serie.anzahl !== null && serie.von !== null && serie.bis !== null
        ? `Alle ${serie.anzahl} Termine der Serie (${tagMonat(serie.von)}–${tagMonat(serie.bis)}${serie.bis.slice(0, 4)}).`
        : 'Alle Termine der Serie.',
  });
  return optionen;
}

export const SERIE_HINWEIS = 'Eingeteilte bleiben eingeteilt. Es geht keine Mail raus.';

/** Eine Zeile der Rückfrage: alt durchgestrichen, neu daneben. */
export interface AenderungsZeile {
  label: string;
  alt: string;
  neu: string;
}

/**
 * **Was die Rückfrage zeigt** – nur, was sich geändert hat, wie „Auswirkungen bestätigen“ in ChurchTools. Datum und Zeit
 * stehen getrennt, damit man sieht, was sich verschiebt.
 */
export function aenderungsZeilen(
  alt: TerminFelder,
  neu: TerminFelder,
  zeitzone: string,
  kalenderName: (id: number) => string,
): AenderungsZeile[] {
  const a = fensterFelder(alt, zeitzone);
  const n = fensterFelder(neu, zeitzone);
  const zeilen: AenderungsZeile[] = [];
  if (a.titel.trim() !== n.titel.trim())
    zeilen.push({ label: 'Titel', alt: a.titel, neu: n.titel.trim() });
  if (a.tag !== n.tag) zeilen.push({ label: 'Datum', alt: tagKurz(a.tag), neu: tagKurz(n.tag) });
  if (a.von !== n.von) zeilen.push({ label: 'Beginn', alt: `${a.von} Uhr`, neu: `${n.von} Uhr` });
  if (a.bis !== n.bis) zeilen.push({ label: 'Ende', alt: `${a.bis} Uhr`, neu: `${n.bis} Uhr` });
  if (alt.kalender !== neu.kalender)
    zeilen.push({
      label: 'Kalender',
      alt: kalenderName(alt.kalender),
      neu: kalenderName(neu.kalender),
    });
  return zeilen;
}

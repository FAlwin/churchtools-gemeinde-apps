/**
 * **Wie Tage in den Apps heißen** – „Sa, 14.11.2026“, die Datumskachel „14 NOV“, Monatsüberschriften.
 * Tage kommen als `YYYY-MM-DD` in Ortszeit der Gemeinde (`ortszeitAus`/`tagAusIso` in `zeit.ts`).
 *
 * Für alle Apps (Dienstplaner E3-2); die Anmeldungen reichen sie über `anmeldungen/src/anzeige.ts` weiter.
 */

const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
/**
 * **Die Monatsnamen – einmal für alle Apps.** Standen bis 14.10.2026 viermal von Hand da (hier, in
 * `shared/ct/monate.ts`, `client/src/pages/Agenda.tsx` und `shared/ct/mapEvent.ts`).
 */
export const MONATE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
] as const;

/**
 * Kurzform für Datumskacheln und Terminkarten: „Jan“, „Mär“, „Okt“ – bei allen zwölf Monaten genau
 * die ersten drei Buchstaben, deshalb abgeleitet statt einer zweiten Liste.
 */
export const MONATE_KURZ: readonly string[] = MONATE.map((m) => m.slice(0, 3));

/** Ein Kalendertag ohne Zeitzonen-Fallen: gerechnet wird in UTC, der Tag selbst ist schon Ortszeit. */
function datum(tag: string): Date {
  return new Date(`${tag}T00:00:00Z`);
}

/** „Sa, 14.11.2026“ */
export function datumText(tag: string): string {
  return `${tagKurz(tag)}${tag.slice(0, 4)}`;
}

/** „14.11.2026“ – ohne Wochentag (Unterschrift, Zahlung, Geburtsdatum). */
export function tagPunkt(tag: string): string {
  return tag.slice(0, 10).split('-').reverse().join('.');
}

/**
 * „14.11.“ – Tag und Monat, ohne Jahr und Wochentag. **Die eine Stelle für „TT.MM.“** (#845-Restpunkt): stand bis
 * 12.11.2026 achtmal von Hand da (hier, Zeitraum, Anmeldungen, `wannText`, Dateiname des Plan-Blatts, Offline-Stand,
 * Abwesenheiten); „TT.MM.JJJJ“ ist `tagPunkt` (der Dateiname des Termin-Blatts baute auch das noch selbst).
 * Nimmt auch Ortszeiten wie `2026-11-14T18:42` – es zählt nur das Datum vorn.
 */
export function tagMonat(tag: string): string {
  return `${tag.slice(8, 10)}.${tag.slice(5, 7)}.`;
}

/** „Sa, 14.11.“ – ohne Jahr, für Listen, in denen der Monat darüber steht. */
export function tagKurz(tag: string): string {
  return `${WOCHENTAG[datum(tag).getUTCDay()]}, ${tagMonat(tag)}`;
}

const WOCHENTAG_LANG = [
  'Sonntag',
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
];

/** „Sonntag“ – der Wochentag eines Kalendertags (UTC-Parsen wie überall hier). Die eine Stelle dafür (#847). */
export function wochentagName(tag: string): string {
  return WOCHENTAG_LANG[datum(tag).getUTCDay()];
}

/** „1. November“ */
export function tagMonatName(tag: string): string {
  const d = datum(tag);
  return `${d.getUTCDate()}. ${MONATE[d.getUTCMonth()]}`;
}

/** „Sonntag, 1. November“ – ausgeschrieben unter der Uhr der Ablauf-Anzeige (E6b-1). */
export function tagLang(tag: string): string {
  return `${wochentagName(tag)}, ${tagMonatName(tag)}`;
}

/** „08. Nov“ – wie die Termine der Musik-App (`mapEvent`: Tag zweistellig, Monat kurz). */
export function tagMonatKurz(tag: string): string {
  return `${tag.slice(8, 10)}. ${MONATE_KURZ[Number(tag.slice(5, 7)) - 1]}`;
}

/** Für die Datumskachel: „14“ und „NOV“. */
export function kachel(tag: string): { tag: string; monat: string } {
  const d = datum(tag);
  return { tag: String(d.getUTCDate()), monat: MONATE_KURZ[d.getUTCMonth()].toUpperCase() };
}

/** Monatsüberschrift: „November 2026“; ohne Datum „Ohne Datum“. */
export function monatTitel(tag: string | null): string {
  if (!tag) return 'Ohne Datum';
  return `${MONATE[datum(tag).getUTCMonth()]} ${tag.slice(0, 4)}`;
}

/** Der Monat eines Tages ausgeschrieben: „November“ („3× im November“ bei „Wer kann?“). */
export function monatName(tag: string): string {
  return MONATE[datum(tag).getUTCMonth()];
}

/** Tage von `heute` bis `tag` (beide `YYYY-MM-DD`). */
export function tageBis(heute: string, tag: string): number {
  return Math.round((datum(tag).getTime() - datum(heute).getTime()) / 86_400_000);
}

// ── Rechnen mit Tagen und Monaten (aus der Musik-App, 14.10.2026 hierher – auch der Dienstplaner braucht sie) ──
// Gerechnet wird auf `YYYY-MM-DD` / `YYYY-MM` in UTC, damit nichts an einer Sommerzeit hängt.

/** `2026-10-04` + 3 → `2026-10-07`; negative Werte gehen zurück. */
export function plusTage(tag: string, n: number): string {
  return new Date(datum(tag).getTime() + n * 86_400_000).toISOString().slice(0, 10);
}

/** `2026-10` + 3 → `2027-01`; negative Werte gehen zurück. */
export function monatPlus(monat: string, n: number): string {
  const jahr = Number(monat.slice(0, 4));
  const idx = Number(monat.slice(5, 7)) - 1 + n;
  const j = jahr + Math.floor(idx / 12);
  const m = ((idx % 12) + 12) % 12;
  return `${j}-${String(m + 1).padStart(2, '0')}`;
}

/**
 * **Derselbe Tag `n` Monate später** (negativ: früher) – gibt es ihn dort nicht (31.08. + 6 → Februar), der letzte Tag jenes
 * Monats. Die eine Stelle für diese Rechnung (`zeitraum.ts` „Letzte N Monate“, `loeschDatum` der Anmeldungen, die
 * Termine der Website).
 */
export function tagPlusMonate(tag: string, n: number): string {
  const ende = letzterTag(monatPlus(tag.slice(0, 7), n));
  const t = `${ende.slice(0, 8)}${tag.slice(8, 10)}`;
  return t > ende ? ende : t;
}

/** Monate von `von` bis `bis` (`YYYY-MM` oder `YYYY-MM-DD`, nur der Monat zählt): `2026-11` → `2027-01` = 2. */
export function monateBis(von: string, bis: string): number {
  const nr = (x: string) => Number(x.slice(0, 4)) * 12 + Number(x.slice(5, 7));
  return nr(bis) - nr(von);
}

/** Letzter Tag des Monats als `YYYY-MM-DD` – Schaltjahre inklusive (UTC, wie alles hier). */
export function letzterTag(monat: string): string {
  const jahr = Number(monat.slice(0, 4));
  const m = Number(monat.slice(5, 7));
  const tage = new Date(Date.UTC(jahr, m, 0)).getUTCDate();
  return `${monat}-${String(tage).padStart(2, '0')}`;
}

/**
 * **Derselbe Tag vor `jahre` Jahren** (`2027-09-30`, 10 → `2017-09-30`): wer an diesem Tag oder früher geboren ist, ist am
 * Tag `tag` mindestens `jahre` alt – Gegenstück zu `alterAm`. Für Regeln (Gruppenwechsel) und Musterdaten (Anmeldeformular).
 */
export function vorJahren(tag: string, jahre: number): string {
  return `${Number(tag.slice(0, 4)) - jahre}${tag.slice(4)}`;
}

/**
 * **Alter am Stichtag**, beides `YYYY-MM-DD`; `null` ohne (gültiges) Geburtsdatum oder vor der Geburt. Die eine Stelle für
 * Anmeldungen (Stichtag = erster Tag der Veranstaltung) und Gruppenwechsel (Stichtag 30.09.) – lag bis 11.11.2026 in
 * `shared/anmeldung/formular.ts`.
 */
export function alterAm(geburt: string, stichtag: string): number | null {
  const g = /^(\d{4})-(\d{2})-(\d{2})$/.exec(geburt);
  const s = /^(\d{4})-(\d{2})-(\d{2})$/.exec(stichtag);
  if (!g || !s) return null;
  const [gj, gm, gt] = g.slice(1).map(Number);
  const [sj, sm, st] = s.slice(1).map(Number);
  let alter = sj - gj;
  if (sm < gm || (sm === gm && st < gt)) alter--;
  return alter < 0 ? null : alter;
}

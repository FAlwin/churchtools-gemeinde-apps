/**
 * **Die Mails im Freigabe-Weg – Wer bekommt was, und was steht drin** (Bauplan Website W3b-3, E-W20, Alwins Entscheidung
 * 23.11.2026). Nur Regeln und Texte, **rein** und ohne ChurchTools – gesendet wird in `website/src/mailVersand.ts` mit dem
 * gemeinsamen Baustein `@ui/ct/mailSenden`.
 *
 * | Anlass                      | Empfänger                                  |
 * |-----------------------------|--------------------------------------------|
 * | Zur Prüfung einreichen      | die **Leitung** der Website-Gruppe; bei einer Seite eines Bereichs (Untergruppe U) die Leitung von U **und** die der Website (W3b-4c, E-W29) |
 * | Löschen anfragen            | wie beim Einreichen                        |
 * | Mit Anmerkung zurückgeben   | die Person, die **eingereicht** hatte      |
 * | Freigeben (eingereichte Seite) | die Person, die **eingereicht** hatte – bei „Alles freigeben“ **eine Mail je Person** mit allen ihren Seiten |
 *
 * **Nie an sich selbst:** Wer handelt, bekommt keine Mail (eine Leitung, die selbst eingereicht hat und selbst freigibt, ebenso
 * wenig). Bleibt niemand übrig, gibt es keine Mail und keinen Fehler.
 *
 * **Wer ist „Leitung“?** Der Wert `website-leitung` (`mailWerte.ts`, vom Admin beim Festlegen der Stufen geschrieben); fehlt er
 * (bestehende Installationen), gilt dieselbe Vorbelegung wie in „Wer darf was“ (`vorschlag` in `rechte.ts` – nicht nachgebaut).
 * Empfänger sind die aktiven Mitglieder der Gruppe mit einer dieser Rollen (`leitungVon`). **Bereiche (W3b-4c, E-W29):** Bei einer
 * Seite einer Untergruppe U gehen die Mails an die Leitung von U (live gelesen, Rollen aus dem Wert `website-leitung` mit
 * `gruppe` = U) **und** an die Leitung der Website. Letztere liest ein Redakteur, der nur in U ist, nicht live (die Mitglieder
 * der Website sind für ihn unsichtbar, Messung W3b-4-0), sondern aus dem Wert `website-empfaenger` (`mailWerte.ts`), den die
 * Leitung der Website beim Öffnen festhält. Erst wird vereinigt, dann je Person einmal, **dann** der Handelnde herausgenommen
 * (`ohneMich`) – die Regel steht nur einmal.
 *
 * **Absender-Gruppe (`group_id`, `mailGruppe`):** ChurchTools nimmt Empfänger an, die der Absender nicht sieht – gemessen aber
 * nur mit einer Gruppe, in der der Absender Mitglied ist. Darum wird mit einer solchen gesendet: Wer alle Seiten sieht, mit
 * der Website-Gruppe; sonst mit dem Bereich der Seite (falls er ihn sieht), sonst dem ersten seiner Bereiche.
 *
 * **Mailtext „kurz mit Link“:** wer, welche Seite, beim Zurückgeben die Anmerkung, ein Link in die Erweiterung. Alles, was ein
 * Mensch getippt hat (Seitentitel, Namen, Anmerkung), geht durch `htmlText` (`html.ts`) – ein Titel wie `<script>` bleibt Text.
 * Der Betreff ist reiner Text (kein HTML) und einzeilig.
 */
import { ctId } from '../ct/ctId';
import type { GruppenRolle, RolleRoh } from '../ct/rollenRechte';
import { htmlAttr, htmlText } from './html';
import { vorschlag } from './rechte';
import type { Zugang } from './zugang';

/** Ein Empfänger – die Adresse ist freiwillig (Redakteure sehen die der Leitung evtl. nicht). */
export interface MailPerson {
  personId: number;
  email?: string;
}

/** Ein aktives Mitglied der Website-Gruppe, wie es aus ChurchTools kommt. */
export interface GruppenMitglied extends MailPerson {
  /**
   * Rolle des Mitglieds als **Rolle der Gruppenart** (`groupTypeRoleId`, z. B. 16 = Leiter) – so liefert sie
   * `GET /groups/{id}/members`. **Nicht** die `group_role`-ID (z. B. 3290), an der die Rechte hängen: Die übersetzt
   * `leitungsTypen`. `null`, wenn unlesbar.
   */
  rolleId: number | null;
}

/**
 * **Die Rollen der Leitung:** der gespeicherte Wert, sonst die Vorbelegung aus den Rollen der Gruppe (Rollen mit
 * Leiter-Kennzeichen). `gespeichert = null` heißt „kein (gültiger) Wert“; ein leerer Wert (`[]`) ist eine echte Aussage des
 * Admins („niemand“) und wird nicht durch die Vorbelegung ersetzt.
 */
export function leitungsRollen(
  gespeichert: readonly number[] | null,
  rollen: readonly GruppenRolle[],
): number[] {
  if (gespeichert) return [...gespeichert];
  return vorschlag(rollen)
    .filter((r) => r.stufe === 'leitung')
    .map((r) => r.rolle);
}

/**
 * **Von der Rechte-Rolle zur Mitglieder-Rolle:** Die Leitung steht als `group_role`-IDs fest (daran hängen die Rechte, z. B.
 * 3290), die Mitglieder tragen aber die Rolle der Gruppenart (`groupTypeRoleId`, z. B. 16) – gemessen 23.11.2026 auf der
 * Test-Instanz. `GET /groups/{id}/roles` liefert beides je Zeile; hier wird übersetzt. Zeilen ohne lesbare Nummern fallen weg.
 */
export function leitungsTypen(
  rollenDerLeitung: readonly number[],
  roh: readonly RolleRoh[] | null,
): number[] {
  const leitung = new Set(rollenDerLeitung);
  return (roh ?? []).flatMap((r) => {
    const id = ctId(r.id);
    const typ = ctId(r.groupTypeRoleId);
    return id !== null && typ !== null && leitung.has(id) ? [typ] : [];
  });
}

/** Je Person einmal – die erste Fundstelle gilt (dort steht ggf. die Adresse). */
function einzeln<T extends MailPerson>(liste: readonly T[]): T[] {
  const gesehen = new Set<number>();
  return liste.filter((p) => !gesehen.has(p.personId) && gesehen.add(p.personId));
}

/** Als Empfänger – ohne die Rolle, und nur mit Adresse, wenn eine bekannt ist. */
function alsEmpfaenger(p: MailPerson): MailPerson {
  return p.email ? { personId: p.personId, email: p.email } : { personId: p.personId };
}

/**
 * **Wer ist die Leitung einer Gruppe?** Die Mitglieder mit einer Leitungs-Rolle (`rollenDerLeitung` = Rollen der Gruppenart,
 * siehe `leitungsTypen`) – **mit** dem Handelnden; herausgenommen wird er erst in `ohneMich`, nach der Vereinigung.
 */
export function leitungVon(
  mitglieder: readonly GruppenMitglied[],
  rollenDerLeitung: readonly number[],
): GruppenMitglied[] {
  const leitung = new Set(rollenDerLeitung);
  return mitglieder.filter((m) => m.rolleId !== null && leitung.has(m.rolleId));
}

/**
 * **Die Empfänger aus einer oder mehreren Listen:** vereinigt (in dieser Reihenfolge – die erste Fundstelle einer Person gilt,
 * dort steht ggf. die Adresse), je Person einmal, und **erst danach ohne den Handelnden** (`ichId`).
 */
export function ohneMich(listen: readonly (readonly MailPerson[])[], ichId: number): MailPerson[] {
  return einzeln(listen.flat())
    .filter((p) => p.personId !== ichId)
    .map(alsEmpfaenger);
}

/**
 * **Die Leitung als Empfänger** (Einreichen, Löschen anfragen; Seite der Website): die Mitglieder mit einer Leitungs-Rolle, je
 * Person einmal, **ohne den Handelnden** (`ichId`). Dünne Hülle um `leitungVon` + `ohneMich`.
 */
export function leitungEmpfaenger(
  mitglieder: readonly GruppenMitglied[],
  rollenDerLeitung: readonly number[],
  ichId: number,
): MailPerson[] {
  return ohneMich([leitungVon(mitglieder, rollenDerLeitung)], ichId);
}

/**
 * **Mit welcher Gruppe wird gesendet?** (`group_id` von `sendEMailToPersonIds`, W3b-4c) – eine, in der der Handelnde Mitglied
 * ist: Wer alle Seiten sieht, mit der Website-Gruppe; sonst der Bereich der Seite, wenn er ihn sieht; sonst sein erster
 * Bereich; ohne Bereiche (oder ohne Zugang) die Website-Gruppe. Gilt für alle Mails im Freigabe-Weg.
 */
export function mailGruppe(
  zugang: Zugang | null,
  websiteGruppe: number,
  bereich: number | null,
): number {
  if (!zugang || zugang.sieht === 'alle') return websiteGruppe;
  if (bereich !== null && zugang.sieht.includes(bereich)) return bereich;
  return zugang.sieht[0] ?? websiteGruppe;
}

/** Eine freigegebene Seite und wer sie eingereicht hatte (`null`: unbekannt). */
export interface FreigegebeneSeite {
  titel: string;
  einreicher: number | null;
  /** Der Bereich der Seite (W3b-4c) – `null`/fehlt: die Website. Bestimmt die Absender-Gruppe (`mailGruppe`). */
  bereich?: number | null;
}

/** Eine Mail an eine Person mit allen ihren freigegebenen Seiten. */
export interface FreigabeMail {
  personId: number;
  seiten: string[];
  /** Der Bereich der ersten Seite dieser Person – für die Absender-Gruppe. */
  bereich: number | null;
}

/**
 * **Bei „Alles freigeben“: eine Mail je Person** – nicht eine je Seite. Wer mehrere Seiten eingereicht hatte, bekommt eine Mail
 * mit allen. Seiten ohne bekannten Einreichenden und Seiten, die der Handelnde selbst eingereicht hatte, entfallen. Die
 * Reihenfolge ist die der Seiten (wer zuerst vorkommt, steht zuerst).
 */
export function freigabeMails(seiten: readonly FreigegebeneSeite[], ichId: number): FreigabeMail[] {
  const je = new Map<number, { seiten: string[]; bereich: number | null }>();
  for (const s of seiten) {
    if (s.einreicher === null || s.einreicher === ichId) continue;
    const da = je.get(s.einreicher);
    if (da) da.seiten.push(s.titel);
    else je.set(s.einreicher, { seiten: [s.titel], bereich: s.bereich ?? null });
  }
  return [...je].map(([personId, m]) => ({ personId, ...m }));
}

/** Der Einreichende, der bei „Zurückgeben“ die Mail bekommt – `null`, wenn er unbekannt oder der Handelnde selbst ist. */
export function zurueckEmpfaenger(einreicher: number | null, ichId: number): number | null {
  return einreicher !== null && einreicher !== ichId ? einreicher : null;
}

// ── Die Texte ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Was geschehen ist – der Anlass für Betreff und Text. `wer` ist der Name des Handelnden; `bereich` (W3b-4c) der Name des
 * Bereichs bei Seiten einer Untergruppe – fehlt er, steht der Text wie bisher da.
 */
export type MailAnlass =
  | { art: 'eingereicht'; wer: string; seite: string; bereich?: string }
  | { art: 'loeschenAngefragt'; wer: string; seite: string; bereich?: string }
  | { art: 'zurueck'; wer: string; seite: string; anmerkung: string }
  | { art: 'freigegeben'; wer: string; seiten: readonly string[] };

export interface MailInhalt {
  betreff: string;
  /** Der Text als HTML – alles Getippte ist geschützt. */
  html: string;
}

/** Ein Betreff ist ein Text, kein HTML – und eine Zeile. */
const einzeilig = (t: string): string => t.replace(/\s+/g, ' ').trim();

const wer = (name: string): string => htmlText(einzeilig(name) || 'Jemand');
const titel = (t: string): string => `„${htmlText(einzeilig(t))}“`;
const kopfTitel = (t: string): string => `„${einzeilig(t)}“`;

/** Die Anmerkung, wie sie getippt wurde: geschützt, Zeilenumbrüche bleiben Zeilenumbrüche. */
const anmerkungHtml = (a: string): string => htmlText(a.trim()).replace(/\r?\n/g, '<br>');

/**
 * **Betreff und Text** – kurz, mit Link (`link` = die Erweiterung; **die App hat keine Adresse für den Reiter „Freigaben“**,
 * der Reiter ist ein Zustand der Seite – der Text sagt darum, wo man ihn findet).
 */
export function mailText(anlass: MailAnlass, link: string): MailInhalt {
  const zumLink = (satz: string): string =>
    `<p>${satz}</p><p><a href="${htmlAttr(link)}">Website in ChurchTools öffnen</a></p>`;
  /** „die Seite „X““ – bei Seiten eines Bereichs mit „im Bereich „B““ (W3b-4c). */
  const dieSeite = (a: { seite: string; bereich?: string }): string =>
    a.bereich !== undefined
      ? `die Seite ${titel(a.seite)} im Bereich ${titel(a.bereich)}`
      : `die Seite ${titel(a.seite)}`;
  switch (anlass.art) {
    case 'eingereicht':
      return {
        betreff: `Website: ${kopfTitel(anlass.seite)} wartet auf Freigabe`,
        html: zumLink(
          `${wer(anlass.wer)} hat ${dieSeite(anlass)} zur Prüfung eingereicht. Du findest sie im Reiter „Freigaben“.`,
        ),
      };
    case 'loeschenAngefragt':
      return {
        betreff: `Website: ${kopfTitel(anlass.seite)} – Löschen angefragt`,
        html: zumLink(
          `${wer(anlass.wer)} bittet darum, ${dieSeite(anlass)} zu löschen. Entscheiden kannst du im Reiter „Freigaben“.`,
        ),
      };
    case 'zurueck':
      return {
        betreff: `Website: ${kopfTitel(anlass.seite)} zurückgegeben`,
        html: `<p>${wer(anlass.wer)} hat die Seite ${titel(anlass.seite)} zurückgegeben.</p><p><strong>Anmerkung:</strong><br>${anmerkungHtml(anlass.anmerkung)}</p><p><a href="${htmlAttr(link)}">Website in ChurchTools öffnen</a></p>`,
      };
    case 'freigegeben': {
      const eine = anlass.seiten.length === 1;
      return {
        betreff: eine
          ? `Website: ${kopfTitel(anlass.seiten[0])} ist freigegeben`
          : `Website: ${anlass.seiten.length} Seiten sind freigegeben`,
        html: eine
          ? zumLink(
              `${wer(anlass.wer)} hat die Seite ${titel(anlass.seiten[0])} freigegeben. Sie ist jetzt online.`,
            )
          : `<p>${wer(anlass.wer)} hat diese Seiten freigegeben. Sie sind jetzt online:</p><ul>${anlass.seiten
              .map((s) => `<li>${titel(s)}</li>`)
              .join('')}</ul><p><a href="${htmlAttr(link)}">Website in ChurchTools öffnen</a></p>`,
      };
    }
  }
}

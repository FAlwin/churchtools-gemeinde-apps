/**
 * **Veranstaltungen in ChurchTools anlegen und einrichten** (A3, #486) – der erste Teil der Anmeldungen,
 * der schreibt. Alles an der Test-Instanz gemessen (`docs/messung-a3-2026-10-12.md` im Planungsordner).
 *
 * **Jeder Schreibschritt wird nachgelesen.** ChurchTools quittiert unbekannte oder verschachtelte Felder
 * mit 200 und speichert nichts (`information.note`, `appointmentStartDate` – gemessen); ein Erfolgssignal
 * ist kein Beleg. Weicht das Nachgelesene ab, wirft es `NichtUebernommen` – die Oberfläche sagt dann, was
 * fehlt, statt „gespeichert“ zu melden.
 */
import { ZodError } from 'zod';
import { heuteImKalender } from '@shared/ct/zeit';
import { terminPfad } from '@shared/ct/kalenderTermine';
import { schreibbareKalender } from '@shared/ct/kalenderRechte';
import { ctAlleSeiten, ctAnfrage, ctBasis, ctDaten } from '@ui/ct/verbindung';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { angemeldeteId } from '@ui/ct/ich';
import { mapLimit } from '@shared/ct/mapLimit';
import { hatMitgliedStatus, istAktiveMitgliedschaft, wiederOffen } from '@shared/ct/gruppen';
import {
  gleicheWahl,
  stammdatenAus,
  wahlAus,
  type FuerWenStammdaten,
  type FuerWenWahl,
} from '@shared/anmeldung/fuerWen';
import { gemerkt } from './gemerkt';
import { mitGemeindeAngaben } from './gemeindeAngaben';
import {
  SYSTEMFELDER,
  einstellungenAlsText,
  einstellungenLesen,
  einstellungenPacken,
  istAltesFormat,
  sichtbarerText,
  sicherungLesen,
  sicherungTeile,
  type EigeneAnsicht,
  type OeffentlicheEinstellungen,
  type TerminAngabe,
  LEITUNG_MAX,
} from '@shared/anmeldung/formular';
import {
  ansichtenMerken,
  ansichtenUmziehenFuer,
  ansichtenWeg,
  einteilungenWeg,
  gespeicherteAnsichten,
} from './ansichtenAblage';
import { pruefeRegeln, type PreisRegeln } from '@shared/anmeldung/preis';
import { eigeneGrenze } from '@shared/anmeldung/begrenzung';
import { anfrageRegelAus, type AnfrageRegel } from '@shared/anmeldung/anfragen';
import { optionenBelegt } from '@shared/anmeldung/kontingent';
import { NACHNAME, ZWECK_MAX, zweckMitNeuemNamen } from '@shared/anmeldung/bezahlung';
import {
  LOGO_KENNUNG,
  alleAngemeldeten,
  belegungAus,
  istAnmeldungArt,
  istLogoGruppe,
} from '@shared/anmeldung/uebersicht';
import { VORGEMERKT } from '@shared/anmeldung/mitgliederstand';
import { ohneFristAm } from '@shared/anmeldung/zahlungsziel';
import { felderNeuZuordnen, systemfeldAnlage } from '@shared/anmeldung/felder';
import { neueEinstellungen, type Vorlage } from '@shared/anmeldung/vorlagen';
import type { VorlagenPlaetze } from '@shared/anmeldung/vorlagenAblage';
import {
  mitGewaehltemTermin,
  terminImKalender,
  utcAus,
  type CtTermin,
  type CtTerminEinzeln,
  type KalenderVergleich,
} from '@shared/anmeldung/termin';
import {
  darfAblaeufe,
  darfAnlegen,
  darfEinladen as darfEinladenAus,
  darfBearbeiten,
  darfEinrichten,
  darfVerschiebenUndLoeschen,
  siehtAnmeldungenDerGruppe,
} from '@shared/anmeldung/rechte';
import { einteilungsRechteAus, type EinteilungsRechte } from '@shared/anmeldung/einteilungRechte';
import {
  fehlendeBedingungen,
  type NeuePersonVorgaben,
  type Stammdaten,
  type Stammdatum,
} from '@shared/anmeldung/vorbereiten';
import { mitgliedAendern, mitgliedAnlegen } from '@ui/ct/mitglieder';

// Steht seit S2-1 der Protokolle in `ui/ct/fehler.ts` (eine Klasse für alle Erweiterungen); hier weiterhin
// ausgeführt, damit die vielen Aufrufer und Tests der Anmeldungen unverändert bleiben.
export { NichtUebernommen };

const json = (body: unknown) => JSON.stringify(body);

interface GruppeRoh {
  id: number;
  name: string;
  information?: {
    note?: string | null;
    groupStatusId?: number;
    groupTypeId?: number;
    imageUrl?: string | null;
    /** Für wen? (L3) – flach in `information`, wie ChurchTools sie liefert und beim PATCH annimmt (Messung L2-0 e). */
    targetGroupId?: number | null;
    ageGroupIds?: number[];
  };
  settings?: {
    maxMembers?: number | null;
    allowWaitinglist?: boolean;
    signUpOpeningDate?: string | null;
    signUpClosingDate?: string | null;
    /** `false` = neue Anmeldungen sind zuerst angefragt (H3). */
    autoAccept?: boolean;
    /** Welche Status einen Platz belegen, z. B. `['active', 'requested']`. */
    statusesCountedTowardsSeats?: string[] | null;
    emailVerificationMode?: string;
    sendDefaultSignUpMail?: boolean;
    visibility?: string;
    newMember?: {
      statusId?: number | null;
      campusId?: number | null;
      departmentId?: number | null;
    };
    /** Rolle für Anmeldungen, falls nicht die Standardrolle der Gruppenart. */
    signUpOverrideRoleId?: number | null;
  };
}

function gruppe(id: number): Promise<GruppeRoh> {
  return ctDaten<GruppeRoh>(`/groups/${id}`);
}

// ── Rechte ──────────────────────────────────────────────────────────────────────────────────────

/**
 * Die Nummer der Gruppenart „Anmeldung“ – je Gemeinde verschieden, deshalb über den Namen gesucht. Fehlt
 * sie, sagt die Erweiterung, was einzurichten ist (Anleitung `docs/betrieb/ANMELDUNGEN.md`).
 */
export async function anmeldungsArt(): Promise<number | null> {
  const arten = await gemerkt<{ id: number; name: string }[]>('/group/grouptypes');
  return arten.find((a) => istAnmeldungArt(a.name))?.id ?? null;
}

function globaleRechte(): Promise<{
  churchdb?: Record<string, unknown>;
  churchcal?: Record<string, unknown>;
  churchcore?: Record<string, unknown>;
}> {
  return gemerkt('/permissions/global');
}

function gruppenRechte(id: number): Promise<Record<string, unknown>> {
  return ctDaten<{ churchdb?: Record<string, unknown> }>(`/permissions/internal/groups/${id}`).then(
    (r) => r.churchdb ?? {},
  );
}

/** Unter welchen eigenen Teams darf man eine Anmeldung anlegen? */
export async function teamsZumAnlegen(teamIds: number[], artId: number): Promise<number[]> {
  const global = (await globaleRechte()).churchdb;
  const erlaubt = new Set<number>();
  // Fund 22: gleichzeitig (höchstens 3, schont ChurchTools – #300) statt nacheinander; zehn Teams kosteten 0,8 s.
  await mapLimit(teamIds, 3, async (id) => {
    if (darfAnlegen(await gruppenRechte(id), global, artId)) erlaubt.add(id);
  });
  return teamIds.filter((id) => erlaubt.has(id));
}

/**
 * Kann die Person überhaupt anlegen – und unter welchen Teams? `artId: null`: Die Gruppenart „Anmeldung“
 * fehlt in dieser Gemeinde (dann sagt die Startseite, was einzurichten ist).
 */
export async function anlegenMoeglich(
  teamIds: number[],
): Promise<{ artId: number | null; teamIds: number[] }> {
  const artId = await anmeldungsArt();
  if (artId === null || teamIds.length === 0) return { artId, teamIds: [] };
  return { artId, teamIds: await teamsZumAnlegen(teamIds, artId) };
}

/** Darf man die Abläufe (Bestätigungsmails) dieser Veranstaltung einrichten? (A9-1) */
export async function darfAblaeufeEinrichten(id: number): Promise<boolean> {
  const [rechte, global] = await Promise.all([gruppenRechte(id), globaleRechte()]);
  return darfAblaeufe(rechte, global.churchdb);
}

/**
 * Darf man in dieser Veranstaltung Personen zu ChurchTools einladen? (L5, E117) Das gruppeninterne Recht der Leitung oder
 * global „Personen einladen“. Wirft bei einem Lesefehler – wer das aufruft, zeigt dann den Menüpunkt nicht (nie raten).
 */
export async function darfEinladen(id: number): Promise<boolean> {
  const [rechte, global] = await Promise.all([gruppenRechte(id), globaleRechte()]);
  return darfEinladenAus(rechte, global.churchcore);
}

/** Darf man diese Veranstaltung einrichten und freigeben? */
export async function darfVeranstaltungEinrichten(id: number): Promise<boolean> {
  const [rechte, global] = await Promise.all([gruppenRechte(id), globaleRechte()]);
  return darfEinrichten(rechte, global.churchdb);
}

/** Darf man hier die Anmeldungen bearbeiten (bezahlt, nachrücken, absagen, Von Hand)? Das engere Recht (`darfBearbeiten`). */
export async function darfAnmeldungenBearbeiten(id: number): Promise<boolean> {
  const [rechte, global] = await Promise.all([gruppenRechte(id), globaleRechte()]);
  return darfBearbeiten(rechte, global.churchdb);
}

/** Sieht man hier alle Anmeldungen samt Anmelde-Nr.? Ohne das wäre jedes Zählen falsch (`siehtAnmeldungenDerGruppe`, G3). */
export async function siehtAlleAnmeldungen(id: number, felderDa: boolean): Promise<boolean> {
  const [rechte, global] = await Promise.all([gruppenRechte(id), globaleRechte()]);
  return siehtAnmeldungenDerGruppe(rechte, global.churchdb, felderDa);
}

/** Darf man hier einteilen und Gruppen anlegen? (H4) */
export async function einteilungsRechte(id: number): Promise<EinteilungsRechte> {
  const [rechte, global] = await Promise.all([gruppenRechte(id), globaleRechte()]);
  return einteilungsRechteAus(rechte, global.churchdb);
}

// ── Anlegen ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Die Einstellungen als Text – oder eine Meldung, die sagt, was nicht passt. Ohne das stünde bei zu langen
 * Einstellungen (über 5.000 Zeichen) „ChurchTools antwortet gerade nicht“ da: Ein einfacher `Error` gilt in
 * `fehlerMeldung` als „keine Antwort“ (A4, beim Bauen der Preise gefunden).
 */
function alsText(e: OeffentlicheEinstellungen, sichtbar?: string): string {
  try {
    return einstellungenAlsText(e, sichtbar);
  } catch (err) {
    if (err instanceof ZodError)
      throw new ApiError(422, 'Eine Angabe ist zu lang oder ungültig und wurde nicht gespeichert.');
    throw new ApiError(413, err instanceof Error ? err.message : 'Die Einstellungen sind zu lang.');
  }
}

/**
 * **Die eigenen Ansichten gehören nicht in die Beschreibung** (E129 – sie ist ohne Anmeldung lesbar). Die EINE Stelle, an
 * der beim Schreiben entschieden wird, was mit ihnen geschieht; liefert die Einstellungen für die Beschreibung:
 * - **Unverändert** (`ansichten` fehlt oder ist genau das, was noch in der Beschreibung steht): Stehen dort alte Ansichten,
 *   werden sie umgezogen – und erst nachdem sie nachweislich in der Ablage stehen, aus der Beschreibung genommen. Klappt das
 *   nicht (nicht eingerichtet, kein Recht, ChurchTools antwortet nicht), bleiben sie stehen, wie sie sind, und das Speichern
 *   geht trotzdem durch (Preise, Termin … dürfen daran nicht scheitern).
 * - **Geändert** (Reiter, Kopie, eigene Vorlage, Rückgängig): in die Ablage (nur bei einem Unterschied, nachgelesen). Scheitert
 *   das, wirft es, BEVOR die Beschreibung angefasst wird – neue Ansichten landen nie in der Beschreibung.
 */
async function ohneAnsichten(
  id: number,
  e: OeffentlicheEinstellungen,
  alt: EigeneAnsicht[] | undefined,
): Promise<OeffentlicheEinstellungen> {
  const { ansichten, ...ohne } = e;
  const unveraendert = ansichten === undefined || JSON.stringify(ansichten) === JSON.stringify(alt);
  if (!unveraendert) {
    await ansichtenMerken(id, ansichten);
    return ohne;
  }
  if (!alt) return ohne;
  return (await ansichtenUmziehenFuer(id, alt)) ? ohne : { ...ohne, ansichten: alt };
}

/**
 * **Einstellungen schreiben** (A5): unsichtbar und gepackt unter dem sichtbaren Text der Beschreibung – hat
 * jemand dort in ChurchTools eigenen Text geschrieben, bleibt er stehen. Danach die Sicherung. Beides
 * nachgelesen.
 */
async function einstellungenSchreiben(
  id: number,
  e: OeffentlicheEinstellungen,
  /** Welche Ansichten als „alt, nur umziehen“ zählen – fehlt: die, die noch in der Beschreibung stehen. */
  alteAnsichten?: EigeneAnsicht[],
): Promise<void> {
  const vorher = (await gruppe(id)).information?.note;
  const beschreibung = await ohneAnsichten(
    id,
    e,
    alteAnsichten ?? einstellungenLesen(vorher)?.ansichten,
  );
  const sichtbar = sichtbarerText(vorher);
  const text = alsText(
    await mitGemeindeAngaben(beschreibung, () => leitungVon(id), sichtbar),
    sichtbar,
  );
  await ctAnfrage(`/groups/${id}`, { method: 'PATCH', body: json({ note: text }) });
  if ((await gruppe(id)).information?.note !== text)
    throw new NichtUebernommen('die Einstellungen');
  await sicherungSchreiben(id, text, e.ctFelder);
}

/** Die Beschreibungen (`note`) der Gruppenfelder einer Veranstaltung, je Feldnummer. */
async function feldNotizen(id: number): Promise<Map<number, string>> {
  const felder = await ctDaten<{ type?: string; field?: { id?: number; note?: string | null } }[]>(
    `/groups/${id}/memberfields`,
  );
  const m = new Map<number, string>();
  for (const f of felder)
    if (f.type === 'group' && typeof f.field?.id === 'number')
      m.set(f.field.id, f.field.note ?? '');
  return m;
}

/**
 * **Die Sicherung schreiben** (A5, Alwin: „versteckt + Sicherung“) – derselbe Code in den Beschreibungen der
 * Systemfelder, in Teilen zu je höchstens 1.024 Zeichen (`sicherungTeile`). Nur, was sich geändert hat, wird
 * geschrieben; danach nachgelesen. Veranstaltungen aus der Zeit vor A3 haben nicht alle Systemfelder – reicht
 * der Platz nicht, bleiben sie ohne Sicherung.
 */
async function sicherungSchreiben(
  id: number,
  beschreibung: string,
  ctFelder: Record<string, number>,
): Promise<void> {
  const teile = sicherungTeile(beschreibung);
  const ids = SYSTEMFELDER.map((f) => ctFelder[f.id]).filter(
    (x): x is number => typeof x === 'number',
  );
  if (!teile || ids.length < teile.length) return;
  const jetzt = await feldNotizen(id);
  for (const [i, feldId] of ids.entries()) {
    const soll = teile[i] ?? '';
    if ((jetzt.get(feldId) ?? '') === soll) continue;
    await ctAnfrage(`/groups/${id}/memberfields/group/${feldId}`, {
      method: 'PATCH',
      body: json({ note: soll }),
    });
  }
  // Nachlesen gegen das, was geschrieben werden sollte – eine noch lesbare, aber VERALTETE Sicherung zählt
  // nicht (beim Schreiben des Tests gefunden).
  const nachher = await feldNotizen(id);
  if (ids.some((f, i) => (nachher.get(f) ?? '') !== (teile[i] ?? '')))
    throw new NichtUebernommen('die Sicherung der Einstellungen');
}

/**
 * **Reparieren** (A5): Fehlen die Einstellungen in der Beschreibung (jemand hat sie in ChurchTools bearbeitet;
 * der Editor wirft die unsichtbare Zeile weg – gemessen), stellt die Erweiterung sie aus der Sicherung wieder
 * her und behält den neuen Text. `null`, wenn es keine Sicherung gibt. Darf man nicht schreiben (403), gibt es
 * die Einstellungen trotzdem zum Ansehen.
 */
export async function reparieren(id: number): Promise<OeffentlicheEinstellungen | null> {
  const e = sicherungLesen([...(await feldNotizen(id)).values()]);
  if (!e) return null;
  try {
    // Ansichten aus der Sicherung sind ein alter Stand: nur umziehen, nie einen Wert in der Ablage überschreiben (E129).
    await einstellungenSchreiben(id, e, e.ansichten);
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 403)) throw err;
  }
  return e;
}

/** Name, Status (1 aktiv, 2 Entwurf), Titelbild, Zielgruppen und der Umgang mit Anfragen. */
export async function kopfVon(id: number): Promise<{
  name: string;
  statusId: number;
  bildUrl: string | null;
  fuerWen: FuerWenWahl;
  /** Wie die Veranstaltung mit Anfragen umgeht (H3). */
  anfragen: AnfrageRegel;
}> {
  const g = await gruppe(id);
  return {
    name: g.name,
    statusId: Number(g.information?.groupStatusId),
    bildUrl: g.information?.imageUrl || null,
    fuerWen: wahlAus(g.information),
    anfragen: anfrageRegelAus(g.settings),
  };
}

/**
 * **Zielgruppe und Altersgruppen zur Auswahl** (L3, Karte „Für wen?“) – die Stammdaten der Gruppen in ChurchTools.
 *
 * **Gemessen 14.12.2026** (Test-Instanz): `GET /group/targetgroups` und `GET /group/agegroups` – lesbar für Admin, Leitung
 * ohne Admin und einfache Mitglieder (`/group/masterdata` gibt es nicht, 404). Eine fehlende Liste ist leer. **403 → `null`**
 * („nicht lesbar“: die Karte zeigt es an, die Seite lädt trotzdem; ein 401 einer angemeldeten Person macht `ctAnfrage`
 * schon zu einem 403, `KeinSpeicherRecht`). Alles andere wirft – ein echtes 401 (abgemeldet), Netz, 5xx, Bremse, 404 –,
 * damit es nicht als „es gibt keine“ durchgeht.
 */
export async function ladeFuerWenStammdaten(): Promise<FuerWenStammdaten | null> {
  try {
    const [z, a] = await Promise.all([
      ctDaten<unknown>('/group/targetgroups'),
      ctDaten<unknown>('/group/agegroups'),
    ]);
    return stammdatenAus(z, a);
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return null;
    throw e;
  }
}

/**
 * **„Für wen?“ speichern** (L3): Zielgruppe und Altersgruppen **flach** im `PATCH /groups/{id}` (gemessen; unter
 * `information` verschachtelt wäre es ein stiller No-op, 200 ohne Wirkung) – danach nachgelesen und verglichen, sonst
 * `NichtUebernommen`. 403: Das darf nur, wer die Gruppe bearbeiten darf – eine Leitung ohne dieses Recht bekommt es von
 * ChurchTools verweigert (Messung L2-0 f); die Meldung sagt das in Klartext.
 */
export async function speichereFuerWen(id: number, w: FuerWenWahl): Promise<void> {
  try {
    await ctAnfrage(`/groups/${id}`, {
      method: 'PATCH',
      body: json({ targetGroupId: w.zielgruppeId, ageGroupIds: w.altersgruppeIds }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 403)
      throw new ApiError(
        403,
        'Zielgruppe und Altersgruppen darf nur ändern, wer die Gruppe in ChurchTools bearbeiten darf. Bitte jemanden aus dem Team mit diesem Recht fragen.',
      );
    throw e;
  }
  if (!gleicheWahl(wahlAus((await gruppe(id)).information), w))
    throw new NichtUebernommen('„Für wen?“');
}

/** Größtes Titelbild, das die Erweiterung hochlädt – größere Fotos vorher verkleinern. */
export const BILD_MAX_BYTES = 8 * 1024 * 1024;

/**
 * **Titelbild hochladen** (A5) – das Gruppenbild in ChurchTools, ohne Login abrufbar (A0). Gemessen 13.10.2026:
 * `POST /files/groupimage/{id}` mit dem Feld `files[]`. Nachgelesen; gibt die neue Bild-Adresse zurück.
 */
function bildPruefen(datei: File): void {
  if (!datei.type.startsWith('image/'))
    throw new ApiError(422, 'Bitte ein Bild wählen (JPG oder PNG).');
  if (datei.size > BILD_MAX_BYTES)
    throw new ApiError(413, 'Das Bild ist größer als 8 MB. Bitte vorher verkleinern.');
}

export async function bildHochladen(id: number, datei: File): Promise<string> {
  bildPruefen(datei);
  const form = new FormData();
  form.append('files[]', datei, datei.name);
  await ctAnfrage(`/files/groupimage/${id}`, { method: 'POST', body: form });
  const url = (await gruppe(id)).information?.imageUrl;
  if (!url) throw new NichtUebernommen('das Titelbild');
  return url;
}

/**
 * **Das Gemeindelogo aus ChurchTools** (gemessen 13.10.2026): Angemeldet steht es in `/config` als `site_logo`
 * (z. B. `images/558/…`, relativ zur Instanz); ohne Login fehlt die Angabe. Die Bildadresse selbst ist ohne
 * Login abrufbar – deshalb wird sie in die Gestaltung übernommen, damit das öffentliche Formular sie zeigt.
 * `null`, wenn keins hinterlegt ist.
 */
export async function gemeindeLogo(): Promise<string | null> {
  const c = await ctAnfrage<{ site_logo?: string | null } | null>('/config');
  const pfad = c?.site_logo?.trim();
  if (!pfad) return null;
  return /^https:\/\//.test(pfad) ? pfad : `${ctBasis()}/${pfad.replace(/^\/+/, '')}`;
}

export interface EigenesLogo {
  /** Die Hilfsgruppe, deren Bild das Logo ist. */
  id: number;
  name: string;
  url: string;
}

const LOGO_TEXT = `${LOGO_KENNUNG} Bitte nicht löschen – sonst fehlt das Logo in den Formularen, die es zeigen.`;

/**
 * **Eigene Logos, die man sehen darf** – die archivierten Logo-Gruppen derselben Art wie die Veranstaltung
 * (Archivierte stehen nur in `/groups` mit Status-Filter, gemessen). Ohne Bild bleibt eine weg.
 */
export async function logoListe(veranstaltungId: number): Promise<EigenesLogo[]> {
  const art = (await gruppe(veranstaltungId)).information?.groupTypeId;
  if (typeof art !== 'number') return [];
  const roh = await ctAlleSeiten<GruppeRoh>(
    `/groups?group_status_ids[]=${STATUS.archiviert}&group_type_ids[]=${art}`,
    200,
  );
  return roh
    .filter((g) => istLogoGruppe(g.information?.note) && g.information?.imageUrl)
    .map((g) => ({
      id: g.id,
      name: g.name.replace(/^Logo:\s*/, ''),
      url: g.information!.imageUrl!,
    }))
    .sort((a, b) => b.id - a.id);
}

/**
 * **Eigenes Logo hochladen** (Alwin, 14.10.2026) – als Bild einer Hilfsgruppe (`LOGO_KENNUNG`): gleich
 * archiviert angelegt (so taucht sie nie als Entwurf auf), Art und Team wie die Veranstaltung – damit gelten
 * dieselben Rechte wie beim Anlegen. Gemessen 14.10.2026. Klappt ein Schritt nicht, wird die halbe Gruppe
 * wieder entfernt (wenn das auch nicht geht, bleibt sie unsichtbar im Archiv – ohne Kennung zeigt sie niemand).
 */
export async function logoHochladen(veranstaltungId: number, datei: File): Promise<EigenesLogo> {
  bildPruefen(datei);
  const [v, team] = await Promise.all([gruppe(veranstaltungId), teamVon(veranstaltungId)]);
  const name = `Logo: ${datei.name.replace(/\.[a-z0-9]+$/i, '')}`.slice(0, 100);
  const neu = await ctAnfrage<{ data?: { id?: number } }>('/groups', {
    method: 'POST',
    body: json({
      name,
      groupTypeId: v.information?.groupTypeId,
      groupStatusId: STATUS.archiviert,
      ...(team ? { parentGroupId: team.id } : {}),
    }),
  });
  const id = neu?.data?.id;
  if (typeof id !== 'number') throw new NichtUebernommen('das Logo');
  try {
    await ctAnfrage(`/groups/${id}`, { method: 'PATCH', body: json({ note: LOGO_TEXT }) });
    const url = await bildHochladen(id, datei);
    if (!istLogoGruppe((await gruppe(id)).information?.note))
      throw new NichtUebernommen('das Logo');
    return { id, name: name.replace(/^Logo:\s*/, ''), url };
  } catch (fehler) {
    await ctAnfrage(`/groups/${id}`, { method: 'DELETE' }).catch(() => undefined);
    throw fehler;
  }
}

/**
 * **Ein eigenes Logo entfernen** – löscht die Hilfsgruppe; Formulare, die das Logo zeigen, haben danach keins
 * mehr (gemessen: das Bild liefert dann 404). Nur Logo-Gruppen, nachgeprüft.
 */
export async function logoEntfernen(id: number): Promise<void> {
  if (!istLogoGruppe((await gruppe(id)).information?.note))
    throw new ApiError(409, 'Das ist keine Logo-Gruppe.');
  await ctAnfrage(`/groups/${id}`, { method: 'DELETE' });
  const noch = await gruppe(id).then(
    () => true,
    (e: unknown) => !(e instanceof ApiError && e.status === 404),
  );
  if (noch) throw new NichtUebernommen('das Entfernen des Logos');
}

/** **Titelbild entfernen** – dann gilt das Bild der Vorlage (gemessen: `DELETE /files/groupimage/{id}` → 204). */
export async function bildEntfernen(id: number): Promise<void> {
  await ctAnfrage(`/files/groupimage/${id}`, { method: 'DELETE' });
  if ((await gruppe(id)).information?.imageUrl)
    throw new NichtUebernommen('das Entfernen des Titelbilds');
}

/**
 * Liest die Einstellungen einer Veranstaltung frisch aus ChurchTools. Steht die Beschreibung noch im alten,
 * sichtbaren Format, schreibt sie sie gleich neu (A5: der Datenblock verschwindet aus „Infos“); geht das nicht
 * (kein Recht, ChurchTools antwortet nicht), bleibt sie, wie sie ist – gelesen ist sie trotzdem. Fehlen die
 * Einstellungen, wird aus der Sicherung repariert.
 */
export async function einstellungenVon(id: number): Promise<OeffentlicheEinstellungen> {
  const [e, gespeichert] = await Promise.all([
    einstellungenAusBeschreibung(id),
    gespeicherteAnsichten(id),
  ]);
  // E129: Die eigenen Ansichten stehen in der Ablage der Erweiterung; gibt es dort (noch) keinen Wert, gelten die alten
  // aus der Beschreibung. Ein vorübergehender Fehler beim Lesen wirft (`gespeicherteAnsichten`) – nie „keine Ansichten“.
  return gespeichert ? { ...e, ansichten: gespeichert } : e;
}

/** Die Einstellungen aus der Beschreibung (oder der Sicherung) – ohne die Ansichten aus der Ablage. */
async function einstellungenAusBeschreibung(id: number): Promise<OeffentlicheEinstellungen> {
  const note = (await gruppe(id)).information?.note;
  const e = einstellungenLesen(note);
  if (e) {
    if (istAltesFormat(note)) await einstellungenSchreiben(id, e).catch(() => undefined);
    return e;
  }
  const repariert = await reparieren(id);
  if (repariert) return repariert;
  throw new ApiError(422, 'Die Einstellungen dieser Veranstaltung lassen sich nicht lesen.');
}

/**
 * Legt die Systemfelder an, die noch fehlen – beim Anlegen alle, beim Freigeben die neuen (A6-2: „Angemeldet von“
 * gab es vorher nicht). Gibt alle Nummern zurück, vorhandene eingeschlossen.
 */
async function systemfelderAnlegen(
  id: number,
  vorhanden: Record<string, number> = {},
): Promise<Record<string, number>> {
  const ctFelder: Record<string, number> = { ...vorhanden };
  for (const f of SYSTEMFELDER.filter((x) => vorhanden[x.id] === undefined)) {
    const neu = await ctAnfrage<{ data?: { id?: number } }>(`/groups/${id}/memberfields/group`, {
      method: 'POST',
      body: json(systemfeldAnlage(f)),
    });
    const feldId = neu?.data?.id;
    if (typeof feldId !== 'number') throw new NichtUebernommen(`das Feld „${f.name}“`);
    ctFelder[f.id] = feldId;
  }
  return ctFelder;
}

/**
 * **Fehlende Systemfelder nachziehen** – beim Freigeben (A6-2: „Angemeldet von“) und beim ersten „bezahlt“ (A7-2:
 * „Zahlart“). Die eine Stelle dafür. Gibt die (danach) gültigen Einstellungen zurück.
 */
export async function systemfelderNachziehen(id: number): Promise<OeffentlicheEinstellungen> {
  const e = await einstellungenVon(id);
  if (!SYSTEMFELDER.some((f) => e.ctFelder[f.id] === undefined)) return e;
  const neu = { ...e, ctFelder: await systemfelderAnlegen(id, e.ctFelder) };
  await einstellungenSchreiben(id, neu);
  return neu;
}

/**
 * **Anmelden ohne Bestätigungsmail für Unbekannte** (A0, Modus `existing`): Unbekannte Adressen melden sich ohne Mail an,
 * bekannte bestätigen einmal. Der Modus gehört zur Gruppe – eine Kopie übernimmt den der Vorlage (`duplicate`), und
 * ältere Veranstaltungen stehen auf `all`. Dann scheitert schon `POST /publicgroups/{id}/token` mit „PersonId or eMail
 * must be present. Not both.“ (echte Prüfung A9-1, 24.10.2026, Kopie von Gruppe 60). Darum beim Anlegen, Kopieren und
 * Freigeben – die eine Stelle dafür, jedes Mal nachgelesen.
 *
 * `standardMailAus` (Sicherheit 15.12.2026, nur beim Anlegen und Kopieren): im selben Aufruf auch die Standard-Mail von
 * ChurchTools aus. Sie übernimmt das `signOutUrlTemplate` aus dem Aufruf des Gasts wörtlich als „Austreten“-Link
 * (gemessen 09.10.2026) – ein frei wählbares Ziel in einer Mail der Gemeinde. Verloren geht dabei nichts: Im Entwurf kann
 * sich niemand anmelden (Schlüssel → 403, gemessen A0 #7); beim Freigeben richtet die Erweiterung die eigenen Mails ein
 * oder schaltet – ohne das Recht dazu – die Standard-Mail wieder an (`standardMailAn`).
 */
export async function ohneBestaetigungsmail(
  id: number,
  { standardMailAus = false } = {},
): Promise<void> {
  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: json({
      emailVerificationMode: 'existing',
      ...(standardMailAus ? { sendDefaultSignUpMail: false } : {}),
    }),
  });
  const s = (await gruppe(id)).settings;
  if (s?.emailVerificationMode !== 'existing')
    throw new NichtUebernommen('die Anmeldung ohne Bestätigungsmail');
  if (standardMailAus && s?.sendDefaultSignUpMail !== false)
    throw new NichtUebernommen('das Abschalten der Standard-Mail von ChurchTools');
}

/**
 * **Standard-Mail von ChurchTools wieder an** – beim Freigeben ohne das Recht, Abläufe einzurichten: Sonst bekäme nach dem
 * Anlegen (`ohneBestaetigungsmail` mit `standardMailAus`) niemand eine Bestätigung. Bekannte Grenze: Diese Mail trägt den
 * „Austreten“-Link aus dem Aufruf des Gasts (docs/betrieb/ANMELDUNGEN.md). Nachgelesen.
 */
export async function standardMailAn(id: number): Promise<void> {
  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: json({ sendDefaultSignUpMail: true }),
  });
  if ((await gruppe(id)).settings?.sendDefaultSignUpMail !== true)
    throw new NichtUebernommen('das Einschalten der Standard-Mail von ChurchTools');
}

/**
 * **Schicken unsere Abläufe die Bestätigung?** – für alle, die die Abläufe selbst nicht lesen dürfen. Beim Einrichten geht die
 * Standard-Mail von ChurchTools aus, beim Freigeben ohne Abläufe wieder an (`standardMailAn`): Aus heißt also, es gibt sie.
 */
export async function bestaetigungLautGruppe(id: number): Promise<boolean> {
  return (await gruppe(id)).settings?.sendDefaultSignUpMail === false;
}

/**
 * **Neue Veranstaltung** – als Entwurf (Status 2, für Gäste unsichtbar, A0 #7) vom Typ „Anmeldung“ unter dem
 * Team. Reihenfolge mit Absicht: Zuerst stehen die Einstellungen in der Beschreibung – dann ist die
 * Veranstaltung schon in der Liste zu sehen, auch wenn ein späterer Schritt scheitert, statt als
 * unsichtbare Gruppe ohne Kennung zurückzubleiben. Danach Systemfelder, dann deren Nummern.
 */
export async function legeVeranstaltungAn(a: {
  name: string;
  teamId: number;
  artId: number;
  /** Eine der mitgelieferten Vorlagen (oder „leer“) – oder fertige Startwerte, z. B. aus einer eigenen Vorlage (A5). */
  vorlage: Vorlage | OeffentlicheEinstellungen;
}): Promise<number> {
  const neu = await ctAnfrage<{ data?: { id?: number } }>('/groups', {
    method: 'POST',
    body: json({ name: a.name, groupTypeId: a.artId, groupStatusId: 2, parentGroupId: a.teamId }),
  });
  const id = neu?.data?.id;
  if (typeof id !== 'number') throw new NichtUebernommen('die neue Veranstaltung');
  const vorlage = typeof a.vorlage === 'string' ? neueEinstellungen(a.vorlage) : a.vorlage;
  // Verwendungszweck gleich mit dem Namen der Veranstaltung („Gemeindeessen [Nachname]“, A4).
  const zweck = `${a.name.slice(0, ZWECK_MAX - NACHNAME.length - 1)} ${NACHNAME}`;
  // Die Ansichten einer eigenen Vorlage kommen erst zum Schluss in die Ablage (E129, `ansichtenNachziehen`).
  const { ansichten, ...ohne } = vorlage;
  const e = { ...ohne, bezahlung: { ...vorlage.bezahlung, zweck } };
  await einstellungenSchreiben(id, e);
  await ohneBestaetigungsmail(id, { standardMailAus: true });
  await einstellungenSchreiben(id, { ...e, ctFelder: await systemfelderAnlegen(id) });
  await ansichtenNachziehen(id, ansichten);
  return id;
}

/**
 * **Die Ansichten einer neuen Veranstaltung** (eigene Vorlage, „wie eine frühere“) in die Ablage – erst, wenn die
 * Veranstaltung samt Einstellungen steht. Scheitert es (Ablage nicht eingerichtet, ChurchTools antwortet nicht), fehlen der
 * neuen Veranstaltung nur die Ansichten; die Vorlage bzw. die frühere Veranstaltung behält ihre. Nie eine halb angelegte
 * Veranstaltung wegen einer Ansicht.
 */
async function ansichtenNachziehen(id: number, ansichten: EigeneAnsicht[] | undefined) {
  if (!ansichten?.length) return;
  await ansichtenMerken(id, ansichten).catch((x: unknown) =>
    console.warn('Ansichten der neuen Veranstaltung nicht übernommen.', x),
  );
}

interface FeldRoh {
  type?: string;
  field?: { id?: number; name?: string };
}

async function gruppenfelder(id: number): Promise<{ id: number; name: string }[]> {
  const felder = await ctDaten<FeldRoh[]>(`/groups/${id}/memberfields`);
  return felder
    .filter((f) => f.type === 'group' && typeof f.field?.id === 'number' && f.field.name)
    .map((f) => ({ id: f.field!.id!, name: f.field!.name! }));
}

/**
 * **„Wie eine frühere Veranstaltung“** – ChurchTools kopiert Einstellungen, Beschreibung und Felder (mit
 * NEUEN Nummern), keine Anmeldungen; die Kopie ist ein Entwurf unter demselben Team (gemessen). Danach:
 * Feldnummern neu zuordnen und das Datum leeren – die Kopie findet sonst als „gestern“ statt.
 */
export async function kopiereVeranstaltung(quelleId: number, name: string): Promise<number> {
  const [quelle, quellName] = await Promise.all([
    einstellungenVon(quelleId),
    gruppe(quelleId).then((g) => g.name),
  ]);
  const kopie = await ctAnfrage<{ data?: { id?: number } }>(`/groups/${quelleId}/duplicate`, {
    method: 'POST',
    body: json({ newName: name }),
  });
  const id = kopie?.data?.id;
  if (typeof id !== 'number') throw new NichtUebernommen('die Kopie');
  // Die Kopie übernimmt den Modus der Vorlage – bei alten Vorlagen `all`, dann nimmt das Formular nichts an. Ebenso die
  // Standard-Mail: aus, wie beim Anlegen.
  await ohneBestaetigungsmail(id, { standardMailAus: true });
  const [alt, neu] = await Promise.all([gruppenfelder(quelleId), gruppenfelder(id)]);
  await einstellungenSchreiben(id, {
    // Ohne Datum (die Kopie fände sonst „gestern“ statt) – und ohne „verschoben“ der Vorlage (K1).
    ...mitGewaehltemTermin(quelle, null),
    // E129: ChurchTools kopiert die Ablage der Erweiterung nicht – die Ansichten kommen danach (`ansichtenNachziehen`).
    // Stehen in der kopierten Beschreibung noch alte, zieht `einstellungenSchreiben` sie für die Kopie um.
    ansichten: undefined,
    // R2-1: Die Leitung der Vorlage ist nicht die der Kopie – sonst bliebe sie bei einem Lese-Aussetzer stehen.
    leitung: undefined,
    // A9-2a: Der eigene Mailtext steht in den Routinen der Vorlage – die kopiert ChurchTools nicht mit.
    kopieVon: quelleId,
    ctFelder: felderNeuZuordnen(quelle.ctFelder, alt, neu),
    bezahlung: {
      ...ohneFristAm(quelle.bezahlung),
      zweck: zweckMitNeuemNamen(quelle.bezahlung.zweck, quellName, name),
    },
  });
  // G3: ChurchTools kopiert auch die Sperrzahl einer vollen Veranstaltung mit – die Kopie beginnt mit der eigenen Grenze.
  if (quelle.begrenzung) await setzeMaxMembers(id, eigeneGrenze(quelle, null));
  await ansichtenNachziehen(id, quelle.ansichten);
  return id;
}

// ── Einrichten ──────────────────────────────────────────────────────────────────────────────────

/** Die Einstellungen ändern (Termin, wer meldet sich an, freie Plätze, Löschfrist …) – nachgelesen. */
export async function aendereEinstellungen(
  id: number,
  aendern: (e: OeffentlicheEinstellungen) => OeffentlicheEinstellungen,
): Promise<OeffentlicheEinstellungen> {
  const neu = aendern(await einstellungenVon(id));
  await einstellungenSchreiben(id, neu);
  return neu;
}

/**
 * **Preise ändern** (A4). `aendern` bekommt die frisch gelesenen Preise – so überschreibt ein Fenster nie,
 * was ein anderer Baustein inzwischen gespeichert hat. Ungültige Regeln werden nicht gespeichert
 * (`pruefeRegeln`, dieselbe Prüfung wie im Fenster). Wie oft eine Option schon gebucht ist (`belegt`), kommt
 * aus den Anmeldungen und bleibt beim Bearbeiten stehen – zugeordnet über den Namen der Option.
 */
export async function aenderePreise(
  id: number,
  aendern: (p: PreisRegeln) => PreisRegeln,
): Promise<OeffentlicheEinstellungen> {
  return aendereEinstellungen(id, (e) => {
    const neu = aendern(e.preis);
    const fehler = pruefeRegeln(neu);
    if (fehler.length) throw new ApiError(422, fehler.join(' '));
    const belegt = new Map(e.preis.grundpreis.optionen.map((o) => [o.name, o.belegt]));
    const optionen = neu.grundpreis.optionen.map((o) => ({
      ...o,
      belegt: belegt.get(o.name) ?? 0,
    }));
    return {
      ...e,
      preis: { ...neu, grundpreis: { ...neu.grundpreis, optionen } },
      // A6-5c: Die Nachprüfung erkennt daran, dass ein Betrag nur wegen späterer Preise abweicht.
      preiseGeaendert: heuteImKalender(),
    };
  });
}

/**
 * **Belegung der Auswahl nachziehen** (A6-5b, #616) – Gäste können die Anmeldungen nicht lesen (gemessen 17.10.2026),
 * deshalb zählt die Erweiterung (`optionenBelegt`: je Anmeldung einmal, wenn jemand einen Platz hat) und schreibt
 * `belegt` in die Einstellungen; das Formular sperrt danach, was ausgebucht ist. Schreibt nur, wenn sich etwas
 * geändert hat. Gibt zurück, ob geschrieben wurde.
 */
export async function belegungNachziehen(id: number): Promise<boolean> {
  const e = await einstellungenVon(id);
  const g = e.preis.grundpreis;
  const auswahlId = e.ctFelder.auswahl;
  if (g.art !== 'auswahl' || auswahlId === undefined || !g.optionen.some((o) => o.kontingent > 0))
    return false;
  const { haelt } = await anfrageRegelVon(id);
  const mitglieder = await ctAlleSeiten<{
    groupMemberStatus?: string;
    memberEndDate?: string | null;
    fields?: { id?: unknown; value?: unknown }[];
  }>(`/groups/${id}/members`, 200);
  const text = (m: (typeof mitglieder)[number], feldId: number | undefined) => {
    const w = (m.fields ?? []).find((f) => Number(f.id) === feldId)?.value;
    return typeof w === 'string' && w.trim() ? w.trim() : null;
  };
  const belegt = optionenBelegt(
    g.optionen,
    mitglieder.map((m) => ({
      aktiv: istAktiveMitgliedschaft(m) || (haelt && hatMitgliedStatus(m, 'requested')),
      nr: text(m, e.ctFelder.nr),
      auswahl: text(m, auswahlId),
    })),
  );
  if (belegt.every((b, i) => b === g.optionen[i].belegt)) return false;
  const neu = new Map(g.optionen.map((o, i) => [o.name, belegt[i]]));
  await aendereEinstellungen(id, (frisch) => ({
    ...frisch,
    preis: {
      ...frisch.preis,
      grundpreis: {
        ...frisch.preis.grundpreis,
        optionen: frisch.preis.grundpreis.optionen.map((o) => ({
          ...o,
          belegt: neu.get(o.name) ?? o.belegt,
        })),
      },
    },
  }));
  return true;
}

/**
 * **Wie viele haben sich schon angemeldet?** (A4: Hinweis beim Ändern der Preise) – angemeldet und auf der
 * Warteliste, gezählt wie auf der Startseite (`belegungAus`). `null`, wenn man die Mitglieder nicht sehen darf
 * (403, dauerhaft); alles andere kann vorübergehend sein und wird geworfen.
 */
export async function anmeldungenZahl(id: number): Promise<number | null> {
  try {
    const [mitglieder, leitung] = await Promise.all([
      ctAlleSeiten<Parameters<typeof belegungAus>[0][number]>(`/groups/${id}/members`, 200),
      leitungsRollen(),
    ]);
    const b = belegungAus(mitglieder, undefined, leitung);
    return alleAngemeldeten(b);
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return null;
    throw e;
  }
}

export interface AnmeldeEinstellungen {
  maxPlaetze: number | null;
  warteliste: boolean;
  /** ISO-Zeitpunkte; ohne Beginn nimmt ChurchTools keine Anmeldung an (A0). */
  ab: string | null;
  bis: string | null;
}

/** Zeitraum, Plätze, Warteliste – Felder der ChurchTools-Gruppe, flach geschickt (gemessen), nachgelesen. */
export async function speichereAnmeldung(id: number, a: AnmeldeEinstellungen): Promise<void> {
  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: json({
      maxMembers: a.maxPlaetze,
      allowWaitinglist: a.warteliste,
      signUpOpeningDate: a.ab,
      signUpClosingDate: a.bis,
    }),
  });
  const s = (await gruppe(id)).settings ?? {};
  const gleich = (x: string | null | undefined, y: string | null) =>
    (x ? Date.parse(x) : null) === (y ? Date.parse(y) : null);
  if (
    (s.maxMembers ?? null) !== a.maxPlaetze ||
    (s.allowWaitinglist ?? false) !== a.warteliste ||
    !gleich(s.signUpOpeningDate, a.ab) ||
    !gleich(s.signUpClosingDate, a.bis)
  ) {
    throw new NichtUebernommen('Zeitraum, Plätze oder Warteliste');
  }
}

/** **Nur die Personen-Grenze** (G3, „höchstens … Anmeldungen“) – Zeitraum und Warteliste bleiben, nachgelesen. */
export async function setzeMaxMembers(id: number, max: number | null): Promise<void> {
  await ctAnfrage(`/groups/${id}`, { method: 'PATCH', body: json({ maxMembers: max }) });
  if (((await gruppe(id)).settings?.maxMembers ?? null) !== max)
    throw new NichtUebernommen('die Grenze der Anmeldung');
}

/**
 * **Plätze und Warteliste aus einer eigenen Vorlage übernehmen** (A5c) – an der neuen Gruppe, über `speichereAnmeldung`
 * (flach geschickt, nachgelesen, wirft `NichtUebernommen`). Der Zeitraum (ab/bis) bleibt, wie er ist: frisch gelesen und
 * unverändert zurückgeschickt – er gehört zum Datum, nicht zur Vorlage. Steht schon dasselbe da (neue Veranstaltung:
 * unbegrenzt, keine Warteliste), wird nichts geschrieben.
 */
export async function plaetzeUebernehmen(id: number, p: VorlagenPlaetze): Promise<void> {
  const jetzt = await anmeldungVon(id);
  if (jetzt.maxPlaetze === p.max && jetzt.warteliste === p.warteliste) return;
  await speichereAnmeldung(id, { ...jetzt, maxPlaetze: p.max, warteliste: p.warteliste });
}

/** Sind neue Anmeldungen zuerst angefragt, und hält eine Anfrage ihren Platz frei (H3)? Frisch gelesen. */
export async function anfrageRegelVon(id: number): Promise<AnfrageRegel> {
  return anfrageRegelAus((await gruppe(id)).settings);
}

/** Liest Zeitraum, Plätze, Warteliste. */
export async function anmeldungVon(id: number): Promise<AnmeldeEinstellungen> {
  const s = (await gruppe(id)).settings ?? {};
  return {
    maxPlaetze: s.maxMembers ?? null,
    warteliste: s.allowWaitinglist ?? false,
    ab: s.signUpOpeningDate ?? null,
    bis: s.signUpClosingDate ?? null,
  };
}

/** Entwurf → aktiv. Ab jetzt sehen Gäste die Anmeldung (sobald der Zeitraum begonnen hat). */
export async function freigeben(id: number): Promise<void> {
  await setzeStatus(id, STATUS.freigegeben);
}

// ── Anmelden vorbereiten (A6-2, #548) ──────────────────────────────────────────────────────────

/** Status, Standorte, Bereiche der Gemeinde – zur Wahl der Vorgaben für neue Personen. */
export async function stammdaten(): Promise<Stammdaten> {
  const [status, standorte, bereiche] = await Promise.all([
    ctDaten<Stammdatum[]>('/statuses'),
    ctDaten<Stammdatum[]>('/campuses'),
    ctDaten<Stammdatum[]>('/departments'),
  ]);
  return { status: status ?? [], standorte: standorte ?? [], bereiche: bereiche ?? [] };
}

/** Die angemeldete Person (`/whoami`, mit der Unterscheidung abgemeldet/vorübergehend aus `angemeldeteId`). */
export async function meineId(): Promise<number> {
  return angemeldeteId(await ctDaten<unknown>('/whoami'));
}

export interface LeitungsKandidat {
  personId: number;
  name: string;
  /** Ist schon Leitung dieser Anmeldung. */
  leitung: boolean;
}

export interface MitgliedRoh {
  personId?: number;
  groupTypeRoleId?: number;
  groupMemberStatus?: string;
  /** Gesetzt = beendet; der Status bleibt dabei „active“. */
  memberEndDate?: string | null;
  person?: { title?: string; domainAttributes?: { firstName?: string; lastName?: string } };
}

/** Der Name einer Person aus einer Mitgliedschaft – auch die Nachweise zeigen ihre Vertrauenspersonen so. */
export const personName = (m: MitgliedRoh) => {
  const d = m.person?.domainAttributes;
  return (`${d?.firstName ?? ''} ${d?.lastName ?? ''}`.trim() || m.person?.title) ?? '';
};

/** Die Leiter-Rolle der Gruppenart (`type: 'leader'`, gemessen: „Anmeldung“ → 35). */
interface RolleRoh {
  id: number;
  groupTypeId: number;
  type?: string;
  isLeader?: boolean;
  isDefault?: boolean;
}
const istLeitung = (r: RolleRoh) => r.type === 'leader' || r.isLeader === true;

/** **Die Leitungsrollen** (alle Gruppenarten) – sie zählen nicht als Teilnehmer (`belegungAus`, #623). */
export async function leitungsRollen(): Promise<Set<number>> {
  const rollen = await gemerkt<RolleRoh[]>('/group/roles');
  return new Set(rollen.filter(istLeitung).map((r) => r.id));
}

/**
 * **Wer Leitung einer Veranstaltung ist** (R2-1) – die Personennummern der Mitglieder in einer Leitungsrolle
 * (`leitungsRollen`, dieselbe Regel wie die Liste der Anmeldungen und die Zählung, die Leitung nehmen sie heraus). Sortiert,
 * jede Nummer einmal, höchstens `LEITUNG_MAX`. Wirft bei jedem Fehler (auch 403) – der Aufrufer behält dann seine bisherige
 * Angabe (`mitGemeindeAngaben`).
 */
export async function leitungVon(id: number): Promise<number[]> {
  const [mitglieder, rollen] = await Promise.all([
    ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`, 200),
    leitungsRollen(),
  ]);
  const ids = new Set<number>();
  for (const m of mitglieder)
    if (typeof m.personId === 'number' && rollen.has(m.groupTypeRoleId ?? -1) && !m.memberEndDate)
      ids.add(m.personId);
  return [...ids].sort((a, b) => a - b).slice(0, LEITUNG_MAX);
}

export async function leiterRolle(gruppenart: number): Promise<number> {
  const rollen = await gemerkt<RolleRoh[]>('/group/roles');
  const r = rollen.find((x) => x.groupTypeId === gruppenart && istLeitung(x));
  if (!r) throw new ApiError(422, 'Die Gruppenart dieser Veranstaltung hat keine Leiter-Rolle.');
  return r.id;
}

/**
 * **Die Rolle der Teilnehmenden** (A7-4) – wie ChurchTools beim Anmelden: die eingestellte Rolle der Gruppe, sonst die
 * Standardrolle der Gruppenart (gemessen A6: „Anmeldung“ → 32 participant).
 */
export async function teilnehmerRolle(id: number): Promise<number> {
  const g = await gruppe(id);
  if (typeof g.settings?.signUpOverrideRoleId === 'number') return g.settings.signUpOverrideRoleId;
  const rollen = (await gemerkt<RolleRoh[]>('/group/roles')).filter(
    (r) => r.groupTypeId === Number(g.information?.groupTypeId) && !istLeitung(r),
  );
  const r = rollen.find((x) => x.isDefault) ?? rollen.find((x) => x.type === 'participant');
  if (!r)
    throw new ApiError(422, 'Die Gruppenart dieser Veranstaltung hat keine Teilnehmer-Rolle.');
  return r.id;
}

/**
 * **Vorgaben für neue Personen** (A7-4) – Status, Standort, Bereich, wie beim Anmelden über das Formular
 * (`anmeldenVorbereiten`). Fehlt etwas, legt die Anmeldung von Hand keine Person an.
 */
export async function neuePersonVorgaben(id: number): Promise<NeuePersonVorgaben | null> {
  const n = (await gruppe(id)).settings?.newMember;
  return typeof n?.statusId === 'number' &&
    typeof n.campusId === 'number' &&
    typeof n.departmentId === 'number'
    ? { statusId: n.statusId, campusId: n.campusId, departmentId: n.departmentId }
    : null;
}

/**
 * **Wer Leitung werden kann** (Alwin, 14.10.2026: „beim Freigeben auswählen“) – die Mitglieder des Teams, dazu wer
 * schon Leitung dieser Anmeldung ist. Wie viele man im Team sieht, entscheiden die Rechte in ChurchTools (gemessen
 * A0: Teilnehmende sehen nur sich selbst).
 */
export async function leitungsKandidaten(id: number): Promise<LeitungsKandidat[]> {
  const g = await gruppe(id);
  const rolle = await leiterRolle(Number(g.information?.groupTypeId));
  const team = await teamVon(id);
  const [hier, imTeam] = await Promise.all([
    ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`),
    team ? ctAlleSeiten<MitgliedRoh>(`/groups/${team.id}/members`) : Promise.resolve([]),
  ]);
  const liste = new Map<number, LeitungsKandidat>();
  for (const m of [...imTeam, ...hier]) {
    if (typeof m.personId !== 'number' || m.memberEndDate) continue;
    const leitung = hier.some(
      (x) => x.personId === m.personId && x.groupTypeRoleId === rolle && !x.memberEndDate,
    );
    liste.set(m.personId, { personId: m.personId, name: personName(m), leitung });
  }
  return [...liste.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/**
 * **Anmelden vorbereiten** – was ChurchTools vor der ersten Anmeldung braucht (gemessen 14.10.2026):
 * 1. fehlende Systemfelder (z. B. „Angemeldet von“ bei älteren Veranstaltungen),
 * 2. die gewählte Leitung (Rolle `leader`),
 * 3. die Vorgaben für neue Personen – **flach** als `newPersonStatusId/CampusId/DepartmentId`
 *    (`newMember: {…}` meldet 200 und speichert nichts).
 * Jeder Schritt wird nachgelesen.
 */
export async function anmeldenVorbereiten(
  id: number,
  leitung: number[],
  v: NeuePersonVorgaben,
): Promise<void> {
  if (leitung.length === 0)
    throw new ApiError(422, 'Bitte mindestens eine Person als Leitung wählen.');
  await systemfelderNachziehen(id);
  // Sicherheitsnetz für Kopien und alte Veranstaltungen, die vor dieser Regel entstanden sind.
  await ohneBestaetigungsmail(id);

  const g = await gruppe(id);
  const rolle = await leiterRolle(Number(g.information?.groupTypeId));
  // Wer schon dabei ist, wird geändert (PATCH), alle anderen angelegt (PUT mit `only_add`) – gemessen 28.10.2026:
  // PATCH legt nichts an, und Ändern per PUT ist veraltet und löscht dabei Kommentar und Enddatum.
  const dabei = new Map(
    (await ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`)).map((m) => [m.personId, m]),
  );
  for (const personId of leitung)
    await (dabei.has(personId) ? mitgliedAendern : mitgliedAnlegen)(id, personId, {
      groupTypeRoleId: rolle,
      groupMemberStatus: 'active',
      ...wiederOffen(dabei.get(personId)),
    });
  const mitglieder = await ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`);
  if (
    !leitung.every((p) =>
      mitglieder.some((m) => m.personId === p && m.groupTypeRoleId === rolle && !m.memberEndDate),
    )
  )
    throw new NichtUebernommen('die Leitung');

  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: json({
      newPersonStatusId: v.statusId,
      newPersonCampusId: v.campusId,
      newPersonDepartmentId: v.departmentId,
    }),
  });
  const n = (await gruppe(id)).settings?.newMember;
  if (
    n?.statusId !== v.statusId ||
    n?.campusId !== v.campusId ||
    n?.departmentId !== v.departmentId
  )
    throw new NichtUebernommen('die Vorgaben für neue Personen');

  // R2-1: Die Leitung steht jetzt fest. Ihre Nummern gehören in die öffentlichen Einstellungen (`mitGemeindeAngaben`) –
  // hier ausdrücklich nachziehen, statt zu hoffen, dass ein späterer Schritt des Freigebens (Mails, Pflichtfelder – je nach
  // Recht übersprungen) die Einstellungen ohnehin schreibt.
  await einstellungenSchreiben(id, await einstellungenVon(id));
}

/**
 * **Nimmt ChurchTools jetzt Anmeldungen an?** So, wie Gäste es sehen: `/publicgroups/{id}` ohne Login. Leer = ja.
 * Antwortet ChurchTools nicht, kommt der Fehler hoch – „vorübergehend“ ist kein „alles fehlt“.
 */
export async function anmeldeBedingungen(id: number): Promise<string[]> {
  const r = await fetch(`${ctBasis()}/api/publicgroups/${id}`, { credentials: 'omit' });
  if (r.status === 401 || r.status === 403)
    return [
      'Die Veranstaltung ist für Gäste nicht lesbar (nicht freigegeben oder nicht öffentlich).',
    ];
  if (!r.ok) throw new ApiError(r.status, 'ChurchTools antwortet gerade nicht.');
  const j = (await r.json()) as { data?: { signUpConditions?: Record<string, unknown> } };
  return fehlendeBedingungen(j.data?.signUpConditions);
}

// ── Verwalten: umbenennen, Status, verschieben, Archiv, löschen (A4-Nachtrag) ───────────────────

/** Status einer ChurchTools-Gruppe: 1 aktiv (= freigegeben), 2 Entwurf, 3 archiviert. */
export const STATUS = { freigegeben: 1, entwurf: 2, archiviert: 3 } as const;

const STATUS_WAS: Record<number, string> = {
  1: 'die Freigabe',
  2: 'den Entwurf-Status',
  3: 'das Archivieren',
};

/**
 * **Status setzen** – freigeben, Freigabe zurücknehmen, archivieren, wiederherstellen. Darf, wer einrichten
 * darf (gemessen 13.10.2026: Organisator 200 für 1 ↔ 2 ↔ 3). Nachgelesen.
 *
 * **Freigeben macht die Gruppe auch für Gäste lesbar** (`visibility: 'public'`, A6-1 #542): Ohne das liefert
 * `/publicgroups/{id}` ohne Login 403, auch bei Status 1 – das öffentliche Formular bliebe leer (gemessen
 * 14.10.2026; `isPublic` allein ignoriert ChurchTools still, A5). Eine Liste aller öffentlichen Gruppen gibt es
 * nicht, gefunden wird die Anmeldung nur über ihren Link. Hier und nicht nur in `freigeben`, weil auch
 * „Verwalten“ und „Rückgängig“ über diese Funktion freigeben.
 */
export async function setzeStatus(id: number, statusId: number): Promise<void> {
  const fuerGaeste = statusId === STATUS.freigegeben;
  await ctAnfrage(`/groups/${id}`, {
    method: 'PATCH',
    body: json(
      fuerGaeste ? { groupStatusId: statusId, visibility: 'public' } : { groupStatusId: statusId },
    ),
  });
  const g = await gruppe(id);
  if (g.information?.groupStatusId !== statusId)
    throw new NichtUebernommen(STATUS_WAS[statusId] ?? 'den Status');
  if (fuerGaeste && g.settings?.visibility !== 'public')
    throw new NichtUebernommen('die Freigabe für Gäste (öffentlich lesbar)');
}

/**
 * **Umbenennen** (flach im PATCH, gemessen: Organisator 200). Nachgelesen. Steht der alte Name im
 * Verwendungszweck, zieht er mit (`zweckMitNeuemNamen`) – auch beim Zurückbenennen über „Rückgängig“.
 */
export async function umbenennen(id: number, name: string): Promise<void> {
  const neu = name.trim();
  if (!neu) throw new ApiError(422, 'Der Name darf nicht leer sein.');
  const vorher = await gruppe(id);
  await ctAnfrage(`/groups/${id}`, { method: 'PATCH', body: json({ name: neu }) });
  if ((await gruppe(id)).name !== neu) throw new NichtUebernommen('den neuen Namen');
  const e = einstellungenLesen(vorher.information?.note);
  if (!e) return;
  const zweck = zweckMitNeuemNamen(e.bezahlung.zweck, vorher.name, neu);
  if (zweck !== e.bezahlung.zweck)
    await einstellungenSchreiben(id, { ...e, bezahlung: { ...e.bezahlung, zweck } });
}

/** Die Obergruppe (das Team) einer Veranstaltung – auch einer archivierten (gemessen). */
export async function teamVon(id: number): Promise<{ id: number; name: string } | null> {
  const eltern = await ctDaten<{ title?: string; domainIdentifier?: string }[]>(
    `/groups/${id}/parents`,
  );
  const e = eltern[0];
  return e ? { id: Number(e.domainIdentifier), name: (e.title ?? '').trim() } : null;
}

/**
 * **In ein anderes Team verschieben** – erst die neue Obergruppe dazu, dann die alte weg (so hängt die
 * Veranstaltung nie ohne Team). Nur Gruppen-Admins (`darfVerschiebenUndLoeschen`). Nachgelesen.
 */
export async function verschieben(id: number, vonTeam: number, nachTeam: number): Promise<void> {
  if (vonTeam === nachTeam) return;
  await ctAnfrage(`/groups/${id}/parents/${nachTeam}`, { method: 'PUT' });
  await ctAnfrage(`/groups/${id}/parents/${vonTeam}`, { method: 'DELETE' });
  if ((await teamVon(id))?.id !== nachTeam) throw new NichtUebernommen('das neue Team');
}

/** Darf die angemeldete Person verschieben und endgültig löschen? (nur Gruppen-Admins) */
export async function istGruppenAdmin(): Promise<boolean> {
  return darfVerschiebenUndLoeschen((await globaleRechte()).churchdb);
}

export interface Archiviert {
  id: number;
  name: string;
  team: string | null;
  /** Erster Tag (Ortszeit), falls ein Termin gewählt war. */
  tag: string | null;
}

/**
 * **Das Archiv** – archivierte Veranstaltungen, die man sehen darf. Archivierte Gruppen stehen weder in
 * `children` noch in `hierarchies` (gemessen), wohl aber in `/groups` mit Status-Filter.
 */
export async function archivListe(artId: number): Promise<Archiviert[]> {
  const roh = await ctAlleSeiten<GruppeRoh>(
    `/groups?group_status_ids[]=${STATUS.archiviert}&group_type_ids[]=${artId}`,
    200,
  );
  const liste: Archiviert[] = [];
  for (const g of roh) {
    const e = einstellungenLesen(g.information?.note);
    if (!e) continue;
    const team = await teamVon(g.id).catch(() => null);
    liste.push({
      id: g.id,
      name: g.name,
      team: team?.name ?? null,
      tag: e.termin?.beginn.slice(0, 10) ?? null,
    });
  }
  return liste.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/**
 * **Darf die angemeldete Person diese Veranstaltung endgültig löschen?** (A9-4, D4) – über den Probelauf von ChurchTools
 * (`DELETE …?dry_run=true`), der nichts löscht. Gemessen 04.11.2026 (Achte Runde): Leitung → 403, Admin → 409 mit der
 * Liste der Verweise. So sieht den Knopf genau, wer kann – auch wenn das Recht nur für einzelne Gruppen gilt. Antwortet
 * ChurchTools anders (z. B. vorübergehend nicht), gilt „nein“: Dann bleibt der Weg über das Archiv, nichts geht verloren.
 */
export async function darfEndgueltigLoeschen(id: number): Promise<boolean> {
  try {
    await ctAnfrage(`/groups/${id}?dry_run=true`, { method: 'DELETE' });
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) return true;
    if (!(e instanceof ApiError && e.status === 403))
      console.warn('Lösch-Probelauf ohne klare Antwort', id, e);
    return false;
  }
}

/** Wie viele Anmeldungen (mit Platz, angefragt oder wartend) die Veranstaltung noch hat – wer über den Link abgesagt hat, nicht. */
export async function anmeldungenIn(id: number): Promise<number> {
  const [mitglieder, rolle] = await Promise.all([
    ctAlleSeiten<{ groupTypeRoleId?: number; groupMemberStatus?: string }>(
      `/groups/${id}/members`,
      200,
    ),
    teilnehmerRolle(id),
  ]);
  return mitglieder.filter((m) => m.groupTypeRoleId === rolle && m.groupMemberStatus !== VORGEMERKT)
    .length;
}

/**
 * **Endgültig löschen** – aus dem Archiv oder (A9-4, D3) wenn keine Anmeldungen mehr da sind (nach dem Löschdatum hat
 * ChurchTools sie entfernt; ihre Antworten stehen aber noch im Verlauf der Gruppe). Darf in ChurchTools nur ein Admin
 * (`darfEndgueltigLoeschen`). Löscht die Gruppe samt Verlauf; ChurchTools kann das nicht zurückholen. Nachgeprüft:
 * Danach muss die Gruppe 404 liefern.
 */
export async function loeschenEndgueltig(id: number): Promise<void> {
  if (
    (await gruppe(id)).information?.groupStatusId !== STATUS.archiviert &&
    (await anmeldungenIn(id)) > 0
  )
    throw new ApiError(
      409,
      'Endgültig löschen geht nur aus dem Archiv – oder wenn ChurchTools die Anmeldungen schon gelöscht hat.',
    );
  await ctAnfrage(`/groups/${id}`, { method: 'DELETE' });
  const noch = await gruppe(id).then(
    () => true,
    (e: unknown) => !(e instanceof ApiError && e.status === 404),
  );
  if (noch) throw new NichtUebernommen('das Löschen');
  // E129: Mit der Beschreibung verschwanden früher auch die Ansichten – jetzt stehen sie in der Ablage. Wirft nie.
  await ansichtenWeg(id);
  await einteilungenWeg(id);
}

// ── Rückgängig ──────────────────────────────────────────────────────────────────────────────────

/**
 * **Der Stand einer Veranstaltung, wie sie die Seite zeigt** – für „Rückgängig“ (Alwin, 13.10.2026: „immer
 * mit Warnungen und Rückgängig-Knöpfen“). Eine Stelle für alle Fenster: Wer speichert, merkt sich vorher
 * diesen Stand; „Rückgängig“ schreibt ihn mit `wiederherstellen` zurück.
 */
export interface Stand {
  name: string;
  statusId: number;
  einstellungen: OeffentlicheEinstellungen;
  anmeldung: AnmeldeEinstellungen;
  /** Für wen (L3) – ohne Angabe bleibt es beim Zurückschreiben, wie es ist. */
  fuerWen?: FuerWenWahl;
  /** Wie Anfragen behandelt werden (H3) – zurück über `standZurueck`. */
  anfragen?: AnfrageRegel;
}

/**
 * **Einen früheren Stand zurückschreiben** – Name, Status, Einstellungen, Zeitraum/Plätze/Warteliste; jeder
 * Teil über die Funktion, die ihn auch sonst schreibt (und nachliest). Nur was sich unterscheidet, wird
 * geschrieben. Ein im Kalender neu angelegter Termin bleibt bestehen – zurück geht nur die Auswahl.
 */
export async function wiederherstellen(id: number, alt: Stand): Promise<void> {
  const jetzt = await gruppe(id);
  if (jetzt.name !== alt.name) await umbenennen(id, alt.name);
  const e = einstellungenLesen(jetzt.information?.note);
  if (!e || einstellungenPacken(e) !== einstellungenPacken(alt.einstellungen))
    await einstellungenSchreiben(id, alt.einstellungen);
  const a = await anmeldungVon(id);
  if (JSON.stringify(a) !== JSON.stringify(alt.anmeldung))
    await speichereAnmeldung(id, alt.anmeldung);
  if (alt.fuerWen && !gleicheWahl(wahlAus(jetzt.information), alt.fuerWen))
    await speichereFuerWen(id, alt.fuerWen);
  if (jetzt.information?.groupStatusId !== alt.statusId) await setzeStatus(id, alt.statusId);
}

// ── Kalender ────────────────────────────────────────────────────────────────────────────────────

export interface Kalender {
  id: number;
  name: string;
  /** Darf man hier Termine anlegen? (`churchcal["edit category"]`) */
  schreiben: boolean;
}

export async function kalenderListe(): Promise<Kalender[]> {
  const [liste, global] = await Promise.all([
    ctDaten<{ id: number; name: string }[]>('/calendars'),
    globaleRechte(),
  ]);
  const ids = schreibbareKalender(global);
  return liste
    .map((k) => ({ id: k.id, name: k.name, schreiben: ids.has(k.id) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/** Termine eines Kalenders im Zeitraum (`von`/`bis` als `YYYY-MM-DD`); Serien liefern ihr berechnetes Datum. */
export async function termineIn(kalenderId: number, von: string, bis: string): Promise<CtTermin[]> {
  const roh = await ctDaten<
    { base?: CtTermin; calculated?: { startDate?: string; endDate?: string } }[]
  >(terminPfad(kalenderId, von, bis));
  return roh
    .filter((t) => t.base)
    .map((t) => ({
      ...t.base!,
      startDate: t.calculated?.startDate ?? t.base!.startDate,
      endDate: t.calculated?.endDate ?? t.base!.endDate,
    }));
}

/**
 * **Neuen Termin anlegen** – mit dem Link zur Anmeldung. Nur bei eigenen Terminen: `PUT` ersetzt einen
 * Termin ganz (gemessen) und würde an fremden Terminen Räume, Dienste oder Bild verlieren.
 */
export async function legeTerminAn(t: {
  kalenderId: number;
  titel: string;
  beginn: string;
  ende: string;
  ort: string;
  /** Der Link zur Anmeldung (`anmeldeLink`) – `null`, solange die Gemeinde keine Formular-Seite hat. */
  link: string | null;
  zeitzone: string;
}): Promise<CtTermin> {
  const neu = await ctAnfrage<{ data?: CtTermin }>(`/calendars/${t.kalenderId}/appointments`, {
    method: 'POST',
    body: json({
      calendarId: t.kalenderId,
      title: t.titel,
      startDate: utcAus(t.beginn, t.zeitzone),
      endDate: utcAus(t.ende, t.zeitzone),
      isInternal: false,
      ...(t.link ? { link: t.link } : {}),
      // Der Ort heißt in ChurchTools `address.name` – `meetingAt` ist ein veralteter Alias (gemessen 23.11.2026, #1161).
      address: t.ort ? { name: t.ort } : null,
    }),
  });
  const id = neu?.data?.id;
  if (typeof id !== 'number') throw new NichtUebernommen('den Termin');
  const gelesen = await ctDaten<{ appointment?: { base?: CtTermin } & CtTermin }>(
    `/calendars/${t.kalenderId}/appointments/${id}`,
  );
  const base = gelesen.appointment?.base ?? gelesen.appointment;
  if (!base || Date.parse(base.startDate) !== Date.parse(utcAus(t.beginn, t.zeitzone))) {
    throw new NichtUebernommen('den Termin');
  }
  return base;
}

/**
 * **Den gewählten Termin im Kalender lesen** (K1, gemessen 05.11.2026): über seine Nummer – der Kalender im Pfad ist
 * dabei gleich, ChurchTools liefert ihn auch nach einem Wechsel des Kalenders. Ältere Einstellungen ohne Kalender nehmen
 * den ersten. `null` heißt gelöscht (404 „not found“); alles andere kann vorübergehend sein und wirft.
 */
async function terminGelesen(t: TerminAngabe): Promise<CtTerminEinzeln | null> {
  const kalender = t.kalenderId ?? (await kalenderListe())[0]?.id;
  if (kalender === undefined) throw new ApiError(422, 'Es gibt keinen Kalender.');
  try {
    return await ctDaten<CtTerminEinzeln>(`/calendars/${kalender}/appointments/${t.terminId}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/**
 * **Termin aus dem Kalender nachziehen** (K1, V1/V2) – beim Öffnen der Veranstaltung, wer sie bearbeiten darf. Wurde
 * der Termin im Kalender verschoben (Datum, Ort, Kalender), werden die Einstellungen angepasst; ist Datum oder Ort anders,
 * merken sie sich den Stand von vorher für den Hinweis oben (`terminVerschoben`). Gelöscht oder bei einer Serie die
 * Wiederholung weg: nichts schreiben, das Datum bleibt (V3, V7). Ohne Termin aus dem Kalender: `null`.
 */
export async function terminNachziehen(
  id: number,
  zeitzone: string,
): Promise<{ vergleich: KalenderVergleich; einstellungen: OeffentlicheEinstellungen } | null> {
  const e = await einstellungenVon(id);
  const t = e.termin;
  if (!t?.terminId) return null;
  const vergleich = terminImKalender(t, await terminGelesen(t), zeitzone);
  if (vergleich.art !== 'geaendert') return { vergleich, einstellungen: e };
  const einstellungen = await aendereEinstellungen(id, (x) => ({
    ...x,
    termin: vergleich.neu,
    ...(vergleich.sichtbar
      ? {
          terminVerschoben: {
            vorher: { beginn: t.beginn, ende: t.ende, ort: t.ort },
            am: new Date().toISOString(),
          },
        }
      : {}),
  }));
  return { vergleich, einstellungen };
}

/** Alle Veranstaltungen eines Teams (auch vergangene) – Auswahl für „wie eine frühere“. */
export async function veranstaltungenVon(teamId: number): Promise<{ id: number; name: string }[]> {
  const kinder = await ctAlleSeiten<{
    title?: string;
    domainIdentifier?: string;
    domainAttributes?: { note?: string | null };
  }>(`/groups/${teamId}/children`);
  return kinder
    .filter((k) => einstellungenLesen(k.domainAttributes?.note) !== null)
    .map((k) => ({ id: Number(k.domainIdentifier), name: (k.title ?? '').trim() }));
}

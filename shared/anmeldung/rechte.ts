/**
 * **Was darf die angemeldete Person?** (A3, #486) – entschieden wird an den Rechten, die ChurchTools
 * selbst meldet, nicht am Rollennamen: Organisatoren sind in ChurchTools keine „Leitung“, dürfen aber
 * anlegen und einrichten (Alwin, 12.10.2026). Gemessen an der Test-Instanz:
 * - `GET /permissions/internal/groups/{team}` → `+create group`: Liste der Gruppenart-Nummern, die man
 *   unter dem Team anlegen darf (Organisator: `[5]`), sonst `0`;
 * - Admins haben dort `0`, aber global `administer groups: true` (`GET /permissions/global`);
 * - in einer Veranstaltung: `+edit group infos` (Beschreibung = unsere Einstellungen) und
 *   `+edit group basic settings` (Plätze, Zeitraum **und** Status – in ChurchTools ein Schalter).
 */
import { STUFE_ANTWORTEN } from './felder';

type Rechte = Record<string, unknown> | null | undefined;

/** `administer groups` aus `GET /permissions/global` → `churchdb`. */
export function verwaltetGruppen(global: Rechte): boolean {
  return global?.['administer groups'] === true;
}

/** Darf man unter diesem Team eine Gruppe der Art `typId` anlegen? */
export function darfAnlegen(teamRechte: Rechte, global: Rechte, typId: number): boolean {
  if (verwaltetGruppen(global)) return true;
  const erlaubt = teamRechte?.['+create group'];
  return Array.isArray(erlaubt) && erlaubt.map(Number).includes(typId);
}

/**
 * **Darf man eine Veranstaltung in ein anderes Team verschieben oder endgültig löschen?** (A4-Nachtrag,
 * gemessen 13.10.2026): Nur Gruppen-Admins – ein Organisator bekommt bei `PUT/DELETE /groups/{id}/parents/…`
 * und `DELETE /groups/{id}` ein 403, und ChurchTools meldet dafür kein eigenes Recht je Gruppe.
 * Umbenennen, Freigabe zurücknehmen und Archivieren gehen mit `darfEinrichten`.
 */
export function darfVerschiebenUndLoeschen(global: Rechte): boolean {
  return verwaltetGruppen(global);
}

/** Darf man die Veranstaltung einrichten (Einstellungen, Plätze, Zeitraum) und freigeben? */
export function darfEinrichten(rechte: Rechte, global: Rechte): boolean {
  if (verwaltetGruppen(global)) return true;
  return rechte?.['+edit group infos'] === true && rechte?.['+edit group basic settings'] === true;
}

/**
 * **Darf man die Anmeldungen bearbeiten?** (Alwin, 31.12.2026: „Ja, freischalten“) – das engere Recht: „bezahlt“, Betrag,
 * nachrücken, absagen, zurückholen, „Person dazu“ und Von Hand. Einstellungen, Ansichten, Rundmail und die Grenze bleiben bei
 * `darfEinrichten`; wer das darf, darf auch dies.
 *
 * Alles zusammen oder nichts: Eine Absage schreibt Felder **und** entfernt, „Rückgängig“ nimmt wieder auf. Gemessen als
 * Mitarbeiter (A2, 12.10.2026; H3, 30.12.2026). Die Stufe der Felder muss die der Antworten sein – Kontakt und Unterschrift
 * gehen beim Absagen an die Nächste. „Gruppenmitgliedschaften bearbeiten“ meldet ChurchTools unter mehreren Namen zugleich
 * (gemessen: `+edit groupmemberstatus`, A2; `+edit basic group memberships`, S5-3); einer genügt.
 */
export function darfBearbeiten(rechte: Rechte, global: Rechte): boolean {
  if (darfEinrichten(rechte, global)) return true;
  return (
    Number(rechte?.['+see persons'] ?? 0) >= 1 &&
    Number(rechte?.['+edit group member fields'] ?? 0) >= STUFE_ANTWORTEN &&
    (rechte?.['+edit groupmemberstatus'] === true ||
      rechte?.['+edit basic group memberships'] === true) &&
    rechte?.['+add person'] === true &&
    rechte?.['+remove from group'] === true
  );
}

/**
 * **Sieht man alle Anmeldungen samt Anmelde-Nr.?** (G3) – vor jedem Zählen, das etwas ändert. ChurchTools antwortet ohne
 * „Gruppenmitglieder sehen“ nicht mit 403, sondern mit **200 und leerer Liste** (gemessen 27.11.2026, M11): „0 Anmeldungen“
 * würde eine volle Veranstaltung wieder öffnen. Das Recht steht als Stufe da (0 = keine, bei den Teams 3, gemessen A2).
 *
 * Ohne „Gruppenmitgliedsfelder sehen“ sind die Felder aller leer (M11) – dann fehlt die Anmelde-Nr. Das entscheidet
 * `felderDa` an den Daten. ChurchTools nennt das Recht zwar auch hier (`+see group member fields`: Mitarbeiter 3, ohne Rechte
 * 0, gemessen 30.12.2026, H4), aber die Daten zeigen direkt, ob die Anmelde-Nr. da ist. Im Zweifel nein.
 */
export function siehtAnmeldungenDerGruppe(
  rechte: Rechte,
  global: Rechte,
  felderDa: boolean,
): boolean {
  if (verwaltetGruppen(global)) return true;
  return Number(rechte?.['+see persons'] ?? 0) >= 1 && felderDa;
}

/**
 * **Darf man die Abläufe (Routinen) einrichten?** (A9-1) – Recht „Routinen verwalten“ (`+admin routines`) in der
 * Veranstaltung, oder Gruppen-Admin. Gemessen 24.10.2026: Die Leitung der Anmeldegruppe selbst hat es nicht (`POST
 * /routines` → 403), die Leitung des Teams laut Messung A2 schon. Ohne das Recht bleibt die Standard-Mail von ChurchTools.
 */
export function darfAblaeufe(rechte: Rechte, global: Rechte): boolean {
  if (verwaltetGruppen(global)) return true;
  return rechte?.['+admin routines'] === true;
}

/**
 * **Darf man Personen zu ChurchTools einladen?** (L5, E117) – in der Veranstaltung das gruppeninterne Recht `+invite person`
 * („Gruppenmitglieder zu ChurchTools einladen“, authId 10103; gemessen Test + Live 14.12.2026), oder global
 * `churchcore: invite persons`. Die Super-Admins bekommen beides als `true` gemeldet. Nur ein ausdrückliches `true` zählt.
 */
export function darfEinladen(rechte: Rechte, churchcore: Rechte): boolean {
  return rechte?.['+invite person'] === true || churchcore?.['invite persons'] === true;
}

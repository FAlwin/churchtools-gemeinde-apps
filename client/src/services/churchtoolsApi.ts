/**
 * Konkrete Backend-Endpunkte der Worship-App. Alle UI-Datenzugriffe laufen hierüber.
 */
import type { PunktStand } from '@shared/ct/ablaufZeile';
import type {
  AblaufQuelle,
  AblaufVorlage,
  AgendaItem,
  AgendaServiceOption,
  ArrangementAnsicht,
  ArrangementAuftrag,
  ArrangementFileEntry,
  AuthStatus,
  LiedAngelegt,
  LiedAnlegenAuftrag,
  LiedStammdaten,
  LiedStammdatenAnsicht,
  Service,
  SetlistSong,
  SongArrangementOption,
  SongCategory,
  SongLibraryEntry,
  SongSelectSong,
  SongSelectSuchergebnis,
  SongSource,
  SongTextTreffer,
  LiedtextVorschau,
  SongSelectLiedtext,
  SongVersion,
  UserCapabilities,
} from '@shared/types/index';
import type { SongUsageMap } from '@ui/lied/liedZugriff';
// Liegt seit LW1a (06.11.2026) bei der Liedwahl in `ui/lied`.
export type { SongUsageMap };
import { apiFetch, apiFetchBlob } from './api';
import { liedDateiPfad } from './apiBase';
import { istExtension, ohneServer } from './ctRuntime';
import type { BlattGruppe } from '@shared/ct/terminBlatt';
import type { NotenblattArt } from '@shared/ct/songselect';
import * as ext from './ctLesen';
import * as extSchreiben from './ctSchreiben';
import * as extSongSelect from './ctSongSelect';
import {
  istVorlage,
  type AblaufZiel,
  type GeloeschterPunkt,
  type NeuerPunkt,
  type PunktAenderung,
} from '@shared/ct/schreibKern';
import type { VorlagenStand } from '@shared/ct/ablaufVorlagenListe';
import type { CtAblaufVorlage } from '@shared/ct/typen';
import type { AblaufBestand, AblaufStand } from '@shared/ct/ablaufNeu';

// Die Weiche zur ChurchTools-Extension (#335): Lesende Aufrufe gehen dort über `ctLesen.ts`, schreibende
// über `ctSchreiben.ts` direkt an ChurchTools; was es dort (noch) nicht gibt, sagt `ohneServer`. Phase 3b
// kommt in Scheiben (Ablauf + Tempo, dann Lieder/Notenblätter), die Massenläufe (Statistik,
// Liedtext-Suche) bleiben der Server-Variante vorbehalten (Plan §6).

/**
 * Der Pfad der Punkt-Routen: ein Termin (`number`) oder eine Ablaufvorlage (`{ vorlageId }`, E10-V3b). Der Server hat für
 * beide dieselben Handler (`zielAus`); hier steht die Zuordnung Ziel → Pfad **einmal**.
 */
function agendaPfad(ziel: AblaufZiel): string {
  return istVorlage(ziel)
    ? `/api/ablauf-vorlagen/${ziel.vorlageId}/agenda`
    : `/api/services/${ziel}/agenda`;
}

export function login(email: string, password: string): Promise<AuthStatus> {
  if (istExtension) return ohneServer('Eine eigene Anmeldung');
  return apiFetch<AuthStatus>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logout(): Promise<AuthStatus> {
  if (istExtension) return ohneServer('Ein eigenes Abmelden (bitte in ChurchTools abmelden)');
  return apiFetch<AuthStatus>('/api/auth/logout', { method: 'POST' });
}

export function getMe(): Promise<AuthStatus> {
  if (istExtension) return ext.meinStatus();
  return apiFetch<AuthStatus>('/api/auth/me');
}

/**
 * ChurchTools hat geantwortet, aber die Person darf weder Lieder noch Abläufe sehen (#444) – ein
 * fehlendes Recht in ChurchTools, kein Aussetzer.
 */
export class KeineLiedRechte extends Error {
  constructor() {
    super('Dir fehlen in ChurchTools die Rechte für Lieder und Abläufe.');
    this.name = 'KeineLiedRechte';
  }
}

/** Rechte des angemeldeten Nutzers (steuert die sichtbare UI). */
export async function getCapabilities(): Promise<UserCapabilities> {
  const caps = istExtension
    ? await ext.meineRechte()
    : await apiFetch<UserCapabilities>('/api/capabilities');
  // ChurchTools liefert sporadisch alle Rechte-Zuordnungen leer (Struktur da, Werte []), obwohl
  // der Nutzer Zugriff hat. Das als transienten Fehler werfen → useCapabilities versucht
  // automatisch neu; hält es an, zeigt App.tsx den Fehlerschirm mit „Erneut versuchen".
  if (!caps.canViewSongs && !caps.canViewAgendas) {
    // Auch bei einer echten Antwort ohne Lied-Rechte wird geworfen – die automatischen Versuche
    // bleiben (ein Aussetzer löst sich so von selbst, #99). Erst danach entscheidet App.tsx am Typ,
    // welcher Text erscheint (#444).
    if (caps.keineLiedRechte) throw new KeineLiedRechte();
    throw new Error('Berechtigungen wurden unvollständig geladen – bitte erneut versuchen.');
  }
  return caps;
}

export function getServices(range?: { from?: string; to?: string }): Promise<Service[]> {
  if (istExtension) return ext.termine(range);
  const params = new URLSearchParams();
  if (range?.from) params.set('from', range.from);
  if (range?.to) params.set('to', range.to);
  const qs = params.toString();
  return apiFetch<Service[]>(`/api/services${qs ? `?${qs}` : ''}`);
}

/** Alle Ablaufpunkte eines Gottesdienstes (Lieder inkl. ChordPro). */
export function getAgenda(eventId: number): Promise<AgendaItem[]> {
  if (istExtension) return ext.ablauf(eventId);
  return apiFetch<AgendaItem[]>(`/api/services/${eventId}/setlist`);
}

/** Merkt den aktuellen Setlist-Stand als „gesehen" → entfernt das „geändert"-Badge (#143). */
export function markSetlistSeen(eventId: number): Promise<{ ok: boolean }> {
  if (istExtension) return ext.alsGesehenMerken(eventId);
  return apiFetch<{ ok: boolean }>(`/api/services/${eventId}/seen`, { method: 'POST' });
}

/** Aktueller Ablauf-Fingerabdruck (Live-Abgleich: billig, ohne ChordPro-Downloads). */
export function getSetlistVersion(eventId: number): Promise<{ hash: string }> {
  if (istExtension) return ext.ablaufStand(eventId);
  return apiFetch<{ hash: string }>(`/api/services/${eventId}/setlist/version`);
}

/** Speichert die neue Reihenfolge der Ablaufpunkte (Liste der Item-IDs in Wunschreihenfolge). */
export function reorderAgenda(
  ziel: AblaufZiel,
  order: number[],
  /** Die Reihenfolge vor dem Ziehen (E6-3c) – hat inzwischen jemand umsortiert, kommt 412. */
  gesehen?: number[],
): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.reihenfolge(ziel, order, gesehen);
  return apiFetch(`${agendaPfad(ziel)}/order`, {
    method: 'PATCH',
    body: JSON.stringify({ order, gesehen }),
  });
}

/** Legt einen neuen Ablaufpunkt an (Text/Überschrift/Lied). */
export function createAgendaItem(ziel: AblaufZiel, data: NeuerPunkt): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.punktNeu(ziel, data);
  return apiFetch(`${agendaPfad(ziel)}/items`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * Veranstaltungen ohne Ablauf aus diesen Kalendern (13.10.2026, Kalender seit 05.11.2026 aus dem Filter) – getrennt
 * von `getServices`, das weiter nur Termine mit Ablauf liefert.
 */
export function getServicesOhneAblauf(kalenderIds: readonly number[]): Promise<Service[]> {
  if (istExtension) return ext.termineOhneAblaufListe(kalenderIds);
  return apiFetch<Service[]>(`/api/services/ohne-ablauf?kalender=${kalenderIds.join(',')}`);
}

/** Die Ablauf-Vorlagen aus ChurchTools (13.10.2026). */
export function getAblaufVorlagen(): Promise<AblaufVorlage[]> {
  if (istExtension) return ext.ablaufVorlagen();
  return apiFetch<AblaufVorlage[]>('/api/ablauf-vorlagen');
}

/**
 * Die Seite „Ablaufvorlagen“ (E10-V3b): Liste nach Kalender und die Kalender – **frisch**, nie aus einem Zwischenspeicher
 * (nach jedem Schreiben wird neu gelesen). Auf dem Server und in der Erweiterung dieselbe Regel (`vorlagenStandAusRohdaten`).
 */
export function getVorlagenStand(): Promise<VorlagenStand> {
  if (istExtension) return ext.vorlagenStand();
  return apiFetch<VorlagenStand>('/api/ablauf-vorlagen/stand');
}

/** Eine Vorlage samt Punkten, **frisch** (E10-V3b). */
export function getVorlage(vorlageId: number): Promise<CtAblaufVorlage> {
  if (istExtension) return ext.vorlage(vorlageId);
  return apiFetch<CtAblaufVorlage>(`/api/ablauf-vorlagen/${vorlageId}`);
}

/** Legt eine leere Vorlage an und liefert ihre ID (E10-V3b). */
export function vorlageAnlegen(daten: { name: string; kalenderId: number }): Promise<number> {
  if (istExtension) return extSchreiben.vorlageNeu(daten);
  return apiFetch<{ id: number }>('/api/ablauf-vorlagen', {
    method: 'POST',
    body: JSON.stringify(daten),
  }).then((r) => r.id);
}

/** Benennt eine Vorlage um; die Punkte bleiben (E10-V3b). */
export async function vorlageUmbenennen(vorlageId: number, name: string): Promise<void> {
  if (istExtension) return extSchreiben.vorlageUmbenennen(vorlageId, name);
  await apiFetch(`/api/ablauf-vorlagen/${vorlageId}`, {
    method: 'PUT',
    body: JSON.stringify({ name }),
  });
}

/** Löscht eine Vorlage – kein Papierkorb; „schon weg“ ist kein Fehler (E10-V3b). */
export async function vorlageLoeschen(vorlageId: number): Promise<void> {
  if (istExtension) return extSchreiben.vorlageLoeschen(vorlageId);
  await apiFetch(`/api/ablauf-vorlagen/${vorlageId}`, { method: 'DELETE' });
}

/**
 * Den Ablauf eines Termins **als neue Vorlage** speichern (E10-V5) – liefert die ID der Vorlage. Regel und Nachlesen im Kern
 * (`ablaufAlsVorlage`); Erweiterung und Server tun dasselbe.
 */
export function vorlageAusTermin(
  eventId: number,
  daten: { name: string; kalenderId: number },
): Promise<number> {
  if (istExtension) return extSchreiben.vorlageAusTermin(eventId, daten);
  return apiFetch<{ id: number }>(`/api/services/${eventId}/agenda/als-vorlage`, {
    method: 'POST',
    body: JSON.stringify(daten),
  }).then((r) => r.id);
}

/**
 * **Eine vorhandene Vorlage** mit dem Ablauf eines Termins **ersetzen** (E10-V5). `gesehen` ist der Änderungsstempel, den
 * das Fenster beim Öffnen kannte – weicht er ab, kommt 412 statt eines stillen Überschreibens.
 */
export async function vorlageMitTerminErsetzen(
  vorlageId: number,
  eventId: number,
  gesehen?: string,
): Promise<void> {
  if (istExtension) return extSchreiben.vorlageMitTerminErsetzen(vorlageId, eventId, gesehen);
  await apiFetch(`/api/ablauf-vorlagen/${vorlageId}/aus-termin/${eventId}`, {
    method: 'PUT',
    body: JSON.stringify({ gesehen }),
  });
}

/** Einen Ablauf anlegen – aus einer Vorlage, als Kopie oder leer (13.10.2026). */
export function ablaufAnlegen(
  eventId: number,
  kalenderId: number,
  quelle: AblaufQuelle,
): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.ablaufNeu(eventId, kalenderId, quelle);
  return apiFetch(`/api/services/${eventId}/agenda`, {
    method: 'POST',
    body: JSON.stringify({ kalenderId, quelle }),
  });
}

/** Was die Nachfrage „Neu aufsetzen“ zeigt: Punkte und Termine, die denselben Ablauf teilen (E6-5b). */
export function ablaufBestand(eventId: number): Promise<AblaufBestand> {
  if (istExtension) return ext.ablaufBestand(eventId);
  return apiFetch<AblaufBestand>(`/api/services/${eventId}/agenda/bestand`);
}

/**
 * Einen bestehenden Ablauf neu aufsetzen (E6-5b) – `gesehen` ist der Stand der Nachfrage (`standAus`), `nurDieser`
 * löst bei geteiltem Ablauf erst die Verbindung.
 */
export function ablaufNeuAufsetzen(
  eventId: number,
  kalenderId: number | null,
  quelle: AblaufQuelle,
  gesehen: AblaufStand,
  nurDieser: boolean,
): Promise<{ ok: boolean }> {
  if (istExtension)
    return extSchreiben.ablaufNeuAufsetzen(eventId, kalenderId, quelle, gesehen, nurDieser);
  return apiFetch(`/api/services/${eventId}/agenda/neu`, {
    method: 'PUT',
    body: JSON.stringify({ kalenderId, quelle, gesehen, nurDieser }),
  });
}

/**
 * Die Dienste eines Termins fürs Termin-Blatt (E8-1b) – **nur in ChurchTools** (`null` auf dem eigenen Server: Der
 * NAS-Server ist für Neues nicht mehr eingeplant, das Blatt kommt dort ohne Dienste).
 */
export function getTerminDienste(eventId: number): Promise<BlattGruppe[] | null> {
  if (istExtension) return ext.terminDienste(eventId);
  return Promise.resolve(null);
}

/** Lädt die ChurchTools-Dienste (für die Verantwortlich-Chips). */
export function getAgendaServices(): Promise<AgendaServiceOption[]> {
  if (istExtension) return ext.dienste();
  return apiFetch<AgendaServiceOption[]>('/api/agenda-services');
}

/**
 * Änderbare Felder eines Ablaufpunkts – gesammelt in EINEM Request. Die Feldliste steht einmal, in
 * `@shared/ct/schreibKern` (#335): Server, Extension und Oberfläche teilen sie.
 */
export type AgendaItemUpdate = PunktAenderung;

/** Schreibt die geänderten Felder eines Ablaufpunkts gesammelt (ein PUT statt Request pro Feld). */
export function updateAgendaItem(
  ziel: AblaufZiel,
  itemId: number,
  fields: AgendaItemUpdate,
  /** Was das Fenster beim Öffnen gesehen hat (E6-3c) – ohne = „Trotzdem speichern“. */
  gesehen?: PunktStand,
): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.punkt(ziel, itemId, fields, gesehen);
  return apiFetch(`${agendaPfad(ziel)}/items/${itemId}`, {
    method: 'PUT',
    body: JSON.stringify({ ...fields, gesehen }),
  });
}

/** Legt fest, ob ein Punkt vor dem Beginn der Veranstaltung läuft (Vorlauf, #423). */
export function setAgendaItemVorBeginn(
  ziel: AblaufZiel,
  itemId: number,
  vorBeginn: boolean,
): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.vorBeginn(ziel, itemId, vorBeginn);
  return apiFetch(`${agendaPfad(ziel)}/items/${itemId}/vor-beginn`, {
    method: 'PUT',
    body: JSON.stringify({ vorBeginn }),
  });
}

/** Einen Punkt an diesem Termin weglassen (`true`) oder wieder zeigen (`false`) – Auge, E6-3b (#652). */
export function setAgendaItemWeggelassen(
  eventId: number,
  itemId: number,
  weggelassen: boolean,
): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.weglassen(eventId, itemId, weggelassen);
  return apiFetch(`/api/services/${eventId}/agenda/items/${itemId}/weglassen`, {
    method: 'PUT',
    body: JSON.stringify({ weggelassen }),
  });
}

/** Den Ablauf in ChurchTools abschließen (`true`) oder wieder öffnen (`false`) – 09.10.2026. */
export function setAblaufAbgeschlossen(
  eventId: number,
  abgeschlossen: boolean,
): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.abgeschlossen(eventId, abgeschlossen);
  return apiFetch(`/api/services/${eventId}/agenda/abgeschlossen`, {
    method: 'PUT',
    body: JSON.stringify({ abgeschlossen }),
  });
}

/** Alle Lieder (für die „Alle Lieder"-Ansicht) – ohne Statistik (lädt schnell). */
export function getSongLibrary(): Promise<SongLibraryEntry[]> {
  if (istExtension) return ext.lieder();
  return apiFetch<SongLibraryEntry[]>('/api/song-library');
}

/**
 * Die Lied-Kategorien, in denen der Nutzer anlegen/ändern darf (#322).
 *
 * Der Server schneidet die Liste bereits am ChurchTools-Recht zu – hier wird **nicht** noch einmal
 * gefiltert. Zwei Filter über dieselbe Regel wären zwei Stellen, die auseinanderlaufen können.
 */
export function getSongCategories(): Promise<SongCategory[]> {
  if (istExtension) return ext.bearbeitbareKategorien();
  return apiFetch<SongCategory[]>('/api/song-categories');
}

/**
 * Im **Liedtext** des eigenen Bestands suchen (#322).
 *
 * Beim ersten Aufruf baut der Server dafür einen Index (ein Datei-Download je Lied) – das dauert
 * spürbar, danach kommt die Antwort aus dem Speicher. Gemessen: Weder ChurchTools noch CCLI können im
 * Liedtext suchen, deshalb macht es unser Server selbst (siehe `songTextIndex.ts`).
 */
export function sucheImLiedtext(q: string): Promise<SongTextTreffer[]> {
  if (istExtension) return ohneServer('Die Suche im Liedtext');
  return apiFetch<SongTextTreffer[]>(`/api/song-text-search?q=${encodeURIComponent(q)}`);
}

/**
 * Den Textanfang **eines** Liedes holen (#379) – für die Vorschau bei gleichnamigen Liedern.
 *
 * Baut den Suchindex **nicht**: Steht er beim Server frisch, kommt die Antwort daraus; sonst lädt er
 * genau dieses eine Notenblatt. Deshalb ist der Aufruf je Lied vertretbar – anders als ein
 * Index-Aufbau, der ~50 Downloads kostet.
 */
export function holeLiedtextVorschau(songId: number): Promise<LiedtextVorschau> {
  if (istExtension) return ext.liedtextVorschau(songId);
  return apiFetch<LiedtextVorschau>(`/api/songs/${songId}/liedtext-vorschau`);
}

/**
 * Den Liedtext eines **SongSelect**-Liedes holen (#379) – die Vorschau vor dem Anlegen.
 *
 * **Nur beim bewussten Öffnen eines Treffers**, nie beim Durchsehen: Aufs Kontingent zählt ein
 * Textabruf laut CCLI nicht; ob er in der Nutzungs-Historie erscheint, ist offen (`docs/betrieb/songselect-kontingent.md`). Der Hook
 * darüber speichert je Nummer zwischen.
 */
export function holeSongSelectLiedtext(songNumber: number): Promise<SongSelectLiedtext> {
  if (istExtension) return extSongSelect.liedtext(songNumber);
  return apiFetch<SongSelectLiedtext>(`/api/songselect/songs/${songNumber}/liedtext`);
}

/**
 * Bei CCLI SongSelect nach einem Titel suchen (#322) – über ChurchTools als Vermittler.
 *
 * **Die Trefferliste ist nicht unbedingt vollständig:** ChurchTools holt 100 Treffer und zeigt keinen
 * Weg weiter (gemessen: 147 zu „Wo ich auch stehe"). Die Oberfläche sagt das, statt Vollständigkeit
 * vorzutäuschen.
 */
export function sucheSongSelect(title: string): Promise<SongSelectSuchergebnis> {
  if (istExtension) return extSongSelect.suchen(title);
  return apiFetch<SongSelectSuchergebnis>(
    `/api/songselect/search?title=${encodeURIComponent(title)}`,
  );
}

/** Ein CCLI-Lied per Nummer abfragen (#322) – liefert zusätzlich das Copyright fürs Formular. */
export function getSongSelectSong(songNumber: number): Promise<SongSelectSong> {
  if (istExtension) return extSongSelect.lied(songNumber);
  return apiFetch<SongSelectSong>(`/api/songselect/songs/${songNumber}`);
}

/**
 * Die Stammdaten eines Liedes lesen (#322, Schritt 11) – für das Änderungsformular.
 *
 * **Nicht aus der Bibliothek:** `SongLibraryEntry` kennt CCLI-Nummer, Copyright und Kategorie nicht.
 * Sie dort mitzuschleppen hieße, sie in jeder Liedliste zu laden, obwohl kein Bildschirm sie anzeigt.
 */
export function getSongStammdaten(songId: number): Promise<LiedStammdatenAnsicht> {
  if (istExtension) return ext.liedStammdatenAnsicht(songId);
  return apiFetch<LiedStammdatenAnsicht>(`/api/songs/${songId}/stammdaten`);
}

/**
 * Stammdaten ändern (#322, Schritt 11) – **nur die geänderten Felder.**
 *
 * Der Server macht daraus ein vollständiges `PUT` (lesen–ändern–schreiben), weil ChurchTools bei einem
 * Teil-`PUT` die nicht gesendeten Felder löscht. Zurück kommt, was danach wirklich drinsteht.
 */
export function aendereLied(
  songId: number,
  aenderung: Partial<LiedStammdaten>,
): Promise<LiedStammdatenAnsicht> {
  if (istExtension) return extSchreiben.liedAendern(songId, aenderung);
  return apiFetch<LiedStammdatenAnsicht>(`/api/songs/${songId}`, {
    method: 'PUT',
    body: JSON.stringify(aenderung),
  });
}

/**
 * Ein Lied löschen (#322, Schritt 11) – **samt allem, was daran hängt.**
 *
 * Die Rückfrage steht in der Oberfläche und nennt die Folgen. Zurück kommt der Name, weil es ihn danach
 * nicht mehr gibt, die Meldung ihn aber braucht.
 */
export function loescheLied(songId: number): Promise<{ name: string }> {
  if (istExtension) return extSchreiben.liedWeg(songId);
  return apiFetch<{ name: string }>(`/api/songs/${songId}`, { method: 'DELETE' });
}

/**
 * Die **Liedquellen** (Liederbücher) der Gemeinde (#396).
 *
 * Kommen bei ChurchTools aus der alten Schnittstelle; die App merkt davon nichts. Eine leere Liste
 * heißt „diese Gemeinde führt keine Liederbücher" – dann zeigt das Formular die Quelle gar nicht.
 */
export function getSongSources(): Promise<SongSource[]> {
  if (istExtension) return ext.quellen();
  return apiFetch<SongSource[]>('/api/song-sources');
}

/**
 * Alle Arrangements eines Liedes **mit allen Feldern** (#396) – für das Stammdaten-Blatt.
 *
 * **Nicht `/api/songs/:id/arrangements`:** Dort steht die schmale Auswahl für „Zu Ablauf
 * hinzufügen". Acht Felder überall mitzuladen, wo nur ein Name gebraucht wird, wäre derselbe Fehler
 * wie CCLI-Nummer und Copyright in der Bibliothek.
 */
export function getArrangements(songId: number): Promise<ArrangementAnsicht[]> {
  if (istExtension) return ext.arrangementVerwaltung(songId);
  return apiFetch<ArrangementAnsicht[]>(`/api/songs/${songId}/arrangements/verwaltung`);
}

/** Ein weiteres Arrangement anlegen (#396) – nie als Standard, das ist ein eigener Schritt. */
export function legeArrangementAn(
  songId: number,
  auftrag: ArrangementAuftrag & { name: string },
): Promise<ArrangementAnsicht> {
  if (istExtension) return extSchreiben.arrangementNeu(songId, auftrag);
  return apiFetch<ArrangementAnsicht>(`/api/songs/${songId}/arrangements`, {
    method: 'POST',
    body: JSON.stringify(auftrag),
  });
}

/**
 * Ein Arrangement ändern (#396) – **nur die geänderten Felder.**
 *
 * `null` heißt „leeren", ein fehlendes Feld „unverändert". Der Server macht daraus ein
 * vollständiges `PUT`, weil ChurchTools bei einem Teil-`PUT` den Rest löscht.
 */
export function aendereArrangement(
  songId: number,
  arrangementId: number,
  auftrag: ArrangementAuftrag,
): Promise<ArrangementAnsicht> {
  if (istExtension) return extSchreiben.arrangement(songId, arrangementId, auftrag);
  return apiFetch<ArrangementAnsicht>(`/api/songs/${songId}/arrangements/${arrangementId}`, {
    method: 'PUT',
    body: JSON.stringify(auftrag),
  });
}

/**
 * Ein Arrangement zum **Standard** machen (#396).
 *
 * Zurück kommt die ganze Liste: Der Wechsel betrifft immer zwei Einträge, und die Oberfläche soll
 * nicht raten müssen, welcher das Flag verloren hat.
 */
export function arrangementZumStandard(
  songId: number,
  arrangementId: number,
): Promise<ArrangementAnsicht[]> {
  if (istExtension) return extSchreiben.arrangementStandard(songId, arrangementId);
  return apiFetch<ArrangementAnsicht[]>(
    `/api/songs/${songId}/arrangements/${arrangementId}/default`,
    { method: 'PATCH' },
  );
}

/** Ein Arrangement löschen (#396) – samt Notenblättern, Dateien und Versionen. */
export function loescheArrangement(
  songId: number,
  arrangementId: number,
): Promise<{ name: string }> {
  if (istExtension) return extSchreiben.arrangementWeg(songId, arrangementId);
  return apiFetch<{ name: string }>(`/api/songs/${songId}/arrangements/${arrangementId}`, {
    method: 'DELETE',
  });
}

/**
 * Ein neues Lied anlegen (#322) – Lied + erstes Arrangement.
 *
 * **Rechte, Kategorie und die CCLI-Doppelprüfung macht der Server**, nicht das Formular: Eine Prüfung,
 * die nur in der Oberfläche steht, umgeht jeder, der den Endpunkt direkt aufruft.
 */
export function legeLiedAn(auftrag: LiedAnlegenAuftrag): Promise<LiedAngelegt> {
  if (istExtension) return extSchreiben.liedNeu(auftrag);
  return apiFetch<LiedAngelegt>('/api/songs', {
    method: 'POST',
    body: JSON.stringify(auftrag),
  });
}

/**
 * Nutzungsdaten je Song: die vergangenen Spieltermine (YYYY-MM-DD, absteigend). Häufigkeit und
 * „zuletzt" für einen gewählten Zeitraum rechnet die Ansicht daraus selbst aus – separat, gecacht.
 */
export function getSongUsage(): Promise<SongUsageMap> {
  if (istExtension) return ext.liedNutzung();
  return apiFetch<SongUsageMap>('/api/song-usage');
}

/** Arrangements eines bekannten Lieds (für „Zu Ablauf hinzufügen"). */
export function getSongArrangements(songId: number): Promise<SongArrangementOption[]> {
  if (istExtension) return ext.arrangements(songId);
  return apiFetch<SongArrangementOption[]>(`/api/songs/${songId}/arrangements`);
}

/** Chart-Daten eines einzelnen Lieds. */
export function getSongChart(songId: number, arrangementId?: number): Promise<SetlistSong> {
  if (istExtension) return ext.blatt(songId, arrangementId);
  const qs = arrangementId ? `?arrangementId=${arrangementId}` : '';
  return apiFetch<SetlistSong>(`/api/songs/${songId}/chart${qs}`);
}

/**
 * Die Dateien eines Arrangements – ALLE, flach (#321).
 *
 * Anders als `song.documents`, das nur die anzeigbaren PDFs/Bilder meint: Hier sind auch ChordPro,
 * die verwalteten Versionen und alles Übrige dabei.
 */
export function getArrangementFiles(
  songId: number,
  arrangementId: number,
): Promise<ArrangementFileEntry[]> {
  if (istExtension) return ext.arrangementDateien(songId, arrangementId);
  return apiFetch<ArrangementFileEntry[]>(
    `/api/songs/${songId}/arrangements/${arrangementId}/files`,
  );
}

/**
 * Eine Datei aus ChurchTools als Bytes holen (#321) – zum Herunterladen aufs Gerät.
 *
 * Derselbe Endpunkt, über den auch der Dokumenten-Betrachter liest; er prüft die Ziel-URL gegen die
 * eigene Instanz (#199).
 */
export function getSongFileBlob(songId: number, fileId: number): Promise<Blob> {
  if (istExtension) return ext.datei(songId, fileId);
  return apiFetchBlob(liedDateiPfad(songId, fileId));
}

/**
 * Eine Datei an ein Arrangement hängen (#321) – gibt die frische Liste zurück.
 *
 * **Roher Rumpf, kein Multipart:** Die Datei geht unverändert als Body, ihre Art über
 * `Content-Type`, der Name über `?name=`. Der Server setzt daraus das Multipart für ChurchTools
 * zusammen. So braucht keine Seite eine Bibliothek zum Zerlegen von Multipart.
 *
 * Der `Content-Type` wird ausdrücklich gesetzt: `apiFetch` schreibt sonst bei jedem Rumpf
 * `application/json` – ein PDF käme dann als JSON deklariert an.
 */
export function uploadArrangementFile(
  songId: number,
  arrangementId: number,
  datei: File,
): Promise<ArrangementFileEntry[]> {
  if (istExtension) return extSchreiben.dateiNeu(songId, arrangementId, datei);
  return apiFetch<ArrangementFileEntry[]>(
    `/api/songs/${songId}/arrangements/${arrangementId}/files?name=${encodeURIComponent(datei.name)}`,
    {
      method: 'POST',
      body: datei,
      headers: { 'Content-Type': datei.type || 'application/octet-stream' },
    },
  );
}

/**
 * Das Notenblatt aus CCLI SongSelect ins Arrangement holen (#322).
 *
 * **Ersetzt ein vorhandenes Original-ChordPro** – pro Arrangement gehört genau eines hin, sonst
 * entscheidet die Reihenfolge von ChurchTools, welche Tonart angezeigt wird. Gibt die frische
 * Dateiliste zurück. `art` `liedtext` (#1262): Notenblatt nur aus dem Liedtext, für Lieder, zu denen CCLI keine Akkorde hat.
 */
export function holeChordProAusSongSelect(
  songId: number,
  arrangementId: number,
  songNumber: number,
  art: NotenblattArt = 'chordPro',
): Promise<ArrangementFileEntry[]> {
  if (istExtension) return extSchreiben.notenblattAusCcli(songId, arrangementId, songNumber, art);
  return apiFetch<ArrangementFileEntry[]>(
    `/api/songs/${songId}/arrangements/${arrangementId}/songselect/chordpro`,
    { method: 'POST', body: JSON.stringify({ songNumber, art }) },
  );
}

/**
 * Das **Akkordblatt (PDF)** aus CCLI SongSelect **zusätzlich** ins Arrangement holen (#1223). Ersetzt und löscht
 * nichts; gibt es das Blatt in dieser Tonart (und Spaltenzahl) schon, kommt ein 409. Gibt die frische Dateiliste zurück.
 */
export function holeAkkordblattAusSongSelect(
  songId: number,
  arrangementId: number,
  auftrag: { songNumber: number; key: string; columns: 1 | 2 },
): Promise<ArrangementFileEntry[]> {
  if (istExtension) return extSchreiben.akkordblattAusCcli({ songId, arrangementId, ...auftrag });
  return apiFetch<ArrangementFileEntry[]>(
    `/api/songs/${songId}/arrangements/${arrangementId}/songselect/chordsheet`,
    { method: 'POST', body: JSON.stringify(auftrag) },
  );
}

/**
 * Das **Original**-Notenblatt eines Arrangements aus eigenem Text schreiben – der Editor nach dem
 * Anlegen (Wunsch Alwin, 04.09.2026). Ersetzt ein vorhandenes Original; die verwalteten Versionen
 * bleiben. Dieselbe Server-Stelle wie der SongSelect-Import.
 */
export function speichereNotenblatt(
  songId: number,
  arrangementId: number,
  text: string,
): Promise<ArrangementFileEntry[]> {
  if (istExtension) return extSchreiben.notenblatt(songId, arrangementId, text);
  return apiFetch<ArrangementFileEntry[]>(
    `/api/songs/${songId}/arrangements/${arrangementId}/chordpro`,
    { method: 'PUT', body: JSON.stringify({ text }) },
  );
}

/** Löscht eine Datei des Lieds (#321). Der Server prüft, dass sie wirklich zu ihm gehört. */
export function deleteSongFile(songId: number, fileId: number): Promise<void> {
  if (istExtension) return extSchreiben.dateiWeg(songId, fileId);
  return apiFetch<void>(liedDateiPfad(songId, fileId), { method: 'DELETE' });
}

/**
 * Benennt eine Datei des Arrangements um (31.10.2026) und liefert die frische Liste. Die Endung bleibt; eine Version
 * geht über `updateVersion`, nicht hierüber.
 */
export function renameArrangementFile(
  songId: number,
  arrangementId: number,
  fileId: number,
  name: string,
): Promise<ArrangementFileEntry[]> {
  if (istExtension) return extSchreiben.dateiName(songId, arrangementId, fileId, name);
  return apiFetch<ArrangementFileEntry[]>(
    `/api/songs/${songId}/arrangements/${arrangementId}/files/${fileId}`,
    { method: 'PATCH', body: JSON.stringify({ name }) },
  );
}

/** Löscht einen Ablaufpunkt; `wiederherstellen` ist der Merkzettel für „Rückgängig". */
export function deleteAgendaItem(
  ziel: AblaufZiel,
  itemId: number,
): Promise<{ ok: boolean; wiederherstellen?: GeloeschterPunkt | null }> {
  if (istExtension) return extSchreiben.punktWeg(ziel, itemId);
  return apiFetch(`${agendaPfad(ziel)}/items/${itemId}`, { method: 'DELETE' });
}

/** „Rückgängig" nach dem Löschen: den Punkt an seiner alten Stelle wieder anlegen. */
export function restoreAgendaItem(ziel: AblaufZiel, g: GeloeschterPunkt): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.punktZurueck(ziel, g);
  return apiFetch(`${agendaPfad(ziel)}/items/wiederherstellen`, {
    method: 'POST',
    body: JSON.stringify(g),
  });
}

/** Legt eine neue benannte Version eines Songs in ChurchTools an. */

export function createVersion(
  songId: number,
  arrangementId: number,
  name: string,
  text: string,
): Promise<SongVersion> {
  if (istExtension) return extSchreiben.versionNeu(songId, arrangementId, name, text);
  return apiFetch(`/api/songs/${songId}/versions`, {
    method: 'POST',
    body: JSON.stringify({ arrangementId, name, text }),
  });
}

/** Aktualisiert Text und/oder Namen einer Version. */
export function updateVersion(
  songId: number,
  arrangementId: number,
  versionKey: string,
  changes: { text?: string; name?: string },
): Promise<SongVersion> {
  if (istExtension) return extSchreiben.version(songId, arrangementId, versionKey, changes);
  return apiFetch(`/api/songs/${songId}/versions/${encodeURIComponent(versionKey)}`, {
    method: 'PUT',
    body: JSON.stringify({ arrangementId, ...changes }),
  });
}

/** Löscht eine benannte Version (das Original bleibt erhalten). */
export function deleteVersion(
  songId: number,
  arrangementId: number,
  versionKey: string,
): Promise<{ ok: boolean }> {
  if (istExtension) return extSchreiben.versionWeg(songId, arrangementId, versionKey);
  return apiFetch(`/api/songs/${songId}/versions/${encodeURIComponent(versionKey)}`, {
    method: 'DELETE',
    body: JSON.stringify({ arrangementId }),
  });
}

/**
 * Setzt das Tempo eines Arrangements in ChurchTools.
 *
 * ⚠️ Das gilt für ALLE, die das Lied öffnen – auch rückwirkend für vergangene Gottesdienste. Anders
 * als die Anzeige-Einstellungen (Tonart, Spalten, Schrift), die bewusst persönlich bleiben.
 */
export function setArrangementTempo(
  songId: number,
  arrangementId: number,
  tempo: number,
): Promise<{ tempo: number }> {
  if (istExtension) return extSchreiben.tempo(songId, arrangementId, tempo);
  return apiFetch(`/api/songs/${songId}/arrangements/${arrangementId}/tempo`, {
    method: 'PUT',
    body: JSON.stringify({ tempo }),
  });
}

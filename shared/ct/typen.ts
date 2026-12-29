/**
 * Die Rohdaten-Typen von ChurchTools – **nur Typen, kein Verhalten** (#280).
 *
 * Bewusst ohne jeden Import: Dieses Modul ist die Wurzel des Abhängigkeits-Baums. Solange hier nichts
 * hineinzeigt, kann auch kein Import-Zirkel entstehen – genau der Fallstrick, der `agendaPayload.ts`
 * (#212) schon einmal zu einem eigenen Modul gemacht hat.
 *
 * Es sind die Formen, die ChurchTools LIEFERT. Was die App daraus macht, steht in `@shared/types`.
 */

export interface ChurchToolsUser {
  id: number;
  firstName: string;
  lastName: string;
}

// ── Rohdaten-Typen (Ausschnitt der ChurchTools-Antworten) ──
export interface CtEvent {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  /** ID des zugehörigen Kalender-Termins (für den Untertitel) */
  appointmentId?: number;
  calendar?: { title?: string; domainIdentifier?: string };
  /**
   * Admins dieses Termins (Personen-IDs) – sie dürfen dessen Ablauf bearbeiten (E6-0). Kommen ohne `include` mit
   * (gemessen 19.10.2026); ausgewertet nur über `terminAdminIds` (`ablaufRecht.ts`).
   */
  adminIds?: unknown;
  eventAdminIds?: unknown;
}

/** Eine Ablauf-Vorlage aus `GET /api/agendatemplates` – nur die Felder, die die App nutzt. */
export interface CtAblaufVorlage {
  id: number;
  name?: string | null;
  calendarId?: number | null;
  /**
   * Die Punkte – gemessen E10-0 (17.11.2026): eine Vorlage hat denselben Aufbau wie der Ablauf eines Termins, damit
   * der Schreib-Kern sie wie ein `CtAgenda` lesen kann (`ablaufLesen`). Die Liste `GET /agendatemplates` liefert sie mit.
   */
  items?: CtAgendaItem[];
  /** Die Grenze „Beginn der Veranstaltung“ – wie beim Ablauf (`CtAgenda.eventStartPosition`). */
  eventStartPosition?: number;
  /** `modifiedDate` ändert sich bei jedem Schreiben (sekundengenau) – Stand-Vergleich vor dem Ersetzen. */
  meta?: { modifiedDate?: string };
  /** In ChurchTools gesperrt – über die API weder zu setzen noch aufzuheben, nur zu lesen. */
  isLocked?: boolean;
}

/** Ein Kalender aus `GET /api/calendars`. */
export interface CtKalender {
  id: number;
  name?: string | null;
}

/**
 * Abwesenheit aus `GET /api/persons/{id}/absences` (#177; Felder am 16.07.2026 verifiziert).
 * `startTime`/`endTime` null = ganztägig. `comment` trägt bei unseren Einträgen den Marker.
 */
export interface CtAbsence {
  id: number;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  comment?: string | null;
  /** `nameTranslated` liefert ChurchTools schon deutsch (gemessen 04.11.2026), `name` ist der Schlüssel. */
  absenceReason?: {
    id?: number | string;
    name?: string | null;
    nameTranslated?: string | null;
  } | null;
}

export interface CtAgendaSong {
  songId: number;
  arrangementId: number;
  title: string;
  arrangement: string;
  key: string | null;
  bpm: number | null;
}

/** Ein Ablauf, wie `GET /api/events/{id}/agenda` ihn liefert – nur die Felder, die die App nutzt. */
export interface CtAgenda {
  id?: number;
  items: CtAgendaItem[];
  /** `modifiedDate` ändert sich bei jeder Änderung am Ablauf – nur sekundengenau (E0). */
  meta?: { modifiedDate?: string };
  /**
   * Die Grenze „Beginn der Veranstaltung" (#423): Punkte mit `position` darunter sind Vorlauf und
   * werden rückwärts ab Veranstaltungsbeginn gerechnet. Eine Platznummer, kein Punkt – beim
   * Umsortieren bleibt sie stehen.
   */
  eventStartPosition?: number;
  /** Pflichtfeld beim Schreiben des Ablaufs (`PUT …/agenda`). */
  calendarId?: number;
  /**
   * Die „Predigtserie“ (seit dem App-Update vom 26.11.2026 in der ChurchTools-App setzbar). Die Musik-App liest sie nicht; der Dienstplaner zeigt und setzt sie (27.11.2026).
   * Gemessen am 26.11.2026 (`server/scripts/probe-agenda-series.ts`): Ein `PUT …/agenda` OHNE das Feld lässt sie stehen –
   * Umsortieren (`{ items }`) und Grenze verschieben (`{ calendarId, eventStartPosition }`) löschen sie also nicht.
   * Ebenso bei Vorlagen (`PUT /agendatemplates/{id}`, gemessen 27.11.2026): Umsortieren, Grenze, Umbenennen
   * (`{ name, calendarId }`) und Ersetzen lassen sie stehen. Nur „Neue Vorlage“/„Als Vorlage“ (`POST`) schreiben `null` –
   * eine neue Vorlage übernimmt die Serie eines Termins bewusst nicht.
   * **Setzen** (gemessen 27.11.2026 an Test-Termin 160, `probe-agenda-series.ts --serie-rumpf`): `PUT …/agenda` mit nur
   * `{ series }` genügt (200, ohne `calendarId`, ohne `items` – Punkte und Grenze bleiben). ChurchTools kürzt Leerzeichen
   * am Rand, `""` wird `null`, höchstens 100 Zeichen (101 → 400). Freitext – eine Liste vorhandener Serien gibt es nicht.
   * **Nur die Serie schreiben, gemessen 28.11.2026** (Test-Instanz, `probe-agenda-series.ts --nur-serie`, für die Reihe der Protokolle):
   * `PUT /events/{id}/agenda` mit NUR `{ series: "<Text>" }` → 200; die Serie ist gesetzt, Punkte, Grenze und Kalender bleiben unverändert;
   * `{ series: null }` setzt sie zurück (die Protokolle schreiben das nie – ein leerer Reihenname wird vorher abgefangen). Ein PUT OHNE `series` lässt sie stehen.
   * Der Dienstplaner und die Reihe der Protokolle (Name als Predigtserie, „In Events übertragen“) schreiben sie über `serieSetzen` (`schreibKern.ts`).
   */
  series?: string | null;
  /** In ChurchTools abgeschlossen (`…/agenda/lock`) – dann verweigert ChurchTools jedes Ändern. */
  isLocked?: boolean;
}

export interface CtAgendaItem {
  id: number;
  title: string;
  type?: string;
  note?: string;
  /** Dauer des Punkts in Sekunden (CT-Rohwert). */
  duration?: number;
  /** Von ChurchTools berechnete absolute Startzeit (ISO-8601, UTC) – null wenn keine. */
  start?: string | null;
  /**
   * Startzeit je Event-ID. MASSGEBLICH für „Uhrzeit ausgeblendet": ist `startTimes[eventId]`
   * `null`, hat der Nutzer die Uhrzeit dieses Punkts in ChurchTools ausgeblendet (durchgestrichenes
   * Auge) – das Feld `start` bleibt davon unberührt und ist daher NICHT verlässlich.
   */
  startTimes?: Record<string, string | null>;
  /**
   * Läuft der Punkt VOR dem Beginn der Veranstaltung (Vorlauf, #423)? **Nur lesen:** ChurchTools
   * leitet das Feld aus `eventStartPosition` am Ablauf ab; pro Punkt geschrieben wird es ignoriert
   * (gemessen an der Test-Instanz, 05.10.2026).
   */
  isBeforeEvent?: boolean;
  /** Beim Lesen ein Objekt; beim Schreiben wird nur `text` als String gesendet. */
  responsible?: {
    text?: string;
    persons?: {
      service?: string;
      person?: { title?: string; initials?: string | null; imageUrl?: string | null };
    }[];
  };
  position?: number;
  song?: CtAgendaSong;
  /**
   * Notizen je Dienstgruppe. Das veraltete `PUT …/agenda/items/{id}` leerte sie ohne das Feld (gemessen 12.10.2026);
   * der `PATCH` (seit #1239, gemessen 02.12.2026) lässt sie stehen, wenn sie fehlen. Mitgeschickt werden sie nur noch
   * beim Anlegen/Zurückholen und in den Sammel-`PUT`s (Umsortieren, Vorlagen).
   */
  serviceGroupNotes?: { serviceGroupId: number; note: string }[];
}

/**
 * Ein Link am Arrangement (`links` neben `files`).
 *
 * **Die Feldnamen stammen aus dem API-Schema, ein gefüllter Eintrag wurde noch nie gesehen** (gemessen
 * 22.12.2026: in der Test-Instanz überall `[]`). `filename` = Name des Links, `fileUrl` = externe
 * Adresse. `name` steht daneben, weil Dateien in derselben Antwort so heißen. Deshalb alles optional.
 */
export interface CtArrangementLink {
  filename?: string | null;
  name?: string | null;
  fileUrl?: string | null;
}

export interface CtArrangementFile {
  name: string;
  fileUrl: string;
  /**
   * Größe in Bytes – **optional und notfalls als Zeichenkette** (#321).
   *
   * ChurchTools liefert Zahlen je nach Endpunkt als Zahl ODER als Text; bei `bpm` ist genau das
   * schon aufgefallen (siehe `CtArrangement`). Wer hier `number` annimmt, rechnet irgendwann mit
   * `"12345"`. Auswertung deshalb nur über `arrangementFileEntries`.
   */
  size?: number | string | null;
}

/**
 * **Die eine Tempo-Umrechnung** für ChurchTools-Arrangements.
 *
 * ChurchTools liefert das Tempo je nach Endpunkt als Zahl ODER als Zeichenkette (`"120"`), manchmal
 * als leere Zeichenkette. `Number('')` ist aber `0`, und `0` heißt für den Tempo-Puls „tempolos" –
 * er wäre schlicht nicht erschienen (#145).
 *
 * Bis zum 21.09.2026 stand diese Rechnung an **drei** Stellen (`setlistBuilder`, die Arrangement-
 * Ansicht und der Schreib-Payload). Nachgemessen im Code-Check: Aus `"abc"` machte der
 * **Schreib-Payload** ein `NaN` – über JSON ein `null`, also ein für das ganze Team gelöschtes
 * Tempo. Die Ansicht hatte dieselbe fehlerhafte Kopie, fing sie aber sechs Zeilen weiter mit einem
 * zweiten `Number.isFinite` wieder auf; `setlistBuilder` rechnete von Anfang an richtig. Genau so
 * sieht diese Fehlerklasse aus: dieselbe Regel dreimal, an einer Stelle falsch, an einer zweiten
 * zufällig abgefangen. Sie steht deshalb jetzt hier, bei dem Typ, dessen Eigenheit sie ausbügelt.
 */
export function alsTempoZahl(wert: number | string | null | undefined): number | null {
  if (typeof wert === 'number') return Number.isFinite(wert) ? wert : null;
  if (typeof wert === 'string') {
    const n = Number(wert.trim());
    return wert.trim() !== '' && Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Das Tempo eines Arrangements: `tempo` (beschreibbar) schlägt `bpm` (abgeleitet). */
export function arrangementTempo(arr: Pick<CtArrangement, 'tempo' | 'bpm'>): number | null {
  return alsTempoZahl(arr.tempo ?? arr.bpm);
}

/**
 * Die Tonart eines Arrangements – die EINE Lesestelle: `key` schlägt `keyOfArrangement` (ChurchTools’ veralteter
 * Name für dasselbe Feld). Leer oder nur Leerzeichen zählt als fehlend. Nicht die Tonart aus dem Ablauf
 * (`item.song.key`).
 */
export function arrangementTonart(
  arr: Partial<Pick<CtArrangement, 'key' | 'keyOfArrangement'>> | undefined,
): string | null {
  return arr?.key?.trim() || arr?.keyOfArrangement?.trim() || null;
}

export interface CtArrangement {
  id: number;
  name: string;
  key: string | null;
  keyOfArrangement: string | null;
  /**
   * Tempo als ABGELEITETER Wert – ChurchTools liefert es je nach Endpunkt als Zahl ODER als
   * Zeichenkette (`"120"`), und es ist **nicht beschreibbar**. Geschrieben wird `tempo`.
   */
  bpm: number | string | null;
  beat: string | null;
  isDefault?: boolean;
  files: CtArrangementFile[];
  /** Externe Links am Arrangement (Aufnahmen u. Ä.). Gelesen nur über `arrangementLinksAus`. */
  links?: CtArrangementLink[] | null;

  // ── Felder, die beim SCHREIBEN erhalten bleiben müssen ──────────────────────────────
  // `PUT` auf ein Arrangement ersetzt den ganzen Datensatz: Alles, was nicht mitgeschickt wird,
  // ist danach `null`. An der Test-Instanz gemessen (08.08.2026) löschte ein `PUT { name, bpm }`
  // Tonart, zweite Tonart und Dauer in einem Zug. Sie stehen deshalb hier – nicht weil die App sie
  // anzeigt, sondern weil sie sie zurückschreiben MUSS. Siehe `arrangementPayload.ts`.
  /** Das beschreibbare Tempo (Zahl). */
  tempo?: number | null;
  duration?: number | null;
  description?: string | null;
  /**
   * ChurchTools' **alter Name für `description`** – dasselbe Feld, nicht ein zweites (gemessen
   * 20.09.2026: Wer beides schickt, bekommt nur `description` zurück). Steht hier nur noch, um einen
   * Bestand zu lesen, den ChurchTools unter diesem Namen herausgibt; geschrieben wird es nicht mehr
   * (siehe `arrangementPayload.ts`).
   */
  note?: string | null;

  // ── Quelle und Liednummer (#396) ────────────────────────────────────────────────────
  /**
   * Die Quelle (Liederbuch) beim **Lesen** – ein Objekt. Beim **Schreiben** heißt das Feld
   * `sourceId` und ist eine Zahl; die Umrechnung macht `arrangementWritePayload`.
   */
  source?: { id: number; name?: string; shorty?: string } | null;
  /** Die Quellen-ID, wie manche Antworten sie zusätzlich flach mitliefern. */
  sourceId?: number | null;
  /** Die Liednummer in der Quelle – Text, nicht Zahl (Liederbücher haben „A12"). */
  sourceReference?: string | null;
  /** `@deprecated` von ChurchTools: liefert das **Kürzel** der Quelle, nicht den Namen. */
  sourceName?: string | null;
}

/**
 * Ein Lied, wie ChurchTools es liefert.
 *
 * **Die Felder unterhalb von `arrangements` stehen hier, weil das Ändern der Stammdaten sie braucht**
 * (#322, Schritt 11): `PUT /api/songs/{id}` ersetzt den ganzen Datensatz, deshalb muss der
 * Ist-Zustand vollständig gelesen werden, bevor etwas darüber gelegt wird. Gemessen an der
 * ChurchTools-Test-Instanz (13.08.2026) liefert `GET /api/songs/{id}`: `id`, `name`, `category`,
 * `author`, `copyright`, `ccli`, `shouldPractice`, `arrangements`, `meta`, `note`.
 *
 * `category` ist beim **Lesen** ein Objekt, beim **Schreiben** heißt das Feld `categoryId` – die
 * Umrechnung macht `songWritePayload`, damit sie nicht an mehreren Stellen entsteht.
 *
 * `note` fehlt hier mit Absicht: ChurchTools markiert es am Lied als `@deprecated` und **speichert es
 * weder beim Anlegen noch beim Ändern** (beides gemessen). Ein Feld, das nichts behält, gehört in
 * keinen Payload und in kein Formular.
 */
export interface CtSong {
  id: number;
  name: string;
  author: string | null;
  ccli: string | null;
  copyright?: string | null;
  category?: CtSongCategory | null;
  /** ChurchTools-Kennzeichen „sollte geübt werden" – wird beim Schreiben mitgeführt, nicht angezeigt. */
  shouldPractice?: boolean;
  arrangements: CtArrangement[];
}

export interface CtService {
  id: number;
  name: string;
  sortKey?: number;
}

/**
 * Die Kategorie, wie ChurchTools sie an einem Lied mitliefert (#322).
 *
 * Gemessen am 11.08.2026 (`probe-songmgmt.ts`): Sie steckt **vollständig** in jedem Lied der Liste –
 * `{id, name, nameTranslated, sortKey, campusId}`. Wir lesen nur die zwei Felder, die wir brauchen;
 * ein eigener Endpunkt für Kategorien existiert nicht (fünf Pfade geprüft, alle 404).
 */
export interface CtSongCategory {
  id: number;
  name: string;
}

export interface CtSongListEntry {
  id: number;
  name: string;
  author: string | null;
  /**
   * **Zeichenkette, nicht Zahl** – gemessen `"5841527"`.
   *
   * Wichtig für die Doppel-Erkennung beim Anlegen (#322): Verglichen wird getrimmter Text. Als Zahl
   * gelesen verlöre eine Nummer mit führender Null ihre Identität, und `Number('')` wäre `0` – also
   * genau ein falscher Treffer bei jedem Lied ohne Nummer.
   */
  ccli?: string | null;
  /** Fehlt bei einem Lied ohne Kategorie – die Zuordnung ist in ChurchTools nicht erzwungen. */
  category?: CtSongCategory | null;
  arrangements: {
    id: number;
    name: string;
    key: string | null;
    keyOfArrangement: string | null;
    isDefault?: boolean;
    bpm?: number | null;
    /**
     * Die Dateien des Arrangements – **kommen in der Liste mit** (gemessen 13.08.2026).
     *
     * Gebraucht vom Suchindex über die Liedtexte (#322): Er findet so das Original-ChordPro jedes
     * Liedes, ohne je Lied zusätzlich das Arrangement abzurufen. Das wären ~50 Anfragen mehr – genau
     * die Sorte Last, die in #300 die Drosselung ausgelöst hat.
     */
    files?: { name: string; fileUrl: string }[];
  }[];
}

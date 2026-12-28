import type { Reiter } from '@ui/bedienung/ReiterLeiste';
import { erweiterungsLink } from '@ui/erweiterung/kuerzel';
import {
  ABLAUF_VORGABE,
  type AblaufWahl,
  type BuehnenInfos,
  type Fassung,
} from '@shared/propresenter/buehne';
import {
  adresseFuer as adresseVon,
  reiterAusAdresse as ausAdresse,
} from '@ui/bedienung/reiterAdresse';

/**
 * Die Bereiche des Dienstplaners (Entwurf v17): Start · Dienste · Planen · Wann kann ich? „Dienste“ hieß bis 28.10.2026
 * „Termine“ (Alwin: passt besser); die Adresse bleibt `#/termine`, damit gemerkte Links weiter gehen. Ebenso
 * „Wann kann ich?“ (E5c-1c, vorher „Abwesenheiten“): ID und Adresse bleiben `abwesenheiten` / `#/abwesenheiten` – gemerkte
 * Links und die Erinnerungs-Mail zeigen dorthin.
 */
export type ReiterId = 'start' | 'termine' | 'planen' | 'abwesenheiten';

export const ALLE_REITER: Reiter<ReiterId>[] = [
  { id: 'start', label: 'Start', icon: 'home' },
  { id: 'termine', label: 'Dienste', icon: 'calendar' },
  { id: 'planen', label: 'Planen', icon: 'grid' },
  { id: 'abwesenheiten', label: 'Verfügbarkeit', icon: 'user-slash' },
];

/**
 * Welche Reiter jemand sieht: „Planen“ nur, wer etwas planen darf (Bauplan: „Planen“ nur mit
 * Planer-Recht). Alle anderen sehen alle.
 */
export function sichtbareReiter(darfPlanen: boolean): Reiter<ReiterId>[] {
  return ALLE_REITER.filter((r) => r.id !== 'planen' || darfPlanen);
}

/** Der Reiter aus der Adresse (`#/termine`) – Regel in `@ui/bedienung/reiterAdresse`. Unbekannt → Start. */
export function reiterAusAdresse(hash: string, erlaubt: Reiter<ReiterId>[]): ReiterId {
  // „Verfügbarkeit“ mit einer Abfrage (`#/abwesenheiten?abfrage=4`, R-3) ist trotz Anhang der Reiter selbst.
  if (abwesenheitenAbfrageAusAdresse(hash) !== null)
    return ausAdresse('#/abwesenheiten', erlaubt, 'start');
  // Gruppen-Besuch und Vorlagen gehören beide zu „Planen“ – dort bleibt der Reiter markiert.
  if (
    (planenGruppeAusAdresse(hash) !== null || vorlagenAusAdresse(hash) !== null) &&
    erlaubt.some((r) => r.id === 'planen')
  ) {
    return 'planen';
  }
  return ausAdresse(hash, erlaubt, 'start');
}

/**
 * **Planen mit einer Gruppe** (Wunsch 7, Alwin 11.11.2026): Die Karte „Planen“ der Startseite öffnet `#/planen/gruppe/3` –
 * nur diese Gruppe, die nächsten 6 Wochen, **nur für diesen Besuch** (der gemerkte Filter bleibt). Eine eigene Adresse,
 * damit Zurück und Neuladen funktionieren.
 */
export function planenGruppeAusAdresse(hash: string): number | null {
  const id = /^#\/planen\/gruppe\/(\d+)$/.exec(hash)?.[1];
  return id ? Number(id) : null;
}

/** `#/planen` oder eine Gruppe darin – wer nichts planen darf, bekommt dort gesagt, was fehlt (ER-3). */
export function istPlanenAdresse(hash: string): boolean {
  return hash === adresseVon<ReiterId>('planen', 'start') || planenGruppeAusAdresse(hash) !== null;
}

export function adresseFuerPlanenGruppe(gruppeId: number): string {
  return `#/planen/gruppe/${gruppeId}`;
}

/**
 * **„Verfügbarkeit“ mit einer Abfrage** (R-3, 25.11.2026): `#/abwesenheiten?abfrage=4` – die Karte auf der Startseite führt
 * dorthin, die Seite zeigt dann genau den Zeitraum der Abfrage der Dienstgruppe 4. Ohne Anhang (oder mit einem kaputten)
 * ist es die Seite wie immer. Eine eigene Adresse, damit Zurück und Neuladen gehen.
 */
export function abwesenheitenAbfrageAusAdresse(hash: string): number | null {
  const id = /^#\/abwesenheiten\?abfrage=(\d+)$/.exec(hash)?.[1];
  return id ? Number(id) : null;
}

export function adresseFuerAbwesenheitenAbfrage(dienstgruppeId: number): string {
  return `#/abwesenheiten?abfrage=${dienstgruppeId}`;
}

export function adresseFuer(id: ReiterId): string {
  return adresseVon(id, 'start');
}

/** Die Termin-Ansicht (E6-1b) hat eine eigene Adresse (`#/termin/148`) – Neuladen und Zurück funktionieren. */
export function terminAusAdresse(hash: string): number | null {
  const id = /^#\/termin\/(\d+)(?:\/live)?$/.exec(hash)?.[1];
  return id ? Number(id) : null;
}

/** `#/termin/148/live`: die Termin-Ansicht mit gleich geöffneter Live-Ansicht (Knopf „Live“ auf der Startseite). */
export function liveAusAdresse(hash: string): boolean {
  return /^#\/termin\/\d+\/live$/.test(hash);
}

export function adresseFuerLive(id: number): string {
  return `#/termin/${id}/live`;
}

export function adresseFuerTermin(id: number): string {
  return `#/termin/${id}`;
}

/**
 * **Die Seite „Ablaufvorlagen“** (E10-V3a, Entwurf: Knopf „Vorlagen“ in „Planen“, kein eigener Reiter): `#/vorlagen` ist
 * die Liste, `#/vorlage/5` eine geöffnete Vorlage. Eigene Adressen, damit Zurück und Neuladen gehen. Antwort:
 * `null` = keine Vorlagen-Adresse, `{ id: null }` = die Liste, `{ id }` = diese Vorlage.
 */
export function vorlagenAusAdresse(hash: string): { id: number | null } | null {
  if (hash === '#/vorlagen') return { id: null };
  const id = /^#\/vorlage\/(\d+)$/.exec(hash)?.[1];
  return id ? { id: Number(id) } : null;
}

export const ADRESSE_VORLAGEN = '#/vorlagen';

export function adresseFuerVorlage(id: number): string {
  return `#/vorlage/${id}`;
}

/**
 * **Die Seite „Einstellungen“** (V-6, Entwurf V v2 Abschnitt 4): `#/einstellungen` (seit EO-1 die Übersicht, dazu Unterseiten), vorher ein Fenster. Kein eigener Reiter
 * dieser Liste – `ErweiterungsSeite` hängt ihren Reiter „Einstellungen“ selbst hinten an (R13). `reiterAusAdresse` kennt die
 * Adresse nicht und liefert dafür „Start“: Wer auf Start-Zweige schaut, muss **zuerst** `istEinstellungenAdresse` fragen.
 */
export const ADRESSE_EINSTELLUNGEN = '#/einstellungen';

/**
 * **Die Bereiche der Einstellungen** (EO-1, Entwurf B „Übersicht und Unterseiten“) – EINE Liste: `#/einstellungen` ist die
 * Übersicht, `#/einstellungen/zauberstab` usw. die Unterseite. Wer einen Bereich ergänzt, trägt ihn hier ein; Namen, Symbole und
 * Gruppierung (`einstellungenTexte.ts`) sind danach nach Typ vollständig zu halten.
 */
export const EINSTELLUNGEN_BEREICHE = [
  'anzeige',
  'verfuegbarkeit',
  'erinnerungen',
  'zauberstab',
  'live',
  'propresenter',
  'bildschirme',
  'einrichtung',
] as const;
export type EinstellungenBereich = (typeof EINSTELLUNGEN_BEREICHE)[number];

/**
 * Gehört die Adresse zu den Einstellungen – die Übersicht **und jede Unterseite**. Daran hängt die Nachfrage „Änderungen
 * verwerfen?“ der App: Sie kommt nur beim Verlassen der Einstellungen, nie beim Wechsel zwischen Übersicht und Unterseite.
 */
export function istEinstellungenAdresse(hash: string): boolean {
  return hash === ADRESSE_EINSTELLUNGEN || hash.startsWith(`${ADRESSE_EINSTELLUNGEN}/`);
}

/** Der Bereich aus der Adresse; die Übersicht, ein unbekannter Name oder eine fremde Adresse ergibt `null` (= Übersicht). */
export function einstellungenBereichAusAdresse(hash: string): EinstellungenBereich | null {
  const name = /^#\/einstellungen\/([a-z]+)$/.exec(hash)?.[1];
  return EINSTELLUNGEN_BEREICHE.find((b) => b === name) ?? null;
}

/** Die Adresse eines Bereichs; `null` ist die Übersicht. */
export function adresseFuerEinstellungen(bereich: EinstellungenBereich | null): string {
  return bereich === null ? ADRESSE_EINSTELLUNGEN : `${ADRESSE_EINSTELLUNGEN}/${bereich}`;
}

/**
 * **Die Bühne** (A17-4): eine Seite für ProPresenter (Füllen › Web) und jeden Bildschirm mit Browser (Infoscreen, Monitor am
 * Bühnenrand), ohne Reiter und ohne ChurchTools-Rahmen. Die Adresse trägt den Anmelde-Schlüssel des Kontos „Bühne“ zweimal – vor
 * dem `#` meldet ChurchTools beim Laden an (und entfernt ihn mit einer Weiterleitung), hinter dem `#` bleibt er für das
 * Neuanmelden erhalten (gemessen in PP, Messung §7): `…/ccm/dienstplaner/?login_token=<S>#/buehne?login_token=<S>&ansicht=klein`.
 * `ansicht` (`voll`/`klein`/`zeit`/`ablauf`) ist freiwillig – ohne richtet sich die Fassung nach der Größe der Form. Bei `ablauf`
 * stellt der Bildschirm in seiner Adresse ein, was er zeigt (A17-4b): `aufbau=jetzt|liste`, `erledigt=grau|weg`,
 * `infos=alle|keine|<Dienstgruppen-IDs>` – unbekannte Werte gelten wie keine Angabe. `zustaende` zeigt beim Entwickeln alle Zustände.
 *
 * **Lesen und Bauen stehen hier nebeneinander** (`buehneAusAdresse` / `buehnenAdresse`), damit die Adresse, die der Abschnitt
 * „Bildschirme“ zusammenstellt, genau die ist, die die Bühne versteht.
 */
export interface BuehnenAdresse extends AblaufWahl {
  schluessel: string | null;
  ansicht: string | null;
  zustaende: boolean;
  /**
   * `hintergrund=schwarz`: für einen Bildschirm mit Browser (Infoscreen, Monitor am Bühnenrand). Ohne Angabe bleibt die Bühne
   * durchsichtig – das braucht ProPresenter (Web-Füllung über dem Bühnen-Layout); im Browser läge die weiße Schrift sonst auf Weiß.
   */
  schwarz: boolean;
}

function infosAusAdresse(wert: string | null): BuehnenInfos {
  if (wert === 'keine') return 'keine';
  if (wert === null || wert === 'alle') return 'alle';
  const ids = wert.split(',').map((t) => (/^\d+$/.test(t.trim()) ? Number(t) : NaN));
  // Ein Tippfehler in der Liste soll nicht still Infos wegnehmen: dann gilt die Vorgabe.
  return ids.length > 0 && ids.every((n) => Number.isInteger(n) && n > 0)
    ? [...new Set(ids)].sort((a, b) => a - b)
    : ABLAUF_VORGABE.infos;
}

export function buehneAusAdresse(hash: string): BuehnenAdresse | null {
  const m = /^#\/buehne(?:\?(.*))?$/.exec(hash);
  if (!m) return null;
  const q = new URLSearchParams(m[1] ?? '');
  const aufbau = q.get('aufbau');
  const erledigt = q.get('erledigt');
  return {
    schluessel: q.get('login_token') || null,
    ansicht: q.get('ansicht'),
    zustaende: q.has('zustaende'),
    schwarz: q.get('hintergrund') === 'schwarz',
    aufbau: aufbau === 'liste' ? 'liste' : ABLAUF_VORGABE.aufbau,
    erledigt: erledigt === 'weg' ? 'weg' : ABLAUF_VORGABE.erledigt,
    infos: infosAusAdresse(q.get('infos')),
  };
}

/** Was der Abschnitt „Bildschirme“ einstellt: die Fassung (`null` = automatisch nach Größe) und bei `ablauf` die Wahl. */
export interface BuehnenEinstellung extends AblaufWahl {
  ansicht: Fassung | null;
  /** Schwarzer Hintergrund für Bildschirme mit Browser; ohne = durchsichtig (ProPresenter). Gilt für jede Fassung. */
  schwarz: boolean;
}

/** Der Platzhalter für den Schlüssel in einer zusammengestellten Adresse, solange keiner eingefügt ist. */
export const SCHLUESSEL_PLATZHALTER = 'HIER';

/**
 * **Die volle Adresse eines Bildschirms**: `<instanz>/ccm/<kürzel>/?login_token=HIER#/buehne?login_token=HIER&…`. Der Schlüssel
 * steht zweimal darin – der eingefügte (`schluessel`, nur im offenen Fenster, nie gespeichert) oder sonst der Platzhalter `HIER`.
 * Was der Vorgabe entspricht, bleibt weg (kurze Adresse); `ansicht` weglassen = automatisch nach Größe; Aufbau, Erledigte und
 * Infos gibt es nur bei `ablauf`.
 */
export function buehnenAdresse(
  basis: string,
  e: BuehnenEinstellung,
  kuerzel: string,
  schluessel = '',
): string {
  const s = schluessel.trim() ? encodeURIComponent(schluessel.trim()) : SCHLUESSEL_PLATZHALTER;
  const teile = [`login_token=${s}`];
  if (e.ansicht) teile.push(`ansicht=${e.ansicht}`);
  if (e.schwarz) teile.push('hintergrund=schwarz');
  if (e.ansicht === 'ablauf') {
    if (e.aufbau !== ABLAUF_VORGABE.aufbau) teile.push(`aufbau=${e.aufbau}`);
    if (e.erledigt !== ABLAUF_VORGABE.erledigt) teile.push(`erledigt=${e.erledigt}`);
    if (e.infos === 'keine') teile.push('infos=keine');
    else if (e.infos !== 'alle') {
      const ids = [...new Set(e.infos)].sort((a, b) => a - b);
      // Eine leere Liste heißt „keine“; nur nicht „alle“ daraus machen.
      teile.push(`infos=${ids.length ? ids.join(',') : 'keine'}`);
    }
  }
  return erweiterungsLink(basis, kuerzel, `?login_token=${s}#/buehne?${teile.join('&')}`);
}

/**
 * **Die Bühne von der Brücke** (A17-6g): Die Brücke liest ChurchTools und liefert unter `/buehne/stand` die Rohdaten
 * (`BuehnenQuelle` in `ui/buehne/buehnenStand.ts`), gerechnet wird nur in der Seite – wie auf dem Erweiterungsweg.
 *
 * - **Eine Abfrage für alle Bildschirme:** Die Seiten fragen nur die Brücke. Sie liest den Live-Stand alle 2,5 s, solange in den
 *   letzten 10 s eine Seite gefragt hat, sonst gar nicht. Den Ablauf liest sie jede Minute, den Live-Verlauf dazu und kurz nach
 *   jedem Stellenwechsel, die Betriebsart alle 10 Minuten. Den Termin gibt die Runde (`buehnenTermin`, dieselbe Wahl, dieselbe Liste).
 * - **Vorübergehend ist nicht ungültig:** Nach einem Fehler bleibt der letzte Stand, mit `weg`. Lehnt ChurchTools den
 *   Anmelde-Schlüssel ab, heißt es `abgelaufen`. Bremse (429) und Sitzung führt `ctVerbindung`.
 * - **Nur, was die Bühne braucht** (`punktFuerBuehne`, `standFuerBuehne` …): keine Notizen, Bilder, Adressen oder Personen-IDs.
 *   Darum gibt es auf diesem Weg auch keine Infos der Dienstgruppen.
 */
import type { AltAnfragePort } from '@shared/ct/altSchnittstelle';
import {
  liveLesen,
  STANDARD_BETRIEBSART,
  uhrAbgleich,
  uhrMessung,
  type Betriebsart,
  type LiveStand,
  type UhrMessung,
} from '@shared/ct/liveAgenda';
import type { Korrektur, Wechsel } from '@shared/ct/liveVerlauf';
import { modulSuchen } from '@shared/ct/modulDaten';
import type { CtAgenda, CtAgendaItem, CtEvent } from '@shared/ct/typen';
import type { VersionPort } from '@shared/ct/versionierterWert';
import { einstellungenLesen } from '@shared/dienstplan/liveEinstellungen';
import { verlaufLesen } from '@shared/dienstplan/liveVerlaufSpeicher';
import { hatAblauf } from '@shared/propresenter/termin';
import type { BuehnenQuelle } from '../../ui/buehne/buehnenStand';
import { stoerungen } from './stoerungen';

/** So oft wird der Live-Stand gelesen – wie die Live-Ansicht (`useLive`). */
export const LIVE_MS = 2_500;
/** Hat so lange keine Seite gefragt, ruht das Lesen. */
export const RUHE_MS = 10_000;
export const ABLAUF_MS = 60_000;
/** Nach einem Fehler beim Termin oder Ablauf früher noch einmal. */
export const NOCHMAL_MS = 10_000;
export const BETRIEBSART_MS = 10 * 60_000;

function punktFuerBuehne(i: CtAgendaItem, terminId: number): CtAgendaItem {
  const zeit = i.startTimes?.[String(terminId)];
  return {
    id: i.id,
    title: i.title,
    type: i.type,
    duration: i.duration,
    start: i.start,
    // `null` heißt „weggelassen“, fehlt der Eintrag, gilt `start` – beides muss erhalten bleiben.
    ...(zeit === undefined ? {} : { startTimes: { [String(terminId)]: zeit } }),
    isBeforeEvent: i.isBeforeEvent,
    responsible: i.responsible && {
      text: i.responsible.text,
      persons: i.responsible.persons?.map((p) => ({
        service: p.service,
        person: p.person && { title: p.person.title },
      })),
    },
    song: i.song && ({ title: i.song.title } as CtAgendaItem['song']),
  };
}

const standFuerBuehne = (s: LiveStand): LiveStand => ({
  stelle: s.stelle,
  seit: s.seit,
  zusatzSek: s.zusatzSek,
  serverZeit: s.serverZeit,
});

const wechselFuerBuehne = (w: Wechsel): Wechsel => ({
  stelle: w.stelle,
  punktId: w.punktId,
  titel: w.titel,
  zeit: w.zeit,
  lied: w.lied,
  zusatzDavor: w.zusatzDavor,
  ausgleich: w.ausgleich,
  neu: w.neu,
  reset: w.reset,
});

const korrekturFuerBuehne = (k: Korrektur): Korrektur => ({
  punkt: k.punkt,
  zeit: k.zeit,
  sek: k.sek,
});

export interface BuehneUmgebung {
  ct: { daten<T>(pfad: string): Promise<T>; ctJetzt(): number; schluesselAbgelehnt(): boolean };
  alt: AltAnfragePort;
  speicher: VersionPort;
  wer: string;
  /** Der Termin der Brücke (`runde.ts`) – `null`: keiner mit Ablauf in Sicht. */
  termin: () => Promise<CtEvent | null>;
  zeitzone: () => string;
  log: (text: string) => void;
}

/** Alles, was zu EINEM Termin gelesen ist – beim Terminwechsel fällt es zusammen weg. */
interface Gelesen {
  termin: CtEvent | null;
  agendaId: number;
  items: CtAgendaItem[];
  stand: LiveStand | null;
  gelesenUm: number | null;
  verlauf: Wechsel[];
  korrekturen: Korrektur[];
}

export function buehnenQuelle(u: BuehneUmgebung) {
  let zuletztGefragt = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let laeuft = false;
  let gestoppt = false;
  /** Seit dem Aufwachen aus der Ruhe schon einmal gelesen (oder gescheitert)? Vorher wäre der Stand von irgendwann. */
  let frisch = false;
  let weg = false;
  let g: Gelesen | null = null;
  let naechsterAblauf = -Infinity;
  let ablaufFehler: Error | null = null;
  let uhr: UhrMessung | null = null;
  let betriebsart: Betriebsart = STANDARD_BETRIEBSART;
  let betriebsartUm = -Infinity;
  let verlaufFaellig = false;
  let modul: number | null = null;
  const modulId = async () => (modul ??= await modulSuchen(u.speicher, u.wer));
  const stoerung = stoerungen(u.log);

  async function ablaufLesen(): Promise<void> {
    const termin = await u.termin();
    const leer = { stand: null, gelesenUm: null, verlauf: [], korrekturen: [] };
    const ohne: Gelesen = { ...leer, termin: null, agendaId: 0, items: [] };
    if (!termin) {
      g = ohne;
      return;
    }
    let a: CtAgenda | null;
    try {
      a = await u.ct.daten<CtAgenda>(`/events/${termin.id}/agenda`);
    } catch (f) {
      if ((f as { status?: unknown }).status !== 404) throw f;
      a = null;
    }
    if (!a || !hatAblauf(a) || a.id === undefined) {
      g = ohne; // Ablauf gelöscht oder leer – die nächste Terminsuche entscheidet neu.
      return;
    }
    const alt = g?.termin?.id === termin.id ? g : null;
    g = { ...(alt ?? leer), termin, agendaId: a.id, items: a.items };
    verlaufFaellig = true;
  }

  /** Verlauf und Betriebsart sind Beiwerk: Ein Lesefehler lässt den alten Wert stehen, ohne Schild. */
  async function beiwerkLesen(jetzt: number): Promise<void> {
    if (!g?.termin) return;
    if (verlaufFaellig) {
      verlaufFaellig = false;
      const v = await verlaufLesen(u.speicher, modulId, g.termin.id);
      if (v.ok) g = { ...g, verlauf: v.wechsel, korrekturen: v.korrekturen };
    }
    if (jetzt - betriebsartUm >= BETRIEBSART_MS) {
      const e = await einstellungenLesen(u.speicher, modulId);
      if (!e.fehler) {
        betriebsart = e.betriebsart;
        betriebsartUm = jetzt;
      }
    }
  }

  async function lesen(): Promise<void> {
    const jetzt = Date.now();
    if (jetzt >= naechsterAblauf) {
      try {
        await ablaufLesen();
        ablaufFehler = null;
        naechsterAblauf = jetzt + ABLAUF_MS;
      } catch (f) {
        ablaufFehler = f as Error;
        naechsterAblauf = jetzt + NOCHMAL_MS;
      }
    }
    // Mit einem bekannten Termin läuft der Live-Stand auch dann weiter, wenn gerade nur der Ablauf nicht zu lesen ist.
    if (!g?.termin) {
      if (ablaufFehler) throw ablaufFehler;
      return;
    }
    // Vor dem Live-Stand: So liegt zwischen einem Wechsel und dem Nachlesen des Verlaufs ein Takt – das klickende Gerät hält ihn
    // erst nach dem Schalten fest.
    await beiwerkLesen(jetzt);
    const gesendet = Date.now();
    const r = await liveLesen(u.alt, g.termin.id, g.agendaId);
    if (!r.ok) throw new Error(`Live-Stand nicht lesbar (${r.grund})`);
    const um = Date.now();
    uhr = uhrAbgleich(uhr, uhrMessung(r.stand, gesendet, um));
    if (g.stand && (g.stand.stelle !== r.stand.stelle || g.stand.seit !== r.stand.seit))
      verlaufFaellig = true;
    g = { ...g, stand: r.stand, gelesenUm: um };
    if (ablaufFehler) throw ablaufFehler;
  }

  async function takt(): Promise<void> {
    timer = null;
    laeuft = true;
    try {
      await lesen();
      weg = false;
      stoerung.behoben('buehne', 'Bühne: wieder mit ChurchTools verbunden');
    } catch (f) {
      weg = true;
      stoerung.melden('buehne', `Bühne: ${(f as Error).message} – der letzte Stand bleibt stehen`);
    }
    laeuft = false;
    frisch = true;
    if (!gestoppt && Date.now() - zuletztGefragt < RUHE_MS)
      timer = setTimeout(() => void takt(), LIVE_MS);
  }

  return {
    /** Was `/buehne/stand` liefert. Jeder Aufruf hält das Lesen für 10 s wach; er wartet nie auf ChurchTools. */
    stand(): BuehnenQuelle {
      const jetzt = Date.now();
      if (!gestoppt && !laeuft && !timer) {
        if (jetzt - zuletztGefragt >= RUHE_MS) frisch = false;
        void takt();
      }
      zuletztGefragt = jetzt;
      const verbindung = u.ct.schluesselAbgelehnt() ? 'abgelaufen' : weg && frisch ? 'weg' : 'ok';
      if (!frisch || !g) return { roh: null, verbindung };
      const id = g.termin?.id ?? 0;
      return {
        verbindung,
        roh: {
          termin: g.termin && { id, name: g.termin.name, startDate: g.termin.startDate },
          items: g.items.map((i) => punktFuerBuehne(i, id)),
          stand: g.stand && standFuerBuehne(g.stand),
          verlauf: g.verlauf.map(wechselFuerBuehne),
          korrekturen: g.korrekturen.map(korrekturFuerBuehne),
          betriebsart,
          // Gerät minus ChurchTools; bis zur ersten Messung aus dem `Date`-Kopf (`ctJetzt`). Seite und Brücke haben dieselbe Uhr.
          versatz: uhr?.versatz ?? jetzt - u.ct.ctJetzt(),
          zeitzone: u.zeitzone(),
          gelesenUm: g.gelesenUm,
        },
      };
    },
    stoppen(): void {
      gestoppt = true;
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}

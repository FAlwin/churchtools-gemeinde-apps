/**
 * **Live weiterklicken im Liedblatt – laden und schalten** (LK1). EIN Kern für beide Auslieferungen: Die Erweiterung ruft ihn im
 * Browser auf, die Server-App auf dem Server; verschieden ist nur der Anschluss (`MitschaltPort`).
 *
 * Geschaltet wird wie mit einem Klick in der Live-Ansicht (`wechselSchreiben`, danach `verlaufSchreiben`), sonst stimmen Zeitkonto
 * und ± nicht. Vorbild der Abfolge ist die ProPresenter-Brücke (`bruecke/src/mitschalten.ts`).
 *
 * - **Das Ziel steht vorher fest** (ID des Ablaufpunkts): Tippen zwei im selben Moment, landen beide auf demselben Punkt.
 * - **Vor dem Schreiben frisch lesen:** Hat seit `erwartet` jemand geschaltet, wird nichts geschrieben. ChurchTools kennt keine
 *   Sperre – eine Lücke von Sekundenbruchteilen bleibt.
 * - **Das Recht prüft dieser Kern bei jedem Schalten**, denn ChurchTools prüft es beim Schreiben nicht.
 * - **Der Verlauf ist Beiwerk:** Fehlt der Dienstplaner, die Ablage oder das Recht daran, wird trotzdem geschaltet. Was nicht
 *   gespeichert ist, kommt als `offen` zurück; der Aufrufer gibt es beim nächsten Schalten wieder mit. So greift auch die
 *   Fehlklick-Regel (Rückgängig unter 30 s), wenn die Ablage nicht zu lesen ist. Die Ablage legt dieser Kern nie an.
 */
import type { AltAnfragePort } from '../ct/altSchnittstelle';
import {
  darfLiveLeiten,
  darfLiveSteuern,
  darfLiveSteuernMit,
  liveLesen,
  liveListe,
  liveSchreiben,
  type Betriebsart,
  type LiveGrund,
  type LivePunkt,
  type LiveStand,
  type LiveZiel,
} from '../ct/liveAgenda';
import {
  wechselLageAus,
  wechselSchreiben,
  type LiveSchreiber,
  type WechselErgebnis,
} from '../ct/liveKlick';
import { resetWechsel, termintagBeginn, zusammenfuehren, type Wechsel } from '../ct/liveVerlauf';
import { darfDienstPlanen, dienstRechteAus } from '../ct/dienstRechte';
import { diensteAus } from '../ct/dienste';
import { meineGruppen, type RohMitgliedschaft } from '../ct/gruppen';
import { modulSuchen } from '../ct/modulDaten';
import type { CtAgenda } from '../ct/typen';
import type { VersionPort } from '../ct/versionierterWert';
import { tagAusIso } from '../ct/zeit';
import { einstellungenLesen } from '../dienstplan/liveEinstellungen';
import {
  verlaufLesen,
  verlaufSchreiben,
  type VerlaufGrund,
} from '../dienstplan/liveVerlaufSpeicher';
import { istTerminAdmin, type RohTermin } from '../dienstplan/termine';

/** Kürzel des Dienstplaners in ChurchTools – in seinem Speicher liegen Live-Verlauf und Einstellungen. */
export const DIENSTPLANER_KUERZEL = 'dienstplaner';

/** So viele nicht gespeicherte Wechsel werden höchstens mitgeführt (die neuesten). */
export const MAX_OFFEN = 200;

export interface MitschaltPort {
  /** Der Speicher des Dienstplaners; über `daten` wird auch alles andere gelesen (`GET /api<pfad>`). */
  speicher: VersionPort;
  alt: AltAnfragePort;
  /** Wer angemeldet ist – **frisch gefragt**; wirft 401, wenn niemand. */
  ichId(): Promise<number>;
  /** Zeitzone der Gemeinde. */
  zeitzone: string;
}

/** Was das Liedblatt über einen Termin wissen muss. Ohne Recht nur das – dann gibt es keinen Knopf. */
export type LiveTermin =
  | { darf: false }
  | {
      darf: true;
      agendaId: number;
      tag: string;
      zeitzone: string;
      betriebsart: Betriebsart;
      liste: LivePunkt[];
    };

export interface MitschaltAuftrag {
  /** ID des Ablaufpunkts, auf den Live gehen soll; `null` = „noch nicht gestartet“ (Rückgängig nach „Starten“). */
  ziel: number | null;
  /** Der Stand, den die Person gesehen hat. */
  erwartet: { stelle: number | null; seit: number | null };
  /** Eigene Wechsel, die noch nicht im Verlauf stehen. */
  offen: Wechsel[];
}

export type MitschaltErgebnis =
  | {
      art: 'geschaltet';
      stand: LiveStand;
      /** Eigene Wechsel, die noch nicht im Verlauf stehen (leer = alles gespeichert). */
      offen: Wechsel[];
      /** Warum der Verlauf nicht gespeichert ist; `null` = gespeichert. */
      verlauf: VerlaufGrund | null;
      /** Der alte Punkt läuft mit seiner Zeit weiter (Fehlklick-Regel). */
      fortgesetzt: boolean;
    }
  /** Live steht schon dort – jemand anderes war gleichzeitig dran, oder ein früherer Versuch kam doch an. */
  | { art: 'schon-dort'; stand: LiveStand }
  /** Inzwischen hat jemand woandershin geschaltet. Nichts geschrieben. */
  | { art: 'inzwischen'; stand: LiveStand }
  /** Nicht gestartet und noch vor dem Termintag. Nichts geschrieben. */
  | { art: 'zu-frueh' }
  /** Der Punkt steht nicht mehr im Ablauf. Nichts geschrieben. */
  | { art: 'punkt-weg' }
  | { art: 'darf-nicht' }
  | { art: 'fehler'; grund: LiveGrund };

const modulVon = (p: MitschaltPort) => (): Promise<number> =>
  modulSuchen(p.speicher, 'Der Dienstplaner');

const nichtLesbar = (p: MitschaltPort, was: string): Error =>
  p.speicher.fehler(502, `ChurchTools hat ${was} nicht vollständig geliefert.`);

/**
 * Mit toter Sitzung antwortet ChurchTools nicht verlässlich mit 401 (#381), sondern auch mit leeren Daten oder 403. Scheitert
 * etwas, zählt deshalb zuerst, ob noch jemand angemeldet ist – sonst sähe „abgemeldet“ wie „kein Recht“ aus.
 */
async function mitAnmeldung<T>(
  p: MitschaltPort,
  lesen: (ich: Promise<number>) => Promise<T>,
): Promise<T> {
  const ich = p.ichId();
  try {
    return await lesen(ich);
  } catch (e) {
    await ich;
    throw e;
  }
}

/** Der Termin, und ob ich dort steuern darf – dieselben Regeln wie im Dienstplaner (`planAus`, `LiveAnsicht`). */
async function rechtLesen(p: MitschaltPort, eventId: number, ich: Promise<number>) {
  const [termin, diensteRoh, ichId] = await Promise.all([
    p.speicher.daten<RohTermin | null>(`/events/${eventId}?include=eventServices`),
    p.speicher.daten<unknown>('/services'),
    ich,
  ]);
  if (!termin || !Array.isArray(termin.eventServices)) throw nichtLesbar(p, 'den Termin');
  if (!Array.isArray(diensteRoh)) throw nichtLesbar(p, 'die Dienste');
  const dienste = diensteAus(diensteRoh as Parameters<typeof diensteAus>[0]);
  if (darfLiveSteuern(termin, dienste, ichId)) return { termin, darf: true };

  // Nicht eingeteilt: Leitungen und Verantwortliche nur, solange die Einstellung es erlaubt.
  const { leitungSteuert } = await einstellungenLesen(p.speicher, modulVon(p));
  if (!leitungSteuert) return { termin, darf: false };
  const admin = istTerminAdmin(termin, ichId);
  // Ohne steuernden Dienst an diesem Termin kann niemand als Leitung steuern – dann sind die Rechte egal.
  if (admin || !darfLiveLeiten(termin, dienste, () => true, false)) {
    return { termin, darf: darfLiveSteuernMit(false, admin, leitungSteuert) };
  }
  const [rechteRoh, mitgliedschaften, rollen] = await Promise.all([
    p.speicher.daten<Record<string, Record<string, unknown>> | null>('/permissions/global'),
    p.speicher.daten<RohMitgliedschaft[] | null>(`/persons/${ichId}/groups`),
    p.speicher.daten<{ id?: unknown; isLeader?: unknown }[] | null>('/group/roles'),
  ]);
  if (!Array.isArray(mitgliedschaften) || !Array.isArray(rollen))
    throw nichtLesbar(p, 'die Gruppen');
  const rechte = dienstRechteAus(rechteRoh, (s, m) => p.speicher.fehler(s, m));
  const geleitet = new Set(
    meineGruppen(mitgliedschaften, rollen)
      .filter((g) => g.leitung)
      .map((g) => g.id),
  );
  const leitung = darfLiveLeiten(
    termin,
    dienste,
    (id) => {
      const d = dienste.get(id);
      return d !== undefined && darfDienstPlanen(rechte, d, geleitet);
    },
    admin,
  );
  return { termin, darf: darfLiveSteuernMit(false, leitung, leitungSteuert) };
}

/** Der Ablauf, wie ChurchTools ihn zählt. Aus den **rohen** Punkten – sonst verrutscht die Stelle. */
async function ablaufLesen(p: MitschaltPort, eventId: number) {
  const a = await p.speicher.daten<CtAgenda | null>(`/events/${eventId}/agenda`);
  if (!a || a.id === undefined || !Array.isArray(a.items)) throw nichtLesbar(p, 'den Ablauf');
  return { agendaId: a.id, liste: liveListe(a.items, eventId) };
}

/** Einmal beim Öffnen. **Wirft**, wenn etwas nicht lesbar ist – ein Aussetzer ist kein „darf nicht“. */
export async function liveTerminLaden(p: MitschaltPort, eventId: number): Promise<LiveTermin> {
  const { termin, darf } = await mitAnmeldung(p, (ich) => rechtLesen(p, eventId, ich));
  if (!darf) return { darf: false };
  const [ablauf, { betriebsart }] = await Promise.all([
    ablaufLesen(p, eventId),
    einstellungenLesen(p.speicher, modulVon(p)),
  ]);
  const tag = tagAusIso(termin.startDate, p.zeitzone);
  return { darf: true, ...ablauf, tag, zeitzone: p.zeitzone, betriebsart };
}

/** Der Live-Stand – im Takt, solange „Live“ an ist. */
export const liveStandLaden = (p: MitschaltPort, eventId: number, agendaId: number) =>
  liveLesen(p.alt, eventId, agendaId);

/** Ein fehlgeschlagenes Lesen einordnen. Nur ein echtes 401 heißt „abgemeldet“. */
function grundAus(status: number | null): LiveGrund {
  if (status === 401) return 'abgemeldet';
  if (status === 403) return 'kein-recht';
  return 'voruebergehend';
}

/** `null` und 0 heißen beide „nicht gestartet“. */
const stelleVon = (s: { stelle: number | null }) => s.stelle ?? 0;

/**
 * Zurück auf „nicht gestartet“ – wie „Zurücksetzen“ in der Live-Ansicht: Im Verlauf steht ein `reset`, der alles davor verwirft.
 * Ohne ihn liefe ein Fehlstart im Verlauf weiter, bis wirklich gestartet wird.
 */
async function zuruecksetzen(
  schreiben: LiveSchreiber,
  verlauf: readonly Wechsel[],
  vorher: LiveStand,
): Promise<WechselErgebnis> {
  const r = await schreiben({ stelle: 0, zusatzSek: 0 });
  if (!r.ok) return r;
  const reset = resetWechsel(verlauf, vorher, r.stand, r.stand.serverZeit);
  return { ok: true, stand: r.stand, neue: [reset], fehlklick: null };
}

/** **Schalten.** Wirft nie; nichts wird von selbst wiederholt – später wäre es womöglich falsch. */
export async function mitschalten(
  p: MitschaltPort,
  eventId: number,
  auftrag: MitschaltAuftrag,
): Promise<MitschaltErgebnis> {
  const modul = modulVon(p);
  let gelesen;
  try {
    gelesen = await mitAnmeldung(p, (ich) =>
      Promise.all([
        rechtLesen(p, eventId, ich),
        ablaufLesen(p, eventId),
        verlaufLesen(p.speicher, modul, eventId),
      ]),
    );
  } catch (e) {
    return { art: 'fehler', grund: grundAus(p.alt.status(e)) };
  }
  const [{ termin, darf }, { agendaId, liste }, v] = gelesen;
  if (!darf) return { art: 'darf-nicht' };
  const stelle = auftrag.ziel === null ? 0 : liste.findIndex((x) => x.id === auftrag.ziel) + 1;
  if (auftrag.ziel !== null && stelle === 0) return { art: 'punkt-weg' };

  // Zuletzt lesen, damit zwischen Lesen und Schreiben so wenig Zeit wie möglich liegt.
  const live = await liveLesen(p.alt, eventId, agendaId);
  if (!live.ok) return { art: 'fehler', grund: live.grund };
  const vorher = live.stand;
  if (stelleVon(vorher) === stelle) return { art: 'schon-dort', stand: vorher };
  const { erwartet } = auftrag;
  if (stelleVon(vorher) !== stelleVon(erwartet) || vorher.seit !== erwartet.seit)
    return { art: 'inzwischen', stand: vorher };
  const termintag = termintagBeginn(tagAusIso(termin.startDate, p.zeitzone), p.zeitzone);
  if (stelleVon(vorher) === 0 && vorher.serverZeit < termintag) return { art: 'zu-frueh' };

  const verlauf = zusammenfuehren(v.ok ? v.wechsel : [], auftrag.offen);
  const schreiben = (ziel: LiveZiel) => liveSchreiben(p.alt, eventId, agendaId, ziel);
  const w =
    stelle === 0
      ? await zuruecksetzen(schreiben, verlauf, vorher)
      : await wechselSchreiben(
          schreiben,
          { stelle, zusatzSek: 0 },
          wechselLageAus({ verlauf, punkte: liste, vorher, termintag }),
        );
  if (!w.ok) return { art: 'fehler', grund: w.grund };

  const neue = zusammenfuehren(auftrag.offen, w.neue);
  const r = await verlaufSchreiben(p.speicher, modul, eventId, neue, [], { anlegen: false });
  return {
    art: 'geschaltet',
    stand: w.stand,
    offen: r.ok ? [] : neue.slice(-MAX_OFFEN),
    verlauf: r.ok ? null : r.grund,
    fortgesetzt: w.fehlklick !== null,
  };
}

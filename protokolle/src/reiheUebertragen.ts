/**
 * **Die Reihe in die Events übertragen** – der Ablauf hinter dem Fenster „In Events übertragen“.
 *
 * - `ladeEventLagen`: jedes zugeordnete Event **frisch** lesen (`GET /events/{id}`), **nacheinander** (429-Lehre: nie ein
 *   Schwung gleichzeitig), und daraus die Infos und das Recht (`darfTerminAendern`: Kalender mit „edit events“ aus
 *   `/permissions/global`, Admins des Events aus der frischen Antwort) ableiten. Ein Event, das sich nicht lesen lässt, ist
 *   „nicht gelesen“ – nie „aktuell“ (vorübergehend ist nicht ungültig). **Ist „Name als Predigtserie setzen“ an** (Scheibe 4),
 *   kommt je Event der Ablauf dazu (`GET /events/{id}/agenda`: 404 = kein Ablauf, `isLocked` = abgeschlossen) und das Recht
 *   „Ablauf bearbeiten“ (`darfAblaufBearbeiten`, `edit agenda` – ein anderes Recht als „Infos ändern“). **Ohne das Häkchen
 *   wird kein Ablauf angefasst – nicht einmal gelesen.**
 * - `uebertragen`: schreibt **nacheinander**, je Event in dieser Reihenfolge: **Infos** (`infosSpeichern`: frisch lesen, per
 *   PATCH nur den Text schreiben, nachlesen, Konflikt) → ggf. **Ablauf anlegen** (`ablaufAnlegen`: liest vorher und nachher, überschreibt nie
 *   einen vorhandenen) → **Serie setzen** (`serieSetzen`, nur `{ series }`) und **nachlesen** – ein 200 ist kein Beleg (Lehre
 *   11.08.2026): erst wenn der gelesene Ablauf die Serie trägt, gilt sie als gesetzt. Ein Fehler an einem Schritt oder Event
 *   bricht die anderen nicht ab; **nie wird etwas gelöscht oder `series: null` geschrieben**, und ein unklarer Anlege-Aufruf
 *   wird nie wiederholt. Wirft nie.
 */
import { ABLAUF_NICHT_ANGELEGT } from '@shared/ct/ablaufAnlegen';
import { ablaufTerminVon, darfAblaufBearbeiten } from '@shared/ct/ablaufRecht';
import { istNichtGefunden } from '@shared/ct/setlistKern';
import { serieAus, serieFehler } from '@shared/ct/schreibKern';
import { infosAus, darfTerminAendern, type InfosErgebnis } from '@shared/ct/terminInfos';
import type { CtAgenda } from '@shared/ct/typen';
import type { EventLage, SerieLage, Themenreihe } from '@shared/protokolle/themenreihe';
import type { AblaufVorlage } from '@shared/types/index';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import type { FrischesEvent } from '@ui/ct/terminInfosPort';

/** Die Anschlüsse – im Browser `leseEvent`, `speichereInfos` und die Ablauf-Bausteine (`ReiheUebertragenFenster`). */
export interface UebertragenPort {
  /** `GET /events/{id}` – frisch. */
  event(eventId: number): Promise<FrischesEvent>;
  /** `infosSpeichern`: `gesehen` = der beim Öffnen gelesene Text. */
  speichern(eventId: number, neu: string, gesehen: string): Promise<InfosErgebnis>;
  /** `GET /events/{id}/agenda` – frisch; wirft 404, wenn es keinen Ablauf gibt. */
  agenda(eventId: number): Promise<CtAgenda>;
  /** `ablaufAnlegen` aus einer Vorlage (liest vorher und nachher; wirft 409, wenn es schon einen gibt). */
  ablaufAnlegen(eventId: number, kalenderId: number, vorlageId: number): Promise<void>;
  /** `serieSetzen`: `PUT …/agenda` mit nur `{ series }`. Nur mit einem nicht leeren Text aufrufen. */
  serieSetzen(eventId: number, text: string): Promise<unknown>;
  /** Die Ablauf-Vorlagen (wirft, wenn keine Liste kommt). */
  vorlagen(): Promise<AblaufVorlage[]>;
}

/** Was das Fenster je Event weiß. */
export interface EventZustand {
  lage: EventLage | null;
  /** Nur bei gesetztem Häkchen „Predigtserie“ und gelesenem Event. */
  serie?: SerieLage;
  /** Name und Beginn aus der frischen Antwort – für die Überschrift im Fenster. */
  name: string;
  startDate: string;
  /** Warum es nicht gelesen werden konnte (Meldung für das Etikett). */
  fehler?: string;
}

/**
 * Die Rechte des Nutzers an Events – `kalender` = Kalender-IDs mit „edit events“ (`eventInfosKalender`; `null` = alle),
 * `ablaufKalender` = Kalender-IDs mit „edit agenda“ (`ablaufBearbeitenKalender`; `null` = alle), `ich` = Person-ID.
 */
export interface EventRechte {
  kalender: readonly number[] | null;
  ablaufKalender: readonly number[] | null;
  ich: number | null;
}

/** Jedes Event der Reihe frisch lesen, nacheinander. Wirft nie. */
export async function ladeEventLagen(
  port: Pick<UebertragenPort, 'event' | 'agenda'>,
  reihe: Pick<Themenreihe, 'zeilen' | 'predigtserie'>,
  rechte: EventRechte,
): Promise<Map<number, EventZustand>> {
  const ids = [
    ...new Set(reihe.zeilen.map((z) => z.eventId).filter((e): e is number => e !== null)),
  ];
  const aus = new Map<number, EventZustand>();
  for (const id of ids) {
    try {
      const ev = await port.event(id);
      const termin = ablaufTerminVon(ev);
      const zustand: EventZustand = {
        lage: {
          text: infosAus(ev),
          darf: darfTerminAendern(
            { isAdmin: false, terminKalender: rechte.kalender },
            termin,
            rechte.ich,
          ),
        },
        name: typeof ev.name === 'string' ? ev.name : '',
        startDate: typeof ev.startDate === 'string' ? ev.startDate : '',
      };
      // Der Ablauf nur, wenn die Serie überhaupt gesetzt werden soll – und nur, wenn man ihn ändern dürfte.
      if (reihe.predigtserie === true) {
        const darf = darfAblaufBearbeiten(
          { isAdmin: false, ablaufKalender: rechte.ablaufKalender },
          termin,
          rechte.ich,
        );
        zustand.serie = {
          ablauf: darf ? await ablaufLesen(port, id) : { art: 'nichtGelesen' },
          darf,
          kalenderId: termin.kalenderId ?? null,
        };
      }
      aus.set(id, zustand);
    } catch (e) {
      aus.set(id, { lage: null, name: '', startDate: '', fehler: fehlerMeldung(e).text });
    }
  }
  return aus;
}

/** Den Ablauf eines Events lesen: 404 = es gibt keinen, jeder andere Fehler = nicht gelesen (nie „kein Ablauf“). Wirft nie. */
async function ablaufLesen(
  port: Pick<UebertragenPort, 'agenda'>,
  eventId: number,
): Promise<SerieLage['ablauf']> {
  try {
    const a = await port.agenda(eventId);
    return {
      art: 'da',
      serie: typeof a.series === 'string' ? a.series : null,
      gesperrt: a.isLocked === true,
    };
  } catch (e) {
    return istNichtGefunden(e) ? { art: 'keiner' } : { art: 'nichtGelesen' };
  }
}

export interface Auftrag {
  eventId: number;
  /** Die Infos schreiben – fehlt, wenn sie nichts zu tun haben. */
  infos?: {
    /** Der ganze neue Text der Infos. */
    neuerText: string;
    /** Der Text, wie das Fenster ihn beim Öffnen frisch las. */
    gesehen: string;
  };
  /** Die Predigtserie setzen – fehlt, wenn sie nichts zu tun hat (oder das Häkchen aus ist). */
  serie?: {
    /** Der Reihenname (wird hier erneut zu `serieAus` gekürzt; leer wird nie geschrieben). */
    name: string;
    /** Der Kalender des Events – nötig nur zum Anlegen. */
    kalenderId: number | null;
    /** `null`: Der Ablauf ist da. Eine Nummer: erst aus dieser Vorlage anlegen. */
    vorlageId: number | null;
  };
}

export type Ergebnis =
  | { art: 'ok' }
  /** Die Infos wurden inzwischen woanders geändert – nichts geschrieben, Fenster neu öffnen. */
  | { art: 'konflikt' }
  /** ChurchTools lehnt ab (403). */
  | { art: 'verweigert' }
  /** ChurchTools hat geantwortet, aber den Text nicht übernommen. */
  | { art: 'nichtUebernommen'; meldung: string }
  /** Netz, 502/504, gebremst … – nicht übertragen, bitte noch einmal. */
  | { art: 'fehler'; meldung: string };

export type SerieErgebnis =
  /** Der nachgelesene Ablauf trägt die Serie. */
  | { art: 'ok' }
  /** Der Ablauf ist abgeschlossen (423) – nichts geändert. */
  | { art: 'abgeschlossen' }
  /** ChurchTools lehnt ab (403): kein Recht „Ablauf bearbeiten“. */
  | { art: 'verweigert' }
  /** Beim Anlegen gab es inzwischen schon einen Ablauf – nichts angelegt, keine Serie gesetzt; Fenster neu öffnen. */
  | { art: 'schonAblauf' }
  /** ChurchTools hat „ja“ gesagt, das Nachlesen zeigt etwas anderes – gilt als nicht gesetzt. */
  | { art: 'nichtUebernommen'; meldung: string }
  /** Alles andere (Netz, 502/504, gebremst, Lesefehler) – nicht (sicher) gesetzt, bitte noch einmal. */
  | { art: 'fehler'; meldung: string };

/** Was an einem Event geschah – `null` = der Schritt war nicht beauftragt. */
export interface EventErgebnis {
  infos: Ergebnis | null;
  /** Der Ablauf wurde angelegt (und beim Nachlesen gefunden). */
  ablaufAngelegt: boolean;
  serie: SerieErgebnis | null;
}

async function infosSchritt(
  port: Pick<UebertragenPort, 'speichern'>,
  eventId: number,
  infos: NonNullable<Auftrag['infos']>,
): Promise<Ergebnis> {
  try {
    const r = await port.speichern(eventId, infos.neuerText, infos.gesehen);
    return r.ok ? { art: 'ok' } : { art: 'konflikt' };
  } catch (err) {
    return err instanceof NichtUebernommen
      ? { art: 'nichtUebernommen', meldung: err.message }
      : err instanceof ApiError && err.status === 403
        ? { art: 'verweigert' }
        : { art: 'fehler', meldung: fehlerMeldung(err).text };
  }
}

const status = (e: unknown): number | null => (e instanceof ApiError ? e.status : null);

/**
 * Ablauf anlegen (wenn gewünscht), Serie setzen, nachlesen. **Setzt nie `series: null`:** Ein leerer oder zu langer Name
 * wird gar nicht erst geschrieben (`serieSetzen` machte aus leer ein Entfernen der Serie).
 */
async function serieSchritt(
  port: Pick<UebertragenPort, 'ablaufAnlegen' | 'serieSetzen' | 'agenda'>,
  eventId: number,
  serie: NonNullable<Auftrag['serie']>,
): Promise<{ ablaufAngelegt: boolean; serie: SerieErgebnis }> {
  const name = serieAus(serie.name);
  if (name === null) {
    return {
      ablaufAngelegt: false,
      serie: {
        art: 'fehler',
        meldung: 'Die Reihe hat keinen Namen – es wird keine Serie gesetzt.',
      },
    };
  }
  const zuLang = serieFehler(name);
  if (zuLang) return { ablaufAngelegt: false, serie: { art: 'fehler', meldung: zuLang } };

  let ablaufAngelegt = false;
  if (serie.vorlageId !== null) {
    if (serie.kalenderId === null) {
      return {
        ablaufAngelegt: false,
        serie: {
          art: 'fehler',
          meldung: 'Der Kalender dieses Events ist unbekannt – es wird kein Ablauf angelegt.',
        },
      };
    }
    try {
      await port.ablaufAnlegen(eventId, serie.kalenderId, serie.vorlageId);
      ablaufAngelegt = true;
    } catch (e) {
      // Nichts wird wiederholt: Ein zweiter Anlege-Aufruf, wenn der erste unklar ausging, könnte einen Ablauf überschreiben.
      const s = status(e);
      const ergebnis: SerieErgebnis =
        s === 409
          ? { art: 'schonAblauf' }
          : s === 403
            ? { art: 'verweigert' }
            : e instanceof ApiError && e.message === ABLAUF_NICHT_ANGELEGT
              ? { art: 'nichtUebernommen', meldung: e.message }
              : {
                  art: 'fehler',
                  meldung: `${fehlerMeldung(e).text} Ob der Ablauf angelegt wurde, zeigt ein neues Öffnen des Fensters.`,
                };
      return { ablaufAngelegt: false, serie: ergebnis };
    }
  }

  try {
    await port.serieSetzen(eventId, name);
  } catch (e) {
    const s = status(e);
    const ergebnis: SerieErgebnis =
      s === 423
        ? { art: 'abgeschlossen' }
        : s === 403
          ? { art: 'verweigert' }
          : e instanceof NichtUebernommen
            ? { art: 'nichtUebernommen', meldung: e.message }
            : { art: 'fehler', meldung: fehlerMeldung(e).text };
    return { ablaufAngelegt, serie: ergebnis };
  }

  // Ein 200 ist kein Beleg: Erst die nachgelesene Serie zählt.
  try {
    const nachgelesen = await port.agenda(eventId);
    if (serieAus(typeof nachgelesen.series === 'string' ? nachgelesen.series : null) === name) {
      return { ablaufAngelegt, serie: { art: 'ok' } };
    }
    return {
      ablaufAngelegt,
      serie: {
        art: 'nichtUebernommen',
        meldung: 'ChurchTools hat die Predigtserie nicht übernommen. Bitte noch einmal versuchen.',
      },
    };
  } catch (e) {
    return {
      ablaufAngelegt,
      serie: {
        art: 'fehler',
        meldung: `${fehlerMeldung(e).text} Ob die Predigtserie gesetzt wurde, zeigt ein neues Öffnen des Fensters.`,
      },
    };
  }
}

/**
 * Nacheinander schreiben; je Event ein Ergebnis (Infos, Ablauf, Serie getrennt). Wirft nie – ein Fehler bei einem Event oder
 * Schritt lässt die anderen laufen.
 */
export async function uebertragen(
  port: Pick<UebertragenPort, 'speichern' | 'ablaufAnlegen' | 'serieSetzen' | 'agenda'>,
  auftraege: readonly Auftrag[],
  fortschritt?: (eventId: number, ergebnis: EventErgebnis) => void,
): Promise<Map<number, EventErgebnis>> {
  const aus = new Map<number, EventErgebnis>();
  for (const a of auftraege) {
    const infos = a.infos ? await infosSchritt(port, a.eventId, a.infos) : null;
    const s = a.serie ? await serieSchritt(port, a.eventId, a.serie) : null;
    const e: EventErgebnis = {
      infos,
      ablaufAngelegt: s?.ablaufAngelegt ?? false,
      serie: s?.serie ?? null,
    };
    aus.set(a.eventId, e);
    fortschritt?.(a.eventId, e);
  }
  return aus;
}

/** Ist an diesem Event alles gelungen, was beauftragt war? */
export const alleOk = (e: EventErgebnis): boolean =>
  (e.infos === null || e.infos.art === 'ok') && (e.serie === null || e.serie.art === 'ok');

/**
 * **Die eine Zusammenfassung** am Ende: „2 Abläufe angelegt, 4 Predigtserien gesetzt, 2 Infos übertragen“ – und, was nicht
 * ging, „1 Predigtserie nicht gesetzt“, „1 Infos nicht übertragen“. Leer, wenn nichts beauftragt war.
 */
export function zusammenfassung(ergebnisse: Iterable<EventErgebnis>): string {
  let abl = 0;
  let serieOk = 0;
  let serieNein = 0;
  let infosOk = 0;
  let infosNein = 0;
  for (const e of ergebnisse) {
    if (e.ablaufAngelegt) abl++;
    if (e.serie?.art === 'ok') serieOk++;
    else if (e.serie) serieNein++;
    if (e.infos?.art === 'ok') infosOk++;
    else if (e.infos) infosNein++;
  }
  const n = (zahl: number, eins: string, viele: string) => `${zahl} ${zahl === 1 ? eins : viele}`;
  return [
    abl > 0 && `${n(abl, 'Ablauf', 'Abläufe')} angelegt`,
    serieOk > 0 && `${n(serieOk, 'Predigtserie', 'Predigtserien')} gesetzt`,
    infosOk > 0 && `${infosOk} Infos übertragen`,
    serieNein > 0 && `${n(serieNein, 'Predigtserie', 'Predigtserien')} nicht gesetzt`,
    infosNein > 0 && `${infosNein} Infos nicht übertragen`,
  ]
    .filter((x): x is string => x !== false)
    .join(', ');
}

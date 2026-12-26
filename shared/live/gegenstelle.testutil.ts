/**
 * **Ein nachgebautes ChurchTools für „Live weiterklicken“** (LK1) – auf der Ebene von `fetch`, damit der Browser- und der
 * Server-Anschluss dieselben Fälle durchlaufen (`faelle.testutil.ts`). Verhalten wie gemessen: Die Live-Stelle liegt an der alten
 * Schnittstelle, `switchdate` wandert nur bei einer anderen Stelle, geprüft wird beim Schreiben kein Recht; ein fehlendes Recht am
 * Speicher einer Erweiterung kommt als 401, eine tote Sitzung bei `whoami` als 200 mit der ID -1.
 */
import type { CtAgendaItem } from '../ct/typen';
import type { Wechsel } from '../ct/liveVerlauf';
import type { Wert } from '../ct/modulDaten';
import { VERLAUF_KATEGORIE, verlaufText, wechselAusWert } from '../dienstplan/liveVerlaufSpeicher';
import type { Versioniert } from '../ct/versionierterWert';
import {
  EINSTELLUNGEN_ART,
  EINSTELLUNGEN_KATEGORIE,
  type DienstplanerEinstellungen,
} from '../dienstplan/liveEinstellungen';

export const TERMIN = 397;
export const AGENDA = 10_397;
export const ICH = 19;
/** Dienst „Musik“ mit „Live-Agenda steuern“; seine ChurchTools-Gruppe. */
export const DIENST = 5;
export const GRUPPE = 9;
const DIENSTGRUPPE = 2;
const MODUL = 7;
const KAT_VERLAUF = 60;
const KAT_EINSTELLUNGEN = 61;
/** So., 13.12.2026, 10:00 in Donrath. */
export const T0 = Date.parse('2026-12-13T09:00:00Z');

/** Stelle in der Live-Liste (die Überschrift zählt nicht): Begrüßung 1, Lied A 2, Lied B ohne Dauer 3, Lied C 4, Segen 5. */
export const PUNKT = { begruessung: 11, liedA: 13, liedB: 14, liedC: 15, segen: 16 } as const;
const lied = (id: number, title: string, duration: number): CtAgendaItem => ({
  id,
  title,
  type: 'song',
  duration,
  song: { songId: id * 10, arrangementId: id * 100, title } as CtAgendaItem['song'],
});
export const ablauf = (): CtAgendaItem[] => [
  { id: PUNKT.begruessung, title: 'Begrüßung', type: 'normal', duration: 300 },
  { id: 12, title: 'Lobpreis', type: 'header', duration: 0 },
  lied(PUNKT.liedA, 'Lied A', 240),
  lied(PUNKT.liedB, 'Lied B', 0),
  lied(PUNKT.liedC, 'Lied C', 240),
  { id: PUNKT.segen, title: 'Segen', type: 'normal', duration: 60 },
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const verboten = () => json({ messageKey: 'error.forbidden', message: 'Forbidden' }, 403);

export class LiveGegenstelle {
  jetzt = T0;
  punkte = ablauf();
  pos: number | null = null;
  zusatz = 0;
  switchdate: number | null = null;
  geschrieben: { stelle: number; zusatz: number }[] = [];
  werte: Wert[] = [];
  /** Verlauf-Kategorie angelegt? Der Kern darf das nie. */
  angelegt = 0;

  eingeteilt = true;
  leitet = false;
  terminAdmin = false;
  leitungSteuert = true;

  angemeldet = true;
  /** Was die alte Schnittstelle mit toter Sitzung tut. */
  toteSitzung: 401 | 'anmeldeseite' = 401;
  /** ChurchTools nennt nach dem Zurücksetzen keinen Zeitpunkt. */
  resetOhneZeit = false;
  modulDa = true;
  ablageDa = true;
  /** Fehlendes Recht am Speicher: ChurchTools antwortet 401, obwohl die Sitzung lebt. */
  ablageVerboten = false;
  /** Was die Live-Abfrage statt einer Antwort tut. */
  liveLesen: 'ok' | 429 | 403 | 503 | 'zeit' = 'ok';
  /** `PUT`/`POST` von Werten scheitert vorübergehend. */
  wertFehler = false;
  /** Jemand anderes schaltet, kurz bevor der Kern den Stand liest. */
  dazwischen: number | null = null;

  /** Ein Wechsel, wie ChurchTools ihn verbucht. */
  schalte(stelle: number, zusatz = 0): void {
    if (stelle !== this.pos) this.switchdate = this.jetzt;
    this.pos = stelle;
    this.zusatz = zusatz;
  }

  erwartet() {
    return { stelle: this.pos, seit: this.switchdate };
  }

  verlauf(): Wechsel[] {
    return this.werte.flatMap((w) => wechselAusWert(w, TERMIN) ?? []);
  }

  legeVerlauf(w: Wechsel[]): void {
    this.werte.push({
      id: 1,
      dataCategoryId: KAT_VERLAUF,
      value: verlaufText(TERMIN, w) as string,
    });
  }

  fetch = (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.includes('/index.php'))
      return this.alt(new URLSearchParams(String(init.body as unknown)));
    const pfad = url.slice(url.indexOf('/api/') + 4).split('?')[0];
    const speicher = pfad.startsWith('/custommodules');
    if (pfad === '/whoami') {
      const data = this.angemeldet ? { id: ICH } : { id: -1, lastName: 'Anonymous' };
      return Promise.resolve(json({ data }));
    }
    if (!this.angemeldet) return Promise.resolve(this.anonym(pfad));
    if (speicher && pfad !== '/custommodules' && this.ablageVerboten) {
      return Promise.resolve(json({ message: 'Session expired!' }, 401));
    }
    if (init.method && init.method !== 'GET') return Promise.resolve(this.schreibe(pfad, init));
    const data = this.lies(pfad);
    return Promise.resolve(
      data === undefined ? json({ message: 'nicht da' }, 404) : json({ data }),
    );
  };

  /** Tote Sitzung (#381): verlässlich 401 gibt nur das Token, anderes kommt leer oder verboten. */
  private anonym(pfad: string): Response {
    if (pfad === '/csrftoken') return json({ message: 'Session expired!' }, 401);
    if (pfad === '/permissions/global') return json({ data: { churchservice: { view: false } } });
    return pfad.startsWith('/events/') ? verboten() : json({ data: [] });
  }

  private lies(pfad: string): unknown {
    const kat = `/custommodules/${MODUL}/customdatacategories`;
    switch (pfad) {
      case '/csrftoken':
        return 'csrf-attrappe';
      case `/events/${TERMIN}`:
        return {
          id: TERMIN,
          name: 'Gottesdienst',
          startDate: '2026-12-13T09:00:00Z',
          endDate: '2026-12-13T10:30:00Z',
          adminIds: this.terminAdmin ? [ICH] : [],
          eventServices: [
            { id: 1, serviceId: DIENST, personId: this.eingeteilt ? ICH : 77, isValid: true },
          ],
        };
      case `/events/${TERMIN}/agenda`:
        return { id: AGENDA, items: this.punkte };
      case '/services':
        return [
          {
            id: DIENST,
            name: 'Musik',
            serviceGroupId: DIENSTGRUPPE,
            groupIds: [GRUPPE],
            allowControlLiveAgenda: true,
          },
        ];
      case '/permissions/global':
        return { churchservice: { view: true, 'edit servicegroup': [] } };
      case `/persons/${ICH}/groups`:
        return [
          {
            group: { domainIdentifier: String(GRUPPE), title: 'Musikteam' },
            groupTypeRoleId: this.leitet ? 2 : 1,
            groupMemberStatus: 'active',
          },
        ];
      case '/group/roles':
        return [
          { id: 1, isLeader: false },
          { id: 2, isLeader: true },
        ];
      case '/custommodules':
        return this.modulDa ? [{ id: MODUL, shorty: 'dienstplaner' }] : [];
      case kat:
        return [
          ...(this.ablageDa ? [{ id: KAT_VERLAUF, shorty: VERLAUF_KATEGORIE.kuerzel }] : []),
          { id: KAT_EINSTELLUNGEN, shorty: EINSTELLUNGEN_KATEGORIE.kuerzel },
        ];
      case `${kat}/${KAT_VERLAUF}/customdatavalues`:
        return this.werte;
      case `${kat}/${KAT_EINSTELLUNGEN}/customdatavalues`:
        return this.leitungSteuert ? [] : [this.einstellung()];
      default:
        return undefined;
    }
  }

  /** Der gespeicherte Wert „nur Eingeteilte“ in der Form, die `dokumentSpeichern` ablegt. */
  private einstellung(): Wert {
    const inhalt: DienstplanerEinstellungen = { betriebsart: 'bis-beginn', leitungSteuert: false };
    const daten: Versioniert<DienstplanerEinstellungen> = {
      version: 1,
      zeit: '2026-12-01T10:00:00Z',
      von: { personId: 1, name: 'Alex' },
      inhalt,
    };
    const value = JSON.stringify({ ...EINSTELLUNGEN_ART, ...daten });
    return { id: 1, dataCategoryId: KAT_EINSTELLUNGEN, value };
  }

  private schreibe(pfad: string, init: RequestInit): Response {
    if (pfad.endsWith('/customdatacategories')) {
      this.angelegt++;
      return json({ data: {} });
    }
    if (this.wertFehler) return json({ message: 'weg' }, 503);
    const { value } = JSON.parse(String(init.body as unknown)) as { value: string };
    if (init.method === 'POST') {
      this.werte.push({ id: this.werte.length + 1, dataCategoryId: KAT_VERLAUF, value });
    } else {
      const w = this.werte.find((x) => x.id === Number(pfad.split('/').pop()));
      if (w) w.value = value;
    }
    return json({ data: {} });
  }

  private alt(f: URLSearchParams): Promise<Response> {
    if (!this.angemeldet) {
      const seite = new Response('<html>Anmelden</html>', { status: 200 });
      return Promise.resolve(
        this.toteSitzung === 401 ? json({ message: 'Session expired!' }, 401) : seite,
      );
    }
    if (f.get('func') === 'saveAgendaLivePosition') {
      const stelle = Number(f.get('pos_id'));
      this.schalte(stelle, Number(f.get('addseconds')));
      if (stelle === 0 && this.resetOhneZeit) this.switchdate = null;
      this.geschrieben.push({ stelle, zusatz: this.zusatz });
      return Promise.resolve(json({ status: 'success', data: null }));
    }
    if (this.dazwischen !== null) {
      this.jetzt += 1000;
      this.schalte(this.dazwischen);
      this.dazwischen = null;
    }
    if (this.liveLesen === 'zeit')
      return Promise.reject(new DOMException('zu langsam', 'TimeoutError'));
    if (this.liveLesen === 403) return Promise.resolve(verboten());
    if (this.liveLesen !== 'ok') return Promise.resolve(json({ message: 'weg' }, this.liveLesen));
    const data = {
      pos_id: this.pos,
      addseconds: this.zusatz,
      currentTime: this.jetzt,
      switchdate: this.switchdate === null ? null : new Date(this.switchdate).toISOString(),
    };
    return Promise.resolve(json({ status: 'success', data }));
  }
}

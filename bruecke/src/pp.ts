/**
 * **Anschluss der Brücke an ProPresenter** (A17-2b): die Schnittstelle des ProPresenter-Rechners (`/v1/…`) und der
 * Strom `POST /v1/status/updates`, über den ProPresenter jeden Wechsel meldet.
 *
 * Der Strom wird neu aufgebaut, wenn er abreißt (ProPresenter beendet, Netz weg), nach `WARTEN_MS`; ebenso, wenn
 * `STILLE_MS` lang nichts kam (ProPresenter meldet sich regelmäßig – Stille heißt: Verbindung tot, ohne dass es jemand
 * gemerkt hat, typisch nach dem Ruhezustand). Beim Neuaufbau meldet ProPresenter den Stand einmal als Startwert –
 * `verbunden` geht an `beiVerbindung`, damit der Aufrufer ihn nicht als Wechsel liest. Alles aus dem Prototyp
 * (Messung A17-0, §11/§12).
 *
 * Weiterleitungen folgt die Brücke nie (`redirect: 'manual'`) – ProPresenter schickt keine.
 */
import { StromLeser } from './stromLeser';

export const PP_ZEIT_MS = 8_000;
export const WARTEN_MS = 5_000;
export const STILLE_MS = 10_000;
export const WAECHTER_MS = 2_000;

/** Ein Fehler von ProPresenter; `status` ist `null`, wenn ProPresenter gar nicht antwortet. */
export class PpFehler extends Error {
  constructor(
    public status: number | null,
    meldung: string,
  ) {
    super(meldung);
    this.name = 'PpFehler';
  }
}

export interface PpUmgebung {
  /** z. B. `http://127.0.0.1:64375` */
  basis: string;
  fetch?: typeof fetch;
  jetzt?: () => number;
  log?: (text: string) => void;
}

export function ppVerbindung(u: PpUmgebung) {
  const holen = u.fetch ?? fetch;
  const jetzt = u.jetzt ?? Date.now;
  const log = u.log ?? (() => undefined);

  /** Ein Aufruf; liefert das gelesene JSON oder `null` bei leerem Rumpf. */
  async function anfrage<T>(pfad: string, init: RequestInit = {}): Promise<T | null> {
    let res: Response;
    try {
      res = await holen(u.basis + pfad, {
        ...init,
        redirect: 'manual',
        signal: AbortSignal.timeout(PP_ZEIT_MS),
      });
    } catch {
      throw new PpFehler(
        null,
        'ProPresenter nicht erreichbar (läuft es? Netzwerk-Schnittstelle an?)',
      );
    }
    if (!res.ok) throw new PpFehler(res.status, `ProPresenter ${pfad} → ${res.status}`);
    const text = await res.text();
    return text ? (JSON.parse(text) as T) : null;
  }

  /**
   * Den Strom öffnen und offen halten. `melde` bekommt jede Meldung; `beiVerbindung(true)` nach jedem Aufbau (danach
   * kommt der Startwert), `beiVerbindung(false)`, wenn er abreißt.
   */
  function strom(o: {
    themen: string[];
    melde: (meldung: unknown) => void;
    beiVerbindung?: (verbunden: boolean) => void;
  }) {
    let gestoppt = false;
    let verbunden = false;
    let letztesLeben = jetzt();
    let ab: AbortController | null = null;
    let wecken: (() => void) | null = null;
    /** `neuVerbinden` kam, bevor die Pause begann – dann gar nicht erst warten. */
    let sofort = false;

    const waechter = setInterval(() => {
      if (verbunden && jetzt() - letztesLeben > STILLE_MS) ab?.abort();
    }, WAECHTER_MS);

    async function einmal(): Promise<void> {
      ab = new AbortController();
      letztesLeben = jetzt();
      try {
        const res = await holen(u.basis + '/v1/status/updates', {
          method: 'POST',
          redirect: 'manual',
          signal: ab.signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(o.themen),
        });
        if (!res.ok || !res.body) throw new Error(`Status ${res.status}`);
        if (!verbunden) log('ProPresenter: verbunden, höre auf Wechsel');
        verbunden = true;
        o.beiVerbindung?.(true);
        const leser = new StromLeser((m) => {
          letztesLeben = jetzt();
          o.melde(m);
        });
        const dec = new TextDecoder();
        for await (const stueck of res.body as AsyncIterable<Uint8Array>) {
          letztesLeben = jetzt();
          leser.schiebe(dec.decode(stueck, { stream: true }));
        }
        throw new Error('Strom beendet');
      } catch (e) {
        if (verbunden) {
          const grund = ab.signal.aborted ? 'kein Lebenszeichen' : (e as Error).message;
          // Selbst angehalten (Abmelden, Beenden) ist kein Abriss – es wird auch nichts weiter versucht.
          if (!gestoppt) log(`ProPresenter: Verbindung weg (${grund}) – versuche es weiter`);
          verbunden = false;
          o.beiVerbindung?.(false);
        }
      }
    }

    const fertig = (async () => {
      while (!gestoppt) {
        await einmal();
        if (gestoppt) break;
        if (sofort) {
          sofort = false;
          continue;
        }
        await new Promise<void>((ok) => {
          const t = setTimeout(ok, WARTEN_MS);
          wecken = () => {
            clearTimeout(t);
            ok();
          };
        });
        wecken = null;
      }
    })();

    return {
      verbunden: () => verbunden,
      /** Sofort neu verbinden (z. B. nach dem Aufwachen) – bricht den laufenden Strom ab. */
      neuVerbinden(): void {
        sofort = !wecken;
        ab?.abort();
        wecken?.();
      },
      async stoppen(): Promise<void> {
        gestoppt = true;
        clearInterval(waechter);
        ab?.abort();
        wecken?.();
        await fertig;
      },
    };
  }

  return { anfrage, strom };
}

export type PpVerbindung = ReturnType<typeof ppVerbindung>;

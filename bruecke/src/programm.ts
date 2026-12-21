/**
 * **Die Brücke als Programm starten** (A17-6b) – die Reihenfolge, auf die es ankommt, ohne Prozess und Netz prüfbar.
 * `start.ts` verdrahtet nur.
 *
 * **Der Betrieb startet nie, bevor dieser Start den Ordner in `laeuft.json` hält** (`laeuft.ts`):
 * 1. Steht dort eine Brücke, die noch lebt und unter ihrem Port mit ihrer Lauf-Kennung antwortet, endet dieser Start
 *    sofort – **vor** dem Öffnen der Seite, sonst scheiterte er bei festem Port am belegten Port statt still zu enden.
 * 2. Seite öffnen (der Port steht erst danach fest), dann den Eintrag exklusiv anlegen.
 * 3. Gibt es ihn inzwischen (zwei gleichzeitige Starts): gilt der andere, Seite wieder schließen und enden; gilt er nicht
 *    (Prozess tot, Seite stumm, fremde Kennung, unlesbar), ihn entfernen und einmal neu versuchen.
 * 4. Erst dann den Betrieb starten.
 */
import {
  laufAnlegen,
  laufIdFragen,
  laufLesen,
  laufVerwerfen,
  prozessLebt,
  type Lauf,
} from './laeuft';
import type { Route } from './seite/server';

export interface ProgrammSeite {
  port(): number;
  adresse(): string;
  schliessen(): Promise<void>;
}

export interface ProgrammUmgebung<S extends ProgrammSeite> {
  ordner: string;
  /** Der eigene Lauf ohne Port (der kommt von der Seite). */
  lauf: Omit<Lauf, 'port'>;
  log: (text: string) => void;
  seiteOeffnen: () => Promise<S>;
  betriebStarten: () => void;
  lebt?: (pid: number) => boolean;
  fragen?: (port: number) => Promise<string | null>;
}

export type Startergebnis<S> =
  | { art: 'gestartet'; seite: S; lauf: Lauf }
  | { art: 'laeuft-schon'; anderer: Lauf };

export async function programmStarten<S extends ProgrammSeite>(
  u: ProgrammUmgebung<S>,
): Promise<Startergebnis<S>> {
  const lebt = u.lebt ?? prozessLebt;
  const fragen = u.fragen ?? ((port: number) => laufIdFragen(port));

  /** Der Eintrag, wenn er noch gilt – sonst `null`. */
  async function gilt(l: Lauf | null): Promise<Lauf | null> {
    if (!l || l.pid === u.lauf.pid || !lebt(l.pid)) return null;
    return (await fragen(l.port)) === l.id ? l : null;
  }
  const schonDa = (l: Lauf): Startergebnis<S> => {
    u.log(
      `Die Brücke läuft in diesem Ordner schon (Prozess ${l.pid}, Seite http://127.0.0.1:${l.port}) – dieser Start endet.`,
    );
    return { art: 'laeuft-schon', anderer: l };
  };

  const vorher = await gilt(laufLesen(u.ordner));
  if (vorher) return schonDa(vorher);

  const seite = await u.seiteOeffnen();
  const eigen: Lauf = { ...u.lauf, port: seite.port() };
  for (let versuch = 0; !laufAnlegen(u.ordner, eigen); versuch++) {
    const anderer = laufLesen(u.ordner);
    const giltNoch = await gilt(anderer);
    if (giltNoch) {
      await seite.schliessen();
      return schonDa(giltNoch);
    }
    if (versuch >= 1) {
      await seite.schliessen();
      throw new Error(
        'laeuft.json lässt sich nicht übernehmen – läuft gerade eine zweite Brücke an?',
      );
    }
    if (anderer) {
      u.log(
        `laeuft.json nennt Prozess ${anderer.pid}, der nicht mehr antwortet – dieser Start übernimmt den Ordner.`,
      );
    }
    laufVerwerfen(u.ordner, anderer?.id ?? null);
  }
  u.betriebStarten();
  return { art: 'gestartet', seite, lauf: eigen };
}

/** `GET /programm` – die Lauf-Kennung und Version, damit ein zweiter Start diese Brücke erkennt. */
export function programmRoute(lauf: () => Pick<Lauf, 'id' | 'version'>): Route {
  return {
    methode: 'GET',
    pfad: '/programm',
    tu: () => ({ json: { id: lauf().id, version: lauf().version } }),
  };
}

/**
 * Ein unerwarteter Absturz kommt mit seinem Grund ins Protokoll (und damit in `protokoll.txt`), dann endet die Brücke mit
 * Fehler. Über `log`, nie roh in die Konsole: Ein Stack kann eine Adresse mit Schlüssel tragen – `log` schwärzt sie.
 */
export function absturzHaken(
  ziel: {
    on(ereignis: 'uncaughtException' | 'unhandledRejection', f: (e: unknown) => void): unknown;
  },
  log: (text: string) => void,
  beenden: (code: number) => void,
): void {
  const melden = (e: unknown): void => {
    const text = e instanceof Error ? (e.stack ?? e.message) : String(e);
    log(`Absturz: ${text}`);
    beenden(1);
  };
  ziel.on('uncaughtException', melden);
  ziel.on('unhandledRejection', melden);
}

/**
 * **Einstellungen der Brücke** (A17-2b) – vorerst aus einer Datei `einstellungen.json` in ihrem Ordner, dazu der
 * Anmelde-Schlüssel in einer eigenen Datei `token` (nur für den eigenen Benutzer lesbar). Die Einrichtungsseite und
 * die Einstellungen im Dienstplaner kommen später (A17-3, A17-6).
 *
 * Beim ersten Start legt die Brücke ihre **eigene Kennung** an und schreibt sie in die Datei (Entscheidung Alwin
 * 09.12.2026): Unter ihr stehen Lebenszeichen und Merkliste in ChurchTools; der Name des Rechners ist nur Anzeige.
 */
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { hostname, homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { istKennung, neueKennung } from '@shared/propresenter/ablage';

/** Bis zur Probe mit Alwin (A17-2d) darf die Brücke nur mit der Test-Instanz sprechen. */
export const ERLAUBTE_INSTANZ = 'https://test-ecg-donrath.church.tools';
export const STANDARD_ORDNER = join(homedir(), 'propresenter-bruecke');

const schema = z.object({
  churchtools: z.string(),
  propresenter: z.url({ protocol: /^https?$/ }),
  /** Kürzel der Erweiterung in ChurchTools (`shorty`) – in der Test-Instanz womöglich anders. */
  modul: z.string().min(1).default('dienstplaner'),
  /** Anzeigename des Rechners im Dienstplaner – hat Vorrang vor dem Namen aus ProPresenter (Entscheidung Alwin 11.12.2026). */
  name: z.string().min(1).max(200).optional(),
  /**
   * Ein Klick auf einen Ablaufpunkt in ProPresenter schaltet die Live-Ansicht mit (A17-2c). Seit A17-3 gibt es dazu den
   * Planer-Schalter im Dienstplaner – mitgeschaltet wird nur, wenn beide an sind.
   */
  mitschalten: z.boolean().default(true),
  kennung: z.string().optional(),
});

export interface Einstellungen {
  churchtools: string;
  propresenter: string;
  modul: string;
  /** Der Name aus der Datei – `null`: nicht eingetragen, dann gilt der Name aus ProPresenter, zuletzt `rechner`. */
  name: string | null;
  /** Der Name des Rechners im Betriebssystem. */
  rechner: string;
  mitschalten: boolean;
  kennung: string;
}

/**
 * Liest die Einstellungen aus dem Dateiinhalt. Wirft mit einer verständlichen Meldung. `neu` ist gesetzt, wenn die
 * Kennung gerade erst angelegt wurde – dann muss der Aufrufer `roh` zurückschreiben.
 */
export function einstellungenAus(
  text: string,
  machKennung: () => string = neueKennung,
  rechner: string = hostname(),
): { e: Einstellungen; neu: boolean; roh: Record<string, unknown> } {
  let roh: Record<string, unknown>;
  try {
    roh = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('einstellungen.json ist kein gültiges JSON.');
  }
  const r = schema.safeParse(roh);
  if (!r.success) {
    throw new Error(
      `einstellungen.json: ${r.error.issues.map((i) => `${i.path.join('.') || '(ganz)'} – ${i.message}`).join('; ')}`,
    );
  }
  const churchtools = r.data.churchtools.replace(/\/+$/, '');
  if (churchtools !== ERLAUBTE_INSTANZ)
    throw new Error(`Vorerst ist nur ${ERLAUBTE_INSTANZ} erlaubt.`);
  if (r.data.kennung !== undefined && !istKennung(r.data.kennung)) {
    throw new Error(
      'einstellungen.json: „kennung“ ist ungültig – Zeile löschen, dann legt die Brücke eine neue an.',
    );
  }
  const neu = r.data.kennung === undefined;
  const kennung = r.data.kennung ?? machKennung();
  return {
    e: {
      churchtools,
      propresenter: r.data.propresenter.replace(/\/+$/, ''),
      modul: r.data.modul,
      name: r.data.name ?? null,
      rechner,
      mitschalten: r.data.mitschalten,
      kennung,
    },
    neu,
    roh: neu ? { ...roh, kennung } : roh,
  };
}

/** Den Anmelde-Schlüssel lesen. Unter macOS/Linux muss die Datei nur für den eigenen Benutzer lesbar sein. */
export function tokenLesen(ordner: string, windows = process.platform === 'win32'): string {
  const datei = join(ordner, 'token');
  let modus: number;
  try {
    modus = statSync(datei).mode;
  } catch {
    throw new Error(
      `Datei „token“ fehlt in ${ordner} (Anmelde-Schlüssel des Brücken-Kontos hineinlegen, chmod 600).`,
    );
  }
  // Windows kennt diese Rechte nicht – dort schützt das Benutzerkonto.
  if (!windows && modus & 0o077)
    throw new Error('„token“ ist für andere lesbar – bitte: chmod 600 token');
  const token = readFileSync(datei, 'utf8').trim();
  if (!token) throw new Error('„token“ ist leer.');
  return token;
}

/** Einstellungen aus dem Ordner laden; beim ersten Start die Kennung anlegen und zurückschreiben. */
export function einstellungenLaden(ordner: string, log: (t: string) => void): Einstellungen {
  const datei = join(ordner, 'einstellungen.json');
  let text: string;
  try {
    text = readFileSync(datei, 'utf8');
  } catch {
    throw new Error(`${datei} fehlt.`);
  }
  const { e, neu, roh } = einstellungenAus(text);
  if (neu) {
    writeFileSync(datei, JSON.stringify(roh, null, 2) + '\n');
    log(`Eigene Kennung angelegt: ${e.kennung}`);
  }
  return e;
}

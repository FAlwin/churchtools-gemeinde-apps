/**
 * **Einstellungen des Bau-Dienstes** (Bauplan Website W5-2) – aus der Umgebung (`CT_BASIS`, `CT_SCHLUESSEL`, `WEBSITE_GRUPPE`,
 * `ZIEL_ORDNER`, `NOINDEX`, ab W5-3 die `SFTP_…`-Werte und `WEBSITE_ADRESSE`). Lokal kommen sie über `npm run lokal` aus der Datei `baudienst/.env.lokal` (von Git ignoriert), später
 * aus der Umgebung des Containers (W5-4).
 *
 * **Der Anmelde-Schlüssel steht in keiner Meldung:** Die Fehlertexte nennen nur den Namen der Einstellung und was daran falsch ist,
 * nie den Wert (auch nicht den einer anderen Einstellung – wer den Schlüssel versehentlich in die falsche Zeile schreibt, soll ihn
 * nicht im Protokoll wiederfinden). Das gilt erst recht für `SFTP_PASSWORT`.
 *
 * **`BAUDIENST_NAME`** (W5-4d-1, optional): die Kennung des Dienstes in der Lauf-Sperre (`sperre.ts`), auf dem NAS `nas`. Nur
 * `A-Z a-z 0-9 . _ -`, 1–63 Zeichen; `mac-befehl` ist für die Befehle vom Mac reserviert. Fehlt er, gilt der Rechnername – dann aber nie
 * die Regel „eigener toter Vorgänger“ (darum wird gemerkt, ob er ausdrücklich gesetzt ist: `name !== null`).
 *
 * **`BAUDIENST_FREIE_ORDNER`** (optional, kommagetrennt, z. B. `gebetswoche`): Ordner in der Wurzel des Webspace, die jemand anderes
 * betreibt. Der Fremd-Schutz (`fremdeEintraege`) duldet sie, der Dienst fasst sie nie an. Namen: siehe `freierOrdnerFehler`.
 *
 * **Hochladen ist optional:** Fehlt `SFTP_HOST`, wird nur lokal gebaut (wie in W5-2) und die übrigen `SFTP_…`-Werte werden nicht
 * gelesen. Steht `SFTP_HOST`, müssen alle anderen da und gültig sein – sonst Fehler (halb eingestellt ist gefährlicher als gar nicht).
 */
import { isAbsolute } from 'node:path';
import { z } from 'zod';
import { KENNUNG, MAC_BEFEHL } from './sperre';
import { freierOrdnerFehler } from './webspace';

export interface Einstellungen {
  /** Adresse der Instanz, https, ohne Schrägstrich am Ende. */
  basis: string;
  /** Anmelde-Schlüssel des Lese-Kontos – nie loggen, nie in eine Adresse. */
  schluessel: string;
  /** Die Gruppe „Website“: `veroeffentlicht-g<WEBSITE_GRUPPE>` ist die Website, jede andere lesbare Veröffentlicht-Kategorie eine Untergruppe. */
  gruppe: number;
  /** Absoluter Pfad des Ordners, in den gebaut wird (`aktuell/` darin). */
  zielOrdner: string;
  /** Erzwingt „nicht in Suchmaschinen“ (Test-Adresse). */
  noindex: boolean;
  /** Der Webspace; `null` = nur lokal bauen. */
  sftp: SftpZiel | null;
  /** `BAUDIENST_NAME` – `null` = nicht gesetzt (dann gilt der Rechnername, siehe Kopf). */
  name: string | null;
  /** `BAUDIENST_FREIE_ORDNER` – geduldete fremde Ordner in der Wurzel des Webspace (leer = keine). */
  freieOrdner: string[];
}

/** Zugang zum Webspace und die Adresse, unter der er ausgeliefert wird. */
export interface SftpZiel {
  host: string;
  port: number;
  user: string;
  /** Nie loggen, nie in ein Argument. */
  passwort: string;
  /** Absoluter Pfad der `known_hosts`-Datei mit dem Hostschlüssel (`StrictHostKeyChecking=yes`). */
  knownHosts: string;
  /** https, ohne Schrägstrich am Ende, ohne Pfad. */
  websiteAdresse: string;
}

const schema = z.object({
  CT_BASIS: z
    .string({ error: 'fehlt' })
    .transform((s) => s.trim().replace(/\/+$/, ''))
    .pipe(
      z.url({
        protocol: /^https$/,
        error: 'muss eine https-Adresse sein (z. B. https://test.church.tools)',
      }),
    ),
  CT_SCHLUESSEL: z.string({ error: 'fehlt' }).trim().min(1, 'fehlt'),
  WEBSITE_GRUPPE: z
    .string({ error: 'fehlt' })
    .trim()
    .regex(/^[1-9]\d{0,9}$/, 'muss die Nummer der Gruppe „Website“ sein (positive ganze Zahl)')
    .transform(Number),
  ZIEL_ORDNER: z
    .string({ error: 'fehlt' })
    .trim()
    .min(1, 'fehlt')
    .refine((p) => isAbsolute(p), 'muss ein absoluter Pfad sein'),
  NOINDEX: z
    .string()
    .optional()
    .transform((s) => (s ?? '').trim().toLowerCase())
    .pipe(z.enum(['ja', ''], { error: 'darf nur „ja“ oder leer sein' })),
  BAUDIENST_NAME: z
    .string()
    .optional()
    .transform((s) => (s ?? '').trim())
    .refine(
      (n) => n === '' || KENNUNG.test(n),
      'darf nur Buchstaben, Ziffern, Punkt, Unterstrich und Bindestrich enthalten (höchstens 63 Zeichen)',
    )
    .refine((n) => n !== MAC_BEFEHL, 'ist für die Befehle vom Mac reserviert'),
  BAUDIENST_FREIE_ORDNER: z
    .string()
    .optional()
    .transform((s) =>
      (s ?? '')
        .split(',')
        .map((n) => n.trim())
        .filter((n) => n !== ''),
    )
    .superRefine((namen, ctx) => {
      // Die Meldung nennt den Namen nie (wie bei den anderen Einstellungen), nur die Stelle in der Liste.
      namen.forEach((n, i) => {
        const f = freierOrdnerFehler(n);
        if (f) ctx.addIssue({ code: 'custom', message: `Eintrag ${i + 1} ${f}` });
      });
    }),
});

const sftpSchema = z.object({
  SFTP_HOST: z
    .string({ error: 'fehlt' })
    .trim()
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9.-]{0,252}$/,
      'muss ein Rechnername sein (Buchstaben, Ziffern, Punkt, Bindestrich)',
    ),
  SFTP_PORT: z
    .string()
    .optional()
    .transform((s) => (s ?? '').trim() || '22')
    .pipe(z.string().regex(/^[1-9]\d{0,4}$/, 'muss eine Portnummer sein'))
    .transform(Number)
    .pipe(z.number().max(65535, 'muss eine Portnummer sein')),
  SFTP_USER: z
    .string({ error: 'fehlt' })
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, 'fehlt oder enthält ungültige Zeichen'),
  SFTP_PASSWORT: z.string({ error: 'fehlt' }).min(1, 'fehlt'),
  SFTP_KNOWN_HOSTS: z
    .string({ error: 'fehlt' })
    .trim()
    .min(1, 'fehlt')
    .refine((p) => isAbsolute(p), 'muss ein absoluter Pfad sein')
    .refine((p) => !/["\n\r]/.test(p), 'enthält unzulässige Zeichen'),
  WEBSITE_ADRESSE: z
    .string({ error: 'fehlt' })
    .transform((s) => s.trim().replace(/\/+$/, ''))
    .pipe(
      z.url({
        protocol: /^https$/,
        error: 'muss eine https-Adresse sein (z. B. https://neu.ecg-donrath.de)',
      }),
    )
    .refine((a) => {
      try {
        return new URL(a).pathname === '/' && !/[?#]/.test(a);
      } catch {
        return true; // schon als „keine https-Adresse“ gemeldet
      }
    }, 'darf keinen Pfad enthalten'),
});

/** Liest die Einstellungen aus der Umgebung. Wirft mit einer verständlichen Meldung – ohne einen Wert zu nennen. */
export function einstellungenAus(env: Readonly<Record<string, string | undefined>>): Einstellungen {
  const fehler = (issues: readonly { path: PropertyKey[]; message: string }[]): never => {
    const zeilen = issues.map((i) => `${String(i.path[0] ?? '(Umgebung)')} – ${i.message}`);
    throw new Error(
      `Einstellungen unvollständig oder ungültig: ${[...new Set(zeilen)].join('; ')}.`,
    );
  };
  const r = schema.safeParse(env);
  if (!r.success) return fehler(r.error.issues);
  let sftp: SftpZiel | null = null;
  if ((env.SFTP_HOST ?? '').trim() !== '') {
    const s = sftpSchema.safeParse(env);
    if (!s.success) return fehler(s.error.issues);
    sftp = {
      host: s.data.SFTP_HOST,
      port: s.data.SFTP_PORT,
      user: s.data.SFTP_USER,
      passwort: s.data.SFTP_PASSWORT,
      knownHosts: s.data.SFTP_KNOWN_HOSTS,
      websiteAdresse: s.data.WEBSITE_ADRESSE,
    };
  }
  return {
    basis: r.data.CT_BASIS,
    schluessel: r.data.CT_SCHLUESSEL,
    gruppe: r.data.WEBSITE_GRUPPE,
    zielOrdner: r.data.ZIEL_ORDNER,
    noindex: r.data.NOINDEX === 'ja',
    sftp,
    name: r.data.BAUDIENST_NAME === '' ? null : r.data.BAUDIENST_NAME,
    freieOrdner: [...new Set(r.data.BAUDIENST_FREIE_ORDNER)],
  };
}

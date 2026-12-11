/**
 * **Einstellungen des Bau-Dienstes** (Bauplan Website W5-2) – aus der Umgebung (`CT_BASIS`, `CT_SCHLUESSEL`, `WEBSITE_GRUPPE`,
 * `ZIEL_ORDNER`, `NOINDEX`). Lokal kommen sie über `npm run lokal` aus der Datei `baudienst/.env.lokal` (von Git ignoriert), später
 * aus der Umgebung des Containers (W5-4).
 *
 * **Der Anmelde-Schlüssel steht in keiner Meldung:** Die Fehlertexte nennen nur den Namen der Einstellung und was daran falsch ist,
 * nie den Wert (auch nicht den einer anderen Einstellung – wer den Schlüssel versehentlich in die falsche Zeile schreibt, soll ihn
 * nicht im Protokoll wiederfinden).
 */
import { isAbsolute } from 'node:path';
import { z } from 'zod';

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
});

/** Liest die Einstellungen aus der Umgebung. Wirft mit einer verständlichen Meldung – ohne einen Wert zu nennen. */
export function einstellungenAus(env: Readonly<Record<string, string | undefined>>): Einstellungen {
  const r = schema.safeParse(env);
  if (!r.success) {
    const zeilen = r.error.issues.map((i) => `${String(i.path[0] ?? '(Umgebung)')} – ${i.message}`);
    throw new Error(
      `Einstellungen unvollständig oder ungültig: ${[...new Set(zeilen)].join('; ')}.`,
    );
  }
  return {
    basis: r.data.CT_BASIS,
    schluessel: r.data.CT_SCHLUESSEL,
    gruppe: r.data.WEBSITE_GRUPPE,
    zielOrdner: r.data.ZIEL_ORDNER,
    noindex: r.data.NOINDEX === 'ja',
  };
}

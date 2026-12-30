/**
 * **E-Mail-Vorlagen der Gemeinde lesen** (G3) – nur lesend; was daraus folgt, entscheidet `@shared/anmeldung/mailVorlage`.
 * Gemessen 30.12.2026 (`messung-g3`).
 */
import { ApiError } from '@ui/ct/fehler';
import { ctAlleSeiten, ctAnfrage } from '@ui/ct/verbindung';
import { mapLimit } from '@shared/ct/mapLimit';
import {
  gewollteVorlage,
  hatTextstelle,
  vorlageEntscheiden,
  type VorlagenLage,
} from '@shared/anmeldung/mailVorlage';

/** Eine Vorlage zur Auswahl. */
export interface MailVorlage {
  id: number;
  name: string;
  lage: VorlagenLage;
}

/**
 * **Lässt sich die Vorlage benutzen?** Der Quelltext sagt es: 404 = gibt es nicht mehr, 403 = nicht für uns zu sehen. Alles
 * andere wirft – ein Aussetzer darf keine Vorlage von den Mails nehmen.
 */
export async function vorlagenLage(id: number): Promise<VorlagenLage> {
  let r: unknown;
  try {
    r = await ctAnfrage<unknown>(`/htmltemplates/${id}/html`);
  } catch (x) {
    if (x instanceof ApiError && x.status === 404) return 'weg';
    if (x instanceof ApiError && x.status === 403) return 'unsichtbar';
    throw x;
  }
  const html = typeof r === 'string' ? r : (r as { data?: unknown } | null | undefined)?.data;
  if (typeof html !== 'string')
    throw new ApiError(502, 'ChurchTools hat die E-Mail-Vorlage nicht geliefert.');
  return hatTextstelle(html) ? 'da' : 'ohneText';
}

/** **Was in die Mail-Schritte kommt** – fragt ChurchTools nur, wenn überhaupt eine Vorlage im Spiel ist. */
export async function vorlageFuerMails(
  gewaehlt: number | null | undefined,
  haengen: readonly (number | null)[],
  kopie: readonly (number | null)[] = [],
): Promise<ReturnType<typeof vorlageEntscheiden>> {
  const gewollt = gewollteVorlage(gewaehlt, [...haengen, ...kopie]);
  return vorlageEntscheiden(
    gewollt,
    gewollt === null ? 'da' : await vorlagenLage(gewollt),
    haengen,
  );
}

/** **Die Gemeindevorlagen für E-Mails**, nach Namen. Persönliche bleiben draußen. Ohne das Recht ist die Liste leer. */
export async function mailVorlagenLaden(): Promise<MailVorlage[]> {
  const liste = await ctAlleSeiten<{ id: number; name?: string; isGlobal?: boolean }>(
    '/htmltemplates?domain_type=email',
  );
  const vorlagen: MailVorlage[] = [];
  await mapLimit(
    liste.filter((v) => v.isGlobal === true),
    3,
    async (v) => {
      const lage = await vorlagenLage(v.id);
      if (lage !== 'weg')
        vorlagen.push({ id: v.id, name: v.name?.trim() || `Vorlage ${v.id}`, lage });
    },
  );
  return vorlagen.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

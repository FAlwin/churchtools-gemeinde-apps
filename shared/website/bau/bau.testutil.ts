import type { OnlineKategorie } from '../freigabe';
import {
  ENTWUERFE,
  JUGEND,
  JUGEND_ONLINE,
  ONLINE,
  fakeFreigabeSpeicher,
} from '../freigabe.testutil';
import type { Einstellungen, Menue } from '../modell';
import { einstellungenSpeichern, menueSpeichern, websiteAusWerten } from '../speicher';
import { einstellungen, menue } from '../website.testdaten';

/**
 * **Test-Hilfen für den Bau** (W5-1): Der Online-Stand wird mit den ECHTEN Erzeugern geschrieben (`seiteSpeichern`,
 * `menueSpeichern`, `einstellungenSpeichern`, `gibFrei` …) und mit `websiteAusWerten` gelesen – nie als handgeschriebenes
 * Literal der Speicherform. Die Zeit im Kopf (`zeit`) kommt aus dem Argument `jetzt` der Erzeuger.
 */
export { ENTWUERFE, JUGEND, JUGEND_ONLINE, ONLINE, fakeFreigabeSpeicher };
export type FreigabeSpeicher = ReturnType<typeof fakeFreigabeSpeicher>;

/** Der Stand der beiden Veröffentlicht-Kategorien (Website, Jugend), wie der Bau-Dienst sie läse. */
export function kategorienAus(s: FreigabeSpeicher): OnlineKategorie[] {
  return [
    { bereich: null, kategorie: ONLINE, stand: websiteAusWerten(s.werte[ONLINE]) },
    { bereich: JUGEND, kategorie: JUGEND_ONLINE, stand: websiteAusWerten(s.werte[JUGEND_ONLINE]) },
  ];
}

/** Einstellungen und ein Menü in die Kategorie der Website – der Grundstand eines gültigen Baus. */
export async function websiteGrund(
  s: FreigabeSpeicher,
  o: { einstellungen?: Partial<Einstellungen>; menue?: Menue | null } = {},
): Promise<void> {
  const t = new Date('2026-11-01T08:00:00Z');
  await einstellungenSpeichern(s.onlineOrt, einstellungen(o.einstellungen), t);
  // Ohne Angabe ein leeres Menü; `menue: null` lässt es weg.
  if (o.menue !== null) await menueSpeichern(s.onlineOrt, o.menue ?? menue(), t);
}

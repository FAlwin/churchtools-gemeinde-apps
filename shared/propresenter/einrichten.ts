/**
 * **Die ProPresenter-Brücke einrichten** (A17-6d) – ohne Oberfläche, damit der Dienstplaner (Einstellungen › ProPresenter) und
 * später der Einrichtungsassistent (Bauplan „Einrichtung“, ER-4) dieselben Regeln nutzen statt sie nachzubauen:
 *
 *  - `ppAblageEinrichten` legt die Ablage „Dienstplaner: ProPresenter“ an – oder findet sie. **Setzt keine Rechte** (die Rechte
 *    des Brücken-Kontos bleiben Handarbeit nach Anleitung, bis ER-4 sie mit Vorschau setzt).
 *  - `BRUECKE_AKTUELL` ist die Version, die die Zeile einrichtet – dieselbe Nummer wie `BRUECKE_VERSION` in
 *    `bruecke/einrichten.sh` und `bruecke/einrichten.ps1` (Wächter `einrichten.test.ts`). „Neue Version“ vergleicht damit
 *    (`brueckeVeraltet`); die Brücke selbst fragt nirgends nach (Entscheidung Alwin 17.12.2026).
 *  - `EINRICHT_ZEILE` sind die Zeilen für Mac und Windows – wörtlich wie in `docs/betrieb/PROPRESENTER.md` (Wächter).
 */
import { kategorieSicherstellen, kategorieSuchen, type ModulPort } from '../ct/modulDaten';
import { PP_KATEGORIE } from './ablage';

/**
 * Bis zur Probe mit Alwin (A17-2d) darf die Brücke nur mit der Test-Instanz sprechen. Paket 6f öffnet sie für alle –
 * diese Konstante ist die Stelle dafür: Brücke (`instanzPruefen`) und Dienstplaner (`brueckeOffenFuer`) lesen sie.
 */
export const ERLAUBTE_INSTANZ = 'https://test-ecg-donrath.church.tools';

/**
 * **Zeigt der Dienstplaner bei dieser Instanz, wie man die Brücke einrichtet?** (23.12.2026) Nur, wo die Brücke auch
 * arbeitet – sonst führten die Schritte ins Leere. Verglichen wird die Herkunft (Groß-/Kleinschreibung und Schrägstrich
 * egal); unbekannt oder unlesbar heißt nein.
 */
export function brueckeOffenFuer(adresse: string): boolean {
  try {
    return new URL(adresse).origin === new URL(ERLAUBTE_INSTANZ).origin;
  } catch {
    return false;
  }
}

/** Die Version der Brücke, die die Zeile einrichtet. Beim Release der Brücke hier UND in beiden Skripten nachziehen. */
export const BRUECKE_AKTUELL = '1.0.0';

const ROH = 'https://raw.githubusercontent.com/FAlwin/churchtools-gemeinde-apps/main/bruecke';

/** Die eine Zeile je System, die die Brücke einrichtet oder aktualisiert (A17-6c). */
export const EINRICHT_ZEILE = {
  mac: `curl -fsSL ${ROH}/einrichten.sh | bash`,
  windows: `& ([scriptblock]::Create((irm ${ROH}/einrichten.ps1)))`,
} as const;

export type BrueckeSystem = keyof typeof EINRICHT_ZEILE;

/** Die Anleitung zur Brücke (Paket A17-6e). Der Link steht nur hier. */
export const BRUECKE_ANLEITUNG =
  'https://github.com/FAlwin/churchtools-gemeinde-apps/blob/main/docs/betrieb/PROPRESENTER.md';

/** Meldung, wenn ChurchTools das Anlegen ablehnt. */
export const PP_ANLEGEN_VERWEIGERT =
  'Die Ablage „Dienstplaner: ProPresenter“ anlegen darf nur, wer in ChurchTools beim Dienstplaner „Kategorien erstellen“ darf.';

export type AblageEingerichtet = { art: 'angelegt' | 'war-da'; kategorie: number };

/**
 * **Die Ablage „Dienstplaner: ProPresenter“ anlegen – oder die vorhandene finden.**
 *
 *  - Erst lesen: Ist sie da (bei gleichem Kürzel die kleinste ID), wird **nichts** geschrieben (`war-da`) – ein zweiter Aufruf
 *    legt nichts doppelt an.
 *  - Sonst anlegen und **nachlesen** (`kategorieSicherstellen`: ein 201 zählt nicht, nur die Kategorie in der neu gelesenen Liste).
 *  - Ein **Lesefehler** wirft, bevor geschrieben wird – „nicht prüfbar“ heißt nie „fehlt“.
 *  - Wirft auch, wenn das Anlegen abgelehnt wird oder nachgelesen nichts dasteht. Bei einem Fehler **nach** dem Senden (keine
 *    Antwort, 5xx) kann sie trotzdem entstanden sein – ein erneuter Aufruf liest zuerst und findet sie dann.
 *  - **Setzt keine Rechte.**
 *
 * Ob jemand das darf, entscheidet der Aufrufer (`create custom category` im Dienstplaner-Modul, `modulRechteAus(…).anlegen`) –
 * dieselbe Regel wie bei den Schubladen der Entwürfe (`schubladenStand`). Ohne Sichtrecht liefert ChurchTools eine leere Liste;
 * „fehlt“ und „nicht sichtbar“ sehen dann gleich aus.
 */
export async function ppAblageEinrichten(p: ModulPort, modul: number): Promise<AblageEingerichtet> {
  const da = await kategorieSuchen(p, modul, PP_KATEGORIE.kuerzel);
  if (da !== null) return { art: 'war-da', kategorie: da };
  const kategorie = await kategorieSicherstellen(p, modul, PP_KATEGORIE, PP_ANLEGEN_VERWEIGERT);
  return { art: 'angelegt', kategorie };
}

/** „1.2.3“ oder „1.2.3-rc4“ → Zahlen; alles andere `null`. */
function versionTeile(v: string): { kern: [number, number, number]; vorab: string | null } | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(v.trim());
  if (!m) return null;
  return { kern: [Number(m[1]), Number(m[2]), Number(m[3])], vorab: m[4] ?? null };
}

/**
 * **Ist diese Brücke älter als die, die die Zeile heute einrichtet?** Nach SemVer: eine Vorabversion (`1.0.0-rc1`) ist älter als
 * `1.0.0`; eine neuere Brücke (`1.1.0`) ist nicht veraltet. Eine unlesbare Version zählt **nicht** als veraltet – kein Hinweis,
 * der vielleicht nicht stimmt.
 */
export function brueckeVeraltet(version: string, aktuell: string = BRUECKE_AKTUELL): boolean {
  const a = versionTeile(version);
  const b = versionTeile(aktuell);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a.kern[i] !== b.kern[i]) return a.kern[i] < b.kern[i];
  }
  // Gleicher Kern: nur eine Vorabversion gegen eine fertige ist älter.
  return a.vorab !== null && b.vorab === null;
}

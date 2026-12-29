/**
 * **Der Gruppenbeitrag in der Demo** (Z5, nur zum Entwickeln): Gruppennamen, das Beitrags-Recht und `POST /posts` –
 * veröffentlicht wird nichts. Gewählt mit `?beitrag=` neben `?demo`:
 *
 * - (ohne) – Recht in allen Gruppen, der Beitrag klappt.
 * - `kein` – kein Recht → ein leiser Satz statt des Häkchens.
 * - `mehrere` – Musik hat zwei Gruppen (Lobpreisteam und Programm) zur Auswahl.
 * - `fehler` – ChurchTools lehnt ab („nicht veröffentlicht“).
 * - `unklar` – ChurchTools antwortet nicht (503 → „bitte nachsehen“).
 */
const ART = new URLSearchParams(window.location.search).get('beitrag');

const NAMEN: Record<string, string> = { '6': 'Programm', '7': 'Technik', '9': 'Lobpreisteam' };

/** Die ChurchTools-Gruppen des Dienstes „Gesang“. */
export const DEMO_GESANG_GRUPPEN = ART === 'mehrere' ? [9, 6] : [9];

export function beitragDemo(
  methode: string,
  pfad: string,
): { status: number; data?: unknown } | null {
  const gruppe = /^\/api\/groups\/(\d+)$/.exec(pfad)?.[1];
  if (methode === 'GET' && gruppe && NAMEN[gruppe])
    return { status: 200, data: { id: Number(gruppe), name: NAMEN[gruppe] } };
  if (/^\/api\/permissions\/internal\/groups\/\d+$/.test(pfad))
    return { status: 200, data: { churchdb: { '+create post group intern': ART !== 'kein' } } };
  if (methode === 'POST' && pfad === '/api/posts') {
    if (ART === 'fehler') return { status: 400 };
    if (ART === 'unklar') return { status: 503 };
    return { status: 201, data: { id: 900 } };
  }
  if (methode === 'GET' && pfad === '/api/posts/900') return { status: 200, data: { id: 900 } };
  return null;
}

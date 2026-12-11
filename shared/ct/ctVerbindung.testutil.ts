import { CtFehler, ctVerbindung } from './ctVerbindung';

/**
 * **Ein nachgebautes ChurchTools** für Tests der Verbindung (`ctVerbindung.test.ts`) und des Bau-Dienstes (`baudienst`): Sitzungen
 * entstehen nur über `whoami?login_token=`, eine tote Sitzung meldet `whoami` mit id -1. Beide benutzen DIESELBE Attrappe, damit
 * „Anmeldung“ und „503“ im Bau-Dienst-Test die echte Verbindung durchlaufen und nicht eine zweite Nachbildung.
 */

export const BASIS = 'https://ct.test';
export const TOKEN = 'geheimer-schluessel-123';
/** Antwort von `loadAgendaLivePosition`, wie gemessen (E6b-2). */
export const LIVE = {
  pos_id: 3,
  addseconds: 0,
  currentTime: 1_765_360_800,
  switchdate: '2026-12-10 10:00:00',
};

export interface Aufruf {
  url: string;
  init: RequestInit;
}

/**
 * Ein nachgebautes ChurchTools: Sitzungen entstehen nur über `whoami` mit `Authorization: Login`, eine tote Sitzung
 * meldet `whoami` mit id -1 (#381). `antwort` darf einzelne Aufrufe übernehmen.
 */
export function attrappe(o: { person?: number } = {}) {
  let zeit = 1_000_000;
  let nr = 0;
  const lebend = new Set<string>();
  const aufrufe: Aufruf[] = [];
  const kopf = (h: RequestInit['headers'], n: string): string =>
    (h as Record<string, string> | undefined)?.[n] ?? '';
  let antwort: ((a: Aufruf, sitzung: boolean) => Response | null) | null = null;
  let anmeldung: (() => Response) | null = null;

  const json = (status: number, body: unknown, headers: [string, string][] = []): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: [['content-type', 'application/json'], ...headers],
    });

  // eslint-disable-next-line @typescript-eslint/require-await -- nur die Form von `fetch` (Promise), nichts ist asynchron
  const holen = (async (url: string | URL, init: RequestInit = {}) => {
    const a: Aufruf = { url: String(url), init };
    aufrufe.push(a);
    const cookie = kopf(init.headers, 'Cookie');
    const sitzung = lebend.has(cookie);
    const eigen = antwort?.(a, sitzung);
    if (eigen) return eigen;
    if (a.url.startsWith(`${BASIS}/api/whoami?login_token=`)) {
      if (anmeldung) return anmeldung();
      if (a.url !== `${BASIS}/api/whoami?login_token=${encodeURIComponent(TOKEN)}`)
        return json(401, {});
      const c = `ChurchToolsV2_ct_test=s${++nr}`;
      lebend.add(c);
      return json(200, { data: { id: o.person ?? 421 } }, [
        ['set-cookie', `${c}; path=/; HttpOnly`],
        ['set-cookie', 'ChurchTools_ct_test=; Max-Age=0'],
      ]);
    }
    if (a.url === `${BASIS}/api/whoami`)
      return json(200, { data: { id: sitzung ? (o.person ?? 421) : -1 } });
    if (!sitzung) return json(401, { message: 'Session expired' });
    if (a.url === `${BASIS}/api/csrftoken`) return json(200, { data: `csrf-${cookie}` });
    if (a.url.startsWith(`${BASIS}/index.php`)) {
      return json(200, { status: 'success', data: LIVE });
    }
    return json(200, { data: { ok: true } });
  }) as typeof fetch;

  return {
    holen,
    aufrufe,
    jetzt: () => zeit,
    vor(ms: number) {
      zeit += ms;
    },
    /** Alle Sitzungen ungültig machen (wie nach 24 h). */
    alleTot() {
      lebend.clear();
    },
    setzeAntwort(f: typeof antwort) {
      antwort = f;
    },
    setzeAnmeldung(f: typeof anmeldung) {
      anmeldung = f;
    },
    anmeldungen: () => aufrufe.filter((a) => a.url.includes('login_token=')).length,
    json,
  };
}

export function verbindung(t: ReturnType<typeof attrappe>, log: string[] = []) {
  return ctVerbindung({
    basis: BASIS,
    token: TOKEN,
    fetch: t.holen,
    jetzt: t.jetzt,
    log: (x) => log.push(x),
  });
}

export async function fehlerVon(p: Promise<unknown>): Promise<CtFehler> {
  try {
    await p;
  } catch (e) {
    if (e instanceof CtFehler) return e;
    throw e;
  }
  throw new Error('kein Fehler');
}

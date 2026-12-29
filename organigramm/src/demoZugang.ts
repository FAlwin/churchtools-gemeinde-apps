/**
 * **Die geführte Einrichtung in der Demo** (ER-5b, nur beim Entwickeln) – Formen wie an der Test-Instanz gelesen. Geschriebenes
 * bleibt bis zum Neuladen, ein zweiter Durchlauf ist also prüfbar.
 *
 * - `?demo=zugangneu` – vor der Einrichtung: keine Ablage, nur die eigene Person hat Zugang.
 * - `?demo=zugangrecht` – dasselbe, „Kategorien erstellen“ fehlt; `?demo=zugangnurkat` – „Berechtigungen verwalten“ fehlt.
 * - `?demo=zugangoffen` – von Hand eingerichtet: Zugang für drei, Leserecht nur bei „Mitglied“.
 * - `?demo=zugangunklar` – die Ablage ist versteckt, und wer Zugang hat, lässt sich nicht lesen.
 * - `?demo=zugangfertig` – alles da; `?demo=zugangohnegruppen` – ebenso, aber ohne „Gruppen verwalten“.
 */
import { DATEN_RECHT_SCHLUESSEL } from '@shared/ct/rollenRechte';
import { SICHTBAR_KATEGORIE } from '@shared/organigramm/ablagen';

/** Hier gibt es die Ablage noch nicht (oder man sieht sie nicht). */
export const ZUGANG_NEU = ['zugangneu', 'zugangrecht', 'zugangnurkat', 'zugangunklar'];

interface Zeile {
  authId: number;
  dataId: number | null;
}
type TypRechte = Map<
  number,
  { authId: number; dataId: number | null; isInherited: boolean; type: string }[]
>;

const RECHTE = Object.values(DATEN_RECHT_SCHLUESSEL);
const nummer = (schluessel: string) => 2040 + RECHTE.indexOf(schluessel);
const SEHEN = nummer('view');
const LESEN = [nummer('view custom category'), nummer('view custom data')];
const ABLAGE = 490;
/** Die Gruppenrolle „Leiter“ in „Technik“ (so nennt `/groups/7/roles` sie in der Demo). */
const LEITER_TECHNIK = 3016;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export function zugangDemo(
  fall: string,
  kategorien: readonly { id: number; shorty: string; name: string }[],
  demo: { rechte: TypRechte; rollen: readonly Record<string, unknown>[] },
) {
  const an = new Map<string, Zeile[]>([['person/1', [{ authId: SEHEN, dataId: null }]]]);
  const volle = (mitLesen: boolean): Zeile[] => [
    { authId: SEHEN, dataId: null },
    ...(mitLesen ? LESEN.map((authId) => ({ authId, dataId: ABLAGE })) : []),
  ];
  if (!ZUGANG_NEU.includes(fall)) {
    const alles = fall !== 'zugangoffen';
    an.set('person/1', volle(true));
    an.set('status/3', volle(true));
    an.set(`group_role/${LEITER_TECHNIK}`, volle(alles));
    demo.rechte.set(16, [
      ...(demo.rechte.get(16) ?? []),
      ...volle(alles).map((r) => ({ ...r, isInherited: false, type: 'grant' })),
    ]);
  }

  return (
    methode: string,
    pfad: string,
    rumpf: unknown,
    suche: URLSearchParams,
  ): Response | undefined => {
    let t: RegExpExecArray | null;
    if (pfad === '/api/permissions/definitions' && !suche.has('scope')) {
      const auswahl = [
        ...kategorien,
        ...(fall === 'zugangunklar' ? [{ id: ABLAGE, name: SICHTBAR_KATEGORIE.name }] : []),
      ].map((k) => ({ dataId: k.id, kind: 'value', name: k.name }));
      return json({
        modules: [
          {
            key: 'organigramm',
            permissions: RECHTE.map((key) => ({
              authId: nummer(key),
              key,
              ...(key === 'view' ? {} : { selections: auswahl }),
            })),
          },
        ],
      });
    }
    if ((t = /^\/api\/permissions\/global\/auths\/(\d+)\/assignment-summary$/.exec(pfad))) {
      if (fall === 'zugangunklar') return json({}, 500);
      const authId = Number(t[1]);
      const wer = (art: string) =>
        [...an]
          .filter(([k, l]) => k.startsWith(`${art}/`) && l.some((r) => r.authId === authId))
          .map(([k]) => Number(k.split('/')[1]));
      return json({
        authId,
        assignments: {
          statuses: wer('status').map((statusId) => ({ statusId })),
          groupTypes: [...demo.rechte]
            .filter(([, l]) => l.some((r) => r.authId === authId))
            .map(([id]) => ({
              groupTypeId: demo.rollen.find((r) => r.id === id)?.groupTypeId,
              groupTypeRoleIds: [id],
            })),
          groups: wer('group_role').map((id) => ({ groupId: 7, groupRoleIds: [id] })),
          persons: wer('person').map((personId) => ({ personId })),
        },
      });
    }
    if ((t = /^\/api\/permissions\/((?:status|group_role|person)\/\d+)$/.exec(pfad))) {
      const liste = an.get(t[1]) ?? [];
      if (methode === 'PUT') {
        const r = rumpf as { authId: number; dataId?: number[] };
        an.set(t[1], [
          ...liste,
          ...(r.dataId ?? [null]).map((dataId) => ({ authId: r.authId, dataId })),
        ]);
        return json({});
      }
      return json(liste);
    }
    if (pfad === '/api/statuses')
      return json([
        { id: 0, name: 'Unbekannt', isMember: false },
        { id: 1, name: 'Freund', isMember: false },
        { id: 3, name: 'Mitglied', isMember: true },
      ]);
    return undefined;
  };
}

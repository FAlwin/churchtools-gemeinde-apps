// Test-Hilfe: ChurchTools auf der Ebene `@ui/ct/verbindung`, soweit die Einteilung es anspricht – mit dem Speicher der
// Erweiterung. Verhalten wie gemessen (messung-h4-2026-12-30): weggelassene Antwort löscht Zuordnungen still.
import { ApiError } from '@ui/ct/fehler';
import type * as V from '@ui/ct/verbindung';

export const VERANSTALTUNG = 165;
export const KAT = 90;

interface Feld {
  id: number;
  name: string;
  fieldTypeCode: string;
  options?: { id: string; name: string }[];
  [weitere: string]: unknown;
}
export interface Mitglied {
  personId: number;
  groupTypeRoleId: number;
  groupMemberStatus: string;
  person: { domainAttributes: { firstName: string; lastName: string } };
  fields: { id: number; value: unknown }[];
}

export function mitglied(
  personId: number,
  felder: Record<number, unknown> = {},
  o: Partial<Mitglied> & { vor?: string; nach?: string } = {},
): Mitglied {
  const { vor = 'Vor', nach = `N${personId}`, ...rest } = o;
  return {
    personId,
    groupTypeRoleId: 32,
    groupMemberStatus: 'active',
    person: { domainAttributes: { firstName: vor, lastName: nach } },
    fields: Object.entries(felder).map(([id, value]) => ({ id: Number(id), value })),
    ...rest,
  };
}

export function nachbau() {
  const ct = {
    felder: new Map<number, Feld>(),
    mitglieder: [] as Mitglied[],
    werte: [] as { id: number; dataCategoryId: number; value: string }[],
    kategorien: [{ id: KAT, shorty: 'anmeldungen-ansichten' }],
    rechte: {
      '+see persons': 3,
      '+see group member fields': 3,
      '+edit group member fields': 3,
      '+admin group member fields': true,
    } as Record<string, unknown>,
    personen: [] as Record<string, unknown>[],
    /** Jeder schreibende Aufruf: `METHODE pfad` und Rumpf. */
    geschrieben: [] as { aufruf: string; body: Record<string, unknown> }[],
    /** Vor jedem Aufruf: Fehler werfen oder Fremdes einspielen. */
    vor: null as null | ((aufruf: string) => void),
    naechste: 800,
    feld(id: number, name: string, fieldTypeCode: string, optionen: string[] = []) {
      ct.felder.set(id, {
        id,
        name,
        fieldTypeCode,
        options: optionen.map((n) => ({ id: String(ct.naechste++), name: n })),
      });
    },
    wert: (i = 0) =>
      (JSON.parse(ct.werte[i].value) as { inhalt: { einteilungen: { feld: number }[] } }).inhalt
        .einteilungen,
    value(personId: number, feld: number) {
      const m = ct.mitglieder.find((x) => x.personId === personId);
      return m?.fields.find((f) => f.id === feld)?.value ?? null;
    },
  };

  const mitIds = (o: unknown) =>
    (o as { id?: string; name: string }[]).map((x) => ({
      id: x.id ?? String(ct.naechste++),
      name: x.name,
    }));

  function anfrage(pfad: string, init: { method?: string; body?: unknown } = {}): unknown {
    const methode = init.method ?? 'GET';
    const body = init.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : {};
    const aufruf = `${methode} ${pfad}`;
    ct.vor?.(aufruf);
    if (methode !== 'GET') ct.geschrieben.push({ aufruf, body });
    let r: RegExpExecArray | null;
    if (pfad === '/whoami') return { id: 1 };
    if (pfad === '/permissions/global') return { churchdb: {} };
    if (pfad === '/group/roles')
      return [{ id: 35, groupTypeId: 5, type: 'leader', isLeader: true }];
    if (pfad === `/permissions/internal/groups/${VERANSTALTUNG}`) return { churchdb: ct.rechte };
    if (pfad.startsWith('/persons?')) return ct.personen;
    if (pfad === '/custommodules') return [{ id: 7, shorty: 'anmeldungen' }];
    if (pfad === '/custommodules/7/customdatacategories') return ct.kategorien;
    r = /^\/custommodules\/7\/customdatacategories\/90\/customdatavalues(?:\/(\d+))?$/.exec(pfad);
    if (r) {
      if (methode === 'GET') return ct.werte;
      if (methode === 'POST')
        ct.werte.push({
          id: 500 + ct.werte.length,
          dataCategoryId: KAT,
          value: String(body.value),
        });
      if (methode === 'PUT')
        ct.werte.find((w) => w.id === Number(r![1]))!.value = String(body.value);
      return null;
    }
    if (pfad === `/groups/${VERANSTALTUNG}/memberfields`)
      return [...ct.felder.values()].map((field) => ({ type: 'group', field }));
    r = /^\/groups\/165\/memberfields\/group(?:\/(\d+))?$/.exec(pfad);
    if (r && methode === 'POST') {
      const id = 50 + ct.felder.size;
      ct.felder.set(id, { ...(body as unknown as Feld), id, options: mitIds(body.options) });
      return { data: { id } };
    }
    if (r && methode === 'PATCH') {
      const f = ct.felder.get(Number(r[1]))!;
      f.options = mitIds(body.options);
      for (const m of ct.mitglieder)
        for (const x of m.fields)
          if (x.id === f.id && !f.options.some((o) => o.id === x.value)) x.value = null;
      return null;
    }
    r = /^\/groups\/165\/members\/(\d+)$/.exec(pfad);
    if (r) {
      const m = ct.mitglieder.find((x) => x.personId === Number(r[1]));
      if (!m) throw new ApiError(404, 'nicht in der Gruppe');
      if (methode === 'GET') return m;
      for (const [id, value] of Object.entries(body.fields as Record<string, unknown>)) {
        const da = m.fields.find((x) => x.id === Number(id));
        if (da) da.value = value;
        else m.fields.push({ id: Number(id), value });
      }
      return null;
    }
    throw new Error(`nicht nachgestellt: ${aufruf}`);
  }

  /** Die Attrappen aus `vi.mock('@ui/ct/verbindung')` anschließen. */
  function anschliessen(v: typeof V) {
    const mock = <T>(f: T) => f as unknown as { mockImplementation(x: unknown): void };
    /** Antwort oder Fehler als Versprechen – wie ChurchTools. */
    const spaeter = <T>(tun: () => T) => new Promise<T>((fertig) => fertig(tun()));
    mock(v.ctAnfrage).mockImplementation((p: string, i?: { method?: string }) =>
      spaeter(() => anfrage(p, i)),
    );
    mock(v.ctDaten).mockImplementation((p: string) => spaeter(() => structuredClone(anfrage(p))));
    mock(v.ctAlleSeiten).mockImplementation((p: string) =>
      spaeter(() => {
        ct.vor?.(`GET ${p}`);
        return structuredClone(ct.mitglieder);
      }),
    );
  }
  return { ct, anschliessen };
}

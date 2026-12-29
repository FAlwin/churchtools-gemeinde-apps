import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nachbau } from '@shared/absences/abwesenheiten.testutil';
import { OHNE_WARTEN } from '@shared/ct/lauf';
import type { ImportAuftrag } from '@shared/dienstplan/csvImportSchreiben';
import { antwortenSchublade, eigeneAntwortenSchreiben } from '@shared/dienstplan/verfuegbarkeit';
import { Fehler } from '@shared/dienstplan/einteilen.testutil';
import { speicher } from '@shared/dienstplan/verfuegbarkeit.testutil';
import type { EntwurfPort } from '@shared/dienstplan/entwuerfe';
import { ctCsvImport, type CsvImportAnschluss } from './csvImportAnschluss';

/** Aus Rechten und Ablagen wird: woraus gelesen, wohin geschrieben wird. Was dann gilt, prüft `csvImportSchreiben.test.ts`. */
const echt = vi.hoisted(() => ({ port: {} as EntwurfPort }));
vi.mock('./ladeEntwuerfe', async (original) => ({
  ...(await original<object>()),
  modulId: () => Promise.resolve(16),
  port: new Proxy({}, { get: (_, k) => echt.port[k as keyof EntwurfPort] }),
}));

vi.mock('@ui/ct/abwesenheitPort', () => ({ abwesenheitPort: nachbau().port }));

const MUSIK = { id: 4, name: 'Musik', fuerAlle: false };
const TECHNIK = { id: 3, name: 'Technik', fuerAlle: false };
const KAT = { musik: 41, technik: 45 };
const ANNA = 46;
const auftrag: ImportAuftrag = {
  personId: ANNA,
  termin: {
    id: 7,
    tag: '2099-01-03',
    beginn: '2099-01-03T09:00:00Z',
    ende: '2099-01-03T10:00:00Z',
  },
  neu: 'ja',
  gesehen: null,
};

let sp: ReturnType<typeof speicher>;
let anschluss: CsvImportAnschluss;
const geschrieben = vi.fn();
function los(rechte: { sehen: number[]; aendern: number[] }) {
  echt.port = {
    ...sp.port,
    daten: <T>(pfad: string) => {
      if (pfad === '/permissions/global')
        return Promise.resolve({
          dienstplaner: {
            'view custom data': rechte.sehen,
            'create custom data': rechte.aendern,
            'edit custom data': rechte.aendern,
            'delete custom data': rechte.aendern,
          },
        } as T);
      if (pfad.endsWith('/customdatacategories'))
        return Promise.resolve([
          { id: KAT.musik, shorty: antwortenSchublade(MUSIK).kuerzel },
          { id: KAT.technik, shorty: antwortenSchublade(TECHNIK).kuerzel },
        ] as T);
      return sp.port.daten<T>(pfad);
    },
  };
  anschluss = ctCsvImport({
    gruppen: [TECHNIK, MUSIK],
    darfAbwesenheiten: false,
    zeitzone: 'Europe/Berlin',
    onGeschrieben: geschrieben,
  });
  return anschluss.schreiben(MUSIK.id, [auftrag], OHNE_WARTEN);
}
/** Annas Antworten, wie die Vorschau sie zeigt. */
const vorschau = async () =>
  Object.keys((await anschluss.ladeAntworten([])).jePerson.get(ANNA) ?? {});
/** Anna hat in Technik schon einen Wert – dort steht der neueste Stand. */
const annaInTechnik = () =>
  eigeneAntwortenSchreiben(
    sp.port,
    16,
    [KAT.technik],
    ANNA,
    { '8': { a: 'vielleicht', tag: '2099-01-10' } },
    '2026-11-18',
  );

beforeEach(async () => {
  geschrieben.mockClear();
  sp = speicher();
  await annaInTechnik();
  sp.s.auftraege.length = 0;
});
const ziele = () => [...new Set(sp.s.auftraege.map((a) => a.kat))].sort();

describe('ctCsvImport', () => {
  it('gelesen aus jeder sichtbaren Ablage, geschrieben nur in die gewählte', async () => {
    expect(await los({ sehen: [41, 45], aendern: [41, 45] })).toMatchObject([{ ok: true }]);
    expect(ziele()).toEqual([41]);
    expect(await vorschau()).toEqual(['7', '8']);
    expect(geschrieben).toHaveBeenCalledTimes(1);
  });

  it('eine sichtbare Ablage ist gerade nicht lesbar: nichts geschrieben', async () => {
    sp.s.lesenWirft.set(45, new Fehler(503));
    expect((await los({ sehen: [41, 45], aendern: [41] }))[0].ok).toBe(false);
    expect(sp.s.auftraege).toEqual([]);
  });

  it('zweite ohne Recht auf die Daten: nicht angefasst, der Import geht trotzdem', async () => {
    sp.s.lesenWirft.set(45, new Fehler(403));
    expect(await los({ sehen: [41], aendern: [41] })).toMatchObject([{ ok: true }]);
    expect(ziele()).toEqual([41]);
    expect(await vorschau()).toEqual(['7']);
  });

  it('gewählte nur lesbar: nichts geschrieben', async () => {
    expect((await los({ sehen: [41, 45], aendern: [45] }))[0].ok).toBe(false);
    expect(sp.s.auftraege).toEqual([]);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { downloadExcel, shareExcel } from './excel';
import { downloadFile, shareOrDownload } from './shareFile';

vi.mock('./shareFile', () => ({ downloadFile: vi.fn(), shareOrDownload: vi.fn() }));

const BLATT = { name: 'Teilnehmer', kopf: ['Name'], zeilen: [['Mila']] };

afterEach(() => vi.clearAllMocks());

describe('Excel-Datei ans Gerät', () => {
  it.each([
    ['Herunterladen', downloadExcel, downloadFile],
    ['Teilen', shareExcel, shareOrDownload],
  ] as const)('%s: eine echte .xlsx mit dem Inhalt des Blatts', async (_, tun, weg) => {
    await tun(BLATT, 'Freizeit – Teilnehmer');
    expect(weg).toHaveBeenCalledTimes(1);
    const [blob, name] = vi.mocked(weg).mock.calls[0];
    expect(name).toBe('Freizeit – Teilnehmer.xlsx');
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const teile = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(strFromU8(teile['xl/worksheets/sheet1.xml'])).toContain('Mila');
  });
});

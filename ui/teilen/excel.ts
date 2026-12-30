import { excelDatei, type ExcelBlatt } from '@shared/dateien/excel';
import { downloadFile, shareOrDownload } from './shareFile';

/** Eine Liste als Excel-Datei ans Gerät geben – dieselben zwei Wege wie beim PDF (`sharePdf.ts`). */
const datei = (b: ExcelBlatt) =>
  // Kopie in einen eigenen Puffer: `Blob` nimmt laut Typen nur Bytes, die sicher keinem geteilten Speicher gehören.
  new Blob([new Uint8Array(excelDatei(b))], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

/** Über das Teilen-Menü (iPhone, iPad); wo es das nicht gibt, wird heruntergeladen. */
export async function shareExcel(b: ExcelBlatt, name: string): Promise<void> {
  await shareOrDownload(datei(b), `${name}.xlsx`);
}

/** Direkt herunterladen, ohne Teilen-Menü. */
export function downloadExcel(b: ExcelBlatt, name: string): void {
  downloadFile(datei(b), `${name}.xlsx`);
}

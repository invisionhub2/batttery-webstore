import path from 'path';
import * as XLSX from 'xlsx';

function extractRowsFromWorkbook(workbook: XLSX.WorkBook) {
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    return [];
  }

  const worksheet = workbook.Sheets[firstSheet];

  // Existing product_catalog.xlsx has a title banner row before the header row (range: 1).
  // If an uploaded sheet starts headers directly at row 0 (e.g. "SKU" in row 0), detect automatically.
  const previewRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    range: 0,
    defval: '',
  });

  if (
    previewRows.length > 0 &&
    ('SKU' in previewRows[0] || 'Product Name' in previewRows[0])
  ) {
    return previewRows;
  }

  return XLSX.utils.sheet_to_json(worksheet, {
    range: 1,
    defval: '',
  });
}

export async function parseExcel() {
  const filePath = path.join(process.cwd(), 'data', 'product_catalog.xlsx');
  const workbook = XLSX.readFile(filePath);
  return extractRowsFromWorkbook(workbook);
}

export function parseExcelBuffer(buffer: Buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  return extractRowsFromWorkbook(workbook);
}

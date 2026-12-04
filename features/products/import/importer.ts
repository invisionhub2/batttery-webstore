import { ExcelProduct } from '../types/excel-product.type';
import { parseExcel, parseExcelBuffer } from './parser';
import { transformRow } from './transformer';
import { validateProducts } from './validator';

export async function importProducts() {
  const rows = (await parseExcel()) as ExcelProduct[];
  const products = rows.map(transformRow);
  return validateProducts(products);
}

export function importProductsFromBuffer(buffer: Buffer) {
  const rows = parseExcelBuffer(buffer) as ExcelProduct[];
  const products = rows.map(transformRow);
  return validateProducts(products);
}

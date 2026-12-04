import fs from 'node:fs/promises';
import path from 'node:path';
import { productRepository } from '../database/repository/products/product.repository';
import { exportProductsToBuffer } from '../features/products/export/exporter';

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error(
      'DATABASE_URL environment variable is not set. Configure your Supabase connection string in .env before running product export.'
    );
  }

  const products = await productRepository.getAllProducts({ sort: 'name-asc' });
  const buffer = exportProductsToBuffer(products);

  const outputPath = path.join(process.cwd(), 'data', 'product_catalog_export.xlsx');
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, buffer);

  console.log(`Exported ${products.length} products to ${outputPath}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('[export-products] Failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});

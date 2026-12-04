import { importProducts } from '../features/products/import/importer';
import { productRepository } from '../database/repository/products/product.repository';
import { NewProduct } from '@/database/types';

async function main() {
  const importResult = await importProducts();

  if (importResult.invalidProducts.length > 0) {
    console.warn('Some rows were invalid and will not be imported:');
    console.warn(
      importResult.invalidProducts.map(({ row, errors }) => ({
        row,
        errors,
      }))
    );
  }

  if (importResult.validProducts.length === 0) {
    console.log('No valid products found to import.');
    return;
  }

  const summary = await productRepository.upsertProducts(
    importResult.validProducts as unknown as NewProduct[]
  );

  console.log(
    `Excel import complete: ${summary.created} created, ${summary.updated} updated, ${summary.skipped} skipped.`
  );
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

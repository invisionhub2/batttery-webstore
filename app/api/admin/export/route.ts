import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { productRepository } from '@/database/repository/products/product.repository';
import { exportProductsToBuffer } from '@/features/products/export/exporter';

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const products = await productRepository.getAllProducts({ sort: 'name-asc' });
    const buffer = exportProductsToBuffer(products);
    const filename = `product_catalog_export_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Exported-Count': String(products.length),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to export products from PostgreSQL database.',
      },
      { status: 500 }
    );
  }
}

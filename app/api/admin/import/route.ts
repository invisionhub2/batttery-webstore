import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { importProductsFromBuffer } from '@/features/products/import/importer';
import { productRepository } from '@/database/repository/products/product.repository';
import { NewProduct } from '@/database/types';

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please upload a valid .xlsx or .xls Excel spreadsheet.' },
        { status: 400 }
      );
    }

    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
      return NextResponse.json(
        { error: 'Unsupported file format. Only .xlsx and .xls spreadsheets are supported.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const importResult = importProductsFromBuffer(buffer);
    if (importResult.validProducts.length === 0) {
      return NextResponse.json(
        {
          error: 'No valid product rows found in spreadsheet.',
          summary: importResult.summary,
          invalidProducts: importResult.invalidProducts.slice(0, 25),
        },
        { status: 400 }
      );
    }

    const upsertSummary = await productRepository.upsertProducts(
      importResult.validProducts as unknown as NewProduct[]
    );

    return NextResponse.json({
      success: true,
      summary: {
        ...importResult.summary,
        ...upsertSummary,
      },
      invalidProducts: importResult.invalidProducts.slice(0, 25),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to import Excel spreadsheet.',
      },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { validateUploadedWorkbook } from '@/lib/admin/import-batch.service';

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please select an .xlsx Excel spreadsheet to validate.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await validateUploadedWorkbook(buffer, file.name, file.size);

    return NextResponse.json({
      success: true,
      preview: result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to validate Excel spreadsheet.',
      },
      { status: 400 }
    );
  }
}

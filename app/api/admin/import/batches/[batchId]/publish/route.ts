import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { publishApprovedBatch } from '@/lib/admin/import-batch.service';

const publishBodySchema = z.object({
  confirm: z.literal(true),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Explicit confirmation ({ "confirm": true }) is required before publishing.' },
      { status: 400 }
    );
  }

  const parsed = publishBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Explicit confirmation ({ "confirm": true }) is required before publishing.' },
      { status: 400 }
    );
  }

  const { batchId } = await context.params;
  try {
    const report = await publishApprovedBatch(batchId);
    return NextResponse.json({ success: true, report });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to publish batch.' },
      { status: 400 }
    );
  }
}

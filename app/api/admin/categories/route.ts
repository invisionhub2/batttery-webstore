import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { asc, eq, sql } from 'drizzle-orm';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { getDb } from '@/database/client';
import { categoriesTable } from '@/database/schema/admin-lifecycle.schema';
import { productTable } from '@/database/schema/product.schema';
import { normalizeSlug } from '@/lib/admin/url-safety';
import { recordAuditLog } from '@/lib/admin/audit.service';

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(120),
  description: z.string().trim().max(500).optional().default(''),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const patchCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
  cascadeRename: z.boolean().optional().default(true),
});

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  try {
    const db = getDb();
    const [categories, productCounts] = await Promise.all([
      db
        .select()
        .from(categoriesTable)
        .orderBy(asc(categoriesTable.sortOrder), asc(categoriesTable.name)),
      db
        .select({
          category: productTable.category,
          activeCount: sql<number>`COUNT(*) FILTER (WHERE ${productTable.isArchived} = false)::int`,
          archivedCount: sql<number>`COUNT(*) FILTER (WHERE ${productTable.isArchived} = true)::int`,
        })
        .from(productTable)
        .groupBy(productTable.category),
    ]);

    const countMap = new Map<string, { activeCount: number; archivedCount: number }>();
    for (const row of productCounts) {
      if (row.category) {
        countMap.set(row.category.trim().toLowerCase(), {
          activeCount: row.activeCount,
          archivedCount: row.archivedCount,
        });
      }
    }

    const enriched = categories.map((cat) => {
      const counts = countMap.get(cat.name.trim().toLowerCase()) ?? {
        activeCount: 0,
        archivedCount: 0,
      };
      return {
        ...cat,
        activeProductCount: counts.activeCount,
        archivedProductCount: counts.archivedCount,
        totalProductCount: counts.activeCount + counts.archivedCount,
      };
    });

    return NextResponse.json({ categories: enriched });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load categories.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed.' },
      { status: 400 }
    );
  }

  const { name, description, sortOrder } = parsed.data;
  const slug = normalizeSlug(name);
  if (!slug) {
    return NextResponse.json({ error: 'Invalid category name.' }, { status: 400 });
  }

  try {
    const db = getDb();
    const [created] = await db
      .insert(categoriesTable)
      .values({
        name,
        slug,
        description: description || null,
        sortOrder,
        isActive: true,
      })
      .returning();

    await recordAuditLog({
      action: 'CATEGORY_CREATED',
      entityType: 'category',
      entityId: created.id,
      summary: `Created category "${created.name}".`,
    });

    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to create category.';
    return NextResponse.json(
      { error: msg.includes('unique') ? 'A category with that name already exists.' : msg },
      { status: msg.includes('unique') ? 409 : 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = patchCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Validation failed.' },
      { status: 400 }
    );
  }

  const { id, name, description, sortOrder, isActive, cascadeRename } = parsed.data;

  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    }

    const nextName = name !== undefined ? name : existing.name;
    const [updated] = await db
      .update(categoriesTable)
      .set({
        name: nextName,
        slug: name !== undefined ? normalizeSlug(nextName) || existing.slug : existing.slug,
        description: description !== undefined ? description || null : existing.description,
        sortOrder: sortOrder !== undefined ? sortOrder : existing.sortOrder,
        isActive: isActive !== undefined ? isActive : existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(categoriesTable.id, id))
      .returning();

    if (cascadeRename && name !== undefined && name !== existing.name) {
      await db
        .update(productTable)
        .set({ category: nextName })
        .where(eq(productTable.category, existing.name));
    }

    await recordAuditLog({
      action: 'CATEGORY_UPDATED',
      entityType: 'category',
      entityId: updated.id,
      summary:
        name && name !== existing.name
          ? `Renamed category "${existing.name}" to "${updated.name}".`
          : `Updated category "${updated.name}".`,
    });

    return NextResponse.json({ category: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update category.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const id = request.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'id query parameter is required.' }, { status: 400 });
  }

  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    }

    const [{ count }] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(productTable)
      .where(eq(productTable.category, existing.name));

    if (count > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete "${existing.name}" while ${count} product(s) are assigned to it. Reassign products or deactivate the category instead.`,
        },
        { status: 409 }
      );
    }

    await db.delete(categoriesTable).where(eq(categoriesTable.id, id));

    await recordAuditLog({
      action: 'CATEGORY_DELETED',
      entityType: 'category',
      entityId: id,
      summary: `Deleted empty category "${existing.name}".`,
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete category.' },
      { status: 500 }
    );
  }
}

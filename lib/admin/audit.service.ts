import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { getDb } from '@/database/client';
import { adminAuditLogsTable } from '@/database/schema/admin-lifecycle.schema';

export interface AuditLogInput {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  actor?: string;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    if (process.env.VITEST === 'true' && !process.env.DATABASE_URL?.trim()) {
      return;
    }
    const db = getDb();
    await db.insert(adminAuditLogsTable).values({
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? {},
      actor: input.actor ?? 'admin',
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit entry:', err instanceof Error ? err.message : err);
  }
}

export async function listAuditLogs(options?: {
  action?: string;
  entityType?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const db = getDb();
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);

  const conditions = [];
  if (options?.action?.trim()) {
    conditions.push(eq(adminAuditLogsTable.action, options.action.trim()));
  }
  if (options?.entityType?.trim()) {
    conditions.push(eq(adminAuditLogsTable.entityType, options.entityType.trim()));
  }
  if (options?.search?.trim()) {
    const term = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(adminAuditLogsTable.summary, term),
        ilike(adminAuditLogsTable.action, term),
        ilike(adminAuditLogsTable.entityId, term)
      )
    );
  }

  const base = db.select().from(adminAuditLogsTable);
  const rows =
    conditions.length > 0
      ? await base
          .where(and(...conditions))
          .orderBy(desc(adminAuditLogsTable.createdAt))
          .limit(limit)
          .offset(offset)
      : await base.orderBy(desc(adminAuditLogsTable.createdAt)).limit(limit).offset(offset);

  return rows;
}

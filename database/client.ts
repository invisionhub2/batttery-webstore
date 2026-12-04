import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  __pgPool?: Pool;
  __drizzleDb?: NodePgDatabase<typeof schema>;
};

function createPool(connectionString: string): Pool {
  const requiresSsl =
    connectionString.includes('supabase.com') ||
    connectionString.includes('sslmode=require') ||
    process.env.DATABASE_SSL === 'true';

  const pool = new Pool({
    connectionString,
    // Supabase shared transaction-mode pooler (port 6543) works with SSL and bounded pool size
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
  });

  pool.on('error', (err) => {
    console.error('[Database] Unexpected PostgreSQL pool error:', err.message);
  });

  return pool;
}

export function getDatabasePool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not configured. Please set DATABASE_URL in your environment variables.'
    );
  }

  if (!globalForDb.__pgPool) {
    globalForDb.__pgPool = createPool(connectionString);
  }

  return globalForDb.__pgPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!globalForDb.__drizzleDb) {
    const pool = getDatabasePool();
    globalForDb.__drizzleDb = drizzle(pool, { schema });
  }
  return globalForDb.__drizzleDb;
}

export async function checkDatabaseConnection(): Promise<{
  connected: boolean;
  error?: string;
  productCount?: number;
}> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return {
      connected: false,
      error: 'DATABASE_URL is not configured.',
    };
  }

  try {
    const pool = getDatabasePool();
    await pool.query('SELECT 1');
    const countRes = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM products');
    return {
      connected: true,
      productCount: Number(countRes.rows[0]?.count ?? 0),
    };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : 'Unknown PostgreSQL connection error',
    };
  }
}

export const db: NodePgDatabase<typeof schema> = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

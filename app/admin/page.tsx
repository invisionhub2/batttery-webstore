import { AdminDashboard, type AdminTab } from '@/components/admin/AdminDashboard';

export const dynamic = 'force-dynamic';

const VALID_TABS: ReadonlySet<AdminTab> = new Set([
  'overview',
  'products',
  'import',
  'review',
  'history',
  'categories',
  'security',
  'audit',
]);

const LEGACY_TAB_ALIASES: Record<string, AdminTab> = {
  excel: 'import',
  images: 'products',
  enrich: 'review',
};

type AdminPageProps = {
  searchParams?: Promise<{ tab?: string }>;
};

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const params = searchParams ? await searchParams : {};
  const raw = params?.tab?.trim().toLowerCase();
  const mapped = raw ? LEGACY_TAB_ALIASES[raw] ?? raw : undefined;
  const initialTab: AdminTab =
    mapped && VALID_TABS.has(mapped as AdminTab) ? (mapped as AdminTab) : 'overview';

  return <AdminDashboard initialTab={initialTab} />;
}

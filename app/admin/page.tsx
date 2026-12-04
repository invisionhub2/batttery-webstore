import { AdminDashboard, type AdminTab } from '@/components/admin/AdminDashboard';

export const dynamic = 'force-dynamic';

const VALID_TABS: ReadonlySet<AdminTab> = new Set(['products', 'excel', 'images', 'enrich']);

type AdminPageProps = {
  searchParams?: Promise<{ tab?: string }>;
};

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const params = searchParams ? await searchParams : {};
  const candidate = params?.tab as AdminTab | undefined;
  const initialTab: AdminTab = candidate && VALID_TABS.has(candidate) ? candidate : 'products';

  return <AdminDashboard initialTab={initialTab} />;
}

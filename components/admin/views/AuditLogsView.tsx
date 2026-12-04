'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { adminFetch, formatTimestamp, type AuditLogRow } from '../types';

interface AuditLogsViewProps {
  token: string;
  onUnauthorized: () => void;
}

export function AuditLogsView({ token, onUnauthorized }: AuditLogsViewProps) {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [entityType, setEntityType] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(id);
  }, [searchInput]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (entityType) params.set('entityType', entityType);
      if (search) params.set('search', search);
      const res = await adminFetch<{ logs: AuditLogRow[] }>(
        `/api/admin/audit-logs?${params.toString()}`,
        token,
        {},
        onUnauthorized
      );
      setLogs(res.logs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [token, entityType, search, onUnauthorized]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadLogs();
    }, 0);
    return () => clearTimeout(id);
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">Audit Logs</h2>
          <p className="text-sm text-slate-600">
            Chronological record of imports, image reviews, product edits, deletions, and
            security actions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLogs()}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] text-sm text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="bg-white border border-[#D8EAD8] rounded-xl p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search summaries or action names…"
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D8EAD8] text-sm"
          />
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          aria-label="Filter by entity type"
          className="h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white text-sm text-slate-700"
        >
          <option value="">All entities</option>
          <option value="product">Products</option>
          <option value="import_batch">Import Batches</option>
          <option value="import_batch_item">Image Reviews</option>
          <option value="category">Categories</option>
          <option value="cloudinary_asset">Cloudinary Assets</option>
          <option value="admin_auth">Admin Auth</option>
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E7F0E7] bg-[#F7FBF7] text-slate-500 font-medium">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Entity</th>
                <th className="py-2.5 px-4">Summary</th>
                <th className="py-2.5 px-4 text-right">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0E7]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    Loading audit logs…
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    No audit log entries match this filter.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F7FBF7]">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatTimestamp(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#1E293B] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {log.entityType}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{log.summary}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-500 whitespace-nowrap">
                      {log.actor}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

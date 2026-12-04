'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  FileSpreadsheet,
  ImageIcon,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  adminFetch,
  formatTimestamp,
  getBatchStatusMeta,
  type AdminTab,
  type OverviewData,
} from '../types';

interface OverviewViewProps {
  token: string;
  onUnauthorized: () => void;
  onNavigate: (tab: AdminTab, batchId?: string) => void;
}

export function OverviewView({
  token,
  onUnauthorized,
  onNavigate,
}: OverviewViewProps) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<OverviewData>(
        '/api/admin/overview',
        token,
        {},
        onUnauthorized
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load overview metrics.');
    } finally {
      setLoading(false);
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadOverview();
    }, 0);
    return () => clearTimeout(id);
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 bg-white border border-[#D8EAD8] rounded-xl animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 bg-white border border-[#D8EAD8] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 flex items-center justify-between gap-4">
        <p className="text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="px-3 py-1.5 text-sm font-medium rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] text-[#1E293B]"
        >
          Retry
        </button>
      </div>
    );
  }

  const p = data?.products;
  const b = data?.batches;
  const r = data?.reviews;
  const c = data?.cleanup;

  return (
    <div className="space-y-6">
      {/* Header action strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">
            Catalogue & Lifecycle Overview
          </h2>
          <p className="text-sm text-slate-600">
            Live database counts, staged Excel imports, image review queue, and asset cleanup.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] text-sm font-medium text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] text-white text-sm font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            New Excel Import
          </button>
        </div>
      </div>

      {/* Primary KPI row — flat bordered single-elevation surfaces */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D8EAD8] rounded-xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Active Products
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {(p?.active ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {(p?.inStock ?? 0).toLocaleString()} in stock · {(p?.archived ?? 0).toLocaleString()}{' '}
            archived
          </p>
        </div>

        <div className="bg-white border border-[#D8EAD8] rounded-xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Image Coverage
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {p && p.total > 0 ? `${Math.round((p.withImages / p.total) * 100)}%` : '0%'}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {(p?.withImages ?? 0).toLocaleString()} with images ·{' '}
            {(p?.missingImages ?? 0).toLocaleString()} missing
          </p>
        </div>

        <div className="bg-white border border-[#D8EAD8] rounded-xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Pending Reviews
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {((r?.pending ?? 0) + (r?.manualCorrection ?? 0)).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {(b?.active ?? 0).toLocaleString()} active batches ·{' '}
            {(b?.awaitingPublish ?? 0).toLocaleString()} ready to publish
          </p>
        </div>

        <div className="bg-white border border-[#D8EAD8] rounded-xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Categories & Cleanup
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#1E293B]">
            {(data?.categories.active ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {(c?.failed ?? 0) > 0 ? (
              <span className="text-red-700 font-semibold">{c?.failed} failed cleanup jobs</span>
            ) : (
              `${c?.pending ?? 0} pending · ${c?.completed ?? 0} cleaned`
            )}
          </p>
        </div>
      </div>

      {/* Attention / Quick Action row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('review')}
          className="text-left bg-white border border-[#D8EAD8] hover:border-[#25A85D] rounded-xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <ImageIcon className="h-5 w-5 text-[#25A85D] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1E293B]">Review Staged Images</p>
              <p className="text-xs text-slate-500 truncate">
                {r?.pending ?? 0} pending · {r?.manualCorrection ?? 0} manual correction
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="text-left bg-white border border-[#D8EAD8] hover:border-[#25A85D] rounded-xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <FileSpreadsheet className="h-5 w-5 text-[#25A85D] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1E293B]">Import Batches</p>
              <p className="text-xs text-slate-500 truncate">
                {b?.total ?? 0} total · {b?.published ?? 0} published
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('security')}
          className="text-left bg-white border border-[#D8EAD8] hover:border-[#25A85D] rounded-xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Trash2
              className={`h-5 w-5 shrink-0 ${
                (c?.failed ?? 0) > 0 ? 'text-red-600' : 'text-slate-600'
              }`}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1E293B]">Cloudinary Cleanup Queue</p>
              <p className="text-xs text-slate-500 truncate">
                {c?.failed ?? 0} failed · {c?.pending ?? 0} pending · {c?.skippedShared ?? 0}{' '}
                shared protected
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Recent Import Batches */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E7F0E7] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#1E293B]">Recent Import Batches</h3>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-[#1B8247] hover:underline cursor-pointer"
          >
            View all
          </button>
        </div>

        {!data?.recentBatches.length ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-slate-600">No Excel import batches created yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B8247] hover:underline cursor-pointer"
            >
              Download official template and start first import
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E7F0E7] text-xs font-medium text-slate-500 bg-[#F7FBF7]">
                  <th className="py-2.5 px-4">Batch Code</th>
                  <th className="py-2.5 px-4">File</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Rows</th>
                  <th className="py-2.5 px-4 text-right">Approved</th>
                  <th className="py-2.5 px-4 text-right">Published</th>
                  <th className="py-2.5 px-4 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7F0E7]">
                {data.recentBatches.map((batch) => {
                  const st = getBatchStatusMeta(batch.status);
                  return (
                    <tr
                      key={batch.id}
                      onClick={() => onNavigate('history', batch.id)}
                      className="hover:bg-[#F7FBF7] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#1E293B] whitespace-nowrap">
                        {batch.batchCode}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 max-w-[220px] truncate">
                        {batch.fileName}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${st.textClass}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                        {batch.totalRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                        {batch.approvedRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                        {batch.publishedRows + batch.updatedRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatTimestamp(batch.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Audit Activity */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E7F0E7] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#1E293B]">Recent Admin Activity</h3>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="text-xs font-medium text-[#1B8247] hover:underline cursor-pointer"
          >
            Full audit log
          </button>
        </div>

        {!data?.recentLogs.length ? (
          <p className="px-5 py-8 text-sm text-slate-500 text-center">
            No administrative actions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E7F0E7] text-xs font-medium text-slate-500 bg-[#F7FBF7]">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7F0E7]">
                {data.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F7FBF7]">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {formatTimestamp(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

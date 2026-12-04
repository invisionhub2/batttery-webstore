'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, LogOut, Play, RefreshCw, RotateCcw, X } from 'lucide-react';
import {
  adminFetch,
  formatTimestamp,
  getCleanupStatusMeta,
  type AdminAuthMode,
  type AdminStatusResponse,
  type CleanupJobRow,
} from '../types';

interface SecurityAndCleanupViewProps {
  token: string;
  authMode: AdminAuthMode;
  onSignOut: () => void;
  onUnauthorized: () => void;
}

interface CleanupCounts {
  total: number;
  pending: number;
  completed: number;
  failed: number;
  skippedShared: number;
  skippedUnowned: number;
}

export function SecurityAndCleanupView({
  token,
  authMode,
  onSignOut,
  onUnauthorized,
}: SecurityAndCleanupViewProps) {
  const [statusData, setStatusData] = useState<AdminStatusResponse | null>(null);
  const [jobs, setJobs] = useState<CleanupJobRow[]>([]);
  const [counts, setCounts] = useState<CleanupCounts>({
    total: 0,
    pending: 0,
    completed: 0,
    failed: 0,
    skippedShared: 0,
    skippedUnowned: 0,
  });
  const [jobFilter, setJobFilter] = useState('ALL');
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [runningJobs, setRunningJobs] = useState(false);

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [rotating, setRotating] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await adminFetch<AdminStatusResponse>(
        '/api/admin/status',
        token,
        {},
        onUnauthorized
      );
      setStatusData(res);
    } catch {
      // Leave status null
    }
  }, [token, onUnauthorized]);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const qs = jobFilter !== 'ALL' ? `?status=${encodeURIComponent(jobFilter)}` : '';
      const res = await adminFetch<{ jobs: CleanupJobRow[]; counts: CleanupCounts }>(
        `/api/admin/cleanup-jobs${qs}`,
        token,
        {},
        onUnauthorized
      );
      setJobs(res.jobs || []);
      setCounts(res.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cleanup queue.');
    } finally {
      setLoadingJobs(false);
    }
  }, [token, jobFilter, onUnauthorized]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadStatus();
    }, 0);
    return () => clearTimeout(id);
  }, [loadStatus]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadJobs();
    }, 0);
    return () => clearTimeout(id);
  }, [loadJobs]);

  async function handleRotatePasscode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (newPasscode.length < 6) {
      setError('New passcode must be at least 6 characters.');
      return;
    }
    if (newPasscode !== confirmPasscode) {
      setError('New passcodes do not match.');
      return;
    }

    setRotating(true);
    try {
      await adminFetch(
        '/api/admin/auth',
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({ currentPasscode, newPasscode }),
        },
        onUnauthorized
      );
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmPasscode('');
      setNotice('Administrator passcode updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate passcode.');
    } finally {
      setRotating(false);
    }
  }

  async function runCleanup(payload: { jobId?: string; forceRetryFailed?: boolean }) {
    setRunningJobs(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{
        processed?: number;
        results?: Array<{ publicId: string; status: string }>;
      }>(
        '/api/admin/cleanup-jobs',
        token,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
        onUnauthorized
      );
      const count = res.results?.length ?? res.processed ?? 0;
      setNotice(`Processed ${count} Cloudinary cleanup job(s).`);
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cleanup execution failed.');
    } finally {
      setRunningJobs(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">
            Admin Security & Asset Cleanup Queue
          </h2>
          <p className="text-sm text-slate-600">
            Shared administrator passcode controls, integration readiness, and Cloudinary
            deletion retry queue.
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] text-sm font-medium text-slate-700 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Lock & Sign Out
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="bg-[#E7F0E7] border border-[#D8EAD8] text-[#1B8247] text-sm rounded-lg px-4 py-2.5 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top row: Passcode Management + Server Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#D8EAD8] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[#25A85D]" />
            <h3 className="text-sm font-semibold text-[#1E293B]">
              Administrator Passcode
            </h3>
          </div>
          <p className="text-xs text-slate-600">
            Authentication mode:{' '}
            <span className="font-mono font-semibold text-[#1E293B]">
              {authMode === 'env'
                ? 'ADMIN_PASSCODE environment variable'
                : 'Claimed local scrypt hash'}
            </span>
          </p>

          {authMode === 'env' ? (
            <p className="text-xs text-slate-500">
              Because <span className="font-mono">ADMIN_PASSCODE</span> is set on the server,
              update the passcode through your hosting environment variables and restart the
              server.
            </p>
          ) : (
            <form onSubmit={handleRotatePasscode} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Current Passcode
                </label>
                <input
                  type="password"
                  required
                  value={currentPasscode}
                  onChange={(e) => setCurrentPasscode(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    New Passcode
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Confirm New
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={rotating}
                className="h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {rotating ? 'Updating…' : 'Rotate Passcode'}
              </button>
            </form>
          )}
        </div>

        <div className="bg-white border border-[#D8EAD8] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#1E293B]">
            Server Configuration Readiness
          </h3>
          <dl className="divide-y divide-[#E7F0E7] text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-slate-600">PostgreSQL Database</dt>
              <dd
                className={`font-mono font-semibold ${
                  statusData?.database.connected ? 'text-[#1B8247]' : 'text-red-700'
                }`}
              >
                {statusData
                  ? statusData.database.connected
                    ? `Connected${statusData.database.latencyMs ? ` (${statusData.database.latencyMs}ms)` : ''}`
                    : 'Disconnected'
                  : 'Checking…'}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-slate-600">Cloudinary Media Storage</dt>
              <dd
                className={`font-mono font-semibold ${
                  statusData?.cloudinary.configured ? 'text-[#1B8247]' : 'text-amber-700'
                }`}
              >
                {statusData
                  ? statusData.cloudinary.configured
                    ? `Configured (${statusData.cloudinary.cloudName})`
                    : 'Not configured'
                  : 'Checking…'}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-slate-600">Image Search (SerpAPI)</dt>
              <dd
                className={`font-mono font-semibold ${
                  statusData?.serpApi.configured ? 'text-[#1B8247]' : 'text-amber-700'
                }`}
              >
                {statusData
                  ? statusData.serpApi.configured
                    ? 'Configured'
                    : 'Not configured (manual uploads ready)'
                  : 'Checking…'}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-slate-600">Session Storage</dt>
              <dd className="font-mono text-[#1B8247] font-semibold">
                In-memory Bearer token
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Cloudinary Asset Cleanup Queue */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7F0E7] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1E293B]">
              Cloudinary Asset Cleanup Queue
            </h3>
            <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
              {counts.total} total · {counts.pending} pending · {counts.failed} failed ·{' '}
              {counts.completed} completed · {counts.skippedShared} shared protected ·{' '}
              {counts.skippedUnowned} unowned skipped
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningJobs}
              onClick={() => void runCleanup({})}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Run Due Jobs
            </button>
            <button
              type="button"
              disabled={runningJobs || counts.failed === 0}
              onClick={() => void runCleanup({ forceRetryFailed: true })}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] disabled:opacity-40 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry All Failed ({counts.failed})
            </button>
            <button
              type="button"
              onClick={() => void loadJobs()}
              className="h-8 px-2.5 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] text-slate-600 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 border-b border-[#E7F0E7] bg-[#F7FBF7] flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { k: 'ALL', l: 'All' },
            { k: 'PENDING', l: 'Pending' },
            { k: 'FAILED', l: 'Failed' },
            { k: 'COMPLETED', l: 'Completed' },
            { k: 'SKIPPED_SHARED', l: 'Skipped Shared' },
            { k: 'SKIPPED_UNOWNED', l: 'Skipped Unowned' },
          ].map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setJobFilter(tab.k)}
              className={`h-7 px-2.5 rounded font-medium cursor-pointer ${
                jobFilter === tab.k
                  ? 'bg-[#1E293B] text-white'
                  : 'text-slate-600 hover:bg-[#E7F0E7]'
              }`}
            >
              {tab.l}
            </button>
          ))}
        </div>

        {loadingJobs ? (
          <p className="py-10 text-center text-sm text-slate-500">Loading cleanup jobs…</p>
        ) : jobs.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No Cloudinary cleanup jobs match this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E7F0E7] text-slate-500 font-medium">
                  <th className="py-2 px-4">Public ID</th>
                  <th className="py-2 px-4">Reason</th>
                  <th className="py-2 px-4">Status</th>
                  <th className="py-2 px-4 text-right">Attempts</th>
                  <th className="py-2 px-4">Last Error / Note</th>
                  <th className="py-2 px-4 text-right">Updated</th>
                  <th className="py-2 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7F0E7]">
                {jobs.map((job) => {
                  const st = getCleanupStatusMeta(job.status);
                  return (
                    <tr key={job.id} className="hover:bg-[#F7FBF7]">
                      <td className="py-2 px-4 font-mono text-[#1E293B] max-w-[240px] truncate">
                        {job.cloudinaryPublicId}
                      </td>
                      <td className="py-2 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {job.reason}
                        {job.sourceProductSku ? ` · ${job.sourceProductSku}` : ''}
                      </td>
                      <td className="py-2 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 font-medium ${st.textClass}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-600">
                        {job.attempts}/{job.maxAttempts}
                      </td>
                      <td className="py-2 px-4 text-slate-500 max-w-[240px] truncate">
                        {job.lastError || '—'}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatTimestamp(job.updatedAt)}
                      </td>
                      <td className="py-2 px-4 text-right">
                        {(job.status === 'FAILED' || job.status === 'PENDING') && (
                          <button
                            type="button"
                            disabled={runningJobs}
                            onClick={() => void runCleanup({ jobId: job.id })}
                            className="text-[#1B8247] hover:underline font-semibold cursor-pointer"
                          >
                            Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

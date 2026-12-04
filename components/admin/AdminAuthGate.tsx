'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import type { AdminAuthMode } from './types';

interface AdminAuthGateProps {
  mode: AdminAuthMode;
  loadingMode: boolean;
  onAuthenticated: (token: string, mode: AdminAuthMode) => void;
}

export function AdminAuthGate({
  mode,
  loadingMode,
  onAuthenticated,
}: AdminAuthGateProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isClaim = mode === 'claim_required';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!passcode.trim()) {
      setError('Enter your administrator passcode.');
      return;
    }

    if (isClaim) {
      if (passcode.trim().length < 6) {
        setError('Choose a passcode of at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isClaim ? 'claim' : 'login',
          passcode,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        token?: string;
        mode?: AdminAuthMode;
        error?: string;
      };

      if (!res.ok || !data.authenticated || !data.token) {
        setError(data.error || 'Authentication failed.');
        return;
      }

      onAuthenticated(data.token, data.mode ?? mode);
    } catch {
      setError('Could not reach the authentication endpoint.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7FBF7] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#1B8247] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to storefront
          </Link>
          <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
            Admin Console
          </span>
        </div>

        <div className="bg-white border border-[#D8EAD8] rounded-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-lg bg-[#1E293B] text-[#2ECC71] flex items-center justify-center shrink-0">
              {isClaim ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#1E293B] tracking-tight">
                {loadingMode
                  ? 'Checking access…'
                  : isClaim
                    ? 'Claim Admin Passcode'
                    : 'BatteryStore Admin'}
              </h1>
              <p className="text-sm text-slate-600">
                {loadingMode
                  ? 'Verifying server authentication state.'
                  : isClaim
                    ? 'First-run setup: set the shared administrator passcode.'
                    : 'Sign in with your administrator passcode to continue.'}
              </p>
            </div>
          </div>

          {!loadingMode && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-passcode"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {isClaim ? 'New Administrator Passcode' : 'Administrator Passcode'}
                </label>
                <div className="relative">
                  <input
                    id="admin-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete={isClaim ? 'new-password' : 'current-password'}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={isClaim ? 'Minimum 6 characters' : 'Enter passcode'}
                    disabled={submitting}
                    autoFocus
                    className="w-full h-10 pl-3.5 pr-10 rounded-lg border border-[#D8EAD8] bg-white text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#25A85D]/30 focus:border-[#25A85D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {isClaim && (
                <div>
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Confirm Passcode
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Re-enter passcode"
                    disabled={submitting}
                    className="w-full h-10 px-3.5 rounded-lg border border-[#D8EAD8] bg-white text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#25A85D]/30 focus:border-[#25A85D]"
                  />
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting
                  ? isClaim
                    ? 'Saving passcode…'
                    : 'Signing in…'
                  : isClaim
                    ? 'Set Passcode & Open Dashboard'
                    : 'Sign In'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#E7F0E7] text-xs text-slate-500 space-y-1">
            <p>
              Session tokens are kept strictly in browser memory and cleared on page reload or
              sign-out.
            </p>
            {mode === 'env' && (
              <p className="font-mono text-slate-600">
                Auth mode: managed by ADMIN_PASSCODE environment variable.
              </p>
            )}
            {mode === 'claim_required' && (
              <p>
                For production deployments, you can also configure{' '}
                <span className="font-mono text-slate-700">ADMIN_PASSCODE</span> on the server.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useState, type ComponentType } from 'react';
import Link from 'next/link';
import {
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FolderTree,
  History,
  ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AdminAuthGate } from './AdminAuthGate';
import { OverviewView } from './views/OverviewView';
import { ProductsView } from './views/ProductsView';
import { ImportProductsView } from './views/ImportProductsView';
import { ImageReviewView } from './views/ImageReviewView';
import { ImportHistoryView } from './views/ImportHistoryView';
import { CategoriesView } from './views/CategoriesView';
import { SecurityAndCleanupView } from './views/SecurityAndCleanupView';
import { AuditLogsView } from './views/AuditLogsView';
import type { AdminAuthMode, AdminTab } from './types';

export type { AdminTab };

interface AdminDashboardProps {
  initialTab?: AdminTab;
}

interface NavItem {
  id: AdminTab;
  label: string;
  section: 'catalogue' | 'imports' | 'system';
  icon: ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', section: 'catalogue', icon: LayoutDashboard },
  { id: 'products', label: 'Products', section: 'catalogue', icon: Package },
  { id: 'categories', label: 'Categories', section: 'catalogue', icon: FolderTree },
  { id: 'import', label: 'Import Products', section: 'imports', icon: FileSpreadsheet },
  { id: 'review', label: 'Image Review', section: 'imports', icon: ImageIcon },
  { id: 'history', label: 'Import History', section: 'imports', icon: History },
  { id: 'security', label: 'Admin & Cleanup', section: 'system', icon: ShieldCheck },
  { id: 'audit', label: 'Audit Logs', section: 'system', icon: ClipboardList },
];

export function AdminDashboard({ initialTab = 'overview' }: AdminDashboardProps) {
  // Strictly in-memory session token (no localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AdminAuthMode>('claim_required');
  const [loadingAuthMode, setLoadingAuthMode] = useState(true);

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const checkAuthMode = useCallback(async () => {
    setLoadingAuthMode(true);
    try {
      const res = await fetch('/api/admin/auth', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as { mode?: AdminAuthMode };
      if (data.mode) setAuthMode(data.mode);
    } catch {
      // Keep default
    } finally {
      setLoadingAuthMode(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void checkAuthMode();
    }, 0);
    return () => clearTimeout(id);
  }, [checkAuthMode]);

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    void checkAuthMode();
  }, [checkAuthMode]);

  const handleSignOut = useCallback(() => {
    setToken(null);
    setMobileMenuOpen(false);
  }, []);

  const handleNavigate = useCallback((tab: AdminTab, batchId?: string) => {
    setActiveTab(tab);
    if (batchId !== undefined) {
      setActiveBatchId(batchId);
    }
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  if (!token) {
    return (
      <AdminAuthGate
        mode={authMode}
        loadingMode={loadingAuthMode}
        onAuthenticated={(newToken, nextMode) => {
          setToken(newToken);
          setAuthMode(nextMode);
        }}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const renderSidebarLinks = () => {
    const groups: Array<{ key: NavItem['section']; heading: string }> = [
      { key: 'catalogue', heading: 'Catalogue' },
      { key: 'imports', heading: 'Lifecycle Pipeline' },
      { key: 'system', heading: 'Governance' },
    ];

    return (
      <nav aria-label="Admin navigation" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.key}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.heading}
            </p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.section === group.key).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#25A85D] text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7FBF7] flex">
      {/* Persistent Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#1E293B] text-white sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2ECC71] shrink-0" />
            <span className="text-sm font-bold tracking-tight truncate">
              BatteryStore Admin
            </span>
          </div>
        </div>

        {renderSidebarLinks()}

        <div className="p-3 border-t border-slate-800 space-y-1">
          <Link
            href="/"
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Storefront
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Slide-in Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#1E293B] text-white flex flex-col h-full z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
              <span className="text-sm font-bold tracking-tight">BatteryStore Admin</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks()}
            <div className="p-3 border-t border-slate-800 space-y-1">
              <Link
                href="/"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Storefront
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Single-row Breadcrumb Top Bar */}
        <header className="h-14 bg-white border-b border-[#D8EAD8] px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-lg hover:bg-[#F7FBF7] text-slate-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Admin</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-[#1E293B] truncate">{currentNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <Link
              href="/products"
              className="hidden sm:inline-flex items-center gap-1 hover:text-[#1B8247] font-medium"
            >
              Store Catalogue
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1400px] w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              token={token}
              onUnauthorized={handleUnauthorized}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'products' && (
            <ProductsView
              token={token}
              onUnauthorized={handleUnauthorized}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'import' && (
            <ImportProductsView
              token={token}
              onUnauthorized={handleUnauthorized}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'review' && (
            <ImageReviewView
              token={token}
              activeBatchId={activeBatchId}
              onSelectBatch={setActiveBatchId}
              onUnauthorized={handleUnauthorized}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'history' && (
            <ImportHistoryView
              token={token}
              activeBatchId={activeBatchId}
              onSelectBatch={setActiveBatchId}
              onUnauthorized={handleUnauthorized}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'categories' && (
            <CategoriesView token={token} onUnauthorized={handleUnauthorized} />
          )}
          {activeTab === 'security' && (
            <SecurityAndCleanupView
              token={token}
              authMode={authMode}
              onSignOut={handleSignOut}
              onUnauthorized={handleUnauthorized}
            />
          )}
          {activeTab === 'audit' && (
            <AuditLogsView token={token} onUnauthorized={handleUnauthorized} />
          )}
        </main>
      </div>
    </div>
  );
}

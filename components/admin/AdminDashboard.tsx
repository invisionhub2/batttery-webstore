'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

type AuthMode = 'env' | 'claimed' | 'claim_required';

interface AdminStatusResponse {
  database: {
    connected: boolean;
    error?: string;
    productCount?: number;
  };
  cloudinary: {
    configured: boolean;
    cloudName: string | null;
  };
  serpApi: {
    configured: boolean;
  };
  emailRelay: {
    configured: boolean;
  };
  contactChannels: {
    email: boolean;
    phone: boolean;
    whatsapp: boolean;
    telegram: boolean;
  };
}

interface AdminProductRow {
  id: string;
  sku: string | null;
  slug: string | null;
  name: string | null;
  brand: string | null;
  category: string | null;
  subcategory: string | null;
  price: string | null;
  minPrice: string | null;
  maxPrice: string | null;
  shortDescription: string | null;
  stockStatus: string | null;
  images: string | null;
  hasPrimaryImageRecord: boolean;
  imageCount: number;
}

interface ProductImageRecord {
  id: string;
  productId: string;
  cloudinaryPublicId: string;
  cloudinaryUrl: string;
  sourceUrl: string;
  source: string;
  status: string;
  altText: string | null;
  isPrimary: boolean;
}

interface ProductFormState {
  sku: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  price: string;
  minPrice: string;
  maxPrice: string;
  shortDescription: string;
  stockStatus: 'In Stock' | 'Out of Stock';
}

const EMPTY_FORM: ProductFormState = {
  sku: '',
  slug: '',
  name: '',
  brand: '',
  category: '',
  subcategory: '',
  price: '0',
  minPrice: '',
  maxPrice: '',
  shortDescription: '',
  stockStatus: 'In Stock',
};

const TOKEN_STORAGE_KEY = 'javal_admin_token';

function parseFirstImage(imagesJson: string | null): string | null {
  if (!imagesJson) return null;
  try {
    const parsed = JSON.parse(imagesJson);
    if (Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[0].trim()) {
      return parsed[0].trim();
    }
  } catch {
    if (imagesJson.startsWith('http') || imagesJson.startsWith('/')) {
      return imagesJson;
    }
  }
  return null;
}

export type AdminTab = 'products' | 'excel' | 'images' | 'enrich';

interface AdminDashboardProps {
  initialTab?: AdminTab;
}

export function AdminDashboard({ initialTab = 'products' }: AdminDashboardProps) {
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [missingImagesOnly, setMissingImagesOnly] = useState(false);
  const [adminPage, setAdminPage] = useState(1);

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formState, setFormState] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    totalRows: number;
    validRows: number;
    invalidRows: number;
    created: number;
    updated: number;
    skipped: number;
  } | null>(null);

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [gallery, setGallery] = useState<ProductImageRecord[]>([]);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadImageUrl, setUploadImageUrl] = useState('');
  const [uploadPrimary, setUploadPrimary] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [enrichLimit, setEnrichLimit] = useState(5);
  const [enrichForce, setEnrichForce] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [enrichResults, setEnrichResults] = useState<
    Array<{ productId: string; productName: string; status: string; reason?: string }>
  >([]);

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : ({} as Record<string, string>);
  }, [token]);

  const checkSession = useCallback(async () => {
    const stored = typeof window !== 'undefined' ? window.sessionStorage.getItem(TOKEN_STORAGE_KEY) : null;
    try {
      const res = await fetch('/api/admin/auth', {
        headers: stored ? { Authorization: `Bearer ${stored}` } : undefined,
      });
      const data = (await res.json()) as { mode: AuthMode; authenticated: boolean };
      setAuthMode(data.mode);
      if (data.authenticated && stored) {
        setToken(stored);
      } else {
        setToken(null);
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        }
      }
    } catch {
      setAuthError('Unable to reach admin authentication service.');
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    setBannerError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (missingImagesOnly) params.set('missingImages', 'true');

      const [statusRes, productsRes] = await Promise.all([
        fetch('/api/admin/status', { headers: authHeaders }),
        fetch(`/api/admin/products?${params.toString()}`, { headers: authHeaders }),
      ]);

      if (statusRes.status === 401 || productsRes.status === 401) {
        setToken(null);
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        return;
      }

      if (statusRes.ok) {
        setStatus((await statusRes.json()) as AdminStatusResponse);
      }

      const prodData = (await productsRes.json()) as {
        products?: AdminProductRow[];
        total?: number;
        error?: string;
      };

      if (!productsRes.ok) {
        setBannerError(prodData.error || 'Failed to load products.');
      } else {
        const list = prodData.products ?? [];
        setProducts(list);
        setTotalProducts(prodData.total ?? list.length);
        setAdminPage(1);
        if (!selectedProductId && list.length > 0) {
          setSelectedProductId(list[0].id);
        }
      }
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Failed to load admin data.');
    } finally {
      setLoadingData(false);
    }
  }, [token, searchTerm, missingImagesOnly, authHeaders, selectedProductId]);

  const loadProductGallery = useCallback(
    async (productId: string) => {
      if (!token || !productId) {
        setGallery([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/admin/images/upload?productId=${encodeURIComponent(productId)}`,
          { headers: authHeaders }
        );
        if (res.ok) {
          const data = (await res.json()) as { gallery?: ProductImageRecord[] };
          setGallery(data.gallery ?? []);
        }
      } catch {
        setGallery([]);
      }
    },
    [token, authHeaders]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void checkSession();
    }, 0);
    return () => clearTimeout(timer);
  }, [checkSession]);

  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => {
      void loadDashboardData();
    }, 0);
    return () => clearTimeout(timer);
  }, [token, loadDashboardData]);

  useEffect(() => {
    if (!token || !selectedProductId) return;
    const timer = setTimeout(() => {
      void loadProductGallery(selectedProductId);
    }, 0);
    return () => clearTimeout(timer);
  }, [token, selectedProductId, loadProductGallery]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authMode) return;
    setAuthError(null);

    if (authMode === 'claim_required') {
      if (passcode.trim().length < 6) {
        setAuthError('Passcode must be at least 6 characters long.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }

    setAuthLoading(true);
    try {
      const action = authMode === 'claim_required' ? 'claim' : 'login';
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, passcode }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        token?: string;
        mode?: AuthMode;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        window.sessionStorage.setItem(TOKEN_STORAGE_KEY, data.token);
        setToken(data.token);
        if (data.mode) setAuthMode(data.mode);
        setPasscode('');
        setConfirmPasscode('');
      }
    } catch {
      setAuthError('Network error while authenticating.');
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setStatus(null);
    setProducts([]);
  }

  function openCreateForm() {
    setEditingProductId(null);
    setFormState(EMPTY_FORM);
    setIsFormOpen(true);
  }

  function openEditForm(product: AdminProductRow) {
    setEditingProductId(product.id);
    setFormState({
      sku: product.sku ?? '',
      slug: product.slug ?? '',
      name: product.name ?? '',
      brand: product.brand ?? '',
      category: product.category ?? '',
      subcategory: product.subcategory ?? '',
      price: product.price ?? '0',
      minPrice: product.minPrice ?? '',
      maxPrice: product.maxPrice ?? '',
      shortDescription: product.shortDescription ?? '',
      stockStatus: product.stockStatus === 'Out of Stock' ? 'Out of Stock' : 'In Stock',
    });
    setIsFormOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingProduct(true);
    setBannerError(null);
    setBannerSuccess(null);

    const payload = {
      sku: formState.sku.trim(),
      slug: formState.slug.trim() || undefined,
      name: formState.name.trim(),
      brand: formState.brand.trim(),
      category: formState.category.trim(),
      subcategory: formState.subcategory.trim(),
      price: Number(formState.price || 0),
      minPrice: formState.minPrice ? Number(formState.minPrice) : undefined,
      maxPrice: formState.maxPrice ? Number(formState.maxPrice) : undefined,
      shortDescription: formState.shortDescription.trim(),
      stockStatus: formState.stockStatus,
    };

    try {
      const endpoint = editingProductId
        ? `/api/admin/products/${encodeURIComponent(editingProductId)}`
        : '/api/admin/products';
      const method = editingProductId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerError(data.error || 'Failed to save product.');
      } else {
        setBannerSuccess(editingProductId ? 'Product updated.' : 'Product created.');
        setIsFormOpen(false);
        await loadDashboardData();
      }
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Failed to save product.');
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleDeleteProduct(id: string) {
    if (!token) return;
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerError(data.error || 'Failed to delete product.');
      } else {
        setBannerSuccess('Product removed from catalogue.');
        setConfirmDeleteId(null);
        await loadDashboardData();
      }
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Failed to delete product.');
    }
  }

  async function handleExcelImport(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !excelFile) return;
    setImportingExcel(true);
    setBannerError(null);
    setBannerSuccess(null);
    setImportSummary(null);

    try {
      const fd = new FormData();
      fd.append('file', excelFile);

      const res = await fetch('/api/admin/import', {
        method: 'POST',
        headers: authHeaders,
        body: fd,
      });

      const data = (await res.json()) as {
        error?: string;
        summary?: {
          totalRows: number;
          validRows: number;
          invalidRows: number;
          created: number;
          updated: number;
          skipped: number;
        };
      };

      if (!res.ok) {
        setBannerError(data.error || 'Excel import failed.');
      } else if (data.summary) {
        setImportSummary(data.summary);
        setBannerSuccess(
          `Imported ${data.summary.validRows} rows (${data.summary.created} created, ${data.summary.updated} updated).`
        );
        setExcelFile(null);
        await loadDashboardData();
      }
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Excel import failed.');
    } finally {
      setImportingExcel(false);
    }
  }

  async function handleExcelExport() {
    if (!token) return;
    setExportingExcel(true);
    setBannerError(null);
    setBannerSuccess(null);

    try {
      const res = await fetch('/api/admin/export', {
        method: 'GET',
        headers: authHeaders,
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setBannerError(data.error || 'Excel export failed.');
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename = filenameMatch?.[1] || 'product_catalog_export.xlsx';

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);

      const exportedCount = res.headers.get('x-exported-count');
      setBannerSuccess(
        exportedCount
          ? `Exported ${exportedCount} products to ${filename}.`
          : `Exported product catalogue to ${filename}.`
      );
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Excel export failed.');
    } finally {
      setExportingExcel(false);
    }
  }

  async function handleImageUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !selectedProductId) return;
    if (!uploadFile && !uploadImageUrl.trim()) {
      setBannerError('Select an image file or enter an image URL.');
      return;
    }

    setUploadingImage(true);
    setBannerError(null);
    setBannerSuccess(null);

    try {
      const fd = new FormData();
      fd.append('productId', selectedProductId);
      fd.append('isPrimary', String(uploadPrimary));
      if (uploadFile) fd.append('file', uploadFile);
      if (uploadImageUrl.trim()) fd.append('imageUrl', uploadImageUrl.trim());

      const res = await fetch('/api/admin/images/upload', {
        method: 'POST',
        headers: authHeaders,
        body: fd,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBannerError(data.error || 'Cloudinary upload failed.');
      } else {
        setBannerSuccess('Image uploaded to Cloudinary and attached to product.');
        setUploadFile(null);
        setUploadImageUrl('');
        await Promise.all([loadProductGallery(selectedProductId), loadDashboardData()]);
      }
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSetPrimaryImage(imageId: string) {
    if (!token || !selectedProductId) return;
    try {
      const res = await fetch('/api/admin/images/upload', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({ productId: selectedProductId, imageId }),
      });
      if (res.ok) {
        setBannerSuccess('Primary product image updated.');
        await Promise.all([loadProductGallery(selectedProductId), loadDashboardData()]);
      }
    } catch {
      setBannerError('Failed to update primary image.');
    }
  }

  async function handleDeleteImage(imageId: string) {
    if (!token || !selectedProductId) return;
    try {
      const res = await fetch(
        `/api/admin/images/upload?productId=${encodeURIComponent(selectedProductId)}&imageId=${encodeURIComponent(imageId)}`,
        {
          method: 'DELETE',
          headers: authHeaders,
        }
      );
      if (res.ok) {
        setBannerSuccess('Image removed.');
        await Promise.all([loadProductGallery(selectedProductId), loadDashboardData()]);
      }
    } catch {
      setBannerError('Failed to delete image.');
    }
  }

  async function handleEnrich(singleProductId?: string) {
    if (!token) return;
    setEnriching(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch('/api/admin/images/enrich', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify(
          singleProductId
            ? { productId: singleProductId, forceOverwrite: true }
            : { limit: enrichLimit, forceOverwrite: enrichForce }
        ),
      });
      const data = (await res.json()) as {
        error?: string;
        results?: Array<{
          productId: string;
          productName: string;
          status: string;
          reason?: string;
        }>;
      };
      if (!res.ok) {
        setBannerError(data.error || 'Enrichment request failed.');
      } else {
        setEnrichResults(data.results ?? []);
        setBannerSuccess(`Processed ${data.results?.length ?? 0} product image enrichment job(s).`);
        await loadDashboardData();
      }
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : 'Enrichment failed.');
    } finally {
      setEnriching(false);
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-[#f7fbf7] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#d8ead8] bg-white p-8 shadow-sm">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#25a85d]">
              JavaL Catalogue Admin
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {authMode === null
                ? 'Checking Admin Access...'
                : authMode === 'claim_required'
                  ? 'Set Admin Passcode'
                  : 'Admin Sign In'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {authMode === null
                ? 'Verifying admin session status...'
                : authMode === 'claim_required'
                  ? 'No admin passcode has been created yet. Set a passcode (minimum 6 characters) to unlock the portal and upload Excel files.'
                  : 'Enter your admin passcode to manage products, Excel import/export, Cloudinary images, and SerpAPI enrichment.'}
            </p>
          </div>

          {authError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {authError}
            </div>
          )}

          {authMode !== null && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  {authMode === 'claim_required' ? 'New Admin Passcode' : 'Passcode'}
                </label>
                <div className="relative">
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    required
                    minLength={authMode === 'claim_required' ? 6 : 1}
                    placeholder={
                      authMode === 'claim_required'
                        ? 'Create 6+ character passcode'
                        : 'Enter passcode'
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-16 text-sm text-slate-900 outline-none focus:border-[#2ecc71] focus:ring-2 focus:ring-[#2ecc71]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPasscode ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {authMode === 'claim_required' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Confirm Passcode
                  </label>
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    required
                    minLength={6}
                    placeholder="Re-enter passcode"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#2ecc71] focus:ring-2 focus:ring-[#2ecc71]/20"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-[#2ecc71] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#25a85d] disabled:opacity-60 cursor-pointer"
              >
                {authLoading
                  ? 'Authenticating...'
                  : authMode === 'claim_required'
                    ? 'Save Passcode & Sign In'
                    : 'Sign In'}
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link href="/" className="text-sm font-medium text-[#25a85d] hover:underline">
              Back to Product Catalogue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const adminPageSize = 50;
  const adminTotalPages = Math.max(1, Math.ceil(products.length / adminPageSize));
  const safeAdminPage = Math.min(adminPage, adminTotalPages);
  const pagedProducts = products.slice(
    (safeAdminPage - 1) * adminPageSize,
    safeAdminPage * adminPageSize
  );

  return (
    <div className="min-h-screen bg-[#f7fbf7] text-slate-900">
      <header className="border-b border-[#d8ead8] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#25a85d]">
              JavaL Catalogue Operations
            </p>
            <h1 className="text-xl font-bold text-slate-900">Product, Excel &amp; Media Admin</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleExcelExport()}
              disabled={exportingExcel || !status?.database.connected}
              className="rounded-xl border border-[#2ecc71] bg-[#f4faf3] px-3.5 py-2 text-xs font-semibold text-[#1d7a45] transition hover:bg-[#e7f7e9] disabled:opacity-50"
            >
              {exportingExcel ? 'Exporting...' : 'Export (.xlsx)'}
            </button>
            <Link
              href="/products"
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              View Storefront
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {status && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#d8ead8] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">PostgreSQL (Supabase)</p>
              <p
                className={`mt-1 text-sm font-semibold ${status.database.connected ? 'text-[#25a85d]' : 'text-red-600'}`}
              >
                {status.database.connected
                  ? `Connected (${status.database.productCount ?? 0} products)`
                  : 'Disconnected'}
              </p>
              {status.database.error && (
                <p className="mt-1 text-xs text-red-600 break-words">{status.database.error}</p>
              )}
            </div>

            <div className="rounded-xl border border-[#d8ead8] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Cloudinary Media</p>
              <p
                className={`mt-1 text-sm font-semibold ${status.cloudinary.configured ? 'text-[#25a85d]' : 'text-amber-600'}`}
              >
                {status.cloudinary.configured
                  ? `Configured (${status.cloudinary.cloudName})`
                  : 'Not Configured'}
              </p>
            </div>

            <div className="rounded-xl border border-[#d8ead8] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">SerpAPI Image Search</p>
              <p
                className={`mt-1 text-sm font-semibold ${status.serpApi.configured ? 'text-[#25a85d]' : 'text-amber-600'}`}
              >
                {status.serpApi.configured ? 'Configured' : 'Not Configured'}
              </p>
            </div>

            <div className="rounded-xl border border-[#d8ead8] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Active Enquiry Channels</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {Object.entries(status.contactChannels)
                  .filter(([, enabled]) => enabled)
                  .map(([name]) => name)
                  .join(', ') || 'None configured'}
              </p>
            </div>
          </div>
        )}

        {bannerError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {bannerError}
          </div>
        )}
        {bannerSuccess && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {bannerSuccess}
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-b border-[#d8ead8] pb-3">
          {(
            [
              ['products', `Products (${totalProducts})`],
              ['excel', 'Excel Import & Export'],
              ['images', 'Cloudinary Gallery'],
              ['enrich', 'SerpAPI Enrichment'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === key
                  ? 'bg-[#2ecc71] text-white'
                  : 'bg-white text-slate-700 border border-[#d8ead8] hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'products' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d8ead8] bg-white p-4">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search SKU, name, brand, category..."
                  className="w-full max-w-xs rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#2ecc71]"
                />
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={missingImagesOnly}
                    onChange={(e) => setMissingImagesOnly(e.target.checked)}
                    className="rounded border-slate-300 text-[#2ecc71]"
                  />
                  Missing images only
                </label>
              </div>
              <button
                type="button"
                onClick={openCreateForm}
                className="rounded-xl bg-[#2ecc71] px-4 py-2 text-sm font-semibold text-white hover:bg-[#25a85d]"
              >
                + Add Product
              </button>
            </div>

            {isFormOpen && (
              <form
                onSubmit={handleSaveProduct}
                className="rounded-2xl border border-[#d8ead8] bg-white p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900">
                    {editingProductId ? 'Edit Product' : 'Create Product'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="text-sm text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    required
                    placeholder="SKU *"
                    value={formState.sku}
                    onChange={(e) => setFormState({ ...formState, sku: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Product Name *"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Slug (auto if blank)"
                    value={formState.slug}
                    onChange={(e) => setFormState({ ...formState, slug: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Brand"
                    value={formState.brand}
                    onChange={(e) => setFormState({ ...formState, brand: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Category *"
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Subcategory"
                    value={formState.subcategory}
                    onChange={(e) => setFormState({ ...formState, subcategory: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Price (₦)"
                    value={formState.price}
                    onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Min Price (₦)"
                    value={formState.minPrice}
                    onChange={(e) => setFormState({ ...formState, minPrice: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <select
                    value={formState.stockStatus}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        stockStatus:
                          e.target.value === 'Out of Stock' ? 'Out of Stock' : 'In Stock',
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>

                <textarea
                  rows={3}
                  placeholder="Short description / technical summary"
                  value={formState.shortDescription}
                  onChange={(e) =>
                    setFormState({ ...formState, shortDescription: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />

                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="rounded-xl bg-[#2ecc71] px-5 py-2 text-sm font-semibold text-white hover:bg-[#25a85d] disabled:opacity-60"
                  >
                    {savingProduct ? 'Saving...' : editingProductId ? 'Update Product' : 'Create'}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto rounded-2xl border border-[#d8ead8] bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-[#f4faf3] text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Images</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingData ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Loading catalogue...
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No products match the current filter.
                      </td>
                    </tr>
                  ) : (
                    pagedProducts.map((product) => {
                      const thumb = parseFirstImage(product.images);
                      return (
                        <tr key={product.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                                {thumb ? (
                                  <Image
                                    src={thumb}
                                    alt={product.name || 'Product'}
                                    fill
                                    unoptimized
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                                    No Img
                                  </div>
                                )}
                              </div>
                              <div>
                                <p className="font-semibold text-slate-900">{product.name}</p>
                                <p className="text-xs text-slate-500">{product.brand || '—'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {product.sku || '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-700">{product.category || '—'}</td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            ₦{Number(product.price || 0).toLocaleString('en-NG')}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                product.stockStatus === 'Out of Stock'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {product.stockStatus || 'In Stock'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {product.imageCount} file(s)
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedProductId(product.id);
                                  setActiveTab('images');
                                }}
                                className="text-xs font-semibold text-slate-600 hover:text-[#25a85d]"
                              >
                                Media
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditForm(product)}
                                className="text-xs font-semibold text-[#25a85d] hover:underline"
                              >
                                Edit
                              </button>
                              {confirmDeleteId === product.id ? (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteProduct(product.id)}
                                  className="text-xs font-semibold text-red-600 hover:underline"
                                >
                                  Confirm?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(product.id)}
                                  className="text-xs font-semibold text-slate-500 hover:text-red-600"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {adminTotalPages > 1 && (
              <div className="flex items-center justify-between rounded-2xl border border-[#d8ead8] bg-white px-4 py-3 text-xs text-slate-600">
                <span>
                  Page {safeAdminPage} of {adminTotalPages} ({products.length} products)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeAdminPage <= 1}
                    onClick={() => setAdminPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safeAdminPage >= adminTotalPages}
                    onClick={() => setAdminPage((p) => Math.min(adminTotalPages, p + 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {activeTab === 'excel' && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#d8ead8] bg-white p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Import Excel Product Catalogue</h2>
              <p className="text-sm text-slate-600">
                Upload a <code>.xlsx</code> or <code>.xls</code> spreadsheet matching your product
                catalogue columns (<code>SKU</code>, <code>Product Name</code>, <code>Brand</code>,{' '}
                <code>Category</code>, <code>Avg Price (₦)</code>, <code>Stock Status</code>,{' '}
                <code>Image URLs</code>). Existing SKUs are updated without creating duplicates.
              </p>

              <form onSubmit={handleExcelImport} className="space-y-4">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setExcelFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border border-slate-300 p-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={!excelFile || importingExcel}
                  className="rounded-xl bg-[#2ecc71] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#25a85d] disabled:opacity-60"
                >
                  {importingExcel ? 'Importing to Supabase...' : 'Upload & Upsert Products'}
                </button>
              </form>

              {importSummary && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <p className="font-semibold">Import Complete</p>
                  <p className="mt-1">
                    Total Rows: {importSummary.totalRows} · Valid: {importSummary.validRows} ·
                    Created: {importSummary.created} · Updated: {importSummary.updated} · Skipped:{' '}
                    {importSummary.skipped}
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#d8ead8] bg-white p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Export Excel Product Catalogue</h2>
              <p className="text-sm text-slate-600">
                Download your live Supabase PostgreSQL catalogue as a clean <code>.xlsx</code>{' '}
                spreadsheet with all SKUs, slugs, pricing tiers, descriptions, stock status, and
                image URLs formatted for backup or re-import.
              </p>

              <button
                type="button"
                onClick={() => void handleExcelExport()}
                disabled={exportingExcel || !status?.database.connected}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {exportingExcel
                  ? 'Preparing Excel Export...'
                  : 'Download Catalogue (.xlsx)'}
              </button>

              {!status?.database.connected && (
                <p className="text-xs text-red-600">
                  Connect PostgreSQL via DATABASE_URL in .env to export live products.
                </p>
              )}
            </div>
          </section>
        )}

        {activeTab === 'images' && (
          <section className="rounded-2xl border border-[#d8ead8] bg-white p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Cloudinary Product Gallery</h2>
                <p className="text-sm text-slate-600">
                  Upload local images or ingest image URLs directly into Cloudinary for any product.
                </p>
              </div>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full max-w-sm rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku || p.slug})
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={handleImageUpload}
              className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-[#f7fbf7] p-4 sm:grid-cols-2"
            >
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                className="rounded-xl border border-slate-300 bg-white p-2 text-sm"
              />
              <input
                type="url"
                placeholder="Or paste remote image URL..."
                value={uploadImageUrl}
                onChange={(e) => setUploadImageUrl(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={uploadPrimary}
                  onChange={(e) => setUploadPrimary(e.target.checked)}
                />
                Set as primary thumbnail
              </label>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={uploadingImage || !selectedProductId}
                  className="rounded-xl bg-[#2ecc71] px-4 py-2 text-sm font-semibold text-white hover:bg-[#25a85d] disabled:opacity-60"
                >
                  {uploadingImage ? 'Uploading...' : 'Upload to Cloudinary'}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gallery.length === 0 ? (
                <p className="text-sm text-slate-500">No Cloudinary gallery records yet.</p>
              ) : (
                gallery.map((img) => (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="relative h-44 w-full bg-slate-100">
                      <Image
                        src={img.cloudinaryUrl}
                        alt={img.altText || 'Product gallery image'}
                        fill
                        unoptimized
                        className="object-contain p-2"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 p-3 text-xs">
                      <span className="font-semibold text-slate-700">
                        {img.isPrimary ? 'Primary Image' : img.source}
                      </span>
                      <div className="flex items-center gap-3">
                        {!img.isPrimary && (
                          <button
                            type="button"
                            onClick={() => void handleSetPrimaryImage(img.id)}
                            className="font-semibold text-[#25a85d] hover:underline"
                          >
                            Make Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteImage(img.id)}
                          className="font-semibold text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {activeTab === 'enrich' && (
          <section className="rounded-2xl border border-[#d8ead8] bg-white p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              SerpAPI + Cloudinary Automated Image Enrichment
            </h2>
            <p className="text-sm text-slate-600">
              Find product photography via SerpAPI and persist verified assets into Cloudinary and
              PostgreSQL.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                Batch limit:
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={enrichLimit}
                  onChange={(e) => setEnrichLimit(Number(e.target.value) || 5)}
                  className="w-20 rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </label>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={enrichForce}
                  onChange={(e) => setEnrichForce(e.target.checked)}
                />
                Overwrite existing images
              </label>

              <button
                type="button"
                onClick={() => void handleEnrich()}
                disabled={enriching}
                className="rounded-xl bg-[#2ecc71] px-5 py-2 text-sm font-semibold text-white hover:bg-[#25a85d] disabled:opacity-60"
              >
                {enriching ? 'Enriching...' : 'Run Batch Enrichment'}
              </button>
            </div>

            {enrichResults.length > 0 && (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {enrichResults.map((res) => (
                  <div
                    key={res.productId}
                    className="flex items-center justify-between px-4 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-800">{res.productName}</span>
                    <span className="text-xs text-slate-600">
                      {res.status}
                      {res.reason ? ` — ${res.reason}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

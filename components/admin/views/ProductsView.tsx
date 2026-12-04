'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  ImageIcon,
  Pencil,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  adminFetch,
  formatNaira,
  parseFirstImageUrl,
  type AdminProductRow,
  type AdminTab,
  type CategoryRow,
  type ProductImageRecord,
} from '../types';

interface ProductsViewProps {
  token: string;
  onUnauthorized: () => void;
  onNavigate: (tab: AdminTab) => void;
}

type StatusFilter = 'active' | 'in-stock' | 'out-of-stock' | 'archived' | 'all';

export function ProductsView({
  token,
  onUnauthorized,
  onNavigate,
}: ProductsViewProps) {
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 50;

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [missingImages, setMissingImages] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkWorking, setBulkWorking] = useState(false);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);

  // Edit / Replace Image drawer state
  const [editingProduct, setEditingProduct] = useState<AdminProductRow | null>(null);
  const [editGallery, setEditGallery] = useState<ProductImageRecord[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    sku: '',
    brand: '',
    category: '',
    subcategory: '',
    price: '0',
    minPrice: '0',
    maxPrice: '0',
    stockStatus: 'In Stock' as 'In Stock' | 'Out of Stock',
    shortDescription: '',
    isArchived: false,
  });
  const [replaceImageUrl, setReplaceImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProductRow | null>(null);
  const [deletingSingle, setDeletingSingle] = useState(false);

  // Debounce search input
  useEffect(() => {
    const id = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(id);
  }, [searchInput]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await adminFetch<{ categories: CategoryRow[] }>(
        '/api/admin/categories',
        token,
        {},
        onUnauthorized
      );
      setCategories(res.categories);
    } catch {
      // Categories list stays empty if unavailable
    }
  }, [token, onUnauthorized]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status,
        page: String(page),
        pageSize: String(pageSize),
      });
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      if (missingImages) params.set('missingImages', 'true');

      const res = await adminFetch<{
        products: AdminProductRow[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/api/admin/products?${params.toString()}`, token, {}, onUnauthorized);

      setProducts(res.products);
      setTotal(res.total);
      setTotalPages(res.totalPages || 1);
      setSelectedIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [token, onUnauthorized, status, page, search, category, missingImages]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => clearTimeout(id);
  }, [loadCategories]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadProducts();
    }, 0);
    return () => clearTimeout(id);
  }, [loadProducts]);

  async function openEditDrawer(product: AdminProductRow) {
    setEditingProduct(product);
    setEditForm({
      name: product.name || '',
      sku: product.sku || '',
      brand: product.brand || '',
      category: product.category || '',
      subcategory: product.subcategory || '',
      price: String(product.price ?? '0'),
      minPrice: String(product.minPrice ?? product.price ?? '0'),
      maxPrice: String(product.maxPrice ?? product.price ?? '0'),
      stockStatus: product.stockStatus === 'Out of Stock' ? 'Out of Stock' : 'In Stock',
      shortDescription: product.shortDescription || '',
      isArchived: Boolean(product.isArchived),
    });
    setReplaceImageUrl('');
    setEditGallery([]);
    setLoadingGallery(true);
    try {
      const res = await adminFetch<{ gallery: ProductImageRecord[] }>(
        `/api/admin/images/upload?productId=${encodeURIComponent(product.id)}`,
        token,
        {},
        onUnauthorized
      );
      setEditGallery(res.gallery || []);
    } catch {
      setEditGallery([]);
    } finally {
      setLoadingGallery(false);
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEdit(true);
    setError(null);
    setNotice(null);
    try {
      await adminFetch(
        `/api/admin/products/${editingProduct.id}`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: editForm.name,
            sku: editForm.sku,
            brand: editForm.brand,
            category: editForm.category,
            subcategory: editForm.subcategory,
            price: Number(editForm.price || 0),
            minPrice: Number(editForm.minPrice || 0),
            maxPrice: Number(editForm.maxPrice || 0),
            stockStatus: editForm.stockStatus,
            shortDescription: editForm.shortDescription,
            isArchived: editForm.isArchived,
          }),
        },
        onUnauthorized
      );
      setNotice(`Updated product "${editForm.name}".`);
      setEditingProduct(null);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleImageUpload(file: File | null, replacePrimary: boolean) {
    if (!editingProduct) return;
    if (!file && !replaceImageUrl.trim()) return;
    setUploadingImage(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('productId', editingProduct.id);
      formData.append('isPrimary', replacePrimary ? 'true' : 'false');
      if (file) {
        formData.append('file', file);
      } else {
        formData.append('imageUrl', replaceImageUrl.trim());
      }

      const qs = replacePrimary ? '?replacePrimary=true' : '';
      const res = await adminFetch<{
        image: ProductImageRecord;
        cleanupQueued?: number;
      }>(
        `/api/admin/images/upload${qs}`,
        token,
        { method: 'POST', body: formData },
        onUnauthorized
      );

      setReplaceImageUrl('');
      const refreshed = await adminFetch<{ gallery: ProductImageRecord[] }>(
        `/api/admin/images/upload?productId=${encodeURIComponent(editingProduct.id)}`,
        token,
        {},
        onUnauthorized
      );
      setEditGallery(refreshed.gallery || []);
      setNotice(
        replacePrimary
          ? `Replaced primary image${res.cleanupQueued ? ' (previous asset queued for cleanup)' : ''}.`
          : 'Added gallery image.'
      );
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSetPrimaryImage(imageId: string) {
    if (!editingProduct) return;
    try {
      const res = await adminFetch<{ gallery: ProductImageRecord[] }>(
        '/api/admin/images/upload',
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({ productId: editingProduct.id, imageId }),
        },
        onUnauthorized
      );
      setEditGallery(res.gallery || []);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set primary image.');
    }
  }

  async function handleDeleteImage(imageId: string) {
    if (!editingProduct) return;
    try {
      const res = await adminFetch<{
        gallery: ProductImageRecord[];
        queuedCleanupJobs: number;
      }>(
        `/api/admin/images/upload?productId=${encodeURIComponent(editingProduct.id)}&imageId=${encodeURIComponent(imageId)}`,
        token,
        { method: 'DELETE' },
        onUnauthorized
      );
      setEditGallery(res.gallery || []);
      setNotice(
        `Removed image (${res.queuedCleanupJobs} Cloudinary cleanup job queued).`
      );
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove image.');
    }
  }

  async function handleQuickArchive(product: AdminProductRow, archive: boolean) {
    setError(null);
    try {
      await adminFetch(
        `/api/admin/products/${product.id}`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({ isArchived: archive }),
        },
        onUnauthorized
      );
      setNotice(
        `${archive ? 'Archived' : 'Restored'} "${product.name}".`
      );
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update archive state.');
    }
  }

  async function handleConfirmSingleDelete() {
    if (!deleteTarget) return;
    setDeletingSingle(true);
    setError(null);
    try {
      const res = await adminFetch<{ deleted: boolean; queuedCleanupJobs: number }>(
        `/api/admin/products/${deleteTarget.id}?confirm=true`,
        token,
        { method: 'DELETE' },
        onUnauthorized
      );
      setNotice(
        `Permanently deleted "${deleteTarget.name}" (${res.queuedCleanupJobs} Cloudinary cleanup job(s) queued).`
      );
      if (editingProduct?.id === deleteTarget.id) {
        setEditingProduct(null);
      }
      setDeleteTarget(null);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setDeletingSingle(false);
    }
  }

  async function runBulkAction(
    action:
      | 'archive'
      | 'restore'
      | 'mark_in_stock'
      | 'mark_out_of_stock'
      | 'update_category'
      | 'delete',
    confirm = false
  ) {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    if (action === 'update_category' && !bulkCategory) {
      setError('Select a target category first.');
      return;
    }

    setBulkWorking(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{ affected: number; queuedCleanupJobs?: number }>(
        '/api/admin/products/bulk',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            productIds: ids,
            ...(action === 'update_category' ? { category: bulkCategory } : {}),
            ...(action === 'delete' ? { confirm } : {}),
          }),
        },
        onUnauthorized
      );
      setNotice(
        action === 'delete'
          ? `Deleted ${res.affected} product(s) (${res.queuedCleanupJobs ?? 0} cleanup job(s) queued).`
          : `Updated ${res.affected} product(s).`
      );
      setBulkDeleteConfirmOpen(false);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk action failed.');
    } finally {
      setBulkWorking(false);
    }
  }

  async function handleExportCatalog() {
    try {
      const res = await fetch('/api/admin/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) throw new Error('Export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `batterystore-catalogue-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export catalogue.');
    }
  }

  const allSelected =
    products.length > 0 && products.every((p) => selectedIds.has(p.id));

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const statusButtons: Array<{ key: StatusFilter; label: string }> = [
    { key: 'active', label: 'Active' },
    { key: 'in-stock', label: 'In Stock' },
    { key: 'out-of-stock', label: 'Out of Stock' },
    { key: 'archived', label: 'Archived' },
    { key: 'all', label: 'All' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">
            Product Catalogue
          </h2>
          <p className="text-sm text-slate-600 font-mono tabular-nums">
            {total.toLocaleString()} matching product{total === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportCatalog()}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] text-sm font-medium text-slate-700 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export .xlsx
          </button>
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] text-white text-sm font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Add via Excel Import
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="bg-[#E7F0E7] border border-[#D8EAD8] text-[#1B8247] text-sm rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-[#1B8247]">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter toolbar */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by product name, SKU, or brand…"
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D8EAD8] text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:border-[#25A85D]"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          aria-label="Filter by category"
          className="h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white text-sm text-slate-700 focus:outline-none focus:border-[#25A85D]"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.name}>
              {cat.name} ({cat.totalProductCount})
            </option>
          ))}
        </select>

        <div className="flex items-center border border-[#D8EAD8] rounded-lg overflow-hidden text-xs font-medium">
          {statusButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => {
                setPage(1);
                setStatus(btn.key);
              }}
              className={`h-9 px-3 transition-colors cursor-pointer ${
                status === btn.key
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-white text-slate-600 hover:bg-[#F7FBF7]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={missingImages}
            onChange={(e) => {
              setPage(1);
              setMissingImages(e.target.checked);
            }}
            className="rounded border-slate-300 accent-[#25A85D]"
          />
          Missing images only
        </label>
      </div>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="bg-[#1E293B] text-white rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-mono tabular-nums font-semibold">
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkWorking}
              onClick={() => void runBulkAction('mark_in_stock')}
              className="px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 cursor-pointer"
            >
              Mark In Stock
            </button>
            <button
              type="button"
              disabled={bulkWorking}
              onClick={() => void runBulkAction('mark_out_of_stock')}
              className="px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 cursor-pointer"
            >
              Mark Out of Stock
            </button>
            <div className="inline-flex items-center gap-1">
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                aria-label="Bulk target category"
                className="h-7 px-2 rounded bg-slate-800 border border-slate-600 text-white text-xs"
              >
                <option value="">Move to category…</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkWorking || !bulkCategory}
                onClick={() => void runBulkAction('update_category')}
                className="px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-40 cursor-pointer"
              >
                Apply
              </button>
            </div>
            {status === 'archived' ? (
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => void runBulkAction('restore')}
                className="px-2.5 py-1.5 rounded bg-[#25A85D] hover:bg-[#1B8247] cursor-pointer"
              >
                Restore
              </button>
            ) : (
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => void runBulkAction('archive')}
                className="px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-700 cursor-pointer"
              >
                Archive
              </button>
            )}
            <button
              type="button"
              disabled={bulkWorking}
              onClick={() => setBulkDeleteConfirmOpen(true)}
              className="px-2.5 py-1.5 rounded bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              Delete Permanently
            </button>
          </div>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E7F0E7] bg-[#F7FBF7] text-xs font-medium text-slate-500">
                <th className="py-2.5 px-3 w-9">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all products on page"
                    className="rounded border-slate-300 accent-[#25A85D]"
                  />
                </th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">SKU</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">Price</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0E7]">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="py-3 px-4">
                      <div className="h-4 bg-[#F7FBF7] rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-sm text-slate-500">
                    No products match the current filters.
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const thumb = parseFirstImageUrl(product.images);
                  return (
                    <tr key={product.id} className="hover:bg-[#F7FBF7] transition-colors">
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(product.id)}
                          onChange={() => toggleSelectOne(product.id)}
                          aria-label={`Select ${product.name}`}
                          className="rounded border-slate-300 accent-[#25A85D]"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt={product.name}
                              className="h-9 w-9 rounded object-cover border border-[#E7F0E7] shrink-0 bg-white"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded border border-dashed border-[#D8EAD8] flex items-center justify-center text-slate-400 shrink-0">
                              <ImageIcon className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#1E293B] truncate max-w-[300px]">
                              {product.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate max-w-[300px]">
                              {product.brand || 'Unbranded'} · {product.imageCount ?? 0} img
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {product.sku || '—'}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {product.category || 'Uncategorized'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-xs font-medium text-[#1E293B] whitespace-nowrap">
                        {formatNaira(product.price)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-xs">
                        {product.isArchived ? (
                          <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                            Archived
                          </span>
                        ) : product.stockStatus === 'In Stock' ? (
                          <span className="inline-flex items-center gap-1.5 text-[#1B8247] font-medium">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#25A85D]" />
                            In Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            Out of Stock
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void openEditDrawer(product)}
                            title="Edit product & images"
                            className="p-1.5 rounded hover:bg-[#E7F0E7] text-slate-600 hover:text-[#1E293B] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleQuickArchive(product, !product.isArchived)
                            }
                            title={product.isArchived ? 'Restore product' : 'Archive product'}
                            className="p-1.5 rounded hover:bg-[#E7F0E7] text-slate-600 hover:text-amber-700 cursor-pointer"
                          >
                            {product.isArchived ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            title="Permanently delete"
                            className="p-1.5 rounded hover:bg-red-50 text-slate-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-[#E7F0E7] flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Page {page} of {totalPages} · {total.toLocaleString()} total
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Product & Replace Image Drawer */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end">
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto border-l border-[#D8EAD8] flex flex-col">
            <div className="px-6 py-4 border-b border-[#E7F0E7] flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#1E293B] truncate">
                  Edit Product
                </h3>
                <p className="text-xs font-mono text-slate-500 truncate">
                  {editingProduct.sku || editingProduct.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded hover:bg-[#F7FBF7] text-slate-500 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      SKU
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.sku}
                      onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Brand
                    </label>
                    <input
                      type="text"
                      value={editForm.brand}
                      onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      list="admin-category-options"
                      required
                      value={editForm.category}
                      onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                    />
                    <datalist id="admin-category-options">
                      {categories.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Subcategory
                    </label>
                    <input
                      type="text"
                      value={editForm.subcategory}
                      onChange={(e) =>
                        setEditForm({ ...editForm, subcategory: e.target.value })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Price (₦)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={editForm.price}
                      onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Min Price (₦)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={editForm.minPrice}
                      onChange={(e) => setEditForm({ ...editForm, minPrice: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Max Price (₦)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={editForm.maxPrice}
                      onChange={(e) => setEditForm({ ...editForm, maxPrice: e.target.value })}
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Stock Status
                    </label>
                    <select
                      value={editForm.stockStatus}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          stockStatus: e.target.value as 'In Stock' | 'Out of Stock',
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white text-sm"
                    >
                      <option value="In Stock">In Stock</option>
                      <option value="Out of Stock">Out of Stock</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 pt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.isArchived}
                      onChange={(e) =>
                        setEditForm({ ...editForm, isArchived: e.target.checked })
                      }
                      className="accent-[#25A85D]"
                    />
                    Archived (hidden from storefront)
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Short Description / Specs
                  </label>
                  <textarea
                    rows={3}
                    value={editForm.shortDescription}
                    onChange={(e) =>
                      setEditForm({ ...editForm, shortDescription: e.target.value })
                    }
                    className="w-full p-3 rounded-lg border border-[#D8EAD8] text-sm"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(editingProduct)}
                    className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                  >
                    Delete permanently…
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="h-9 px-3.5 rounded-lg border border-[#D8EAD8] text-sm text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                    >
                      {savingEdit ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Product Images & Safe Replace */}
              <div className="pt-6 border-t border-[#E7F0E7] space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-[#1E293B]">
                    Product Images & Safe Replacement
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    New images are uploaded and linked first before the previous Cloudinary
                    asset is queued for deletion.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImage ? 'Uploading…' : 'Replace Primary File'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingImage}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        e.target.value = '';
                        if (file) void handleImageUpload(file, true);
                      }}
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] text-slate-700 text-xs font-medium cursor-pointer">
                    Add Gallery File
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingImage}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        e.target.value = '';
                        if (file) void handleImageUpload(file, false);
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={replaceImageUrl}
                    onChange={(e) => setReplaceImageUrl(e.target.value)}
                    placeholder="Or paste a public https:// image URL…"
                    className="flex-1 h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage || !replaceImageUrl.trim()}
                    onClick={() => void handleImageUpload(null, true)}
                    className="h-9 px-3 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] disabled:opacity-40 text-xs font-semibold text-[#1E293B] cursor-pointer"
                  >
                    Replace Primary
                  </button>
                </div>

                {loadingGallery ? (
                  <p className="text-xs text-slate-500">Loading image records…</p>
                ) : editGallery.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No Cloudinary image records in <span className="font-mono">products_image_table</span> for this product.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E7F0E7] border border-[#E7F0E7] rounded-lg">
                    {editGallery.map((img) => (
                      <div key={img.id} className="p-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.cloudinaryUrl}
                            alt={img.altText || editingProduct.name}
                            className="h-12 w-12 rounded object-cover border border-[#E7F0E7] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-mono text-slate-700 truncate">
                              {img.cloudinaryPublicId}
                            </p>
                            <p className="text-xs text-slate-500">
                              {img.isPrimary ? 'Primary image' : 'Gallery image'} ·{' '}
                              {img.source || 'cloudinary'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {!img.isPrimary && (
                            <button
                              type="button"
                              onClick={() => void handleSetPrimaryImage(img.id)}
                              title="Set as primary"
                              className="p-1.5 rounded hover:bg-[#E7F0E7] text-slate-500 hover:text-[#1B8247] cursor-pointer"
                            >
                              <Star className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteImage(img.id)}
                            title="Delete image and queue Cloudinary cleanup"
                            className="p-1.5 rounded hover:bg-red-50 text-slate-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Single Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D8EAD8] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#1E293B]">
              Permanently Delete Product?
            </h3>
            <p className="text-sm text-slate-600">
              This removes <strong className="text-[#1E293B]">{deleteTarget.name}</strong> (
              <span className="font-mono text-xs">{deleteTarget.sku || deleteTarget.id}</span>)
              from PostgreSQL and queues its {deleteTarget.imageCount ?? 0} associated
              Cloudinary image(s) for verified cleanup. Shared assets are automatically
              protected.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingSingle}
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-3.5 rounded-lg border border-[#D8EAD8] text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingSingle}
                onClick={() => void handleConfirmSingleDelete()}
                className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {deletingSingle ? 'Deleting…' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {bulkDeleteConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D8EAD8] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#1E293B]">
              Permanently Delete {selectedIds.size} Products?
            </h3>
            <p className="text-sm text-slate-600">
              This action cannot be undone. Associated Cloudinary images will be queued in the
              transactional cleanup outbox and verified before deletion.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => setBulkDeleteConfirmOpen(false)}
                className="h-9 px-3.5 rounded-lg border border-[#D8EAD8] text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => void runBulkAction('delete', true)}
                className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {bulkWorking ? 'Deleting…' : `Delete ${selectedIds.size} Products`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

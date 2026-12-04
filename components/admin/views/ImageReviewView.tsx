'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  ImageIcon,
  RefreshCw,
  Rocket,
  Upload,
  X,
} from 'lucide-react';
import {
  adminFetch,
  formatNaira,
  formatTimestamp,
  type AdminTab,
  type ImageReviewRow,
  type ImportBatchItemRow,
  type ImportBatchRow,
} from '../types';

interface ImageReviewViewProps {
  token: string;
  activeBatchId: string | null;
  onSelectBatch: (batchId: string | null) => void;
  onUnauthorized: () => void;
  onNavigate: (tab: AdminTab, batchId?: string) => void;
}

type ReviewFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'MANUAL_CORRECTION';

export function ImageReviewView({
  token,
  activeBatchId,
  onSelectBatch,
  onUnauthorized,
  onNavigate,
}: ImageReviewViewProps) {
  const [batches, setBatches] = useState<ImportBatchRow[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<ImportBatchRow | null>(null);
  const [items, setItems] = useState<ImportBatchItemRow[]>([]);
  const [reviews, setReviews] = useState<ImageReviewRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState<ReviewFilter>('ALL');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [replaceUrl, setReplaceUrl] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ batches: ImportBatchRow[] }>(
        '/api/admin/import/batches',
        token,
        {},
        onUnauthorized
      );
      const list = res.batches || [];
      setBatches(list);
      if (!activeBatchId && list.length > 0) {
        const preferred =
          list.find((b) => b.status === 'AWAITING_IMAGE_REVIEW') ||
          list.find((b) => b.status !== 'CANCELLED' && b.status !== 'PUBLISHED') ||
          list[0];
        onSelectBatch(preferred.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load import batches.');
    } finally {
      setLoading(false);
    }
  }, [token, activeBatchId, onSelectBatch, onUnauthorized]);

  const loadBatchDetail = useCallback(
    async (batchId: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await adminFetch<{
          batch: ImportBatchRow;
          items: ImportBatchItemRow[];
          reviews: ImageReviewRow[];
        }>(`/api/admin/import/batches/${batchId}`, token, {}, onUnauthorized);
        setSelectedBatch(res.batch);
        setItems(res.items || []);
        setReviews(res.reviews || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load review queue.');
      } finally {
        setLoading(false);
      }
    },
    [token, onUnauthorized]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      void loadBatches();
    }, 0);
    return () => clearTimeout(id);
  }, [loadBatches]);

  useEffect(() => {
    if (!activeBatchId) return;
    const id = setTimeout(() => {
      void loadBatchDetail(activeBatchId);
    }, 0);
    return () => clearTimeout(id);
  }, [activeBatchId, loadBatchDetail]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (item.validationStatus === 'INVALID') return false;
      if (item.validationStatus === 'CONFLICT' && item.conflictResolution === 'SKIP') return false;
      if (filter === 'ALL') return true;
      return item.reviewStatus === filter;
    });
  }, [items, filter]);

  const currentIndex = useMemo(() => {
    if (!filteredItems.length) return -1;
    const idx = filteredItems.findIndex((i) => i.id === selectedItemId);
    return idx >= 0 ? idx : 0;
  }, [filteredItems, selectedItemId]);

  const currentItem = currentIndex >= 0 ? filteredItems[currentIndex] : null;

  const currentItemReviews = useMemo(() => {
    if (!currentItem) return [];
    return reviews.filter((r) => r.batchItemId === currentItem.id);
  }, [reviews, currentItem]);

  useEffect(() => {
    const id = setTimeout(() => {
      setNote(currentItem?.reviewNote || '');
      setReplaceUrl('');
    }, 0);
    return () => clearTimeout(id);
  }, [currentItem?.id, currentItem?.reviewNote]);

  async function submitReviewAction(
    action: 'APPROVE' | 'REJECT' | 'MANUAL_CORRECTION' | 'RETRY_ENRICHMENT' | 'REPLACE',
    file?: File | null
  ) {
    if (!selectedBatch || !currentItem) return;
    setWorking(true);
    setError(null);
    setNotice(null);
    try {
      let body: BodyInit;
      if (action === 'REPLACE' && file) {
        const fd = new FormData();
        fd.append('action', 'REPLACE');
        fd.append('file', file);
        if (note.trim()) fd.append('note', note.trim());
        body = fd;
      } else {
        body = JSON.stringify({
          action,
          note: note.trim() || undefined,
          ...(action === 'REPLACE' ? { imageUrl: replaceUrl.trim() } : {}),
        });
      }

      await adminFetch(
        `/api/admin/import/batches/${selectedBatch.id}/items/${currentItem.id}/review`,
        token,
        { method: 'POST', body },
        onUnauthorized
      );

      setNotice(
        action === 'APPROVE'
          ? `Approved image for ${currentItem.sku}.`
          : action === 'REJECT'
            ? `Rejected image for ${currentItem.sku}.`
            : action === 'REPLACE'
              ? `Replaced candidate image for ${currentItem.sku}. Click Approve when satisfied.`
              : action === 'RETRY_ENRICHMENT'
                ? `Re-ran image search for ${currentItem.sku}.`
                : `Marked ${currentItem.sku} for manual correction.`
      );
      setReplaceUrl('');

      const nextId =
        (action === 'APPROVE' || action === 'REJECT') &&
        currentIndex + 1 < filteredItems.length
          ? filteredItems[currentIndex + 1].id
          : currentItem.id;

      await loadBatchDetail(selectedBatch.id);
      setSelectedItemId(nextId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review action failed.');
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header & Batch selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">
            Mandatory Image Review
          </h2>
          <p className="text-sm text-slate-600">
            Verify every staged product image side-by-side before publishing to the live
            storefront.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeBatchId || ''}
            onChange={(e) => {
              setSelectedItemId(null);
              onSelectBatch(e.target.value || null);
            }}
            aria-label="Select import batch to review"
            className="h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white text-sm text-[#1E293B]"
          >
            <option value="">Select import batch…</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batchCode} — {b.fileName} ({b.approvedRows}/{b.totalRows} approved)
              </option>
            ))}
          </select>

          {selectedBatch && (
            <button
              type="button"
              onClick={() => onNavigate('history', selectedBatch.id)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] text-white text-sm font-semibold cursor-pointer"
            >
              <Rocket className="h-4 w-4" />
              Go to Publish
            </button>
          )}
        </div>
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

      {!selectedBatch && !loading ? (
        <div className="bg-white border border-[#D8EAD8] rounded-xl py-16 px-4 text-center">
          <ImageIcon className="h-8 w-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm text-slate-600">No import batch available for image review yet.</p>
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className="mt-3 text-sm font-semibold text-[#1B8247] hover:underline cursor-pointer"
          >
            Upload an Excel workbook to start
          </button>
        </div>
      ) : (
        <>
          {/* Filter bar & stepper */}
          <div className="bg-white border border-[#D8EAD8] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center border border-[#D8EAD8] rounded-lg overflow-hidden text-xs font-medium">
              {(
                [
                  { k: 'ALL', l: 'All' },
                  { k: 'PENDING', l: 'Pending' },
                  { k: 'APPROVED', l: 'Approved' },
                  { k: 'REJECTED', l: 'Rejected' },
                  { k: 'MANUAL_CORRECTION', l: 'Manual' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => {
                    setFilter(tab.k);
                    setSelectedItemId(null);
                  }}
                  className={`h-8 px-3 cursor-pointer ${
                    filter === tab.k
                      ? 'bg-[#1E293B] text-white'
                      : 'bg-white text-slate-600 hover:bg-[#F7FBF7]'
                  }`}
                >
                  {tab.l}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                {filteredItems.length > 0
                  ? `Item ${currentIndex + 1} of ${filteredItems.length}`
                  : '0 items'}
              </span>
              <button
                type="button"
                disabled={currentIndex <= 0}
                onClick={() => setSelectedItemId(filteredItems[currentIndex - 1].id)}
                className="h-8 px-2.5 rounded border border-[#D8EAD8] hover:bg-[#F7FBF7] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={currentIndex < 0 || currentIndex >= filteredItems.length - 1}
                onClick={() => setSelectedItemId(filteredItems[currentIndex + 1].id)}
                className="h-8 px-2.5 rounded border border-[#D8EAD8] hover:bg-[#F7FBF7] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!currentItem ? (
            <div className="bg-white border border-[#D8EAD8] rounded-xl py-14 text-center text-sm text-slate-500">
              No staged items match the selected review filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Compact batch queue sidebar */}
              <div className="lg:col-span-4 bg-white border border-[#D8EAD8] rounded-xl overflow-hidden max-h-[640px] flex flex-col">
                <div className="px-4 py-2.5 border-b border-[#E7F0E7] bg-[#F7FBF7] text-xs font-medium text-slate-500">
                  Review Queue ({filteredItems.length})
                </div>
                <div className="divide-y divide-[#E7F0E7] overflow-y-auto flex-1">
                  {filteredItems.map((item) => {
                    const isSelected = item.id === currentItem.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedItemId(item.id)}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#E7F0E7]' : 'hover:bg-[#F7FBF7]'
                        }`}
                      >
                        {item.candidateImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.candidateImageUrl}
                            alt={item.name}
                            className="h-9 w-9 rounded object-cover border border-[#E7F0E7] shrink-0"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded border border-dashed border-[#D8EAD8] flex items-center justify-center text-slate-400 shrink-0">
                            <ImageIcon className="h-3.5 w-3.5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#1E293B] truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 truncate">
                            {item.sku} ·{' '}
                            <span
                              className={
                                item.reviewStatus === 'APPROVED'
                                  ? 'text-[#1B8247]'
                                  : item.reviewStatus === 'REJECTED'
                                    ? 'text-red-600'
                                    : item.reviewStatus === 'MANUAL_CORRECTION'
                                      ? 'text-amber-700'
                                      : 'text-slate-500'
                              }
                            >
                              {item.reviewStatus}
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active item side-by-side workspace */}
              <div className="lg:col-span-8 bg-white border border-[#D8EAD8] rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E7F0E7]">
                  <div>
                    <h3 className="text-base font-bold text-[#1E293B]">{currentItem.name}</h3>
                    <p className="text-xs text-slate-600 mt-0.5 font-mono">
                      SKU: {currentItem.sku} · {currentItem.brand || 'Unbranded'} ·{' '}
                      {currentItem.category} · {formatNaira(currentItem.price)}
                    </p>
                    {currentItem.shortDescription && (
                      <p className="text-xs text-slate-500 mt-1.5 max-w-2xl">
                        {currentItem.shortDescription}
                      </p>
                    )}
                  </div>
                  <div className="text-right text-xs font-mono tabular-nums">
                    <p className="font-semibold text-[#1E293B]">{currentItem.reviewStatus}</p>
                    <p className="text-slate-500">
                      {currentItem.confidenceScore
                        ? `Confidence ${(Number(currentItem.confidenceScore) * 100).toFixed(0)}%`
                        : currentItem.enrichmentStatus}
                    </p>
                  </div>
                </div>

                {/* Side-by-side Original vs Candidate Image */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Original Excel Image
                    </p>
                    <div className="aspect-square rounded-lg border border-[#E7F0E7] bg-[#F7FBF7] flex items-center justify-center overflow-hidden">
                      {currentItem.originalImageUrls?.[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={currentItem.originalImageUrls[0]}
                          alt={`${currentItem.name} original`}
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">None provided in Excel</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Candidate / Enriched Image
                      </p>
                      {currentItem.imageSource && (
                        <span className="text-[11px] font-mono text-slate-500">
                          {currentItem.imageSource}
                        </span>
                      )}
                    </div>
                    <div className="aspect-square rounded-lg border border-[#D8EAD8] bg-white flex items-center justify-center overflow-hidden">
                      {currentItem.candidateImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={currentItem.candidateImageUrl}
                          alt={`${currentItem.name} candidate`}
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <div className="text-center p-4">
                          <ImageIcon className="h-7 w-7 text-slate-300 mx-auto mb-1.5" />
                          <p className="text-xs text-slate-500">
                            {currentItem.enrichmentError || 'No candidate image yet'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Replace Image Controls */}
                <div className="pt-3 border-t border-[#E7F0E7] space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">Replace Candidate Image</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] text-xs font-semibold text-[#1E293B] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      Upload File
                      <input
                        type="file"
                        accept="image/*"
                        disabled={working}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          e.target.value = '';
                          if (file) void submitReviewAction('REPLACE', file);
                        }}
                      />
                    </label>
                    <input
                      type="url"
                      value={replaceUrl}
                      onChange={(e) => setReplaceUrl(e.target.value)}
                      placeholder="Or paste public https:// image URL…"
                      className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs"
                    />
                    <button
                      type="button"
                      disabled={working || !replaceUrl.trim()}
                      onClick={() => void submitReviewAction('REPLACE')}
                      className="h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      Use URL
                    </button>
                  </div>
                </div>

                {/* Reviewer Note & Primary Decision Buttons */}
                <div className="space-y-3 pt-3 border-t border-[#E7F0E7]">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional reviewer note (saved to review history)…"
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={
                        working ||
                        (!currentItem.candidateImageUrl &&
                          !currentItem.originalImageUrls?.[0])
                      }
                      onClick={() => void submitReviewAction('APPROVE')}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      Approve Image
                    </button>
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void submitReviewAction('REJECT')}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void submitReviewAction('RETRY_ENRICHMENT')}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] disabled:opacity-40 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${working ? 'animate-spin' : ''}`} />
                      Retry Enrichment
                    </button>
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => void submitReviewAction('MANUAL_CORRECTION')}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-xs font-medium text-amber-900 cursor-pointer"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      Manual Correction
                    </button>
                  </div>
                </div>

                {/* Item Review History Trail */}
                {currentItemReviews.length > 0 && (
                  <div className="pt-3 border-t border-[#E7F0E7] space-y-1.5">
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                      Review History
                    </p>
                    <div className="space-y-1 text-xs text-slate-600">
                      {currentItemReviews.slice(0, 5).map((rev) => (
                        <p key={rev.id} className="font-mono text-[11px]">
                          {formatTimestamp(rev.createdAt)} ·{' '}
                          <span className="font-semibold text-[#1E293B]">{rev.action}</span>
                          {rev.note ? ` — ${rev.note}` : ''}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

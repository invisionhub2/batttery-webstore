'use client';

import { useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  adminFetch,
  formatBytes,
  formatNaira,
  formatTimestamp,
  type AdminTab,
  type ImportBatchRow,
  type WorkbookPreviewResult,
} from '../types';

interface ImportProductsViewProps {
  token: string;
  onUnauthorized: () => void;
  onNavigate: (tab: AdminTab, batchId?: string) => void;
}

export function ImportProductsView({
  token,
  onUnauthorized,
  onNavigate,
}: ImportProductsViewProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [validating, setValidating] = useState(false);
  const [staging, setStaging] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [preview, setPreview] = useState<WorkbookPreviewResult | null>(null);
  const [resolutionsByRow, setResolutionsByRow] = useState<
    Record<number, 'PENDING' | 'SKIP' | 'UPDATE'>
  >({});
  const [rowFilter, setRowFilter] = useState<'ALL' | 'VALID' | 'CONFLICT' | 'INVALID'>('ALL');
  const [notes, setNotes] = useState('');

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/import/template', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) throw new Error('Could not generate Excel template.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'batterystore-product-import-template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download template.');
    } finally {
      setDownloadingTemplate(false);
    }
  }

  function handleFilePicked(file: File | null) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setError('Unsupported file format. Please upload an .xlsx Excel workbook.');
      return;
    }
    setError(null);
    setSelectedFile(file);
    setPreview(null);
    setResolutionsByRow({});
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleFilePicked(file);
  }

  async function handleValidatePreview() {
    if (!selectedFile) return;
    setValidating(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await adminFetch<{ preview: WorkbookPreviewResult }>(
        '/api/admin/import/preview',
        token,
        { method: 'POST', body: formData },
        onUnauthorized
      );
      setPreview(res.preview);
      const initialResolutions: Record<number, 'PENDING' | 'SKIP' | 'UPDATE'> = {};
      for (const row of res.preview.rows) {
        if (row.validationStatus === 'CONFLICT') {
          initialResolutions[row.rowNumber] = row.conflictResolution || 'PENDING';
        }
      }
      setResolutionsByRow(initialResolutions);
      setRowFilter('ALL');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Validation failed.');
    } finally {
      setValidating(false);
    }
  }

  function setAllConflicts(resolution: 'SKIP' | 'UPDATE') {
    if (!preview) return;
    const next: Record<number, 'PENDING' | 'SKIP' | 'UPDATE'> = {};
    for (const row of preview.rows) {
      if (row.validationStatus === 'CONFLICT') {
        next[row.rowNumber] = resolution;
      }
    }
    setResolutionsByRow(next);
  }

  async function handleCreateStagedBatch() {
    if (!selectedFile || !preview) return;
    setStaging(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('resolutionsByRow', JSON.stringify(resolutionsByRow));
      if (notes.trim()) formData.append('notes', notes.trim());

      const res = await adminFetch<{ batch: ImportBatchRow }>(
        '/api/admin/import/batches',
        token,
        { method: 'POST', body: formData },
        onUnauthorized
      );

      onNavigate('history', res.batch.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create staged batch.');
    } finally {
      setStaging(false);
    }
  }

  const visibleRows = (preview?.rows ?? []).filter((r) =>
    rowFilter === 'ALL' ? true : r.validationStatus === rowFilter
  );

  const activeStep = preview ? 3 : selectedFile ? 2 : 1;

  return (
    <div className="space-y-6">
      {/* Header & Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">
            Excel-First Product Import
          </h2>
          <p className="text-sm text-slate-600">
            Uploaded rows are validated and staged in an isolated batch—nothing touches the
            live storefront until images are reviewed and publication is confirmed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleDownloadTemplate()}
          disabled={downloadingTemplate}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] text-sm font-semibold text-[#1E293B] cursor-pointer"
        >
          <Download className="h-4 w-4 text-[#25A85D]" />
          {downloadingTemplate ? 'Generating…' : 'Download Official Template (.xlsx)'}
        </button>
      </div>

      {/* Linear 3-step indicator */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl px-5 py-3 flex flex-wrap items-center gap-4 text-xs">
        {[
          { num: 1, label: 'Official Template' },
          { num: 2, label: 'Upload & Validate' },
          { num: 3, label: 'Resolve Conflicts & Stage Batch' },
        ].map((step, idx) => (
          <div key={step.num} className="inline-flex items-center gap-2">
            <span
              className={`h-5 w-5 rounded-full inline-flex items-center justify-center font-mono font-bold ${
                activeStep >= step.num
                  ? 'bg-[#25A85D] text-white'
                  : 'bg-[#E7F0E7] text-slate-500'
              }`}
            >
              {step.num}
            </span>
            <span
              className={
                activeStep >= step.num
                  ? 'font-semibold text-[#1E293B]'
                  : 'text-slate-500'
              }
            >
              {step.label}
            </span>
            {idx < 2 && <span className="text-slate-300 ml-2">→</span>}
          </div>
        ))}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`bg-white border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          dragging ? 'border-[#25A85D] bg-[#F7FBF7]' : 'border-[#D8EAD8]'
        }`}
      >
        <FileSpreadsheet className="h-9 w-9 text-[#25A85D] mx-auto mb-3" />
        {selectedFile ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#1E293B]">{selectedFile.name}</p>
            <p className="text-xs font-mono text-slate-500">
              {formatBytes(selectedFile.size)} · Ready for validation
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={validating}
                onClick={() => void handleValidatePreview()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                {validating ? 'Validating rows…' : 'Validate & Preview'}
              </button>
              <label className="inline-flex items-center h-9 px-3 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] text-sm text-slate-700 cursor-pointer">
                Choose another file
                <input
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  onChange={(e) => {
                    handleFilePicked(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#1E293B]">
              Drop your <span className="font-mono">.xlsx</span> workbook here, or browse
            </p>
            <p className="text-xs text-slate-500">
              Maximum file size 10 MB · Up to 2,000 product rows per batch · Includes Products,
              Field Guide, and Valid Categories sheets in the official template.
            </p>
            <div className="pt-2">
              <label className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer">
                <Upload className="h-4 w-4" />
                Select .xlsx File
                <input
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  onChange={(e) => {
                    handleFilePicked(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Validation Preview Results */}
      {preview && (
        <div className="space-y-4">
          {preview.duplicateBatchMatch && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-3 text-sm text-amber-800">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Duplicate workbook detected</p>
                <p className="text-xs mt-0.5">
                  An identical file hash was previously uploaded as batch{' '}
                  <span className="font-mono font-semibold">
                    {preview.duplicateBatchMatch.batchCode}
                  </span>{' '}
                  ({preview.duplicateBatchMatch.status}) on{' '}
                  {formatTimestamp(preview.duplicateBatchMatch.createdAt)}. You can still
                  proceed if you intend to re-stage it.
                </p>
              </div>
            </div>
          )}

          {/* Summary KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#D8EAD8] rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider">Total Rows</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#1E293B]">
                {preview.summary.totalRows}
              </p>
            </div>
            <div className="bg-white border border-[#D8EAD8] rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider">Valid New</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#1B8247]">
                {preview.summary.validRows}
              </p>
            </div>
            <div className="bg-white border border-[#D8EAD8] rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider">SKU Conflicts</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
                {preview.summary.conflictRows}
              </p>
            </div>
            <div className="bg-white border border-[#D8EAD8] rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider">Invalid Rows</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-red-700">
                {preview.summary.invalidRows}
              </p>
            </div>
          </div>

          {/* Conflict quick resolution & filter bar */}
          <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7F0E7] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 border border-[#D8EAD8] rounded-lg overflow-hidden text-xs font-medium">
                {(['ALL', 'VALID', 'CONFLICT', 'INVALID'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRowFilter(key)}
                    className={`h-8 px-3 cursor-pointer ${
                      rowFilter === key
                        ? 'bg-[#1E293B] text-white'
                        : 'bg-white text-slate-600 hover:bg-[#F7FBF7]'
                    }`}
                  >
                    {key === 'ALL'
                      ? `All (${preview.summary.totalRows})`
                      : key === 'VALID'
                        ? `Valid (${preview.summary.validRows})`
                        : key === 'CONFLICT'
                          ? `Conflicts (${preview.summary.conflictRows})`
                          : `Invalid (${preview.summary.invalidRows})`}
                  </button>
                ))}
              </div>

              {preview.summary.conflictRows > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">All conflicts:</span>
                  <button
                    type="button"
                    onClick={() => setAllConflicts('SKIP')}
                    className="h-7 px-2.5 rounded border border-[#D8EAD8] hover:bg-[#F7FBF7] font-medium text-slate-700 cursor-pointer"
                  >
                    Set to Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllConflicts('UPDATE')}
                    className="h-7 px-2.5 rounded border border-[#D8EAD8] hover:bg-[#F7FBF7] font-medium text-[#1B8247] cursor-pointer"
                  >
                    Set to Update
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#F7FBF7] border-b border-[#E7F0E7] text-slate-500 font-medium">
                  <tr>
                    <th className="py-2 px-3">Row</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3">Product Name</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 text-right">Price</th>
                    <th className="py-2 px-3">Resolution / Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7F0E7]">
                  {visibleRows.map((row) => (
                    <tr key={row.rowNumber} className="hover:bg-[#F7FBF7]">
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                        {row.rowNumber}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap font-medium">
                        {row.validationStatus === 'VALID' ? (
                          <span className="text-[#1B8247]">Valid</span>
                        ) : row.validationStatus === 'CONFLICT' ? (
                          <span className="text-amber-700">Conflict</span>
                        ) : (
                          <span className="text-red-700">Invalid</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {row.sku || '—'}
                      </td>
                      <td className="py-2 px-3 text-[#1E293B] max-w-[220px] truncate">
                        {row.name || '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                        {row.category || '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatNaira(row.price)}
                      </td>
                      <td className="py-2 px-3">
                        {row.validationStatus === 'CONFLICT' ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={resolutionsByRow[row.rowNumber] || 'PENDING'}
                              onChange={(e) =>
                                setResolutionsByRow((prev) => ({
                                  ...prev,
                                  [row.rowNumber]: e.target.value as
                                    | 'PENDING'
                                    | 'SKIP'
                                    | 'UPDATE',
                                }))
                              }
                              aria-label={`Conflict resolution for row ${row.rowNumber}`}
                              className="h-7 px-2 rounded border border-amber-300 bg-amber-50 text-xs text-amber-900"
                            >
                              <option value="PENDING">Decide later</option>
                              <option value="SKIP">Skip existing</option>
                              <option value="UPDATE">Update existing</option>
                            </select>
                            <span className="text-slate-500 truncate max-w-[200px]">
                              Matches: {row.existingProductName || row.conflictType}
                            </span>
                          </div>
                        ) : row.validationErrors.length > 0 ? (
                          <p className="text-red-700">{row.validationErrors.join(' · ')}</p>
                        ) : row.warnings.length > 0 ? (
                          <p className="text-amber-700">{row.warnings.join(' · ')}</p>
                        ) : (
                          <span className="text-slate-400">Ready to stage</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Stage Batch Action Footer */}
          <div className="bg-white border border-[#D8EAD8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Batch Notes (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. April supplier delivery — 40 new inverter batteries"
                className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
              />
            </div>
            <div className="flex items-center gap-3 pt-4 sm:pt-0">
              <p className="text-xs text-slate-500 max-w-[220px]">
                Invalid rows can also be edited inline inside the staged batch before
                enrichment.
              </p>
              <button
                type="button"
                disabled={staging}
                onClick={() => void handleCreateStagedBatch()}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                {staging ? 'Creating batch…' : 'Create Staged Batch'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

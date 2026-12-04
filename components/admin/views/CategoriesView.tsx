'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { adminFetch, type CategoryRow } from '../types';

interface CategoriesViewProps {
  token: string;
  onUnauthorized: () => void;
}

export function CategoriesView({ token, onUnauthorized }: CategoriesViewProps) {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newSortOrder, setNewSortOrder] = useState('0');
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    sortOrder: '0',
    isActive: true,
    cascadeRename: true,
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ categories: CategoryRow[] }>(
        '/api/admin/categories',
        token,
        {},
        onUnauthorized
      );
      setCategories(res.categories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => clearTimeout(id);
  }, [loadCategories]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      await adminFetch(
        '/api/admin/categories',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            name: newName.trim(),
            description: newDescription.trim(),
            sortOrder: Number(newSortOrder || 0),
          }),
        },
        onUnauthorized
      );
      setNewName('');
      setNewDescription('');
      setNewSortOrder('0');
      setNotice('Category created.');
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create category.');
    } finally {
      setCreating(false);
    }
  }

  function openEdit(cat: CategoryRow) {
    setEditing(cat);
    setEditForm({
      name: cat.name,
      description: cat.description || '',
      sortOrder: String(cat.sortOrder),
      isActive: cat.isActive,
      cascadeRename: true,
    });
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setError(null);
    setNotice(null);
    try {
      await adminFetch(
        '/api/admin/categories',
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({
            id: editing.id,
            name: editForm.name.trim(),
            description: editForm.description.trim(),
            sortOrder: Number(editForm.sortOrder || 0),
            isActive: editForm.isActive,
            cascadeRename: editForm.cascadeRename,
          }),
        },
        onUnauthorized
      );
      setEditing(null);
      setNotice('Category updated.');
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(cat: CategoryRow) {
    setError(null);
    setNotice(null);
    try {
      await adminFetch(
        `/api/admin/categories?id=${encodeURIComponent(cat.id)}`,
        token,
        { method: 'DELETE' },
        onUnauthorized
      );
      setNotice(`Deleted empty category "${cat.name}".`);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete category.');
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">
          Category Management
        </h2>
        <p className="text-sm text-slate-600">
          Managed categories used in storefront filters and the official Excel import template.
        </p>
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

      {/* Inline Create Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#D8EAD8] rounded-xl p-4 flex flex-wrap items-end gap-3"
      >
        <div className="flex-1 min-w-[180px]">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            New Category Name
          </label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Solar Panels"
            className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
          />
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Description (optional)
          </label>
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Short category summary"
            className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
          />
        </div>
        <div className="w-24">
          <label className="block text-xs font-medium text-slate-700 mb-1">Order</label>
          <input
            type="number"
            min="0"
            max="999"
            value={newSortOrder}
            onChange={(e) => setNewSortOrder(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm font-mono tabular-nums"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {creating ? 'Adding…' : 'Add Category'}
        </button>
      </form>

      {/* Categories Table */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E7F0E7] bg-[#F7FBF7] text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4 w-16">Order</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Slug</th>
                <th className="py-2.5 px-4 text-right">Active</th>
                <th className="py-2.5 px-4 text-right">Archived</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4">State</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7F0E7]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    Loading categories…
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No categories defined yet.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#F7FBF7]">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500">
                      {cat.sortOrder}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-[#1E293B]">{cat.name}</p>
                      {cat.description && (
                        <p className="text-xs text-slate-500">{cat.description}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                      {cat.slug}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#1B8247]">
                      {cat.activeProductCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                      {cat.archivedProductCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#1E293B]">
                      {cat.totalProductCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      {cat.isActive ? (
                        <span className="text-[#1B8247] font-medium">Active</span>
                      ) : (
                        <span className="text-slate-500">Inactive</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          title="Edit category"
                          className="p-1.5 rounded hover:bg-[#E7F0E7] text-slate-600 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={cat.totalProductCount > 0}
                          onClick={() => void handleDelete(cat)}
                          title={
                            cat.totalProductCount > 0
                              ? 'Reassign products before deleting'
                              : 'Delete empty category'
                          }
                          className="p-1.5 rounded hover:bg-red-50 text-slate-500 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D8EAD8] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1E293B]">Edit Category</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sort Order
                </label>
                <input
                  type="number"
                  min="0"
                  max="999"
                  value={editForm.sortOrder}
                  onChange={(e) => setEditForm({ ...editForm, sortOrder: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-sm font-mono"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.cascadeRename}
                  onChange={(e) =>
                    setEditForm({ ...editForm, cascadeRename: e.target.checked })
                  }
                  className="accent-[#25A85D]"
                />
                Cascade rename to existing products ({editing.totalProductCount})
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.isActive}
                  onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                  className="accent-[#25A85D]"
                />
                Active category
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 px-3.5 rounded-lg border border-[#D8EAD8] text-sm text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {savingEdit ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

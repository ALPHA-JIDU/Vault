import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Edit2, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../../components/DataTable';
import {
  DetailRow,
  FieldWrapper,
  inputBaseClass,
  SecretInput,
  textareaBaseClass,
} from '../../components/FormPrimitives';
import { RecordModal } from '../../components/RecordModal';
import { SearchBar } from '../../components/SearchBar';
import type { SecretCodeCategory, SecretCodeRecord } from '../../lib/types';
import { copyTextToClipboard, formatDate, generateId, maskSecret } from '../../lib/utils';

interface SecretCodesPageProps {
  records: SecretCodeRecord[];
  onCreate: (record: SecretCodeRecord, label: string) => void;
  onUpdate: (record: SecretCodeRecord, label: string) => void;
  onDelete: (id: string, label: string) => void;
  onLogCopy: (label: string) => void;
  onNotify: (type: 'success' | 'info' | 'error', title: string, description?: string) => void;
  openCreateTrigger?: number;
}

const CODE_CATEGORIES: SecretCodeCategory[] = [
  '2FA Backup',
  'Recovery Key',
  'PIN',
  'Access Token',
  'License Key',
  'Safe Combination',
];

interface SecretCodeFormState {
  title: string;
  value: string;
  category: SecretCodeCategory;
  service: string;
  description: string;
  notes: string;
}

const EMPTY_FORM: SecretCodeFormState = {
  title: '',
  value: '',
  category: '2FA Backup',
  service: '',
  description: '',
  notes: '',
};

export function SecretCodesPage({
  records,
  onCreate,
  onUpdate,
  onDelete,
  onLogCopy,
  onNotify,
  openCreateTrigger,
}: SecretCodesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [revealAll, setRevealAll] = useState(false);

  const [viewingRecord, setViewingRecord] = useState<SecretCodeRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<SecretCodeRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<SecretCodeFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof SecretCodeFormState, string>>>({});
  const [deletingRecord, setDeletingRecord] = useState<SecretCodeRecord | null>(null);

  const openCreateModal = () => {
    setEditingRecord(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setIsFormOpen(true);
  };

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      openCreateModal();
    }
  }, [openCreateTrigger]);

  const openEditModal = (record: SecretCodeRecord) => {
    setEditingRecord(record);
    setForm({
      title: record.title,
      value: record.value,
      category: record.category,
      service: record.service,
      description: record.description,
      notes: record.notes,
    });
    setErrors({});
    setViewingRecord(null);
    setIsFormOpen(true);
  };

  const isRevealed = (id: string) => revealAll || Boolean(revealedIds[id]);
  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (value: string, title: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok) {
      onLogCopy(`${title} (Secret Code)`);
      onNotify('success', 'Secret code copied', `${title} copied to clipboard.`);
    } else {
      onNotify('error', 'Clipboard unavailable', 'Could not copy code.');
    }
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof SecretCodeFormState, string>> = {};
    if (!form.title.trim()) nextErrors.title = 'Code title is required.';
    if (!form.value.trim()) nextErrors.value = 'Code value is required.';
    if (!form.service.trim()) nextErrors.service = 'Service or location is required.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const now = new Date().toISOString();
    if (editingRecord) {
      const updated: SecretCodeRecord = {
        ...editingRecord,
        title: form.title.trim(),
        value: form.value.trim(),
        category: form.category,
        service: form.service.trim(),
        description: form.description.trim(),
        notes: form.notes.trim(),
        updatedAt: now,
      };
      onUpdate(updated, updated.title);
      onNotify('success', 'Secret code updated', `${updated.title} saved.`);
    } else {
      const created: SecretCodeRecord = {
        id: generateId('code'),
        title: form.title.trim(),
        value: form.value.trim(),
        category: form.category,
        service: form.service.trim(),
        description: form.description.trim(),
        notes: form.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onCreate(created, created.title);
      onNotify('success', 'Secret code added', `${created.title} stored.`);
    }
    setIsFormOpen(false);
  };

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return records
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (!query) return true;
        return [
          item.title,
          item.value,
          item.category,
          item.service,
          item.description,
          item.notes,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        if (sortBy === 'title-asc') return a.title.localeCompare(b.title);
        if (sortBy === 'service-asc') return a.service.localeCompare(b.service);
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [records, searchQuery, categoryFilter, sortBy]);

  const columns: DataTableColumn<SecretCodeRecord>[] = [
    {
      key: 'title',
      header: 'Title & Service',
      render: (item) => (
        <div className="min-w-[190px]">
          <button
            type="button"
            onClick={() => setViewingRecord(item)}
            className="font-medium text-zinc-900 hover:underline text-left dark:text-zinc-100"
          >
            {item.title}
          </button>
          <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {item.category} · {item.service}
          </div>
        </div>
      ),
    },
    {
      key: 'value',
      header: 'Code Value',
      render: (item) => {
        const revealed = isRevealed(item.id);
        return (
          <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
            <span className="text-zinc-900 dark:text-zinc-100">
              {revealed ? item.value : maskSecret(item.value, 4)}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(item.value, item.title)}
              aria-label={`Copy ${item.title}`}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      },
    },
    {
      key: 'description',
      header: 'Description',
      render: (item) => (
        <span className="line-clamp-1 max-w-xs text-xs text-zinc-600 dark:text-zinc-400">
          {item.description || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => {
        const revealed = isRevealed(item.id);
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => toggleReveal(item.id)}
              aria-label={revealed ? 'Hide secret code' : 'Show secret code'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setViewingRecord(item)}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              View
            </button>
            <button
              type="button"
              onClick={() => openEditModal(item)}
              aria-label={`Edit ${item.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Edit2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeletingRecord(item)}
              aria-label={`Delete ${item.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Fictional 2FA backup codes, recovery keys, PINs, and licenses.{' '}
          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-200">
            {records.length}
          </span>{' '}
          {records.length === 1 ? 'code' : 'codes'} stored.
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          <span>Add Secret Code</span>
        </button>
      </div>

      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search title, service, code value, description..."
        filterLabel="Category"
        filterValue={categoryFilter}
        onFilterChange={setCategoryFilter}
        filterOptions={[
          { label: 'All Categories', value: 'all' },
          ...CODE_CATEGORIES.map((c) => ({ label: c, value: c })),
        ]}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { label: 'Recently Updated', value: 'newest' },
          { label: 'Title (A–Z)', value: 'title-asc' },
          { label: 'Service (A–Z)', value: 'service-asc' },
        ]}
        rightSlot={
          <button
            type="button"
            onClick={() => setRevealAll((prev) => !prev)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {revealAll ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{revealAll ? 'Hide All' : 'Reveal All'}</span>
          </button>
        }
      />

      <DataTable
        items={filteredRecords}
        columns={columns}
        hasActiveFilters={Boolean(searchQuery) || categoryFilter !== 'all'}
        onResetFilters={() => {
          setSearchQuery('');
          setCategoryFilter('all');
        }}
        emptyTitle="No secret codes stored"
        emptyDescription="Save fictional backup codes, recovery keys, PINs, or license keys here."
        emptyActionLabel="Add Secret Code"
        onEmptyAction={openCreateModal}
        renderMobileCard={(item) => {
          const revealed = isRevealed(item.id);
          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setViewingRecord(item)}
                    className="font-display text-base font-semibold text-zinc-900 hover:underline text-left dark:text-zinc-100"
                  >
                    {item.title}
                  </button>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {item.category} · {item.service}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleReveal(item.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                >
                  {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="border-y border-zinc-100 py-2 font-mono text-xs dark:border-zinc-800">
                {revealed ? item.value : maskSecret(item.value, 4)}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(item.value, item.title)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Code</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="h-9 rounded-lg px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingRecord(item)}
                    className="h-9 rounded-lg px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        }}
      />

      <RecordModal
        isOpen={Boolean(viewingRecord)}
        onClose={() => setViewingRecord(null)}
        title={viewingRecord?.title ?? 'Secret Code'}
        subtitle={
          viewingRecord
            ? `${viewingRecord.category} · Updated ${formatDate(viewingRecord.updatedAt)}`
            : undefined
        }
        footer={
          viewingRecord && (
            <>
              <button
                type="button"
                onClick={() => {
                  const target = viewingRecord;
                  setViewingRecord(null);
                  setDeletingRecord(target);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 px-4 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={() => openEditModal(viewingRecord)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Edit2 className="h-4 w-4" />
                <span>Edit Code</span>
              </button>
            </>
          )
        }
      >
        {viewingRecord && (
          <div>
            <DetailRow label="Title" value={viewingRecord.title} />
            <DetailRow label="Category" value={viewingRecord.category} />
            <DetailRow label="Service" value={viewingRecord.service} />
            <DetailRow
              label="Code Value"
              mono
              value={
                isRevealed(viewingRecord.id)
                  ? viewingRecord.value
                  : maskSecret(viewingRecord.value, 4)
              }
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => toggleReveal(viewingRecord.id)}
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    {isRevealed(viewingRecord.id) ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(viewingRecord.value, viewingRecord.title)}
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                </>
              }
            />
            <DetailRow label="Description" value={viewingRecord.description} />
            <div className="pt-3">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Notes
              </span>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                {viewingRecord.notes || 'No notes recorded.'}
              </p>
            </div>
          </div>
        )}
      </RecordModal>

      <RecordModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingRecord ? 'Edit Secret Code' : 'Add Secret Code'}
        subtitle="Store fictional backup codes and recovery strings only."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="secret-code-form"
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {editingRecord ? 'Save Changes' : 'Save Code'}
            </button>
          </>
        }
      >
        <form id="secret-code-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper label="Title" htmlFor="codeTitle" required error={errors.title}>
              <input
                id="codeTitle"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Primary Email 2FA Backup"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Category" htmlFor="codeCategory">
              <select
                id="codeCategory"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as SecretCodeCategory })
                }
                className={inputBaseClass}
              >
                {CODE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FieldWrapper>

            <FieldWrapper label="Service / System" htmlFor="codeService" required error={errors.service}>
              <input
                id="codeService"
                type="text"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                placeholder="Example Mail"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Secret Value" htmlFor="codeValue" required error={errors.value}>
              <SecretInput
                id="codeValue"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder="DEMO-CODE-98765"
              />
            </FieldWrapper>
          </div>

          <FieldWrapper label="Description" htmlFor="codeDescription">
            <input
              id="codeDescription"
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Single-use fictional emergency code"
              className={inputBaseClass}
            />
          </FieldWrapper>

          <FieldWrapper label="Notes" htmlFor="codeNotes">
            <textarea
              id="codeNotes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional usage or rotation notes..."
              className={textareaBaseClass}
            />
          </FieldWrapper>
        </form>
      </RecordModal>

      <ConfirmDialog
        isOpen={Boolean(deletingRecord)}
        onClose={() => setDeletingRecord(null)}
        onConfirm={() => {
          if (deletingRecord) {
            onDelete(deletingRecord.id, deletingRecord.title);
            onNotify('info', 'Secret code deleted', `${deletingRecord.title} removed.`);
          }
        }}
        title="Delete secret code?"
        description={`This will permanently remove "${deletingRecord?.title}" from LocalStorage.`}
        confirmLabel="Delete Code"
      />
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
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
import type { PasswordCategory, PasswordRecord } from '../../lib/types';
import {
  copyTextToClipboard,
  formatDate,
  generateDemoPassword,
  generateId,
  isValidEmail,
  isValidUrlInput,
  maskPassword,
  sanitizeExternalUrl,
} from '../../lib/utils';

interface PasswordsPageProps {
  records: PasswordRecord[];
  onCreate: (record: PasswordRecord, label: string) => void;
  onUpdate: (record: PasswordRecord, label: string) => void;
  onDelete: (id: string, label: string) => void;
  onLogCopy: (label: string) => void;
  onNotify: (type: 'success' | 'info' | 'error', title: string, description?: string) => void;
  openCreateTrigger?: number;
}

const PASSWORD_CATEGORIES: PasswordCategory[] = [
  'Finance',
  'Work',
  'Shopping',
  'Developer',
  'Entertainment',
  'Utilities',
  'Other',
];

interface PasswordFormState {
  website: string;
  url: string;
  username: string;
  email: string;
  password: string;
  category: PasswordCategory;
  notes: string;
}

const EMPTY_FORM: PasswordFormState = {
  website: '',
  url: '',
  username: '',
  email: '',
  password: '',
  category: 'Work',
  notes: '',
};

export function PasswordsPage({
  records,
  onCreate,
  onUpdate,
  onDelete,
  onLogCopy,
  onNotify,
  openCreateTrigger,
}: PasswordsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [revealAll, setRevealAll] = useState(false);

  const [viewingRecord, setViewingRecord] = useState<PasswordRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<PasswordRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<PasswordFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof PasswordFormState, string>>>({});
  const [deletingRecord, setDeletingRecord] = useState<PasswordRecord | null>(null);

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

  const openEditModal = (record: PasswordRecord) => {
    setEditingRecord(record);
    setForm({
      website: record.website,
      url: record.url,
      username: record.username,
      email: record.email,
      password: record.password,
      category: record.category,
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

  const handleCopy = async (value: string, fieldName: string, site: string) => {
    if (!value) {
      onNotify('info', 'Nothing to copy', `${fieldName} is blank.`);
      return;
    }
    const ok = await copyTextToClipboard(value);
    if (ok) {
      onLogCopy(`${site} (${fieldName})`);
      onNotify('success', `${fieldName} copied`, `${site} credential copied to clipboard.`);
    } else {
      onNotify('error', 'Clipboard unavailable', 'Could not copy credential.');
    }
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof PasswordFormState, string>> = {};
    if (!form.website.trim()) nextErrors.website = 'Website name is required.';
    if (!form.url.trim()) {
      nextErrors.url = 'Website URL is required.';
    } else if (!isValidUrlInput(form.url)) {
      nextErrors.url = 'Enter a valid http:// or https:// URL.';
    }
    if (!form.username.trim() && !form.email.trim()) {
      nextErrors.username = 'Provide at least a username or email.';
    }
    if (form.email.trim() && !isValidEmail(form.email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.password.trim()) {
      nextErrors.password = 'Password is required.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const now = new Date().toISOString();
    const normalizedUrl = sanitizeExternalUrl(form.url) ?? form.url.trim();

    if (editingRecord) {
      const updated: PasswordRecord = {
        ...editingRecord,
        website: form.website.trim(),
        url: normalizedUrl,
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password.trim(),
        category: form.category,
        notes: form.notes.trim(),
        updatedAt: now,
      };
      onUpdate(updated, updated.website);
      onNotify('success', 'Password updated', `${updated.website} saved.`);
    } else {
      const created: PasswordRecord = {
        id: generateId('pwd'),
        website: form.website.trim(),
        url: normalizedUrl,
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password.trim(),
        category: form.category,
        notes: form.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onCreate(created, created.website);
      onNotify('success', 'Password saved', `${created.website} added to vault.`);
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
          item.website,
          item.url,
          item.username,
          item.email,
          item.category,
          item.notes,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        if (sortBy === 'website-asc') return a.website.localeCompare(b.website);
        if (sortBy === 'category-asc') return a.category.localeCompare(b.category);
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [records, searchQuery, categoryFilter, sortBy]);

  const columns: DataTableColumn<PasswordRecord>[] = [
    {
      key: 'website',
      header: 'Website & Category',
      render: (item) => {
        const safeHref = sanitizeExternalUrl(item.url);
        return (
          <div className="min-w-[180px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewingRecord(item)}
                className="font-medium text-zinc-900 hover:underline text-left dark:text-zinc-100"
              >
                {item.website}
              </button>
              {safeHref && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${item.website}`}
                  title={`Open ${safeHref}`}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {item.category} · {item.url.replace(/^https?:\/\//, '')}
            </div>
          </div>
        );
      },
    },
    {
      key: 'account',
      header: 'Username & Email',
      render: (item) => (
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
            <span>{item.username || '—'}</span>
            {item.username && (
              <button
                type="button"
                onClick={() => handleCopy(item.username, 'Username', item.website)}
                aria-label="Copy username"
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <Copy className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="text-zinc-500 dark:text-zinc-400">{item.email || '—'}</div>
        </div>
      ),
    },
    {
      key: 'password',
      header: 'Password',
      render: (item) => {
        const revealed = isRevealed(item.id);
        return (
          <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
            <span className="text-zinc-900 dark:text-zinc-100">
              {revealed ? item.password : maskPassword(item.password)}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(item.password, 'Password', item.website)}
              aria-label="Copy password"
              className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      },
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
              aria-label={revealed ? 'Hide password' : 'Show password'}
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
              aria-label={`Edit ${item.website}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Edit2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeletingRecord(item)}
              aria-label={`Delete ${item.website}`}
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
          Demo logins, website URLs, and credentials.{' '}
          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-200">
            {records.length}
          </span>{' '}
          {records.length === 1 ? 'entry' : 'entries'} stored.
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          <span>Add Password</span>
        </button>
      </div>

      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search website, username, email, notes..."
        filterLabel="Category"
        filterValue={categoryFilter}
        onFilterChange={setCategoryFilter}
        filterOptions={[
          { label: 'All Categories', value: 'all' },
          ...PASSWORD_CATEGORIES.map((c) => ({ label: c, value: c })),
        ]}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { label: 'Recently Updated', value: 'newest' },
          { label: 'Website (A–Z)', value: 'website-asc' },
          { label: 'Category', value: 'category-asc' },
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
        emptyTitle="No passwords saved"
        emptyDescription="Create your first fictional login entry to store website URLs, usernames, and passphrases."
        emptyActionLabel="Add Password"
        onEmptyAction={openCreateModal}
        renderMobileCard={(item) => {
          const revealed = isRevealed(item.id);
          const safeHref = sanitizeExternalUrl(item.url);
          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setViewingRecord(item)}
                    className="font-display text-base font-semibold text-zinc-900 hover:underline text-left dark:text-zinc-100"
                  >
                    {item.website}
                  </button>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {item.category} · {item.email || item.username}
                  </p>
                </div>
                {safeHref && (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${item.website}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>

              <div className="flex items-center justify-between border-y border-zinc-100 py-2.5 font-mono text-xs dark:border-zinc-800">
                <span className="text-zinc-900 dark:text-zinc-100">
                  {revealed ? item.password : maskPassword(item.password)}
                </span>
                <button
                  type="button"
                  onClick={() => toggleReveal(item.id)}
                  className="font-sans text-xs font-medium text-zinc-600 dark:text-zinc-300"
                >
                  {revealed ? 'Hide' : 'Show'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(item.password, 'Password', item.website)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Password</span>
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
        title={viewingRecord?.website ?? 'Password Detail'}
        subtitle={
          viewingRecord
            ? `${viewingRecord.category} · Updated ${formatDate(viewingRecord.updatedAt)}`
            : undefined
        }
        footer={
          viewingRecord && (
            <>
              {sanitizeExternalUrl(viewingRecord.url) && (
                <a
                  href={sanitizeExternalUrl(viewingRecord.url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Open Website</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => openEditModal(viewingRecord)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Edit2 className="h-4 w-4" />
                <span>Edit</span>
              </button>
            </>
          )
        }
      >
        {viewingRecord && (
          <div>
            <DetailRow label="Website" value={viewingRecord.website} />
            <DetailRow label="URL" mono value={viewingRecord.url} />
            <DetailRow label="Category" value={viewingRecord.category} />
            <DetailRow
              label="Username"
              value={viewingRecord.username}
              actions={
                viewingRecord.username && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(viewingRecord.username, 'Username', viewingRecord.website)
                    }
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                )
              }
            />
            <DetailRow
              label="Email"
              value={viewingRecord.email}
              actions={
                viewingRecord.email && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(viewingRecord.email, 'Email', viewingRecord.website)
                    }
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                )
              }
            />
            <DetailRow
              label="Password"
              mono
              value={
                isRevealed(viewingRecord.id)
                  ? viewingRecord.password
                  : maskPassword(viewingRecord.password)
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
                    onClick={() =>
                      handleCopy(viewingRecord.password, 'Password', viewingRecord.website)
                    }
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                </>
              }
            />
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
        title={editingRecord ? 'Edit Password Entry' : 'Add Password Entry'}
        subtitle="Store fictional login credentials for demo testing."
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
              form="password-record-form"
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {editingRecord ? 'Save Changes' : 'Save Password'}
            </button>
          </>
        }
      >
        <form id="password-record-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper label="Website Name" htmlFor="pwdWebsite" required error={errors.website}>
              <input
                id="pwdWebsite"
                type="text"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="Example Cloud Portal"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Category" htmlFor="pwdCategory">
              <select
                id="pwdCategory"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as PasswordCategory })
                }
                className={inputBaseClass}
              >
                {PASSWORD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FieldWrapper>

            <FieldWrapper label="Website URL" htmlFor="pwdUrl" required error={errors.url}>
              <input
                id="pwdUrl"
                type="text"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://cloud.example.test"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Username" htmlFor="pwdUsername" error={errors.username}>
              <input
                id="pwdUsername"
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="demo.user"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Email" htmlFor="pwdEmail" error={errors.email}>
              <input
                id="pwdEmail"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="demo.user@example.test"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Password" htmlFor="pwdValue" required error={errors.password}>
              <div className="space-y-1.5">
                <SecretInput
                  id="pwdValue"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="DEMO-PASS-12345"
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, password: generateDemoPassword() })}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Generate demo password</span>
                </button>
              </div>
            </FieldWrapper>
          </div>

          <FieldWrapper label="Notes" htmlFor="pwdNotes">
            <textarea
              id="pwdNotes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional notes..."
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
            onDelete(deletingRecord.id, deletingRecord.website);
            onNotify('info', 'Password deleted', `${deletingRecord.website} removed.`);
          }
        }}
        title="Delete password entry?"
        description={`This will permanently remove "${deletingRecord?.website}" from your browser LocalStorage.`}
        confirmLabel="Delete Entry"
      />
    </div>
  );
}

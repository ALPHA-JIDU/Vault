import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Edit2, ExternalLink, Eye, EyeOff, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import type { SocialAccountRecord, SocialPlatform } from '../../lib/types';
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

interface SocialAccountsPageProps {
  records: SocialAccountRecord[];
  onCreate: (record: SocialAccountRecord, label: string) => void;
  onUpdate: (record: SocialAccountRecord, label: string) => void;
  onDelete: (id: string, label: string) => void;
  onLogCopy: (label: string) => void;
  onNotify: (type: 'success' | 'info' | 'error', title: string, description?: string) => void;
  openCreateTrigger?: number;
}

const SOCIAL_PLATFORMS: SocialPlatform[] = [
  'Facebook',
  'Instagram',
  'Google',
  'LinkedIn',
  'X',
  'TikTok',
  'GitHub',
  'Discord',
  'Other',
];

interface SocialFormState {
  platform: SocialPlatform;
  profileUrl: string;
  username: string;
  email: string;
  password: string;
  recoveryEmail: string;
  phone: string;
  notes: string;
}

const EMPTY_FORM: SocialFormState = {
  platform: 'Google',
  profileUrl: '',
  username: '',
  email: '',
  password: '',
  recoveryEmail: '',
  phone: '',
  notes: '',
};

export function SocialAccountsPage({
  records,
  onCreate,
  onUpdate,
  onDelete,
  onLogCopy,
  onNotify,
  openCreateTrigger,
}: SocialAccountsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [revealAll, setRevealAll] = useState(false);

  const [viewingRecord, setViewingRecord] = useState<SocialAccountRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<SocialAccountRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<SocialFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof SocialFormState, string>>>({});
  const [deletingRecord, setDeletingRecord] = useState<SocialAccountRecord | null>(null);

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

  const openEditModal = (record: SocialAccountRecord) => {
    setEditingRecord(record);
    setForm({
      platform: record.platform,
      profileUrl: record.profileUrl,
      username: record.username,
      email: record.email,
      password: record.password,
      recoveryEmail: record.recoveryEmail,
      phone: record.phone,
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

  const handleCopy = async (value: string, fieldLabel: string, platform: string) => {
    if (!value) {
      onNotify('info', 'Nothing to copy', `${fieldLabel} is blank.`);
      return;
    }
    const ok = await copyTextToClipboard(value);
    if (ok) {
      onLogCopy(`${platform} (${fieldLabel})`);
      onNotify('success', `${fieldLabel} copied`, 'Copied to clipboard.');
    } else {
      onNotify('error', 'Clipboard unavailable', 'Could not copy value.');
    }
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof SocialFormState, string>> = {};
    if (!form.username.trim()) nextErrors.username = 'Username or handle is required.';
    if (!form.email.trim()) {
      nextErrors.email = 'Primary email is required.';
    } else if (!isValidEmail(form.email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.password.trim()) nextErrors.password = 'Password is required.';
    if (form.profileUrl.trim() && !isValidUrlInput(form.profileUrl)) {
      nextErrors.profileUrl = 'Enter a valid URL.';
    }
    if (form.recoveryEmail.trim() && !isValidEmail(form.recoveryEmail)) {
      nextErrors.recoveryEmail = 'Enter a valid recovery email.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const now = new Date().toISOString();
    const normalizedUrl = form.profileUrl.trim()
      ? sanitizeExternalUrl(form.profileUrl) ?? form.profileUrl.trim()
      : '';

    if (editingRecord) {
      const updated: SocialAccountRecord = {
        ...editingRecord,
        platform: form.platform,
        profileUrl: normalizedUrl,
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password.trim(),
        recoveryEmail: form.recoveryEmail.trim(),
        phone: form.phone.trim(),
        notes: form.notes.trim(),
        updatedAt: now,
      };
      onUpdate(updated, `${updated.platform} (${updated.username})`);
      onNotify('success', 'Social account updated', `${updated.platform} saved.`);
    } else {
      const created: SocialAccountRecord = {
        id: generateId('soc'),
        platform: form.platform,
        profileUrl: normalizedUrl,
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password.trim(),
        recoveryEmail: form.recoveryEmail.trim(),
        phone: form.phone.trim(),
        notes: form.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onCreate(created, `${created.platform} (${created.username})`);
      onNotify('success', 'Social account added', `${created.platform} stored.`);
    }
    setIsFormOpen(false);
  };

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return records
      .filter((item) => {
        if (platformFilter !== 'all' && item.platform !== platformFilter) return false;
        if (!query) return true;
        return [
          item.platform,
          item.username,
          item.email,
          item.recoveryEmail,
          item.phone,
          item.profileUrl,
          item.notes,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        if (sortBy === 'platform-asc') return a.platform.localeCompare(b.platform);
        if (sortBy === 'username-asc') return a.username.localeCompare(b.username);
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [records, searchQuery, platformFilter, sortBy]);

  const columns: DataTableColumn<SocialAccountRecord>[] = [
    {
      key: 'platform',
      header: 'Platform & Handle',
      render: (item) => {
        const safeHref = sanitizeExternalUrl(item.profileUrl);
        return (
          <div className="min-w-[170px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewingRecord(item)}
                className="font-medium text-zinc-900 hover:underline text-left dark:text-zinc-100"
              >
                {item.platform}
              </button>
              {safeHref && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${item.platform} profile`}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {item.username}
            </div>
          </div>
        );
      },
    },
    {
      key: 'email',
      header: 'Email & Recovery',
      render: (item) => (
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200">
            <span>{item.email}</span>
            <button
              type="button"
              onClick={() => handleCopy(item.email, 'Email', item.platform)}
              aria-label="Copy email"
              className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <Copy className="h-3 w-3" />
            </button>
          </div>
          <div className="text-zinc-500 dark:text-zinc-400">
            Recovery: {item.recoveryEmail || '—'}
          </div>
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
            <span>{revealed ? item.password : maskPassword(item.password)}</span>
            <button
              type="button"
              onClick={() => handleCopy(item.password, 'Password', item.platform)}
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
      key: 'phone',
      header: 'Phone',
      render: (item) => (
        <span className="font-mono text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
          {item.phone || '—'}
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
              aria-label={`Edit ${item.platform}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Edit2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeletingRecord(item)}
              aria-label={`Delete ${item.platform}`}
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
          Fictional social media profiles, recovery emails, and phone backups.{' '}
          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-200">
            {records.length}
          </span>{' '}
          {records.length === 1 ? 'account' : 'accounts'} stored.
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          <span>Add Social Account</span>
        </button>
      </div>

      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search platform, handle, email, recovery email, phone..."
        filterLabel="Platform"
        filterValue={platformFilter}
        onFilterChange={setPlatformFilter}
        filterOptions={[
          { label: 'All Platforms', value: 'all' },
          ...SOCIAL_PLATFORMS.map((p) => ({ label: p, value: p })),
        ]}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { label: 'Recently Updated', value: 'newest' },
          { label: 'Platform (A–Z)', value: 'platform-asc' },
          { label: 'Username (A–Z)', value: 'username-asc' },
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
        hasActiveFilters={Boolean(searchQuery) || platformFilter !== 'all'}
        onResetFilters={() => {
          setSearchQuery('');
          setPlatformFilter('all');
        }}
        emptyTitle="No social accounts stored"
        emptyDescription="Add a fictional social profile to track handles, recovery emails, and linked phone numbers."
        emptyActionLabel="Add Social Account"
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
                    {item.platform}
                  </button>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {item.username} · {item.email}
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
                {revealed ? item.password : maskPassword(item.password)}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(item.password, 'Password', item.platform)}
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
        title={viewingRecord ? `${viewingRecord.platform} Account` : 'Social Account'}
        subtitle={
          viewingRecord
            ? `${viewingRecord.username} · Updated ${formatDate(viewingRecord.updatedAt)}`
            : undefined
        }
        footer={
          viewingRecord && (
            <>
              {sanitizeExternalUrl(viewingRecord.profileUrl) && (
                <a
                  href={sanitizeExternalUrl(viewingRecord.profileUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Open Profile</span>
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
            <DetailRow label="Platform" value={viewingRecord.platform} />
            <DetailRow label="Profile URL" mono value={viewingRecord.profileUrl} />
            <DetailRow
              label="Username"
              value={viewingRecord.username}
              actions={
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(viewingRecord.username, 'Username', viewingRecord.platform)
                  }
                  className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Copy
                </button>
              }
            />
            <DetailRow
              label="Email"
              value={viewingRecord.email}
              actions={
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(viewingRecord.email, 'Email', viewingRecord.platform)
                  }
                  className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Copy
                </button>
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
                      handleCopy(viewingRecord.password, 'Password', viewingRecord.platform)
                    }
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                </>
              }
            />
            <DetailRow
              label="Recovery Email"
              value={viewingRecord.recoveryEmail}
              actions={
                viewingRecord.recoveryEmail && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        viewingRecord.recoveryEmail,
                        'Recovery Email',
                        viewingRecord.platform
                      )
                    }
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                )
              }
            />
            <DetailRow
              label="Phone"
              mono
              value={viewingRecord.phone}
              actions={
                viewingRecord.phone && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(viewingRecord.phone, 'Phone', viewingRecord.platform)
                    }
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                )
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
        title={editingRecord ? 'Edit Social Account' : 'Add Social Account'}
        subtitle="Use fictional demo account information only."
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
              form="social-record-form"
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {editingRecord ? 'Save Changes' : 'Create Account'}
            </button>
          </>
        }
      >
        <form id="social-record-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper label="Platform" htmlFor="socPlatform">
              <select
                id="socPlatform"
                value={form.platform}
                onChange={(e) =>
                  setForm({ ...form, platform: e.target.value as SocialPlatform })
                }
                className={inputBaseClass}
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FieldWrapper>

            <FieldWrapper label="Username / Handle" htmlFor="socUsername" required error={errors.username}>
              <input
                id="socUsername"
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="@alexmorgan.demo"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Profile URL" htmlFor="socUrl" error={errors.profileUrl}>
              <input
                id="socUrl"
                type="text"
                value={form.profileUrl}
                onChange={(e) => setForm({ ...form, profileUrl: e.target.value })}
                placeholder="https://example.test/alex"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Primary Email" htmlFor="socEmail" required error={errors.email}>
              <input
                id="socEmail"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="demo.user@example.test"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Password" htmlFor="socPassword" required error={errors.password}>
              <div className="space-y-1.5">
                <SecretInput
                  id="socPassword"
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

            <FieldWrapper
              label="Recovery Email"
              htmlFor="socRecovery"
              error={errors.recoveryEmail}
            >
              <input
                id="socRecovery"
                type="email"
                value={form.recoveryEmail}
                onChange={(e) => setForm({ ...form, recoveryEmail: e.target.value })}
                placeholder="demo.recovery@example.test"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Phone Number" htmlFor="socPhone">
              <input
                id="socPhone"
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+1 (555) 010-1001"
                className={inputBaseClass}
              />
            </FieldWrapper>
          </div>

          <FieldWrapper label="Notes" htmlFor="socNotes">
            <textarea
              id="socNotes"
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
            onDelete(
              deletingRecord.id,
              `${deletingRecord.platform} (${deletingRecord.username})`
            );
            onNotify('info', 'Social account deleted', `${deletingRecord.platform} removed.`);
          }
        }}
        title="Delete social account?"
        description={`This will permanently remove "${deletingRecord?.platform} (${deletingRecord?.username})" from LocalStorage.`}
        confirmLabel="Delete Account"
      />
    </div>
  );
}

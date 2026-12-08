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
import type { BankAccountType, BankRecord, CardType } from '../../lib/types';
import { cn, copyTextToClipboard, formatDate, generateId, maskSecret } from '../../lib/utils';

interface BanksPageProps {
  records: BankRecord[];
  onCreate: (record: BankRecord, label: string) => void;
  onUpdate: (record: BankRecord, label: string) => void;
  onDelete: (id: string, label: string) => void;
  onLogCopy: (label: string) => void;
  onNotify: (type: 'success' | 'info' | 'error', title: string, description?: string) => void;
  openCreateTrigger?: number;
}

const ACCOUNT_TYPES: BankAccountType[] = [
  'Checking',
  'Savings',
  'Business',
  'Credit',
  'Investment',
];

const CARD_TYPES: CardType[] = ['Debit', 'Credit', 'Virtual', 'None'];

interface BankFormState {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  accountType: BankAccountType;
  branch: string;
  routingNumber: string;
  cardNickname: string;
  cardType: CardType;
  expiry: string;
  notes: string;
}

const EMPTY_FORM: BankFormState = {
  bankName: '',
  accountHolder: '',
  accountNumber: '',
  accountType: 'Checking',
  branch: '',
  routingNumber: '',
  cardNickname: '',
  cardType: 'Debit',
  expiry: '',
  notes: '',
};

export function BanksPage({
  records,
  onCreate,
  onUpdate,
  onDelete,
  onLogCopy,
  onNotify,
  openCreateTrigger,
}: BanksPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [revealAll, setRevealAll] = useState(false);

  const [viewingRecord, setViewingRecord] = useState<BankRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<BankRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<BankFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof BankFormState, string>>>({});
  const [deletingRecord, setDeletingRecord] = useState<BankRecord | null>(null);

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

  const openEditModal = (record: BankRecord) => {
    setEditingRecord(record);
    setForm({
      bankName: record.bankName,
      accountHolder: record.accountHolder,
      accountNumber: record.accountNumber,
      accountType: record.accountType,
      branch: record.branch,
      routingNumber: record.routingNumber,
      cardNickname: record.cardNickname,
      cardType: record.cardType,
      expiry: record.expiry,
      notes: record.notes,
    });
    setErrors({});
    setViewingRecord(null);
    setIsFormOpen(true);
  };

  const isRowRevealed = (id: string) => revealAll || Boolean(revealedIds[id]);

  const toggleRowReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (value: string, fieldLabel: string, bankName: string) => {
    if (!value) {
      onNotify('info', 'Nothing to copy', `${fieldLabel} is empty for this record.`);
      return;
    }
    const ok = await copyTextToClipboard(value);
    if (ok) {
      onLogCopy(`${bankName} (${fieldLabel})`);
      onNotify('success', `${fieldLabel} copied`, 'Copied to clipboard.');
    } else {
      onNotify('error', 'Clipboard unavailable', 'Could not copy to clipboard.');
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: Partial<Record<keyof BankFormState, string>> = {};
    if (!form.bankName.trim()) nextErrors.bankName = 'Bank name is required.';
    if (!form.accountHolder.trim()) nextErrors.accountHolder = 'Account holder is required.';
    if (!form.accountNumber.trim()) nextErrors.accountNumber = 'Account number is required.';
    if (!form.routingNumber.trim()) nextErrors.routingNumber = 'Routing number is required.';
    if (form.expiry.trim() && !/^(0[1-9]|1[0-2])\/\d{2}$/.test(form.expiry.trim())) {
      nextErrors.expiry = 'Use MM/YY format (e.g. 08/29).';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const now = new Date().toISOString();
    if (editingRecord) {
      const updated: BankRecord = {
        ...editingRecord,
        bankName: form.bankName.trim(),
        accountHolder: form.accountHolder.trim(),
        accountNumber: form.accountNumber.trim(),
        accountType: form.accountType,
        branch: form.branch.trim(),
        routingNumber: form.routingNumber.trim(),
        cardNickname: form.cardNickname.trim(),
        cardType: form.cardType,
        expiry: form.expiry.trim(),
        notes: form.notes.trim(),
        updatedAt: now,
      };
      onUpdate(updated, updated.bankName);
      onNotify('success', 'Bank record updated', `${updated.bankName} saved.`);
    } else {
      const created: BankRecord = {
        id: generateId('bank'),
        bankName: form.bankName.trim(),
        accountHolder: form.accountHolder.trim(),
        accountNumber: form.accountNumber.trim(),
        accountType: form.accountType,
        branch: form.branch.trim(),
        routingNumber: form.routingNumber.trim(),
        cardNickname: form.cardNickname.trim(),
        cardType: form.cardType,
        expiry: form.expiry.trim(),
        notes: form.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onCreate(created, created.bankName);
      onNotify('success', 'Bank record added', `${created.bankName} stored in LocalStorage.`);
    }
    setIsFormOpen(false);
  };

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return records
      .filter((item) => {
        if (typeFilter !== 'all' && item.accountType !== typeFilter) return false;
        if (!query) return true;
        return [
          item.bankName,
          item.accountHolder,
          item.accountNumber,
          item.accountType,
          item.branch,
          item.routingNumber,
          item.cardNickname,
          item.cardType,
          item.notes,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        if (sortBy === 'name-asc') return a.bankName.localeCompare(b.bankName);
        if (sortBy === 'type-asc') return a.accountType.localeCompare(b.accountType);
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [records, searchQuery, typeFilter, sortBy]);

  const columns: DataTableColumn<BankRecord>[] = [
    {
      key: 'bank',
      header: 'Institution & Holder',
      render: (item) => (
        <div className="min-w-[180px]">
          <button
            type="button"
            onClick={() => setViewingRecord(item)}
            className="font-medium text-zinc-900 hover:underline text-left dark:text-zinc-100"
          >
            {item.bankName}
          </button>
          <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {item.accountHolder} · {item.accountType}
          </div>
        </div>
      ),
    },
    {
      key: 'accountNumber',
      header: 'Account & Routing',
      render: (item) => {
        const revealed = isRowRevealed(item.id);
        return (
          <div className="space-y-0.5 font-mono text-xs tabular-nums">
            <div className="flex items-center gap-1.5 text-zinc-900 dark:text-zinc-100">
              <span>{revealed ? item.accountNumber : maskSecret(item.accountNumber, 4)}</span>
              <button
                type="button"
                onClick={() => handleCopy(item.accountNumber, 'Account Number', item.bankName)}
                aria-label="Copy account number"
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="text-zinc-500 dark:text-zinc-400">
              RTN {revealed ? item.routingNumber : maskSecret(item.routingNumber, 4)}
            </div>
          </div>
        );
      },
    },
    {
      key: 'card',
      header: 'Card & Expiry',
      render: (item) => (
        <div className="text-xs">
          <div className="font-medium text-zinc-800 dark:text-zinc-200">
            {item.cardNickname || 'No card nickname'}
          </div>
          <div className="mt-0.5 text-zinc-500 tabular-nums dark:text-zinc-400">
            {item.cardType}
            {item.expiry ? ` · Exp ${item.expiry}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'branch',
      header: 'Branch',
      render: (item) => (
        <span className="text-xs text-zinc-600 dark:text-zinc-400">
          {item.branch || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => {
        const revealed = isRowRevealed(item.id);
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => toggleRowReveal(item.id)}
              aria-label={revealed ? 'Hide account numbers' : 'Reveal account numbers'}
              title={revealed ? 'Hide numbers' : 'Show numbers'}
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
              aria-label={`Edit ${item.bankName}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Edit2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeletingRecord(item)}
              aria-label={`Delete ${item.bankName}`}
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
        <div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Fictional bank accounts, routing numbers, and card details.{' '}
            <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-200">
              {records.length}
            </span>{' '}
            {records.length === 1 ? 'record' : 'records'} stored.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          <span>Add Bank Detail</span>
        </button>
      </div>

      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search bank name, holder, account number, branch..."
        filterLabel="Type"
        filterValue={typeFilter}
        onFilterChange={setTypeFilter}
        filterOptions={[
          { label: 'All Types', value: 'all' },
          ...ACCOUNT_TYPES.map((t) => ({ label: t, value: t })),
        ]}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { label: 'Recently Updated', value: 'newest' },
          { label: 'Bank Name (A–Z)', value: 'name-asc' },
          { label: 'Account Type', value: 'type-asc' },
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
        hasActiveFilters={Boolean(searchQuery) || typeFilter !== 'all'}
        onResetFilters={() => {
          setSearchQuery('');
          setTypeFilter('all');
        }}
        emptyTitle="No bank details stored"
        emptyDescription="Add a fictional bank account to keep account numbers, routing details, and card metadata organized."
        emptyActionLabel="Add Bank Detail"
        onEmptyAction={openCreateModal}
        renderMobileCard={(item) => {
          const revealed = isRowRevealed(item.id);
          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setViewingRecord(item)}
                    className="font-display text-base font-semibold text-zinc-900 hover:underline text-left dark:text-zinc-100"
                  >
                    {item.bankName}
                  </button>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {item.accountHolder} · {item.accountType}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleRowReveal(item.id)}
                  aria-label={revealed ? 'Hide account numbers' : 'Reveal account numbers'}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                >
                  {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="space-y-1.5 border-y border-zinc-100 py-2.5 font-mono text-xs tabular-nums dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-zinc-500 dark:text-zinc-400">Account</span>
                  <span className="text-zinc-900 dark:text-zinc-100">
                    {revealed ? item.accountNumber : maskSecret(item.accountNumber, 4)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-zinc-500 dark:text-zinc-400">Routing</span>
                  <span className="text-zinc-900 dark:text-zinc-100">
                    {revealed ? item.routingNumber : maskSecret(item.routingNumber, 4)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(item.accountNumber, 'Account Number', item.bankName)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Account</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setViewingRecord(item)}
                    className="h-9 rounded-lg px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    View
                  </button>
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
        title={viewingRecord?.bankName ?? 'Bank Details'}
        subtitle={
          viewingRecord
            ? `${viewingRecord.accountType} · Updated ${formatDate(viewingRecord.updatedAt)}`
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
                <span>Edit Record</span>
              </button>
            </>
          )
        }
      >
        {viewingRecord && (
          <div>
            <DetailRow label="Bank Name" value={viewingRecord.bankName} />
            <DetailRow label="Account Holder" value={viewingRecord.accountHolder} />
            <DetailRow label="Account Type" value={viewingRecord.accountType} />
            <DetailRow
              label="Account Number"
              mono
              value={
                isRowRevealed(viewingRecord.id)
                  ? viewingRecord.accountNumber
                  : maskSecret(viewingRecord.accountNumber, 4)
              }
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => toggleRowReveal(viewingRecord.id)}
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    {isRowRevealed(viewingRecord.id) ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        viewingRecord.accountNumber,
                        'Account Number',
                        viewingRecord.bankName
                      )
                    }
                    className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    Copy
                  </button>
                </>
              }
            />
            <DetailRow
              label="Routing Number"
              mono
              value={
                isRowRevealed(viewingRecord.id)
                  ? viewingRecord.routingNumber
                  : maskSecret(viewingRecord.routingNumber, 4)
              }
              actions={
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      viewingRecord.routingNumber,
                      'Routing Number',
                      viewingRecord.bankName
                    )
                  }
                  className="rounded px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Copy
                </button>
              }
            />
            <DetailRow label="Branch" value={viewingRecord.branch} />
            <DetailRow label="Card Nickname" value={viewingRecord.cardNickname} />
            <DetailRow label="Card Type" value={viewingRecord.cardType} />
            <DetailRow label="Card Expiry" mono value={viewingRecord.expiry} />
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
        title={editingRecord ? 'Edit Bank Detail' : 'Add Bank Detail'}
        subtitle="Use fictional demo banking details only."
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
              form="bank-record-form"
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {editingRecord ? 'Save Changes' : 'Create Record'}
            </button>
          </>
        }
      >
        <form id="bank-record-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper label="Bank Name" htmlFor="bankName" required error={errors.bankName}>
              <input
                id="bankName"
                type="text"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                placeholder="Northbridge Demo Bank"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper
              label="Account Holder"
              htmlFor="accountHolder"
              required
              error={errors.accountHolder}
            >
              <input
                id="accountHolder"
                type="text"
                value={form.accountHolder}
                onChange={(e) => setForm({ ...form, accountHolder: e.target.value })}
                placeholder="Alex Morgan (Demo)"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper
              label="Account Number"
              htmlFor="accountNumber"
              required
              error={errors.accountNumber}
            >
              <SecretInput
                id="accountNumber"
                value={form.accountNumber}
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                placeholder="DEMO-ACC-10001"
              />
            </FieldWrapper>

            <FieldWrapper
              label="Routing Number"
              htmlFor="routingNumber"
              required
              error={errors.routingNumber}
            >
              <input
                id="routingNumber"
                type="text"
                value={form.routingNumber}
                onChange={(e) => setForm({ ...form, routingNumber: e.target.value })}
                placeholder="000010001"
                className={cn(inputBaseClass, 'font-mono')}
              />
            </FieldWrapper>

            <FieldWrapper label="Account Type" htmlFor="accountType">
              <select
                id="accountType"
                value={form.accountType}
                onChange={(e) =>
                  setForm({ ...form, accountType: e.target.value as BankAccountType })
                }
                className={inputBaseClass}
              >
                {ACCOUNT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </FieldWrapper>

            <FieldWrapper label="Branch" htmlFor="branch">
              <input
                id="branch"
                type="text"
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
                placeholder="Downtown Financial Center"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Card Nickname" htmlFor="cardNickname">
              <input
                id="cardNickname"
                type="text"
                value={form.cardNickname}
                onChange={(e) => setForm({ ...form, cardNickname: e.target.value })}
                placeholder="Everyday Household Card"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <div className="grid grid-cols-2 gap-3">
              <FieldWrapper label="Card Type" htmlFor="cardType">
                <select
                  id="cardType"
                  value={form.cardType}
                  onChange={(e) => setForm({ ...form, cardType: e.target.value as CardType })}
                  className={inputBaseClass}
                >
                  {CARD_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </FieldWrapper>

              <FieldWrapper label="Expiry (MM/YY)" htmlFor="expiry" error={errors.expiry}>
                <input
                  id="expiry"
                  type="text"
                  value={form.expiry}
                  onChange={(e) => setForm({ ...form, expiry: e.target.value })}
                  placeholder="08/29"
                  className={cn(inputBaseClass, 'font-mono')}
                />
              </FieldWrapper>
            </div>
          </div>

          <FieldWrapper label="Notes" htmlFor="bankNotes">
            <textarea
              id="bankNotes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional fictional notes about this account..."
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
            onDelete(deletingRecord.id, deletingRecord.bankName);
            onNotify('info', 'Bank record deleted', `${deletingRecord.bankName} removed.`);
          }
        }}
        title="Delete bank detail?"
        description={`This will permanently remove "${deletingRecord?.bankName}" from your browser LocalStorage.`}
        confirmLabel="Delete Record"
      />
    </div>
  );
}

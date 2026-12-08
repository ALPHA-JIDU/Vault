import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Edit2, FileText, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FieldWrapper, inputBaseClass, textareaBaseClass } from '../../components/FormPrimitives';
import { RecordModal } from '../../components/RecordModal';
import { SearchBar } from '../../components/SearchBar';
import type { NoteCategory, NoteRecord } from '../../lib/types';
import { copyTextToClipboard, formatDate, formatDateTime, generateId } from '../../lib/utils';

interface NotesPageProps {
  records: NoteRecord[];
  onCreate: (record: NoteRecord, label: string) => void;
  onUpdate: (record: NoteRecord, label: string) => void;
  onDelete: (id: string, label: string) => void;
  onLogCopy: (label: string) => void;
  onNotify: (type: 'success' | 'info' | 'error', title: string, description?: string) => void;
  openCreateTrigger?: number;
}

const NOTE_CATEGORIES: NoteCategory[] = [
  'Personal',
  'Finance',
  'Security',
  'Work',
  'Travel',
  'Legal',
];

interface NoteFormState {
  title: string;
  description: string;
  category: NoteCategory;
  tagsInput: string;
}

const EMPTY_FORM: NoteFormState = {
  title: '',
  description: '',
  category: 'Personal',
  tagsInput: '',
};

export function NotesPage({
  records,
  onCreate,
  onUpdate,
  onDelete,
  onLogCopy,
  onNotify,
  openCreateTrigger,
}: NotesPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updated-desc');

  const [viewingNote, setViewingNote] = useState<NoteRecord | null>(null);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<NoteFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof NoteFormState, string>>>({});
  const [deletingNote, setDeletingNote] = useState<NoteRecord | null>(null);

  const openCreateModal = () => {
    setEditingNote(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setIsFormOpen(true);
  };

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      openCreateModal();
    }
  }, [openCreateTrigger]);

  const openEditModal = (note: NoteRecord) => {
    setEditingNote(note);
    setForm({
      title: note.title,
      description: note.description,
      category: note.category,
      tagsInput: note.tags.join(', '),
    });
    setErrors({});
    setViewingNote(null);
    setIsFormOpen(true);
  };

  const handleCopyNote = async (note: NoteRecord) => {
    const content = `${note.title}\n\n${note.description}`;
    const ok = await copyTextToClipboard(content);
    if (ok) {
      onLogCopy(`${note.title} (Note)`);
      onNotify('success', 'Note copied', 'Title and contents copied to clipboard.');
    } else {
      onNotify('error', 'Clipboard unavailable', 'Could not copy note.');
    }
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof NoteFormState, string>> = {};
    if (!form.title.trim()) nextErrors.title = 'Note title is required.';
    if (!form.description.trim()) nextErrors.description = 'Note content is required.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const tags = form.tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const now = new Date().toISOString();

    if (editingNote) {
      const updated: NoteRecord = {
        ...editingNote,
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        tags,
        updatedAt: now,
      };
      onUpdate(updated, updated.title);
      onNotify('success', 'Note updated', `${updated.title} saved.`);
    } else {
      const created: NoteRecord = {
        id: generateId('note'),
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        tags,
        createdAt: now,
        updatedAt: now,
      };
      onCreate(created, created.title);
      onNotify('success', 'Note created', `${created.title} saved in LocalStorage.`);
    }
    setIsFormOpen(false);
  };

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return records
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (!query) return true;
        return [item.title, item.description, item.category, item.tags.join(' ')]
          .join(' ')
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        if (sortBy === 'created-desc') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        }
        if (sortBy === 'title-asc') {
          return a.title.localeCompare(b.title);
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [records, searchQuery, categoryFilter, sortBy]);

  const hasFilters = Boolean(searchQuery) || categoryFilter !== 'all';

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Structured private notes, checklists, and personal documentation.{' '}
          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-200">
            {records.length}
          </span>{' '}
          {records.length === 1 ? 'note' : 'notes'} stored.
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" />
          <span>Add Private Note</span>
        </button>
      </div>

      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search note titles, content, tags..."
        filterLabel="Category"
        filterValue={categoryFilter}
        onFilterChange={setCategoryFilter}
        filterOptions={[
          { label: 'All Categories', value: 'all' },
          ...NOTE_CATEGORIES.map((c) => ({ label: c, value: c })),
        ]}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { label: 'Last Updated', value: 'updated-desc' },
          { label: 'Recently Created', value: 'created-desc' },
          { label: 'Oldest First', value: 'oldest' },
          { label: 'Title (A–Z)', value: 'title-asc' },
        ]}
      />

      {filteredNotes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <FolderOpen className="h-5 w-5" />
          </div>
          <h3 className="font-display mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {hasFilters ? 'No matching notes found' : 'No private notes yet'}
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            {hasFilters
              ? 'Try clearing your search query or selecting a different category.'
              : 'Create your first note to store checklists, reminders, or document indexes.'}
          </p>
          <div className="mt-5">
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                }}
                className="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                Clear Search & Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Plus className="h-4 w-4" />
                <span>Add Private Note</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 transition-colors duration-150 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {note.category}
                  </span>
                  <span className="font-mono tabular-nums">{formatDate(note.updatedAt)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setViewingNote(note)}
                  className="font-display mt-2.5 block text-left text-base font-semibold tracking-tight text-zinc-900 hover:underline dark:text-zinc-100"
                >
                  {note.title}
                </button>

                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {note.description}
                </p>
              </div>

              <div className="mt-5 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {note.tags.length > 0 ? note.tags.join(' · ') : 'No tags'}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewingNote(note)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      Read
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(note)}
                      aria-label={`Edit ${note.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingNote(note)}
                      aria-label={`Delete ${note.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <RecordModal
        isOpen={Boolean(viewingNote)}
        onClose={() => setViewingNote(null)}
        title={viewingNote?.title ?? 'Private Note'}
        subtitle={
          viewingNote
            ? `${viewingNote.category} · Updated ${formatDateTime(viewingNote.updatedAt)}`
            : undefined
        }
        footer={
          viewingNote && (
            <>
              <button
                type="button"
                onClick={() => handleCopyNote(viewingNote)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Copy className="h-4 w-4" />
                <span>Copy Note</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewingNote;
                  setViewingNote(null);
                  setDeletingNote(target);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 px-4 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={() => openEditModal(viewingNote)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Edit2 className="h-4 w-4" />
                <span>Edit Note</span>
              </button>
            </>
          )
        }
      >
        {viewingNote && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <FileText className="h-3.5 w-3.5" />
              <span>Created {formatDateTime(viewingNote.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span>Tags: {viewingNote.tags.length > 0 ? viewingNote.tags.join(' · ') : 'None'}</span>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 text-sm leading-relaxed whitespace-pre-wrap text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-200">
              {viewingNote.description}
            </div>
          </div>
        )}
      </RecordModal>

      <RecordModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingNote ? 'Edit Private Note' : 'Add Private Note'}
        subtitle="Notes are stored locally in browser LocalStorage."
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
              form="note-record-form"
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {editingNote ? 'Save Changes' : 'Save Note'}
            </button>
          </>
        }
      >
        <form id="note-record-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper label="Note Title" htmlFor="noteTitle" required error={errors.title}>
              <input
                id="noteTitle"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Annual Security Checklist"
                className={inputBaseClass}
              />
            </FieldWrapper>

            <FieldWrapper label="Category" htmlFor="noteCategory">
              <select
                id="noteCategory"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as NoteCategory })
                }
                className={inputBaseClass}
              >
                {NOTE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FieldWrapper>
          </div>

          <FieldWrapper
            label="Tags (comma-separated)"
            htmlFor="noteTags"
            hint="Example: security, checklist, annual"
          >
            <input
              id="noteTags"
              type="text"
              value={form.tagsInput}
              onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
              placeholder="checklist, security, 2fa"
              className={inputBaseClass}
            />
          </FieldWrapper>

          <FieldWrapper
            label="Note Content"
            htmlFor="noteDescription"
            required
            error={errors.description}
          >
            <textarea
              id="noteDescription"
              rows={6}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Write your private note details here..."
              className={textareaBaseClass}
            />
          </FieldWrapper>
        </form>
      </RecordModal>

      <ConfirmDialog
        isOpen={Boolean(deletingNote)}
        onClose={() => setDeletingNote(null)}
        onConfirm={() => {
          if (deletingNote) {
            onDelete(deletingNote.id, deletingNote.title);
            onNotify('info', 'Note deleted', `${deletingNote.title} removed.`);
          }
        }}
        title="Delete private note?"
        description={`This will permanently remove "${deletingNote?.title}" from LocalStorage.`}
        confirmLabel="Delete Note"
      />
    </div>
  );
}

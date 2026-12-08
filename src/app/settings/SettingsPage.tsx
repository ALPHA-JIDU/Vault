import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  KeyRound,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FieldWrapper, inputBaseClass, SecretInput } from '../../components/FormPrimitives';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { RecordModal } from '../../components/RecordModal';
import { evaluatePasswordStrength, VaultCryptoError } from '../../lib/crypto';
import {
  exportEncryptedVaultFile,
  exportPlainCsvFile,
  exportPlainJsonFile,
  exportPlainTxtFile,
  parseAndDecryptBackupFile,
} from '../../lib/export-import';
import { getStorageDiagnostics } from '../../lib/private-storage';
import type {
  AutoLockMinutes,
  StorageDiagnostics,
  ThemeMode,
  VaultStateSnapshot,
} from '../../lib/types';
import { cn } from '../../lib/utils';

interface SettingsPageProps {
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  autoLockMinutes: AutoLockMinutes;
  onAutoLockChange: (minutes: AutoLockMinutes) => void;
  vault: VaultStateSnapshot;
  onVerifyMasterPassword: (candidate: string) => boolean;
  onChangeMasterPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onLockVault: () => void;
  onExportLogged: (formatLabel: string) => void;
  onImportSnapshot: (snapshot: VaultStateSnapshot, label: string) => Promise<void>;
  onResetDemoData: () => void;
  onClearAllRecords: () => void;
  onNotify: (type: 'success' | 'info' | 'error', title: string, description?: string) => void;
}

type PlainExportFormat = 'json' | 'txt' | 'csv';

export function SettingsPage({
  theme,
  onThemeChange,
  autoLockMinutes,
  onAutoLockChange,
  vault,
  onVerifyMasterPassword,
  onChangeMasterPassword,
  onLockVault,
  onExportLogged,
  onImportSnapshot,
  onResetDemoData,
  onClearAllRecords,
  onNotify,
}: SettingsPageProps) {
  const [diagnostics, setDiagnostics] = useState<StorageDiagnostics | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Change Master Password Modal
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  // Plain Export Password Confirmation Modal
  const [plainExportFormat, setPlainExportFormat] = useState<PlainExportFormat | null>(null);
  const [exportVerifyPw, setExportVerifyPw] = useState('');
  const [exportVerifyError, setExportVerifyError] = useState<string | null>(null);

  // Encrypted .vault Export Modal
  const [vaultExportOpen, setVaultExportOpen] = useState(false);
  const [vaultExportMode, setVaultExportMode] = useState<'master' | 'custom'>('master');
  const [vaultExportPassphrase, setVaultExportPassphrase] = useState('');
  const [vaultExportError, setVaultExportError] = useState<string | null>(null);
  const [vaultExportBusy, setVaultExportBusy] = useState(false);

  // Restore .vault Modal
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreFileName, setRestoreFileName] = useState('');
  const [restoreFileText, setRestoreFileText] = useState<string | null>(null);
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getStorageDiagnostics().then(setDiagnostics);
  }, [vault]);

  const totalRecords =
    vault.banks.length +
    vault.passwords.length +
    vault.socialAccounts.length +
    vault.secretCodes.length +
    vault.notes.length;

  const strength = evaluatePasswordStrength(newPw);

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);

    if (!onVerifyMasterPassword(currentPw)) {
      setPwError('Current Master Password is incorrect.');
      return;
    }
    if (newPw.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPw !== confirmNewPw) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwBusy(true);
    try {
      await onChangeMasterPassword(currentPw, newPw);
      setPwModalOpen(false);
      setCurrentPw('');
      setNewPw('');
      setConfirmNewPw('');
      onNotify(
        'success',
        'Master Password updated',
        'Vault re-encrypted with a fresh salt and IV.'
      );
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not update Master Password.');
    } finally {
      setPwBusy(false);
    }
  };

  const handlePlainExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportVerifyError(null);

    if (!onVerifyMasterPassword(exportVerifyPw)) {
      setExportVerifyError('Incorrect Master Password.');
      return;
    }

    try {
      if (plainExportFormat === 'json') {
        await exportPlainJsonFile(vault);
        onExportLogged('Plain JSON (.json)');
        onNotify('success', 'JSON exported', 'Exported unencrypted JSON file.');
      } else if (plainExportFormat === 'txt') {
        await exportPlainTxtFile(vault);
        onExportLogged('Readable Report (.txt)');
        onNotify('success', 'TXT report exported', 'Exported readable text report.');
      } else if (plainExportFormat === 'csv') {
        await exportPlainCsvFile(vault);
        onExportLogged('Spreadsheet (.csv)');
        onNotify('success', 'CSV exported', 'Exported spreadsheet CSV file.');
      }
      setPlainExportFormat(null);
      setExportVerifyPw('');
    } catch {
      setExportVerifyError('Could not export file on this device.');
    }
  };

  const handleVaultExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultExportError(null);

    if (vaultExportMode === 'custom') {
      if (vaultExportPassphrase.length < 6) {
        setVaultExportError('Backup passphrase must be at least 6 characters.');
        return;
      }
      setVaultExportBusy(true);
      try {
        await exportEncryptedVaultFile(vault, vaultExportPassphrase);
        onExportLogged('Encrypted Backup (.vault)');
        onNotify('success', 'Encrypted backup exported', 'Saved .vault backup file.');
        setVaultExportOpen(false);
        setVaultExportPassphrase('');
      } catch {
        setVaultExportError('Failed to encrypt backup file.');
      } finally {
        setVaultExportBusy(false);
      }
      return;
    }

    if (!onVerifyMasterPassword(vaultExportPassphrase)) {
      setVaultExportError('Enter your current Master Password to confirm.');
      return;
    }

    setVaultExportBusy(true);
    try {
      await exportEncryptedVaultFile(vault, vaultExportPassphrase);
      onExportLogged('Encrypted Backup (.vault)');
      onNotify('success', 'Encrypted backup exported', 'Saved .vault backup file.');
      setVaultExportOpen(false);
      setVaultExportPassphrase('');
    } catch {
      setVaultExportError('Failed to encrypt backup file.');
    } finally {
      setVaultExportBusy(false);
    }
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRestoreFileText(text);
      setRestoreFileName(file.name);
      setRestoreError(null);
    } catch {
      setRestoreError('Could not read the selected file.');
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRestoreError(null);

    if (!restoreFileText) {
      setRestoreError('Select a .vault backup file first.');
      return;
    }
    if (!restorePassphrase) {
      setRestoreError('Enter the passphrase used to encrypt this backup.');
      return;
    }

    setRestoreBusy(true);
    try {
      const decrypted = await parseAndDecryptBackupFile(restoreFileText, restorePassphrase);
      await onImportSnapshot(decrypted, restoreFileName || 'Encrypted .vault backup');
      setRestoreOpen(false);
      setRestoreFileText(null);
      setRestoreFileName('');
      setRestorePassphrase('');
      onNotify('success', 'Backup restored', 'Encrypted vault updated from backup.');
    } catch (err) {
      if (err instanceof VaultCryptoError) {
        setRestoreError(err.message);
      } else {
        setRestoreError('Could not decrypt backup file.');
      }
    } finally {
      setRestoreBusy(false);
    }
  };

  const collectionBreakdown = [
    { key: 'banks', label: 'Bank Details', count: vault.banks.length },
    { key: 'passwords', label: 'Password Manager', count: vault.passwords.length },
    { key: 'socialAccounts', label: 'Social Accounts', count: vault.socialAccounts.length },
    { key: 'secretCodes', label: 'Secret Codes', count: vault.secretCodes.length },
    { key: 'notes', label: 'Private Notes', count: vault.notes.length },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Appearance &amp; Offline App
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Choose light or dark mode, or install Personal Digital Vault to your Android home
              screen for standalone offline access.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton />

            <div
              className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-700 dark:bg-zinc-950"
              role="group"
              aria-label="Color theme"
            >
              <button
                type="button"
                onClick={() => {
                  onThemeChange('light');
                  onNotify('info', 'Light mode enabled');
                }}
                className={cn(
                  'inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap',
                  theme === 'light'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                )}
              >
                <Sun className="h-4 w-4" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onThemeChange('dark');
                  onNotify('info', 'Dark mode enabled');
                }}
                className={cn(
                  'inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap',
                  theme === 'dark'
                    ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                )}
              >
                <Moon className="h-4 w-4" />
                <span>Dark</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Security &amp; Master Password
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Manage vault locking behavior and rotate your AES-256 Master Password.
            </p>
          </div>
          <ShieldCheck className="h-5 w-5 shrink-0 text-zinc-400" />
        </div>

        <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <label
              htmlFor="autoLockSelect"
              className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
            >
              Auto-Lock Inactivity Timeout
            </label>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Automatically clears decrypted data from memory when idle.
            </p>
          </div>
          <select
            id="autoLockSelect"
            value={autoLockMinutes}
            onChange={(e) => {
              const mins = Number(e.target.value) as AutoLockMinutes;
              onAutoLockChange(mins);
              onNotify(
                'info',
                'Auto-lock updated',
                mins === 0 ? 'Auto-lock disabled.' : `Vault will lock after ${mins} min idle.`
              );
            }}
            className={cn(inputBaseClass, 'sm:w-48')}
          >
            <option value={1}>After 1 minute</option>
            <option value={5}>After 5 minutes</option>
            <option value={15}>After 15 minutes</option>
            <option value={0}>Never (Manual lock)</option>
          </select>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-5 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => {
              setPwError(null);
              setCurrentPw('');
              setNewPw('');
              setConfirmNewPw('');
              setPwModalOpen(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <KeyRound className="h-4 w-4" />
            <span>Change Master Password</span>
          </button>

          <button
            type="button"
            onClick={onLockVault}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <Lock className="h-4 w-4" />
            <span>Lock Vault Now</span>
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Export &amp; Backup
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Create portable encrypted <code className="font-mono text-xs">.vault</code> backups
              or export plain <code className="font-mono text-xs">.json</code>,{' '}
              <code className="font-mono text-xs">.txt</code>, and{' '}
              <code className="font-mono text-xs">.csv</code> files.
            </p>
          </div>
          <Download className="h-5 w-5 shrink-0 text-zinc-400" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Encrypted Backup (.vault)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Recommended for moving between phones or storing safely in cloud drives. Protected
              with AES-256-GCM.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setVaultExportError(null);
                  setVaultExportPassphrase('');
                  setVaultExportMode('master');
                  setVaultExportOpen(true);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export .vault</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRestoreError(null);
                  setRestoreFileName('');
                  setRestoreFileText(null);
                  setRestorePassphrase('');
                  setRestoreOpen(true);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Restore .vault</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Plain Unencrypted Exports
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Requires Master Password verification. Readable in any text editor, JSON viewer, or
              spreadsheet app.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setExportVerifyError(null);
                  setExportVerifyPw('');
                  setPlainExportFormat('json');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Database className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExportVerifyError(null);
                  setExportVerifyPw('');
                  setPlainExportFormat('txt');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>TXT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExportVerifyError(null);
                  setExportVerifyPw('');
                  setPlainExportFormat('csv');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Private Device Storage &amp; Records
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Encrypted vault data lives inside sandboxed browser storage hidden from Android
              file managers.
            </p>
          </div>
          <HardDrive className="h-5 w-5 shrink-0 text-zinc-400" />
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Private Storage Engine
            </dt>
            <dd className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
              {diagnostics?.backend === 'android-private'
                ? 'Android Private Storage (.vault_secure)'
                : diagnostics?.backend === 'opfs'
                  ? 'Origin Private File System (OPFS)'
                  : 'Encrypted IndexedDB Store'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              OS Persistence Status
            </dt>
            <dd className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">
              {diagnostics?.persisted ? 'Persistent Storage Granted' : 'Origin-Protected'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Encrypted Envelope Size
            </dt>
            <dd className="mt-1 font-mono font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
              {((diagnostics?.bytesUsed ?? 0) / 1024).toFixed(1)} KB ({totalRecords} records)
            </dd>
          </div>
        </dl>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {collectionBreakdown.map((item) => (
            <div
              key={item.key}
              className="rounded-lg border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <div className="text-xs text-zinc-500 dark:text-zinc-400">{item.label}</div>
              <div className="font-display mt-1 text-lg font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                {item.count}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-5 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Load Sample Demo Data</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            disabled={totalRecords === 0}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear All Records</span>
          </button>
        </div>
      </section>

      {/* Change Master Password Modal */}
      <RecordModal
        isOpen={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        title="Change Master Password"
        subtitle="Re-encrypts all vault records with a new cryptographic salt and IV."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPwModalOpen(false)}
              className="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="change-pw-form"
              disabled={pwBusy}
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {pwBusy ? 'Re-encrypting...' : 'Update Password'}
            </button>
          </>
        }
      >
        <form id="change-pw-form" onSubmit={handlePasswordChangeSubmit} className="space-y-4">
          <FieldWrapper label="Current Master Password" htmlFor="curMasterPw" required>
            <SecretInput
              id="curMasterPw"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="Current password"
              autoComplete="current-password"
            />
          </FieldWrapper>

          <FieldWrapper label="New Master Password" htmlFor="newMasterPw" required>
            <SecretInput
              id="newMasterPw"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
            />
            {newPw && (
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Strength: {strength.label}
              </p>
            )}
          </FieldWrapper>

          <FieldWrapper label="Confirm New Password" htmlFor="confirmNewMasterPw" required>
            <SecretInput
              id="confirmNewMasterPw"
              value={confirmNewPw}
              onChange={(e) => setConfirmNewPw(e.target.value)}
              placeholder="Re-enter new password"
              autoComplete="new-password"
            />
          </FieldWrapper>

          {pwError && (
            <p className="text-xs text-red-600 dark:text-red-400">{pwError}</p>
          )}
        </form>
      </RecordModal>

      {/* Plain Export Master Password Confirmation Modal */}
      <RecordModal
        isOpen={Boolean(plainExportFormat)}
        onClose={() => setPlainExportFormat(null)}
        title={`Export Unencrypted ${plainExportFormat?.toUpperCase() ?? ''}`}
        subtitle="Verify your Master Password to download a readable export."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPlainExportFormat(null)}
              className="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="plain-export-form"
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Download {plainExportFormat?.toUpperCase()}
            </button>
          </>
        }
      >
        <form id="plain-export-form" onSubmit={handlePlainExportSubmit} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              This file is <strong>unencrypted plaintext</strong>. Anyone with access to the
              downloaded file can read your records.
            </span>
          </div>

          <FieldWrapper label="Confirm Master Password" htmlFor="plainExportPw" required>
            <SecretInput
              id="plainExportPw"
              value={exportVerifyPw}
              onChange={(e) => setExportVerifyPw(e.target.value)}
              placeholder="Enter Master Password"
              autoFocus
            />
          </FieldWrapper>

          {exportVerifyError && (
            <p className="text-xs text-red-600 dark:text-red-400">{exportVerifyError}</p>
          )}
        </form>
      </RecordModal>

      {/* Encrypted .vault Export Modal */}
      <RecordModal
        isOpen={vaultExportOpen}
        onClose={() => setVaultExportOpen(false)}
        title="Export Encrypted .vault Backup"
        subtitle="Choose whether to encrypt the backup with your Master Password or a custom passphrase."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setVaultExportOpen(false)}
              className="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="vault-export-form"
              disabled={vaultExportBusy}
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {vaultExportBusy ? 'Encrypting...' : 'Download .vault'}
            </button>
          </>
        }
      >
        <form id="vault-export-form" onSubmit={handleVaultExportSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-700 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => {
                setVaultExportMode('master');
                setVaultExportPassphrase('');
                setVaultExportError(null);
              }}
              className={cn(
                'h-9 rounded-md text-xs font-medium transition-colors',
                vaultExportMode === 'master'
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-600 dark:text-zinc-400'
              )}
            >
              Use Master Password
            </button>
            <button
              type="button"
              onClick={() => {
                setVaultExportMode('custom');
                setVaultExportPassphrase('');
                setVaultExportError(null);
              }}
              className={cn(
                'h-9 rounded-md text-xs font-medium transition-colors',
                vaultExportMode === 'custom'
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-600 dark:text-zinc-400'
              )}
            >
              Custom Passphrase
            </button>
          </div>

          <FieldWrapper
            label={
              vaultExportMode === 'master'
                ? 'Confirm Master Password'
                : 'Backup Encryption Passphrase'
            }
            htmlFor="vaultExportPass"
            required
          >
            <SecretInput
              id="vaultExportPass"
              value={vaultExportPassphrase}
              onChange={(e) => setVaultExportPassphrase(e.target.value)}
              placeholder={
                vaultExportMode === 'master'
                  ? 'Enter Master Password'
                  : 'Enter custom backup passphrase'
              }
            />
          </FieldWrapper>

          {vaultExportError && (
            <p className="text-xs text-red-600 dark:text-red-400">{vaultExportError}</p>
          )}
        </form>
      </RecordModal>

      {/* Restore .vault Backup Modal */}
      <RecordModal
        isOpen={restoreOpen}
        onClose={() => setRestoreOpen(false)}
        title="Restore Encrypted .vault Backup"
        subtitle="Replaces your current vault contents with the decrypted backup."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRestoreOpen(false)}
              className="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="vault-restore-form"
              disabled={restoreBusy}
              className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {restoreBusy ? 'Decrypting...' : 'Restore Backup'}
            </button>
          </>
        }
      >
        <form id="vault-restore-form" onSubmit={handleRestoreSubmit} className="space-y-4">
          <input
            ref={restoreInputRef}
            type="file"
            accept=".vault,application/json"
            onChange={handleRestoreFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 text-sm font-medium text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Upload className="h-4 w-4" />
            <span className="truncate">
              {restoreFileName ? restoreFileName : 'Choose .vault file'}
            </span>
          </button>

          <FieldWrapper label="Backup Passphrase" htmlFor="settingsRestorePw" required>
            <SecretInput
              id="settingsRestorePw"
              value={restorePassphrase}
              onChange={(e) => setRestorePassphrase(e.target.value)}
              placeholder="Enter backup passphrase"
            />
          </FieldWrapper>

          {restoreError && (
            <p className="text-xs text-red-600 dark:text-red-400">{restoreError}</p>
          )}
        </form>
      </RecordModal>

      <ConfirmDialog
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          onResetDemoData();
          onNotify(
            'success',
            'Sample demo records loaded',
            'Loaded 41 sample records into your encrypted vault.'
          );
        }}
        variant="neutral"
        title="Load sample demo records?"
        description="This replaces your current records with the 41 fictional sample records inside your encrypted vault."
        confirmLabel="Load Sample Data"
      />

      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          onClearAllRecords();
          onNotify('info', 'All records cleared', 'Your encrypted vault is now empty.');
        }}
        title="Clear all vault records?"
        description="This removes every record from all 5 collections inside your encrypted vault. Your Master Password remains active."
        confirmLabel="Clear All Records"
      />
    </div>
  );
}

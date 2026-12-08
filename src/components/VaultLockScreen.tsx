import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { FieldWrapper, inputBaseClass, SecretInput } from './FormPrimitives';
import { PWAInstallButton } from './PWAInstallButton';
import { evaluatePasswordStrength, VaultCryptoError } from '../lib/crypto';
import { parseAndDecryptBackupFile } from '../lib/export-import';
import type { VaultStateSnapshot } from '../lib/types';
import { cn } from '../lib/utils';

interface VaultLockScreenProps {
  mode: 'setup' | 'unlock';
  legacyRecordCount: number;
  onCreateVault: (password: string, seedDemoData: boolean) => Promise<void>;
  onUnlockVault: (password: string) => Promise<void>;
  onRestoreBackup: (snapshot: VaultStateSnapshot, newPassword: string) => Promise<void>;
  onWipeVault: () => Promise<void>;
}

export function VaultLockScreen({
  mode,
  legacyRecordCount,
  onCreateVault,
  onUnlockVault,
  onRestoreBackup,
  onWipeVault,
}: VaultLockScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [seedDemoData, setSeedDemoData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [restoreMode, setRestoreMode] = useState(false);
  const [backupFileText, setBackupFileText] = useState<string | null>(null);
  const [backupFileName, setBackupFileName] = useState<string>('');
  const [backupPassword, setBackupPassword] = useState('');
  const [confirmWipeOpen, setConfirmWipeOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const strength = evaluatePasswordStrength(password);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError('Master password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await onCreateVault(password, seedDemoData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not initialize encrypted vault.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password) {
      setError('Enter your Master Password to unlock.');
      return;
    }

    setBusy(true);
    try {
      await onUnlockVault(password);
      setPassword('');
    } catch (err) {
      if (err instanceof VaultCryptoError) {
        setError(err.message);
      } else {
        setError('Unable to decrypt vault. Verify your password.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setBackupFileText(text);
      setBackupFileName(file.name);
      setError(null);
    } catch {
      setError('Could not read selected backup file.');
    }
  };

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!backupFileText) {
      setError('Choose a .vault backup file first.');
      return;
    }
    if (!backupPassword) {
      setError('Enter the backup file password.');
      return;
    }

    setBusy(true);
    try {
      const decrypted = await parseAndDecryptBackupFile(backupFileText, backupPassword);
      await onRestoreBackup(decrypted, backupPassword);
    } catch (err) {
      if (err instanceof VaultCryptoError) {
        setError(err.message);
      } else {
        setError('Failed to decrypt backup file.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-zinc-50 px-4 py-8 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span className="font-display text-base font-semibold tracking-tight">
            Personal Digital Vault
          </span>
        </div>
        <PWAInstallButton compact />
      </div>

      <main className="mx-auto my-8 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
        {restoreMode ? (
          <form onSubmit={handleRestoreSubmit} className="space-y-5">
            <div>
              <h1 className="font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                Restore Encrypted Backup
              </h1>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                Import a <code className="font-mono text-xs">.vault</code> file and decrypt it
                with its backup password.
              </p>
            </div>

            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".vault,application/json"
                onChange={handleBackupFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 text-sm font-medium text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Upload className="h-4 w-4" />
                <span className="truncate">
                  {backupFileName ? backupFileName : 'Select .vault backup file'}
                </span>
              </button>
            </div>

            <FieldWrapper label="Backup Password" htmlFor="restorePassword" required>
              <SecretInput
                id="restorePassword"
                value={backupPassword}
                onChange={(e) => setBackupPassword(e.target.value)}
                placeholder="Enter backup passphrase"
                autoComplete="current-password"
              />
            </FieldWrapper>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {busy ? 'Decrypting backup...' : 'Decrypt & Restore Vault'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRestoreMode(false);
                  setError(null);
                }}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-zinc-200 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Back
              </button>
            </div>
          </form>
        ) : mode === 'setup' ? (
          <form onSubmit={handleSetupSubmit} className="space-y-5">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
                <KeyRound className="h-5 w-5" />
              </div>
              <h1 className="font-display mt-4 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                Create Master Password
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                Your vault is encrypted locally using AES-256-GCM and stored inside private
                browser storage hidden from device file managers.
              </p>
            </div>

            {legacyRecordCount > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                Found <strong className="font-semibold">{legacyRecordCount}</strong> existing
                records in LocalStorage. Setting a Master Password will encrypt and migrate
                them automatically, then remove plaintext copies.
              </div>
            )}

            <div className="space-y-4">
              <FieldWrapper label="Master Password" htmlFor="setupPassword" required>
                <SecretInput
                  id="setupPassword"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters recommended"
                  autoComplete="new-password"
                />
                {password && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={cn(
                            'h-1.5 rounded-full transition-colors',
                            strength.score >= step
                              ? strength.score <= 1
                                ? 'bg-red-500'
                                : strength.score === 2
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-600'
                              : 'bg-zinc-200 dark:bg-zinc-800'
                          )}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Strength: {strength.label}
                    </p>
                  </div>
                )}
              </FieldWrapper>

              <FieldWrapper label="Confirm Master Password" htmlFor="setupConfirm" required>
                <SecretInput
                  id="setupConfirm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter Master Password"
                  autoComplete="new-password"
                />
              </FieldWrapper>

              {legacyRecordCount === 0 && (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={seedDemoData}
                    onChange={(e) => setSeedDemoData(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                  />
                  <span>
                    Pre-fill with fictional sample records (41 entries) to test the vault right
                    away. You can clear or reset them anytime in Settings.
                  </span>
                </label>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {busy ? 'Encrypting & creating vault...' : 'Create Encrypted Vault'}
            </button>

            <div className="border-t border-zinc-200 pt-4 text-center dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setRestoreMode(true);
                  setError(null);
                }}
                className="text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Have an encrypted .vault backup? Restore it here
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleUnlockSubmit} className="space-y-5">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
                <Lock className="h-5 w-5" />
              </div>
              <h1 className="font-display mt-4 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                Unlock Personal Vault
              </h1>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                Enter your Master Password to decrypt your offline vault in memory.
              </p>
            </div>

            <FieldWrapper label="Master Password" htmlFor="unlockPassword" required>
              <SecretInput
                id="unlockPassword"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Master Password"
                autoComplete="current-password"
                autoFocus
                className={inputBaseClass}
              />
            </FieldWrapper>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {busy ? 'Deriving key & decrypting...' : 'Unlock Vault'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-4 text-xs dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setRestoreMode(true);
                  setError(null);
                }}
                className="font-medium text-zinc-600 hover:text-zinc-900 hover:underline dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                Restore .vault backup
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipeOpen(true)}
                className="inline-flex items-center gap-1 font-medium text-red-600 hover:underline dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset / Wipe Vault</span>
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-zinc-500 dark:text-zinc-400">
        Zero-knowledge AES-256-GCM encryption. If you forget your Master Password, encrypted
        records cannot be recovered without a backup.
      </footer>

      <ConfirmDialog
        isOpen={confirmWipeOpen}
        onClose={() => setConfirmWipeOpen(false)}
        onConfirm={() => {
          void onWipeVault();
          setPassword('');
          setError(null);
        }}
        title="Permanently wipe encrypted vault?"
        description="This deletes the encrypted vault stored on this device so you can set a new Master Password. All current records will be permanently lost unless you have a backup."
        confirmLabel="Wipe & Reset Vault"
      />
    </div>
  );
}

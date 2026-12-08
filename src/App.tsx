import { useCallback, useEffect, useRef, useState } from 'react';
import { BanksPage } from './app/banks/BanksPage';
import { DashboardPage } from './app/dashboard/DashboardPage';
import { NotesPage } from './app/notes/NotesPage';
import { PasswordsPage } from './app/passwords/PasswordsPage';
import { SecretCodesPage } from './app/secret-codes/SecretCodesPage';
import { SettingsPage } from './app/settings/SettingsPage';
import { SocialAccountsPage } from './app/social-accounts/SocialAccountsPage';
import { Header } from './components/Header';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/Toast';
import { VaultLockScreen } from './components/VaultLockScreen';
import { decryptVaultEnvelope, encryptVaultPayload } from './lib/crypto';
import {
  hasEncryptedVault,
  purgeLegacyLocalStorage,
  readEncryptedEnvelope,
  readLegacyLocalStorageSnapshot,
  wipeEncryptedVault,
  writeEncryptedEnvelope,
} from './lib/private-storage';
import {
  buildActivityEntry,
  createDemoVaultSnapshot,
  createEmptyVaultSnapshot,
  getStoredTheme,
  saveStoredTheme,
} from './lib/storage';
import type {
  ActivityAction,
  AutoLockMinutes,
  BankRecord,
  CollectionKey,
  NoteRecord,
  PasswordRecord,
  SecretCodeRecord,
  SocialAccountRecord,
  ThemeMode,
  ToastMessage,
  VaultRoute,
  VaultStateSnapshot,
} from './lib/types';
import { generateId } from './lib/utils';

const VALID_ROUTES: VaultRoute[] = [
  'dashboard',
  'banks',
  'passwords',
  'social-accounts',
  'secret-codes',
  'notes',
  'settings',
];

function parseRouteFromLocation(): VaultRoute {
  if (typeof window === 'undefined') return 'dashboard';
  const hashSegment = window.location.hash.replace(/^#\/?/, '').trim() as VaultRoute;
  if (VALID_ROUTES.includes(hashSegment)) return hashSegment;

  const pathSegment = window.location.pathname.replace(/^\/+/, '').split('/')[0] as VaultRoute;
  if (VALID_ROUTES.includes(pathSegment)) return pathSegment;

  return 'dashboard';
}

const ROUTE_PRIMARY_ACTION: Partial<Record<VaultRoute, string>> = {
  banks: 'Add Bank Detail',
  passwords: 'Add Password',
  'social-accounts': 'Add Social Account',
  'secret-codes': 'Add Secret Code',
  notes: 'Add Private Note',
};

type BootState = 'loading' | 'setup' | 'locked' | 'unlocked';

export default function App() {
  const [bootState, setBootState] = useState<BootState>('loading');
  const [legacySnapshot, setLegacySnapshot] = useState<VaultStateSnapshot | null>(null);
  const [activeRoute, setActiveRoute] = useState<VaultRoute>(() => parseRouteFromLocation());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [vault, setVault] = useState<VaultStateSnapshot | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [createTriggers, setCreateTriggers] = useState<Record<string, number>>({});

  // Master password kept strictly in memory only while unlocked
  const masterPasswordRef = useRef<string | null>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveStoredTheme(theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const exists = await hasEncryptedVault();
      if (!active) return;
      if (exists) {
        setBootState('locked');
      } else {
        const legacy = readLegacyLocalStorageSnapshot();
        setLegacySnapshot(legacy);
        setBootState('setup');
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveRoute(parseRouteFromLocation());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const persistSnapshotEncrypted = useCallback(
    (snapshot: VaultStateSnapshot, passwordOverride?: string): Promise<void> => {
      const password = passwordOverride ?? masterPasswordRef.current;
      if (!password) return Promise.resolve();

      const task = writeQueueRef.current.then(async () => {
        const envelope = await encryptVaultPayload(snapshot, password);
        await writeEncryptedEnvelope(envelope);
      });
      writeQueueRef.current = task.catch((err) => {
        console.error('Encrypted write failed:', err);
      });
      return task;
    },
    []
  );

  const lockVault = useCallback(
    (reason?: string) => {
      masterPasswordRef.current = null;
      setVault(null);
      setMobileMenuOpen(false);
      setBootState('locked');
      if (reason) {
        notify('info', 'Vault locked', reason);
      }
    },
    [notify]
  );

  // Auto-lock inactivity timer
  const autoLockMinutes: AutoLockMinutes = vault?.preferences?.autoLockMinutes ?? 5;

  useEffect(() => {
    if (bootState !== 'unlocked' || autoLockMinutes === 0) return;

    let timerId = window.setTimeout(
      () => lockVault(`Locked automatically after ${autoLockMinutes} min of inactivity.`),
      autoLockMinutes * 60_000
    );

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(
        () => lockVault(`Locked automatically after ${autoLockMinutes} min of inactivity.`),
        autoLockMinutes * 60_000
      );
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [bootState, autoLockMinutes, lockVault]);

  const handleCreateVault = useCallback(
    async (password: string, seedDemoData: boolean) => {
      let initialSnapshot: VaultStateSnapshot;
      if (legacySnapshot) {
        initialSnapshot = {
          ...legacySnapshot,
          activity: [
            buildActivityEntry('imported', 'system', 'Migrated existing records into AES-256 vault'),
            ...legacySnapshot.activity,
          ].slice(0, 30),
          preferences: {
            theme,
            autoLockMinutes: 5,
          },
        };
      } else if (seedDemoData) {
        initialSnapshot = createDemoVaultSnapshot(theme);
      } else {
        initialSnapshot = createEmptyVaultSnapshot(theme);
      }

      await persistSnapshotEncrypted(initialSnapshot, password);
      purgeLegacyLocalStorage();
      setLegacySnapshot(null);

      masterPasswordRef.current = password;
      setVault(initialSnapshot);
      setBootState('unlocked');
      notify(
        'success',
        'Encrypted vault created',
        'Stored locally in private device storage.'
      );
    },
    [legacySnapshot, persistSnapshotEncrypted, theme, notify]
  );

  const handleUnlockVault = useCallback(
    async (password: string) => {
      const envelope = await readEncryptedEnvelope();
      if (!envelope) {
        setBootState('setup');
        return;
      }
      const decrypted = await decryptVaultEnvelope(envelope, password);
      const unlockedSnapshot: VaultStateSnapshot = {
        ...decrypted,
        activity: [
          buildActivityEntry('unlocked', 'system', 'Vault unlocked'),
          ...decrypted.activity,
        ].slice(0, 30),
        preferences: decrypted.preferences ?? { theme, autoLockMinutes: 5 },
      };

      masterPasswordRef.current = password;
      if (unlockedSnapshot.preferences?.theme) {
        setTheme(unlockedSnapshot.preferences.theme);
      }
      setVault(unlockedSnapshot);
      setBootState('unlocked');
      void persistSnapshotEncrypted(unlockedSnapshot, password);
    },
    [persistSnapshotEncrypted, theme]
  );

  const handleRestoreFromLockScreen = useCallback(
    async (snapshot: VaultStateSnapshot, password: string) => {
      const restored: VaultStateSnapshot = {
        ...snapshot,
        activity: [
          buildActivityEntry('imported', 'system', 'Restored vault from .vault backup'),
          ...snapshot.activity,
        ].slice(0, 30),
        preferences: snapshot.preferences ?? { theme, autoLockMinutes: 5 },
      };

      await persistSnapshotEncrypted(restored, password);
      purgeLegacyLocalStorage();
      setLegacySnapshot(null);

      masterPasswordRef.current = password;
      if (restored.preferences?.theme) {
        setTheme(restored.preferences.theme);
      }
      setVault(restored);
      setBootState('unlocked');
      notify('success', 'Backup restored', 'Your encrypted vault is unlocked.');
    },
    [persistSnapshotEncrypted, theme, notify]
  );

  const handleWipeVault = useCallback(async () => {
    await wipeEncryptedVault();
    masterPasswordRef.current = null;
    setVault(null);
    setLegacySnapshot(null);
    setBootState('setup');
    notify('info', 'Vault wiped', 'Create a new Master Password to initialize a fresh vault.');
  }, [notify]);

  const mutateVault = useCallback(
    (
      updater: (prev: VaultStateSnapshot) => VaultStateSnapshot,
      activity?: { action: ActivityAction; collection: CollectionKey | 'system'; label: string }
    ) => {
      setVault((prev) => {
        if (!prev) return prev;
        const base = updater(prev);
        const next: VaultStateSnapshot = activity
          ? {
              ...base,
              activity: [
                buildActivityEntry(activity.action, activity.collection, activity.label),
                ...base.activity,
              ].slice(0, 30),
            }
          : base;
        void persistSnapshotEncrypted(next);
        return next;
      });
    },
    [persistSnapshotEncrypted]
  );

  const navigate = useCallback((route: VaultRoute) => {
    setActiveRoute(route);
    if (typeof window !== 'undefined') {
      const targetHash = `#/${route}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, []);

  const triggerCreateOnRoute = useCallback(
    (route: Exclude<VaultRoute, 'dashboard' | 'settings'>) => {
      navigate(route);
      setCreateTriggers((prev) => ({
        ...prev,
        [route]: (prev[route] ?? 0) + 1,
      }));
    },
    [navigate]
  );

  const handleThemeChange = useCallback(
    (nextTheme: ThemeMode) => {
      setTheme(nextTheme);
      mutateVault((prev) => ({
        ...prev,
        preferences: {
          autoLockMinutes: prev.preferences?.autoLockMinutes ?? 5,
          theme: nextTheme,
        },
      }));
    },
    [mutateVault]
  );

  const handleAutoLockChange = useCallback(
    (minutes: AutoLockMinutes) => {
      mutateVault((prev) => ({
        ...prev,
        preferences: {
          theme: prev.preferences?.theme ?? theme,
          autoLockMinutes: minutes,
        },
      }));
    },
    [mutateVault, theme]
  );

  const handleVerifyMasterPassword = useCallback((candidate: string): boolean => {
    return Boolean(masterPasswordRef.current) && candidate === masterPasswordRef.current;
  }, []);

  const handleChangeMasterPassword = useCallback(
    async (_currentPassword: string, newPassword: string) => {
      if (!vault) return;
      const updatedSnapshot: VaultStateSnapshot = {
        ...vault,
        activity: [
          buildActivityEntry('updated', 'system', 'Rotated Master Password'),
          ...vault.activity,
        ].slice(0, 30),
      };
      await persistSnapshotEncrypted(updatedSnapshot, newPassword);
      masterPasswordRef.current = newPassword;
      setVault(updatedSnapshot);
    },
    [vault, persistSnapshotEncrypted]
  );

  const handleImportSnapshot = useCallback(
    async (imported: VaultStateSnapshot, label: string) => {
      const next: VaultStateSnapshot = {
        ...imported,
        activity: [
          buildActivityEntry('imported', 'system', `Restored ${label}`),
          ...imported.activity,
        ].slice(0, 30),
        preferences: imported.preferences ?? {
          theme,
          autoLockMinutes,
        },
      };
      await persistSnapshotEncrypted(next);
      setVault(next);
    },
    [persistSnapshotEncrypted, theme, autoLockMinutes]
  );

  const handleResetDemoData = useCallback(() => {
    const demo = createDemoVaultSnapshot(theme);
    demo.preferences = { theme, autoLockMinutes };
    demo.activity = [
      buildActivityEntry('reset', 'system', 'Sample demo dataset loaded (41 records)'),
      ...demo.activity,
    ].slice(0, 30);
    setVault(demo);
    void persistSnapshotEncrypted(demo);
  }, [theme, autoLockMinutes, persistSnapshotEncrypted]);

  const handleClearAllRecords = useCallback(() => {
    const empty = createEmptyVaultSnapshot(theme);
    empty.preferences = { theme, autoLockMinutes };
    empty.activity = [buildActivityEntry('cleared', 'system', 'All vault collections cleared')];
    setVault(empty);
    void persistSnapshotEncrypted(empty);
  }, [theme, autoLockMinutes, persistSnapshotEncrypted]);

  if (bootState === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        Initializing encrypted vault...
      </div>
    );
  }

  if (bootState === 'setup' || bootState === 'locked' || !vault) {
    const legacyCount = legacySnapshot
      ? legacySnapshot.banks.length +
        legacySnapshot.passwords.length +
        legacySnapshot.socialAccounts.length +
        legacySnapshot.secretCodes.length +
        legacySnapshot.notes.length
      : 0;

    return (
      <>
        <VaultLockScreen
          mode={bootState === 'setup' ? 'setup' : 'unlock'}
          legacyRecordCount={legacyCount}
          onCreateVault={handleCreateVault}
          onUnlockVault={handleUnlockVault}
          onRestoreBackup={handleRestoreFromLockScreen}
          onWipeVault={handleWipeVault}
        />
        <OfflineIndicator />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const primaryActionLabel = ROUTE_PRIMARY_ACTION[activeRoute];
  const handleHeaderPrimaryAction =
    activeRoute !== 'dashboard' && activeRoute !== 'settings'
      ? () => triggerCreateOnRoute(activeRoute)
      : undefined;

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={navigate}
        onLockVault={() => lockVault('Vault locked manually.')}
        counts={{
          banks: vault.banks.length,
          passwords: vault.passwords.length,
          socialAccounts: vault.socialAccounts.length,
          secretCodes: vault.secretCodes.length,
          notes: vault.notes.length,
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeRoute={activeRoute}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onLockVault={() => lockVault('Vault locked manually.')}
          primaryActionLabel={primaryActionLabel}
          onPrimaryAction={handleHeaderPrimaryAction}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeRoute === 'dashboard' && (
            <DashboardPage
              vault={vault}
              onNavigate={navigate}
              onQuickCreate={triggerCreateOnRoute}
            />
          )}

          {activeRoute === 'banks' && (
            <BanksPage
              records={vault.banks}
              onCreate={(record: BankRecord, label: string) =>
                mutateVault(
                  (prev) => ({ ...prev, banks: [record, ...prev.banks] }),
                  { action: 'created', collection: 'banks', label }
                )
              }
              onUpdate={(record: BankRecord, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    banks: prev.banks.map((b) => (b.id === record.id ? record : b)),
                  }),
                  { action: 'updated', collection: 'banks', label }
                )
              }
              onDelete={(id: string, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    banks: prev.banks.filter((b) => b.id !== id),
                  }),
                  { action: 'deleted', collection: 'banks', label }
                )
              }
              onLogCopy={(label) =>
                mutateVault((prev) => prev, {
                  action: 'copied',
                  collection: 'banks',
                  label,
                })
              }
              onNotify={notify}
              openCreateTrigger={createTriggers.banks}
            />
          )}

          {activeRoute === 'passwords' && (
            <PasswordsPage
              records={vault.passwords}
              onCreate={(record: PasswordRecord, label: string) =>
                mutateVault(
                  (prev) => ({ ...prev, passwords: [record, ...prev.passwords] }),
                  { action: 'created', collection: 'passwords', label }
                )
              }
              onUpdate={(record: PasswordRecord, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    passwords: prev.passwords.map((p) => (p.id === record.id ? record : p)),
                  }),
                  { action: 'updated', collection: 'passwords', label }
                )
              }
              onDelete={(id: string, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    passwords: prev.passwords.filter((p) => p.id !== id),
                  }),
                  { action: 'deleted', collection: 'passwords', label }
                )
              }
              onLogCopy={(label) =>
                mutateVault((prev) => prev, {
                  action: 'copied',
                  collection: 'passwords',
                  label,
                })
              }
              onNotify={notify}
              openCreateTrigger={createTriggers.passwords}
            />
          )}

          {activeRoute === 'social-accounts' && (
            <SocialAccountsPage
              records={vault.socialAccounts}
              onCreate={(record: SocialAccountRecord, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    socialAccounts: [record, ...prev.socialAccounts],
                  }),
                  { action: 'created', collection: 'socialAccounts', label }
                )
              }
              onUpdate={(record: SocialAccountRecord, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    socialAccounts: prev.socialAccounts.map((s) =>
                      s.id === record.id ? record : s
                    ),
                  }),
                  { action: 'updated', collection: 'socialAccounts', label }
                )
              }
              onDelete={(id: string, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    socialAccounts: prev.socialAccounts.filter((s) => s.id !== id),
                  }),
                  { action: 'deleted', collection: 'socialAccounts', label }
                )
              }
              onLogCopy={(label) =>
                mutateVault((prev) => prev, {
                  action: 'copied',
                  collection: 'socialAccounts',
                  label,
                })
              }
              onNotify={notify}
              openCreateTrigger={createTriggers['social-accounts']}
            />
          )}

          {activeRoute === 'secret-codes' && (
            <SecretCodesPage
              records={vault.secretCodes}
              onCreate={(record: SecretCodeRecord, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    secretCodes: [record, ...prev.secretCodes],
                  }),
                  { action: 'created', collection: 'secretCodes', label }
                )
              }
              onUpdate={(record: SecretCodeRecord, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    secretCodes: prev.secretCodes.map((c) =>
                      c.id === record.id ? record : c
                    ),
                  }),
                  { action: 'updated', collection: 'secretCodes', label }
                )
              }
              onDelete={(id: string, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    secretCodes: prev.secretCodes.filter((c) => c.id !== id),
                  }),
                  { action: 'deleted', collection: 'secretCodes', label }
                )
              }
              onLogCopy={(label) =>
                mutateVault((prev) => prev, {
                  action: 'copied',
                  collection: 'secretCodes',
                  label,
                })
              }
              onNotify={notify}
              openCreateTrigger={createTriggers['secret-codes']}
            />
          )}

          {activeRoute === 'notes' && (
            <NotesPage
              records={vault.notes}
              onCreate={(record: NoteRecord, label: string) =>
                mutateVault(
                  (prev) => ({ ...prev, notes: [record, ...prev.notes] }),
                  { action: 'created', collection: 'notes', label }
                )
              }
              onUpdate={(record: NoteRecord, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    notes: prev.notes.map((n) => (n.id === record.id ? record : n)),
                  }),
                  { action: 'updated', collection: 'notes', label }
                )
              }
              onDelete={(id: string, label: string) =>
                mutateVault(
                  (prev) => ({
                    ...prev,
                    notes: prev.notes.filter((n) => n.id !== id),
                  }),
                  { action: 'deleted', collection: 'notes', label }
                )
              }
              onLogCopy={(label) =>
                mutateVault((prev) => prev, {
                  action: 'copied',
                  collection: 'notes',
                  label,
                })
              }
              onNotify={notify}
              openCreateTrigger={createTriggers.notes}
            />
          )}

          {activeRoute === 'settings' && (
            <SettingsPage
              theme={theme}
              onThemeChange={handleThemeChange}
              autoLockMinutes={autoLockMinutes}
              onAutoLockChange={handleAutoLockChange}
              vault={vault}
              onVerifyMasterPassword={handleVerifyMasterPassword}
              onChangeMasterPassword={handleChangeMasterPassword}
              onLockVault={() => lockVault('Vault locked manually.')}
              onExportLogged={(formatLabel) =>
                mutateVault((prev) => prev, {
                  action: 'exported',
                  collection: 'system',
                  label: formatLabel,
                })
              }
              onImportSnapshot={handleImportSnapshot}
              onResetDemoData={handleResetDemoData}
              onClearAllRecords={handleClearAllRecords}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <OfflineIndicator />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

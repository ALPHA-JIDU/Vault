import {
  createDemoBanks,
  createDemoNotes,
  createDemoPasswords,
  createDemoSecretCodes,
  createDemoSocialAccounts,
  createInitialDemoActivity,
} from './demo-data';
import type {
  ActivityAction,
  ActivityItem,
  CollectionKey,
  ThemeMode,
  VaultStateSnapshot,
} from './types';
import { generateId } from './utils';

const THEME_KEY = 'vault_theme';

export function createDemoVaultSnapshot(theme: ThemeMode = 'light'): VaultStateSnapshot {
  return {
    banks: createDemoBanks(),
    passwords: createDemoPasswords(),
    socialAccounts: createDemoSocialAccounts(),
    secretCodes: createDemoSecretCodes(),
    notes: createDemoNotes(),
    activity: createInitialDemoActivity(),
    preferences: {
      theme,
      autoLockMinutes: 5,
    },
  };
}

export function createEmptyVaultSnapshot(theme: ThemeMode = 'light'): VaultStateSnapshot {
  return {
    banks: [],
    passwords: [],
    socialAccounts: [],
    secretCodes: [],
    notes: [],
    activity: [],
    preferences: {
      theme,
      autoLockMinutes: 5,
    },
  };
}

export function buildActivityEntry(
  action: ActivityAction,
  collection: CollectionKey | 'system',
  label: string
): ActivityItem {
  return {
    id: generateId('act'),
    action,
    collection,
    label,
    timestamp: new Date().toISOString(),
  };
}

export function getStoredTheme(): ThemeMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'light';
    return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveStoredTheme(theme: ThemeMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

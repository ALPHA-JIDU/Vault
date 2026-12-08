import React from 'react';
import { Lock, Menu, Plus } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import type { VaultRoute } from '../lib/types';

interface HeaderProps {
  activeRoute: VaultRoute;
  onOpenMobileMenu: () => void;
  onLockVault: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
}

const ROUTE_TITLES: Record<VaultRoute, string> = {
  dashboard: 'Dashboard',
  banks: 'Bank Details',
  passwords: 'Password Manager',
  'social-accounts': 'Social Accounts',
  'secret-codes': 'Secret Codes',
  notes: 'Private Notes',
  settings: 'Settings',
};

export function Header({
  activeRoute,
  onOpenMobileMenu,
  onLockVault,
  primaryActionLabel,
  onPrimaryAction,
}: HeaderProps) {
  const title = ROUTE_TITLES[activeRoute];

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-zinc-800 dark:bg-zinc-900/95">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 lg:hidden dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-zinc-400 sm:inline whitespace-nowrap dark:text-zinc-500">
            Personal Digital Vault
          </span>
          <span className="hidden text-zinc-300 sm:inline dark:text-zinc-700" aria-hidden="true">
            /
          </span>
          <h1 className="font-display truncate text-base font-semibold tracking-tight text-zinc-900 sm:text-lg dark:text-zinc-100">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <PWAInstallButton compact className="hidden sm:inline-flex" />

        <button
          type="button"
          onClick={onLockVault}
          aria-label="Lock vault"
          title="Lock vault"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Lock</span>
        </button>

        {primaryActionLabel && onPrimaryAction && (
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 dark:focus-visible:ring-zinc-100"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{primaryActionLabel}</span>
            <span className="sm:hidden">Add</span>
          </button>
        )}
      </div>
    </header>
  );
}

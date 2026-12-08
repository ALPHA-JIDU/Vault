import React from 'react';
import {
  FileText,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Lock,
  LockKeyhole,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { VaultRoute } from '../lib/types';
import { cn } from '../lib/utils';

export interface NavItemConfig {
  id: VaultRoute;
  label: string;
  count?: number;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarProps {
  activeRoute: VaultRoute;
  onNavigate: (route: VaultRoute) => void;
  onLockVault: () => void;
  counts: {
    banks: number;
    passwords: number;
    socialAccounts: number;
    secretCodes: number;
    notes: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeRoute,
  onNavigate,
  onLockVault,
  counts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: NavItemConfig[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'banks', label: 'Bank Details', count: counts.banks, icon: Landmark },
    { id: 'passwords', label: 'Password Manager', count: counts.passwords, icon: KeyRound },
    { id: 'social-accounts', label: 'Social Accounts', count: counts.socialAccounts, icon: Users },
    { id: 'secret-codes', label: 'Secret Codes', count: counts.secretCodes, icon: LockKeyhole },
    { id: 'notes', label: 'Private Notes', count: counts.notes, icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSelect = (route: VaultRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-zinc-900">
      <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-5 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 rounded-md dark:focus-visible:ring-zinc-100"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span className="font-display text-base font-semibold tracking-tight text-zinc-900 whitespace-nowrap dark:text-zinc-100">
            Personal Vault
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4 pb-2">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-300">
          <div className="font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            AES-256 Encrypted
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
            Offline private storage · Hidden from file managers
          </p>
        </div>
      </div>

      <nav aria-label="Vault navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100',
                isActive
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
              )}
            >
              <span className="flex items-center gap-3 whitespace-nowrap">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={cn(
                    'font-mono text-xs tabular-nums',
                    isActive
                      ? 'text-zinc-300 dark:text-zinc-600'
                      : 'text-zinc-400 dark:text-zinc-500'
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLockVault();
          }}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          <Lock className="h-4 w-4" />
          <span>Lock Vault</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 lg:block dark:border-zinc-800">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-72 max-w-[82vw] border-r border-zinc-200 shadow-xl dark:border-zinc-800">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}

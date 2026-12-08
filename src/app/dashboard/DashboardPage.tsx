import React, { useMemo } from 'react';
import {
  ArrowRight,
  Clock,
  FileText,
  KeyRound,
  Landmark,
  Layers,
  LockKeyhole,
  Plus,
  Users,
} from 'lucide-react';
import { StatCard } from '../../components/StatCard';
import type { VaultRoute, VaultStateSnapshot } from '../../lib/types';
import { formatDate, formatRelativeTime, getCollectionLabel } from '../../lib/utils';

interface DashboardPageProps {
  vault: VaultStateSnapshot;
  onNavigate: (route: VaultRoute) => void;
  onQuickCreate: (route: Exclude<VaultRoute, 'dashboard' | 'settings'>) => void;
}

interface RecentRecordSummary {
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  route: Exclude<VaultRoute, 'dashboard' | 'settings'>;
  createdAt: string;
}

export function DashboardPage({
  vault,
  onNavigate,
  onQuickCreate,
}: DashboardPageProps) {
  const totalRecords =
    vault.banks.length +
    vault.passwords.length +
    vault.socialAccounts.length +
    vault.secretCodes.length +
    vault.notes.length;

  const recentRecords = useMemo<RecentRecordSummary[]>(() => {
    const combined: RecentRecordSummary[] = [
      ...vault.banks.map((b) => ({
        id: b.id,
        title: b.bankName,
        subtitle: `${b.accountType} · ${b.cardNickname || b.accountHolder}`,
        categoryLabel: 'Bank Details',
        route: 'banks' as const,
        createdAt: b.createdAt,
      })),
      ...vault.passwords.map((p) => ({
        id: p.id,
        title: p.website,
        subtitle: `${p.category} · ${p.email || p.username}`,
        categoryLabel: 'Password Manager',
        route: 'passwords' as const,
        createdAt: p.createdAt,
      })),
      ...vault.socialAccounts.map((s) => ({
        id: s.id,
        title: `${s.platform} (${s.username})`,
        subtitle: s.email,
        categoryLabel: 'Social Accounts',
        route: 'social-accounts' as const,
        createdAt: s.createdAt,
      })),
      ...vault.secretCodes.map((c) => ({
        id: c.id,
        title: c.title,
        subtitle: `${c.category} · ${c.service}`,
        categoryLabel: 'Secret Codes',
        route: 'secret-codes' as const,
        createdAt: c.createdAt,
      })),
      ...vault.notes.map((n) => ({
        id: n.id,
        title: n.title,
        subtitle: n.category,
        categoryLabel: 'Private Notes',
        route: 'notes' as const,
        createdAt: n.createdAt,
      })),
    ];

    return combined
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  }, [vault]);

  const recentActivity = vault.activity.slice(0, 7);

  const quickActions: Array<{
    label: string;
    route: Exclude<VaultRoute, 'dashboard' | 'settings'>;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { label: 'Add Bank Detail', route: 'banks', icon: Landmark },
    { label: 'Add Password', route: 'passwords', icon: KeyRound },
    { label: 'Add Social Account', route: 'social-accounts', icon: Users },
    { label: 'Add Secret Code', route: 'secret-codes', icon: LockKeyhole },
    { label: 'Add Private Note', route: 'notes', icon: FileText },
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 text-balance dark:text-zinc-100">
              Welcome back to your Personal Digital Vault
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Manage your bank details, passwords, social accounts, recovery codes, and private
              notes completely offline. All records are encrypted locally with AES-256-GCM inside
              private device storage hidden from file managers.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.route}
                  type="button"
                  onClick={() => onQuickCreate(action.route)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:border-zinc-300 hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                  <Icon className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" />
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section aria-label="Vault statistics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="Total Records"
            value={totalRecords}
            helperText="Across 5 modules"
            icon={Layers}
            emphasized
          />
          <StatCard
            label="Bank Details"
            value={vault.banks.length}
            helperText="View accounts"
            icon={Landmark}
            onClick={() => onNavigate('banks')}
          />
          <StatCard
            label="Passwords"
            value={vault.passwords.length}
            helperText="Open manager"
            icon={KeyRound}
            onClick={() => onNavigate('passwords')}
          />
          <StatCard
            label="Social Accounts"
            value={vault.socialAccounts.length}
            helperText="View profiles"
            icon={Users}
            onClick={() => onNavigate('social-accounts')}
          />
          <StatCard
            label="Secret Codes"
            value={vault.secretCodes.length}
            helperText="View codes"
            icon={LockKeyhole}
            onClick={() => onNavigate('secret-codes')}
          />
          <StatCard
            label="Private Notes"
            value={vault.notes.length}
            helperText="Read notes"
            icon={FileText}
            onClick={() => onNavigate('notes')}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-zinc-200 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Recently Added Records
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Latest entries created across all vault categories
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {recentRecords.length} shown
            </span>
          </div>

          {recentRecords.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No vault records yet
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Use the quick actions above or restore demo records in Settings.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {recentRecords.map((item) => (
                <li key={`${item.route}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors duration-100 hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {item.title}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                        <span>{item.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.subtitle}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="hidden font-mono text-xs text-zinc-400 tabular-nums sm:inline dark:text-zinc-500">
                        {formatDate(item.createdAt)}
                      </span>
                      <ArrowRight className="h-4 w-4 text-zinc-400" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Recent Activity
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Automatic audit trail of vault updates
              </p>
            </div>
            <Clock className="h-4 w-4 text-zinc-400" />
          </div>

          {recentActivity.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No recent activity
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Create, edit, copy, or delete a record to log activity here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {recentActivity.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-zinc-900 dark:text-zinc-100">
                      <span className="font-medium capitalize">{entry.action}</span>{' '}
                      <span className="text-zinc-600 dark:text-zinc-300">{entry.label}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {getCollectionLabel(entry.collection)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-zinc-400 tabular-nums dark:text-zinc-500">
                    {formatRelativeTime(entry.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

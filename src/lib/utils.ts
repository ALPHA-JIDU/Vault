import type { CollectionKey } from './types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function generateId(prefix = 'rec'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown date';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown time';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Just now';
  }
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDate(isoString);
}

export function maskSecret(value: string, visibleTail = 4): string {
  if (!value) return '—';
  if (value.length <= visibleTail) {
    return '•'.repeat(Math.max(4, value.length));
  }
  const tail = value.slice(-visibleTail);
  return `${'•'.repeat(Math.min(10, Math.max(4, value.length - visibleTail)))} ${tail}`;
}

export function maskPassword(value: string): string {
  if (!value) return '—';
  return '•'.repeat(Math.min(14, Math.max(8, value.length)));
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidUrlInput(rawUrl: string): boolean {
  if (!rawUrl.trim()) return false;
  return sanitizeExternalUrl(rawUrl) !== null;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function generateDemoPassword(length = 16): string {
  const randomDigits = Math.floor(10000 + Math.random() * 89999);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  let suffix = '';
  for (let i = 0; i < Math.max(6, length - 10); i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `DEMO-${randomDigits}-${suffix}`;
}

export function getCollectionLabel(collection: CollectionKey | 'system'): string {
  switch (collection) {
    case 'banks':
      return 'Bank Details';
    case 'passwords':
      return 'Password Manager';
    case 'socialAccounts':
      return 'Social Accounts';
    case 'secretCodes':
      return 'Secret Codes';
    case 'notes':
      return 'Private Notes';
    case 'system':
      return 'Vault System';
  }
}

import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  decryptVaultEnvelope,
  encryptVaultPayload,
  isValidEncryptedEnvelope,
  VaultCryptoError,
} from './crypto';
import type { VaultStateSnapshot } from './types';

async function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    const { uri } = await Filesystem.getUri({
      path: filename,
      directory: Directory.Cache,
    });
    await Share.share({
      title: filename,
      text: `Personal Digital Vault export (${filename})`,
      url: uri,
      dialogTitle: 'Save or share exported vault file',
    });
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function exportEncryptedVaultFile(
  vault: VaultStateSnapshot,
  passphrase: string
): Promise<void> {
  const envelope = await encryptVaultPayload(vault, passphrase);
  await triggerFileDownload(
    JSON.stringify(envelope, null, 2),
    `personal-digital-vault-${dateStamp()}.vault`,
    'application/octet-stream'
  );
}

export async function exportPlainJsonFile(vault: VaultStateSnapshot): Promise<void> {
  const payload = {
    app: 'Personal Digital Vault',
    exportedAt: new Date().toISOString(),
    warning: 'UNENCRYPTED EXPORT - STORE SECURELY',
    collections: {
      banks: vault.banks,
      passwords: vault.passwords,
      socialAccounts: vault.socialAccounts,
      secretCodes: vault.secretCodes,
      notes: vault.notes,
    },
  };
  await triggerFileDownload(
    JSON.stringify(payload, null, 2),
    `personal-digital-vault-${dateStamp()}.json`,
    'application/json'
  );
}

export async function exportPlainTxtFile(vault: VaultStateSnapshot): Promise<void> {
  const lines: string[] = [];
  const hr = '------------------------------------------------------------';

  lines.push('PERSONAL DIGITAL VAULT - UNENCRYPTED TEXT EXPORT');
  lines.push(`Exported: ${new Date().toLocaleString()}`);
  lines.push(
    `Totals: ${vault.banks.length} Banks | ${vault.passwords.length} Passwords | ${vault.socialAccounts.length} Social | ${vault.secretCodes.length} Codes | ${vault.notes.length} Notes`
  );
  lines.push('WARNING: This file contains plaintext data. Keep it secure.');
  lines.push('');

  lines.push('=== 1. BANK DETAILS ===');
  if (vault.banks.length === 0) {
    lines.push('(No bank records)');
  } else {
    vault.banks.forEach((b, i) => {
      lines.push(hr);
      lines.push(`[${i + 1}] ${b.bankName} (${b.accountType})`);
      lines.push(`Account Holder : ${b.accountHolder}`);
      lines.push(`Account Number : ${b.accountNumber}`);
      lines.push(`Routing Number : ${b.routingNumber}`);
      lines.push(`Branch         : ${b.branch || '-'}`);
      lines.push(
        `Card           : ${b.cardNickname || '-'} (${b.cardType}${b.expiry ? `, Exp ${b.expiry}` : ''})`
      );
      lines.push(`Notes          : ${b.notes || '-'}`);
    });
  }
  lines.push('');

  lines.push('=== 2. PASSWORD MANAGER ===');
  if (vault.passwords.length === 0) {
    lines.push('(No password records)');
  } else {
    vault.passwords.forEach((p, i) => {
      lines.push(hr);
      lines.push(`[${i + 1}] ${p.website} (${p.category})`);
      lines.push(`URL      : ${p.url}`);
      lines.push(`Username : ${p.username || '-'}`);
      lines.push(`Email    : ${p.email || '-'}`);
      lines.push(`Password : ${p.password}`);
      lines.push(`Notes    : ${p.notes || '-'}`);
    });
  }
  lines.push('');

  lines.push('=== 3. SOCIAL ACCOUNTS ===');
  if (vault.socialAccounts.length === 0) {
    lines.push('(No social account records)');
  } else {
    vault.socialAccounts.forEach((s, i) => {
      lines.push(hr);
      lines.push(`[${i + 1}] ${s.platform} (${s.username})`);
      lines.push(`Profile URL    : ${s.profileUrl || '-'}`);
      lines.push(`Email          : ${s.email}`);
      lines.push(`Password       : ${s.password}`);
      lines.push(`Recovery Email : ${s.recoveryEmail || '-'}`);
      lines.push(`Phone          : ${s.phone || '-'}`);
      lines.push(`Notes          : ${s.notes || '-'}`);
    });
  }
  lines.push('');

  lines.push('=== 4. SECRET CODES ===');
  if (vault.secretCodes.length === 0) {
    lines.push('(No secret code records)');
  } else {
    vault.secretCodes.forEach((c, i) => {
      lines.push(hr);
      lines.push(`[${i + 1}] ${c.title} (${c.category})`);
      lines.push(`Service     : ${c.service}`);
      lines.push(`Code Value  : ${c.value}`);
      lines.push(`Description : ${c.description || '-'}`);
      lines.push(`Notes       : ${c.notes || '-'}`);
    });
  }
  lines.push('');

  lines.push('=== 5. PRIVATE NOTES ===');
  if (vault.notes.length === 0) {
    lines.push('(No private notes)');
  } else {
    vault.notes.forEach((n, i) => {
      lines.push(hr);
      lines.push(`[${i + 1}] ${n.title} (${n.category})`);
      lines.push(`Tags    : ${n.tags.join(', ') || '-'}`);
      lines.push(`Updated : ${n.updatedAt}`);
      lines.push('Content :');
      lines.push(n.description);
    });
  }

  await triggerFileDownload(
    lines.join('\n'),
    `personal-digital-vault-${dateStamp()}.txt`,
    'text/plain;charset=utf-8'
  );
}

function csvCell(value: string): string {
  const safe = value ?? '';
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function exportPlainCsvFile(vault: VaultStateSnapshot): Promise<void> {
  const headers = [
    'Collection',
    'Title',
    'Primary_Identifier',
    'Secondary_Identifier',
    'Secret_Value',
    'Category_Or_Type',
    'URL',
    'Recovery_Or_Routing',
    'Branch_Or_Phone',
    'Expiry',
    'Tags',
    'Notes',
    'Created_At',
    'Updated_At',
  ];

  const rows: string[][] = [headers];

  vault.banks.forEach((b) => {
    rows.push([
      'Bank Details',
      b.bankName,
      b.accountHolder,
      b.cardNickname,
      b.accountNumber,
      `${b.accountType} / ${b.cardType}`,
      '',
      b.routingNumber,
      b.branch,
      b.expiry,
      '',
      b.notes,
      b.createdAt,
      b.updatedAt,
    ]);
  });

  vault.passwords.forEach((p) => {
    rows.push([
      'Password Manager',
      p.website,
      p.username,
      p.email,
      p.password,
      p.category,
      p.url,
      '',
      '',
      '',
      '',
      p.notes,
      p.createdAt,
      p.updatedAt,
    ]);
  });

  vault.socialAccounts.forEach((s) => {
    rows.push([
      'Social Accounts',
      s.platform,
      s.username,
      s.email,
      s.password,
      s.platform,
      s.profileUrl,
      s.recoveryEmail,
      s.phone,
      '',
      '',
      s.notes,
      s.createdAt,
      s.updatedAt,
    ]);
  });

  vault.secretCodes.forEach((c) => {
    rows.push([
      'Secret Codes',
      c.title,
      c.service,
      c.description,
      c.value,
      c.category,
      '',
      '',
      '',
      '',
      '',
      c.notes,
      c.createdAt,
      c.updatedAt,
    ]);
  });

  vault.notes.forEach((n) => {
    rows.push([
      'Private Notes',
      n.title,
      n.category,
      '',
      '',
      n.category,
      '',
      '',
      '',
      '',
      n.tags.join('; '),
      n.description,
      n.createdAt,
      n.updatedAt,
    ]);
  });

  const csvText = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  await triggerFileDownload(
    csvText,
    `personal-digital-vault-${dateStamp()}.csv`,
    'text/csv;charset=utf-8'
  );
}

export async function parseAndDecryptBackupFile(
  rawText: string,
  passphrase: string
): Promise<VaultStateSnapshot> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new VaultCryptoError('CORRUPTED_DATA', 'The selected file is not a valid .vault backup.');
  }

  if (!isValidEncryptedEnvelope(parsed)) {
    throw new VaultCryptoError(
      'CORRUPTED_DATA',
      'Unrecognized backup format. Expected an encrypted .vault file.'
    );
  }

  return decryptVaultEnvelope(parsed, passphrase);
}

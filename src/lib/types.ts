export type VaultRoute =
  | 'dashboard'
  | 'banks'
  | 'passwords'
  | 'social-accounts'
  | 'secret-codes'
  | 'notes'
  | 'settings';

export type CollectionKey =
  | 'banks'
  | 'passwords'
  | 'socialAccounts'
  | 'secretCodes'
  | 'notes';

export type ThemeMode = 'light' | 'dark';

export type AutoLockMinutes = 1 | 5 | 15 | 0;

export type StorageBackendType = 'android-private' | 'opfs' | 'indexeddb';

export type BankAccountType =
  | 'Checking'
  | 'Savings'
  | 'Business'
  | 'Credit'
  | 'Investment';

export type CardType = 'Debit' | 'Credit' | 'Virtual' | 'None';

export interface BankRecord {
  id: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  accountType: BankAccountType;
  branch: string;
  routingNumber: string;
  cardNickname: string;
  cardType: CardType;
  expiry: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type PasswordCategory =
  | 'Finance'
  | 'Work'
  | 'Shopping'
  | 'Developer'
  | 'Entertainment'
  | 'Utilities'
  | 'Other';

export interface PasswordRecord {
  id: string;
  website: string;
  url: string;
  username: string;
  email: string;
  password: string;
  category: PasswordCategory;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type SocialPlatform =
  | 'Facebook'
  | 'Instagram'
  | 'Google'
  | 'LinkedIn'
  | 'X'
  | 'TikTok'
  | 'GitHub'
  | 'Discord'
  | 'Other';

export interface SocialAccountRecord {
  id: string;
  platform: SocialPlatform;
  profileUrl: string;
  username: string;
  email: string;
  password: string;
  recoveryEmail: string;
  phone: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type SecretCodeCategory =
  | '2FA Backup'
  | 'Recovery Key'
  | 'PIN'
  | 'Access Token'
  | 'License Key'
  | 'Safe Combination';

export interface SecretCodeRecord {
  id: string;
  title: string;
  value: string;
  category: SecretCodeCategory;
  service: string;
  description: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type NoteCategory =
  | 'Personal'
  | 'Finance'
  | 'Security'
  | 'Work'
  | 'Travel'
  | 'Legal';

export interface NoteRecord {
  id: string;
  title: string;
  description: string;
  category: NoteCategory;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type ActivityAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'copied'
  | 'reset'
  | 'cleared'
  | 'unlocked'
  | 'exported'
  | 'imported';

export interface ActivityItem {
  id: string;
  action: ActivityAction;
  collection: CollectionKey | 'system';
  label: string;
  timestamp: string;
}

export type AnyVaultRecord =
  | BankRecord
  | PasswordRecord
  | SocialAccountRecord
  | SecretCodeRecord
  | NoteRecord;

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'error';
  title: string;
  description?: string;
}

export interface VaultPreferences {
  theme: ThemeMode;
  autoLockMinutes: AutoLockMinutes;
}

export interface VaultStateSnapshot {
  banks: BankRecord[];
  passwords: PasswordRecord[];
  socialAccounts: SocialAccountRecord[];
  secretCodes: SecretCodeRecord[];
  notes: NoteRecord[];
  activity: ActivityItem[];
  preferences?: VaultPreferences;
}

export interface EncryptedVaultEnvelope {
  version: 1;
  app: 'PersonalDigitalVault';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  cipher: 'AES-256-GCM';
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export interface StorageDiagnostics {
  backend: StorageBackendType;
  persisted: boolean;
  bytesUsed: number;
  updatedAt: string | null;
}

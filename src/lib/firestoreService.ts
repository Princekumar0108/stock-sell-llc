import { DEFAULT_SETTINGS } from '../data/defaults.ts';
import type {
  ActivityLog,
  AdminUser,
  Appointment,
  BlogPost,
  CmsConfig,
  Customer,
  InvoiceRecord,
  Lead,
  NotificationLog,
  PaymentRecord,
  Project,
  SourcingRequest,
  Supplier,
  SystemSettings,
  TranslationRequest,
} from '../types/platform.ts';
import { apiFetch, emitStoreTopic, getAuthUser } from './serverClient.ts';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function generateCode(prefix: string): string {
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${year}-${num}`;
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (!rows.length) return;
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  const escapeCell = (val: unknown): string => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
      if ('toDate' in (val as Record<string, unknown>) && typeof (val as { toDate: () => Date }).toDate === 'function') {
        return `"${(val as { toDate: () => Date }).toDate().toISOString()}"`;
      }
      return `"${JSON.stringify(val).replace(/"/g, '""')}"`;
    }
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime())
      ? ts
      : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return '—';
}

export function timestampToMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'string') {
    const ms = Date.parse(ts);
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function logAdminActivity(
  _actorRole: string,
  action: string,
  targetCollection: string,
  targetId?: string,
  details?: string,
): Promise<void> {
  const user = getAuthUser();
  if (!user) return;
  try {
    await apiFetch('/api/admin/records/activity_logs', {
      method: 'POST',
      body: JSON.stringify({
        actionLabel: action,
        data: {
          actorUid: user.uid,
          actorEmail: 'Admin PIN',
          actorRole: 'Super Admin',
          action,
          targetCollection,
          targetId: targetId || '',
          details: (details || '').slice(0, 500),
        },
      }),
    });
    emitStoreTopic('activity_logs');
  } catch (err) {
    console.warn('Activity log skipped:', err);
  }
}

export async function ensureInitialCatalogSeeded(): Promise<boolean> {
  try {
    const res = await apiFetch<{ seeded: boolean }>('/api/admin/seed-catalog', {
      method: 'POST',
    });
    if (res.seeded) {
      emitStoreTopic('settings');
    }
    return res.seeded;
  } catch {
    return false;
  }
}

export async function saveAdminRecord<T extends Record<string, unknown>>(
  collectionName: string,
  id: string | null,
  data: T,
  _actorRole: string,
  actionLabel: string,
): Promise<string> {
  const res = await apiFetch<{ id: string }>(`/api/admin/records/${encodeURIComponent(collectionName)}`, {
    method: 'POST',
    body: JSON.stringify({
      id: id || undefined,
      data,
      merge: Boolean(id),
      actionLabel,
    }),
  });
  emitStoreTopic(collectionName);
  emitStoreTopic('activity_logs');
  return res.id;
}

export async function upsertCatalogDoc<T extends Record<string, unknown>>(
  collectionName: 'packages' | 'services' | 'manufacturing_lines' | 'translation_rates',
  id: string,
  data: T,
  _actorRole: string,
  actionLabel: string,
): Promise<void> {
  await apiFetch(`/api/admin/records/${encodeURIComponent(collectionName)}`, {
    method: 'POST',
    body: JSON.stringify({
      id,
      data,
      merge: true,
      actionLabel,
    }),
  });
  emitStoreTopic(collectionName);
  emitStoreTopic('activity_logs');
}

export async function deleteAdminRecord(
  collectionName: string,
  id: string,
  _actorRole: string,
  actionLabel: string,
): Promise<void> {
  await apiFetch(
    `/api/admin/records/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      body: JSON.stringify({ actionLabel }),
    },
  );
  emitStoreTopic(collectionName);
  emitStoreTopic('activity_logs');
}

export async function saveCmsDraftOrPublish(
  mode: 'draft' | 'live',
  config: CmsConfig,
  _actorRole: string,
  versionLabel?: string,
): Promise<void> {
  await apiFetch(`/api/admin/cms/${mode}`, {
    method: 'POST',
    body: JSON.stringify({ config, versionLabel }),
  });
  emitStoreTopic('cms_config');
  emitStoreTopic('cms_revisions');
  emitStoreTopic('activity_logs');
}

export async function sendAdminNotification(
  input: Omit<NotificationLog, 'id' | 'createdAt'>,
  _actorRole: string,
): Promise<string> {
  const res = await apiFetch<{ id: string }>('/api/admin/records/notifications', {
    method: 'POST',
    body: JSON.stringify({
      data: {
        ...input,
        sentBy: 'admin',
      },
      merge: false,
      actionLabel: `Sent ${input.channel} (${input.templateType})`,
    }),
  });
  emitStoreTopic('notifications');
  emitStoreTopic('activity_logs');
  return res.id;
}

export async function saveStaffMember(input: {
  uid?: string;
  email: string;
  name: string;
  role: string;
  department: string;
}): Promise<string> {
  const id = input.uid || makeId('stf');
  await saveAdminRecord(
    'admins',
    id,
    {
      uid: id,
      email: input.email,
      name: input.name,
      role: input.role,
      department: input.department || 'Operations',
      active: true,
      twoFactorEnabled: false,
    },
    'Super Admin',
    `Saved Staff (${input.role})`,
  );
  return id;
}

export async function fetchCollectionList<T>(
  collectionName: string,
  _orderField = 'createdAt',
  maxItems = 100,
): Promise<T[]> {
  const res = await apiFetch<{ items: T[] }>(
    `/api/admin/collections/${encodeURIComponent(collectionName)}?limit=${maxItems}`,
  );
  return res.items;
}

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  return fetchCollectionList<AdminUser>('admins', 'createdAt', 100);
}

export async function fetchSystemSettings(): Promise<SystemSettings> {
  try {
    const res = await apiFetch<{ settings: SystemSettings }>('/api/admin/settings');
    return res.settings || DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export type {
  ActivityLog,
  Appointment,
  BlogPost,
  Customer,
  InvoiceRecord,
  Lead,
  PaymentRecord,
  Project,
  SourcingRequest,
  Supplier,
  TranslationRequest,
};

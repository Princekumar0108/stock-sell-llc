import type { AdminUser } from '../types/platform.ts';

export interface SessionUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  accountType: 'staff';
  role: 'Super Admin';
  department: string;
}

export interface AuthSnapshot {
  user: SessionUser | null;
  adminProfile: AdminUser | null;
}

let inMemoryToken: string | null = null;
let currentSnapshot: AuthSnapshot = { user: null, adminProfile: null };

const authListeners = new Set<(snap: AuthSnapshot) => void>();
const storeListeners = new Map<string, Set<() => void>>();

function notifyAuthListeners() {
  authListeners.forEach((cb) => {
    try {
      cb(currentSnapshot);
    } catch {
      // ignore listener errors
    }
  });
}

export function emitStoreTopic(topic: string): void {
  const specific = storeListeners.get(topic);
  if (specific) {
    specific.forEach((cb) => cb());
  }
  const wildcard = storeListeners.get('*');
  if (wildcard) {
    wildcard.forEach((cb) => cb());
  }
}

export function subscribeStoreTopic(topics: string[], callback: () => void): () => void {
  topics.forEach((topic) => {
    let set = storeListeners.get(topic);
    if (!set) {
      set = new Set();
      storeListeners.set(topic, set);
    }
    set.add(callback);
  });
  return () => {
    topics.forEach((topic) => {
      const set = storeListeners.get(topic);
      if (set) {
        set.delete(callback);
      }
    });
  };
}

export function getAuthUser(): SessionUser | null {
  return currentSnapshot.user;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function subscribeAuth(listener: (snap: AuthSnapshot) => void): () => void {
  authListeners.add(listener);
  listener(currentSnapshot);
  return () => {
    authListeners.delete(listener);
  };
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const errMsg =
      (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed (${res.status})`) || `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  return data as T;
}

export async function getPinAuthStatus(): Promise<{
  needsPinSetup: boolean;
  envPinConfigured: boolean;
}> {
  return apiFetch('/api/auth/status');
}

export async function setupAdminPin(pin: string): Promise<AuthSnapshot> {
  const res = await apiFetch<{
    token: string;
    user: SessionUser;
    adminProfile: AdminUser | null;
  }>('/api/auth/setup-pin', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });

  inMemoryToken = res.token;
  currentSnapshot = { user: res.user, adminProfile: res.adminProfile };
  notifyAuthListeners();
  return currentSnapshot;
}

export async function loginWithAdminPin(pin: string): Promise<AuthSnapshot> {
  const res = await apiFetch<{
    token: string;
    user: SessionUser;
    adminProfile: AdminUser | null;
  }>('/api/auth/pin-login', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });

  inMemoryToken = res.token;
  currentSnapshot = { user: res.user, adminProfile: res.adminProfile };
  notifyAuthListeners();
  return currentSnapshot;
}

export async function refreshSessionFromServer(): Promise<AuthSnapshot> {
  if (!inMemoryToken) {
    currentSnapshot = { user: null, adminProfile: null };
    notifyAuthListeners();
    return currentSnapshot;
  }
  try {
    const res = await apiFetch<{ user: SessionUser; adminProfile: AdminUser | null }>('/api/auth/me');
    currentSnapshot = { user: res.user, adminProfile: res.adminProfile };
  } catch {
    inMemoryToken = null;
    currentSnapshot = { user: null, adminProfile: null };
  }
  notifyAuthListeners();
  return currentSnapshot;
}

export async function logOut(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network errors
  }
  inMemoryToken = null;
  currentSnapshot = { user: null, adminProfile: null };
  notifyAuthListeners();
}

import {Capacitor, registerPlugin} from '@capacitor/core';

export type KeyPlan = '1d' | '7d' | '30d' | 'lifetime';
export type OverlaySize = 'compact' | 'standard' | 'large';

export interface ActivationSession {
  valid: boolean;
  keyId: string;
  keyPreview: string;
  plan: KeyPlan;
  deviceId: string;
  activatedAt: string | null;
  expiresAt: string | null;
  receipt: string;
}

export interface OverlayStatus {
  running: boolean;
  permissionGranted: boolean;
  opacity: number;
  size: OverlaySize;
  minimized: boolean;
  x: number;
  y: number;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
  deviceId: string | null;
  createdAt: string | null;
}

export interface MembershipInfo {
  id: string;
  userId: string;
  plan: KeyPlan;
  status: 'active' | 'expired' | 'revoked';
  keyId: string | null;
  keyPreview: string | null;
  deviceId: string | null;
  startedAt: string;
  expiresAt: string | null;
  updatedAt: string;
  customerEmail?: string | null;
  customerName?: string | null;
}

export interface OrderItem {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string | null;
  customerName: string | null;
  plan: KeyPlan;
  amountCents: number;
  currency: string;
  paymentReference: string;
  status: 'pending' | 'fulfilled' | 'cancelled';
  issuedKeyId: string | null;
  issuedKeyPreview: string | null;
  deviceId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerSummary extends UserProfile {
  membership: MembershipInfo | null;
}

export interface AdminKeyItem {
  id: string;
  keyPreview: string;
  plan: KeyPlan;
  status: 'active' | 'revoked' | 'expired';
  rawStatus: 'active' | 'revoked';
  boundDeviceId: string | null;
  ownerUserId?: string | null;
  note: string;
  createdAt: string;
  activatedAt: string | null;
  expiresAt: string | null;
}

interface NimoOverlayNativePlugin {
  getDeviceId(): Promise<{deviceId: string}>;
  saveActivation(options: {payload: string}): Promise<void>;
  getActivation(): Promise<{payload: string | null}>;
  clearActivation(): Promise<void>;
  setServerUrl(options: {url: string}): Promise<void>;
  getServerUrl(): Promise<{url: string}>;
  checkOverlayPermission(): Promise<{granted: boolean}>;
  requestOverlayPermission(): Promise<{granted: boolean; openedSettings?: boolean}>;
  requestNotificationPermission(): Promise<{granted: boolean}>;
  startOverlay(options: {opacity: number; size: OverlaySize}): Promise<{running: boolean}>;
  stopOverlay(): Promise<{running: boolean}>;
  updateOverlayConfig(options: {
    opacity?: number;
    size?: OverlaySize;
    minimized?: boolean;
  }): Promise<void>;
  getOverlayStatus(): Promise<OverlayStatus>;
}

const NimoOverlayNative = registerPlugin<NimoOverlayNativePlugin>('NimoOverlay');

const WEB_DEVICE_ID_KEY = 'nimo_web_device_id_v1';
const WEB_ACTIVATION_KEY = 'nimo_web_activation_v1';
const WEB_SERVER_URL_KEY = 'nimo_web_server_url_v1';

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function getDefaultApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/$/, '');
}

export async function getDeviceId(): Promise<string> {
  if (isAndroidNative()) {
    const res = await NimoOverlayNative.getDeviceId();
    return res.deviceId;
  }
  let stored = localStorage.getItem(WEB_DEVICE_ID_KEY);
  if (!stored) {
    const randomHex = Array.from(crypto.getRandomValues(new Uint8Array(6)))
      .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
      .join('');
    stored = `NIMO-${randomHex}`;
    localStorage.setItem(WEB_DEVICE_ID_KEY, stored);
  }
  return stored;
}

export async function saveActivationLocally(
  session: ActivationSession,
): Promise<void> {
  const payload = JSON.stringify(session);
  if (isAndroidNative()) {
    await NimoOverlayNative.saveActivation({payload});
  } else {
    localStorage.setItem(WEB_ACTIVATION_KEY, payload);
  }
}

export async function loadActivationLocally(): Promise<ActivationSession | null> {
  try {
    let raw: string | null = null;
    if (isAndroidNative()) {
      const res = await NimoOverlayNative.getActivation();
      raw = res.payload;
    } else {
      raw = localStorage.getItem(WEB_ACTIVATION_KEY);
    }
    if (!raw) return null;
    return JSON.parse(raw) as ActivationSession;
  } catch {
    return null;
  }
}

export async function clearActivationLocally(): Promise<void> {
  if (isAndroidNative()) {
    await NimoOverlayNative.clearActivation();
  } else {
    localStorage.removeItem(WEB_ACTIVATION_KEY);
  }
}

export async function getSavedServerUrl(): Promise<string> {
  if (isAndroidNative()) {
    const res = await NimoOverlayNative.getServerUrl();
    if (res.url) return res.url.replace(/\/$/, '');
  } else {
    const webUrl = localStorage.getItem(WEB_SERVER_URL_KEY);
    if (webUrl) return webUrl.replace(/\/$/, '');
  }
  return getDefaultApiBaseUrl();
}

export async function saveServerUrl(url: string): Promise<void> {
  const cleaned = url.trim().replace(/\/$/, '');
  if (isAndroidNative()) {
    await NimoOverlayNative.setServerUrl({url: cleaned});
  } else {
    localStorage.setItem(WEB_SERVER_URL_KEY, cleaned);
  }
}

export function buildApiUrl(path: string, customBase?: string): string {
  const base = (customBase ?? '').trim().replace(/\/$/, '');
  if (base) return `${base}${path}`;
  const envUrl = getDefaultApiBaseUrl();
  if (isAndroidNative() && envUrl) {
    return `${envUrl}${path}`;
  }
  return path;
}

export async function checkOverlayPermission(): Promise<boolean> {
  if (!isAndroidNative()) return false;
  const res = await NimoOverlayNative.checkOverlayPermission();
  return res.granted;
}

export async function requestOverlayPermission(): Promise<{
  granted: boolean;
  openedSettings?: boolean;
}> {
  if (!isAndroidNative()) return {granted: false};
  return NimoOverlayNative.requestOverlayPermission();
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isAndroidNative()) return true;
  const res = await NimoOverlayNative.requestNotificationPermission();
  return res.granted;
}

export async function startNativeOverlay(
  opacity: number,
  size: OverlaySize,
): Promise<{running: boolean}> {
  if (!isAndroidNative()) {
    return {running: false};
  }
  return NimoOverlayNative.startOverlay({opacity, size});
}

export async function stopNativeOverlay(): Promise<{running: boolean}> {
  if (!isAndroidNative()) {
    return {running: false};
  }
  return NimoOverlayNative.stopOverlay();
}

export async function updateNativeOverlayConfig(options: {
  opacity?: number;
  size?: OverlaySize;
  minimized?: boolean;
}): Promise<void> {
  if (!isAndroidNative()) return;
  await NimoOverlayNative.updateOverlayConfig(options);
}

export async function getNativeOverlayStatus(): Promise<OverlayStatus> {
  if (!isAndroidNative()) {
    return {
      running: false,
      permissionGranted: false,
      opacity: 0.92,
      size: 'standard',
      minimized: false,
      x: 36,
      y: 180,
    };
  }
  return NimoOverlayNative.getOverlayStatus();
}

// --- Activation Verification APIs ---
export async function activateKeyOnServer(
  key: string,
  deviceId: string,
  serverBaseUrl: string,
  customerToken?: string | null,
): Promise<
  | {ok: true; session: ActivationSession}
  | {ok: false; code: string; message: string}
> {
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  if (customerToken) {
    headers.Authorization = `Bearer ${customerToken}`;
  }
  const res = await fetch(
    buildApiUrl('/api/activation/activate', serverBaseUrl),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({key, deviceId}),
    },
  );
  const data = (await res.json()) as Partial<ActivationSession> & {
    code?: string;
    message?: string;
  };
  if (!res.ok || !data.valid) {
    return {
      ok: false,
      code: data.code ?? 'INVALID_KEY',
      message: data.message ?? 'Invalid Key',
    };
  }
  return {
    ok: true,
    session: data as ActivationSession,
  };
}

export async function verifyActivationOnServer(
  session: ActivationSession,
  serverBaseUrl: string,
): Promise<
  | {ok: true; session: ActivationSession}
  | {ok: false; code: string; message: string}
> {
  const res = await fetch(buildApiUrl('/api/activation/verify', serverBaseUrl), {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      keyId: session.keyId,
      deviceId: session.deviceId,
      receipt: session.receipt,
    }),
  });
  const data = (await res.json()) as Partial<ActivationSession> & {
    code?: string;
    message?: string;
  };
  if (!res.ok || !data.valid) {
    return {
      ok: false,
      code: data.code ?? 'INVALID_KEY',
      message: data.message ?? 'Invalid Key',
    };
  }
  return {
    ok: true,
    session: data as ActivationSession,
  };
}

// --- Customer Account, Orders & Membership APIs ---
export async function registerCustomerAccount(
  name: string,
  email: string,
  password: string,
  deviceId: string,
  serverBaseUrl: string,
): Promise<{
  token: string;
  user: UserProfile;
  membership: MembershipInfo | null;
}> {
  const res = await fetch(buildApiUrl('/api/auth/register', serverBaseUrl), {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({name, email, password, deviceId}),
  });
  const data = (await res.json()) as {
    token?: string;
    user?: UserProfile;
    membership?: MembershipInfo | null;
    error?: string;
  };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error ?? 'Registration failed.');
  }
  return {
    token: data.token,
    user: data.user,
    membership: data.membership ?? null,
  };
}

export async function loginCustomerAccount(
  email: string,
  password: string,
  deviceId: string,
  serverBaseUrl: string,
): Promise<{
  token: string;
  user: UserProfile;
  membership: MembershipInfo | null;
}> {
  const res = await fetch(buildApiUrl('/api/auth/login', serverBaseUrl), {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email, password, deviceId}),
  });
  const data = (await res.json()) as {
    token?: string;
    user?: UserProfile;
    membership?: MembershipInfo | null;
    error?: string;
  };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error ?? 'Invalid email or password.');
  }
  return {
    token: data.token,
    user: data.user,
    membership: data.membership ?? null,
  };
}

export async function fetchMyMembership(
  token: string,
  serverBaseUrl: string,
): Promise<MembershipInfo | null> {
  const res = await fetch(buildApiUrl('/api/memberships/me', serverBaseUrl), {
    headers: {Authorization: `Bearer ${token}`},
  });
  const data = (await res.json()) as {
    membership?: MembershipInfo | null;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error ?? 'Failed to fetch membership.');
  }
  return data.membership ?? null;
}

export async function fetchMyOrders(
  token: string,
  serverBaseUrl: string,
): Promise<OrderItem[]> {
  const res = await fetch(buildApiUrl('/api/orders', serverBaseUrl), {
    headers: {Authorization: `Bearer ${token}`},
  });
  const data = (await res.json()) as {orders?: OrderItem[]; error?: string};
  if (!res.ok || !data.orders) {
    throw new Error(data.error ?? 'Failed to fetch orders.');
  }
  return data.orders;
}

export async function placeCustomerOrder(
  token: string,
  plan: KeyPlan,
  deviceId: string,
  paymentReference: string,
  serverBaseUrl: string,
): Promise<OrderItem> {
  const res = await fetch(buildApiUrl('/api/orders', serverBaseUrl), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({plan, deviceId, paymentReference}),
  });
  const data = (await res.json()) as {order?: OrderItem; error?: string};
  if (!res.ok || !data.order) {
    throw new Error(data.error ?? 'Failed to place order.');
  }
  return data.order;
}

// --- Admin Auth & Management APIs ---
export async function fetchAdminStatus(
  serverBaseUrl: string,
): Promise<{configuredViaEnv: boolean; adminClaimed: boolean}> {
  const res = await fetch(buildApiUrl('/api/admin/status', serverBaseUrl));
  if (!res.ok) {
    throw new Error('Unable to reach verification server.');
  }
  return res.json();
}

export async function claimAdminPasscode(
  passcode: string,
  serverBaseUrl: string,
): Promise<string> {
  const res = await fetch(buildApiUrl('/api/admin/claim', serverBaseUrl), {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({passcode}),
  });
  const data = (await res.json()) as {token?: string; error?: string};
  if (!res.ok || !data.token) {
    throw new Error(data.error ?? 'Failed to set admin passcode.');
  }
  return data.token;
}

export async function loginAdminPasscode(
  passcode: string,
  serverBaseUrl: string,
  email?: string,
): Promise<string> {
  const res = await fetch(buildApiUrl('/api/admin/login', serverBaseUrl), {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(email ? {email, passcode} : {passcode}),
  });
  const data = (await res.json()) as {token?: string; error?: string};
  if (!res.ok || !data.token) {
    throw new Error(data.error ?? 'Invalid admin credentials.');
  }
  return data.token;
}

export async function fetchAdminKeys(
  token: string,
  serverBaseUrl: string,
): Promise<AdminKeyItem[]> {
  const res = await fetch(buildApiUrl('/api/admin/keys', serverBaseUrl), {
    headers: {Authorization: `Bearer ${token}`},
  });
  const data = (await res.json()) as {keys?: AdminKeyItem[]; error?: string};
  if (!res.ok || !data.keys) {
    throw new Error(data.error ?? 'Failed to load keys.');
  }
  return data.keys;
}

export async function createAdminKey(
  token: string,
  plan: KeyPlan,
  note: string,
  serverBaseUrl: string,
): Promise<{key: string; record: AdminKeyItem}> {
  const res = await fetch(buildApiUrl('/api/admin/keys', serverBaseUrl), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({plan, note}),
  });
  const data = (await res.json()) as {
    key?: string;
    record?: AdminKeyItem;
    error?: string;
  };
  if (!res.ok || !data.key || !data.record) {
    throw new Error(data.error ?? 'Failed to generate key.');
  }
  return {key: data.key, record: data.record};
}

export async function revokeAdminKey(
  token: string,
  id: string,
  serverBaseUrl: string,
): Promise<void> {
  const res = await fetch(
    buildApiUrl(`/api/admin/keys/${encodeURIComponent(id)}/revoke`, serverBaseUrl),
    {
      method: 'PATCH',
      headers: {Authorization: `Bearer ${token}`},
    },
  );
  if (!res.ok) {
    throw new Error('Failed to revoke key.');
  }
}

export async function reactivateAdminKey(
  token: string,
  id: string,
  serverBaseUrl: string,
): Promise<void> {
  const res = await fetch(
    buildApiUrl(
      `/api/admin/keys/${encodeURIComponent(id)}/reactivate`,
      serverBaseUrl,
    ),
    {
      method: 'PATCH',
      headers: {Authorization: `Bearer ${token}`},
    },
  );
  if (!res.ok) {
    throw new Error('Failed to restore key.');
  }
}

export async function deleteAdminKey(
  token: string,
  id: string,
  serverBaseUrl: string,
): Promise<void> {
  const res = await fetch(
    buildApiUrl(`/api/admin/keys/${encodeURIComponent(id)}`, serverBaseUrl),
    {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${token}`},
    },
  );
  if (!res.ok) {
    throw new Error('Failed to delete key.');
  }
}

export async function fetchAdminOrders(
  token: string,
  serverBaseUrl: string,
): Promise<OrderItem[]> {
  const res = await fetch(buildApiUrl('/api/admin/orders', serverBaseUrl), {
    headers: {Authorization: `Bearer ${token}`},
  });
  const data = (await res.json()) as {orders?: OrderItem[]; error?: string};
  if (!res.ok || !data.orders) {
    throw new Error(data.error ?? 'Failed to load orders.');
  }
  return data.orders;
}

export async function fulfillAdminOrder(
  token: string,
  orderId: string,
  serverBaseUrl: string,
): Promise<{key: string; order: OrderItem}> {
  const res = await fetch(
    buildApiUrl(
      `/api/admin/orders/${encodeURIComponent(orderId)}/fulfill`,
      serverBaseUrl,
    ),
    {
      method: 'POST',
      headers: {Authorization: `Bearer ${token}`},
    },
  );
  const data = (await res.json()) as {
    key?: string;
    order?: OrderItem;
    error?: string;
  };
  if (!res.ok || !data.key || !data.order) {
    throw new Error(data.error ?? 'Failed to fulfill order.');
  }
  return {key: data.key, order: data.order};
}

export async function cancelAdminOrder(
  token: string,
  orderId: string,
  serverBaseUrl: string,
): Promise<void> {
  const res = await fetch(
    buildApiUrl(
      `/api/admin/orders/${encodeURIComponent(orderId)}/cancel`,
      serverBaseUrl,
    ),
    {
      method: 'PATCH',
      headers: {Authorization: `Bearer ${token}`},
    },
  );
  if (!res.ok) {
    throw new Error('Failed to cancel order.');
  }
}

export async function fetchAdminCustomers(
  token: string,
  serverBaseUrl: string,
): Promise<CustomerSummary[]> {
  const res = await fetch(buildApiUrl('/api/admin/customers', serverBaseUrl), {
    headers: {Authorization: `Bearer ${token}`},
  });
  const data = (await res.json()) as {
    customers?: CustomerSummary[];
    error?: string;
  };
  if (!res.ok || !data.customers) {
    throw new Error(data.error ?? 'Failed to load customer accounts.');
  }
  return data.customers;
}

export async function revokeAdminMembership(
  token: string,
  userId: string,
  serverBaseUrl: string,
): Promise<void> {
  const res = await fetch(
    buildApiUrl(
      `/api/admin/memberships/${encodeURIComponent(userId)}/revoke`,
      serverBaseUrl,
    ),
    {
      method: 'PATCH',
      headers: {Authorization: `Bearer ${token}`},
    },
  );
  if (!res.ok) {
    throw new Error('Failed to revoke membership.');
  }
}

export async function createAdminAccount(
  token: string,
  name: string,
  email: string,
  password: string,
  serverBaseUrl: string,
): Promise<UserProfile> {
  const res = await fetch(buildApiUrl('/api/admin/accounts', serverBaseUrl), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({name, email, password}),
  });
  const data = (await res.json()) as {user?: UserProfile; error?: string};
  if (!res.ok || !data.user) {
    throw new Error(data.error ?? 'Failed to create admin account.');
  }
  return data.user;
}

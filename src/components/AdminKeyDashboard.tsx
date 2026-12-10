import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  AdminKeyItem,
  CustomerSummary,
  KeyPlan,
  OrderItem,
  cancelAdminOrder,
  claimAdminPasscode,
  createAdminAccount,
  createAdminKey,
  deleteAdminKey,
  fetchAdminCustomers,
  fetchAdminKeys,
  fetchAdminOrders,
  fetchAdminStatus,
  fulfillAdminOrder,
  loginAdminPasscode,
  reactivateAdminKey,
  revokeAdminKey,
  revokeAdminMembership,
} from '../native/nimoBridge';

interface AdminKeyDashboardProps {
  serverUrl: string;
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onClose: () => void;
}

const PLAN_LABELS: Record<KeyPlan, string> = {
  '1d': '1-Day',
  '7d': '7-Day',
  '30d': '30-Day',
  lifetime: 'Lifetime',
};

export function AdminKeyDashboard({
  serverUrl,
  adminToken,
  onAdminTokenChange,
  onClose,
}: AdminKeyDashboardProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsClaim, setNeedsClaim] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'passcode' | 'email'>(
    'passcode',
  );
  const [emailInput, setEmailInput] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<'keys' | 'orders' | 'customers'>(
    'keys',
  );
  const [keys, setKeys] = useState<AdminKeyItem[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [selectedPlan, setSelectedPlan] = useState<KeyPlan>('7d');
  const [noteInput, setNoteInput] = useState('');
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminCreatedMsg, setAdminCreatedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const st = await fetchAdminStatus(serverUrl);
        if (!active) return;
        setNeedsClaim(!st.configuredViaEnv && !st.adminClaimed);
      } catch (err) {
        if (!active) return;
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to reach verification server.',
        );
      } finally {
        if (active) setStatusLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [serverUrl]);

  const loadAllAdminData = async (token: string) => {
    setLoadingData(true);
    setActionError(null);
    try {
      const [keyList, orderList, customerList] = await Promise.all([
        fetchAdminKeys(token, serverUrl),
        fetchAdminOrders(token, serverUrl),
        fetchAdminCustomers(token, serverUrl),
      ]);
      setKeys(keyList);
      setOrders(orderList);
      setCustomers(customerList);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to load admin records.',
      );
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (adminToken) {
      void loadAllAdminData(adminToken);
    }
  }, [adminToken]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const token = needsClaim
        ? await claimAdminPasscode(passcode, serverUrl)
        : await loginAdminPasscode(
            passcode,
            serverUrl,
            loginMethod === 'email' ? emailInput : undefined,
          );
      setPasscode('');
      setNeedsClaim(false);
      onAdminTokenChange(token);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Authentication failed.',
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setActionError(null);
    try {
      const res = await createAdminKey(
        adminToken,
        selectedPlan,
        noteInput,
        serverUrl,
      );
      setGeneratedKey(res.key);
      setNoteInput('');
      await loadAllAdminData(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not generate key.',
      );
    }
  };

  const handleCopyGenerated = async () => {
    if (!generatedKey) return;
    try {
      await navigator.clipboard.writeText(generatedKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleFulfillOrder = async (orderId: string) => {
    if (!adminToken) return;
    setActionError(null);
    try {
      const res = await fulfillAdminOrder(adminToken, orderId, serverUrl);
      setGeneratedKey(res.key);
      await loadAllAdminData(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to fulfill order.',
      );
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!adminToken) return;
    await cancelAdminOrder(adminToken, orderId, serverUrl);
    await loadAllAdminData(adminToken);
  };

  const handleRevoke = async (id: string) => {
    if (!adminToken) return;
    await revokeAdminKey(adminToken, id, serverUrl);
    await loadAllAdminData(adminToken);
  };

  const handleReactivate = async (id: string) => {
    if (!adminToken) return;
    await reactivateAdminKey(adminToken, id, serverUrl);
    await loadAllAdminData(adminToken);
  };

  const handleDelete = async (id: string) => {
    if (!adminToken) return;
    await deleteAdminKey(adminToken, id, serverUrl);
    await loadAllAdminData(adminToken);
  };

  const handleRevokeMembership = async (userId: string) => {
    if (!adminToken) return;
    await revokeAdminMembership(adminToken, userId, serverUrl);
    await loadAllAdminData(adminToken);
  };

  const handleCreateAdminAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setActionError(null);
    setAdminCreatedMsg(null);
    try {
      const created = await createAdminAccount(
        adminToken,
        newAdminName,
        newAdminEmail,
        newAdminPassword,
        serverUrl,
      );
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setAdminCreatedMsg(`Admin account ready for ${created.email}.`);
      await loadAllAdminData(adminToken);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to create admin account.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin Key Management Dashboard"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-[#0d0d12] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-600/15 text-rose-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white">
                Admin Management Dashboard
              </h2>
              <p className="text-xs text-zinc-400">
                Manage activation keys, customer orders, memberships, and admin
                accounts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {adminToken && (
              <button
                type="button"
                onClick={() => onAdminTokenChange(null)}
                className="min-h-[38px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
              >
                Sign Out
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Console"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {!adminToken ? (
            <div className="mx-auto max-w-sm py-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Lock className="h-4 w-4 text-rose-500" />
                {statusLoading
                  ? 'Checking Admin Status...'
                  : needsClaim
                    ? 'First-Run Admin Setup'
                    : 'Admin Sign-In'}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                {needsClaim
                  ? 'Create an admin passcode (minimum 6 characters). It is hashed on the server and never bundled inside the APK.'
                  : 'Authenticate with your server admin passcode or admin email account.'}
              </p>

              {!needsClaim && !statusLoading && (
                <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-[#070709] p-1">
                  <button
                    type="button"
                    onClick={() => setLoginMethod('passcode')}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                      loginMethod === 'passcode'
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Passcode
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginMethod('email')}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                      loginMethod === 'email'
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Admin Email
                  </button>
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
                {!needsClaim && loginMethod === 'email' && (
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@example.com"
                    required
                    className="h-11 w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
                  />
                )}

                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={
                    needsClaim
                      ? 'Choose admin passcode'
                      : loginMethod === 'email'
                        ? 'Enter admin password'
                        : 'Enter admin passcode'
                  }
                  minLength={6}
                  required
                  className="h-11 w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
                />

                {authError && (
                  <p className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting || statusLoading}
                  className="min-h-[44px] w-full rounded-xl bg-rose-600 px-4 text-sm font-bold text-white transition-colors hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                >
                  {authSubmitting
                    ? 'Verifying...'
                    : needsClaim
                      ? 'Set Admin Passcode & Continue'
                      : 'Unlock Admin Dashboard'}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Sub-navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-[#070709] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('keys')}
                    className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold cursor-pointer ${
                      activeTab === 'keys'
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Keys ({keys.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold cursor-pointer ${
                      activeTab === 'orders'
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Orders ({orders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('customers')}
                    className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold cursor-pointer ${
                      activeTab === 'customers'
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Customers ({customers.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void loadAllAdminData(adminToken)}
                  disabled={loadingData}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`}
                  />
                  Refresh
                </button>
              </div>

              {generatedKey && (
                <div className="flex flex-col gap-3 rounded-xl border border-rose-500/50 bg-rose-950/25 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-rose-300">
                      Issued Key (Copy now — plaintext is not stored after
                      display)
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-sm font-bold text-white">
                      {generatedKey}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyGenerated}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    {copiedKey ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Key
                      </>
                    )}
                  </button>
                </div>
              )}

              {actionError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
                  {actionError}
                </div>
              )}

              {/* Tab 1: Keys */}
              {activeTab === 'keys' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleGenerateKey}
                    className="rounded-2xl border border-zinc-800 bg-[#101016] p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 md:flex-row md:items-end">
                      <div className="flex-1">
                        <span className="block text-xs font-medium text-zinc-300">
                          Duration Plan
                        </span>
                        <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-xl border border-zinc-800 bg-[#070709] p-1">
                          {(['1d', '7d', '30d', 'lifetime'] as KeyPlan[]).map(
                            (plan) => (
                              <button
                                key={plan}
                                type="button"
                                onClick={() => setSelectedPlan(plan)}
                                className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                  selectedPlan === plan
                                    ? 'bg-rose-600 text-white'
                                    : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                {PLAN_LABELS[plan]}
                              </button>
                            ),
                          )}
                        </div>
                      </div>

                      <div className="flex-1">
                        <label
                          htmlFor="key-note-input"
                          className="block text-xs font-medium text-zinc-300"
                        >
                          User / Note (Optional)
                        </label>
                        <input
                          id="key-note-input"
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="e.g. Player name or Device label"
                          maxLength={80}
                          className="mt-2 h-[46px] w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white transition-colors hover:bg-rose-500 neon-crimson-glow whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        Generate Key
                      </button>
                    </div>
                  </form>

                  {keys.length === 0 ? (
                    <div className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-8 text-center text-xs text-zinc-400">
                      No activation keys generated yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-2xl border border-zinc-800/80 bg-[#101014]">
                      {keys.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-semibold text-white">
                                {item.keyPreview}
                              </span>
                              {item.note && (
                                <span className="text-xs text-zinc-300">
                                  · {item.note}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                              <span className="font-medium text-zinc-200">
                                {PLAN_LABELS[item.plan]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  item.status === 'active'
                                    ? 'font-semibold text-emerald-400'
                                    : item.status === 'expired'
                                      ? 'font-semibold text-amber-400'
                                      : 'font-semibold text-rose-400'
                                }
                              >
                                {item.status === 'active'
                                  ? 'Active'
                                  : item.status === 'expired'
                                    ? 'Expired'
                                    : 'Revoked'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {item.boundDeviceId
                                  ? `Device ${item.boundDeviceId}`
                                  : 'Unbound'}
                              </span>
                              {item.expiresAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    Expires{' '}
                                    {new Date(
                                      item.expiresAt,
                                    ).toLocaleDateString()}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.rawStatus === 'active' ? (
                              <button
                                type="button"
                                onClick={() => void handleRevoke(item.id)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:border-rose-500/60 hover:text-rose-300 cursor-pointer"
                              >
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Revoke
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleReactivate(item.id)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300 cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Restore
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void handleDelete(item.id)}
                              aria-label="Delete key"
                              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-rose-500/50 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Orders */}
              {activeTab === 'orders' && (
                <div>
                  {orders.length === 0 ? (
                    <div className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-8 text-center text-xs text-zinc-400">
                      No customer orders submitted yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-2xl border border-zinc-800/80 bg-[#101014]">
                      {orders.map((order) => (
                        <div
                          key={order.id}
                          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1">
                            <p className="font-mono text-sm font-semibold text-white">
                              {order.orderNumber} ·{' '}
                              {PLAN_LABELS[order.plan]} · $
                              {(order.amountCents / 100).toFixed(2)}
                            </p>
                            <p className="text-xs text-zinc-400">
                              {order.customerName ?? 'Customer'} (
                              {order.customerEmail ?? order.userId}) ·{' '}
                              <span
                                className={
                                  order.status === 'fulfilled'
                                    ? 'font-semibold text-emerald-400'
                                    : order.status === 'cancelled'
                                      ? 'font-semibold text-rose-400'
                                      : 'font-semibold text-amber-400'
                                }
                              >
                                {order.status.toUpperCase()}
                              </span>
                              {order.paymentReference
                                ? ` · Ref: ${order.paymentReference}`
                                : ''}
                              {order.issuedKeyPreview
                                ? ` · Key: ${order.issuedKeyPreview}`
                                : ''}
                            </p>
                          </div>

                          {order.status === 'pending' && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleFulfillOrder(order.id)
                                }
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Fulfill &amp; Issue Key
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCancelOrder(order.id)
                                }
                                className="inline-flex min-h-[38px] items-center rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-300 hover:text-rose-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Customers, Memberships & Admin Accounts */}
              {activeTab === 'customers' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleCreateAdminAccount}
                    className="rounded-2xl border border-zinc-800 bg-[#101016] p-4"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <UserPlus className="h-4 w-4 text-rose-500" />
                      Create / Promote Admin Account
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder="Admin name"
                        className="h-10 rounded-xl border border-zinc-800 bg-[#070709] px-3 text-xs text-white focus:border-rose-500 focus:outline-none"
                      />
                      <input
                        type="email"
                        required
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="admin@example.com"
                        className="h-10 rounded-xl border border-zinc-800 bg-[#070709] px-3 text-xs text-white focus:border-rose-500 focus:outline-none"
                      />
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newAdminPassword}
                        onChange={(e) => setNewAdminPassword(e.target.value)}
                        placeholder="Password (8+ chars)"
                        className="h-10 rounded-xl border border-zinc-800 bg-[#070709] px-3 text-xs text-white focus:border-rose-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-10 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Save Admin
                      </button>
                    </div>
                    {adminCreatedMsg && (
                      <p className="mt-2 text-xs text-emerald-400">
                        {adminCreatedMsg}
                      </p>
                    )}
                  </form>

                  {customers.length === 0 ? (
                    <div className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-8 text-center text-xs text-zinc-400">
                      <Users className="mx-auto mb-2 h-5 w-5 text-zinc-500" />
                      No registered accounts yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-2xl border border-zinc-800/80 bg-[#101014]">
                      {customers.map((c) => (
                        <div
                          key={c.id}
                          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-white">
                              {c.name}{' '}
                              <span className="font-normal text-zinc-400">
                                · {c.email}
                              </span>{' '}
                              <span className="font-mono text-xs text-rose-400">
                                ({c.role})
                              </span>
                            </p>
                            <p className="text-xs text-zinc-400">
                              {c.membership
                                ? `Membership: ${PLAN_LABELS[c.membership.plan]} · ${c.membership.status.toUpperCase()} · ${c.membership.keyPreview ?? ''}`
                                : 'No membership'}
                            </p>
                          </div>

                          {c.membership && c.membership.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeMembership(c.id)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:border-rose-500/60 hover:text-rose-300 cursor-pointer shrink-0"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Revoke Membership
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

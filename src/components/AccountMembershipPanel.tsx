import {
  Crown,
  LogIn,
  Package,
  RefreshCw,
  ShoppingBag,
  UserPlus,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  KeyPlan,
  MembershipInfo,
  OrderItem,
  UserProfile,
  fetchMyMembership,
  fetchMyOrders,
  loginCustomerAccount,
  placeCustomerOrder,
  registerCustomerAccount,
} from '../native/nimoBridge';

interface AccountMembershipPanelProps {
  deviceId: string;
  serverUrl: string;
  customerToken: string | null;
  customerUser: UserProfile | null;
  onSessionChange: (
    token: string | null,
    user: UserProfile | null,
    membership: MembershipInfo | null,
  ) => void;
  onClose: () => void;
}

const PLAN_OPTIONS: {id: KeyPlan; label: string; price: string}[] = [
  {id: '1d', label: '1-Day', price: '$1.99'},
  {id: '7d', label: '7-Day', price: '$4.99'},
  {id: '30d', label: '30-Day', price: '$12.99'},
  {id: 'lifetime', label: 'Lifetime', price: '$29.99'},
];

export function AccountMembershipPanel({
  deviceId,
  serverUrl,
  customerToken,
  customerUser,
  onSessionChange,
  onClose,
}: AccountMembershipPanelProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [errorMsg, setAuthError] = useState<string | null>(null);

  const [membership, setMembership] = useState<MembershipInfo | null>(null);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<KeyPlan>('7d');
  const [paymentRef, setPaymentRef] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);

  const loadAccountData = async (token: string) => {
    setLoadingData(true);
    try {
      const [m, o] = await Promise.all([
        fetchMyMembership(token, serverUrl),
        fetchMyOrders(token, serverUrl),
      ]);
      setMembership(m);
      setOrders(o);
    } catch {
      // Ignore refresh failure
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (customerToken) {
      void loadAccountData(customerToken);
    }
  }, [customerToken]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res =
        authMode === 'register'
          ? await registerCustomerAccount(
              name,
              email,
              password,
              deviceId,
              serverUrl,
            )
          : await loginCustomerAccount(email, password, deviceId, serverUrl);
      setPassword('');
      setMembership(res.membership);
      onSessionChange(res.token, res.user, res.membership);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Authentication failed.',
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    setOrderSubmitting(true);
    setOrderNotice(null);
    setAuthError(null);
    try {
      const created = await placeCustomerOrder(
        customerToken,
        selectedPlan,
        deviceId,
        paymentRef,
        serverUrl,
      );
      setPaymentRef('');
      setOrderNotice(
        `Order ${created.orderNumber} submitted. Once fulfilled by the admin, your membership & key preview appear below.`,
      );
      await loadAccountData(customerToken);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to place order.',
      );
    } finally {
      setOrderSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customer Account and Membership"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-[#0d0d12] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-600/15 text-rose-400">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white">
                Customer Account &amp; Membership
              </h2>
              <p className="text-xs text-zinc-400">
                Manage your account, membership tier, and activation key orders
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {customerToken && (
              <button
                type="button"
                onClick={() => {
                  setMembership(null);
                  setOrders([]);
                  onSessionChange(null, null, null);
                }}
                className="min-h-[38px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
              >
                Sign Out
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Account Panel"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {!customerToken || !customerUser ? (
            <div className="mx-auto max-w-sm py-4">
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-[#070709] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-rose-600 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-rose-600 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Account
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3">
                {authMode === 'register' && (
                  <div>
                    <label
                      htmlFor="cust-name"
                      className="block text-xs font-medium text-zinc-300"
                    >
                      Display Name
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your player name"
                      className="mt-1 h-11 w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="cust-email"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Email Address
                  </label>
                  <input
                    id="cust-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="player@example.com"
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cust-password"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Password (min 8 characters)
                  </label>
                  <input
                    id="cust-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-800 bg-[#070709] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="min-h-[44px] w-full rounded-xl bg-rose-600 px-4 text-sm font-bold text-white transition-colors hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                >
                  {authSubmitting
                    ? 'Please wait...'
                    : authMode === 'register'
                      ? 'Create Customer Account'
                      : 'Sign In to Account'}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Customer Profile & Membership Summary */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-zinc-800 bg-[#101016] p-4">
                  <span className="text-xs font-medium text-zinc-400">
                    Signed In Account
                  </span>
                  <p className="font-display mt-1 text-base font-bold text-white">
                    {customerUser.name}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {customerUser.email} ·{' '}
                    <span className="font-mono text-zinc-300">{deviceId}</span>
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-800 bg-[#101016] p-4">
                  <span className="text-xs font-medium text-zinc-400">
                    Membership Status
                  </span>
                  {membership ? (
                    <>
                      <p className="font-display mt-1 text-base font-bold text-white">
                        {membership.plan.toUpperCase()} ·{' '}
                        <span
                          className={
                            membership.status === 'active'
                              ? 'text-emerald-400'
                              : membership.status === 'expired'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }
                        >
                          {membership.status.toUpperCase()}
                        </span>
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-zinc-400">
                        {membership.keyPreview ?? 'No key'} ·{' '}
                        {membership.expiresAt
                          ? `Expires ${new Date(membership.expiresAt).toLocaleDateString()}`
                          : 'Lifetime'}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-zinc-400">
                      No active membership yet. Place an order below or activate
                      a key.
                    </p>
                  )}
                </div>
              </div>

              {/* Place New Order */}
              <form
                onSubmit={handlePlaceOrder}
                className="rounded-2xl border border-zinc-800 bg-[#101016] p-4 sm:p-5"
              >
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-rose-500" />
                  <h3 className="font-display text-base font-bold text-white">
                    Place Membership Order
                  </h3>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PLAN_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedPlan(opt.id)}
                      className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        selectedPlan === opt.id
                          ? 'border-rose-500 bg-rose-600/20 text-white'
                          : 'border-zinc-800 bg-[#070709] text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <span className="block text-xs font-bold">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block font-mono text-xs tabular-nums text-rose-400">
                        {opt.price}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Optional transaction or payment reference"
                    maxLength={80}
                    className="h-11 flex-1 rounded-xl border border-zinc-800 bg-[#070709] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={orderSubmitting}
                    className="min-h-[44px] shrink-0 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white transition-colors hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                  >
                    {orderSubmitting ? 'Submitting...' : 'Submit Order'}
                  </button>
                </div>

                {orderNotice && (
                  <p className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-950/25 px-3 py-2 text-xs text-emerald-300">
                    {orderNotice}
                  </p>
                )}
                {errorMsg && (
                  <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                    {errorMsg}
                  </p>
                )}
              </form>

              {/* Orders History */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display flex items-center gap-2 text-base font-bold text-white">
                    <Package className="h-4 w-4 text-rose-500" />
                    Your Orders ({orders.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => void loadAccountData(customerToken)}
                    disabled={loadingData}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-6 text-center text-xs text-zinc-400">
                    No orders submitted yet.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-2xl border border-zinc-800/80 bg-[#101014]">
                    {orders.map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-mono text-sm font-semibold text-white">
                            {o.orderNumber} · {o.plan.toUpperCase()} · $
                            {(o.amountCents / 100).toFixed(2)}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {new Date(o.createdAt).toLocaleString()}
                            {o.issuedKeyPreview
                              ? ` · Key: ${o.issuedKeyPreview}`
                              : ''}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold uppercase ${
                            o.status === 'fulfilled'
                              ? 'text-emerald-400'
                              : o.status === 'cancelled'
                                ? 'text-rose-400'
                                : 'text-amber-400'
                          }`}
                        >
                          {o.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

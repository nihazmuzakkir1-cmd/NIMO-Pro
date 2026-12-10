import {
  AlertTriangle,
  Check,
  Copy,
  Crown,
  KeyRound,
  MessageSquare,
  Server,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {useState} from 'react';
import {
  ActivationSession,
  activateKeyOnServer,
  isAndroidNative,
  saveActivationLocally,
  saveServerUrl,
} from '../native/nimoBridge';

interface ActivationGateProps {
  deviceId: string;
  serverUrl: string;
  customerToken: string | null;
  initialError?: string | null;
  onServerUrlChange: (url: string) => void;
  onActivated: (session: ActivationSession) => void;
  onOpenAdmin: () => void;
  onOpenAccount: () => void;
}

export function ActivationGate({
  deviceId,
  serverUrl,
  customerToken,
  initialError,
  onServerUrlChange,
  onActivated,
  onOpenAdmin,
  onOpenAccount,
}: ActivationGateProps) {
  const [keyInput, setKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null);
  const [copiedDevice, setCopiedDevice] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [draftServerUrl, setDraftServerUrl] = useState(serverUrl);
  const [serverSaved, setServerSaved] = useState(false);

  const handleCopyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopiedDevice(true);
      setTimeout(() => setCopiedDevice(false), 2000);
    } catch {
      // Clipboard API fallback ignored if denied
    }
  };

  const handleSaveServerUrl = async () => {
    await saveServerUrl(draftServerUrl);
    onServerUrlChange(draftServerUrl.trim().replace(/\/$/, ''));
    setServerSaved(true);
    setTimeout(() => setServerSaved(false), 1800);
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (!cleaned) {
      setErrorMsg('Invalid Key — please enter an activation key.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await activateKeyOnServer(
        cleaned,
        deviceId,
        serverUrl,
        customerToken,
      );
      if (!result.ok) {
        setErrorMsg(result.message);
        return;
      }
      await saveActivationLocally(result.session);
      onActivated(result.session);
    } catch {
      setErrorMsg(
        'Cannot reach the verification server. Check your internet connection or Server URL.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#070709] px-4 py-10 text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-[#101014] p-6 shadow-2xl neon-crimson-subtle sm:p-7">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800/80 pb-5">
          <div>
            <p className="text-xs font-medium text-rose-400">
              Device Activation Required
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold tracking-wide text-white sm:text-3xl">
              NIMO <span className="text-rose-500 neon-crimson-text">FF</span>{' '}
              PANEL
            </h1>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-600/15 text-rose-400">
            <KeyRound className="h-5 w-5" />
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-zinc-400">
          Enter a valid activation key issued by your administrator to unlock
          the companion dashboard and floating overlay tools.
        </p>

        {/* Device ID Box */}
        <div className="mt-4 rounded-xl border border-zinc-800 bg-[#08080b] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-zinc-400">
                Your Device ID
              </span>
              <span className="mt-0.5 block truncate font-mono text-sm font-semibold tabular-nums text-white">
                {deviceId}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyDeviceId}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-rose-500/50 hover:text-white whitespace-nowrap cursor-pointer"
            >
              {copiedDevice ? (
                <>
                  <Check className="h-3.5 w-3.5 text-rose-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Device ID
                </>
              )}
            </button>
          </div>
        </div>

        {/* Activation Form */}
        <form onSubmit={handleActivate} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="activation-key-input"
              className="block text-xs font-medium text-zinc-300"
            >
              Activation Key
            </label>
            <input
              id="activation-key-input"
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
              placeholder="NIMO-7D-XXXX-XXXX-XXXX"
              autoComplete="off"
              spellCheck={false}
              className="mt-1.5 h-12 w-full rounded-xl border border-zinc-800 bg-[#08080b] px-4 font-mono text-sm tracking-wider text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/50 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold tracking-wide text-white transition-all hover:bg-rose-500 disabled:opacity-60 neon-crimson-glow cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting ? 'Verifying Key...' : 'Activate'}
          </button>
        </form>

        {/* Secondary Action Row */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowContactModal(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5 text-rose-400" />
            Contact Admin
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-rose-500/50 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-rose-400" />
            Admin Console
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenAccount}
          className="mt-2.5 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-rose-500/50 hover:text-white cursor-pointer"
        >
          <Crown className="h-3.5 w-3.5 text-rose-400" />
          Customer Account &amp; Orders
        </button>

        {/* Optional Verification Server URL toggle (helpful for standalone APK installs) */}
        <div className="mt-4 border-t border-zinc-800/80 pt-3">
          <button
            type="button"
            onClick={() => setShowServerConfig((v) => !v)}
            className="flex w-full items-center justify-between text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5" />
              Verification Server Settings
            </span>
            <span>{showServerConfig ? 'Hide' : 'Configure'}</span>
          </button>

          {showServerConfig && (
            <div className="mt-2.5 space-y-2">
              <input
                type="url"
                value={draftServerUrl}
                onChange={(e) => setDraftServerUrl(e.target.value)}
                placeholder={
                  isAndroidNative()
                    ? 'https://your-render-service.onrender.com'
                    : 'Default (same-origin /api)'
                }
                className="h-10 w-full rounded-lg border border-zinc-800 bg-[#08080b] px-3 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveServerUrl}
                className="min-h-[36px] w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:border-rose-500/50 cursor-pointer"
              >
                {serverSaved ? 'Server URL Saved' : 'Save Server URL'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Contact Admin Modal */}
      {showContactModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Contact Admin"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#101014] p-5 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-white">
              Request Activation Key
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Copy your Device ID below and share it with your NIMO FF PANEL
              administrator, or place an order in Customer Account &amp; Orders.
            </p>
            <div className="mt-3 rounded-xl border border-zinc-800 bg-[#08080b] p-3 font-mono text-xs text-rose-300">
              {deviceId}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyDeviceId}
                className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-xs font-semibold text-white hover:border-rose-500/50 cursor-pointer"
              >
                {copiedDevice ? 'Copied ID' : 'Copy ID'}
              </button>
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="min-h-[40px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

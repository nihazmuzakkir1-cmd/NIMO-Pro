import {
  Activity,
  Crown,
  KeyRound,
  LogOut,
  Play,
  PowerOff,
  ShieldCheck,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {AccountMembershipPanel} from './components/AccountMembershipPanel';
import {ActivationGate} from './components/ActivationGate';
import {AdminKeyDashboard} from './components/AdminKeyDashboard';
import {FeatureToggleCard} from './components/FeatureToggleCard';
import {FloatingPanelWidget} from './components/FloatingPanelWidget';
import {NativeOverlayControls} from './components/NativeOverlayControls';
import {PlayerProfileCard} from './components/PlayerProfileCard';
import {SensitivityAndHudPanel} from './components/SensitivityAndHudPanel';
import {SimulatedViewport} from './components/SimulatedViewport';
import {TopBar} from './components/TopBar';
import {
  ActivationSession,
  MembershipInfo,
  UserProfile,
  clearActivationLocally,
  getDeviceId,
  getSavedServerUrl,
  loadActivationLocally,
  saveActivationLocally,
  verifyActivationOnServer,
} from './native/nimoBridge';
import {
  DEFAULT_FEATURES,
  DEFAULT_HUD,
  DEFAULT_PROFILE,
  DEFAULT_SENSITIVITY,
  FEATURE_LIST,
  FeatureKey,
  FeatureState,
  HudConfig,
  PlayerProfile,
  SensitivityConfig,
} from './types/panel';

const STORAGE_KEY = 'nimo_ff_panel_state_v1';

function loadStoredState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as {
      features?: Partial<FeatureState>;
      sensitivity?: Partial<SensitivityConfig>;
      hud?: Partial<HudConfig>;
      profile?: Partial<PlayerProfile>;
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initial = useMemo(() => loadStoredState(), []);

  // Activation, Customer & Admin session state (tokens strictly in memory)
  const [authReady, setAuthReady] = useState(false);
  const [deviceId, setDeviceId] = useState('NIMO-LOADING');
  const [serverUrl, setServerUrl] = useState('');
  const [activation, setActivation] = useState<ActivationSession | null>(null);
  const [activationError, setActivationError] = useState<string | null>(null);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<UserProfile | null>(null);
  const [customerMembership, setCustomerMembership] =
    useState<MembershipInfo | null>(null);

  // Simulator & Dashboard state
  const [isPanelActive, setIsPanelActive] = useState<boolean>(true);
  const [isFloatingOpen, setIsFloatingOpen] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<
    'all' | 'controls' | 'calibration' | 'preview'
  >('all');
  const [categoryFilter, setCategoryFilter] = useState<
    'All' | 'Targeting' | 'Visuals' | 'Calibration'
  >('All');

  const [features, setFeatures] = useState<FeatureState>({
    ...DEFAULT_FEATURES,
    ...(initial?.features ?? {}),
  });
  const [sensitivity, setSensitivity] = useState<SensitivityConfig>({
    ...DEFAULT_SENSITIVITY,
    ...(initial?.sensitivity ?? {}),
  });
  const [hud, setHud] = useState<HudConfig>({
    ...DEFAULT_HUD,
    ...(initial?.hud ?? {}),
  });
  const [profile, setProfile] = useState<PlayerProfile>({
    ...DEFAULT_PROFILE,
    ...(initial?.profile ?? {}),
  });

  const modulesRef = useRef<HTMLDivElement | null>(null);
  const calibrationRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  // Bootstrap native Device ID, stored server URL, and verify stored activation
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [devId, savedUrl, storedActivation] = await Promise.all([
          getDeviceId(),
          getSavedServerUrl(),
          loadActivationLocally(),
        ]);
        if (!active) return;
        setDeviceId(devId);
        setServerUrl(savedUrl);

        if (storedActivation && storedActivation.valid) {
          if (
            storedActivation.expiresAt &&
            Date.now() > Date.parse(storedActivation.expiresAt)
          ) {
            await clearActivationLocally();
            if (!active) return;
            setActivation(null);
            setActivationError('Expired Key');
          } else {
            try {
              const verified = await verifyActivationOnServer(
                storedActivation,
                savedUrl,
              );
              if (!active) return;
              if (verified.ok) {
                await saveActivationLocally(verified.session);
                setActivation(verified.session);
              } else {
                await clearActivationLocally();
                setActivation(null);
                setActivationError(verified.message);
              }
            } catch {
              // Preserve verified local Keystore session when offline if not expired
              setActivation(storedActivation);
            }
          }
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({features, sensitivity, hud, profile}),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [features, sensitivity, hud, profile]);

  const handleDeactivate = async () => {
    await clearActivationLocally();
    setActivation(null);
    setActivationError(null);
  };

  const handleToggleFeature = (key: FeatureKey) => {
    setFeatures((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
    setProfile((prev) => ({...prev, activePreset: 'Custom'}));
  };

  const handleAllOff = () => {
    const next = Object.keys(features).reduce((acc, key) => {
      acc[key as FeatureKey] = false;
      return acc;
    }, {} as FeatureState);
    setFeatures(next);
    setProfile((prev) => ({...prev, activePreset: 'Custom'}));
  };

  const handleApplyPreset = (preset: 'Balanced' | 'Rush' | 'Sniper') => {
    if (preset === 'Balanced') {
      setFeatures({...DEFAULT_FEATURES});
      setSensitivity({...DEFAULT_SENSITIVITY});
    } else if (preset === 'Rush') {
      setFeatures({
        autoHeadshot: true,
        aimbot: true,
        esp: true,
        wallhack: false,
        aimLock: true,
        headshotMode: true,
        enemyDetection: true,
        playerInformation: true,
        sensitivitySettings: true,
        hudCustomization: true,
      });
      setSensitivity({
        general: 100,
        redDot: 95,
        scope2x: 86,
        scope4x: 74,
        sniperScope: 58,
        freeLook: 88,
      });
    } else if (preset === 'Sniper') {
      setFeatures({
        autoHeadshot: true,
        aimbot: false,
        esp: true,
        wallhack: true,
        aimLock: true,
        headshotMode: true,
        enemyDetection: true,
        playerInformation: true,
        sensitivitySettings: true,
        hudCustomization: true,
      });
      setSensitivity({
        general: 78,
        redDot: 72,
        scope2x: 68,
        scope4x: 62,
        sniperScope: 44,
        freeLook: 65,
      });
    }

    setProfile((prev) => ({...prev, activePreset: preset}));
  };

  const handleNavigate = (
    section: 'all' | 'controls' | 'calibration' | 'preview',
  ) => {
    setActiveSection(section);
    if (section === 'all') {
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }
    const target =
      section === 'controls'
        ? modulesRef.current
        : section === 'calibration'
          ? calibrationRef.current
          : previewRef.current;
    target?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const enabledCount = FEATURE_LIST.filter((f) => features[f.key]).length;
  const visibleFeatures =
    categoryFilter === 'All'
      ? FEATURE_LIST
      : FEATURE_LIST.filter((f) => f.category === categoryFilter);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070709] text-sm text-zinc-400">
        Verifying device activation...
      </div>
    );
  }

  if (!activation) {
    return (
      <>
        <ActivationGate
          deviceId={deviceId}
          serverUrl={serverUrl}
          customerToken={customerToken}
          initialError={activationError}
          onServerUrlChange={(url) => setServerUrl(url)}
          onActivated={(session) => {
            setActivation(session);
            setActivationError(null);
          }}
          onOpenAdmin={() => setShowAdminModal(true)}
          onOpenAccount={() => setShowAccountModal(true)}
        />
        {showAdminModal && (
          <AdminKeyDashboard
            serverUrl={serverUrl}
            adminToken={adminToken}
            onAdminTokenChange={setAdminToken}
            onClose={() => setShowAdminModal(false)}
          />
        )}
        {showAccountModal && (
          <AccountMembershipPanel
            deviceId={deviceId}
            serverUrl={serverUrl}
            customerToken={customerToken}
            customerUser={customerUser}
            onSessionChange={(tok, usr, mem) => {
              setCustomerToken(tok);
              setCustomerUser(usr);
              setCustomerMembership(mem);
            }}
            onClose={() => setShowAccountModal(false)}
          />
        )}
      </>
    );
  }

  const planLabel =
    activation.plan === '1d'
      ? '1-Day'
      : activation.plan === '7d'
        ? '7-Day'
        : activation.plan === '30d'
          ? '30-Day'
          : 'Lifetime';

  return (
    <div id="top" className="min-h-screen bg-[#070709] text-zinc-100">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        isFloatingOpen={isFloatingOpen}
        onToggleFloating={() => setIsFloatingOpen((v) => !v)}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 pb-24 sm:space-y-8 sm:px-6 sm:py-8">
        {/* Command Hero Bar: Panel Title + Connection Status + License Status + START / STOP Controls */}
        <section
          aria-label="Panel Command Bar"
          className="relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#0d0d12] p-5 sm:p-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-rose-600/12 blur-3xl"
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                  <Activity
                    className={`h-3.5 w-3.5 ${
                      isPanelActive ? 'text-rose-500' : 'text-zinc-500'
                    }`}
                  />
                  <span>
                    Connection Status:{' '}
                    <strong
                      className={
                        isPanelActive ? 'text-rose-400' : 'text-zinc-400'
                      }
                    >
                      {isPanelActive
                        ? 'Connected (Simulated Preview)'
                        : 'Disconnected (Standby)'}
                    </strong>
                  </span>
                </span>
                <span className="text-zinc-600" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>
                    {planLabel} License
                    {activation.expiresAt
                      ? ` · Expires ${new Date(activation.expiresAt).toLocaleDateString()}`
                      : ' · Never Expires'}
                  </span>
                </span>
                {customerMembership && (
                  <>
                    <span className="text-zinc-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-zinc-300">
                      Account: {customerUser?.name}
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-display mt-2.5 text-3xl font-bold tracking-wide text-white text-balance sm:text-4xl">
                NIMO <span className="text-rose-500 neon-crimson-text">FF</span>{' '}
                PANEL
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">
                Activated gaming companion dashboard featuring native Android
                floating overlay tools, sensitivity guides, HUD layout training,
                and interactive simulator controls.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-300 hover:border-rose-500/40 hover:text-white cursor-pointer"
                >
                  <Crown className="h-3.5 w-3.5 text-rose-400" />
                  Account &amp; Orders
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdminModal(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-300 hover:border-rose-500/40 hover:text-white cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-rose-400" />
                  Admin Key Console
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeactivate()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-400 hover:border-rose-500/40 hover:text-rose-300 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Switch Key
                </button>
                <span className="inline-flex items-center gap-1 px-1 text-xs text-zinc-500">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Standalone Companion
                </span>
              </div>
            </div>

            {/* START PANEL & STOP PANEL Buttons */}
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsPanelActive(true)}
                className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold tracking-wider transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isPanelActive
                    ? 'bg-rose-600 text-white neon-crimson-glow'
                    : 'bg-rose-600/90 text-white hover:bg-rose-500 neon-crimson-subtle'
                }`}
              >
                <Play className="h-4 w-4 fill-current" />
                START PANEL
              </button>

              <button
                type="button"
                onClick={() => setIsPanelActive(false)}
                className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-6 py-2.5 text-sm font-bold tracking-wider transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  !isPanelActive
                    ? 'border-rose-500/60 bg-zinc-900 text-rose-300'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-rose-500/50 hover:text-white'
                }`}
              >
                <Square className="h-4 w-4 fill-current text-rose-500" />
                STOP PANEL
              </button>
            </div>
          </div>
        </section>

        {/* Native Android Floating Overlay System Controls */}
        <NativeOverlayControls
          onOpenWebFloat={() => setIsFloatingOpen(true)}
        />

        {/* Player Profile Section */}
        <PlayerProfileCard
          profile={profile}
          enabledCount={enabledCount}
          totalCount={FEATURE_LIST.length}
          onUpdateProfile={(next) =>
            setProfile((prev) => ({...prev, ...next}))
          }
          onApplyPreset={handleApplyPreset}
        />

        {/* Interactive Simulated Viewport Preview */}
        <div ref={previewRef} className="scroll-mt-20">
          <SimulatedViewport
            isPanelActive={isPanelActive}
            features={features}
            sensitivity={sensitivity}
            hud={hud}
            onStartPanel={() => setIsPanelActive(true)}
            onStopPanel={() => setIsPanelActive(false)}
          />
        </div>

        {/* 10 Simulated Feature Modules Grid */}
        <section
          ref={modulesRef}
          aria-label="Panel Feature Toggles"
          className="scroll-mt-20 space-y-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold tracking-wide text-white">
                Control Modules
              </h2>
              <p className="text-xs text-zinc-400">
                All switches control simulated visual states in the preview
                canvas and in-app floating panel.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-[#0d0d12] p-1">
                {(['All', 'Targeting', 'Visuals', 'Calibration'] as const).map(
                  (cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-rose-600 text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  },
                )}
              </div>

              <button
                type="button"
                onClick={handleAllOff}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#0d0d12] px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-rose-500/40 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PowerOff className="h-3.5 w-3.5 text-rose-500" />
                Disable All
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleFeatures.map((feature) => (
              <FeatureToggleCard
                key={feature.key}
                feature={feature}
                enabled={features[feature.key]}
                isPanelActive={isPanelActive}
                onToggle={handleToggleFeature}
              />
            ))}
          </div>
        </section>

        {/* Sensitivity Settings & HUD Customization */}
        <div ref={calibrationRef} className="scroll-mt-20">
          <SensitivityAndHudPanel
            sensitivityEnabled={features.sensitivitySettings}
            hudEnabled={features.hudCustomization}
            sensitivity={sensitivity}
            hud={hud}
            onChangeSensitivity={(key, value) => {
              setSensitivity((prev) => ({...prev, [key]: value}));
              setProfile((prev) => ({...prev, activePreset: 'Custom'}));
            }}
            onChangeHud={(key, value) => {
              setHud((prev) => ({...prev, [key]: value}));
            }}
            onResetCalibration={() => {
              setSensitivity({...DEFAULT_SENSITIVITY});
              setHud({...DEFAULT_HUD});
            }}
          />
        </div>
      </main>

      <footer className="border-t border-zinc-900 bg-[#070709] py-6 text-center text-xs text-zinc-500">
        NIMO FF PANEL · Standalone Companion & Simulator
      </footer>

      {/* Floating Gaming Icon & Expandable Floating Overlay */}
      <FloatingPanelWidget
        isOpen={isFloatingOpen}
        isPanelActive={isPanelActive}
        features={features}
        onToggleOpen={() => setIsFloatingOpen((v) => !v)}
        onToggleFeature={handleToggleFeature}
        onStartPanel={() => setIsPanelActive(true)}
        onStopPanel={() => setIsPanelActive(false)}
      />

      {showAdminModal && (
        <AdminKeyDashboard
          serverUrl={serverUrl}
          adminToken={adminToken}
          onAdminTokenChange={setAdminToken}
          onClose={() => setShowAdminModal(false)}
        />
      )}

      {showAccountModal && (
        <AccountMembershipPanel
          deviceId={deviceId}
          serverUrl={serverUrl}
          customerToken={customerToken}
          customerUser={customerUser}
          onSessionChange={(tok, usr, mem) => {
            setCustomerToken(tok);
            setCustomerUser(usr);
            setCustomerMembership(mem);
          }}
          onClose={() => setShowAccountModal(false)}
        />
      )}
    </div>
  );
}

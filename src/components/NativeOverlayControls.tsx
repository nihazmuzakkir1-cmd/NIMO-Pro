import {
  Layers,
  Maximize2,
  Minimize2,
  Play,
  ShieldCheck,
  Square,
  Timer,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  OverlaySize,
  OverlayStatus,
  getNativeOverlayStatus,
  isAndroidNative,
  requestNotificationPermission,
  requestOverlayPermission,
  startNativeOverlay,
  stopNativeOverlay,
  updateNativeOverlayConfig,
} from '../native/nimoBridge';

interface NativeOverlayControlsProps {
  onOpenWebFloat: () => void;
}

export function NativeOverlayControls({
  onOpenWebFloat,
}: NativeOverlayControlsProps) {
  const nativeAndroid = isAndroidNative();
  const [status, setStatus] = useState<OverlayStatus>({
    running: false,
    permissionGranted: false,
    opacity: 0.92,
    size: 'standard',
    minimized: false,
    x: 36,
    y: 180,
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const refreshStatus = async () => {
    if (!nativeAndroid) return;
    const next = await getNativeOverlayStatus();
    setStatus(next);
  };

  useEffect(() => {
    void refreshStatus();
    if (!nativeAndroid) return;
    const onFocus = () => {
      void refreshStatus();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [nativeAndroid]);

  const handleGrantPermission = async () => {
    setFeedback(null);
    await requestNotificationPermission();
    const res = await requestOverlayPermission();
    if (res.granted) {
      await refreshStatus();
    } else {
      setFeedback(
        'Enable "Display over other apps" for NIMO FF PANEL in Android Settings, then return here.',
      );
    }
  };

  const handleStartOverlay = async () => {
    setFeedback(null);
    if (!nativeAndroid) {
      onOpenWebFloat();
      setFeedback(
        'Web preview floating companion opened. Install the Android APK to float over Free Fire and other apps.',
      );
      return;
    }

    await requestNotificationPermission();
    if (!status.permissionGranted) {
      await handleGrantPermission();
      return;
    }

    try {
      await startNativeOverlay(status.opacity, status.size);
      await refreshStatus();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to start floating overlay.',
      );
    }
  };

  const handleStopOverlay = async () => {
    setFeedback(null);
    if (!nativeAndroid) return;
    await stopNativeOverlay();
    await refreshStatus();
  };

  const handleOpacityChange = async (nextOpacity: number) => {
    setStatus((prev) => ({...prev, opacity: nextOpacity}));
    await updateNativeOverlayConfig({opacity: nextOpacity});
  };

  const handleSizeChange = async (nextSize: OverlaySize) => {
    setStatus((prev) => ({...prev, size: nextSize}));
    await updateNativeOverlayConfig({size: nextSize});
  };

  const handleToggleMinimize = async () => {
    const nextMin = !status.minimized;
    setStatus((prev) => ({...prev, minimized: nextMin}));
    await updateNativeOverlayConfig({minimized: nextMin});
  };

  return (
    <section
      aria-label="Android Floating Overlay System"
      className="rounded-2xl border border-rose-500/35 bg-[#101014] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-zinc-800/80 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <Layers className="h-3.5 w-3.5 text-rose-500" />
            <span>Android Foreground Companion Overlay</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                status.running ? 'font-semibold text-rose-400' : 'text-zinc-400'
              }
            >
              {status.running ? 'Service Active' : 'Service Standby'}
            </span>
            {nativeAndroid && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    status.permissionGranted
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }
                >
                  {status.permissionGranted
                    ? 'Overlay Permission Granted'
                    : 'Overlay Permission Needed'}
                </span>
              </>
            )}
          </div>
          <h2 className="font-display mt-1.5 text-xl font-bold tracking-wide text-white">
            Floating Companion Overlay
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Remains visible over Free Fire and other apps with a live gaming
            timer, legitimate display refresh rate/FPS readout, sensitivity
            guide, HUD layout guide, and aim drill shortcuts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {nativeAndroid && !status.permissionGranted && (
            <button
              type="button"
              onClick={handleGrantPermission}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              Grant Overlay Permission
            </button>
          )}

          <button
            type="button"
            onClick={handleStartOverlay}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-bold tracking-wide text-white transition-all hover:bg-rose-500 neon-crimson-glow whitespace-nowrap cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Start Floating Panel
          </button>

          <button
            type="button"
            onClick={handleStopOverlay}
            disabled={nativeAndroid && !status.running}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-xs font-bold tracking-wide text-zinc-200 transition-colors hover:border-rose-500/50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current text-rose-500" />
            Stop Floating Panel
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-[#08080b] px-3.5 py-2.5 text-xs text-zinc-300">
          {feedback}
        </div>
      )}

      {/* Overlay Controls Grid */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Transparency */}
        <div className="space-y-2 rounded-xl border border-zinc-800/80 bg-[#0b0b0f] p-4">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="native-overlay-opacity"
              className="font-medium text-zinc-300"
            >
              Overlay Transparency
            </label>
            <span className="font-mono font-semibold tabular-nums text-rose-400">
              {Math.round(status.opacity * 100)}%
            </span>
          </div>
          <input
            id="native-overlay-opacity"
            type="range"
            min={35}
            max={100}
            value={Math.round(status.opacity * 100)}
            onChange={(e) =>
              void handleOpacityChange(Number(e.target.value) / 100)
            }
            className="crimson-slider w-full"
          />
        </div>

        {/* Custom Panel Size */}
        <div className="space-y-2 rounded-xl border border-zinc-800/80 bg-[#0b0b0f] p-4">
          <span className="block text-xs font-medium text-zinc-300">
            Floating Panel Size
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(['compact', 'standard', 'large'] as OverlaySize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => void handleSizeChange(sz)}
                className={`min-h-[38px] rounded-lg border px-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  status.size === sz
                    ? 'border-rose-500 bg-rose-600/20 text-white'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* Window State & Saved Position */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#0b0b0f] p-4">
          <div>
            <span className="block text-xs font-medium text-zinc-300">
              Window State & Position
            </span>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xs tabular-nums text-zinc-400">
              <Timer className="h-3.5 w-3.5 text-rose-400" />
              Saved at ({status.x}, {status.y})
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleToggleMinimize()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:border-rose-500/50 whitespace-nowrap cursor-pointer"
          >
            {status.minimized ? (
              <>
                <Maximize2 className="h-3.5 w-3.5 text-rose-400" />
                Expand
              </>
            ) : (
              <>
                <Minimize2 className="h-3.5 w-3.5 text-rose-400" />
                Minimize
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

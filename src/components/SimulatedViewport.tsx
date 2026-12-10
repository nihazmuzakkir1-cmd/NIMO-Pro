import {Play, Square} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {FeatureState, HudConfig, SensitivityConfig} from '../types/panel';

interface SimulatedViewportProps {
  isPanelActive: boolean;
  features: FeatureState;
  sensitivity: SensitivityConfig;
  hud: HudConfig;
  onStartPanel: () => void;
  onStopPanel: () => void;
}

interface SimTarget {
  id: string;
  label: string;
  baseX: number;
  baseY: number;
  speed: number;
  phase: number;
  hp: number;
  distance: number;
  behindCover: boolean;
}

const INITIAL_TARGETS: SimTarget[] = [
  {
    id: 'T1',
    label: 'ALPHA-01',
    baseX: 24,
    baseY: 48,
    speed: 0.7,
    phase: 0,
    hp: 100,
    distance: 22,
    behindCover: false,
  },
  {
    id: 'T2',
    label: 'BRAVO-02',
    baseX: 54,
    baseY: 42,
    speed: 0.55,
    phase: 2.1,
    hp: 84,
    distance: 34,
    behindCover: true,
  },
  {
    id: 'T3',
    label: 'CHARLIE-03',
    baseX: 78,
    baseY: 54,
    speed: 0.85,
    phase: 4.0,
    hp: 62,
    distance: 17,
    behindCover: false,
  },
];

export function SimulatedViewport({
  isPanelActive,
  features,
  sensitivity,
  hud,
  onStartPanel,
  onStopPanel,
}: SimulatedViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pointer, setPointer] = useState({x: 50, y: 48});
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let frameId: number;
    let startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      setTick(elapsed);
      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    // Sensitivity Settings simulation subtly alters reticle responsiveness around center
    const sensFactor = features.sensitivitySettings && isPanelActive
      ? 0.75 + (sensitivity.general / 100) * 0.45
      : 1;

    const adjustedX = Math.max(
      6,
      Math.min(94, 50 + (rawX - 50) * sensFactor),
    );
    const adjustedY = Math.max(
      8,
      Math.min(92, 50 + (rawY - 50) * sensFactor),
    );
    setPointer({x: adjustedX, y: adjustedY});
  };

  // Compute live target coordinates
  const targets = INITIAL_TARGETS.map((t) => {
    const offsetX = Math.sin(tick * t.speed + t.phase) * 7.5;
    const offsetY = Math.cos(tick * (t.speed * 0.7) + t.phase) * 2.5;
    return {
      ...t,
      x: t.baseX + offsetX,
      y: t.baseY + offsetY,
    };
  });

  // Determine nearest target for simulated Aimbot / Aim Lock preview
  let nearestTarget = targets[0];
  let nearestDist = Infinity;
  for (const t of targets) {
    const headY = t.y - 7.5;
    const d = Math.hypot(t.x - pointer.x, headY - pointer.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearestTarget = t;
    }
  }

  const aimAssistActive =
    isPanelActive &&
    (features.aimbot || features.aimLock || features.autoHeadshot) &&
    nearestDist < 24;

  const reticleX = aimAssistActive
    ? pointer.x + (nearestTarget.x - pointer.x) * (features.aimLock ? 0.55 : 0.35)
    : pointer.x;

  const targetAimY =
    features.autoHeadshot || features.headshotMode
      ? nearestTarget.y - 8
      : nearestTarget.y - 1;

  const reticleY = aimAssistActive
    ? pointer.y + (targetAimY - pointer.y) * (features.aimLock ? 0.55 : 0.35)
    : pointer.y;

  const accentStroke =
    !isPanelActive || !features.hudCustomization
      ? '#f43f5e'
      : hud.hudAccent === 'amber'
        ? '#fbbf24'
        : hud.hudAccent === 'ice'
          ? '#7dd3fc'
          : '#f43f5e';

  const overlayOpacity =
    isPanelActive && features.hudCustomization ? hud.hudOpacity / 100 : 0.9;

  const reticleScale =
    isPanelActive && features.hudCustomization ? hud.hudScale / 100 : 1;

  const crosshairStyle =
    isPanelActive && features.hudCustomization ? hud.crosshairStyle : 'cross';

  return (
    <section
      aria-label="Interactive Simulated Panel Preview"
      className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-4 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-zinc-800/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold tracking-wide text-white">
            Interactive Training Preview
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Move pointer or touch inside the arena to test simulated HUD,
            sensitivity, and overlay modules.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isPanelActive ? (
            <button
              type="button"
              onClick={onStartPanel}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold tracking-wide text-white transition-all hover:bg-rose-500 neon-crimson-glow whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              START PANEL
            </button>
          ) : (
            <button
              type="button"
              onClick={onStopPanel}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-bold tracking-wide text-zinc-100 transition-colors hover:border-rose-500/60 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current text-rose-500" />
              STOP PANEL
            </button>
          )}
        </div>
      </div>

      {/* Interactive Simulated Arena Viewport */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        className="relative mt-4 h-[320px] w-full select-none overflow-hidden rounded-xl border border-zinc-800 bg-[#08080b] touch-none sm:h-[380px]"
      >
        {/* Perspective Tactical Grid Backdrop */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="arenaGlow" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#e11d48" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#070709" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="100" height="100" fill="url(#arenaGlow)" />

          {/* Horizon & Range Grid */}
          <line
            x1="0"
            y1="32"
            x2="100"
            y2="32"
            stroke="#27272f"
            strokeWidth="0.25"
          />
          {[10, 25, 40, 50, 60, 75, 90].map((gx) => (
            <line
              key={gx}
              x1={gx}
              y1="32"
              x2={50 + (gx - 50) * 1.9}
              y2="100"
              stroke="#1f1f27"
              strokeWidth="0.25"
            />
          ))}
          {[40, 52, 66, 82].map((gy) => (
            <line
              key={gy}
              x1="0"
              y1={gy}
              x2="100"
              y2={gy}
              stroke="#1a1a22"
              strokeWidth="0.25"
            />
          ))}

          {/* Cover Barrier behind/in front of target 2 */}
          <rect
            x="45"
            y="43"
            width="18"
            height="14"
            rx="0.8"
            fill="#14141b"
            stroke="#2e2e38"
            strokeWidth="0.4"
          />

          {/* Simulated Targets */}
          {targets.map((t) => {
            const showThroughWall = isPanelActive && features.wallhack;
            const showEsp = isPanelActive && features.esp;
            const showHeadMarker =
              isPanelActive && (features.autoHeadshot || features.headshotMode);
            const isHiddenBehindWall = t.behindCover && !showThroughWall;

            return (
              <g
                key={t.id}
                style={{opacity: isHiddenBehindWall ? 0.16 : 1}}
              >
                {/* Silhouette Body */}
                <circle
                  cx={t.x}
                  cy={t.y - 7.5}
                  r="2.1"
                  fill={showThroughWall ? 'rgba(244,63,94,0.35)' : '#52525b'}
                  stroke={showThroughWall ? accentStroke : '#71717a'}
                  strokeWidth="0.35"
                />
                <path
                  d={`M ${t.x - 3} ${t.y - 4.8} L ${t.x + 3} ${t.y - 4.8} L ${t.x + 2.3} ${t.y + 4.5} L ${t.x - 2.3} ${t.y + 4.5} Z`}
                  fill={showThroughWall ? 'rgba(244,63,94,0.22)' : '#3f3f46'}
                  stroke={showThroughWall ? accentStroke : '#71717a'}
                  strokeWidth="0.35"
                />

                {/* ESP Bounding Box */}
                {showEsp && (
                  <g style={{opacity: overlayOpacity}}>
                    <rect
                      x={t.x - 4.4}
                      y={t.y - 10.6}
                      width="8.8"
                      height="16.4"
                      fill="none"
                      stroke={accentStroke}
                      strokeWidth="0.35"
                      strokeDasharray="1.8 0.8"
                    />
                    <line
                      x1="50"
                      y1="98"
                      x2={t.x}
                      y2={t.y + 5.8}
                      stroke={accentStroke}
                      strokeOpacity="0.35"
                      strokeWidth="0.25"
                    />
                  </g>
                )}

                {/* Headshot Mode / Auto Headshot Marker */}
                {showHeadMarker && (
                  <circle
                    cx={t.x}
                    cy={t.y - 7.5}
                    r="3.2"
                    fill="none"
                    stroke={accentStroke}
                    strokeWidth="0.4"
                    style={{opacity: overlayOpacity}}
                  />
                )}
              </g>
            );
          })}

          {/* Aim Lock Magnetic Arc */}
          {aimAssistActive && (
            <line
              x1={reticleX}
              y1={reticleY}
              x2={nearestTarget.x}
              y2={targetAimY}
              stroke={accentStroke}
              strokeWidth="0.45"
              strokeDasharray="1.2 1.2"
              style={{opacity: overlayOpacity}}
            />
          )}

          {/* Custom Crosshair Reticle */}
          <g
            transform={`translate(${reticleX}, ${reticleY}) scale(${reticleScale})`}
            style={{opacity: overlayOpacity}}
          >
            {crosshairStyle === 'dot' && (
              <circle cx="0" cy="0" r="1.1" fill={accentStroke} />
            )}
            {crosshairStyle === 'cross' && (
              <g stroke={accentStroke} strokeWidth="0.45">
                <line x1="-3.5" y1="0" x2="-1.2" y2="0" />
                <line x1="1.2" y1="0" x2="3.5" y2="0" />
                <line x1="0" y1="-3.5" x2="0" y2="-1.2" />
                <line x1="0" y1="1.2" x2="0" y2="3.5" />
              </g>
            )}
            {crosshairStyle === 'tactical' && (
              <g stroke={accentStroke} strokeWidth="0.4" fill="none">
                <circle cx="0" cy="0" r="2.8" strokeOpacity="0.7" />
                <circle cx="0" cy="0" r="0.55" fill={accentStroke} />
                <line x1="-4.4" y1="0" x2="-2.2" y2="0" />
                <line x1="2.2" y1="0" x2="4.4" y2="0" />
                <line x1="0" y1="-4.4" x2="0" y2="-2.2" />
                <line x1="0" y1="2.2" x2="0" y2="4.4" />
              </g>
            )}
            {crosshairStyle === 'diamond' && (
              <g stroke={accentStroke} strokeWidth="0.42" fill="none">
                <polygon points="0,-3.4 3.4,0 0,3.4 -3.4,0" />
                <circle cx="0" cy="0" r="0.5" fill={accentStroke} />
              </g>
            )}
          </g>
        </svg>

        {/* Player Information HTML Overlay Labels */}
        {isPanelActive &&
          features.playerInformation &&
          targets.map((t) => (
            <div
              key={`info-${t.id}`}
              style={{
                left: `${t.x}%`,
                top: `${Math.max(8, t.y - 17)}%`,
                opacity: overlayOpacity,
              }}
              className="pointer-events-none absolute -translate-x-1/2 rounded border border-zinc-700/80 bg-[#0b0b0f]/90 px-2 py-0.5 text-[10px] font-mono tabular-nums text-zinc-200 whitespace-nowrap"
            >
              <span className="font-semibold text-rose-400">{t.label}</span>
              <span className="mx-1 text-zinc-500">·</span>
              <span>{t.distance}m</span>
              <span className="mx-1 text-zinc-500">·</span>
              <span>{t.hp} HP</span>
            </div>
          ))}

        {/* Enemy Detection Corner Mini-Radar */}
        {isPanelActive && features.enemyDetection && (
          <div
            style={{opacity: overlayOpacity}}
            className="pointer-events-none absolute top-3 right-3 flex h-20 w-20 flex-col items-center justify-center rounded-full border border-rose-500/40 bg-[#09090d]/85 backdrop-blur-sm"
          >
            <div className="relative h-14 w-14 rounded-full border border-zinc-800">
              <div className="absolute inset-3 rounded-full border border-zinc-800/70" />
              <div className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
              {targets.map((t) => (
                <div
                  key={`blip-${t.id}`}
                  style={{
                    left: `${Math.min(88, Math.max(12, t.x))}%`,
                    top: `${Math.min(88, Math.max(12, t.y))}%`,
                  }}
                  className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500"
                />
              ))}
            </div>
          </div>
        )}

        {/* Simulation Mode Caption */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-zinc-800/90 bg-[#09090d]/90 px-2.5 py-1 text-[11px] text-zinc-400">
          {isPanelActive ? (
            <span>
              Simulated UI Preview Active · Sensitivity{' '}
              <span className="font-mono tabular-nums text-zinc-200">
                {features.sensitivitySettings ? sensitivity.general : 'Default'}
              </span>
            </span>
          ) : (
            <span>Panel Standby · Press START PANEL to preview modules</span>
          )}
        </div>
      </div>
    </section>
  );
}

import {RotateCcw} from 'lucide-react';
import {
  CrosshairStyle,
  HudAccent,
  HudConfig,
  SensitivityConfig,
} from '../types/panel';

interface SensitivityAndHudPanelProps {
  sensitivityEnabled: boolean;
  hudEnabled: boolean;
  sensitivity: SensitivityConfig;
  hud: HudConfig;
  onChangeSensitivity: (key: keyof SensitivityConfig, value: number) => void;
  onChangeHud: <K extends keyof HudConfig>(key: K, value: HudConfig[K]) => void;
  onResetCalibration: () => void;
}

const SENSITIVITY_LABELS: {key: keyof SensitivityConfig; label: string}[] = [
  {key: 'general', label: 'General Sensitivity'},
  {key: 'redDot', label: 'Red Dot Sight'},
  {key: 'scope2x', label: '2x Scope'},
  {key: 'scope4x', label: '4x Scope'},
  {key: 'sniperScope', label: 'Sniper Scope'},
  {key: 'freeLook', label: 'Free Look Camera'},
];

const CROSSHAIR_OPTIONS: {id: CrosshairStyle; label: string}[] = [
  {id: 'tactical', label: 'Tactical'},
  {id: 'cross', label: 'Classic Cross'},
  {id: 'dot', label: 'Precision Dot'},
  {id: 'diamond', label: 'Diamond'},
];

const ACCENT_OPTIONS: {id: HudAccent; label: string; swatch: string}[] = [
  {id: 'crimson', label: 'Crimson', swatch: 'bg-rose-500'},
  {id: 'amber', label: 'Amber', swatch: 'bg-amber-400'},
  {id: 'ice', label: 'Ice White', swatch: 'bg-sky-300'},
];

export function SensitivityAndHudPanel({
  sensitivityEnabled,
  hudEnabled,
  sensitivity,
  hud,
  onChangeSensitivity,
  onChangeHud,
  onResetCalibration,
}: SensitivityAndHudPanelProps) {
  return (
    <section
      aria-label="Sensitivity and HUD Customization"
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      {/* Sensitivity Settings */}
      <div className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-white">
              Sensitivity Settings
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {sensitivityEnabled
                ? 'Active in simulated viewport'
                : 'Module currently OFF · Toggle ON to apply in viewport'}
            </p>
          </div>
          <button
            type="button"
            onClick={onResetCalibration}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {SENSITIVITY_LABELS.map((item) => {
            const val = sensitivity[item.key];
            return (
              <div key={item.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor={`sens-${item.key}`}
                    className="font-medium text-zinc-300"
                  >
                    {item.label}
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-rose-400">
                    {val}
                  </span>
                </div>
                <input
                  id={`sens-${item.key}`}
                  type="range"
                  min={0}
                  max={100}
                  value={val}
                  onChange={(e) =>
                    onChangeSensitivity(item.key, Number(e.target.value))
                  }
                  className="crimson-slider w-full"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* HUD Customization */}
      <div className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-5 sm:p-6">
        <div className="border-b border-zinc-800/80 pb-4">
          <h2 className="font-display text-lg font-bold tracking-wide text-white">
            HUD Customization
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            {hudEnabled
              ? 'Custom reticle and overlay geometry active'
              : 'Module currently OFF · Toggle ON to apply in viewport'}
          </p>
        </div>

        <div className="mt-5 space-y-5">
          {/* Crosshair Style */}
          <div>
            <span className="block text-xs font-medium text-zinc-300">
              Crosshair Geometry
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CROSSHAIR_OPTIONS.map((opt) => {
                const active = hud.crosshairStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeHud('crosshairStyle', opt.id)}
                    className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-rose-500 bg-rose-600/20 text-white neon-crimson-subtle'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Overlay Accent */}
          <div>
            <span className="block text-xs font-medium text-zinc-300">
              Overlay Accent Color
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const active = hud.hudAccent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeHud('hudAccent', opt.id)}
                    className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-rose-500 bg-rose-600/20 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${opt.swatch}`}
                      aria-hidden="true"
                    />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Opacity & Scale */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="hud-opacity"
                  className="font-medium text-zinc-300"
                >
                  Overlay Opacity
                </label>
                <span className="font-mono font-semibold tabular-nums text-rose-400">
                  {hud.hudOpacity}%
                </span>
              </div>
              <input
                id="hud-opacity"
                type="range"
                min={30}
                max={100}
                value={hud.hudOpacity}
                onChange={(e) =>
                  onChangeHud('hudOpacity', Number(e.target.value))
                }
                className="crimson-slider w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="hud-scale" className="font-medium text-zinc-300">
                  Reticle Scale
                </label>
                <span className="font-mono font-semibold tabular-nums text-rose-400">
                  {hud.hudScale}%
                </span>
              </div>
              <input
                id="hud-scale"
                type="range"
                min={75}
                max={140}
                value={hud.hudScale}
                onChange={(e) => onChangeHud('hudScale', Number(e.target.value))}
                className="crimson-slider w-full"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

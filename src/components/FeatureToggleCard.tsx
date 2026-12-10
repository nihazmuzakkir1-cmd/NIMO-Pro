import {
  Crosshair,
  Eye,
  Focus,
  Gauge,
  LayoutTemplate,
  Lock,
  Radar,
  ScanEye,
  Skull,
  UserCheck,
} from 'lucide-react';
import {motion} from 'motion/react';
import {FeatureDefinition, FeatureKey} from '../types/panel';
import {AnimatedSwitch} from './AnimatedSwitch';

interface FeatureToggleCardProps {
  feature: FeatureDefinition;
  enabled: boolean;
  isPanelActive: boolean;
  onToggle: (key: FeatureKey) => void;
}

const FEATURE_ICONS: Record<FeatureKey, typeof Crosshair> = {
  autoHeadshot: Crosshair,
  aimbot: Focus,
  esp: ScanEye,
  wallhack: Eye,
  aimLock: Lock,
  headshotMode: Skull,
  enemyDetection: Radar,
  playerInformation: UserCheck,
  sensitivitySettings: Gauge,
  hudCustomization: LayoutTemplate,
};

export function FeatureToggleCard({
  feature,
  enabled,
  isPanelActive,
  onToggle,
}: FeatureToggleCardProps) {
  const Icon = FEATURE_ICONS[feature.key];
  const visuallyLit = enabled && isPanelActive;

  return (
    <motion.div
      layout
      transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
      className={`group flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 sm:p-5 ${
        visuallyLit
          ? 'border-rose-500/60 bg-[#141016] neon-crimson-subtle'
          : enabled
            ? 'border-rose-500/30 bg-[#111116]'
            : 'border-zinc-800/80 bg-[#101014] hover:border-zinc-700/80'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              visuallyLit
                ? 'border-rose-500/50 bg-rose-600/20 text-rose-400'
                : enabled
                  ? 'border-rose-500/30 bg-rose-950/30 text-rose-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400'
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <h3 className="font-display truncate text-base font-semibold tracking-wide text-white">
              {feature.title}
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              <span>{feature.category}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-mono font-semibold ${
                  enabled ? 'text-rose-400' : 'text-zinc-500'
                }`}
              >
                {enabled ? 'ON' : 'OFF'}
              </span>
            </p>
          </div>
        </div>

        <AnimatedSwitch
          checked={enabled}
          onToggle={() => onToggle(feature.key)}
          label={feature.title}
        />
      </div>

      <p className="mt-3 text-xs leading-relaxed text-zinc-400">
        {feature.description}
      </p>
    </motion.div>
  );
}

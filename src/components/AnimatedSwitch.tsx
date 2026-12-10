import {motion} from 'motion/react';

interface AnimatedSwitchProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
  compact?: boolean;
}

export function AnimatedSwitch({
  checked,
  onToggle,
  label,
  compact = false,
}: AnimatedSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${label}: ${checked ? 'ON' : 'OFF'}`}
      onClick={onToggle}
      className={`group relative inline-flex items-center shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0e] ${
        compact ? 'h-7 w-13 p-0.5' : 'min-h-[44px] min-w-[68px] px-1.5 py-2'
      } ${
        checked
          ? 'border-rose-500/70 bg-rose-600/20'
          : 'border-zinc-700/80 bg-zinc-900/90 hover:border-zinc-600'
      }`}
    >
      <span
        className={`relative flex items-center rounded-full transition-colors duration-200 ${
          compact ? 'h-6 w-12' : 'h-7 w-14'
        } ${checked ? 'bg-rose-600 neon-crimson-glow' : 'bg-zinc-800'}`}
      >
        <motion.span
          layout
          transition={{
            type: 'spring',
            stiffness: 520,
            damping: 32,
          }}
          className={`inline-block rounded-full bg-white shadow-sm ${
            compact ? 'h-4.5 w-4.5' : 'h-5 w-5'
          }`}
          style={{
            x: checked ? (compact ? 24 : 30) : 4,
          }}
        />
      </span>
    </button>
  );
}

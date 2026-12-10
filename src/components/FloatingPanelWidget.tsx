import {
  Activity,
  Minimize2,
  Play,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useRef, useState} from 'react';
import {FEATURE_LIST, FeatureKey, FeatureState} from '../types/panel';
import {AnimatedSwitch} from './AnimatedSwitch';

interface FloatingPanelWidgetProps {
  isOpen: boolean;
  isPanelActive: boolean;
  features: FeatureState;
  onToggleOpen: () => void;
  onToggleFeature: (key: FeatureKey) => void;
  onStartPanel: () => void;
  onStopPanel: () => void;
}

export function FloatingPanelWidget({
  isOpen,
  isPanelActive,
  features,
  onToggleOpen,
  onToggleFeature,
  onStartPanel,
  onStopPanel,
}: FloatingPanelWidgetProps) {
  const [imgError, setImgError] = useState(false);
  const dragMovedRef = useRef(false);

  return (
    <>
      {/* Draggable Floating Gaming Icon */}
      <motion.div
        drag
        dragMomentum={false}
        dragElastic={0.08}
        onDragStart={() => {
          dragMovedRef.current = true;
        }}
        onDragEnd={() => {
          setTimeout(() => {
            dragMovedRef.current = false;
          }, 80);
        }}
        className="fixed right-4 bottom-5 z-50 touch-none sm:right-6 sm:bottom-6"
      >
        <button
          type="button"
          onClick={() => {
            if (!dragMovedRef.current) {
              onToggleOpen();
            }
          }}
          aria-label={
            isOpen ? 'Minimize floating panel' : 'Open floating gaming panel'
          }
          title="Drag or click to toggle NIMO FF PANEL overlay"
          className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 bg-[#0b0b0f] transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer ${
            isPanelActive
              ? 'border-rose-500 neon-crimson-glow'
              : 'border-zinc-700 hover:border-rose-500/70'
          }`}
        >
          {!imgError ? (
            <img
              src="/src/assets/images/nimo_gaming_icon_1796906227163.jpg"
              alt="NIMO FF PANEL floating icon"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              draggable={false}
              className="h-full w-full object-cover pointer-events-none select-none"
            />
          ) : (
            <ShieldAlert className="h-6 w-6 text-rose-500" />
          )}
        </button>
      </motion.div>

      {/* Modern Floating Panel Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.aside
            initial={{opacity: 0, scale: 0.94, y: 16}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.94, y: 16}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            aria-label="Floating NIMO FF PANEL overlay"
            className="fixed right-3 bottom-22 z-50 flex max-h-[74vh] w-[calc(100vw-24px)] max-w-[360px] flex-col overflow-hidden rounded-2xl border border-rose-500/45 bg-[#0b0b0f]/95 shadow-2xl backdrop-blur-xl neon-crimson-subtle sm:right-6 sm:bottom-24"
          >
            {/* Floating Header */}
            <div className="flex items-center justify-between border-b border-zinc-800/90 bg-[#111117]/90 px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-rose-500/50 bg-zinc-950">
                  {!imgError ? (
                    <img
                      src="/src/assets/images/nimo_gaming_icon_1796906227163.jpg"
                      alt="NIMO emblem"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <ShieldAlert className="h-4 w-4 text-rose-500" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-display truncate text-sm font-bold tracking-wider text-white">
                    NIMO <span className="text-rose-500">FF</span> PANEL
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <Activity
                      className={`h-3 w-3 shrink-0 ${
                        isPanelActive ? 'text-rose-400' : 'text-zinc-500'
                      }`}
                    />
                    <span className="truncate">
                      {isPanelActive
                        ? 'Simulated Overlay Active'
                        : 'Simulated Overlay Standby'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleOpen}
                  aria-label="Minimize panel"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white cursor-pointer"
                >
                  <Minimize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleOpen}
                  aria-label="Close panel"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-rose-400 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* START / STOP Quick Action Strip */}
            <div className="grid grid-cols-2 gap-2 border-b border-zinc-800/80 bg-[#0d0d12] p-3">
              <button
                type="button"
                onClick={onStartPanel}
                disabled={isPanelActive}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 ${
                  isPanelActive
                    ? 'cursor-default border border-rose-500/40 bg-rose-600/20 text-rose-300'
                    : 'cursor-pointer bg-rose-600 text-white hover:bg-rose-500 neon-crimson-glow'
                }`}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                START PANEL
              </button>

              <button
                type="button"
                onClick={onStopPanel}
                disabled={!isPanelActive}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 ${
                  !isPanelActive
                    ? 'cursor-default border-zinc-800 bg-zinc-900/60 text-zinc-500'
                    : 'cursor-pointer border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-rose-500/50 hover:text-rose-300'
                }`}
              >
                <Square className="h-3.5 w-3.5 fill-current text-rose-500" />
                STOP PANEL
              </button>
            </div>

            {/* Quick Feature Toggle List */}
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {FEATURE_LIST.map((item) => {
                const enabled = features[item.key];
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition-colors ${
                      enabled
                        ? 'border-rose-500/35 bg-rose-950/15'
                        : 'border-zinc-800/70 bg-zinc-950/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-100">
                        {item.title}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-400">
                        {enabled ? 'ON' : 'OFF'}
                      </p>
                    </div>
                    <AnimatedSwitch
                      checked={enabled}
                      onToggle={() => onToggleFeature(item.key)}
                      label={item.title}
                      compact
                    />
                  </div>
                );
              })}
            </div>

            <div className="border-t border-zinc-800/80 bg-[#09090d] px-4 py-2 text-center text-[11px] text-zinc-500">
              Browser UI simulation only · No external app connection
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}

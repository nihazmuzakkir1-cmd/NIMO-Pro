interface TopBarProps {
  activeSection: 'all' | 'controls' | 'calibration' | 'preview';
  onNavigate: (section: 'all' | 'controls' | 'calibration' | 'preview') => void;
  isFloatingOpen: boolean;
  onToggleFloating: () => void;
}

export function TopBar({
  activeSection,
  onNavigate,
  isFloatingOpen,
  onToggleFloating,
}: TopBarProps) {
  const navItems: {id: 'all' | 'controls' | 'calibration' | 'preview'; label: string}[] = [
    {id: 'all', label: 'Overview'},
    {id: 'controls', label: 'Modules'},
    {id: 'calibration', label: 'Sensitivity'},
    {id: 'preview', label: 'Viewport'},
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#070709]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('all');
          }}
          className="font-display text-lg font-bold tracking-wider text-white whitespace-nowrap shrink-0 sm:text-xl"
        >
          NIMO <span className="text-rose-500 neon-crimson-text">FF</span> PANEL
        </a>

        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-6 md:flex"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`min-h-[40px] px-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-rose-400 underline decoration-rose-500 decoration-2 underline-offset-8'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleFloating}
            className={`min-h-[44px] rounded-lg border px-4 py-2 text-xs font-semibold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isFloatingOpen
                ? 'border-rose-500 bg-rose-600 text-white neon-crimson-glow'
                : 'border-rose-500/50 bg-rose-600/15 text-rose-300 hover:bg-rose-600/25 hover:text-white'
            }`}
          >
            {isFloatingOpen ? 'Hide Float Menu' : 'Open Float Menu'}
          </button>
        </div>
      </div>
    </header>
  );
}

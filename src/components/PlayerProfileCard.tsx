import {Check, Edit3, Shield, Sliders} from 'lucide-react';
import {useState} from 'react';
import {PlayerProfile} from '../types/panel';

interface PlayerProfileCardProps {
  profile: PlayerProfile;
  enabledCount: number;
  totalCount: number;
  onUpdateProfile: (next: Partial<PlayerProfile>) => void;
  onApplyPreset: (preset: 'Balanced' | 'Rush' | 'Sniper') => void;
}

export function PlayerProfileCard({
  profile,
  enabledCount,
  totalCount,
  onUpdateProfile,
  onApplyPreset,
}: PlayerProfileCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftCallsign, setDraftCallsign] = useState(profile.callsign);
  const [draftClan, setDraftClan] = useState(profile.clanTag);
  const [imgError, setImgError] = useState(false);

  const handleSave = () => {
    const cleanedCallsign = draftCallsign.trim().slice(0, 18) || 'NIMO_PRO';
    const cleanedClan = draftClan.trim().slice(0, 10) || 'RED-VII';
    onUpdateProfile({
      callsign: cleanedCallsign,
      clanTag: cleanedClan,
    });
    setEditing(false);
  };

  const presets: ('Balanced' | 'Rush' | 'Sniper')[] = ['Balanced', 'Rush', 'Sniper'];

  return (
    <section
      aria-label="Player Profile"
      className="rounded-2xl border border-zinc-800/80 bg-[#101014] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-rose-500/40 bg-[#18181f] neon-crimson-subtle sm:h-18 sm:w-18">
            {!imgError ? (
              <img
                src="/src/assets/images/player_profile_avatar_1796906226961.jpg"
                alt={`${profile.callsign} tactical avatar`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-950/60 to-zinc-950 text-rose-400">
                <Shield className="h-7 w-7" />
              </div>
            )}
          </div>

          <div className="min-w-0">
            {editing ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={draftCallsign}
                  onChange={(e) => setDraftCallsign(e.target.value)}
                  maxLength={18}
                  aria-label="Player callsign"
                  className="h-10 w-36 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm font-semibold text-white focus:border-rose-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={draftClan}
                  onChange={(e) => setDraftClan(e.target.value)}
                  maxLength={10}
                  aria-label="Clan tag"
                  className="h-10 w-24 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm font-medium text-zinc-200 focus:border-rose-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <h2 className="font-display truncate text-xl font-bold tracking-wide text-white">
                  {profile.callsign}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setDraftCallsign(profile.callsign);
                    setDraftClan(profile.clanTag);
                    setEditing(true);
                  }}
                  aria-label="Edit player profile"
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className="font-medium text-rose-400">{profile.clanTag}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.rankTitle}</span>
              <span aria-hidden="true">·</span>
              <span>Region {profile.region}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-300">
                {enabledCount}/{totalCount} Active
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 lg:pt-0">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
            <Sliders className="h-3.5 w-3.5 text-rose-500" />
            Quick Preset
          </span>
          <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {presets.map((preset) => {
              const active = profile.activePreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-rose-600 text-white neon-crimson-glow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

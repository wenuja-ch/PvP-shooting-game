import { Pause, Volume2, VolumeX } from 'lucide-react';
import type { HudState } from '../game/types';
import { WEAPON_ORDER, WEAPONS } from '../shared/weapons';

interface HudOverlayProps {
  hud: HudState;
  onPause: () => void;
  onToggleMute: () => void;
}

export function HudOverlay({ hud, onPause, onToggleMute }: HudOverlayProps) {
  if (hud.phase !== 'playing') return null;

  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const healthLow = hud.health <= 30;
  const spreadPx = Math.round(6 + hud.crosshairSpread * 10);
  const weaponStats = WEAPONS[hud.weapon];
  const sortedPlayers = [...hud.players].sort(
    (a, b) => b.kills - a.kills || b.score - a.score,
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Sniper Scope Overlay */}
      {hud.alive && hud.scoped && (
        <div
          className="fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at center, transparent 28%, rgba(8, 8, 10, 0.96) 31%)',
          }}
        >
          <div className="fixed left-1/2 top-0 h-full w-px -translate-x-1/2 bg-black/75" />
          <div className="fixed left-0 top-1/2 h-px w-full -translate-y-1/2 bg-black/75" />
          <div className="fixed left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500" />
        </div>
      )}

      {/* Red edge flash when damaged */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 transition-opacity duration-75"
          style={{
            opacity: hud.damageFlash * 0.65,
            boxShadow: 'inset 0 0 110px 36px rgba(220, 38, 38, 0.85)',
          }}
        />
      )}

      {/* Top Row: Kills & Score on left, controls & live leaderboard on right */}
      <div className="flex items-start justify-between px-6 pt-5">
        <div className="rounded-lg border border-amber-100/15 bg-[#16100e]/82 px-4 py-2.5">
          <div className="flex items-center gap-3 text-sm text-[#e5d5c5]">
            <span className="font-display text-lg font-bold tracking-wide text-amber-400">
              Kills {hud.kills} / {hud.killLimit}
            </span>
            <span aria-hidden="true" className="text-amber-100/30">
              ·
            </span>
            <span className="font-mono-hud text-xs text-[#d6c4b2]">
              {hud.deaths} {hud.deaths === 1 ? 'death' : 'deaths'}
            </span>
            {hud.roomCode && (
              <>
                <span aria-hidden="true" className="text-amber-100/30">
                  ·
                </span>
                <span className="font-mono-hud text-xs text-[#b59f8c]">
                  Room {hud.roomCode}
                </span>
              </>
            )}
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-xs text-[#b59f8c]">Score</span>
            <span className="font-mono-hud text-xl font-bold text-[#faf3ec]">
              {hud.score.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2.5">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-100/15 bg-[#16100e]/82 text-[#e7d7c8] transition-colors hover:bg-[#2a1d18] focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {hud.muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Match menu"
              title="Menu (Esc)"
              className="flex h-10 items-center gap-1.5 rounded-lg border border-amber-100/15 bg-[#16100e]/82 px-3 text-xs font-medium text-[#e7d7c8] whitespace-nowrap shrink-0 transition-colors hover:bg-[#2a1d18] focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Menu</span>
            </button>
          </div>

          {/* Live PvP Leaderboard */}
          {sortedPlayers.length > 0 && (
            <div className="w-56 rounded-lg border border-amber-100/15 bg-[#16100e]/82 px-3 py-2">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[#b59f8c]">
                <span>Leaderboard</span>
                <span>K / D</span>
              </div>
              <div className="space-y-1.5">
                {sortedPlayers.map((p) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between text-xs ${
                      p.id === hud.localPlayerId
                        ? 'font-semibold text-amber-300'
                        : 'text-[#f0e2d4]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="font-mono-hud ml-2 shrink-0 text-[11px] text-[#cbb8a6]">
                      {p.kills} / {p.deaths}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Kill / Match announcement banner */}
      {hud.bannerText && (
        <div className="fixed left-1/2 top-20 -translate-x-1/2">
          <div className="rounded-lg border border-amber-400/35 bg-[#1a120f]/88 px-5 py-2 text-center">
            <p className="font-display text-lg font-semibold tracking-wide text-amber-300 whitespace-nowrap">
              {hud.bannerText}
            </p>
          </div>
        </div>
      )}

      {/* Respawn countdown banner */}
      {!hud.alive && (
        <div className="fixed left-1/2 top-36 -translate-x-1/2">
          <div className="rounded-lg border border-red-400/35 bg-[#1c100f]/90 px-5 py-2.5 text-center">
            <p className="font-display text-lg font-semibold text-red-300 whitespace-nowrap">
              Eliminated
            </p>
            <p className="mt-0.5 text-xs text-[#d6c4b2]">
              Respawning in {Math.max(0.1, hud.respawnTimer).toFixed(1)}s...
            </p>
          </div>
        </div>
      )}

      {/* Subtle pointer-lock prompt */}
      {hud.alive && !hud.pointerLocked && (
        <div className="fixed left-1/2 top-6 -translate-x-1/2">
          <div className="rounded-md border border-amber-200/20 bg-[#16100e]/85 px-3.5 py-1.5 text-xs text-[#e5d5c5] whitespace-nowrap">
            Click the yard to lock mouse aim · Esc for menu
          </div>
        </div>
      )}

      {/* Center Crosshair + Hitmarker (hidden while aiming down sights through the red dot) */}
      {hud.alive && !hud.ads && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-14 w-14">
            <div
              className={`absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                hud.lowAmmoWarn ? 'bg-red-400' : 'bg-amber-200'
              }`}
            />
            <div
              className="absolute left-1/2 h-2.5 w-0.5 -translate-x-1/2 bg-[#fff4e6]/90"
              style={{ bottom: `calc(50% + ${spreadPx}px)` }}
            />
            <div
              className="absolute left-1/2 h-2.5 w-0.5 -translate-x-1/2 bg-[#fff4e6]/90"
              style={{ top: `calc(50% + ${spreadPx}px)` }}
            />
            <div
              className="absolute top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-[#fff4e6]/90"
              style={{ right: `calc(50% + ${spreadPx}px)` }}
            />
            <div
              className="absolute top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-[#fff4e6]/90"
              style={{ left: `calc(50% + ${spreadPx}px)` }}
            />

            {hud.hitMarker !== 'none' && (
              <svg
                viewBox="0 0 36 36"
                className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2"
                aria-hidden="true"
              >
                <g
                  stroke={hud.hitMarker === 'kill' ? '#ef4444' : '#fbbf24'}
                  strokeWidth={hud.hitMarker === 'kill' ? '2.6' : '2'}
                  strokeLinecap="round"
                >
                  <line x1="7" y1="7" x2="13" y2="13" />
                  <line x1="29" y1="7" x2="23" y2="13" />
                  <line x1="7" y1="29" x2="13" y2="23" />
                  <line x1="29" y1="29" x2="23" y2="23" />
                </g>
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Bottom Row: Health (left), Controls hint (center), Blaster Ammo (right) */}
      <div className="fixed inset-x-0 bottom-0 flex items-end justify-between px-6 pb-5">
        <div className="w-60 rounded-lg border border-amber-100/15 bg-[#16100e]/85 px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-[#c9b4a0]">
              {!hud.alive ? 'Status · Respawning' : healthLow ? 'Health · Low' : 'Health'}
            </span>
            <span
              className={`font-mono-hud text-xl font-bold ${
                !hud.alive || healthLow ? 'text-red-400' : 'text-[#faf3ec]'
              }`}
            >
              {hud.health}
              <span className="text-xs font-normal text-[#a58e7a]">
                {' '}
                / {hud.maxHealth}
              </span>
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-[#2c211d]">
            <div
              className={`h-full transition-all duration-150 ${
                !hud.alive || healthLow
                  ? 'bg-red-500'
                  : hud.health <= 60
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{ width: `${healthPct}%` }}
            />
          </div>
        </div>

        <div className="hidden flex-col items-center gap-2 md:flex">
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-100/15 bg-[#16100e]/82 px-2 py-1.5">
            {WEAPON_ORDER.map((id) => {
              const w = WEAPONS[id];
              const active = id === hud.weapon;
              return (
                <div
                  key={id}
                  className={`flex items-center gap-1.5 rounded px-2 py-1 text-[11px] transition-colors ${
                    active
                      ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                      : 'text-[#a58e7a]'
                  }`}
                >
                  <span className="font-mono-hud font-bold">{w.slot}</span>
                  <span className="hidden lg:inline">{w.name.split(' ')[1]}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2.5 rounded-md bg-[#16100e]/70 px-3.5 py-1 text-[11px] text-[#cbb8a6]">
            <span>WASD Move</span>
            <span aria-hidden="true" className="text-amber-100/30">·</span>
            <span>Shift Sprint</span>
            <span aria-hidden="true" className="text-amber-100/30">·</span>
            <span>C Crouch</span>
            <span aria-hidden="true" className="text-amber-100/30">·</span>
            <span>Space Jump</span>
            <span aria-hidden="true" className="text-amber-100/30">·</span>
            <span>RMB Aim</span>
            <span aria-hidden="true" className="text-amber-100/30">·</span>
            <span>1-5 Guns</span>
          </div>
        </div>

        <div className="w-60 rounded-lg border border-amber-100/15 bg-[#16100e]/85 px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-[#c9b4a0]">
              {hud.isReloading
                ? 'Reloading'
                : hud.lowAmmoWarn
                  ? 'Press R to Reload'
                  : weaponStats.name}
            </span>
            <span
              className={`font-mono-hud text-xl font-bold ${
                hud.isReloading
                  ? 'text-sky-300'
                  : hud.ammo === 0
                    ? 'text-red-400'
                    : hud.ammo <= 3
                      ? 'text-amber-400'
                      : 'text-[#faf3ec]'
              }`}
            >
              {hud.ammo}
              <span className="text-xs font-normal text-[#a58e7a]">
                {' '}
                / {hud.maxAmmo}
              </span>
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-[#2c211d]">
            {hud.isReloading ? (
              <div
                className="h-full bg-sky-400 transition-all duration-75"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            ) : (
              <div
                className={`h-full transition-all duration-100 ${
                  hud.ammo === 0
                    ? 'bg-red-500'
                    : hud.ammo <= 3
                      ? 'bg-amber-400'
                      : 'bg-amber-500'
                }`}
                style={{
                  width: `${Math.round((hud.ammo / hud.maxAmmo) * 100)}%`,
                }}
              />
            )}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#a58e7a]">
            <span className="font-mono-hud uppercase">
              {weaponStats.automatic
                ? hud.autoFire
                  ? 'Auto'
                  : 'Semi'
                : weaponStats.actionLabel}
            </span>
            <span className="font-mono-hud uppercase">{hud.stance}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

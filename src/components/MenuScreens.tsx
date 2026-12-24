import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  LogOut,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HudState, MapId } from '../game/types';

interface MenuScreensProps {
  hud: HudState;
  initialRoomCode: string;
  onCreateRoom: (playerName: string, mapId: MapId) => void;
  onSelectMap: (mapId: MapId) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onStartMatch: () => void;
  onResume: () => void;
  onLeaveToMenu: () => void;
  onToggleMute: () => void;
  onClearError: () => void;
  onSensitivity: (v: number) => void;
  onFov: (v: number) => void;
  onBloom: (on: boolean) => void;
}

export function MenuScreens({
  hud,
  initialRoomCode,
  onCreateRoom,
  onSelectMap,
  onJoinRoom,
  onStartMatch,
  onResume,
  onLeaveToMenu,
  onToggleMute,
  onClearError,
  onSensitivity,
  onFov,
  onBloom,
}: MenuScreensProps) {
  const [playerName, setPlayerName] = useState('Ranger');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!copiedLink) return;
    const t = window.setTimeout(() => setCopiedLink(false), 1800);
    return () => window.clearTimeout(t);
  }, [copiedLink]);

  if (hud.phase === 'playing') return null;

  const accuracy =
    hud.shotsFired > 0
      ? Math.round((hud.shotsHit / hud.shotsFired) * 100)
      : 0;

  const sortedPlayers = [...hud.players].sort(
    (a, b) => b.kills - a.kills || b.score - a.score,
  );

  const handleCopyInvite = () => {
    if (!hud.roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${hud.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#120b09]/70 px-6">
      <div className="w-full max-w-lg rounded-xl border border-amber-200/20 bg-[#1a120f]/94 p-8 shadow-2xl">
        {/* START SCREEN (PvP ONLY) */}
        {hud.phase === 'start' && (
          <div>
            <p className="text-xs font-medium text-amber-400">
              3D First-Person PvP Arena
            </p>
            <h1 className="font-display mt-1 text-5xl font-bold tracking-tight text-[#faf3ec] [text-wrap:balance]">
              Scrapyard Dusk
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#d4c0ae]">
              Free-for-all PvP deathmatch in the sunset vehicle yard. No AI
              bots—first player to {hud.killLimit} eliminations wins.
            </p>

            {hud.networkError && (
              <p className="mt-3 rounded-md border border-red-400/35 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                {hud.networkError}
              </p>
            )}

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-lg border border-amber-100/12 bg-[#211611] px-4 py-3 text-xs">
                {[
                  ['Move', 'W A S D'],
                  ['Sprint', 'Shift'],
                  ['Crouch', 'C (hold)'],
                  ['Jump', 'Space'],
                  ['Shoot', 'Left Click'],
                  ['Aim (ADS)', 'Right Click'],
                  ['Reload', 'R'],
                  ['Switch Gun', '1-5 / Wheel'],
                  ['Fire Mode', 'V'],
                  ['Mute', 'M'],
                  ['Menu', 'Esc'],
                ].map(([label, key]) => (
                  <div key={label} className="flex items-center justify-between">
                    <span className="text-[#b8a390]">{label}</span>
                    <span className="font-mono-hud font-semibold text-[#f5efe8]">
                      {key}
                    </span>
                  </div>
                ))}
              </div>

              <div>
                <label
                  htmlFor="pvp-name"
                  className="block text-xs font-medium text-[#c9b4a0]"
                >
                  Your Callsign
                </label>
                <input
                  id="pvp-name"
                  type="text"
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => {
                    setPlayerName(e.target.value);
                    onClearError();
                  }}
                  placeholder="Enter callsign"
                  className="mt-1.5 w-full rounded-lg border border-amber-100/20 bg-[#261b16] px-3.5 py-2.5 text-sm text-[#faf3ec] placeholder-[#8f7b6a] focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#c9b4a0]">
                  Select Map
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg bg-[#241915] p-1">
                  <button
                    type="button"
                    onClick={() => onSelectMap('scrapyard')}
                    className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                      hud.mapId === 'scrapyard'
                        ? 'bg-amber-500 text-[#18100c]'
                        : 'text-[#d4c0ae] hover:text-[#faf3ec]'
                    }`}
                  >
                    Scrapyard Dusk
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMap('island')}
                    className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                      hud.mapId === 'island'
                        ? 'bg-amber-500 text-[#18100c]'
                        : 'text-[#d4c0ae] hover:text-[#faf3ec]'
                    }`}
                  >
                    Floating Island
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onCreateRoom(playerName, hud.mapId)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-[#18100c] whitespace-nowrap transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  <Crosshair className="h-4 w-4" />
                  <span>Create PvP Room</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
                  className="flex items-center gap-2 rounded-lg border border-amber-100/20 bg-[#261b16] px-4 py-3 text-sm font-medium text-[#e5d5c5] whitespace-nowrap shrink-0 transition-colors hover:bg-[#32241d]"
                >
                  {hud.muted ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="border-t border-amber-100/12 pt-4">
                <label
                  htmlFor="room-code"
                  className="block text-xs font-medium text-[#c9b4a0]"
                >
                  Or Join With Room Code
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="room-code"
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value.toUpperCase());
                      onClearError();
                    }}
                    placeholder="ABCD"
                    className="font-mono-hud w-36 rounded-lg border border-amber-100/20 bg-[#261b16] px-3.5 py-2.5 text-sm tracking-widest uppercase text-[#faf3ec] placeholder-[#8f7b6a] focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={joinCode.trim().length < 3}
                    onClick={() => onJoinRoom(joinCode.trim(), playerName)}
                    className="flex-1 rounded-lg border border-amber-200/25 bg-[#2a1d18] px-4 py-2.5 text-sm font-semibold text-[#faf3ec] whitespace-nowrap transition-colors hover:bg-[#382720] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Join Room
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PVP LOBBY SCREEN */}
        {hud.phase === 'lobby' && (
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-amber-400">
                  PvP Arena Lobby ·{' '}
                  {hud.mapId === 'island' ? 'Floating Island' : 'Scrapyard Dusk'} ·
                  Up to 4 Players
                </p>
                <h2 className="font-display mt-1 text-4xl font-bold text-[#faf3ec]">
                  Room {hud.roomCode}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="flex items-center gap-1.5 rounded-lg border border-amber-100/20 bg-[#261b16] px-3.5 py-2 text-xs font-medium text-[#f0e2d4] whitespace-nowrap shrink-0 transition-colors hover:bg-[#34261f]"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Invite Link</span>
                  </>
                )}
              </button>
            </div>

            <p className="mt-2 text-sm text-[#cbb8a6]">
              Share the room code or invite link with friends on another tab or
              device. First to {hud.killLimit} kills wins.
            </p>

            {/* Live Connected Players Roster */}
            <div className="mt-5 border-y border-amber-100/12 py-4">
              <div className="mb-2.5 flex items-center justify-between text-xs text-[#b59f8c]">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  <span>Connected Players</span>
                </span>
                <span className="font-mono-hud">{hud.players.length} / 4</span>
              </div>
              <ul className="space-y-2">
                {hud.players.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between text-sm text-[#faf3ec]"
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className="inline-block h-3 w-3 rounded-[2px]"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium">{p.name}</span>
                      {p.id === hud.localPlayerId && (
                        <span className="text-xs text-[#b59f8c]">(You)</span>
                      )}
                    </span>
                    <span className="text-xs text-amber-300">
                      {p.isHost ? 'Host' : 'Ready'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex items-center gap-3">
              {hud.isHost ? (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-[#18100c] whitespace-nowrap shrink-0 transition-colors hover:bg-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start PvP Match</span>
                </button>
              ) : (
                <div className="flex-1 rounded-lg border border-amber-100/15 bg-[#241915] px-4 py-3 text-center text-sm text-[#d4c0ae]">
                  Waiting for host to start...
                </div>
              )}
              <button
                type="button"
                onClick={onLeaveToMenu}
                className="flex items-center gap-1.5 rounded-lg border border-amber-100/20 bg-[#261b16] px-4 py-3 text-sm font-medium text-[#e5d5c5] whitespace-nowrap shrink-0 transition-colors hover:bg-[#34261f]"
              >
                <LogOut className="h-4 w-4" />
                <span>Leave</span>
              </button>
            </div>
          </div>
        )}

        {/* PAUSE / MATCH MENU SCREEN */}
        {hud.phase === 'paused' && (
          <div>
            <p className="text-xs font-medium text-amber-400">
              PvP Arena{hud.roomCode ? ` · Room ${hud.roomCode}` : ''}
            </p>
            <h2 className="font-display mt-1 text-4xl font-bold text-[#faf3ec]">
              Match Menu
            </h2>
            <p className="mt-2 text-sm text-[#cbb8a6]">
              The live PvP match continues in the background while this menu is
              open.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-4 border-y border-amber-100/12 py-4">
              <div>
                <div className="text-xs text-[#b59f8c]">Health</div>
                <div className="font-mono-hud mt-0.5 text-xl font-bold text-[#faf3ec]">
                  {hud.health} / {hud.maxHealth}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#b59f8c]">Kills / Deaths</div>
                <div className="font-mono-hud mt-0.5 text-xl font-bold text-amber-400">
                  {hud.kills} / {hud.deaths}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#b59f8c]">Accuracy</div>
                <div className="font-mono-hud mt-0.5 text-xl font-bold text-[#faf3ec]">
                  {accuracy}%
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-b border-amber-100/12 pb-4">
              <div className="text-xs font-medium text-[#c9b4a0]">Settings</div>
              <label className="flex items-center justify-between gap-4 text-xs text-[#e5d5c5]">
                <span className="w-28 shrink-0">
                  Sensitivity {hud.sensitivity.toFixed(2)}
                </span>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.05}
                  value={hud.sensitivity}
                  onChange={(e) => onSensitivity(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between gap-4 text-xs text-[#e5d5c5]">
                <span className="w-28 shrink-0">FOV {Math.round(hud.fov)}°</span>
                <input
                  type="range"
                  min={60}
                  max={100}
                  step={1}
                  value={hud.fov}
                  onChange={(e) => onFov(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-[#e5d5c5]">
                <span>Bloom &amp; post-processing</span>
                <input
                  type="checkbox"
                  checked={hud.bloom}
                  onChange={(e) => onBloom(e.target.checked)}
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onResume}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-[#18100c] whitespace-nowrap shrink-0 transition-colors hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume</span>
              </button>
              {hud.isHost && (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="flex items-center justify-center gap-2 rounded-lg border border-amber-100/20 bg-[#261b16] px-4 py-3 text-sm font-medium text-[#f0e2d4] whitespace-nowrap shrink-0 transition-colors hover:bg-[#34261f]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restart</span>
                </button>
              )}
              <button
                type="button"
                onClick={onLeaveToMenu}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-100/20 bg-[#261b16] px-4 py-3 text-sm font-medium text-[#e5d5c5] whitespace-nowrap shrink-0 transition-colors hover:bg-[#34261f]"
              >
                <LogOut className="h-4 w-4" />
                <span>Leave</span>
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-[46px] w-[46px] items-center justify-center rounded-lg border border-amber-100/20 bg-[#261b16] text-[#e5d5c5] transition-colors hover:bg-[#34261f]"
              >
                {hud.muted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        )}

        {/* MATCH OVER / VICTORY SCREEN */}
        {hud.phase === 'won' && (
          <div>
            <p className="text-xs font-medium text-emerald-400">
              Match Complete · First to {hud.killLimit} Kills
            </p>
            <h2 className="font-display mt-1 text-5xl font-bold text-[#faf3ec]">
              {hud.winnerId === hud.localPlayerId
                ? 'Victory!'
                : `${hud.winnerName ?? 'Player'} Wins`}
            </h2>
            <p className="mt-2 text-sm text-[#d4c0ae]">
              {hud.winnerId === hud.localPlayerId
                ? 'You dominated the sunset vehicle yard.'
                : `${hud.winnerName ?? 'A rival'} reached ${hud.killLimit} eliminations first.`}
            </p>

            {sortedPlayers.length > 0 && (
              <div className="mt-5 space-y-2 border-y border-amber-100/12 py-4">
                {sortedPlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-sm text-[#e5d5c5]"
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-mono-hud w-5 text-xs text-[#b59f8c]">
                        #{idx + 1}
                      </span>
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-[2px]"
                        style={{ backgroundColor: p.color }}
                      />
                      <span
                        className={
                          p.id === hud.localPlayerId
                            ? 'font-semibold text-amber-300'
                            : ''
                        }
                      >
                        {p.name}
                      </span>
                    </span>
                    <span className="font-mono-hud text-xs text-[#cbb8a6]">
                      {p.kills}K / {p.deaths}D · {p.score.toLocaleString()} pts
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex items-center gap-3">
              {hud.isHost ? (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-[#18100c] whitespace-nowrap shrink-0 transition-colors hover:bg-amber-400"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Play Again</span>
                </button>
              ) : (
                <div className="flex-1 rounded-lg border border-amber-100/15 bg-[#241915] px-4 py-3 text-center text-sm text-[#d4c0ae]">
                  Waiting for host to start again...
                </div>
              )}
              <button
                type="button"
                onClick={onLeaveToMenu}
                className="flex items-center gap-1.5 rounded-lg border border-amber-100/20 bg-[#261b16] px-4 py-3 text-sm font-medium text-[#e5d5c5] whitespace-nowrap shrink-0 transition-colors hover:bg-[#34261f]"
              >
                <LogOut className="h-4 w-4" />
                <span>Main Menu</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

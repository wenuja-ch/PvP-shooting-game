import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { MenuScreens } from './components/MenuScreens';
import { GameEngine } from './game/GameEngine';
import { GAME_CONSTANTS, type HudState, type MapId } from './game/types';

const INITIAL_HUD: HudState = {
  phase: 'start',
  mapId: 'scrapyard',
  weapon: 'carbine',
  scoped: false,
  health: GAME_CONSTANTS.MAX_HEALTH,
  maxHealth: GAME_CONSTANTS.MAX_HEALTH,
  alive: true,
  respawnTimer: 0,
  ammo: 30,
  maxAmmo: 30,
  isReloading: false,
  reloadProgress: 0,
  score: 0,
  kills: 0,
  deaths: 0,
  killLimit: GAME_CONSTANTS.PVP_KILL_LIMIT,
  winnerId: null,
  winnerName: null,
  shotsFired: 0,
  shotsHit: 0,
  bannerText: null,
  damageFlash: 0,
  hitMarker: 'none',
  crosshairSpread: 0,
  pointerLocked: false,
  muted: false,
  lowAmmoWarn: false,
  roomCode: null,
  localPlayerId: null,
  isHost: false,
  players: [],
  networkError: null,
  sensitivity: 1,
  fov: 72,
  bloom: true,
  autoFire: true,
  ads: false,
  stance: 'stand',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  const initialRoomCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').trim().toUpperCase().slice(0, 6);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new GameEngine(container, (nextHud) => {
        setHud(nextHud);
      });
      engineRef.current = engine;

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(
        'WebGL is unavailable in this browser. Enable hardware acceleration or try a modern desktop browser.',
      );
      return undefined;
    }
  }, []);

  const handleCreateRoom = useCallback((playerName: string, mapId: MapId) => {
    engineRef.current?.createRoom(playerName, mapId);
  }, []);

  const handleSelectMap = useCallback((mapId: MapId) => {
    engineRef.current?.setMapPreview(mapId);
  }, []);

  const handleJoinRoom = useCallback((roomCode: string, playerName: string) => {
    engineRef.current?.joinRoom(roomCode, playerName);
  }, []);

  const handleStartMatch = useCallback(() => {
    engineRef.current?.startMatch();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleLeaveToMenu = useCallback(() => {
    engineRef.current?.leaveToMainMenu();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleClearError = useCallback(() => {
    engineRef.current?.clearNetworkError();
  }, []);

  const handleSensitivity = useCallback((v: number) => {
    engineRef.current?.setSensitivity(v);
  }, []);

  const handleFov = useCallback((v: number) => {
    engineRef.current?.setFov(v);
  }, []);

  const handleBloom = useCallback((on: boolean) => {
    engineRef.current?.setBloom(on);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#16100e]">
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Scrapyard Dusk 3D PvP Arena viewport"
      />

      {webglError ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#16100e] px-6 text-center">
          <div className="max-w-md rounded-xl border border-amber-200/20 bg-[#1f1612] p-6">
            <h1 className="font-display text-3xl font-bold text-[#faf3ec]">
              WebGL Required
            </h1>
            <p className="mt-2 text-sm text-[#d4c0ae]">{webglError}</p>
          </div>
        </div>
      ) : (
        <>
          <HudOverlay
            hud={hud}
            onPause={handlePause}
            onToggleMute={handleToggleMute}
          />
          <MenuScreens
            hud={hud}
            initialRoomCode={initialRoomCode}
            onCreateRoom={handleCreateRoom}
            onSelectMap={handleSelectMap}
            onJoinRoom={handleJoinRoom}
            onStartMatch={handleStartMatch}
            onResume={handleResume}
            onLeaveToMenu={handleLeaveToMenu}
            onToggleMute={handleToggleMute}
            onClearError={handleClearError}
            onSensitivity={handleSensitivity}
            onFov={handleFov}
            onBloom={handleBloom}
          />
        </>
      )}
    </main>
  );
}

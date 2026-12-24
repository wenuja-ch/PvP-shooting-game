import type { MapId, NetPlayerSnapshot, WeaponId } from '../shared/protocol';

export type { MapId, WeaponId };
export type GamePhase = 'start' | 'lobby' | 'playing' | 'paused' | 'won';

export interface HudState {
  phase: GamePhase;
  mapId: MapId;
  weapon: WeaponId;
  scoped: boolean;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number; // 0 to 1
  score: number;
  kills: number;
  deaths: number;
  killLimit: number;
  winnerId: string | null;
  winnerName: string | null;
  shotsFired: number;
  shotsHit: number;
  bannerText: string | null;
  damageFlash: number; // 0 to 1
  hitMarker: 'none' | 'hit' | 'kill';
  crosshairSpread: number; // 0 to 1
  pointerLocked: boolean;
  muted: boolean;
  lowAmmoWarn: boolean;
  roomCode: string | null;
  localPlayerId: string | null;
  isHost: boolean;
  players: NetPlayerSnapshot[];
  networkError: string | null;
  sensitivity: number;
  fov: number;
  bloom: boolean;
  autoFire: boolean;
  ads: boolean;
  stance: 'stand' | 'crouch' | 'sprint' | 'air';
}

export interface OrientedBoxCollider {
  type: 'obb';
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  rotationY: number;
  cos: number;
  sin: number;
  height: number;
}

export interface CylinderCollider {
  type: 'cylinder';
  x: number;
  z: number;
  radius: number;
  height: number;
}

export type YardCollider = OrientedBoxCollider | CylinderCollider;

export interface SpawnPoint {
  x: number;
  z: number;
  outwardX: number;
  outwardZ: number;
}

export const GAME_CONSTANTS = {
  MAX_HEALTH: 100,
  MAGAZINE_SIZE: 12,
  RELOAD_DURATION: 1.35,
  FIRE_COOLDOWN: 0.2,
  PLAYER_EYE_HEIGHT: 1.68,
  PLAYER_RADIUS: 0.58,
  PLAYER_SPEED: 7.4,
  PVP_BODY_DAMAGE: 25,
  PVP_HEAD_DAMAGE: 50,
  PVP_RESPAWN_SECONDS: 3.0,
  PVP_KILL_LIMIT: 10,
  SCORE_HIT: 25,
  SCORE_KILL: 100,
} as const;

import type { WeaponId } from './weapons';

export type MultiplayerRoomPhase = 'lobby' | 'playing' | 'won';
export type MapId = 'scrapyard' | 'island';
export type { WeaponId };

export interface NetPlayerSnapshot {
  id: string;
  name: string;
  color: string;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  eye: number;
  weapon: WeaponId;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  score: number;
  kills: number;
  deaths: number;
  isHost: boolean;
}

export interface NetRoomSnapshot {
  roomCode: string;
  mapId: MapId;
  phase: MultiplayerRoomPhase;
  killLimit: number;
  winnerId: string | null;
  winnerName: string | null;
  bannerText: string | null;
  players: NetPlayerSnapshot[];
}

export interface ShotEventPayload {
  shooterId: string;
  start: [number, number, number];
  end: [number, number, number];
  hitType: 'player-hit' | 'player-kill' | 'obstacle' | 'ground' | 'air';
  targetPlayerId?: string;
  weapon: WeaponId;
  /** True for extra shotgun pellets, so clients skip duplicate gunshot sounds. */
  pellet?: boolean;
}

export type ClientToServerMessage =
  | { type: 'room:create'; playerName: string; mapId?: MapId }
  | { type: 'room:join'; roomCode: string; playerName: string }
  | { type: 'room:leave' }
  | { type: 'game:start' }
  | {
      type: 'player:move';
      x: number;
      z: number;
      yaw: number;
      pitch: number;
      eye?: number;
      weapon?: WeaponId;
    }
  | {
      type: 'player:shoot';
      weapon: WeaponId;
      origin: [number, number, number];
      dirs: [number, number, number][];
    };

export type ServerToClientMessage =
  | {
      type: 'room:joined';
      roomCode: string;
      playerId: string;
      state: NetRoomSnapshot;
    }
  | { type: 'room:error'; message: string }
  | { type: 'room:state'; state: NetRoomSnapshot }
  | {
      type: 'game:tick';
      killLimit: number;
      bannerText: string | null;
      players: NetPlayerSnapshot[];
    }
  | { type: 'event:shot'; shot: ShotEventPayload }
  | {
      type: 'event:playerHit';
      playerId: string;
      attackerId: string;
      damage: number;
      health: number;
      alive: boolean;
    }
  | {
      type: 'event:match';
      bannerText: string;
      sound: 'start' | 'victory';
    };

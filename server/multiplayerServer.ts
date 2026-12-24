import crypto from 'crypto';
import type { WebSocket } from 'ws';
import { resolveCircleCollisions } from '../src/game/collision.ts';
import { GAME_CONSTANTS, type YardCollider } from '../src/game/types.ts';
import type {
  ClientToServerMessage,
  MapId,
  MultiplayerRoomPhase,
  NetPlayerSnapshot,
  NetRoomSnapshot,
  ServerToClientMessage,
  ShotEventPayload,
  WeaponId,
} from '../src/shared/protocol.ts';
import { isWeaponId, WEAPONS } from '../src/shared/weapons.ts';
import {
  buildSharedYardCollisionData,
  PLAYER_SPAWN_SLOTS,
  raycastSphere,
  raycastYardObstacles,
} from '../src/shared/yardLayout.ts';

interface ServerPlayer {
  id: string;
  ws: WebSocket;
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
  lastShotAt: number;
}

interface GameRoom {
  code: string;
  mapId: MapId;
  phase: MultiplayerRoomPhase;
  killLimit: number;
  winnerId: string | null;
  winnerName: string | null;
  players: Map<string, ServerPlayer>;
  bannerText: string | null;
  bannerTimer: number;
  tickInterval: ReturnType<typeof setInterval> | null;
  lastTickMs: number;
}

const MAX_PLAYERS_PER_ROOM = 4;
const TICK_MS = 50; // 20 Hz server simulation
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Ranger';
  const cleaned = raw.trim().replace(/[^\w\s-]/g, '').slice(0, 16);
  return cleaned || 'Ranger';
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class MultiplayerServer {
  private readonly rooms: Map<string, GameRoom>;
  private readonly socketToPlayer: Map<
    WebSocket,
    { roomCode: string; playerId: string }
  >;
  private readonly colliders: YardCollider[];
  private readonly arenaHalfSize: number;

  constructor() {
    this.rooms = new Map();
    this.socketToPlayer = new Map();
    const shared = buildSharedYardCollisionData();
    this.colliders = shared.colliders;
    this.arenaHalfSize = shared.arenaHalfSize;
  }

  public handleConnection(ws: WebSocket): void {
    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      this.handleMessage(ws, msg);
    });

    ws.on('close', () => {
      this.handleDisconnect(ws);
    });

    ws.on('error', () => {
      this.handleDisconnect(ws);
    });
  }

  private send(ws: WebSocket, payload: ServerToClientMessage): void {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  private broadcast(room: GameRoom, payload: ServerToClientMessage): void {
    const serialized = JSON.stringify(payload);
    for (const player of room.players.values()) {
      if (player.ws.readyState === 1) {
        player.ws.send(serialized);
      }
    }
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 25; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  }

  private toPlayerSnapshot(p: ServerPlayer): NetPlayerSnapshot {
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      x: Number(p.x.toFixed(3)),
      z: Number(p.z.toFixed(3)),
      yaw: Number(p.yaw.toFixed(3)),
      pitch: Number(p.pitch.toFixed(3)),
      eye: Number(p.eye.toFixed(2)),
      weapon: p.weapon,
      health: p.health,
      maxHealth: p.maxHealth,
      alive: p.alive,
      respawnTimer: Number(p.respawnTimer.toFixed(2)),
      score: p.score,
      kills: p.kills,
      deaths: p.deaths,
      isHost: p.isHost,
    };
  }

  private getRoomColliders(room: GameRoom): YardCollider[] {
    return room.mapId === 'scrapyard' ? this.colliders : [];
  }

  private buildRoomSnapshot(room: GameRoom): NetRoomSnapshot {
    return {
      roomCode: room.code,
      mapId: room.mapId,
      phase: room.phase,
      killLimit: room.killLimit,
      winnerId: room.winnerId,
      winnerName: room.winnerName,
      bannerText: room.bannerText,
      players: Array.from(room.players.values()).map((p) =>
        this.toPlayerSnapshot(p),
      ),
    };
  }

  private pickBestSpawnSlot(room: GameRoom, excludePlayerId?: string) {
    let bestSlot = PLAYER_SPAWN_SLOTS[0];
    let bestMinDistSq = -1;

    for (const slot of PLAYER_SPAWN_SLOTS) {
      let minDistSq = Infinity;
      for (const other of room.players.values()) {
        if (other.id === excludePlayerId || !other.alive) continue;
        const dx = slot.x - other.x;
        const dz = slot.z - other.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDistSq) minDistSq = distSq;
      }
      if (minDistSq > bestMinDistSq) {
        bestMinDistSq = minDistSq;
        bestSlot = slot;
      }
    }

    return bestSlot;
  }

  private handleMessage(ws: WebSocket, msg: ClientToServerMessage): void {
    switch (msg.type) {
      case 'room:create': {
        this.handleDisconnect(ws);
        const code = this.generateRoomCode();
        const mapId: MapId = msg.mapId === 'island' ? 'island' : 'scrapyard';
        const room: GameRoom = {
          code,
          mapId,
          phase: 'lobby',
          killLimit: GAME_CONSTANTS.PVP_KILL_LIMIT,
          winnerId: null,
          winnerName: null,
          players: new Map(),
          bannerText: null,
          bannerTimer: 0,
          tickInterval: null,
          lastTickMs: Date.now(),
        };
        this.rooms.set(code, room);

        const player = this.addPlayerToRoom(
          room,
          ws,
          sanitizeName(msg.playerName),
          true,
        );
        this.send(ws, {
          type: 'room:joined',
          roomCode: code,
          playerId: player.id,
          state: this.buildRoomSnapshot(room),
        });
        break;
      }

      case 'room:join': {
        this.handleDisconnect(ws);
        const code = sanitizeRoomCode(msg.roomCode);
        const room = this.rooms.get(code);
        if (!room) {
          this.send(ws, {
            type: 'room:error',
            message: `Room "${code || '????'}" was not found. Check the code or create a new room.`,
          });
          return;
        }
        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          this.send(ws, {
            type: 'room:error',
            message: `Room ${code} is full (${MAX_PLAYERS_PER_ROOM} players max).`,
          });
          return;
        }

        const player = this.addPlayerToRoom(
          room,
          ws,
          sanitizeName(msg.playerName),
          false,
        );
        const snapshot = this.buildRoomSnapshot(room);
        this.send(ws, {
          type: 'room:joined',
          roomCode: code,
          playerId: player.id,
          state: snapshot,
        });
        this.broadcast(room, { type: 'room:state', state: snapshot });
        break;
      }

      case 'room:leave': {
        this.handleDisconnect(ws);
        break;
      }

      case 'game:start': {
        const ref = this.socketToPlayer.get(ws);
        if (!ref) return;
        const room = this.rooms.get(ref.roomCode);
        if (!room) return;
        const player = room.players.get(ref.playerId);
        if (!player || !player.isHost) return;
        this.startMatch(room);
        break;
      }

      case 'player:move': {
        const ref = this.socketToPlayer.get(ws);
        if (!ref) return;
        const room = this.rooms.get(ref.roomCode);
        if (!room || room.phase !== 'playing') return;
        const player = room.players.get(ref.playerId);
        if (!player || !player.alive) return;

        if (
          !Number.isFinite(msg.x) ||
          !Number.isFinite(msg.z) ||
          !Number.isFinite(msg.yaw) ||
          !Number.isFinite(msg.pitch)
        ) {
          return;
        }

        const resolved = { x: 0, z: 0 };
        resolveCircleCollisions(
          msg.x,
          msg.z,
          GAME_CONSTANTS.PLAYER_RADIUS,
          this.getRoomColliders(room),
          this.arenaHalfSize,
          resolved,
        );
        player.x = resolved.x;
        player.z = resolved.z;
        player.yaw = msg.yaw;
        player.pitch = clamp(msg.pitch, -1.4, 1.4);
        const eye = Number(msg.eye);
        player.eye = Number.isFinite(eye)
          ? clamp(eye, 0.9, 3.4)
          : GAME_CONSTANTS.PLAYER_EYE_HEIGHT;
        if (isWeaponId(msg.weapon)) {
          player.weapon = msg.weapon;
        }
        break;
      }

      case 'player:shoot': {
        const ref = this.socketToPlayer.get(ws);
        if (!ref) return;
        const room = this.rooms.get(ref.roomCode);
        if (!room || room.phase !== 'playing') return;
        const player = room.players.get(ref.playerId);
        if (!player || !player.alive) return;

        const weaponId: WeaponId = isWeaponId(msg.weapon)
          ? msg.weapon
          : player.weapon;
        player.weapon = weaponId;
        const stats = WEAPONS[weaponId];

        const now = Date.now();
        if (now - player.lastShotAt < stats.fireInterval * 800) {
          return;
        }
        player.lastShotAt = now;

        const dirs = Array.isArray(msg.dirs)
          ? msg.dirs.slice(0, stats.pellets)
          : [];
        dirs.forEach((dir, idx) => {
          this.processPlayerShot(room, player, weaponId, msg.origin, dir, idx > 0);
        });
        break;
      }
    }
  }

  private addPlayerToRoom(
    room: GameRoom,
    ws: WebSocket,
    name: string,
    isHost: boolean,
  ): ServerPlayer {
    const slotIndex = room.players.size % PLAYER_SPAWN_SLOTS.length;
    const slot = PLAYER_SPAWN_SLOTS[slotIndex];
    const id = crypto.randomBytes(4).toString('hex');

    const player: ServerPlayer = {
      id,
      ws,
      name,
      color: slot.colorHex,
      x: slot.x,
      z: slot.z,
      yaw: slot.yaw,
      pitch: -0.02,
      eye: GAME_CONSTANTS.PLAYER_EYE_HEIGHT,
      weapon: 'carbine',
      health: GAME_CONSTANTS.MAX_HEALTH,
      maxHealth: GAME_CONSTANTS.MAX_HEALTH,
      alive: true,
      respawnTimer: 0,
      score: 0,
      kills: 0,
      deaths: 0,
      isHost,
      lastShotAt: 0,
    };

    room.players.set(id, player);
    this.socketToPlayer.set(ws, { roomCode: room.code, playerId: id });
    return player;
  }

  private handleDisconnect(ws: WebSocket): void {
    const ref = this.socketToPlayer.get(ws);
    if (!ref) return;
    this.socketToPlayer.delete(ws);

    const room = this.rooms.get(ref.roomCode);
    if (!room) return;

    const leaving = room.players.get(ref.playerId);
    room.players.delete(ref.playerId);

    if (room.players.size === 0) {
      this.stopRoomLoop(room);
      this.rooms.delete(room.code);
      return;
    }

    if (leaving?.isHost) {
      const nextHost = room.players.values().next().value;
      if (nextHost) {
        nextHost.isHost = true;
      }
    }

    this.broadcast(room, {
      type: 'room:state',
      state: this.buildRoomSnapshot(room),
    });
  }

  private stopRoomLoop(room: GameRoom): void {
    if (room.tickInterval) {
      clearInterval(room.tickInterval);
      room.tickInterval = null;
    }
  }

  private startMatch(room: GameRoom): void {
    this.stopRoomLoop(room);
    room.phase = 'playing';
    room.winnerId = null;
    room.winnerName = null;
    room.bannerText = `Free-For-All · First to ${room.killLimit} Kills`;
    room.bannerTimer = 3.2;
    room.lastTickMs = Date.now();

    let idx = 0;
    for (const player of room.players.values()) {
      const slot = PLAYER_SPAWN_SLOTS[idx % PLAYER_SPAWN_SLOTS.length];
      player.x = slot.x;
      player.z = slot.z;
      player.yaw = slot.yaw;
      player.pitch = -0.02;
      player.health = GAME_CONSTANTS.MAX_HEALTH;
      player.maxHealth = GAME_CONSTANTS.MAX_HEALTH;
      player.alive = true;
      player.respawnTimer = 0;
      player.score = 0;
      player.kills = 0;
      player.deaths = 0;
      idx++;
    }

    this.broadcast(room, {
      type: 'room:state',
      state: this.buildRoomSnapshot(room),
    });
    this.broadcast(room, {
      type: 'event:match',
      bannerText: room.bannerText,
      sound: 'start',
    });

    room.tickInterval = setInterval(() => {
      this.tickRoom(room);
    }, TICK_MS);
  }

  private processPlayerShot(
    room: GameRoom,
    shooter: ServerPlayer,
    weaponId: WeaponId,
    rawOrigin: [number, number, number],
    rawDir: [number, number, number],
    isExtraPellet: boolean,
  ): void {
    if (!Array.isArray(rawOrigin) || !Array.isArray(rawDir)) return;
    const stats = WEAPONS[weaponId];

    const dx = Number(rawDir[0]);
    const dy = Number(rawDir[1]);
    const dz = Number(rawDir[2]);
    const len = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(len) || len < 0.001) return;

    const dirX = dx / len;
    const dirY = dy / len;
    const dirZ = dz / len;

    // Authoritative eye origin from shooter position
    const ox = shooter.x;
    const oy = shooter.eye;
    const oz = shooter.z;

    const maxRange = stats.range;
    const obsDist = raycastYardObstacles(
      ox,
      oy,
      oz,
      dirX,
      dirY,
      dirZ,
      this.getRoomColliders(room),
      this.arenaHalfSize,
      maxRange,
    );

    const groundDist =
      dirY < -0.001 ? Math.min(maxRange, -oy / dirY) : Infinity;

    // Check against other alive players (head + torso spheres)
    let hitTarget: ServerPlayer | null = null;
    let hitDist = Infinity;
    let isHeadshot = false;

    for (const target of room.players.values()) {
      if (target.id === shooter.id || !target.alive) continue;

      // Hit spheres follow the target's stance (crouch squashes, jump lifts)
      const baseEye = GAME_CONSTANTS.PLAYER_EYE_HEIGHT;
      const crouchScale = Math.min(1, target.eye / baseEye);
      const lift = Math.max(0, target.eye - baseEye);
      const headY = 1.62 * crouchScale + lift;
      const bodyY = 1.02 * crouchScale + lift;

      const headT = raycastSphere(
        ox,
        oy,
        oz,
        dirX,
        dirY,
        dirZ,
        target.x,
        headY,
        target.z,
        0.32,
        maxRange,
      );
      if (headT !== null && headT < hitDist && headT < maxRange) {
        hitDist = headT;
        hitTarget = target;
        isHeadshot = true;
      }

      const bodyT = raycastSphere(
        ox,
        oy,
        oz,
        dirX,
        dirY,
        dirZ,
        target.x,
        bodyY,
        target.z,
        0.56,
        maxRange,
      );
      if (bodyT !== null && bodyT < hitDist && bodyT < maxRange) {
        hitDist = bodyT;
        hitTarget = target;
        isHeadshot = false;
      }
    }

    let finalDist = maxRange;
    let hitType: ShotEventPayload['hitType'] = 'air';
    let targetPlayerId: string | undefined;

    if (hitTarget && hitDist < obsDist && hitDist < groundDist) {
      finalDist = hitDist;
      targetPlayerId = hitTarget.id;

      const damage = isHeadshot ? stats.headDamage : stats.bodyDamage;
      hitTarget.health = Math.max(0, hitTarget.health - damage);
      shooter.score += GAME_CONSTANTS.SCORE_HIT;

      if (hitTarget.health <= 0) {
        hitTarget.alive = false;
        hitTarget.deaths += 1;
        hitTarget.respawnTimer = GAME_CONSTANTS.PVP_RESPAWN_SECONDS;
        shooter.kills += 1;
        shooter.score += GAME_CONSTANTS.SCORE_KILL;
        hitType = 'player-kill';

        room.bannerText = `${shooter.name} eliminated ${hitTarget.name}${isHeadshot ? ' (Headshot)' : ''}`;
        room.bannerTimer = 2.4;
      } else {
        hitType = 'player-hit';
      }

      this.broadcast(room, {
        type: 'event:playerHit',
        playerId: hitTarget.id,
        attackerId: shooter.id,
        damage,
        health: hitTarget.health,
        alive: hitTarget.alive,
      });

      if (shooter.kills >= room.killLimit) {
        room.phase = 'won';
        room.winnerId = shooter.id;
        room.winnerName = shooter.name;
        room.bannerText = `${shooter.name} wins the match!`;
        room.bannerTimer = 5;
        this.stopRoomLoop(room);
      }
    } else if (obsDist <= groundDist && obsDist < maxRange) {
      finalDist = obsDist;
      hitType = 'obstacle';
    } else if (groundDist < maxRange) {
      finalDist = groundDist;
      hitType = 'ground';
    }

    const start: [number, number, number] = [
      Number(rawOrigin[0]) || ox,
      Number(rawOrigin[1]) || oy,
      Number(rawOrigin[2]) || oz,
    ];
    const end: [number, number, number] = [
      ox + dirX * finalDist,
      oy + dirY * finalDist,
      oz + dirZ * finalDist,
    ];

    this.broadcast(room, {
      type: 'event:shot',
      shot: {
        shooterId: shooter.id,
        start,
        end,
        hitType,
        targetPlayerId,
        weapon: weaponId,
        pellet: isExtraPellet || undefined,
      },
    });

    if (room.phase === 'won') {
      this.broadcast(room, {
        type: 'room:state',
        state: this.buildRoomSnapshot(room),
      });
      this.broadcast(room, {
        type: 'event:match',
        bannerText: room.bannerText ?? `${shooter.name} wins!`,
        sound: 'victory',
      });
    }
  }

  private tickRoom(room: GameRoom): void {
    if (room.phase !== 'playing') return;

    const now = Date.now();
    const dt = Math.min(0.1, (now - room.lastTickMs) / 1000);
    room.lastTickMs = now;

    if (room.bannerTimer > 0) {
      room.bannerTimer -= dt;
      if (room.bannerTimer <= 0) {
        room.bannerText = null;
      }
    }

    // Handle player respawns
    for (const player of room.players.values()) {
      if (!player.alive) {
        player.respawnTimer -= dt;
        if (player.respawnTimer <= 0) {
          const slot = this.pickBestSpawnSlot(room, player.id);
          player.x = slot.x;
          player.z = slot.z;
          player.yaw = slot.yaw;
          player.pitch = -0.02;
          player.health = GAME_CONSTANTS.MAX_HEALTH;
          player.alive = true;
          player.respawnTimer = 0;
        }
      }
    }

    this.broadcast(room, {
      type: 'game:tick',
      killLimit: room.killLimit,
      bannerText: room.bannerText,
      players: Array.from(room.players.values()).map((p) =>
        this.toPlayerSnapshot(p),
      ),
    });
  }
}

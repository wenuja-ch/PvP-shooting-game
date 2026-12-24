import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type {
  MapId,
  NetPlayerSnapshot,
  NetRoomSnapshot,
  ServerToClientMessage,
  ShotEventPayload,
} from '../shared/protocol';
import { SoundEngine } from './audio';
import { resolveCircleCollisions } from './collision';
import { buildEnterableBuildingInteriors } from './islandInteriors';
import { NetworkClient } from './networkClient';
import { RemotePlayersManager } from './remotePlayers';
import { GAME_CONSTANTS, type GamePhase, type HudState, type YardCollider } from './types';
import { WeaponView } from './firstPersonWeapons';
import { EffectsManager } from './weaponView';
import { WEAPON_ORDER, WEAPONS, type WeaponId } from '../shared/weapons';
import { buildVehicleYard, type BuiltYard } from './yardBuilder';

const _rayCenter = new THREE.Vector2(0, 0);
const _rayDir = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _remoteStart = new THREE.Vector3();
const _remoteEnd = new THREE.Vector3();
const _resolvedPos = { x: 0, z: 0 };
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();

const DUST_COUNT = 520;

const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    vignette: { value: 0.5 },
    damage: { value: 0 },
    time: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float vignette;
    uniform float damage;
    uniform float time;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - 0.5;
      float r = dot(d, d);
      // Edge chromatic aberration for a lens feel
      float ca = r * 0.014;
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + d * ca).r;
      c.b = texture2D(tDiffuse, vUv - d * ca).b;
      // Warm sunset color grade
      c.rgb *= vec3(1.07, 1.0, 0.93);
      // Vignette
      c.rgb *= 1.0 - smoothstep(0.16, 0.62, r) * vignette;
      // Damage tint concentrated at the screen edges
      vec3 hurt = vec3(c.r * 1.5, c.g * 0.35, c.b * 0.35);
      c.rgb = mix(c.rgb, hurt, clamp(damage, 0.0, 1.0) * smoothstep(0.08, 0.5, r));
      // Fine film grain
      float g = fract(sin(dot(vUv * (time + 1.0), vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (g - 0.5) * 0.022;
      gl_FragColor = c;
    }
  `,
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly onHudChange: (state: HudState) => void;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly yard: BuiltYard;
  private islandRoot: THREE.Group | null = null;
  private islandColliders: YardCollider[] = [];
  private islandLoading = false;
  private mapId: MapId = 'scrapyard';
  private readonly blaster: WeaponView;
  private readonly effects: EffectsManager;
  private readonly remotePlayers: RemotePlayersManager;
  private readonly network: NetworkClient;
  private readonly sound = new SoundEngine();
  private readonly raycaster = new THREE.Raycaster();
  private readonly dust: THREE.Points;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;

  // Game state
  private phase: GamePhase = 'start';
  private health: number = GAME_CONSTANTS.MAX_HEALTH;
  private alive = true;
  private respawnTimer = 0;
  private weaponId: WeaponId = 'carbine';
  private weaponAmmo: Record<WeaponId, number> = {
    carbine: WEAPONS.carbine.magSize,
    pistol: WEAPONS.pistol.magSize,
    smg: WEAPONS.smg.magSize,
    shotgun: WEAPONS.shotgun.magSize,
    sniper: WEAPONS.sniper.magSize,
  };
  private ammo: number = WEAPONS.carbine.magSize;
  private isReloading = false;
  private reloadTimer = 0;
  private fireCooldown = 0;
  private score = 0;
  private kills = 0;
  private deaths = 0;
  private killLimit: number = GAME_CONSTANTS.PVP_KILL_LIMIT;
  private winnerId: string | null = null;
  private winnerName: string | null = null;
  private shotsFired = 0;
  private shotsHit = 0;
  private lowAmmoWarnTimer = 0;
  private damageFlash = 0;
  private cameraShake = 0;
  private hitMarker: 'none' | 'hit' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private crosshairSpread = 0;
  private bannerText: string | null = null;

  // Controls & settings
  private sensitivity = 1.0;
  private baseFov = 72;
  private fovCurrent = 72;
  private bloomEnabled = true;
  private autoFire = true;
  private mouseHeld = false;
  private adsHeld = false;
  private adsBlend = 0;
  private sprinting = false;
  private sprintBlend = 0;
  private crouchBlend = 0;
  private jumpY = 0;
  private jumpVel = 0;
  private grounded = true;
  private moveRatio = 0;

  // PvP multiplayer state
  private roomCode: string | null = null;
  private localPlayerId: string | null = null;
  private isHost = false;
  private netPlayers: NetPlayerSnapshot[] = [];
  private networkError: string | null = null;
  private netMoveSendAccum = 0;

  // Player transform & input
  private playerX = 0;
  private playerZ = 4.5;
  private velX = 0;
  private velZ = 0;
  private yaw = 0;
  private pitch = 0;
  private pointerLocked = false;
  private fallbackDragAim = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private keys: Record<string, boolean> = {};
  private startOrbitAngle = 0;

  // Loop management
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private contextLost = false;
  private ignoreNextUnlockPause = false;

  constructor(container: HTMLElement, onHudChange: (state: HudState) => void) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    container.appendChild(this.renderer.domElement);

    // Scene & sunset atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc46b48);
    this.scene.fog = new THREE.FogExp2(0xc46b48, 0.0145);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(72, width / height, 0.1, 280);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Build sunset vehicle yard
    this.yard = buildVehicleYard();
    this.scene.add(this.yard.root);

    this.setupLighting(this.yard.sunDirection);

    // First-person blaster attached to camera
    this.blaster = new WeaponView();
    this.blaster.group.visible = false;
    this.camera.add(this.blaster.group);

    // Effects and remote PvP players
    this.effects = new EffectsManager();
    this.scene.add(this.effects.group);

    this.remotePlayers = new RemotePlayersManager();
    this.scene.add(this.remotePlayers.group);

    this.network = new NetworkClient({
      onMessage: (msg) => this.handleServerMessage(msg),
      onStatusChange: (connected, error) => {
        if (!connected && this.phase !== 'start') {
          this.networkError = error ?? 'Connection closed.';
          if (this.phase === 'playing' || this.phase === 'paused') {
            this.releasePointerLockSafe();
          }
          this.emitHud();
        }
      },
    });

    this.raycaster.far = 110;

    this.dust = this.createDust();
    this.scene.add(this.dust);
    if (!this.isSoftwareGl) {
      this.setupPostProcessing(width, height);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private setupLighting(sunDirection: THREE.Vector3): void {
    const hemi = new THREE.HemisphereLight(0x8c76ad, 0x5c3826, 1.05);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xff9e56, 2.55);
    sunLight.position.copy(sunDirection).multiplyScalar(55);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = this.isSoftwareGl ? 2048 : 4096;
    sunLight.shadow.mapSize.height = this.isSoftwareGl ? 2048 : 4096;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 120;
    const d = 29;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x788ac0, 0.55);
    rimLight.position.set(30, 16, 32);
    this.scene.add(rimLight);
  }

  // --- Public Controls called by React UI ---

  public setMapPreview(mapId: MapId): void {
    this.setActiveMap(mapId);
    this.emitHud();
  }

  private setActiveMap(mapId: MapId): void {
    this.mapId = mapId;
    if (mapId === 'scrapyard') {
      this.yard.root.visible = true;
      if (this.islandRoot) this.islandRoot.visible = false;
      this.scene.background = new THREE.Color(0xc46b48);
      this.scene.fog = new THREE.FogExp2(0xc46b48, 0.0145);
      if (this.bloomPass) {
        this.bloomPass.strength = 0.42;
        this.bloomPass.threshold = 0.8;
      }
    } else {
      this.yard.root.visible = false;
      this.scene.background = new THREE.Color(0x6fa8cc);
      this.scene.fog = new THREE.FogExp2(0x7fb4d4, 0.0045);
      if (this.bloomPass) {
        this.bloomPass.strength = 0.16;
        this.bloomPass.threshold = 0.95;
      }
      if (this.islandRoot) {
        this.islandRoot.visible = true;
      } else if (!this.islandLoading) {
        this.loadIslandMap();
      }
    }
  }

  private loadIslandMap(): void {
    this.islandLoading = true;
    const loader = new GLTFLoader();
    loader.load(
      '/models/Game.glb',
      (gltf) => {
        this.islandLoading = false;
        if (this.disposed) return;

        const root = new THREE.Group();
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        // Keep real-world Blender scale (1:1 meters) and center Main Road at (0, 0, 0)
        let roadCenter: THREE.Vector3 | null = null;
        let roadY = 0;

        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;

            // Clamp very high Blender emissive strengths so bloom doesn't blow out to white
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            for (const m of mats) {
              const std = m as THREE.MeshStandardMaterial;
              if (std && typeof std.emissiveIntensity === 'number' && std.emissiveIntensity > 0.85) {
                std.emissiveIntensity = 0.85;
              }
            }

            if (!roadCenter && /^main[\s_]+road$/i.test(mesh.name)) {
              const b = new THREE.Box3().setFromObject(mesh);
              roadCenter = new THREE.Vector3();
              b.getCenter(roadCenter);
              roadY = b.max.y;
            }
          }
        });

        if (roadCenter) {
          model.position.set(
            -(roadCenter as THREE.Vector3).x,
            -roadY,
            -(roadCenter as THREE.Vector3).z,
          );
        } else {
          model.position.set(0, 0, 26);
        }

        root.add(model);
        // Carve out enterable furnished ground-floor interiors & extract vehicle/wall colliders
        this.islandColliders = buildEnterableBuildingInteriors(root);
        root.visible = this.mapId === 'island';
        this.islandRoot = root;
        this.scene.add(root);
      },
      undefined,
      (err) => {
        this.islandLoading = false;
        console.error('Failed to load /models/Game.glb:', err);
      },
    );
  }

  public createRoom(playerName: string, mapId: MapId = this.mapId): void {
    this.sound.unlock();
    this.networkError = null;
    this.setActiveMap(mapId);
    this.remotePlayers.clear();
    this.blaster.group.visible = false;
    this.network.connect();
    this.network.send({ type: 'room:create', playerName, mapId });
    this.emitHud();
  }

  public joinRoom(roomCode: string, playerName: string): void {
    this.sound.unlock();
    this.networkError = null;
    this.remotePlayers.clear();
    this.blaster.group.visible = false;
    this.network.connect();
    this.network.send({ type: 'room:join', roomCode, playerName });
    this.emitHud();
  }

  public startMatch(): void {
    if (!this.isHost) return;
    this.sound.unlock();
    this.network.send({ type: 'game:start' });
  }

  public leaveToMainMenu(): void {
    this.releasePointerLockSafe();
    this.network.disconnect();
    this.phase = 'start';
    this.roomCode = null;
    this.localPlayerId = null;
    this.isHost = false;
    this.netPlayers = [];
    this.winnerId = null;
    this.winnerName = null;
    this.networkError = null;
    this.blaster.group.visible = false;
    this.remotePlayers.clear();
    this.effects.clear();
    this.emitHud();
  }

  public clearNetworkError(): void {
    this.networkError = null;
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.sound.unlock();
    this.phase = 'playing';
    this.keys = {};
    if (this.alive) {
      this.requestPointerLockSafe();
    }
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys = {};
    this.fallbackDragAim = false;
    this.mouseHeld = false;
    this.adsHeld = false;
    this.releasePointerLockSafe();
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.isMuted());
    this.emitHud();
  }

  public selectWeapon(id: WeaponId): void {
    if (this.weaponId === id) return;
    this.weaponAmmo[this.weaponId] = this.ammo;
    this.weaponId = id;
    this.ammo = this.weaponAmmo[id];
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0.18;
    this.autoFire = WEAPONS[id].automatic;
    this.blaster.setWeapon(id);
    this.emitHud();
  }

  private refillAllWeapons(): void {
    for (const id of WEAPON_ORDER) {
      this.weaponAmmo[id] = WEAPONS[id].magSize;
    }
    this.ammo = WEAPONS[this.weaponId].magSize;
  }

  public setSensitivity(value: number): void {
    this.sensitivity = THREE.MathUtils.clamp(value, 0.3, 2.5);
    this.emitHud();
  }

  public setFov(value: number): void {
    this.baseFov = THREE.MathUtils.clamp(value, 60, 100);
    this.emitHud();
  }

  public setBloom(enabled: boolean): void {
    this.bloomEnabled = enabled;
    if (this.bloomPass) this.bloomPass.enabled = enabled;
    this.emitHud();
  }

  private setupPostProcessing(w: number, h: number): void {
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(w, h);
    composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.7, 0.8);
    this.bloomPass.enabled = this.bloomEnabled;
    composer.addPass(this.bloomPass);

    this.gradePass = new ShaderPass(GRADE_SHADER);
    composer.addPass(this.gradePass);

    // Applies renderer tone mapping + sRGB output after HDR effects
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  private createDust(): THREE.Points {
    const half = this.yard.arenaHalfSize;
    const positions = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      positions[i * 3] = (Math.random() * 2 - 1) * half;
      positions[i * 3 + 1] = 0.2 + Math.random() * 7;
      positions[i * 3 + 2] = (Math.random() * 2 - 1) * half;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffc58a,
      size: 0.07,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return points;
  }

  private updateDust(dt: number): void {
    const half = this.yard.arenaHalfSize;
    const attr = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = performance.now() * 0.0003;
    for (let i = 0; i < DUST_COUNT; i++) {
      const k = i * 3;
      arr[k] += (0.55 + Math.sin(t + i) * 0.25) * dt;
      arr[k + 1] += Math.sin(t * 1.7 + i * 0.37) * 0.12 * dt;
      arr[k + 2] += Math.cos(t + i * 0.7) * 0.2 * dt;
      if (arr[k] > half) arr[k] = -half;
      if (arr[k + 2] > half) arr[k + 2] = -half;
      if (arr[k + 2] < -half) arr[k + 2] = half;
      if (arr[k + 1] > 7.2) arr[k + 1] = 0.2;
      if (arr[k + 1] < 0.1) arr[k + 1] = 7;
    }
    attr.needsUpdate = true;
  }

  private updateCameraLens(dt: number): void {
    if (this.phase !== 'playing') {
      this.sprinting = false;
    }
    const adsTarget = this.phase === 'playing' && this.alive && this.adsHeld ? 1 : 0;
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, adsTarget, 14, dt);
    const sprintFov = this.sprinting ? 7 : 0;
    const adsFovMul = WEAPONS[this.weaponId].adsFov;
    const targetFov =
      this.baseFov * THREE.MathUtils.lerp(1, adsFovMul, this.adsBlend) +
      sprintFov;
    this.fovCurrent = THREE.MathUtils.damp(this.fovCurrent, targetFov, 10, dt);
    if (Math.abs(this.camera.fov - this.fovCurrent) > 0.01) {
      this.camera.fov = this.fovCurrent;
      this.camera.updateProjectionMatrix();
    }
  }

  private renderFrame(dt: number): void {
    if (this.composer && this.gradePass) {
      const u = this.gradePass.uniforms;
      u['damage'].value = this.damageFlash;
      u['time'].value = (performance.now() / 1000) % 100;
      u['vignette'].value = 0.5 + 0.3 * this.adsBlend;
      this.composer.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // --- Server Message Handlers (PvP Mode) ---

  private handleServerMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'room:error': {
        this.networkError = msg.message;
        this.phase = 'start';
        this.emitHud();
        break;
      }

      case 'room:joined': {
        this.roomCode = msg.roomCode;
        this.localPlayerId = msg.playerId;
        this.networkError = null;
        this.applyRoomSnapshot(msg.state, true);
        break;
      }

      case 'room:state': {
        this.applyRoomSnapshot(msg.state, false);
        break;
      }

      case 'game:tick': {
        this.killLimit = msg.killLimit;
        this.bannerText = msg.bannerText;
        this.netPlayers = msg.players;

        const me = msg.players.find((p) => p.id === this.localPlayerId);
        if (me) {
          const wasDead = !this.alive;
          this.health = me.health;
          this.alive = me.alive;
          this.respawnTimer = me.respawnTimer;
          this.score = me.score;
          this.kills = me.kills;
          this.deaths = me.deaths;
          this.isHost = me.isHost;
          this.blaster.group.visible =
            this.alive && (this.phase === 'playing' || this.phase === 'paused');

          // On respawn, teleport to new server spawn point and refill ammo
          if (wasDead && this.alive) {
            this.playerX = me.x;
            this.playerZ = me.z;
            this.velX = 0;
            this.velZ = 0;
            this.yaw = me.yaw;
            this.pitch = -0.02;
            this.refillAllWeapons();
            this.isReloading = false;
            this.reloadTimer = 0;
            this.camera.position.set(
              this.playerX,
              GAME_CONSTANTS.PLAYER_EYE_HEIGHT,
              this.playerZ,
            );
            this.camera.rotation.set(this.pitch, this.yaw, 0);
            if (this.phase === 'playing') {
              this.requestPointerLockSafe();
            }
          }
        }

        this.remotePlayers.syncPlayers(msg.players, this.localPlayerId);
        this.emitHud();
        break;
      }

      case 'event:shot': {
        this.handleRemoteShotEvent(msg.shot);
        break;
      }

      case 'event:playerHit': {
        if (msg.playerId === this.localPlayerId) {
          this.health = msg.health;
          this.alive = msg.alive;
          this.damageFlash = 1.0;
          this.cameraShake = 1.0;
          this.sound.playPlayerHit();
          if (!this.alive) {
            this.blaster.group.visible = false;
            this.releasePointerLockSafe();
          }
          this.emitHud();
        }
        break;
      }

      case 'event:match': {
        this.bannerText = msg.bannerText;
        if (msg.sound === 'start') this.sound.playWaveStart();
        else if (msg.sound === 'victory') this.sound.playVictory();
        this.emitHud();
        break;
      }
    }
  }

  private applyRoomSnapshot(state: NetRoomSnapshot, justJoined: boolean): void {
    const prevPhase = this.phase;
    this.roomCode = state.roomCode;
    if (state.mapId && state.mapId !== this.mapId) {
      this.setActiveMap(state.mapId);
    }
    this.killLimit = state.killLimit;
    this.winnerId = state.winnerId;
    this.winnerName = state.winnerName;
    this.bannerText = state.bannerText;
    this.netPlayers = state.players;

    const me = state.players.find((p) => p.id === this.localPlayerId);
    if (me) {
      this.isHost = me.isHost;
      this.health = me.health;
      this.alive = me.alive;
      this.respawnTimer = me.respawnTimer;
      this.score = me.score;
      this.kills = me.kills;
      this.deaths = me.deaths;
    }

    this.remotePlayers.syncPlayers(state.players, this.localPlayerId);

    if (state.phase === 'lobby') {
      this.phase = 'lobby';
      this.blaster.group.visible = false;
      this.releasePointerLockSafe();
    } else if (state.phase === 'playing') {
      const startingMatch =
        justJoined ||
        prevPhase === 'lobby' ||
        prevPhase === 'won' ||
        prevPhase === 'start';

      if (startingMatch && me) {
        this.resetMatchState(me.x, me.z, me.yaw);
        this.phase = 'playing';
        this.blaster.group.visible = me.alive;
        if (me.alive) {
          this.requestPointerLockSafe();
        }
      }
    } else if (state.phase === 'won') {
      this.phase = 'won';
      this.blaster.group.visible = false;
      this.releasePointerLockSafe();
    }

    this.emitHud();
  }

  private handleRemoteShotEvent(shot: ShotEventPayload): void {
    const isLocalShooter = shot.shooterId === this.localPlayerId;
    _remoteEnd.set(shot.end[0], shot.end[1], shot.end[2]);

    if (isLocalShooter) {
      this.blaster.getMuzzleWorldPosition(_remoteStart);
    } else {
      const hasAvatarMuzzle = this.remotePlayers.triggerMuzzleFlash(
        shot.shooterId,
        _remoteStart,
      );
      if (!hasAvatarMuzzle) {
        _remoteStart.set(shot.start[0], shot.start[1], shot.start[2]);
      }
      if (!shot.pellet) {
        this.sound.playShoot();
      }
    }

    this.effects.spawnTracer(_remoteStart, _remoteEnd);

    if (shot.hitType === 'player-hit') {
      this.effects.spawnRicochet(_remoteEnd);
      this.sound.playDroneHit();
      if (isLocalShooter) {
        this.shotsHit++;
        this.hitMarker = 'hit';
        this.hitMarkerTimer = 0.18;
      }
    } else if (shot.hitType === 'player-kill') {
      this.effects.spawnRicochet(_remoteEnd);
      this.sound.playDroneDestroy();
      if (isLocalShooter) {
        this.shotsHit++;
        this.hitMarker = 'kill';
        this.hitMarkerTimer = 0.28;
      }
    } else if (shot.hitType === 'obstacle') {
      this.effects.spawnRicochet(_remoteEnd);
      this.sound.playMetalRicochet();
    } else if (shot.hitType === 'ground') {
      this.effects.spawnRicochet(_remoteEnd, new THREE.Vector3(0, 1, 0));
    }

    if (isLocalShooter) {
      this.emitHud();
    }
  }

  private resetMatchState(spawnX: number, spawnZ: number, spawnYaw: number): void {
    this.health = GAME_CONSTANTS.MAX_HEALTH;
    this.alive = true;
    this.respawnTimer = 0;
    this.refillAllWeapons();
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.score = 0;
    this.kills = 0;
    this.deaths = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.lowAmmoWarnTimer = 0;
    this.damageFlash = 0;
    this.cameraShake = 0;
    this.hitMarker = 'none';
    this.hitMarkerTimer = 0;
    this.crosshairSpread = 0;

    this.playerX = spawnX;
    this.playerZ = spawnZ;
    this.velX = 0;
    this.velZ = 0;
    this.yaw = spawnYaw;
    this.pitch = -0.02;
    this.keys = {};

    this.effects.clear();
    this.camera.position.set(
      this.playerX,
      GAME_CONSTANTS.PLAYER_EYE_HEIGHT,
      this.playerZ,
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private requestPointerLockSafe(): void {
    const el = this.renderer.domElement;
    if (!el.requestPointerLock) return;
    try {
      const maybePromise = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      // Ignore if pointer lock is blocked
    }
  }

  private releasePointerLockSafe(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      this.ignoreNextUnlockPause = true;
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  private startReload(): void {
    if (this.phase !== 'playing' || !this.alive) return;
    if (this.isReloading) return;
    const stats = WEAPONS[this.weaponId];
    if (this.ammo >= stats.magSize) return;

    this.isReloading = true;
    this.reloadTimer = stats.reloadTime;
    this.lowAmmoWarnTimer = 0;
    this.sound.playReloadStart();
    this.emitHud();
  }

  private handleShoot(): void {
    if (this.phase !== 'playing' || !this.alive) return;
    if (this.isReloading || this.fireCooldown > 0) return;

    const stats = WEAPONS[this.weaponId];

    if (this.ammo <= 0) {
      this.sound.playDryFire();
      this.lowAmmoWarnTimer = 1.2;
      this.emitHud();
      return;
    }

    this.ammo--;
    this.weaponAmmo[this.weaponId] = this.ammo;
    this.shotsFired++;
    this.fireCooldown = stats.fireInterval;
    this.crosshairSpread = Math.min(1, this.crosshairSpread + 0.55);

    this.blaster.triggerFire();
    this.sound.playShoot();

    this.pitch = THREE.MathUtils.clamp(
      this.pitch +
        (stats.recoilPitch + Math.random() * stats.recoilPitch * 0.45) *
          (1 - 0.35 * this.adsBlend),
      -1.35,
      1.35,
    );
    this.yaw +=
      (Math.random() - 0.5) * stats.recoilYaw * (1 - 0.35 * this.adsBlend);

    this.raycaster.setFromCamera(_rayCenter, this.camera);
    this.camera.updateMatrixWorld();
    _right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    _up.setFromMatrixColumn(this.camera.matrixWorld, 1);

    const adsAcc = THREE.MathUtils.lerp(1, stats.adsSpreadMul, this.adsBlend);
    const stanceAcc = this.crouchBlend > 0.5 ? 0.6 : 1;
    const airPenalty = this.grounded ? 1 : 2.4;
    const baseSpread =
      (stats.baseSpread +
        this.moveRatio * stats.moveSpread +
        this.crosshairSpread * 0.005) *
      adsAcc *
      stanceAcc *
      airPenalty;

    const dirs: [number, number, number][] = [];
    for (let i = 0; i < stats.pellets; i++) {
      const totalSpread = baseSpread + stats.pelletSpread;
      _rayDir
        .copy(this.raycaster.ray.direction)
        .addScaledVector(_right, (Math.random() - 0.5) * 2 * totalSpread)
        .addScaledVector(_up, (Math.random() - 0.5) * 2 * totalSpread)
        .normalize();
      dirs.push([_rayDir.x, _rayDir.y, _rayDir.z]);
    }
    this.blaster.getMuzzleWorldPosition(_muzzlePos);

    this.network.send({
      type: 'player:shoot',
      weapon: this.weaponId,
      origin: [_muzzlePos.x, _muzzlePos.y, _muzzlePos.z],
      dirs,
    });

    if (this.ammo === 0) {
      this.lowAmmoWarnTimer = 1.5;
    }

    this.emitHud();
  }

  // --- Event Listeners ---

  private readonly onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.keys[e.code] = true;

    if (
      this.phase === 'playing' &&
      (e.code === 'Space' || e.code.startsWith('Arrow'))
    ) {
      e.preventDefault();
    }

    if (e.code === 'KeyR' && this.phase === 'playing') {
      this.startReload();
    } else if (
      this.phase === 'playing' &&
      !e.repeat &&
      /^Digit[1-5]$/.test(e.code)
    ) {
      const idx = Number(e.code.slice(5)) - 1;
      if (WEAPON_ORDER[idx]) this.selectWeapon(WEAPON_ORDER[idx]);
    } else if (e.code === 'KeyV' && !e.repeat) {
      if (WEAPONS[this.weaponId].automatic) {
        this.autoFire = !this.autoFire;
        this.emitHud();
      }
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'Escape') {
      if (this.phase === 'playing' && !this.pointerLocked) {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || !this.alive) return;

    const sensitivity =
      0.0022 * this.sensitivity * (1 - 0.45 * this.adsBlend);
    if (this.pointerLocked) {
      const dx = e.movementX || 0;
      const dy = e.movementY || 0;
      this.yaw -= dx * sensitivity;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * sensitivity,
        -1.36,
        1.36,
      );
      this.blaster.addLookSway(dx, dy);
    } else if (this.fallbackDragAim) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.yaw -= dx * sensitivity * 1.4;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * sensitivity * 1.4,
        -1.36,
        1.36,
      );
      this.blaster.addLookSway(dx, dy);
    }
  };

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || !this.alive) return;
    if (e.target !== this.renderer.domElement) return;

    this.sound.unlock();

    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLockSafe();
      }
      this.mouseHeld = true;
      this.handleShoot();
    } else if (e.button === 2) {
      if (this.pointerLocked) {
        this.adsHeld = true;
      } else {
        this.fallbackDragAim = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing' || !this.alive) return;
    const curIdx = WEAPON_ORDER.indexOf(this.weaponId);
    const step = e.deltaY > 0 ? 1 : -1;
    const nextIdx = (curIdx + step + WEAPON_ORDER.length) % WEAPON_ORDER.length;
    this.selectWeapon(WEAPON_ORDER[nextIdx]);
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseHeld = false;
    }
    if (e.button === 2) {
      this.fallbackDragAim = false;
      this.adsHeld = false;
    }
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private readonly onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLocked = locked;

    if (!locked && this.phase === 'playing' && this.alive) {
      if (this.ignoreNextUnlockPause) {
        this.ignoreNextUnlockPause = false;
      } else {
        this.phase = 'paused';
        this.keys = {};
      }
    }
    this.emitHud();
  };

  private readonly onWindowBlur = (): void => {
    this.mouseHeld = false;
    this.adsHeld = false;
    this.keys = {};
    this.fallbackDragAim = false;
  };

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private readonly onContextRestored = (): void => {
    this.contextLost = false;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  // --- Per-Frame Update & Render Loop ---

  private updateSimulation(dt: number): void {
    if (this.phase === 'start' || this.phase === 'lobby') {
      this.startOrbitAngle += dt * 0.14;
      const radius = 16.5;
      this.camera.position.set(
        Math.sin(this.startOrbitAngle) * radius,
        5.8 + Math.sin(this.startOrbitAngle * 0.7) * 0.6,
        Math.cos(this.startOrbitAngle) * radius,
      );
      this.camera.lookAt(0, 1.4, -2);
      this.remotePlayers.update(dt);
      return;
    }

    // Remote players continue animating while the local Esc menu is open
    if (this.phase === 'paused') {
      this.remotePlayers.update(dt);
      this.effects.update(dt);
      return;
    }

    if (this.phase !== 'playing') {
      this.effects.update(dt * 0.5);
      this.remotePlayers.update(dt);
      return;
    }

    // Timers
    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
    if (this.lowAmmoWarnTimer > 0) {
      this.lowAmmoWarnTimer = Math.max(0, this.lowAmmoWarnTimer - dt);
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) {
        this.hitMarker = 'none';
      }
    }
    this.damageFlash = THREE.MathUtils.damp(this.damageFlash, 0, 5.5, dt);
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    this.crosshairSpread = THREE.MathUtils.damp(this.crosshairSpread, 0, 11, dt);
    this.crosshairSpread = Math.max(
      this.crosshairSpread,
      this.moveRatio * 0.35 * (1 - this.adsBlend),
    );

    // Hold-to-fire in automatic mode
    if (this.mouseHeld && this.autoFire && this.pointerLocked && this.alive) {
      this.handleShoot();
    }

    if (this.alive) {
      if (this.isReloading) {
        this.reloadTimer -= dt;
        if (this.reloadTimer <= 0) {
          this.isReloading = false;
          this.reloadTimer = 0;
          this.ammo = WEAPONS[this.weaponId].magSize;
          this.weaponAmmo[this.weaponId] = this.ammo;
          this.sound.playReloadComplete();
          this.emitHud();
        }
      }

      const forwardInput =
        (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
        (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
      const rightInput =
        (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
        (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

      const inputLen = Math.hypot(forwardInput, rightInput);
      const normForward = inputLen > 0 ? forwardInput / inputLen : 0;
      const normRight = inputLen > 0 ? rightInput / inputLen : 0;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const wantsCrouch = !!this.keys['KeyC'];
      const wantsSprint =
        !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']) &&
        forwardInput > 0 &&
        !wantsCrouch &&
        !this.adsHeld &&
        !this.mouseHeld &&
        !this.isReloading &&
        this.grounded;
      this.sprinting = wantsSprint;
      this.sprintBlend = THREE.MathUtils.damp(
        this.sprintBlend,
        wantsSprint ? 1 : 0,
        10,
        dt,
      );
      this.crouchBlend = THREE.MathUtils.damp(
        this.crouchBlend,
        wantsCrouch ? 1 : 0,
        12,
        dt,
      );

      // Jump physics (visual + hit-sphere lift, synced through eye height)
      if (this.keys['Space'] && this.grounded && !wantsCrouch) {
        this.jumpVel = 5.4;
        this.grounded = false;
      }
      if (!this.grounded) {
        this.jumpVel -= 15 * dt;
        this.jumpY += this.jumpVel * dt;
        if (this.jumpY <= 0) {
          this.jumpY = 0;
          this.jumpVel = 0;
          this.grounded = true;
        }
      }

      const speedMul = wantsSprint
        ? 1.45
        : wantsCrouch
          ? 0.5
          : this.adsBlend > 0.5
            ? 0.65
            : 1;
      const topSpeed =
        GAME_CONSTANTS.PLAYER_SPEED * speedMul * WEAPONS[this.weaponId].moveMul;
      const targetVx = (-sinY * normForward + cosY * normRight) * topSpeed;
      const targetVz = (-cosY * normForward - sinY * normRight) * topSpeed;

      const accelLambda = inputLen > 0 ? 14 : 11;
      this.velX = THREE.MathUtils.damp(this.velX, targetVx, accelLambda, dt);
      this.velZ = THREE.MathUtils.damp(this.velZ, targetVz, accelLambda, dt);

      const nextX = this.playerX + this.velX * dt;
      const nextZ = this.playerZ + this.velZ * dt;

      resolveCircleCollisions(
        nextX,
        nextZ,
        GAME_CONSTANTS.PLAYER_RADIUS,
        this.mapId === 'scrapyard' ? this.yard.colliders : this.islandColliders,
        this.yard.arenaHalfSize,
        _resolvedPos,
      );

      this.playerX = _resolvedPos.x;
      this.playerZ = _resolvedPos.z;

      const speedRatio = Math.min(
        1,
        Math.hypot(this.velX, this.velZ) / GAME_CONSTANTS.PLAYER_SPEED,
      );
      this.moveRatio = speedRatio;

      const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.12;
      const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.12;
      const eyeHeight = this.getEyeHeight();
      this.camera.position.set(
        this.playerX + shakeX,
        eyeHeight + shakeY,
        this.playerZ,
      );
      this.camera.rotation.set(this.pitch, this.yaw, 0);

      const activeStats = WEAPONS[this.weaponId];
      const reloadProgress = this.isReloading
        ? 1 - this.reloadTimer / activeStats.reloadTime
        : 0;
      this.blaster.adsBlend = this.adsBlend;
      this.blaster.sprintBlend = this.sprintBlend;
      this.blaster.update(
        dt,
        speedRatio,
        this.isReloading,
        reloadProgress,
        this.ammo / activeStats.magSize,
      );

      // Throttled 20Hz position/look sync to multiplayer server
      this.netMoveSendAccum += dt;
      if (this.netMoveSendAccum >= 0.05) {
        this.netMoveSendAccum = 0;
        this.network.send({
          type: 'player:move',
          x: Number(this.playerX.toFixed(3)),
          z: Number(this.playerZ.toFixed(3)),
          yaw: Number(this.yaw.toFixed(3)),
          pitch: Number(this.pitch.toFixed(3)),
          eye: Number(this.getEyeHeight().toFixed(2)),
          weapon: this.weaponId,
        });
      }
    } else {
      // Eliminated: overhead arena orbit while waiting to respawn
      this.startOrbitAngle += dt * 0.2;
      this.camera.position.set(
        Math.sin(this.startOrbitAngle) * 14,
        10.5,
        Math.cos(this.startOrbitAngle) * 14,
      );
      this.camera.lookAt(0, 1.4, 0);
    }

    this.effects.update(dt);
    this.remotePlayers.update(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private readonly tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (!this.contextLost) {
      this.updateCameraLens(dt);
      this.updateSimulation(dt);
      this.updateDust(dt);
      this.renderFrame(dt);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitHud(): void {
    const activeStats = WEAPONS[this.weaponId];
    const reloadProgress = this.isReloading
      ? 1 - this.reloadTimer / activeStats.reloadTime
      : 0;

    this.onHudChange({
      phase: this.phase,
      mapId: this.mapId,
      weapon: this.weaponId,
      scoped: activeStats.scoped && this.adsBlend > 0.85,
      health: this.health,
      maxHealth: GAME_CONSTANTS.MAX_HEALTH,
      alive: this.alive,
      respawnTimer: this.respawnTimer,
      ammo: this.ammo,
      maxAmmo: activeStats.magSize,
      isReloading: this.isReloading,
      reloadProgress: THREE.MathUtils.clamp(reloadProgress, 0, 1),
      score: this.score,
      kills: this.kills,
      deaths: this.deaths,
      killLimit: this.killLimit,
      winnerId: this.winnerId,
      winnerName: this.winnerName,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      bannerText: this.bannerText,
      damageFlash: this.damageFlash,
      hitMarker: this.hitMarker,
      crosshairSpread: this.crosshairSpread,
      pointerLocked: this.pointerLocked,
      muted: this.sound.isMuted(),
      lowAmmoWarn:
        this.lowAmmoWarnTimer > 0 || (this.ammo === 0 && !this.isReloading),
      roomCode: this.roomCode,
      localPlayerId: this.localPlayerId,
      isHost: this.isHost,
      players: this.netPlayers,
      networkError: this.networkError,
      sensitivity: this.sensitivity,
      fov: this.baseFov,
      bloom: this.bloomEnabled,
      autoFire: this.autoFire,
      ads: this.adsBlend > 0.5,
      stance: this.sprinting
        ? 'sprint'
        : !this.grounded
          ? 'air'
          : this.crouchBlend > 0.5
            ? 'crouch'
            : 'stand',
    });
  }

  private getEyeHeight(): number {
    const crouched = THREE.MathUtils.lerp(
      GAME_CONSTANTS.PLAYER_EYE_HEIGHT,
      1.12,
      this.crouchBlend,
    );
    return crouched + this.jumpY;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.network.disconnect();
    this.releasePointerLockSafe();
    this.unbindEvents();
    this.effects.dispose();
    this.composer?.dispose();
    this.dust.geometry.dispose();
    (this.dust.material as THREE.Material).dispose();
    this.remotePlayers.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

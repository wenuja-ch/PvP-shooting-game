import * as THREE from 'three';
import type { NetPlayerSnapshot } from '../shared/protocol';

interface RemoteAvatar {
  id: string;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  weaponPivot: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  nameSprite: THREE.Sprite;
  nameTexture: THREE.CanvasTexture;
  vestMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  targetX: number;
  targetZ: number;
  targetYaw: number;
  targetPitch: number;
  targetEye: number;
  alive: boolean;
  flashTimer: number;
  walkPhase: number;
}

function createNameTagSprite(name: string, accentColor: string): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(22, 16, 14, 0.84)';
    ctx.beginPath();
    ctx.roundRect(14, 10, 228, 44, 10);
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#faf3ec';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 14), 128, 33);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.45, 0.36, 1);
  sprite.position.set(0, 2.26, 0);
  sprite.renderOrder = 10;
  return { sprite, texture };
}

export class RemotePlayersManager {
  public readonly group = new THREE.Group();
  private readonly avatars = new Map<string, RemoteAvatar>();

  // Shared geometries & base materials
  private readonly legGeo = new THREE.BoxGeometry(0.19, 0.72, 0.22);
  private readonly torsoGeo = new THREE.BoxGeometry(0.54, 0.68, 0.34);
  private readonly shoulderGeo = new THREE.BoxGeometry(0.72, 0.2, 0.36);
  private readonly headGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
  private readonly visorGeo = new THREE.BoxGeometry(0.3, 0.12, 0.06);
  private readonly gunBodyGeo = new THREE.BoxGeometry(0.1, 0.12, 0.56);
  private readonly flashGeo = new THREE.OctahedronGeometry(0.11, 0);
  private readonly shadowGeo = new THREE.CircleGeometry(0.5, 12);

  private readonly darkGearMat = new THREE.MeshStandardMaterial({
    color: 0x262428,
    roughness: 0.72,
    metalness: 0.28,
  });
  private readonly helmetMat = new THREE.MeshStandardMaterial({
    color: 0x3b383d,
    roughness: 0.45,
    metalness: 0.62,
  });
  private readonly gunMat = new THREE.MeshStandardMaterial({
    color: 0x4b5158,
    roughness: 0.36,
    metalness: 0.78,
  });
  private readonly flashMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private readonly shadowMat = new THREE.MeshBasicMaterial({
    color: 0x170d0a,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  private createAvatar(snapshot: NetPlayerSnapshot): RemoteAvatar {
    const root = new THREE.Group();
    root.position.set(snapshot.x, 0, snapshot.z);
    root.rotation.y = snapshot.yaw;

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    root.add(shadow);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const vestMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(snapshot.color),
      roughness: 0.58,
      metalness: 0.25,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(snapshot.color),
      emissive: new THREE.Color(snapshot.color),
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.2,
    });

    // Legs
    const leftLeg = new THREE.Mesh(this.legGeo, this.darkGearMat);
    leftLeg.position.set(-0.14, 0.36, 0);
    bodyGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(this.legGeo, this.darkGearMat);
    rightLeg.position.set(0.14, 0.36, 0);
    bodyGroup.add(rightLeg);

    // Armored torso + shoulder pads
    const torso = new THREE.Mesh(this.torsoGeo, vestMat);
    torso.position.set(0, 1.06, 0);
    bodyGroup.add(torso);

    const shoulders = new THREE.Mesh(this.shoulderGeo, this.helmetMat);
    shoulders.position.set(0, 1.32, 0);
    bodyGroup.add(shoulders);

    // Helmet + glowing visor facing -Z (matches camera forward)
    const head = new THREE.Mesh(this.headGeo, this.helmetMat);
    head.position.set(0, 1.62, 0);
    bodyGroup.add(head);

    const visor = new THREE.Mesh(this.visorGeo, visorMat);
    visor.position.set(0, 1.64, -0.17);
    bodyGroup.add(visor);

    // Held blaster pivot on right shoulder
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.32, 1.24, -0.14);
    bodyGroup.add(weaponPivot);

    const gun = new THREE.Mesh(this.gunBodyGeo, this.gunMat);
    gun.position.set(0, 0, -0.22);
    weaponPivot.add(gun);

    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(0, 0.02, -0.54);
    weaponPivot.add(muzzleAnchor);

    const muzzleFlash = new THREE.Mesh(this.flashGeo, this.flashMat);
    muzzleFlash.visible = false;
    muzzleAnchor.add(muzzleFlash);

    const { sprite: nameSprite, texture: nameTexture } = createNameTagSprite(
      snapshot.name,
      snapshot.color,
    );
    root.add(nameSprite);

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj !== shadow && obj !== muzzleFlash) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    this.group.add(root);

    return {
      id: snapshot.id,
      root,
      bodyGroup,
      weaponPivot,
      muzzleAnchor,
      muzzleFlash,
      nameSprite,
      nameTexture,
      vestMat,
      visorMat,
      targetX: snapshot.x,
      targetZ: snapshot.z,
      targetYaw: snapshot.yaw,
      targetPitch: snapshot.pitch,
      targetEye: snapshot.eye,
      alive: snapshot.alive,
      flashTimer: 0,
      walkPhase: 0,
    };
  }

  public syncPlayers(
    players: NetPlayerSnapshot[],
    localPlayerId: string | null,
  ): void {
    const activeIds = new Set<string>();

    for (const p of players) {
      if (p.id === localPlayerId) continue;
      activeIds.add(p.id);

      const existing = this.avatars.get(p.id);
      if (!existing) {
        // Idempotent creation
        this.avatars.set(p.id, this.createAvatar(p));
      } else {
        existing.targetX = p.x;
        existing.targetZ = p.z;
        existing.targetYaw = p.yaw;
        existing.targetPitch = p.pitch;
        existing.targetEye = p.eye;
        existing.alive = p.alive;
      }
    }

    for (const [id, avatar] of this.avatars.entries()) {
      if (!activeIds.has(id)) {
        this.removeAvatar(avatar);
        this.avatars.delete(id);
      }
    }
  }

  public triggerMuzzleFlash(
    playerId: string,
    muzzleOut: THREE.Vector3,
  ): boolean {
    const avatar = this.avatars.get(playerId);
    if (!avatar) return false;
    avatar.flashTimer = 0.08;
    avatar.muzzleFlash.visible = true;
    avatar.root.updateMatrixWorld(true);
    avatar.muzzleAnchor.getWorldPosition(muzzleOut);
    return true;
  }

  public update(dt: number): void {
    for (const avatar of this.avatars.values()) {
      const dx = avatar.targetX - avatar.root.position.x;
      const dz = avatar.targetZ - avatar.root.position.z;
      const moved = Math.hypot(dx, dz);

      avatar.root.position.x = THREE.MathUtils.damp(
        avatar.root.position.x,
        avatar.targetX,
        14,
        dt,
      );
      avatar.root.position.z = THREE.MathUtils.damp(
        avatar.root.position.z,
        avatar.targetZ,
        14,
        dt,
      );

      let yawDiff = avatar.targetYaw - avatar.root.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      avatar.root.rotation.y += yawDiff * Math.min(1, dt * 14);

      avatar.weaponPivot.rotation.x = THREE.MathUtils.damp(
        avatar.weaponPivot.rotation.x,
        avatar.targetPitch,
        14,
        dt,
      );

      // Stance: crouch squashes the body, jumping lifts the whole avatar
      const baseEye = 1.68;
      const targetScaleY = Math.min(1, avatar.targetEye / baseEye);
      const targetLift = Math.max(0, avatar.targetEye - baseEye);
      avatar.bodyGroup.scale.y = THREE.MathUtils.damp(
        avatar.bodyGroup.scale.y,
        targetScaleY,
        16,
        dt,
      );
      avatar.root.position.y = THREE.MathUtils.damp(
        avatar.root.position.y,
        targetLift,
        16,
        dt,
      );

      // Walk bob or downed tilt
      if (!avatar.alive) {
        avatar.bodyGroup.rotation.x = THREE.MathUtils.damp(
          avatar.bodyGroup.rotation.x,
          -1.35,
          10,
          dt,
        );
        avatar.bodyGroup.position.y = THREE.MathUtils.damp(
          avatar.bodyGroup.position.y,
          0.18,
          10,
          dt,
        );
        avatar.visorMat.emissiveIntensity = 0.15;
      } else {
        avatar.bodyGroup.rotation.x = THREE.MathUtils.damp(
          avatar.bodyGroup.rotation.x,
          0,
          10,
          dt,
        );
        if (moved > 0.02) {
          avatar.walkPhase += dt * 11;
          avatar.bodyGroup.position.y = Math.abs(Math.sin(avatar.walkPhase)) * 0.07;
        } else {
          avatar.bodyGroup.position.y = THREE.MathUtils.damp(
            avatar.bodyGroup.position.y,
            0,
            10,
            dt,
          );
        }
        avatar.visorMat.emissiveIntensity = 1.4;
      }

      if (avatar.flashTimer > 0) {
        avatar.flashTimer -= dt;
        if (avatar.flashTimer <= 0) {
          avatar.muzzleFlash.visible = false;
        }
      }
    }
  }

  private removeAvatar(avatar: RemoteAvatar): void {
    this.group.remove(avatar.root);
    avatar.vestMat.dispose();
    avatar.visorMat.dispose();
    (avatar.nameSprite.material as THREE.SpriteMaterial).dispose();
    avatar.nameTexture.dispose();
  }

  public clear(): void {
    for (const avatar of this.avatars.values()) {
      this.removeAvatar(avatar);
    }
    this.avatars.clear();
  }

  public dispose(): void {
    this.clear();
    this.legGeo.dispose();
    this.torsoGeo.dispose();
    this.shoulderGeo.dispose();
    this.headGeo.dispose();
    this.visorGeo.dispose();
    this.gunBodyGeo.dispose();
    this.flashGeo.dispose();
    this.shadowGeo.dispose();
    this.darkGearMat.dispose();
    this.helmetMat.dispose();
    this.gunMat.dispose();
    this.flashMat.dispose();
    this.shadowMat.dispose();
  }
}

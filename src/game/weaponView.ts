import * as THREE from 'three';

interface TracerBeam {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  velocity: THREE.Vector3;
  gravity: number;
  life: number;
  maxLife: number;
  initialScale: number;
}

interface FlashRing {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

export class EffectsManager {
  public readonly group = new THREE.Group();
  private readonly tracers: TracerBeam[] = [];
  private readonly sparks: SparkParticle[] = [];
  private readonly rings: FlashRing[] = [];

  private readonly tracerGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6);
  private readonly sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private readonly ringGeo = new THREE.RingGeometry(0.18, 0.34, 16);

  public spawnTracer(start: THREE.Vector3, end: THREE.Vector3): void {
    _dir.subVectors(end, start);
    const length = _dir.length();
    if (length < 0.05) return;

    _mid.addVectors(start, end).multiplyScalar(0.5);

    const material = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, material);
    mesh.position.copy(_mid);
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(_up, _dir.normalize());

    this.group.add(mesh);
    this.tracers.push({ mesh, material, life: 0.085, maxLife: 0.085 });
  }

  public spawnRicochet(point: THREE.Vector3, normal?: THREE.Vector3): void {
    const count = 6;
    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffb347 : 0xffe8a3,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, material);
      mesh.position.copy(point);
      const scale = 0.65 + Math.random() * 0.6;
      mesh.scale.setScalar(scale);

      const vx = (Math.random() - 0.5) * 6.0 + (normal ? normal.x * 2.5 : 0);
      const vy = 1.4 + Math.random() * 3.2 + (normal ? normal.y * 1.5 : 0);
      const vz = (Math.random() - 0.5) * 6.0 + (normal ? normal.z * 2.5 : 0);

      this.group.add(mesh);
      this.sparks.push({
        mesh,
        material,
        velocity: new THREE.Vector3(vx, vy, vz),
        gravity: 12,
        life: 0.28 + Math.random() * 0.14,
        maxLife: 0.42,
        initialScale: scale,
      });
    }
  }

  public spawnDroneHit(point: THREE.Vector3, cameraPos: THREE.Vector3): void {
    // Bright shock ring facing camera
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff8c38,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.copy(point);
    ring.lookAt(cameraPos);
    this.group.add(ring);
    this.rings.push({
      mesh: ring,
      material: ringMat,
      life: 0.22,
      maxLife: 0.22,
      maxScale: 2.3,
    });

    // Electric & molten orange sparks
    for (let i = 0; i < 11; i++) {
      const color = i % 3 === 0 ? 0xfff3c4 : i % 3 === 1 ? 0xff7029 : 0xff3b2f;
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, material);
      mesh.position.copy(point);
      const scale = 0.9 + Math.random() * 0.7;
      mesh.scale.setScalar(scale);

      const speed = 3.2 + Math.random() * 4.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * speed,
        Math.sin(phi) * speed + 1.4,
        Math.sin(theta) * Math.cos(phi) * speed,
      );

      this.group.add(mesh);
      this.sparks.push({
        mesh,
        material,
        velocity: vel,
        gravity: 11,
        life: 0.34 + Math.random() * 0.18,
        maxLife: 0.52,
        initialScale: scale,
      });
    }
  }

  public spawnDroneExplosion(center: THREE.Vector3, cameraPos: THREE.Vector3): void {
    // Expanding explosion ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff6229,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.copy(center);
    ring.lookAt(cameraPos);
    this.group.add(ring);
    this.rings.push({
      mesh: ring,
      material: ringMat,
      life: 0.36,
      maxLife: 0.36,
      maxScale: 4.5,
    });

    // Fireball sparks + dark metal scrap chunks
    for (let i = 0; i < 20; i++) {
      const isDebris = i >= 12;
      const color = isDebris
        ? 0x353236
        : i % 2 === 0
          ? 0xff922e
          : 0xffe699;
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, material);
      mesh.position.copy(center);
      const scale = isDebris
        ? 1.5 + Math.random() * 1.4
        : 1.3 + Math.random() * 1.1;
      mesh.scale.set(
        scale,
        isDebris ? scale * 0.55 : scale,
        scale,
      );

      const speed = 3.5 + Math.random() * 6.5;
      const theta = Math.random() * Math.PI * 2;
      const vy = 1.6 + Math.random() * 5.0;
      const vel = new THREE.Vector3(
        Math.cos(theta) * speed,
        vy,
        Math.sin(theta) * speed,
      );

      this.group.add(mesh);
      this.sparks.push({
        mesh,
        material,
        velocity: vel,
        gravity: isDebris ? 15 : 8,
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.85,
        initialScale: scale,
      });
    }
  }

  public spawnSmokePuff(point: THREE.Vector3): void {
    const material = new THREE.MeshBasicMaterial({
      color: 0x2d2422,
      transparent: true,
      opacity: 0.6,
    });
    const mesh = new THREE.Mesh(this.sparkGeo, material);
    mesh.position.set(
      point.x + (Math.random() - 0.5) * 0.35,
      point.y + 0.15,
      point.z + (Math.random() - 0.5) * 0.35,
    );
    const scale = 1.4 + Math.random() * 0.8;
    mesh.scale.setScalar(scale);

    this.group.add(mesh);
    this.sparks.push({
      mesh,
      material,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 0.6,
        1.5 + Math.random() * 0.8,
        (Math.random() - 0.5) * 0.6,
      ),
      gravity: -0.6,
      life: 0.45,
      maxLife: 0.45,
      initialScale: scale,
    });
  }

  public update(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.group.remove(t.mesh);
        t.material.dispose();
        this.tracers.splice(i, 1);
      } else {
        t.material.opacity = (t.life / t.maxLife) * 0.9;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        s.material.dispose();
        this.sparks.splice(i, 1);
      } else {
        s.velocity.y -= s.gravity * dt;
        s.mesh.position.addScaledVector(s.velocity, dt);
        if (s.mesh.position.y < 0.06) {
          s.mesh.position.y = 0.06;
          s.velocity.y *= -0.35;
          s.velocity.x *= 0.72;
          s.velocity.z *= 0.72;
        }
        s.mesh.rotation.x += dt * 7;
        s.mesh.rotation.y += dt * 5;
        const ratio = Math.max(0, s.life / s.maxLife);
        s.material.opacity = ratio;
        s.mesh.scale.setScalar(Math.max(0.05, s.initialScale * (0.35 + ratio * 0.65)));
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.material.dispose();
        this.rings.splice(i, 1);
      } else {
        const progress = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(0.5 + progress * r.maxScale);
        r.material.opacity = (1 - progress) * 0.92;
      }
    }
  }

  public clear(): void {
    for (const t of this.tracers) {
      this.group.remove(t.mesh);
      t.material.dispose();
    }
    this.tracers.length = 0;

    for (const s of this.sparks) {
      this.group.remove(s.mesh);
      s.material.dispose();
    }
    this.sparks.length = 0;

    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.material.dispose();
    }
    this.rings.length = 0;
  }

  public dispose(): void {
    this.clear();
    this.tracerGeo.dispose();
    this.sparkGeo.dispose();
    this.ringGeo.dispose();
  }
}

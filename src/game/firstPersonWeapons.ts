import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../shared/weapons';

interface WeaponMaterials {
  receiver: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  fde: THREE.MeshStandardMaterial;
  olive: THREE.MeshStandardMaterial;
  bolt: THREE.MeshStandardMaterial;
  walnut: THREE.MeshStandardMaterial;
  bore: THREE.MeshBasicMaterial;
  lens: THREE.MeshStandardMaterial;
  scopeGlass: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  reticle: THREE.MeshBasicMaterial;
}

interface WeaponModel {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  mag: THREE.Object3D | null;
  magRestY: number;
  action: THREE.Object3D | null;
  actionRestZ: number;
  actionTravel: number;
  actionDuration: number;
  flashScale: number;
  kick: number;
}

// --- Small geometry helpers -------------------------------------------------

function box(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.x = rotX;
  parent.add(m);
  return m;
}

/** Cylinder lying along the Z axis (barrels, tubes, scopes). */
function tube(
  parent: THREE.Object3D,
  mat: THREE.Material,
  rFront: number,
  rBack: number,
  length: number,
  x: number,
  y: number,
  z: number,
  segments = 14,
): THREE.Mesh {
  // CylinderGeometry radiusTop sits at +Y; after rotating -90deg on X, +Y points to -Z (front)
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(rFront, rBack, length, segments),
    mat,
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function disc(
  parent: THREE.Object3D,
  mat: THREE.Material,
  r: number,
  x: number,
  y: number,
  z: number,
  facingBack = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 18), mat);
  m.position.set(x, y, z);
  if (!facingBack) m.rotation.y = Math.PI;
  parent.add(m);
  return m;
}

function redDotSight(
  parent: THREE.Object3D,
  M: WeaponMaterials,
  y: number,
  z: number,
  scale = 1,
): void {
  const s = scale;
  box(parent, M.receiver, 0.044 * s, 0.018 * s, 0.078 * s, 0, y, z);
  const hoodY = y + 0.03 * s;
  box(parent, M.receiver, 0.008 * s, 0.046 * s, 0.068 * s, -0.022 * s, hoodY, z);
  box(parent, M.receiver, 0.008 * s, 0.046 * s, 0.068 * s, 0.022 * s, hoodY, z);
  box(parent, M.receiver, 0.052 * s, 0.008 * s, 0.068 * s, 0, hoodY + 0.024 * s, z);
  const lens = new THREE.Mesh(
    new THREE.PlaneGeometry(0.036 * s, 0.038 * s),
    M.lens,
  );
  lens.position.set(0, hoodY, z - 0.002);
  parent.add(lens);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0028 * s, 10), M.reticle);
  dot.position.set(0, hoodY, z - 0.001);
  parent.add(dot);
}

// --- Weapon builders ----------------------------------------------------------

function buildCarbine(M: WeaponMaterials): WeaponModel {
  const g = new THREE.Group();

  // Upper & lower receiver
  box(g, M.receiver, 0.058, 0.068, 0.26, 0, 0.028, 0.01);
  box(g, M.receiver, 0.054, 0.052, 0.21, 0, -0.026, 0.02);
  box(g, M.bore, 0.008, 0.024, 0.075, 0.027, 0.032, -0.01);
  const bolt = box(g, M.bolt, 0.009, 0.02, 0.064, 0.028, 0.032, -0.01);
  box(g, M.receiver, 0.016, 0.022, 0.02, 0.033, 0.032, 0.042);
  box(g, M.steel, 0.048, 0.014, 0.028, 0, 0.052, 0.148);

  // Picatinny rail with teeth
  box(g, M.steel, 0.032, 0.01, 0.56, 0, 0.066, -0.14);
  const toothGeo = new THREE.BoxGeometry(0.034, 0.006, 0.011);
  for (let z = 0.11; z >= -0.4; z -= 0.022) {
    const t = new THREE.Mesh(toothGeo, M.receiver);
    t.position.set(0, 0.073, z);
    g.add(t);
  }

  // Vented handguard & foregrip
  box(g, M.fde, 0.056, 0.064, 0.31, 0, 0.024, -0.275);
  for (const vz of [-0.17, -0.225, -0.28, -0.335, -0.39]) {
    box(g, M.bore, 0.06, 0.012, 0.032, 0, 0.034, vz);
  }
  box(g, M.polymer, 0.036, 0.032, 0.11, 0, -0.02, -0.29, 0.14);

  // Barrel, gas block, muzzle brake
  tube(g, M.steel, 0.014, 0.016, 0.24, 0, 0.026, -0.52);
  box(g, M.steel, 0.032, 0.038, 0.036, 0, 0.034, -0.445);
  tube(g, M.receiver, 0.02, 0.018, 0.068, 0, 0.026, -0.655, 12);
  disc(g, M.bore, 0.01, 0, 0.026, -0.69);

  // Optic + front sight
  redDotSight(g, M, 0.084, -0.02);
  box(g, M.receiver, 0.026, 0.024, 0.022, 0, 0.084, -0.4);
  box(g, M.steel, 0.004, 0.024, 0.004, 0, 0.104, -0.4);

  // Grip, trigger guard, trigger
  box(g, M.polymer, 0.038, 0.135, 0.052, 0, -0.105, 0.092, 0.3);
  box(g, M.receiver, 0.016, 0.006, 0.065, 0, -0.072, 0.038);
  box(g, M.steel, 0.006, 0.024, 0.008, 0, -0.058, 0.045, 0.25);

  // Curved magazine
  const mag = new THREE.Group();
  mag.position.set(0, -0.082, -0.048);
  box(mag, M.polymer, 0.034, 0.09, 0.064, 0, 0, 0, -0.08);
  box(mag, M.fde, 0.034, 0.085, 0.062, 0, -0.075, -0.014, -0.22);
  box(mag, M.polymer, 0.038, 0.012, 0.068, 0, -0.118, -0.024, -0.22);
  g.add(mag);

  // Buffer tube & stock
  tube(g, M.receiver, 0.02, 0.02, 0.22, 0, 0.024, 0.23, 12);
  box(g, M.fde, 0.046, 0.115, 0.14, 0, -0.01, 0.3);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.026, -0.71);
  g.add(muzzle);

  return {
    group: g,
    muzzle,
    hipPos: new THREE.Vector3(0.24, -0.22, -0.46),
    adsPos: new THREE.Vector3(0, -0.114, -0.28),
    mag,
    magRestY: -0.082,
    action: bolt,
    actionRestZ: -0.01,
    actionTravel: 0.045,
    actionDuration: 0.07,
    flashScale: 1,
    kick: 1,
  };
}

function buildPistol(M: WeaponMaterials): WeaponModel {
  const g = new THREE.Group();

  // Frame
  box(g, M.polymer, 0.028, 0.024, 0.17, 0, 0.004, -0.01);
  box(g, M.polymer, 0.026, 0.01, 0.05, 0, -0.008, -0.07); // accessory rail
  // Grip with texture bands
  box(g, M.polymer, 0.031, 0.112, 0.046, 0, -0.052, 0.052, 0.24);
  for (let i = 0; i < 4; i++) {
    box(g, M.receiver, 0.0325, 0.006, 0.04, 0, -0.03 - i * 0.02, 0.048 + i * 0.005, 0.24);
  }
  // Trigger guard & trigger
  box(g, M.polymer, 0.01, 0.005, 0.048, 0, -0.02, -0.012);
  box(g, M.polymer, 0.01, 0.024, 0.006, 0, -0.008, -0.036);
  box(g, M.steel, 0.005, 0.016, 0.005, 0, -0.008, 0.0, 0.2);

  // Slide (animated) with serrations & sights
  const slide = new THREE.Group();
  slide.position.set(0, 0, 0);
  box(slide, M.receiver, 0.03, 0.033, 0.2, 0, 0.032, -0.02);
  for (let i = 0; i < 6; i++) {
    box(slide, M.bore, 0.031, 0.022, 0.003, 0, 0.032, 0.055 + i * 0.007);
  }
  box(slide, M.bore, 0.0305, 0.012, 0.03, 0.0005, 0.04, -0.03); // ejection port
  box(slide, M.receiver, 0.007, 0.01, 0.007, -0.009, 0.053, 0.07);
  box(slide, M.receiver, 0.007, 0.01, 0.007, 0.009, 0.053, 0.07);
  box(slide, M.receiver, 0.004, 0.01, 0.006, 0, 0.053, -0.108);
  disc(slide, M.bore, 0.006, 0, 0.032, -0.121);
  g.add(slide);

  // Magazine base (drops on reload)
  const mag = new THREE.Group();
  mag.position.set(0, -0.06, 0.055);
  box(mag, M.receiver, 0.026, 0.1, 0.038, 0, 0, 0, 0.24);
  box(mag, M.polymer, 0.033, 0.01, 0.05, 0, -0.052, 0.012, 0.24);
  g.add(mag);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.032, -0.13);
  g.add(muzzle);

  return {
    group: g,
    muzzle,
    hipPos: new THREE.Vector3(0.18, -0.17, -0.36),
    adsPos: new THREE.Vector3(0, -0.053, -0.32),
    mag,
    magRestY: -0.06,
    action: slide,
    actionRestZ: 0,
    actionTravel: 0.032,
    actionDuration: 0.09,
    flashScale: 0.7,
    kick: 0.85,
  };
}

function buildSmg(M: WeaponMaterials): WeaponModel {
  const g = new THREE.Group();

  // Compact polymer receiver
  box(g, M.polymer, 0.048, 0.07, 0.24, 0, 0.02, -0.02);
  box(g, M.receiver, 0.05, 0.02, 0.2, 0, -0.022, -0.03);
  box(g, M.steel, 0.03, 0.01, 0.22, 0, 0.06, -0.03);
  const toothGeo = new THREE.BoxGeometry(0.032, 0.005, 0.01);
  for (let z = 0.06; z >= -0.12; z -= 0.02) {
    const t = new THREE.Mesh(toothGeo, M.receiver);
    t.position.set(0, 0.067, z);
    g.add(t);
  }

  // Suppressor
  tube(g, M.steel, 0.011, 0.011, 0.05, 0, 0.022, -0.16);
  tube(g, M.receiver, 0.021, 0.021, 0.16, 0, 0.022, -0.26, 16);
  for (const rz of [-0.2, -0.32]) {
    tube(g, M.steel, 0.0215, 0.0215, 0.008, 0, 0.022, rz, 16);
  }
  disc(g, M.bore, 0.008, 0, 0.022, -0.341);

  // Optic
  redDotSight(g, M, 0.073, -0.02, 0.85);

  // Grip, vertical foregrip, trigger
  box(g, M.polymer, 0.034, 0.1, 0.045, 0, -0.07, 0.065, 0.22);
  box(g, M.polymer, 0.026, 0.075, 0.028, 0, -0.06, -0.12);
  box(g, M.polymer, 0.012, 0.005, 0.05, 0, -0.04, 0.018);
  box(g, M.steel, 0.005, 0.016, 0.005, 0, -0.033, 0.022, 0.2);

  // Straight magazine
  const mag = new THREE.Group();
  mag.position.set(0, -0.06, -0.03);
  box(mag, M.receiver, 0.028, 0.15, 0.036, 0, -0.04, 0, 0.05);
  box(mag, M.polymer, 0.032, 0.01, 0.04, 0, -0.115, -0.004, 0.05);
  g.add(mag);

  // Retractable wire stock
  tube(g, M.steel, 0.006, 0.006, 0.17, -0.018, 0.005, 0.18, 8);
  tube(g, M.steel, 0.006, 0.006, 0.17, 0.018, 0.005, 0.18, 8);
  box(g, M.polymer, 0.052, 0.075, 0.018, 0, -0.005, 0.27);

  // Charging handle (animated)
  const action = box(g, M.steel, 0.034, 0.01, 0.022, 0, 0.058, 0.095);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.022, -0.35);
  g.add(muzzle);

  return {
    group: g,
    muzzle,
    hipPos: new THREE.Vector3(0.22, -0.2, -0.42),
    adsPos: new THREE.Vector3(0, -0.0985, -0.27),
    mag,
    magRestY: -0.06,
    action,
    actionRestZ: 0.095,
    actionTravel: 0.022,
    actionDuration: 0.05,
    flashScale: 0.55,
    kick: 0.6,
  };
}

function buildShotgun(M: WeaponMaterials): WeaponModel {
  const g = new THREE.Group();

  // Receiver with loading port
  box(g, M.receiver, 0.05, 0.066, 0.19, 0, 0.016, 0.0);
  box(g, M.bore, 0.051, 0.022, 0.07, 0, -0.008, -0.01);
  box(g, M.brass, 0.012, 0.012, 0.03, 0.02, -0.002, 0.0); // shell peeking from port

  // Barrel with vent rib + magazine tube
  tube(g, M.steel, 0.014, 0.015, 0.5, 0, 0.032, -0.34);
  box(g, M.steel, 0.008, 0.006, 0.48, 0, 0.049, -0.34);
  tube(g, M.steel, 0.012, 0.012, 0.4, 0, -0.004, -0.29);
  box(g, M.steel, 0.02, 0.03, 0.02, 0, 0.012, -0.5); // barrel clamp
  tube(g, M.receiver, 0.0155, 0.0155, 0.02, 0, 0.032, -0.585, 14);
  disc(g, M.bore, 0.011, 0, 0.032, -0.596);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 8), M.brass);
  bead.position.set(0, 0.057, -0.575);
  g.add(bead);

  // Pump foregrip (animated)
  const pump = new THREE.Group();
  pump.position.set(0, 0, -0.2);
  tube(pump, M.walnut, 0.024, 0.024, 0.15, 0, -0.002, 0, 16);
  for (const rz of [-0.05, -0.025, 0, 0.025, 0.05]) {
    tube(pump, M.receiver, 0.0248, 0.0248, 0.006, 0, -0.002, rz, 16);
  }
  g.add(pump);

  // Trigger group
  box(g, M.receiver, 0.014, 0.006, 0.07, 0, -0.04, 0.05);
  box(g, M.steel, 0.006, 0.022, 0.008, 0, -0.028, 0.055, 0.2);

  // Walnut stock & grip
  box(g, M.walnut, 0.04, 0.07, 0.1, 0, -0.025, 0.14, 0.35);
  box(g, M.walnut, 0.044, 0.1, 0.22, 0, -0.045, 0.27, 0.14);
  box(g, M.polymer, 0.046, 0.11, 0.02, 0, -0.062, 0.385, 0.14);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.032, -0.6);
  g.add(muzzle);

  return {
    group: g,
    muzzle,
    hipPos: new THREE.Vector3(0.24, -0.22, -0.42),
    adsPos: new THREE.Vector3(0, -0.057, -0.3),
    mag: null,
    magRestY: 0,
    action: pump,
    actionRestZ: -0.2,
    actionTravel: 0.075,
    actionDuration: 0.55,
    flashScale: 1.5,
    kick: 1.7,
  };
}

function buildSniper(M: WeaponMaterials): WeaponModel {
  const g = new THREE.Group();

  // Receiver & heavy fluted barrel
  box(g, M.receiver, 0.05, 0.06, 0.24, 0, 0.02, 0.0);
  tube(g, M.steel, 0.013, 0.017, 0.62, 0, 0.025, -0.43);
  for (const ry of [-1, 1]) {
    box(g, M.receiver, 0.003, 0.004, 0.4, ry * 0.0145, 0.025, -0.38);
  }
  // Muzzle brake
  box(g, M.receiver, 0.036, 0.03, 0.075, 0, 0.025, -0.775);
  for (const pz of [-0.755, -0.775, -0.795]) {
    box(g, M.bore, 0.037, 0.008, 0.008, 0, 0.025, pz);
  }
  disc(g, M.bore, 0.009, 0, 0.025, -0.8135);

  // Scope rings & mounts
  for (const rz of [-0.09, 0.06]) {
    box(g, M.receiver, 0.03, 0.05, 0.022, 0, 0.068, rz);
    tube(g, M.receiver, 0.025, 0.025, 0.02, 0, 0.1, rz, 16);
  }
  // Scope tube, objective bell, eyepiece, turrets
  tube(g, M.olive, 0.02, 0.02, 0.3, 0, 0.1, -0.02, 18);
  tube(g, M.olive, 0.034, 0.021, 0.09, 0, 0.1, -0.215, 20);
  tube(g, M.olive, 0.024, 0.027, 0.07, 0, 0.1, 0.16, 18);
  disc(g, M.scopeGlass, 0.031, 0, 0.1, -0.261);
  disc(g, M.scopeGlass, 0.022, 0, 0.1, 0.196, true);
  const turretTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.03, 14),
    M.receiver,
  );
  turretTop.position.set(0, 0.133, -0.02);
  g.add(turretTop);
  const turretSide = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.03, 14),
    M.receiver,
  );
  turretSide.rotation.z = Math.PI / 2;
  turretSide.position.set(0.033, 0.1, -0.02);
  g.add(turretSide);

  // Bolt handle (animated)
  const bolt = new THREE.Group();
  bolt.position.set(0, 0, 0.06);
  box(bolt, M.bolt, 0.024, 0.024, 0.08, 0, 0.032, -0.01);
  const arm = box(bolt, M.bolt, 0.05, 0.008, 0.008, 0.035, 0.03, 0.02);
  arm.rotation.z = -0.35;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), M.polymer);
  knob.position.set(0.062, 0.02, 0.02);
  bolt.add(knob);
  g.add(bolt);

  // Detachable box magazine
  const mag = new THREE.Group();
  mag.position.set(0, -0.03, -0.04);
  box(mag, M.receiver, 0.034, 0.06, 0.07, 0, 0, 0);
  box(mag, M.polymer, 0.038, 0.01, 0.075, 0, -0.033, 0);
  g.add(mag);

  // Olive chassis stock with cheek rest + folded bipod
  box(g, M.olive, 0.054, 0.05, 0.3, 0, -0.008, -0.2);
  box(g, M.olive, 0.036, 0.11, 0.05, 0, -0.065, 0.075, 0.3);
  box(g, M.olive, 0.05, 0.09, 0.3, 0, -0.015, 0.3);
  box(g, M.olive, 0.044, 0.03, 0.14, 0, 0.042, 0.27);
  box(g, M.polymer, 0.052, 0.1, 0.02, 0, -0.02, 0.455);
  box(g, M.receiver, 0.012, 0.006, 0.07, 0, -0.038, 0.035);
  box(g, M.steel, 0.006, 0.02, 0.006, 0, -0.03, 0.04, 0.2);
  for (const bx of [-0.012, 0.012]) {
    tube(g, M.receiver, 0.0045, 0.0045, 0.2, bx, -0.036, -0.4, 8);
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.025, -0.82);
  g.add(muzzle);

  return {
    group: g,
    muzzle,
    hipPos: new THREE.Vector3(0.24, -0.21, -0.46),
    adsPos: new THREE.Vector3(0, -0.1, -0.22),
    mag,
    magRestY: -0.03,
    action: bolt,
    actionRestZ: 0.06,
    actionTravel: 0.07,
    actionDuration: 0.9,
    flashScale: 1.45,
    kick: 1.9,
  };
}

const BUILDERS: Record<WeaponId, (M: WeaponMaterials) => WeaponModel> = {
  carbine: buildCarbine,
  pistol: buildPistol,
  smg: buildSmg,
  shotgun: buildShotgun,
  sniper: buildSniper,
};

// --- First-person weapon view --------------------------------------------------

export class WeaponView {
  public readonly group = new THREE.Group();
  public adsBlend = 0;
  public sprintBlend = 0;

  private readonly models: Record<WeaponId, WeaponModel>;
  private readonly materials: WeaponMaterials;
  private readonly muzzleFlashGroup = new THREE.Group();
  private readonly muzzleLight: THREE.PointLight;
  private current: WeaponModel;
  private currentId: WeaponId = 'carbine';

  private recoil = 0;
  private flashTimer = 0;
  private actionTimer = -1;
  private drawTimer = 0;
  private bobPhase = 0;
  private swayX = 0;
  private swayY = 0;

  constructor() {
    this.materials = {
      receiver: new THREE.MeshStandardMaterial({ color: 0x242629, roughness: 0.42, metalness: 0.78 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x35393f, roughness: 0.36, metalness: 0.88 }),
      polymer: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.84, metalness: 0.08 }),
      fde: new THREE.MeshStandardMaterial({ color: 0x4a4237, roughness: 0.78, metalness: 0.12 }),
      olive: new THREE.MeshStandardMaterial({ color: 0x4b5233, roughness: 0.72, metalness: 0.14 }),
      bolt: new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.24, metalness: 0.92 }),
      walnut: new THREE.MeshStandardMaterial({ color: 0x5e3b22, roughness: 0.62, metalness: 0.04 }),
      bore: new THREE.MeshBasicMaterial({ color: 0x050506 }),
      lens: new THREE.MeshStandardMaterial({
        color: 0x203540,
        transparent: true,
        opacity: 0.28,
        roughness: 0.08,
        metalness: 0.2,
      }),
      scopeGlass: new THREE.MeshStandardMaterial({
        color: 0x1d3c52,
        emissive: 0x0b1a26,
        roughness: 0.05,
        metalness: 0.6,
      }),
      brass: new THREE.MeshStandardMaterial({ color: 0xb08d3e, roughness: 0.32, metalness: 0.85 }),
      reticle: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    };

    this.models = {} as Record<WeaponId, WeaponModel>;
    for (const id of Object.keys(BUILDERS) as WeaponId[]) {
      const model = BUILDERS[id](this.materials);
      model.group.visible = false;
      this.group.add(model.group);
      this.models[id] = model;
    }

    // Shared muzzle flash (re-parented to the active weapon's muzzle)
    const flashOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff9a2e,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff5cf,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.muzzleFlashGroup.add(
      new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), flashCoreMat),
    );
    const finGeo = new THREE.ConeGeometry(0.038, 0.22, 4);
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(finGeo, flashOuterMat);
      fin.rotation.z = (i * Math.PI) / 3;
      this.muzzleFlashGroup.add(fin);
    }
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.28, 5), flashOuterMat);
    spike.rotation.x = -Math.PI / 2;
    spike.position.z = -0.12;
    this.muzzleFlashGroup.add(spike);
    this.muzzleFlashGroup.visible = false;

    this.muzzleLight = new THREE.PointLight(0xffa442, 0, 7.5, 2);
    this.muzzleLight.position.set(0, 0.015, -0.03);

    this.current = this.models.carbine;
    this.setWeapon('carbine', true);
  }

  public setWeapon(id: WeaponId, instant = false): void {
    this.current.group.visible = false;
    this.currentId = id;
    this.current = this.models[id];
    this.current.group.visible = true;
    this.current.muzzle.add(this.muzzleFlashGroup);
    this.current.muzzle.add(this.muzzleLight);
    if (this.current.mag) this.current.mag.position.y = this.current.magRestY;
    if (this.current.action) this.current.action.position.z = this.current.actionRestZ;
    this.recoil = 0;
    this.actionTimer = -1;
    this.drawTimer = instant ? 0 : 0.32;
    this.group.position.copy(this.current.hipPos);
  }

  public triggerFire(): void {
    this.recoil = 1.0;
    this.flashTimer = 0.065;
    this.actionTimer = 0;
    this.muzzleFlashGroup.visible = true;
    this.muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
    const s = (0.85 + Math.random() * 0.3) * this.current.flashScale;
    this.muzzleFlashGroup.scale.set(s, s, s);
    this.muzzleLight.intensity = 7.5 * this.current.flashScale;
  }

  public addLookSway(dx: number, dy: number): void {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00018, -0.025, 0.025);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00018, -0.02, 0.02);
  }

  public getMuzzleWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    return this.current.muzzle.getWorldPosition(target);
  }

  public update(
    dt: number,
    moveSpeedRatio: number,
    isReloading: boolean,
    reloadProgress: number,
    ammoRatio: number,
  ): void {
    const model = this.current;
    const stats = WEAPONS[this.currentId];

    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 15, dt);
    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 10, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 10, dt);
    this.drawTimer = Math.max(0, this.drawTimer - dt);

    // Slide / bolt / pump cycling animation
    if (model.action) {
      let offset = 0;
      if (this.actionTimer >= 0) {
        this.actionTimer += dt;
        const t = this.actionTimer / model.actionDuration;
        if (t >= 1) {
          this.actionTimer = -1;
        } else {
          // Pump & bolt actions wait a moment after the shot before cycling
          const delayed = model.actionDuration > 0.3 ? Math.max(0, (t - 0.25) / 0.75) : t;
          offset = Math.sin(delayed * Math.PI) * model.actionTravel;
        }
      }
      model.action.position.z = model.actionRestZ + offset;
    }

    // Muzzle flash fade
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      const ratio = Math.max(0, this.flashTimer / 0.065);
      this.muzzleLight.intensity = ratio * 7.5 * model.flashScale;
      if (this.flashTimer <= 0) {
        this.muzzleFlashGroup.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Walk bob
    this.bobPhase += dt * (moveSpeedRatio > 0.05 ? 8.5 + moveSpeedRatio * 3.0 : 1.4);
    const bobAmp = (0.003 + moveSpeedRatio * 0.011) * (1 - 0.85 * this.adsBlend);
    const bobX = Math.cos(this.bobPhase) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp * 1.1;

    // Reload tilt + magazine drop & re-insert
    let reloadRotX = 0;
    let reloadRotZ = 0;
    let reloadDropY = 0;
    if (isReloading) {
      const bell = Math.sin(reloadProgress * Math.PI);
      reloadRotX = -0.34 * bell;
      reloadRotZ = 0.42 * bell;
      reloadDropY = -0.055 * bell;
      if (model.mag) {
        model.mag.position.y =
          model.magRestY - 0.16 * Math.sin(Math.min(1, reloadProgress * 1.3) * Math.PI);
      }
      // Shotgun: rhythmic shell-loading roll instead of a magazine swap
      if (!model.mag) {
        reloadRotZ += Math.sin(reloadProgress * Math.PI * stats.magSize) * 0.05;
      }
    } else if (model.mag) {
      model.mag.position.y = model.magRestY;
    }

    this.materials.reticle.color.setHex(
      isReloading || ammoRatio === 0 ? 0xff9933 : 0xff2b2b,
    );

    // Hide the gun model when looking through a full scope
    model.group.visible = !(stats.scoped && this.adsBlend > 0.85);

    // Weapon draw (raise from below after switching)
    const draw = this.drawTimer / 0.32;
    const drawDrop = -0.22 * draw * draw;
    const drawRot = -0.6 * draw * draw;

    const ads = this.adsBlend;
    const sprint = this.sprintBlend * (1 - ads);
    const px = THREE.MathUtils.lerp(model.hipPos.x, model.adsPos.x, ads);
    const py = THREE.MathUtils.lerp(model.hipPos.y, model.adsPos.y, ads);
    const pz = THREE.MathUtils.lerp(model.hipPos.z, model.adsPos.z, ads);
    const kick = model.kick * (1 - 0.5 * ads);
    this.group.position.set(
      px + bobX + this.swayX * (1 - 0.8 * ads) - 0.05 * sprint,
      py - bobY + this.swayY * (1 - 0.8 * ads) + reloadDropY + drawDrop +
        this.recoil * 0.016 * kick - 0.035 * sprint,
      pz + this.recoil * 0.075 * kick,
    );
    this.group.rotation.set(
      this.recoil * 0.13 * kick + reloadRotX + drawRot - 0.22 * sprint,
      this.swayX * 1.6 + 0.55 * sprint,
      reloadRotZ - this.swayX * 0.9 + 0.12 * sprint,
    );
  }
}

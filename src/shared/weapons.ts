export type WeaponId = 'carbine' | 'pistol' | 'smg' | 'shotgun' | 'sniper';

export interface WeaponStats {
  id: WeaponId;
  name: string;
  slot: number;
  /** Whether holding the trigger keeps firing. */
  automatic: boolean;
  /** Label for the action type, shown in the HUD. */
  actionLabel: string;
  /** Seconds between shots. */
  fireInterval: number;
  magSize: number;
  reloadTime: number;
  bodyDamage: number;
  headDamage: number;
  /** Projectiles per trigger pull (shotgun pellets). */
  pellets: number;
  /** Extra cone spread applied to each pellet (radians-ish). */
  pelletSpread: number;
  /** Base hip spread when standing still. */
  baseSpread: number;
  /** Extra spread at full movement speed. */
  moveSpread: number;
  /** Multiplier applied to spread while aiming down sights. */
  adsSpreadMul: number;
  range: number;
  /** FOV multiplier at full ADS (lower = more zoom). */
  adsFov: number;
  /** Shows a full-screen scope overlay while aiming. */
  scoped: boolean;
  recoilPitch: number;
  recoilYaw: number;
  /** Movement speed multiplier while holding this weapon. */
  moveMul: number;
  /** Visual length scale for remote player avatars. */
  avatarLength: number;
}

export const WEAPONS: Record<WeaponId, WeaponStats> = {
  carbine: {
    id: 'carbine',
    name: 'M4 Carbine',
    slot: 1,
    automatic: true,
    actionLabel: 'Auto',
    fireInterval: 0.12,
    magSize: 30,
    reloadTime: 2.0,
    bodyDamage: 22,
    headDamage: 48,
    pellets: 1,
    pelletSpread: 0,
    baseSpread: 0.0035,
    moveSpread: 0.014,
    adsSpreadMul: 0.3,
    range: 95,
    adsFov: 0.62,
    scoped: false,
    recoilPitch: 0.011,
    recoilYaw: 0.007,
    moveMul: 1,
    avatarLength: 1,
  },
  pistol: {
    id: 'pistol',
    name: 'G17 Pistol',
    slot: 2,
    automatic: false,
    actionLabel: 'Semi',
    fireInterval: 0.2,
    magSize: 15,
    reloadTime: 1.25,
    bodyDamage: 26,
    headDamage: 55,
    pellets: 1,
    pelletSpread: 0,
    baseSpread: 0.003,
    moveSpread: 0.008,
    adsSpreadMul: 0.45,
    range: 70,
    adsFov: 0.82,
    scoped: false,
    recoilPitch: 0.018,
    recoilYaw: 0.01,
    moveMul: 1.08,
    avatarLength: 0.45,
  },
  smg: {
    id: 'smg',
    name: 'MP7 SMG',
    slot: 3,
    automatic: true,
    actionLabel: 'Auto',
    fireInterval: 0.07,
    magSize: 40,
    reloadTime: 1.8,
    bodyDamage: 15,
    headDamage: 30,
    pellets: 1,
    pelletSpread: 0,
    baseSpread: 0.006,
    moveSpread: 0.009,
    adsSpreadMul: 0.45,
    range: 60,
    adsFov: 0.72,
    scoped: false,
    recoilPitch: 0.008,
    recoilYaw: 0.009,
    moveMul: 1.05,
    avatarLength: 0.7,
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 Shotgun',
    slot: 4,
    automatic: false,
    actionLabel: 'Pump',
    fireInterval: 0.85,
    magSize: 6,
    reloadTime: 2.5,
    bodyDamage: 13,
    headDamage: 20,
    pellets: 8,
    pelletSpread: 0.055,
    baseSpread: 0.004,
    moveSpread: 0.01,
    adsSpreadMul: 0.75,
    range: 32,
    adsFov: 0.8,
    scoped: false,
    recoilPitch: 0.045,
    recoilYaw: 0.015,
    moveMul: 0.95,
    avatarLength: 1.1,
  },
  sniper: {
    id: 'sniper',
    name: 'AWM Sniper',
    slot: 5,
    automatic: false,
    actionLabel: 'Bolt',
    fireInterval: 1.35,
    magSize: 5,
    reloadTime: 2.9,
    bodyDamage: 85,
    headDamage: 200,
    pellets: 1,
    pelletSpread: 0,
    baseSpread: 0.04,
    moveSpread: 0.05,
    adsSpreadMul: 0.012,
    range: 160,
    adsFov: 0.28,
    scoped: true,
    recoilPitch: 0.06,
    recoilYaw: 0.012,
    moveMul: 0.85,
    avatarLength: 1.45,
  },
};

export const WEAPON_ORDER: WeaponId[] = [
  'carbine',
  'pistol',
  'smg',
  'shotgun',
  'sniper',
];

export function isWeaponId(value: unknown): value is WeaponId {
  return typeof value === 'string' && value in WEAPONS;
}

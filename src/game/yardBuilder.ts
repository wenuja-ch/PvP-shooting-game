import * as THREE from 'three';
import {
  ARENA_HALF_SIZE,
  buildSharedYardCollisionData,
  CAR_PLACEMENTS,
  DRUM_PLACEMENTS,
  TRUCK_PLACEMENTS,
  TYRE_PLACEMENTS,
} from '../shared/yardLayout';
import type { SpawnPoint, YardCollider } from './types';

export interface BuiltYard {
  root: THREE.Group;
  obstacleMeshes: THREE.Object3D[];
  colliders: YardCollider[];
  spawnPoints: SpawnPoint[];
  arenaHalfSize: number;
  sunDirection: THREE.Vector3;
}

interface MaterialPalette {
  rustDark: THREE.MeshStandardMaterial;
  rustMid: THREE.MeshStandardMaterial;
  rustBright: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glassDark: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  woodCrate: THREE.MeshStandardMaterial;
  fencePost: THREE.MeshStandardMaterial;
  fenceWire: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  carPaints: THREE.MeshStandardMaterial[];
  drumPaints: THREE.MeshStandardMaterial[];
}

function createMaterials(): MaterialPalette {
  return {
    rustDark: new THREE.MeshStandardMaterial({
      color: 0x4b2b20,
      roughness: 0.92,
      metalness: 0.22,
    }),
    rustMid: new THREE.MeshStandardMaterial({
      color: 0x7c3e26,
      roughness: 0.88,
      metalness: 0.28,
    }),
    rustBright: new THREE.MeshStandardMaterial({
      color: 0x9e4f28,
      roughness: 0.84,
      metalness: 0.25,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0x52565c,
      roughness: 0.52,
      metalness: 0.78,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0x9fa6ad,
      roughness: 0.28,
      metalness: 0.88,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x1c1b1d,
      roughness: 0.94,
      metalness: 0.04,
    }),
    glassDark: new THREE.MeshStandardMaterial({
      color: 0x1e252c,
      roughness: 0.16,
      metalness: 0.6,
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xdad0b8,
      roughness: 0.25,
      metalness: 0.2,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0x7c2119,
      roughness: 0.32,
      metalness: 0.15,
    }),
    woodCrate: new THREE.MeshStandardMaterial({
      color: 0x6f5339,
      roughness: 0.9,
      metalness: 0.02,
    }),
    fencePost: new THREE.MeshStandardMaterial({
      color: 0x4a4542,
      roughness: 0.72,
      metalness: 0.62,
    }),
    fenceWire: new THREE.MeshStandardMaterial({
      color: 0x68605a,
      roughness: 0.65,
      metalness: 0.7,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xffb866,
      emissive: 0xff8d2e,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.05,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      color: 0x170d0a,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    carPaints: [
      new THREE.MeshStandardMaterial({
        color: 0x4b6b6c, // Faded turquoise
        roughness: 0.64,
        metalness: 0.34,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x8e3b2e, // Sun-baked crimson rust
        roughness: 0.72,
        metalness: 0.28,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xa4793c, // Weathered ochre yellow
        roughness: 0.68,
        metalness: 0.26,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x4b596e, // Dusty slate blue
        roughness: 0.62,
        metalness: 0.38,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x5c6345, // Faded olive drab
        roughness: 0.75,
        metalness: 0.22,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x7a4d42, // Oxidized brown-red
        roughness: 0.78,
        metalness: 0.26,
      }),
    ],
    drumPaints: [
      new THREE.MeshStandardMaterial({
        color: 0x9b3626, // Weathered hazard red
        roughness: 0.56,
        metalness: 0.45,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x35586c, // Industrial blue
        roughness: 0.54,
        metalness: 0.48,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xb07c2d, // Faded yellow
        roughness: 0.58,
        metalness: 0.4,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x49533e, // Military green
        roughness: 0.62,
        metalness: 0.38,
      }),
    ],
  };
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function buildSunsetSky(root: THREE.Group): THREE.Vector3 {
  // Vertex-colored sky dome transitioning from twilight indigo to golden sunset horizon
  const skyGeo = new THREE.SphereGeometry(210, 32, 20);
  const posAttr = skyGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const zenithColor = new THREE.Color(0x1f1d38);
  const midHighColor = new THREE.Color(0x5b3452);
  const midLowColor = new THREE.Color(0xc85a3a);
  const horizonColor = new THREE.Color(0xf49d4c);
  const belowColor = new THREE.Color(0x47281e);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = THREE.MathUtils.clamp(y / 210, -1, 1);

    if (t < 0) {
      tmpColor.lerpColors(horizonColor, belowColor, Math.min(1, -t * 5));
    } else if (t < 0.14) {
      tmpColor.lerpColors(horizonColor, midLowColor, t / 0.14);
    } else if (t < 0.38) {
      tmpColor.lerpColors(midLowColor, midHighColor, (t - 0.14) / 0.24);
    } else {
      tmpColor.lerpColors(midHighColor, zenithColor, (t - 0.38) / 0.62);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const skyMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  root.add(skyDome);

  // Low sunset sun disc + warm solar glow halo
  const sunDirection = new THREE.Vector3(-0.68, 0.24, -0.69).normalize();
  const sunPos = sunDirection.clone().multiplyScalar(175);

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(12, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0, fog: false }),
  );
  sunDisc.position.copy(sunPos);
  root.add(sunDisc);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(22, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0xff8b3d,
      transparent: true,
      opacity: 0.28,
      fog: false,
      depthWrite: false,
    }),
  );
  sunHalo.position.copy(sunPos);
  root.add(sunHalo);

  // High stylized sunset clouds (simple flattened geometric puffs catching sunset light)
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xd9754c,
    transparent: true,
    opacity: 0.55,
    fog: false,
  });
  const cloudBrightMat = new THREE.MeshBasicMaterial({
    color: 0xf7b06b,
    transparent: true,
    opacity: 0.45,
    fog: false,
  });

  const cloudSeeds: Array<[number, number, number, number, number]> = [
    [-75, 42, -95, 22, 3.2],
    [-25, 48, -110, 28, 3.8],
    [40, 44, -90, 20, 2.8],
    [-105, 36, -35, 24, 3.0],
    [85, 52, -30, 26, 3.5],
    [35, 55, 85, 24, 3.2],
    [-65, 50, 75, 22, 3.0],
  ];

  cloudSeeds.forEach(([cx, cy, cz, scaleX, scaleY], idx) => {
    const cloudGroup = new THREE.Group();
    cloudGroup.position.set(cx, cy, cz);
    const mat = idx < 4 ? cloudBrightMat : cloudMat;

    const main = new THREE.Mesh(new THREE.BoxGeometry(scaleX, scaleY, scaleX * 0.45), mat);
    cloudGroup.add(main);

    const puffA = new THREE.Mesh(
      new THREE.BoxGeometry(scaleX * 0.55, scaleY * 0.85, scaleX * 0.35),
      mat,
    );
    puffA.position.set(scaleX * 0.32, scaleY * 0.45, scaleX * 0.05);
    cloudGroup.add(puffA);

    const puffB = new THREE.Mesh(
      new THREE.BoxGeometry(scaleX * 0.45, scaleY * 0.7, scaleX * 0.3),
      mat,
    );
    puffB.position.set(-scaleX * 0.35, scaleY * 0.3, -scaleX * 0.06);
    cloudGroup.add(puffB);

    root.add(cloudGroup);
  });

  return sunDirection;
}

function createGravelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#765540';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle dirt patches
    for (let i = 0; i < 90; i++) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 512;
      const r = 18 + (i % 34);
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(92, 62, 44, 0.22)' : 'rgba(138, 100, 74, 0.18)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine gravel & pebbles
    for (let i = 0; i < 1800; i++) {
      const x = (i * 97 + (i % 13) * 19) % 512;
      const y = (i * 193 + (i % 7) * 29) % 512;
      const size = 1 + (i % 3);
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(56, 38, 28, 0.45)'
          : i % 3 === 1
            ? 'rgba(165, 128, 98, 0.35)'
            : 'rgba(110, 78, 56, 0.4)';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

function createConcretePadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5c5049';
    ctx.fillRect(0, 0, 512, 512);

    // Concrete slab grid seams
    ctx.strokeStyle = 'rgba(38, 30, 26, 0.55)';
    ctx.lineWidth = 3;
    for (const pos of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(512, pos);
      ctx.stroke();
    }

    // Cracks & weathering speckles
    for (let i = 0; i < 900; i++) {
      const x = (i * 83) % 512;
      const y = (i * 151) % 512;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(34, 28, 25, 0.25)' : 'rgba(130, 118, 108, 0.2)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Faded yellow hazard border stripes
    ctx.strokeStyle = 'rgba(218, 162, 56, 0.55)';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 484);

    // Center helipad / yard zone circle
    ctx.strokeStyle = 'rgba(218, 162, 56, 0.32)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 110, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTerrainAndBackdrop(root: THREE.Group, arenaHalfSize: number): void {
  // Extended desert/scrubland ground so the yard blends smoothly into the sunset horizon
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 360),
    new THREE.MeshStandardMaterial({
      color: 0x624332,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.02;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Main compacted gravel & dirt yard surface with procedural gravel texture
  const yardSize = arenaHalfSize * 2 + 4;
  const gravelTex = createGravelTexture();
  const yardFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(yardSize, yardSize),
    new THREE.MeshStandardMaterial({
      map: gravelTex,
      roughness: 0.94,
      metalness: 0.03,
    }),
  );
  yardFloor.rotation.x = -Math.PI / 2;
  yardFloor.position.y = 0;
  yardFloor.receiveShadow = true;
  root.add(yardFloor);

  // Dusty gravel lanes & oil-stained concrete pads (elevated +0.02 with polygonOffset to avoid Z-fighting)
  const padTex = createConcretePadTexture();
  const padMat = new THREE.MeshStandardMaterial({
    map: padTex,
    roughness: 0.9,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const centralPad = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), padMat);
  centralPad.rotation.x = -Math.PI / 2;
  centralPad.position.set(0, 0.02, 0);
  centralPad.receiveShadow = true;
  root.add(centralPad);

  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x583c2c,
    roughness: 0.95,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const trackPositions: Array<[number, number, number, number, number]> = [
    [0, -13, 3.8, 16, 0.12],
    [0, 14, 3.6, 15, -0.08],
    [-11, 1, 15, 3.2, 0.25],
    [12, -2, 14, 3.2, -0.18],
  ];
  for (const [x, z, w, d, rot] of trackPositions) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), trackMat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = rot;
    strip.position.set(x, 0.022, z);
    strip.receiveShadow = true;
    root.add(strip);
  }

  // Subtle oil spill patches
  const oilMat = new THREE.MeshStandardMaterial({
    color: 0x261d1c,
    roughness: 0.35,
    metalness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const oilSpots: Array<[number, number, number]> = [
    [-6.5, -7.5, 1.4],
    [8.2, 5.4, 1.1],
    [-11.5, 9.2, 1.6],
    [13.0, -10.5, 1.3],
    [3.0, -15.0, 1.2],
  ];
  for (const [ox, oz, r] of oilSpots) {
    const spot = new THREE.Mesh(new THREE.CircleGeometry(r, 12), oilMat);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(ox, 0.025, oz);
    spot.receiveShadow = true;
    root.add(spot);
  }

  // Distant desert mesas / hills encircling the yard outside the fence
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x472e28,
    roughness: 0.96,
    metalness: 0.02,
  });
  const ridgeData: Array<[number, number, number, number, number]> = [
    [-75, -88, 42, 16, 26],
    [-15, -105, 58, 22, 30],
    [62, -92, 46, 18, 28],
    [98, -25, 34, 14, 48],
    [92, 55, 38, 17, 42],
    [18, 102, 60, 15, 28],
    [-68, 86, 48, 19, 32],
    [-98, 12, 32, 16, 52],
  ];
  for (const [rx, rz, rw, rh, rd] of ridgeData) {
    const hill = new THREE.Mesh(
      new THREE.CylinderGeometry(rw * 0.42, rw * 0.65, rh, 7),
      ridgeMat,
    );
    hill.position.set(rx, rh * 0.42, rz);
    hill.scale.set(1, 1, rd / rw);
    hill.rotation.y = (rx + rz) * 0.03;
    root.add(hill);
  }

  // Old rusted corrugated scrap-office shed just outside the north-west fence for atmosphere
  const shed = new THREE.Group();
  shed.position.set(-29, 0, -18);
  shed.rotation.y = 0.25;
  const shedWallMat = new THREE.MeshStandardMaterial({
    color: 0x62453b,
    roughness: 0.85,
    metalness: 0.35,
  });
  const shedRoofMat = new THREE.MeshStandardMaterial({
    color: 0x4b2f26,
    roughness: 0.88,
    metalness: 0.4,
  });
  const shedBody = new THREE.Mesh(new THREE.BoxGeometry(7.5, 3.6, 5.2), shedWallMat);
  shedBody.position.y = 1.8;
  shed.add(shedBody);

  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.28, 5.8), shedRoofMat);
  shedRoof.position.y = 3.72;
  shedRoof.rotation.x = 0.08;
  shed.add(shedRoof);

  const shedDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.3, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x352a26, roughness: 0.8 }),
  );
  shedDoor.position.set(1.5, 1.15, 2.62);
  shed.add(shedDoor);

  enableShadows(shed, true, true);
  root.add(shed);
}

function buildPerimeterFence(
  root: THREE.Group,
  arenaHalfSize: number,
  palette: MaterialPalette,
  obstacleMeshes: THREE.Object3D[],
): void {
  const fenceGroup = new THREE.Group();
  const half = arenaHalfSize;
  const fenceHeight = 2.85;
  const postSpacing = 4.0;
  const wireSpacing = 0.65;

  const postTransforms: THREE.Matrix4[] = [];
  const wireTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  // Four sides of the perimeter fence
  const sides: Array<{
    startX: number;
    startZ: number;
    dx: number;
    dz: number;
    rotY: number;
  }> = [
    { startX: -half, startZ: -half, dx: 1, dz: 0, rotY: 0 }, // North
    { startX: half, startZ: -half, dx: 0, dz: 1, rotY: Math.PI / 2 }, // East
    { startX: half, startZ: half, dx: -1, dz: 0, rotY: Math.PI }, // South
    { startX: -half, startZ: half, dx: 0, dz: -1, rotY: -Math.PI / 2 }, // West
  ];

  const sideLength = half * 2;
  const postCountPerSide = Math.floor(sideLength / postSpacing);

  for (const side of sides) {
    // Horizontal top, middle, and bottom rails along entire side
    const midX = side.startX + side.dx * half;
    const midZ = side.startZ + side.dz * half;

    for (const railY of [0.22, 1.45, fenceHeight - 0.18, fenceHeight + 0.25]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(sideLength, 0.08, 0.08),
        railY > fenceHeight ? palette.fenceWire : palette.fencePost,
      );
      rail.position.set(midX, railY, midZ);
      rail.rotation.y = side.rotY;
      rail.castShadow = true;
      rail.receiveShadow = true;
      fenceGroup.add(rail);
    }

    // Solid low concrete curb base along fence perimeter
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(sideLength, 0.28, 0.26),
      palette.rustDark,
    );
    curb.position.set(midX, 0.14, midZ);
    curb.rotation.y = side.rotY;
    curb.receiveShadow = true;
    fenceGroup.add(curb);

    // Posts along side
    for (let i = 0; i < postCountPerSide; i++) {
      const dist = i * postSpacing;
      dummy.position.set(
        side.startX + side.dx * dist,
        fenceHeight * 0.5,
        side.startZ + side.dz * dist,
      );
      dummy.rotation.set(0, side.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postTransforms.push(dummy.matrix.clone());

      // Angled security overhang bracket at top of each post
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.55, 0.07),
        palette.fencePost,
      );
      arm.position.set(
        side.startX + side.dx * dist,
        fenceHeight + 0.15,
        side.startZ + side.dz * dist,
      );
      arm.rotation.y = side.rotY;
      arm.rotation.x = 0.42;
      fenceGroup.add(arm);
    }

    // Vertical chain-link rods (pure simple shapes, instanced for speed)
    const wireCount = Math.floor(sideLength / wireSpacing);
    for (let w = 1; w < wireCount; w++) {
      const dist = w * wireSpacing;
      dummy.position.set(
        side.startX + side.dx * dist,
        fenceHeight * 0.5,
        side.startZ + side.dz * dist,
      );
      dummy.rotation.set(0, side.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wireTransforms.push(dummy.matrix.clone());
    }
  }

  const postInstanced = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.065, 0.075, fenceHeight, 8),
    palette.fencePost,
    postTransforms.length,
  );
  postTransforms.forEach((m, i) => postInstanced.setMatrixAt(i, m));
  postInstanced.castShadow = true;
  postInstanced.receiveShadow = true;
  postInstanced.computeBoundingSphere();
  fenceGroup.add(postInstanced);

  const wireInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.025, fenceHeight - 0.35, 0.025),
    palette.fenceWire,
    wireTransforms.length,
  );
  wireTransforms.forEach((m, i) => wireInstanced.setMatrixAt(i, m));
  wireInstanced.computeBoundingSphere();
  fenceGroup.add(wireInstanced);

  // Four corner industrial sunset floodlight poles
  const corners: Array<[number, number, number]> = [
    [-half + 0.6, -half + 0.6, Math.PI * 0.25],
    [half - 0.6, -half + 0.6, -Math.PI * 0.25],
    [half - 0.6, half - 0.6, -Math.PI * 0.75],
    [-half + 0.6, half - 0.6, Math.PI * 0.75],
  ];
  for (const [cx, cz, yaw] of corners) {
    const pole = new THREE.Group();
    pole.position.set(cx, 0, cz);
    pole.rotation.y = yaw;

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.14, 8.2, 8),
      palette.fencePost,
    );
    mast.position.y = 4.1;
    pole.add(mast);

    const crossbar = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.12, 0.12),
      palette.rustDark,
    );
    crossbar.position.set(0, 8.0, 0.2);
    pole.add(crossbar);

    for (const lx of [-0.45, 0.45]) {
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.26, 0.34),
        palette.steel,
      );
      housing.position.set(lx, 7.85, 0.34);
      housing.rotation.x = 0.35;
      pole.add(housing);

      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.16, 0.05),
        palette.lampGlow,
      );
      bulb.position.set(lx, 7.78, 0.51);
      bulb.rotation.x = 0.35;
      pole.add(bulb);
    }

    enableShadows(pole, true, false);
    fenceGroup.add(pole);
  }

  // Invisible shot-blocking planes just behind the fence so blaster tracers terminate at the perimeter
  const wallHitMat = new THREE.MeshBasicMaterial({ visible: false });
  for (const side of sides) {
    const midX = side.startX + side.dx * half;
    const midZ = side.startZ + side.dz * half;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(sideLength, fenceHeight + 0.5, 0.2),
      wallHitMat,
    );
    wall.position.set(midX, (fenceHeight + 0.5) * 0.5, midZ);
    wall.rotation.y = side.rotY;
    fenceGroup.add(wall);
    obstacleMeshes.push(wall);
  }

  root.add(fenceGroup);
}

function buildRustyCar(
  paintMat: THREE.MeshStandardMaterial,
  palette: MaterialPalette,
  missingFrontWheel: boolean,
): THREE.Group {
  const car = new THREE.Group();

  // Contact shadow grounding plane
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 4.75),
    palette.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  car.add(shadow);

  // Body container (slightly tilted if missing a wheel for authentic scrapyard character)
  const body = new THREE.Group();
  if (missingFrontWheel) {
    body.rotation.z = -0.07;
    body.rotation.x = 0.04;
    body.position.y = -0.08;
  }
  car.add(body);

  // 1. Primary lower hull
  const lowerHull = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.62, 4.25),
    paintMat,
  );
  lowerHull.position.set(0, 0.66, 0);
  body.add(lowerHull);

  // 2. Underbody rusted frame
  const underFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 0.2, 3.8),
    palette.rustDark,
  );
  underFrame.position.set(0, 0.34, 0);
  body.add(underFrame);

  // 3. Cabin roof structure
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.64, 2.02),
    paintMat,
  );
  cabin.position.set(0, 1.24, -0.15);
  body.add(cabin);

  // 4. Rusted roof & hood patches for weathered look
  const rustHood = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.04, 0.92),
    palette.rustMid,
  );
  rustHood.position.set(0.18, 0.98, 1.38);
  body.add(rustHood);

  const rustRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.04, 1.25),
    palette.rustBright,
  );
  rustRoof.position.set(-0.06, 1.57, -0.2);
  body.add(rustRoof);

  // 5. Windshield & rear glass
  const frontGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.48, 0.08),
    palette.glassDark,
  );
  frontGlass.position.set(0, 1.22, 0.85);
  frontGlass.rotation.x = -0.22;
  body.add(frontGlass);

  const rearGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.44, 0.44, 0.08),
    palette.glassDark,
  );
  rearGlass.position.set(0, 1.22, -1.15);
  rearGlass.rotation.x = 0.24;
  body.add(rearGlass);

  // Side windows
  const sideGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.42, 1.55),
    palette.glassDark,
  );
  sideGlass.position.set(0, 1.24, -0.15);
  body.add(sideGlass);

  // 6. Chrome / rusted front & rear bumpers + grille
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(2.02, 0.2, 0.2),
    palette.chrome,
  );
  frontBumper.position.set(0, 0.46, 2.18);
  body.add(frontBumper);

  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.2, 0.2),
    palette.rustDark,
  );
  rearBumper.position.set(0, 0.46, -2.18);
  body.add(rearBumper);

  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.24, 0.06),
    palette.rustDark,
  );
  grille.position.set(0, 0.68, 2.13);
  body.add(grille);

  // 7. Headlights & taillights
  for (const side of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10),
      palette.headlight,
    );
    hl.rotation.x = Math.PI / 2;
    hl.position.set(side, 0.72, 2.14);
    body.add(hl);

    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.06),
      palette.taillight,
    );
    tl.position.set(side, 0.72, -2.14);
    body.add(tl);
  }

  // 8. Wheels (3 or 4 wheels + rims)
  const wheelPositions: Array<[number, number, boolean]> = [
    [-0.95, 1.28, !missingFrontWheel],
    [0.95, 1.28, true],
    [-0.95, -1.28, true],
    [0.95, -1.28, true],
  ];

  for (const [wx, wz, hasWheel] of wheelPositions) {
    if (!hasWheel) {
      // Cinder block propping up missing wheel
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.28, 0.44),
        palette.steel,
      );
      block.position.set(wx * 0.75, 0.14, wz);
      car.add(block);
      continue;
    }

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, 0.36, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14),
      palette.rubber,
    );
    tire.rotation.z = Math.PI / 2;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10),
      palette.steel,
    );
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(rim);

    car.add(wheelGroup);
  }

  enableShadows(car, true, true);
  return car;
}

function buildBrokenTruck(
  cabPaint: THREE.MeshStandardMaterial,
  palette: MaterialPalette,
  hasBoxCargo: boolean,
): THREE.Group {
  const truck = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 7.6),
    palette.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  truck.add(shadow);

  // 1. Heavy steel chassis rails
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.34, 6.7),
    palette.rustDark,
  );
  chassis.position.set(0, 0.68, 0);
  truck.add(chassis);

  // 2. Cab main compartment
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(2.26, 1.56, 1.95),
    cabPaint,
  );
  cab.position.set(0, 1.62, 1.95);
  truck.add(cab);

  // 3. Engine nose / hood
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.94, 1.15),
    cabPaint,
  );
  hood.position.set(0, 1.3, 3.35);
  truck.add(hood);

  // Rust streaks across cab & hood
  const hoodRust = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.05, 0.85),
    palette.rustBright,
  );
  hoodRust.position.set(-0.18, 1.79, 3.32);
  truck.add(hoodRust);

  // 4. Windshield & side windows
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 0.64, 0.08),
    palette.glassDark,
  );
  windshield.position.set(0, 1.92, 2.94);
  truck.add(windshield);

  const cabSideGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.58, 1.15),
    palette.glassDark,
  );
  cabSideGlass.position.set(0, 1.92, 1.98);
  truck.add(cabSideGlass);

  // 5. Heavy bumper, grille & headlights
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.32, 0.28),
    palette.steel,
  );
  frontBumper.position.set(0, 0.72, 3.98);
  truck.add(frontBumper);

  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 0.62, 0.08),
    palette.chrome,
  );
  grille.position.set(0, 1.26, 3.94);
  truck.add(grille);

  for (const hx of [-0.76, 0.76]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.18, 0.08),
      palette.headlight,
    );
    hl.position.set(hx, 1.12, 3.95);
    truck.add(hl);
  }

  // 6. Vertical rusted exhaust stack & cylindrical fuel tank
  const exhaust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 2.25, 8),
    palette.rustMid,
  );
  exhaust.position.set(1.2, 2.1, 1.05);
  truck.add(exhaust);

  const fuelTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 1.25, 12),
    palette.steel,
  );
  fuelTank.rotation.x = Math.PI / 2;
  fuelTank.position.set(-1.12, 0.72, 0.92);
  truck.add(fuelTank);

  // 7. Cargo section: either rusted box container OR open flatbed with scrap crates
  if (hasBoxCargo) {
    const cargoBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.46, 2.08, 4.15),
      palette.rustMid,
    );
    cargoBox.position.set(0, 1.92, -1.25);
    cargoBox.rotation.z = 0.035; // Slightly settled/broken frame
    truck.add(cargoBox);

    // Corrugated ribs along sides of cargo box
    for (let z = -2.9; z <= 0.4; z += 0.66) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(2.54, 1.85, 0.1),
        palette.rustDark,
      );
      rib.position.set(0, 1.92, z);
      rib.rotation.z = 0.035;
      truck.add(rib);
    }

    const cargoRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.12, 4.2),
      palette.rustBright,
    );
    cargoRoof.position.set(0.05, 2.98, -1.25);
    cargoRoof.rotation.z = 0.055;
    truck.add(cargoRoof);
  } else {
    // Flatbed deck with wooden side rails and scrap wooden crates
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.22, 4.35),
      palette.rustMid,
    );
    bed.position.set(0, 0.96, -1.35);
    truck.add(bed);

    const railLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.56, 4.25),
      palette.woodCrate,
    );
    railLeft.position.set(-1.15, 1.32, -1.35);
    truck.add(railLeft);

    const railRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.56, 4.25),
      palette.woodCrate,
    );
    railRight.position.set(1.15, 1.32, -1.35);
    truck.add(railRight);

    const crateA = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.95, 1.15),
      palette.woodCrate,
    );
    crateA.position.set(-0.32, 1.54, -0.8);
    crateA.rotation.y = 0.18;
    truck.add(crateA);

    const crateB = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.78, 1.1),
      palette.rustBright,
    );
    crateB.position.set(0.35, 1.46, -2.35);
    crateB.rotation.y = -0.22;
    truck.add(crateB);
  }

  // 8. Heavy truck wheels (6 wheels)
  const wheelCoords: Array<[number, number]> = [
    [-1.16, 2.55],
    [1.16, 2.55],
    [-1.16, -0.95],
    [1.16, -0.95],
    [-1.16, -2.25],
    [1.16, -2.25],
  ];

  for (const [wx, wz] of wheelCoords) {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, 0.52, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.38, 14),
      palette.rubber,
    );
    tire.rotation.z = Math.PI / 2;
    wGroup.add(tire);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.4, 10),
      palette.steel,
    );
    hub.rotation.z = Math.PI / 2;
    wGroup.add(hub);

    truck.add(wGroup);
  }

  enableShadows(truck, true, true);
  return truck;
}

function buildTyreStack(
  count: number,
  palette: MaterialPalette,
  hasLeaningTyre: boolean,
): THREE.Group {
  const stack = new THREE.Group();
  const outerR = 0.48;
  const tubeR = 0.17;
  const tyreHeight = tubeR * 1.9;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(outerR + 0.3, 12),
    palette.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.028;
  stack.add(shadow);

  for (let i = 0; i < count; i++) {
    const tyre = new THREE.Mesh(
      new THREE.TorusGeometry(outerR - tubeR * 0.35, tubeR, 10, 18),
      palette.rubber,
    );
    tyre.rotation.x = Math.PI / 2;
    const jitterX = i === 0 ? 0 : Math.sin(i * 2.1) * 0.06;
    const jitterZ = i === 0 ? 0 : Math.cos(i * 1.7) * 0.06;
    tyre.position.set(jitterX, tubeR + i * tyreHeight, jitterZ);
    stack.add(tyre);

    // Inner steel rim on bottom tyre for subtle material contrast
    if (i === count - 1) {
      const innerRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12),
        palette.rustDark,
      );
      innerRim.position.set(jitterX, tubeR + i * tyreHeight, jitterZ);
      stack.add(innerRim);
    }
  }

  if (hasLeaningTyre) {
    const leaning = new THREE.Mesh(
      new THREE.TorusGeometry(outerR - tubeR * 0.35, tubeR, 10, 18),
      palette.rubber,
    );
    leaning.position.set(0.68, outerR * 0.85, 0.12);
    leaning.rotation.y = 0.45;
    leaning.rotation.x = 0.34;
    stack.add(leaning);
  }

  enableShadows(stack, true, true);
  return stack;
}

function buildOilDrum(
  paintMat: THREE.MeshStandardMaterial,
  palette: MaterialPalette,
  tippedOver = false,
): THREE.Group {
  const drum = new THREE.Group();
  const radius = 0.34;
  const height = 1.02;

  const bodyGroup = new THREE.Group();
  if (tippedOver) {
    bodyGroup.rotation.z = Math.PI / 2;
    bodyGroup.position.y = radius;
  } else {
    bodyGroup.position.y = height * 0.5;
  }
  drum.add(bodyGroup);

  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 14),
    paintMat,
  );
  bodyGroup.add(cylinder);

  // Raised metallic rolling ribs
  for (const ry of [-0.26, 0.26]) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.012, 0.022, 8, 16),
      palette.rustDark,
    );
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    bodyGroup.add(rib);
  }

  // Top & bottom chime rims
  for (const ry of [-height * 0.48, height * 0.48]) {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.005, 0.018, 8, 16),
      palette.steel,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = ry;
    bodyGroup.add(rim);
  }

  // Small top cap / bung
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8),
    palette.chrome,
  );
  cap.position.set(0.14, height * 0.5 + 0.02, 0.08);
  bodyGroup.add(cap);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(tippedOver ? 0.58 : 0.46, 12),
    palette.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.028;
  drum.add(shadow);

  enableShadows(drum, true, true);
  return drum;
}

function buildEnvironmentDetails(
  root: THREE.Group,
  arenaHalfSize: number,
  palette: MaterialPalette,
): void {
  const details = new THREE.Group();

  // 1. Tall rusted scrapyard crane silhouetted against the sunset (east outside fence)
  const crane = new THREE.Group();
  crane.position.set(arenaHalfSize + 10, 0, -6);
  crane.rotation.y = -0.35;

  // Crane base & four corner truss legs
  const craneBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.4, 3.6),
    palette.rustDark,
  );
  craneBase.position.y = 0.7;
  crane.add(craneBase);

  for (const [lx, lz] of [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ]) {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 14, 0.24),
      palette.rustMid,
    );
    leg.position.set(lx, 8.2, lz);
    crane.add(leg);
  }

  // Horizontal tower cross-braces
  for (const by of [3.5, 6.5, 9.5, 12.5, 15.0]) {
    const braceA = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.16, 0.16),
      palette.rustDark,
    );
    braceA.position.set(0, by, 1.1);
    crane.add(braceA);

    const braceB = braceA.clone();
    braceB.position.z = -1.1;
    crane.add(braceB);

    const braceC = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 2.4),
      palette.rustDark,
    );
    braceC.position.set(1.1, by, 0);
    crane.add(braceC);

    const braceD = braceC.clone();
    braceD.position.x = -1.1;
    crane.add(braceD);
  }

  // Operator cab & angled jib boom
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 2.2, 2.8),
    palette.carPaints[2],
  );
  cab.position.set(0, 15.8, 0);
  crane.add(cab);

  const boom = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.7, 0.9),
    palette.rustBright,
  );
  boom.position.set(-7.5, 17.8, 0);
  boom.rotation.z = -0.18;
  crane.add(boom);

  const counterweight = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.3, 1.8),
    palette.steel,
  );
  counterweight.position.set(4.2, 16.2, 0);
  crane.add(counterweight);

  // Hanging cable & scrapyard electromagnet
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 8.5, 6),
    palette.fenceWire,
  );
  cable.position.set(-14.5, 14.5, 0);
  crane.add(cable);

  const magnet = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.25, 0.55, 12),
    palette.steel,
  );
  magnet.position.set(-14.5, 10.1, 0);
  crane.add(magnet);

  enableShadows(crane, true, true);
  details.add(crane);

  // 2. Elevated rusted water tower (south-west outside fence)
  const tower = new THREE.Group();
  tower.position.set(-arenaHalfSize - 11, 0, arenaHalfSize - 2);

  for (const [tx, tz] of [
    [-1.6, -1.6],
    [1.6, -1.6],
    [-1.6, 1.6],
    [1.6, 1.6],
  ]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 10.5, 8),
      palette.rustDark,
    );
    leg.position.set(tx, 5.25, tz);
    tower.add(leg);
  }

  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 3.8, 14),
    palette.rustMid,
  );
  tank.position.y = 12.2;
  tower.add(tank);

  const tankRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.85, 1.6, 14),
    palette.rustDark,
  );
  tankRoof.position.y = 14.9;
  tower.add(tankRoof);

  enableShadows(tower, true, true);
  details.add(tower);

  // 3. Stacked corrugated shipping containers outside the perimeter
  const containerSpecs: Array<[number, number, number, number, number]> = [
    [arenaHalfSize + 6.5, 1.35, -18, 0.08, 0],
    [arenaHalfSize + 6.8, 4.05, -17.6, 0.14, 1],
    [arenaHalfSize + 7.2, 1.35, 14, -0.22, 3],
    [-14, 1.35, -arenaHalfSize - 6.5, 1.52, 4],
    [-6, 1.35, -arenaHalfSize - 7.0, 1.62, 1],
    [-10, 4.05, -arenaHalfSize - 6.8, 1.57, 2],
  ];
  for (const [cx, cy, cz, rotY, paintIdx] of containerSpecs) {
    const container = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 2.6, 6.2),
      palette.carPaints[paintIdx % palette.carPaints.length],
    );
    container.position.set(cx, cy, cz);
    container.rotation.y = rotY;
    container.castShadow = true;
    container.receiveShadow = true;
    details.add(container);
  }

  // 4. Utility poles & overhead sagging power lines along the north & west perimeter
  const polePositions: Array<[number, number]> = [
    [-arenaHalfSize - 4, -arenaHalfSize - 4],
    [0, -arenaHalfSize - 4.5],
    [arenaHalfSize + 4, -arenaHalfSize - 4],
  ];
  for (const [px, pz] of polePositions) {
    const pole = new THREE.Group();
    pole.position.set(px, 0, pz);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 9.5, 8),
      palette.woodCrate,
    );
    mast.position.y = 4.75;
    pole.add(mast);

    const cross = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.14, 0.14),
      palette.woodCrate,
    );
    cross.position.y = 8.9;
    pole.add(cross);

    enableShadows(pole, true, true);
    details.add(pole);
  }

  const wireMat = new THREE.LineBasicMaterial({ color: 0x261d1a });
  for (let i = 0; i < polePositions.length - 1; i++) {
    const [x1, z1] = polePositions[i];
    const [x2, z2] = polePositions[i + 1];
    for (const offset of [-0.95, 0.95]) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(x1, 8.9, z1 + offset),
        new THREE.Vector3((x1 + x2) * 0.5, 7.6, (z1 + z2) * 0.5 + offset),
        new THREE.Vector3(x2, 8.9, z2 + offset),
      );
      const lineGeo = new THREE.BufferGeometry().setFromPoints(
        curve.getPoints(16),
      );
      details.add(new THREE.Line(lineGeo, wireMat));
    }
  }

  // 5. Instanced scattered rocks, scrap metal plates & dry scrub tufts
  const dummy = new THREE.Object3D();
  const rockCount = 55;
  const rockInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.22, 0),
    palette.rustDark,
    rockCount,
  );
  for (let i = 0; i < rockCount; i++) {
    const angle = i * 2.39996;
    const dist = 7 + ((i * 17) % Math.floor(arenaHalfSize - 2));
    const rx = Math.cos(angle) * dist;
    const rz = Math.sin(angle) * dist;
    const s = 0.5 + ((i * 7) % 10) * 0.11;
    dummy.position.set(rx, 0.06 * s, rz);
    dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    dummy.scale.set(s * 1.3, s * 0.55, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.receiveShadow = true;
  rockInst.computeBoundingSphere();
  details.add(rockInst);

  // Dry desert brush tufts along the fence curb
  const brushMat = new THREE.MeshStandardMaterial({
    color: 0x6b5c34,
    roughness: 0.95,
    metalness: 0.0,
  });
  const brushCount = 48;
  const brushInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.28, 0.55, 5),
    brushMat,
    brushCount,
  );
  for (let i = 0; i < brushCount; i++) {
    const side = i % 4;
    const along = ((i * 11.3) % (arenaHalfSize * 2 - 4)) - (arenaHalfSize - 2);
    const edge = arenaHalfSize - 0.55;
    let bx = along;
    let bz = -edge;
    if (side === 1) {
      bx = edge;
      bz = along;
    } else if (side === 2) {
      bx = along;
      bz = edge;
    } else if (side === 3) {
      bx = -edge;
      bz = along;
    }
    const s = 0.65 + (i % 5) * 0.18;
    dummy.position.set(bx, 0.22 * s, bz);
    dummy.rotation.set(0.12 * ((i % 3) - 1), i * 1.1, 0.1 * ((i % 2) - 0.5));
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    brushInst.setMatrixAt(i, dummy.matrix);
  }
  brushInst.receiveShadow = true;
  brushInst.computeBoundingSphere();
  details.add(brushInst);

  // 6. Subtle warm sunset floodlight glow cones at the 4 corner towers
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffa64d,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const coneGeo = new THREE.ConeGeometry(4.2, 8.2, 12, 1, true);
  const corners: Array<[number, number]> = [
    [-arenaHalfSize + 1.8, -arenaHalfSize + 1.8],
    [arenaHalfSize - 1.8, -arenaHalfSize + 1.8],
    [arenaHalfSize - 1.8, arenaHalfSize - 1.8],
    [-arenaHalfSize + 1.8, arenaHalfSize - 1.8],
  ];
  for (const [cx, cz] of corners) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(cx, 4.1, cz);
    details.add(cone);
  }

  root.add(details);
}

export function buildVehicleYard(): BuiltYard {
  const root = new THREE.Group();
  const obstacleMeshes: THREE.Object3D[] = [];
  const { colliders, spawnPoints, arenaHalfSize } = buildSharedYardCollisionData();

  const palette = createMaterials();
  const sunDirection = buildSunsetSky(root);
  buildTerrainAndBackdrop(root, arenaHalfSize);
  buildPerimeterFence(root, ARENA_HALF_SIZE, palette, obstacleMeshes);
  buildEnvironmentDetails(root, ARENA_HALF_SIZE, palette);

  // --- Broken Trucks ---
  for (const spec of TRUCK_PLACEMENTS) {
    const truck = buildBrokenTruck(
      palette.carPaints[spec.paintIdx % palette.carPaints.length],
      palette,
      spec.boxCargo,
    );
    truck.position.set(spec.x, 0, spec.z);
    truck.rotation.y = spec.rot;
    root.add(truck);
    obstacleMeshes.push(truck);
  }

  // --- Rusty Cars ---
  for (const spec of CAR_PLACEMENTS) {
    const car = buildRustyCar(
      palette.carPaints[spec.paintIdx % palette.carPaints.length],
      palette,
      spec.missingWheel,
    );
    car.position.set(spec.x, 0, spec.z);
    car.rotation.y = spec.rot;
    root.add(car);
    obstacleMeshes.push(car);
  }

  // --- Stacked Tyres ---
  for (const spec of TYRE_PLACEMENTS) {
    const stack = buildTyreStack(spec.count, palette, spec.leaning);
    stack.position.set(spec.x, 0, spec.z);
    stack.rotation.y = spec.rotY;
    root.add(stack);
    obstacleMeshes.push(stack);
  }

  // --- Oil Drums ---
  for (const spec of DRUM_PLACEMENTS) {
    const drum = buildOilDrum(
      palette.drumPaints[spec.colorIdx % palette.drumPaints.length],
      palette,
      spec.tipped,
    );
    drum.position.set(spec.x, 0, spec.z);
    drum.rotation.y = spec.rotY;
    root.add(drum);
    obstacleMeshes.push(drum);
  }

  return {
    root,
    obstacleMeshes,
    colliders,
    spawnPoints,
    arenaHalfSize,
    sunDirection,
  };
}

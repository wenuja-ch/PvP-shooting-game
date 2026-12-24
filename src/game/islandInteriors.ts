import * as THREE from 'three';
import type { YardCollider } from './types';

const ENTERABLE_BUILDING_RE =
  /^(Coral|Golden|Teal|Blue|Orange|Purple)[\s_]+Apartments$|^Pink[\s_]+Bakery$|^Tall[\s_]+Blue[\s_]+Building$/i;

const VEHICLE_GROUP_RE =
  /^(Cartoon[\s_]+Ambulance|Cargo[\s_]+Truck|Blue[\s_]+SUV|Yellow[\s_]+Taxi)(\.?\d+)?$/i;

const GROUND_FLOOR_HEIGHT = 3.6;
const WALL_THICKNESS = 0.28;
const DOOR_WIDTH = 2.6;
const DOOR_HEIGHT = 2.85;

function makeBoxCollider(
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
): YardCollider {
  return {
    type: 'obb',
    x,
    z,
    halfWidth: width * 0.5,
    halfDepth: depth * 0.5,
    rotationY: 0,
    cos: 1,
    sin: 0,
    height,
  };
}

/**
 * Converts solid Blender apartment/shop boxes into enterable ground-floor
 * interiors (in root world space) and returns colliders for walls & vehicles.
 */
export function buildEnterableBuildingInteriors(
  root: THREE.Group,
): YardCollider[] {
  root.updateMatrixWorld(true);
  const colliders: YardCollider[] = [];

  const floorWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4c35,
    roughness: 0.82,
    metalness: 0.05,
  });
  const floorTileMat = new THREE.MeshStandardMaterial({
    color: 0xd8cfc2,
    roughness: 0.65,
    metalness: 0.08,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0xe8dfd1,
    roughness: 0.9,
    metalness: 0.02,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xd5ccc0,
    roughness: 0.92,
    metalness: 0.02,
  });
  const woodFurnitureMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d28,
    roughness: 0.78,
    metalness: 0.06,
  });
  const counterTopMat = new THREE.MeshStandardMaterial({
    color: 0x3b3532,
    roughness: 0.4,
    metalness: 0.25,
  });
  const metalRackMat = new THREE.MeshStandardMaterial({
    color: 0x454b52,
    roughness: 0.45,
    metalness: 0.72,
  });
  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: 0x3a2a1e,
    roughness: 0.7,
    metalness: 0.15,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffd28a,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  const buildings: THREE.Mesh[] = [];
  const blockersToHide: THREE.Object3D[] = [];

  root.traverse((obj) => {
    if (VEHICLE_GROUP_RE.test(obj.name)) {
      const vBox = new THREE.Box3().setFromObject(obj);
      const vSize = new THREE.Vector3();
      const vCenter = new THREE.Vector3();
      vBox.getSize(vSize);
      vBox.getCenter(vCenter);
      if (vSize.x > 0.5 && vSize.z > 0.5) {
        colliders.push(
          makeBoxCollider(vCenter.x, vCenter.z, vSize.x, vSize.z, vSize.y),
        );
      }
    }
    if ((obj as THREE.Mesh).isMesh) {
      if (ENTERABLE_BUILDING_RE.test(obj.name)) {
        buildings.push(obj as THREE.Mesh);
      } else if (/^(Foundation|Shop[\s_]+Window)(\.?\d+)?$/i.test(obj.name)) {
        blockersToHide.push(obj);
      }
    }
  });

  // Hide solid foundation/shop window planes that would block walking in
  for (const blocker of blockersToHide) {
    blocker.visible = false;
  }

  const interiorsGroup = new THREE.Group();
  interiorsGroup.name = 'BuildingInteriors';

  buildings.forEach((bMesh, idx) => {
    const box = new THREE.Box3().setFromObject(bMesh);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    if (size.y <= GROUND_FLOOR_HEIGHT + 1) return;

    // 1. Lift/compress the original solid building mesh so it starts at GROUND_FLOOR_HEIGHT
    //    preserving the exact roof height and upper-floor facade!
    const upperHeight = box.max.y - GROUND_FLOOR_HEIGHT;
    const scaleYFactor = upperHeight / size.y;
    const oldScaleY = bMesh.scale.y;
    bMesh.scale.y = oldScaleY * scaleYFactor;
    bMesh.updateMatrixWorld(true);

    const newBox = new THREE.Box3().setFromObject(bMesh);
    const deltaY = box.max.y - newBox.max.y;
    bMesh.position.y += deltaY;

    // 2. Build hollow enterable ground-floor shell matching the building's footprint
    const room = new THREE.Group();
    room.position.set(center.x, 0, center.z);

    const w = size.x;
    const d = size.z;
    const h = GROUND_FLOOR_HEIGHT;
    const extMat = Array.isArray(bMesh.material)
      ? bMesh.material[0]
      : bMesh.material;

    // Facing direction: left-side buildings (x < 0) open on +X; right-side (x > 0) open on -X
    const doorSide = center.x < 0 ? 1 : -1;
    const backSide = -doorSide;

    // Floor & ceiling
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.1, 0.14, d - 0.1),
      idx % 2 === 0 ? floorWoodMat : floorTileMat,
    );
    floor.position.y = 0.07;
    floor.receiveShadow = true;
    room.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.18, d),
      ceilingMat,
    );
    ceiling.position.y = h - 0.09;
    room.add(ceiling);

    // Back wall (solid)
    const backWallX = backSide * (w * 0.5 - WALL_THICKNESS * 0.5);
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(WALL_THICKNESS, h, d),
      extMat,
    );
    backWall.position.set(backWallX, h * 0.5, 0);
    room.add(backWall);
    colliders.push(
      makeBoxCollider(center.x + backWallX, center.z, WALL_THICKNESS, d, h),
    );

    // Interior back lining
    const backLining = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, h - 0.2, d - 0.4),
      interiorWallMat,
    );
    backLining.position.set(
      backSide * (w * 0.5 - WALL_THICKNESS - 0.03),
      h * 0.5,
      0,
    );
    room.add(backLining);

    // Side walls (North & South, solid)
    for (const sz of [-1, 1]) {
      const sideWallZ = sz * (d * 0.5 - WALL_THICKNESS * 0.5);
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, WALL_THICKNESS),
        extMat,
      );
      sideWall.position.set(0, h * 0.5, sideWallZ);
      room.add(sideWall);
      colliders.push(
        makeBoxCollider(center.x, center.z + sideWallZ, w, WALL_THICKNESS, h),
      );

      const sideLining = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.4, h - 0.2, 0.06),
        interiorWallMat,
      );
      sideLining.position.set(
        0,
        h * 0.5,
        sz * (d * 0.5 - WALL_THICKNESS - 0.03),
      );
      room.add(sideLining);
    }

    // Front wall with wide open doorway facing Main Road
    const frontX = doorSide * (w * 0.5 - WALL_THICKNESS * 0.5);
    const sideSegmentD = Math.max(0.4, (d - DOOR_WIDTH) * 0.5);

    for (const sz of [-1, 1]) {
      const segZ = sz * (DOOR_WIDTH * 0.5 + sideSegmentD * 0.5);
      const frontSeg = new THREE.Mesh(
        new THREE.BoxGeometry(WALL_THICKNESS, h, sideSegmentD),
        extMat,
      );
      frontSeg.position.set(frontX, h * 0.5, segZ);
      room.add(frontSeg);
      colliders.push(
        makeBoxCollider(
          center.x + frontX,
          center.z + segZ,
          WALL_THICKNESS,
          sideSegmentD,
          h,
        ),
      );
    }

    // Header above doorway
    const headerH = Math.max(0.25, h - DOOR_HEIGHT);
    const doorHeader = new THREE.Mesh(
      new THREE.BoxGeometry(WALL_THICKNESS, headerH, DOOR_WIDTH),
      extMat,
    );
    doorHeader.position.set(frontX, DOOR_HEIGHT + headerH * 0.5, 0);
    room.add(doorHeader);

    // Doorframe trim
    for (const sz of [-1, 1]) {
      const jamb = new THREE.Mesh(
        new THREE.BoxGeometry(WALL_THICKNESS + 0.08, DOOR_HEIGHT, 0.12),
        doorFrameMat,
      );
      jamb.position.set(frontX, DOOR_HEIGHT * 0.5, sz * (DOOR_WIDTH * 0.5));
      room.add(jamb);
    }
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(WALL_THICKNESS + 0.08, 0.14, DOOR_WIDTH + 0.2),
      doorFrameMat,
    );
    lintel.position.set(frontX, DOOR_HEIGHT, 0);
    room.add(lintel);

    // 3. Interior Furnishings (Counter, Tables, Crates, Pendant Light)
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.05, Math.min(4.2, d * 0.45)),
      woodFurnitureMat,
    );
    counter.position.set(backSide * (w * 0.2), 0.58, 0);
    room.add(counter);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.1, Math.min(4.35, d * 0.46)),
      counterTopMat,
    );
    counterTop.position.set(backSide * (w * 0.2), 1.12, 0);
    room.add(counterTop);

    // Supply crates / tactical cover boxes inside corners
    const crateA = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      woodFurnitureMat,
    );
    crateA.position.set(doorSide * (w * 0.18), 0.55, d * 0.28);
    crateA.rotation.y = 0.22;
    room.add(crateA);

    const crateB = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.75, 0.75),
      woodFurnitureMat,
    );
    crateB.position.set(doorSide * (w * 0.15), 1.38, d * 0.26);
    crateB.rotation.y = -0.35;
    room.add(crateB);

    // Wall shelving rack on opposite side
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 2.1, 2.2),
      metalRackMat,
    );
    rack.position.set(backSide * (w * 0.36), 1.15, -d * 0.26);
    room.add(rack);

    // Ceiling pendant lamp
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6),
      metalRackMat,
    );
    cord.position.set(0, h - 0.42, 0);
    room.add(cord);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 8),
      lampGlowMat,
    );
    bulb.position.set(0, h - 0.74, 0);
    room.add(bulb);

    room.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    interiorsGroup.add(room);
  });

  root.add(interiorsGroup);
  return colliders;
}

import * as THREE from "three";

/**
 * A white product-photo studio for reflections: a bright sweep that dims toward the camera, a large
 * softbox overhead, tall strip lights on each side, and dark flags behind them so polished metal
 * shows its edges. The camera side stays dim so cover glass reads black, as it does in Apple's
 * renders.
 */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const meshes = studioMeshes();
  const scene = new THREE.Scene();
  scene.add(...meshes);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  for (const mesh of meshes) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return target;
}

type StudioMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

function studioMeshes(): StudioMesh[] {
  return [
    sweep(),
    // Overhead softbox, tipped toward the device.
    panel({ width: 140, height: 90, position: [0, 80, 20], intensity: 2.6 }),
    // Strip lights a little in front of the device on each side.
    panel({ width: 26, height: 150, position: [-90, 10, 40], intensity: 1.6 }),
    panel({ width: 26, height: 150, position: [90, 10, 40], intensity: 1.4 }),
    // A broad fill behind the device, which side walls and back edges pick up.
    panel({ width: 160, height: 80, position: [0, 20, -90], intensity: 1.4 }),
    // Bounce cards under the device and low behind it, so edges facing down (a Duo's hinge held
    // sideways) read as light titanium instead of mirroring the gray floor.
    panel({ width: 140, height: 90, position: [0, -85, 25], intensity: 1.1 }),
    panel({ width: 140, height: 50, position: [0, -60, -70], intensity: 0.3 }),
    // Dark flags between the lights give curved metal its contrast.
    panel({ width: 30, height: 150, position: [-85, 0, -30], intensity: 0.15 }),
    panel({ width: 30, height: 150, position: [85, 0, -30], intensity: 0.15 }),
  ];
}

/** An inside-out sphere: bright overhead and behind, gray at the floor, dim on the camera side. */
function sweep(): StudioMesh {
  const geometry = new THREE.SphereGeometry(150, 64, 32);
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index++) {
    const y = position.getY(index) / 150;
    const z = position.getZ(index) / 150;
    const overhead = 0.55 + 0.35 * Math.max(0, y);
    const floor = 0.45 + 0.1 * (1 + y);
    const level = y >= 0 ? overhead : floor;
    // Toward the camera (+z) the room falls off to a dim gray.
    const cameraSide = Math.max(0, z);
    const value = level * (1 - 0.5 * cameraSide * cameraSide);
    colors.set([value, value, value], index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  return new THREE.Mesh(geometry, material);
}

type PanelOptions = { width: number; height: number; position: [number, number, number]; intensity: number };

/** A flat light (or flag) facing the origin, with `intensity` as its brightness in linear units. */
function panel({ width, height, position, intensity }: PanelOptions): StudioMesh {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(intensity, intensity, intensity),
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(...position);
  mesh.lookAt(0, 0, 0);
  return mesh;
}

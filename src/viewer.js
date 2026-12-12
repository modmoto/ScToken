import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createViewer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x78856a, 2));
  const light = new THREE.DirectionalLight(0xfff8e9, 2);
  light.position.set(-30, -40, 80);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, {
    left: -80,
    right: 80,
    top: 80,
    bottom: -80,
    near: 1,
    far: 300,
  });
  light.shadow.normalBias = 0.15;
  scene.add(light);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.ShadowMaterial({ opacity: 0.12 }),
  );
  floor.position.z = -0.1;
  floor.receiveShadow = true;
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.minDistance = 10;
  controls.maxDistance = 600;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
    flatShading: true,
  });
  const plateColor = new THREE.Color(0x262626);
  const reliefColor = new THREE.Color(0xd4d4d4);
  let mesh,
    diameter = 40;
  function reset() {
    const distance = diameter * 1.9 * Math.max(1, 1.3 / camera.aspect);
    camera.position.set(0, -distance * 0.5, distance * 0.866);
    controls.target.set(0, 0, 0);
    controls.update();
  }
  new ResizeObserver(() => {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    reset();
  }).observe(canvas);
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
  function clear() {
    if (!mesh) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh = null;
  }
  return {
    setModel({ positions, indices, bounds }, plateHeight, fit = false) {
      clear();
      const indexed = new THREE.BufferGeometry();
      indexed.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3),
      );
      indexed.setIndex(new THREE.BufferAttribute(indices, 1));
      const geometry = indexed.toNonIndexed();
      indexed.dispose();
      const vertices = geometry.getAttribute("position");
      const colors = new Float32Array(vertices.count * 3);
      for (let i = 0; i < vertices.count; i += 3) {
        const top = Math.max(
          vertices.getZ(i),
          vertices.getZ(i + 1),
          vertices.getZ(i + 2),
        );
        const color = top > plateHeight + 1e-3 ? reliefColor : plateColor;
        for (let j = 0; j < 3; j++) color.toArray(colors, (i + j) * 3);
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      const { min, max } = bounds;
      diameter = Math.max(max[0] - min[0], max[1] - min[1]);
      if (fit) reset();
    },
    clear,
    reset,
  };
}

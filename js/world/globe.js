// Scene, camera, lights, landmark markers and pointer picking.
// The UI never touches Three.js directly — it only talks to the object returned here.
import * as THREE from 'three';
import { OrbitControls } from '../../vendor/OrbitControls.js';
import { createTerrain } from './terrain.js';
import { buildLandmark } from './landmarks.js';
import { BrickBuilder } from './bricks.js';
import { toVector, toLatLon, surfaceQuaternion, isLand } from '../geo.js';
import { GLOBE } from '../config.js';

const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function createGlobe(canvas, { onSelectPlace, onPickSurface, onHover }) {
  const R = GLOBE.radius;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
  camera.position.copy(toVector(18, 12)).multiplyScalar(34);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08,
    minDistance: 15, maxDistance: 55, autoRotate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    autoRotateSpeed: 0.35 });

  scene.add(new THREE.HemisphereLight('#fffdf2', '#5f8f86', 1.7));
  const sun = new THREE.DirectionalLight('#fff0d4', 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 10, far: 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const terrain = createTerrain();
  scene.add(terrain.group);

  const markers = new THREE.Group();
  scene.add(markers);

  /** Push landmarks apart so that e.g. London and Paris don't sit inside each other. */
  function spread(places) {
    const dirs = places.map(p => toVector(p.lat, p.lon));
    for (let pass = 0; pass < 80; pass++) {
      let moved = false;
      for (let i = 0; i < dirs.length; i++) for (let j = i + 1; j < dirs.length; j++) {
        const angle = dirs[i].angleTo(dirs[j]);
        if (angle >= GLOBE.minSeparation) continue;
        const push = dirs[i].clone().sub(dirs[j]);
        if (push.lengthSq() < 1e-8) push.set(0.01, 0, 0.01);
        push.setLength((GLOBE.minSeparation - angle) / 2);
        dirs[i].add(push).normalize();
        dirs[j].sub(push).normalize();
        moved = true;
      }
      if (!moved) break;
    }
    return dirs;
  }

  function baseplate(land) {
    const b = new BrickBuilder(), color = land ? '#c9dc8e' : '#eed99a';
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++)
      if (x * x + z * z <= 19) b.studded(x, -1, z, 1, 1, 1, color);
    return b.mesh();
  }

  /** An invisible cylinder around the model, so clicks don't slip through lattice towers. */
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  function hitArea(model) {
    model.geometry.computeBoundingBox();
    const height = model.geometry.boundingBox.max.y;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, height, 8), invisible);
    mesh.position.y = height / 2;
    return mesh;
  }

  /** Redraw all landmarks from the list of places. */
  function setPlaces(places) {
    markers.children.forEach(g => g.children.forEach(mesh => mesh.geometry.dispose()));
    markers.clear();
    const dirs = spread(places);
    places.forEach((place, i) => {
      const dir = dirs[i], unit = GLOBE.landmarkUnit;
      const marker = new THREE.Group();
      const model = buildLandmark(place.landmark, hash(place.id));
      marker.add(baseplate(isLand(place.lat, place.lon)), model, hitArea(model));
      marker.position.copy(dir).multiplyScalar(R + 0.36);
      marker.quaternion.copy(surfaceQuaternion(dir));
      marker.scale.setScalar(unit);
      marker.userData = { id: place.id, dir };
      markers.add(marker);
    });
    terrain.clearAround(dirs, GLOBE.minSeparation * 0.6);
  }

  // ---- camera flights -------------------------------------------------
  let flight = null;
  let focused = false;
  let panelInset = { x: 0, y: 0 };
  const offset = { x: 0, y: 0 };

  function homeDistance() {
    // Back away on narrow screens so the whole planet stays visible
    return Math.min(55, 34 / Math.min(1, camera.aspect * 1.15));
  }

  function flyTo(lat, lon, distance) {
    const from = new THREE.Spherical().setFromVector3(camera.position);
    const to = new THREE.Spherical().setFromVector3(toVector(Math.max(-62, Math.min(62, lat)), lon).multiplyScalar(distance));
    let turn = to.theta - from.theta;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // shortest way round
    flight = { from, to, turn, start: performance.now() };
    controls.autoRotate = false;
  }

  function focusPlace(id, inset) {
    const marker = markers.children.find(g => g.userData.id === id);
    if (!marker) return;
    const { lat, lon } = toLatLon(marker.userData.dir);
    focused = true;
    panelInset = inset;
    flyTo(lat - 27, lon, Math.min(40, 24 / Math.min(1, camera.aspect * 1.3)));
  }

  function clearFocus() { focused = false; }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  camera.position.setLength(homeDistance());

  // ---- pointer --------------------------------------------------------
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function pick(event) {
    pointer.set(event.clientX / innerWidth * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([markers, ...terrain.solid], true)[0];
    if (!hit) return null;
    let node = hit.object;
    while (node && node.parent !== markers) node = node.parent;
    return node ? { id: node.userData.id } : { point: hit.point };
  }

  let down = null, hoverQueued = null;
  canvas.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY };
    flight = null;
    controls.autoRotate = false;
  });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || e.button !== 0) return;
    down = null;
    const result = pick(e);
    if (result?.id) onSelectPlace(result.id);
    else if (result) onPickSurface(toLatLon(result.point), e);
    else onPickSurface(null);
  });
  canvas.addEventListener('pointermove', e => { if (!e.buttons) hoverQueued = e; else onHover(null); });
  canvas.addEventListener('pointerleave', () => { hoverQueued = null; onHover(null); });

  // ---- loop -----------------------------------------------------------
  const spherical = new THREE.Spherical();
  renderer.setAnimationLoop(() => {
    if (flight) {
      const t = Math.min(1, (performance.now() - flight.start) / 1100);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const { from, to, turn } = flight;
      spherical.set(THREE.MathUtils.lerp(from.radius, to.radius, e), THREE.MathUtils.lerp(from.phi, to.phi, e), from.theta + turn * e);
      camera.position.setFromSpherical(spherical);
      if (t === 1) flight = null;
    }
    // Shift the picture so the chosen landmark sits in the space beside the panel
    offset.x += ((focused ? panelInset.x / 2 : 0) - offset.x) * 0.08;
    offset.y += ((focused ? panelInset.y / 2 - innerHeight * 0.35 : 0) - offset.y) * 0.08;
    camera.setViewOffset(innerWidth, innerHeight, offset.x, offset.y, innerWidth, innerHeight);

    controls.rotateSpeed = Math.max(0.25, (camera.position.length() - R) / 30);
    controls.update();

    // The sun follows the viewer so the side you look at is always lit
    sun.position.set(-14, 16, 18).applyQuaternion(camera.quaternion);

    if (hoverQueued) {
      const result = pick(hoverQueued);
      canvas.style.cursor = result?.id ? 'pointer' : 'grab';
      onHover(result?.id ?? null, hoverQueued);
      hoverQueued = null;
    }
    renderer.render(scene, camera);
  });

  return { setPlaces, focusPlace, clearFocus, flyHome: () => flyTo(18, toLatLon(camera.position).lon, homeDistance()) };
}

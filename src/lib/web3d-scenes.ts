import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { WebAccent, WebSceneKind } from './web3d';

const BLUE = 0x1d4ed8;
const EMERALD = 0x059669;

function accentHex(accent?: WebAccent): number {
  return accent === 'emerald' ? EMERALD : BLUE;
}

/**
 * Procedural 3D scenes for the in-app Web3D preview (bundled three.js —
 * no CDN, no iframe). Mirrors the exported templates: light academic
 * studio, one accent colour, drag to rotate / scroll to zoom.
 */
function buildScene(kind: WebSceneKind, accent: number): THREE.Group {
  const group = new THREE.Group();
  const mat = (c: number, r = 0.45, m = 0.15) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

  if (kind === 'hero') {
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.26, 140, 20), mat(accent, 0.35, 0.35));
    knot.castShadow = true;
    group.add(knot);
    group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), mat(0xffffff, 0.25, 0.1)));
    const pts: number[] = [];
    for (let i = 0; i < 260; i += 1) {
      const r = 1.5 + Math.random() * 1.6;
      const t = Math.random() * Math.PI * 2;
      const p = Math.acos(2 * Math.random() - 1);
      pts.push(r * Math.sin(p) * Math.cos(t), r * Math.cos(p) * 0.75, r * Math.sin(p) * Math.sin(t));
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    group.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: accent, size: 0.045 })));
  } else if (kind === 'layers') {
    const colors = [accent, 0xffffff, accent === BLUE ? EMERALD : BLUE, 0xffffff, accent];
    const charges: THREE.Mesh[] = [];
    colors.forEach((c, i) => {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.16, 1.7),
        i % 2 ? mat(c, 0.6, 0.05) : mat(c, 0.35, 0.3),
      );
      plate.position.y = -0.9 + i * 0.45;
      plate.castShadow = true;
      group.add(plate);
    });
    for (let i = 0; i < 14; i += 1) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), mat(i % 2 ? BLUE : EMERALD, 0.3, 0.2));
      s.position.set((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.3);
      charges.push(s);
      group.add(s);
    }
    group.userData.tick = (t: number) => {
      charges.forEach((s, i) => {
        s.position.y += Math.sin(t * 1.6 + i) * 0.0022;
      });
    };
  } else if (kind === 'orbit') {
    const nucleus = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), mat(accent, 0.3, 0.3));
    nucleus.castShadow = true;
    group.add(nucleus);
    const rings: Array<{ ring: THREE.Mesh; e: THREE.Mesh; r: number; speed: number }> = [];
    [0.9, 1.25, 1.6].forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 90), mat(accent, 0.4, 0.2));
      ring.rotation.set(Math.PI / 2.4 + i * 0.5, i * 0.9, 0.3 * i);
      group.add(ring);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), mat(i % 2 ? 0xffffff : accent, 0.3, 0.2));
      e.castShadow = true;
      group.add(e);
      rings.push({ ring, e, r, speed: 1.1 - i * 0.22 });
    });
    const v = new THREE.Vector3();
    group.userData.tick = (t: number) => {
      rings.forEach(({ ring, e, r, speed }, i) => {
        const a = t * speed + i * 2.1;
        v.set(Math.cos(a) * r, 0, Math.sin(a) * r).applyEuler(ring.rotation);
        e.position.copy(v);
      });
    };
  } else if (kind === 'field') {
    const arrows: THREE.ArrowHelper[] = [];
    for (let x = -2; x <= 2; x += 1) {
      for (let z = -1; z <= 1; z += 1) {
        const a = new THREE.ArrowHelper(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(x * 0.72, -0.9, z * 0.8),
          0.85,
          x === 0 && z === 0 ? accent : 0x94a3b8,
          0.22,
          0.12,
        );
        arrows.push(a);
        group.add(a);
      }
    }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 20), mat(accent, 0.3, 0.3));
    ball.position.y = -1.25;
    ball.castShadow = true;
    group.add(ball);
    group.userData.tick = (t: number) => {
      arrows.forEach((a, i) => a.setLength(0.8 + Math.sin(t * 2 + i * 0.6) * 0.18, 0.22, 0.12));
    };
  } else {
    const geo = new THREE.PlaneGeometry(3.4, 1.6, 60, 20);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: accent,
        roughness: 0.55,
        metalness: 0.1,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      }),
    );
    mesh.castShadow = true;
    group.add(mesh);
    const pos = geo.attributes.position;
    const base = Array.from(pos.array);
    group.userData.tick = (t: number) => {
      for (let i = 0; i < pos.count; i += 1) {
        const x = base[i * 3]!;
        const y = base[i * 3 + 1]!;
        pos.array[i * 3 + 2] = Math.sin(x * 2.2 + t * 2.4) * 0.22 + Math.cos(y * 2 + t * 1.6) * 0.12;
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    };
  }
  return group;
}

/**
 * Mounts a scene into `container` and returns a dispose function.
 * One renderer per mount; the caller disposes on slide change.
 */
export function mountWebScene(
  container: HTMLElement,
  kind: WebSceneKind,
  accent?: WebAccent,
): () => void {
  const accentValue = accentHex(accent);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xeef3f9, 9, 20);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(3.4, 2.1, 4.6);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(4, 6, 3);
  key.castShadow = true;
  scene.add(key);
  const rim = new THREE.DirectionalLight(accentValue, 0.7);
  rim.position.set(-5, 2, -4);
  scene.add(rim);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(6, 40),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.55;
  ground.receiveShadow = true;
  scene.add(ground);

  const group = buildScene(kind, accentValue);
  scene.add(group);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 11;
  controls.autoRotate = kind === 'hero';
  controls.autoRotateSpeed = 1.15;
  const stopAuto = () => {
    controls.autoRotate = false;
  };
  controls.addEventListener('start', stopAuto);

  const resize = () => {
    const w = container.clientWidth || 600;
    const h = container.clientHeight || 400;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const clock = new THREE.Clock();
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    const t = clock.getElapsedTime();
    const tick = group.userData.tick as ((time: number) => void) | undefined;
    if (tick) tick(t);
    if (kind !== 'hero') group.rotation.y += 0.0016;
    controls.update();
    renderer.render(scene, camera);
  };
  loop();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    controls.removeEventListener('start', stopAuto);
    controls.dispose();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const materials = mesh.material
        ? Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]
        : [];
      materials.forEach((m) => m.dispose());
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
}

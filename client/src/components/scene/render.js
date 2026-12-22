import {
  AmbientLight,
  CanvasTexture,
  LinearFilter,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { face, roundRect, surfaces } from './art';

function outline({ w, h, r }) {
  const s = new Shape(),
    x = w / 2,
    y = h / 2;
  if (!r) {
    s.moveTo(0, y);
    for (const [a, b] of [
      [x, 0],
      [0, -y],
      [-x, 0],
      [0, y],
    ])
      s.quadraticCurveTo(0, 0, a, b);
  } else {
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y);
    s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r);
    s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y);
    s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r);
    s.quadraticCurveTo(-x, -y, -x + r, -y);
  }
  return s;
}
function shadow({ w, h, r, depth }) {
  const pad = depth * 3;
  const canvas = document.createElement('canvas');
  canvas.width = w + 2 * pad;
  canvas.height = h + 2 * pad;
  const c = canvas.getContext('2d');
  c.filter = 'blur(' + depth * 1.1 + 'px)';
  c.fillStyle = '#241866';
  c.beginPath();
  roundRect(c, pad, pad, w, h, r);
  c.fill();
  return canvas;
}
function texture(image) {
  const t = new CanvasTexture(image);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  return t;
}

export function createScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new Scene(),
    root = new Group(),
    camera = new PerspectiveCamera(30, 1, 10, 3000);
  camera.position.z = 1100;
  const sun = new DirectionalLight(0xfffaff, 2.5);
  sun.position.set(-2, 4, 4);
  scene.add(root, sun, new AmbientLight(0xeceaff, 1.7));
  const textures = new Set(),
    base = surfaces(true);
  const parts = surfaces(false).map((item, i) => {
    const { x, y, z, w, h, r, angle, edge, depth, id } = item;
    const group = new Group();
    const bevel = r ? 2 : 1;
    const body = new Mesh(
      new ExtrudeGeometry(outline(item), {
        depth,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 3,
        curveSegments: 9,
      }),
      new MeshStandardMaterial({ color: edge, roughness: 0.42 }),
    );
    body.position.z = -depth - bevel;
    const first = texture(face(item));
    const last = ['paper', 'two', 'ring'].includes(id) ? texture(face(base[i])) : first;
    textures.add(first);
    textures.add(last);
    const panel = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ map: first, transparent: true, depthWrite: false }),
    );
    panel.position.z = 0.4;
    panel.renderOrder = 2 * i + 1;
    group.add(body, panel);
    if (r) {
      const img = shadow(item),
        map = texture(img);
      textures.add(map);
      const shade = new Mesh(
        new PlaneGeometry(img.width, img.height),
        new MeshBasicMaterial({ map, transparent: true, opacity: 0.19, depthWrite: false }),
      );
      shade.position.set(1, -depth, -depth - 4);
      shade.renderOrder = 2 * i;
      group.add(shade);
    }
    group.position.set(x, -y, z);
    group.rotation.z = -angle;
    root.add(group);
    return { group, item, panel, first, last };
  });
  let mx = 0,
    my = 0,
    px = 0,
    py = 0,
    scroll = 0,
    frame = 0,
    time = 0,
    previous = 0,
    slowFrames = 0,
    reducedQuality = false,
    playing = false;
  const container = canvas.parentElement;
  function pointer(e) {
    if (e.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    mx = (e.clientX - rect.left) / rect.width - 0.5;
    my = (e.clientY - rect.top) / rect.height - 0.5;
  }
  function reset() {
    mx = my = 0;
  }
  function onScroll() {
    scroll = Math.max(-1, Math.min(1, -canvas.getBoundingClientRect().top / window.innerHeight));
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(reducedQuality ? 0.85 : Math.min(window.devicePixelRatio, w < 540 ? 1.25 : 1.7));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = (360 / Math.PI) * Math.atan(Math.max(540, 620 / camera.aspect) / 2200);
    camera.updateProjectionMatrix();
    onScroll();
  }
  function draw(now) {
    if (!playing) return;
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.08, (now - previous) / 1000);
    if (!reducedQuality) {
      slowFrames = dt > 0.065 ? slowFrames + 1 : 0;
      if (slowFrames >= 8) {
        reducedQuality = true;
        size();
      }
    }
    if (dt < 1 / 32) return;
    time += dt;
    previous = now;
    const k = 1 - Math.exp(-6 * dt);
    px += (mx - px) * k;
    py += (my - py) * k;
    root.rotation.y = -0.17 + px * 0.33;
    root.rotation.x += (-0.12 + py * 0.23 + scroll * 0.14 - root.rotation.x) * k;
    root.position.y = 4 * Math.sin(time * 1.3);
    const phase = time % 9;
    const done = phase >= 2.2;
    for (const { group, item, panel, first, last } of parts) {
      panel.material.map = done ? last : first;
      if (item.z > 40) group.position.y = -item.y + 6 * Math.sin(time * 1.45 + item.x);
      if (item.id === 'two' || item.id === 'ring') {
        const pulse = Math.exp(-(((phase - 2.2) * 5) ** 2));
        group.position.z = item.z + pulse * 16;
        group.scale.setScalar(1 + pulse * 0.035);
      }
    }
    renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(size);
  observer.observe(container);
  size();
  canvas.addEventListener('pointermove', pointer);
  canvas.addEventListener('pointerleave', reset);
  window.addEventListener('scroll', onScroll, { passive: true });
  return {
    play(value) {
      if (value === playing) return;
      playing = value;
      if (value) {
        previous = performance.now() - 40;
        draw(performance.now());
      } else cancelAnimationFrame(frame);
    },
    dispose() {
      playing = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      canvas.removeEventListener('pointermove', pointer);
      canvas.removeEventListener('pointerleave', reset);
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

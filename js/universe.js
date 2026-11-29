// "Data Universe": one particle system that morphs globe -> scatter plot -> histogram -> focal point
import * as THREE from "three";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
function randn() {
  // Box–Muller
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}

const GLOBE_R = 2.3;
function latLon(lat, lon, r = GLOBE_R) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

const CITIES = {
  hamburg: { lat: 53.55, lon: 9.99 },
  bangalore: { lat: 12.97, lon: 77.59 },
  hyderabad: { lat: 17.38, lon: 78.48 },
};

export function createUniverse(canvas, { reduced = false, labels = {} } = {}) {
  const mobile = window.matchMedia("(max-width: 900px)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  const pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
  renderer.setPixelRatio(pr);
  // Size from the canvas's real on-screen box (not innerWidth/innerHeight): on phones the
  // address bar makes innerHeight differ from the CSS height, which stretched the globe.
  let W = canvas.clientWidth || window.innerWidth;
  let H = canvas.clientHeight || window.innerHeight;
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  camera.position.set(0, 0, 9);

  const root = new THREE.Group();
  scene.add(root);

  // ---------- particle roles ----------
  const N = mobile ? 2600 : 6500;
  const nA = Math.floor(N * 0.14); // saffron accents
  const nX = Math.floor(N * 0.1); // structure (rings / axes)
  const isA = (i) => i < nA;
  const isX = (i) => i >= nA && i < nA + nX;

  // ---------- shapes ----------
  // 0. Globe (+ orbit ring)
  const globe = new Float32Array(N * 3);
  const perm = Array.from({ length: N }, (_, i) => i).sort(() => Math.random() - 0.5);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const ringTilt = 0.42;
  for (let i = 0; i < N; i++) {
    let x, y, z;
    if (isX(i)) {
      const a = Math.random() * TAU;
      const r = 3.05 + Math.random() * 0.45;
      const rx = Math.cos(a) * r, rz = Math.sin(a) * r;
      x = rx; y = -rz * Math.sin(ringTilt) + randn() * 0.02; z = rz * Math.cos(ringTilt);
    } else {
      const k = perm[i];
      const yy = 1 - (2 * (k + 0.5)) / N;
      const rr = Math.sqrt(1 - yy * yy);
      const th = k * golden;
      const r = GLOBE_R * (1 + (Math.random() - 0.5) * 0.012);
      x = Math.cos(th) * rr * r; y = yy * r; z = Math.sin(th) * rr * r;
    }
    globe.set([x, y, z], i * 3);
  }

  // 1. Scatter plot + regression line + axes
  const scatter = new Float32Array(N * 3);
  const SLOPE = 0.55;
  for (let i = 0; i < N; i++) {
    let x, y, z;
    if (isA(i)) {
      x = lerp(-3.1, 3.1, i / nA); y = SLOPE * x + randn() * 0.012; z = 0;
    } else if (isX(i)) {
      const j = i - nA;
      if (j % 2 === 0) { x = lerp(-3.4, 3.4, Math.random()); y = -2.25; }
      else { x = -3.4; y = lerp(-2.25, 2.3, Math.random()); }
      z = 0;
    } else {
      x = clamp(randn() * 1.25, -3.2, 3.2);
      y = clamp(SLOPE * x + randn() * 0.5, -2.1, 2.2);
      z = randn() * 0.25;
    }
    scatter.set([x, y, z], i * 3);
  }

  // 2. Histogram of a normal distribution (bars)
  const bars = new Float32Array(N * 3);
  const BINS = 15, BW = 0.32, BASE = -1.9, HMAX = 3.7;
  const heights = Array.from({ length: BINS }, (_, k) => HMAX * Math.exp(-((k - 7) ** 2) / (2 * 3.1 ** 2)) + 0.12);
  const binX = (k) => lerp(-3.4, 3.4, k / (BINS - 1));
  for (let i = 0; i < N; i++) {
    const k = Math.floor(Math.random() * BINS);
    let x = binX(k) + (Math.random() - 0.5) * BW, y, z = (Math.random() - 0.5) * BW;
    if (isA(i)) y = BASE + heights[k];
    else if (isX(i)) { x = lerp(-3.7, 3.7, Math.random()); y = BASE - 0.12; z = 0; }
    else y = BASE + Math.random() * heights[k];
    bars.set([x, y, z], i * 3);
  }

  // 3. Focal point with orbit halos
  const focal = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    let x, y, z;
    const core = isA(i) || (!isX(i) && Math.random() < 0.28);
    if (core) {
      x = randn() * 0.13; y = randn() * 0.13; z = randn() * 0.13;
    } else {
      const a = Math.random() * TAU;
      const r = isX(i) ? 3.6 + randn() * 0.04 : 2.4 + randn() * 0.06;
      const tilt = isX(i) ? -0.25 : 1.15;
      const rx = Math.cos(a) * r, rz = Math.sin(a) * r;
      x = rx; y = rz * Math.sin(tilt) * 0.5; z = rz * Math.cos(tilt);
    }
    focal.set([x, y, z], i * 3);
  }

  const shapes = [globe, scatter, bars, focal];

  // ---------- attributes ----------
  const positions = new Float32Array(globe);
  const colors = new Float32Array(N * 3);
  const sizes = new Float32Array(N);
  const delays = new Float32Array(N);
  const cSaffron = new THREE.Color("#ff9f43");
  const cBlue = new THREE.Color("#4f8cff");
  const cCyan = new THREE.Color("#7ee0ff");
  const cDim = new THREE.Color("#8d9bbd");
  const tmp = new THREE.Color();
  for (let i = 0; i < N; i++) {
    if (isA(i)) { tmp.copy(cSaffron).offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.1); sizes[i] = 1.35; }
    else if (isX(i)) { tmp.copy(cDim).multiplyScalar(0.7); sizes[i] = 0.75; }
    else { tmp.copy(cBlue).lerp(cCyan, Math.random() * 0.8); sizes[i] = 0.55 + Math.random() * 0.65; }
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    delays[i] = Math.random() * 0.35;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSize: { value: mobile ? 3.4 : 3.8 },
      uPR: { value: pr },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      uniform float uSize, uPR, uTime;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.78 + 0.22 * sin(uTime * 1.7 + position.x * 3.1 + position.y * 2.3 + position.z * 1.7);
        gl_PointSize = uSize * aSize * uPR * tw * (9.0 / -mv.z);
        vColor = aColor;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vColor, a * a * uOpacity);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  root.add(points);

  // ---------- arcs + city markers (globe stage only) ----------
  const globeExtras = new THREE.Group();
  root.add(globeExtras);
  const cityVec = {};
  for (const [k, c] of Object.entries(CITIES)) cityVec[k] = latLon(c.lat, c.lon, GLOBE_R * 1.005);

  const markerMat = new THREE.MeshBasicMaterial({ color: 0xffb46b, transparent: true });
  const markers = {};
  for (const k of Object.keys(CITIES)) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(k === "hamburg" ? 0.06 : 0.045, 16, 16), markerMat);
    m.position.copy(cityVec[k]);
    globeExtras.add(m);
    markers[k] = m;
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.1, 32),
      new THREE.MeshBasicMaterial({ color: 0xffb46b, transparent: true, side: THREE.DoubleSide })
    );
    halo.position.copy(cityVec[k]);
    halo.lookAt(cityVec[k].clone().multiplyScalar(2));
    globeExtras.add(halo);
    m.userData.halo = halo;
  }

  const arcs = [];
  for (const from of ["bangalore", "hyderabad"]) {
    const a = cityVec[from], b = cityVec.hamburg;
    const mid = a.clone().add(b).normalize().multiplyScalar(GLOBE_R * 1.55);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const pts = curve.getPoints(90);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffa24d, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
    globeExtras.add(line);
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
    globeExtras.add(pulse);
    arcs.push({ line, curve, pulse, offset: from === "hyderabad" ? 0.45 : 0 });
  }

  // ---------- stage layout ----------
  const layout = mobile
    ? { x: [0, 0, 0, 0], y: [1.35, 0, -0.2, 0], s: [0.62, 0.52, 0.5, 0.72], o: [0.8, 0.45, 0.4, 1] }
    : { x: [2.55, 0.9, 0, 0], y: [0, 0, -0.2, 0], s: [1, 0.95, 1, 1], o: [1, 0.5, 0.42, 1] };
  const stageVal = (arr, p) => {
    const i = Math.min(Math.floor(p), arr.length - 2);
    return lerp(arr[i], arr[i + 1], smooth(clamp(p - i, 0, 1)));
  };

  // ---------- state ----------
  let targetP = 0, p = 0, spin = 0;
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  let running = true;
  let last = performance.now();
  const worldPos = new THREE.Vector3();
  const center = new THREE.Vector3();
  const camDir = new THREE.Vector3();

  function updateLabels(globeAmt) {
    for (const [k, el] of Object.entries(labels)) {
      if (!el || !markers[k]) continue;
      markers[k].getWorldPosition(worldPos);
      root.getWorldPosition(center);
      const normal = worldPos.clone().sub(center).normalize();
      camDir.copy(camera.position).sub(worldPos).normalize();
      const facing = normal.dot(camDir);
      const v = worldPos.clone().project(camera);
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      const vis = clamp((facing - 0.05) * 5, 0, 1) * globeAmt;
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
      el.style.opacity = vis.toFixed(3);
    }
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    p += (targetP - p) * (reduced ? 1 : 0.075);
    if (Math.abs(targetP - p) < 0.0005) p = targetP;
    const seg = Math.min(Math.floor(p), 2);
    const f = p - seg;
    const globeAmt = 1 - clamp(p, 0, 1);

    if (!reduced) spin += dt * 0.12 * (0.25 + globeAmt);
    const cs = Math.cos(spin), sn = Math.sin(spin);
    const A = shapes[seg], B = shapes[seg + 1];
    const t = now * 0.001;

    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      let ax = A[i3], ay = A[i3 + 1], az = A[i3 + 2];
      if (seg === 0) { const rx = ax * cs - az * sn; az = ax * sn + az * cs; ax = rx; }
      const lt = smooth(clamp((f - delays[i]) / 0.65, 0, 1));
      let x = ax + (B[i3] - ax) * lt;
      let y = ay + (B[i3 + 1] - ay) * lt;
      let z = az + (B[i3 + 2] - az) * lt;
      if (!reduced && p > 0.02) {
        const amp = 0.025 * clamp(p, 0, 1);
        y += Math.sin(t * 0.9 + i * 0.37) * amp;
        x += Math.cos(t * 0.7 + i * 0.21) * amp;
      }
      if (seg === 2 && !reduced) {
        // slow orbit of the focal halos
        const w = lt * 0.15 * Math.sin(t * 0.2);
        const rx = x * Math.cos(w) - z * Math.sin(w); z = x * Math.sin(w) + z * Math.cos(w); x = rx;
      }
      positions[i3] = x; positions[i3 + 1] = y; positions[i3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;

    // globe extras follow the globe spin and fade out
    globeExtras.rotation.y = -spin;
    globeExtras.visible = globeAmt > 0.01;
    markerMat.opacity = globeAmt;
    arcs.forEach((a) => {
      const k = reduced ? 1 : ((t * 0.35 + a.offset) % 1.3) / 1.0;
      const drawn = clamp(k, 0, 1);
      a.line.geometry.setDrawRange(0, Math.max(2, Math.floor(drawn * 91)));
      a.line.material.opacity = 0.9 * globeAmt * (k > 1 ? 1 - (k - 1) / 0.3 : 1);
      a.curve.getPoint(drawn, a.pulse.position);
      a.pulse.material.opacity = globeAmt * (k < 1 ? 1 : 0);
    });
    for (const m of Object.values(markers)) {
      const h = m.userData.halo;
      const s = reduced ? 1.4 : 1 + ((t * 0.8) % 1) * 2.2;
      h.scale.setScalar(s);
      h.material.opacity = globeAmt * (reduced ? 0.6 : 1 - ((t * 0.8) % 1));
    }

    // layout, mouse tilt, opacity
    mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;
    root.position.x = stageVal(layout.x, p);
    root.position.y = stageVal(layout.y, p);
    root.scale.setScalar(stageVal(layout.s, p));
    root.rotation.y = mx * 0.28;
    root.rotation.x = my * 0.16 + (seg === 0 ? 0.18 * globeAmt : 0);
    mat.uniforms.uOpacity.value = stageVal(layout.o, p);
    mat.uniforms.uTime.value = reduced ? 0 : t;

    updateLabels(globeAmt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function onResize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w; H = h;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
  }
  if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(canvas);
  else window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) running = false;
    else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  });

  return {
    setProgress(v) { targetP = clamp(v, 0, 3); },
    setPointer(x, y) { tmx = x; tmy = y; },
  };
}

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
  // (time & effort on x, results on y; the cloud keeps flowing along the time axis)
  const scatter = new Float32Array(N * 3);
  const SLOPE = 0.55;
  const sBaseX = new Float32Array(N), sResid = new Float32Array(N);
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
      sResid[i] = randn() * 0.5;
      y = clamp(SLOPE * x + sResid[i], -2.1, 2.2);
      z = randn() * 0.25;
    }
    sBaseX[i] = x;
    scatter.set([x, y, z], i * 3);
  }
  // Live line chart: a jagged series (random walk, drifting upwards) streams in from the right
  // like a market feed; a new point every TICK seconds, everything slides left, the tip is live.
  const LM = 42, LX0 = -3.1, LX1 = 3.1, LDX = (LX1 - LX0) / (LM - 1), TICK = 0.42;
  const series = [0];
  for (let j = 1; j <= LM; j++) series.push(series[j - 1] + 0.16 + randn());
  let lineTicks = 0, lineLo = Math.min(...series), lineHi = Math.max(...series);
  const nHead = Math.min(40, nA >> 3);
  const headOff = Array.from({ length: nHead }, () => [randn() * 0.05, randn() * 0.05]);
  const lineAt = (x, phase) => {
    const idx = clamp((x - LX0) / LDX + phase, 0, LM - 0.0001);
    const i0 = Math.floor(idx), f = idx - i0;
    const v = lerp(series[i0], series[i0 + 1], f);
    return lerp(-1.9, 2.1, (v - lineLo) / (lineHi - lineLo || 1));
  };
  function flowScatter(t) {
    // new points arrive on a fixed clock, so the line and the dots slide at the same speed
    const ticks = Math.floor(t / TICK);
    let add = Math.min(ticks - lineTicks, LM);
    if (lineTicks === 0) add = 0;
    lineTicks = ticks;
    while (add-- > 0) { series.shift(); series.push(series[series.length - 1] + 0.16 + randn()); }
    const phase = t / TICK - ticks;
    let lo = Infinity, hi = -Infinity;
    for (const v of series) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    lineLo += (lo - lineLo) * 0.05; lineHi += (hi - lineHi) * 0.05;

    for (let i = 0; i < nA; i++) { // the saffron line, with a glowing live tip
      if (i < nHead) {
        const pulse = 0.6 + 0.4 * Math.sin(t * 5);
        scatter[i * 3] = LX1 + headOff[i][0] * pulse;
        scatter[i * 3 + 1] = lineAt(LX1, phase) + headOff[i][1] * pulse;
        continue;
      }
      const x = lerp(LX0, LX1, (i - nHead) / (nA - nHead));
      scatter[i * 3] = x;
      scatter[i * 3 + 1] = lineAt(x, phase);
    }
    const speed = LDX / TICK;
    for (let i = nA + nX; i < N; i++) { // the dots ride along with the data
      const x = ((((sBaseX[i] + 3.2 - t * speed) % 6.4) + 6.4) % 6.4) - 3.2;
      scatter[i * 3] = x;
      scatter[i * 3 + 1] = clamp(lineAt(clamp(x, LX0, LX1), phase) + sResid[i] * 0.55, -2.1, 2.35);
    }
  }
  flowScatter(0);

  // 2. Live candlestick chart (price moving up and down over time)
  const bars = new Float32Array(N * 3);
  const K = 14, CX0 = -3.1, CX1 = 3.3, CW = (CX1 - CX0) / (K - 1), BODY = 0.3;
  const cK = new Uint8Array(N), cU = new Float32Array(N), cW = new Float32Array(N), cZ = new Float32Array(N);
  const candleUp = new Uint8Array(K);
  for (let i = 0; i < N; i++) {
    cK[i] = i % K;
    cU[i] = Math.random();
    cW[i] = isA(i) ? randn() * 0.01 : Math.random() - 0.5;
    cZ[i] = isA(i) ? 0 : (Math.random() - 0.5) * BODY * 0.6;
    if (isX(i)) { // axes
      const j = i - nA;
      const x = j % 2 === 0 ? lerp(-3.6, 3.7, Math.random()) : -3.6;
      const y = j % 2 === 0 ? -2.3 : lerp(-2.3, 2.4, Math.random());
      bars.set([x, y, 0], i * 3);
    }
  }
  // Live market feed: real open/high/low/close candles from a random walk. The last candle
  // is live (its price keeps ticking and stretches its wick); every couple of seconds it closes,
  // a new one opens and the chart slides one candle to the left.
  const o = new Float32Array(K), c = new Float32Array(K), hi = new Float32Array(K), lo = new Float32Array(K);
  {
    let prev = 0;
    for (let k = 0; k < K; k++) {
      o[k] = prev; c[k] = prev + randn() + 0.05;
      hi[k] = Math.max(o[k], c[k]) + Math.abs(randn()) * 0.45;
      lo[k] = Math.min(o[k], c[k]) - Math.abs(randn()) * 0.45;
      prev = c[k];
    }
    o[K - 1] = c[K - 1] = hi[K - 1] = lo[K - 1] = c[K - 2]; // the live candle starts flat
  }
  let liveTarget = c[K - 1], nextSub = 0, nextClose = 0, slide = 0, lastCandleT = 0;
  let pLo = Math.min(...lo), pHi = Math.max(...hi);
  function moveCandles(t) {
    const dt = clamp(t - lastCandleT, 0, 0.1);
    lastCandleT = t;
    const L = K - 1;
    if (t > nextSub) { liveTarget += randn() * 0.32; nextSub = t + 0.11; }
    c[L] += (liveTarget - c[L]) * 0.25;
    hi[L] = Math.max(hi[L], c[L]); lo[L] = Math.min(lo[L], c[L]);
    if (t > nextClose) {
      if (nextClose) { // close the live candle, open a new one
        for (let k = 0; k < L; k++) { o[k] = o[k + 1]; c[k] = c[k + 1]; hi[k] = hi[k + 1]; lo[k] = lo[k + 1]; }
        o[L] = c[L] = hi[L] = lo[L] = liveTarget = c[L - 1];
        slide = 1;
      }
      nextClose = t + 1.4 + Math.random() * 0.9;
    }
    slide = Math.max(0, slide - dt * 3.2);
    const sl = smooth(slide);
    let mn = Infinity, mx = -Infinity;
    for (let k = 0; k < K; k++) { mn = Math.min(mn, lo[k]); mx = Math.max(mx, hi[k]); candleUp[k] = c[k] >= o[k] ? 1 : 0; }
    pLo += (mn - pLo) * 0.06; pHi += (mx - pHi) * 0.06;
    const Y = (v) => lerp(-2.0, 2.25, (v - pLo) / (pHi - pLo || 1));
    for (let i = 0; i < N; i++) {
      if (isX(i)) continue;
      const k = cK[i], cx = CX0 + (k + sl) * CW;
      let x, y;
      if (isA(i)) { x = cx + cW[i]; y = lerp(Y(lo[k]), Y(hi[k]), cU[i]); } // wick
      else {
        const b0 = Y(Math.min(o[k], c[k])), b1 = Math.max(Y(Math.max(o[k], c[k])), b0 + 0.05);
        x = cx + cW[i] * BODY; y = lerp(b0, b1, cU[i]);
      }
      bars[i * 3] = x; bars[i * 3 + 1] = y; bars[i * 3 + 2] = cZ[i];
    }
  }
  moveCandles(0);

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
    else if (isX(i)) { tmp.copy(cDim).multiplyScalar(0.7); sizes[i] = 0.85; }
    else { tmp.copy(cBlue).lerp(cCyan, Math.random() * 0.8); sizes[i] = 0.55 + Math.random() * 0.65; }
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    delays[i] = Math.random() * 0.35;
  }

  const baseColors = new Float32Array(colors);
  const upCol = new THREE.Color("#7ee0ff"), downCol = new THREE.Color("#ff9f43");
  const axisCol = new THREE.Color("#c8d7ff");
  let lastTint = 0;
  function tintStages(amt, axisAmt) {
    // candles take an up (cyan) or down (saffron) colour while the chart is on screen,
    // and the x / y axes brighten for the two charts
    if (amt < 0.001 && axisAmt < 0.001 && lastTint < 0.001) return;
    lastTint = amt + axisAmt;
    const m = amt * 0.9, ma = axisAmt * 0.85;
    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      if (isX(i)) {
        colors[i3] = baseColors[i3] + (axisCol.r - baseColors[i3]) * ma;
        colors[i3 + 1] = baseColors[i3 + 1] + (axisCol.g - baseColors[i3 + 1]) * ma;
        colors[i3 + 2] = baseColors[i3 + 2] + (axisCol.b - baseColors[i3 + 2]) * ma;
        continue;
      }
      const tc = candleUp[cK[i]] ? upCol : downCol;
      colors[i3] = baseColors[i3] + (tc.r - baseColors[i3]) * m;
      colors[i3 + 1] = baseColors[i3 + 1] + (tc.g - baseColors[i3 + 1]) * m;
      colors[i3 + 2] = baseColors[i3 + 2] + (tc.b - baseColors[i3 + 2]) * m;
    }
    geo.attributes.aColor.needsUpdate = true;
  }

  // axis labels for the two charts (HTML, placed over the 3D axes, behind the page content)
  const axisLayer = document.createElement("div");
  axisLayer.className = "axis-labels";
  axisLayer.setAttribute("aria-hidden", "true");
  document.body.appendChild(axisLayer);
  const AXES = [
    { stage: 1, text: "Time & effort →", at: [3.4, -2.5], align: "right" },
    { stage: 1, text: "Results ↑", at: [-3.4, 2.62], align: "left" },
    { stage: 2, text: "Time →", at: [3.7, -2.55], align: "right" },
    { stage: 2, text: "Price ↑", at: [-3.6, 2.72], align: "left" },
  ].map((a) => {
    const el = document.createElement("span");
    el.className = "axis-label";
    el.textContent = a.text;
    axisLayer.appendChild(el);
    return { ...a, el, v: new THREE.Vector3() };
  });
  function updateAxes() {
    root.updateMatrixWorld();
    for (const a of AXES) {
      const amt = clamp(1 - Math.abs(p - a.stage) * 1.8, 0, 1);
      a.el.style.opacity = (amt * 0.85).toFixed(3);
      if (amt <= 0) continue;
      a.v.set(a.at[0], a.at[1], 0).applyMatrix4(root.matrixWorld).project(camera);
      let sx = (a.v.x * 0.5 + 0.5) * W;
      const sy = (-a.v.y * 0.5 + 0.5) * H;
      const wpx = a.el.offsetWidth;
      if (a.align === "right") sx = Math.min(sx, W - 12) - wpx;
      else sx = Math.max(sx, 12);
      a.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    }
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

  // ---------- map hints: India and the EU as faint constellations on the globe ----------
  // Rough [lon, lat] outlines: a hint of the shapes, not a precise map.
  const REGIONS = [
    { color: "#ff9f43", fill: 150, pts: [ // India
      [68.2, 23.7], [70.0, 20.9], [72.6, 22.2], [72.9, 19.0], [73.8, 15.5], [74.8, 12.9], [76.3, 9.9], [77.5, 8.1],
      [78.2, 8.9], [79.8, 10.3], [80.3, 13.1], [80.1, 15.5], [82.3, 16.6], [84.9, 19.3], [86.8, 20.6], [89.0, 21.9],
      [88.8, 24.3], [88.9, 26.3], [89.8, 26.0], [92.0, 25.2], [92.5, 23.5], [92.6, 21.9], [94.2, 23.9], [95.2, 26.0],
      [97.2, 27.9], [96.0, 29.3], [94.0, 28.9], [92.0, 27.8], [89.8, 26.8], [88.1, 26.6], [85.0, 26.6], [83.0, 27.4],
      [80.1, 28.8], [81.0, 30.2], [79.0, 31.3], [78.8, 32.8], [79.5, 35.0], [77.8, 35.6], [74.6, 37.0], [73.5, 34.5],
      [74.3, 32.5], [74.6, 31.0], [71.0, 28.0], [70.0, 27.5], [69.5, 26.0], [70.5, 25.0],
    ] },
    { color: "#7ea6ff", fill: 240, pts: [ // EU mainland
      [-9.3, 43.0], [-8.9, 37.0], [-6.0, 36.2], [-2.0, 36.7], [0.2, 38.8], [3.2, 41.9], [3.1, 43.1], [6.5, 43.1],
      [8.9, 44.4], [10.5, 43.0], [12.3, 41.7], [15.6, 40.1], [15.7, 38.0], [16.6, 38.4], [17.1, 39.4], [16.5, 40.4],
      [18.5, 40.1], [16.0, 41.9], [13.6, 43.6], [12.3, 45.3], [13.7, 45.6], [15.0, 45.2], [16.5, 43.5], [18.5, 42.5],
      [19.4, 44.9], [22.7, 44.2], [22.4, 42.3], [21.0, 40.9], [20.0, 39.6], [21.6, 36.8], [23.0, 36.5], [24.0, 38.0],
      [22.9, 40.4], [26.0, 40.8], [28.0, 41.9], [28.6, 43.7], [29.7, 45.2], [28.2, 45.5], [26.6, 48.2], [22.6, 49.1],
      [24.1, 50.8], [23.6, 52.6], [23.5, 53.9], [26.6, 55.6], [28.2, 56.1], [27.4, 57.6], [28.0, 59.4], [23.5, 59.2],
      [21.6, 57.5], [21.0, 56.0], [21.1, 55.2], [18.5, 54.7], [14.2, 53.9], [12.0, 54.2], [10.0, 54.8], [8.6, 57.1],
      [8.1, 55.5], [8.6, 53.9], [7.0, 53.5], [4.8, 52.9], [3.4, 51.4], [1.6, 50.9], [-1.6, 49.6], [-4.7, 48.4],
      [-1.2, 46.2], [-1.8, 43.4], [-3.8, 43.5], [-8.0, 43.7],
    ] },
    { color: "#7ea6ff", fill: 90, pts: [ // Sweden + Finland
      [13.0, 55.4], [14.3, 55.6], [16.4, 56.6], [16.6, 57.9], [18.9, 59.9], [17.2, 61.0], [17.6, 62.6], [21.2, 64.5],
      [22.3, 65.8], [25.4, 65.0], [21.5, 62.9], [21.4, 61.0], [22.9, 59.9], [25.4, 60.3], [27.9, 60.6], [29.7, 61.5],
      [31.5, 62.9], [29.9, 67.6], [28.9, 69.0], [27.0, 70.0], [21.0, 69.0], [18.0, 68.5], [14.5, 65.5], [12.2, 63.6],
      [12.5, 61.0], [11.9, 59.3], [11.2, 58.9], [11.9, 57.7], [12.6, 56.0],
    ] },
    { color: "#7ea6ff", fill: 14, pts: [ // Ireland
      [-6.4, 52.2], [-6.0, 53.3], [-6.3, 54.0], [-7.3, 54.1], [-8.3, 55.2], [-10.0, 54.2], [-9.9, 53.4], [-10.3, 51.8],
      [-9.4, 51.5], [-8.2, 51.8],
    ] },
  ];
  const inside = (lon, lat, poly) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const mapGroup = new THREE.Group();
  globeExtras.add(mapGroup);
  // globe centre in view space: the map fades out on the side facing away from the camera
  const mapCenter = { value: new THREE.Vector3() };
  const mapLineMats = [];
  const mapPos = [], mapCol = [], mapSize = [];
  for (const reg of REGIONS) {
    const col = new THREE.Color(reg.color);
    const P = reg.pts;
    // constellation outline: thin line through the outline "stars"
    const linePts = [];
    for (let i = 0; i < P.length; i++) {
      const [a0, a1] = P[i], [b0, b1] = P[(i + 1) % P.length];
      for (let s = 0; s < 3; s++) linePts.push(latLon(lerp(a1, b1, s / 3), lerp(a0, b0, s / 3), GLOBE_R * 1.012));
    }
    const lm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: col }, uOpacity: { value: 0.3 }, uCenter: mapCenter },
      vertexShader: /* glsl */ `
        uniform vec3 uCenter;
        varying float vFace;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          vFace = smoothstep(0.0, 0.3, dot(normalize(mv.xyz - uCenter), normalize(-mv.xyz)));
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vFace;
        void main() { gl_FragColor = vec4(uColor, uOpacity * vFace); }`,
    });
    const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(linePts), lm);
    loop.renderOrder = 2;
    mapGroup.add(loop);
    mapLineMats.push(lm);
    // outline stars (every other vertex, brighter)
    P.forEach(([lon, lat], i) => {
      if (i % 2) return;
      mapPos.push(...latLon(lat, lon, GLOBE_R * 1.014).toArray());
      mapCol.push(col.r, col.g, col.b);
      mapSize.push(1.5);
    });
    // sparse fill so the shape reads as land
    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
    for (const [lon, lat] of P) { minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon); minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat); }
    let placed = 0, guard = 0;
    while (placed < reg.fill && guard++ < reg.fill * 40) {
      const lon = lerp(minLon, maxLon, Math.random()), lat = lerp(minLat, maxLat, Math.random());
      if (!inside(lon, lat, P)) continue;
      mapPos.push(...latLon(lat, lon, GLOBE_R * 1.008).toArray());
      mapCol.push(col.r * 0.8, col.g * 0.8, col.b * 0.8);
      mapSize.push(0.55 + Math.random() * 0.4);
      placed++;
    }
  }
  const mapGeo = new THREE.BufferGeometry();
  mapGeo.setAttribute("position", new THREE.Float32BufferAttribute(mapPos, 3));
  mapGeo.setAttribute("aColor", new THREE.Float32BufferAttribute(mapCol, 3));
  mapGeo.setAttribute("aSize", new THREE.Float32BufferAttribute(mapSize, 1));
  const mapMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSize: mat.uniforms.uSize, uPR: mat.uniforms.uPR, uTime: mat.uniforms.uTime, uOpacity: { value: 1 }, uCenter: mapCenter },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      uniform float uSize, uPR, uTime;
      uniform vec3 uCenter;
      varying vec3 vColor;
      varying float vFace;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vFace = smoothstep(0.0, 0.3, dot(normalize(mv.xyz - uCenter), normalize(-mv.xyz)));
        float tw = 0.75 + 0.25 * sin(uTime * 1.7 + position.x * 3.1 + position.y * 2.3);
        gl_PointSize = uSize * aSize * uPR * tw * (9.0 / -mv.z);
        vColor = aColor;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vFace;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vColor, a * a * uOpacity * vFace);
      }`,
  });
  const mapPoints = new THREE.Points(mapGeo, mapMat);
  mapPoints.renderOrder = 2;
  mapGroup.add(mapPoints);

  // ---------- stage layout ----------
  const layout = mobile
    ? { x: [0, 0, 0, 0], y: [1.35, 0, -0.1, 0], s: [0.62, 0.5, 0.48, 0.72], o: [0.8, 0.55, 0.55, 1] }
    : { x: [2.55, 0.9, 0, 0], y: [0, 0, -0.1, 0], s: [1, 0.95, 0.95, 1], o: [1, 0.62, 0.62, 1] };
  const stageVal = (arr, p) => {
    const i = Math.min(Math.floor(p), arr.length - 2);
    return lerp(arr[i], arr[i + 1], smooth(clamp(p - i, 0, 1)));
  };

  // ---------- state ----------
  // start with Europe and India facing the visitor (the globe sits right of the camera, so aim slightly left)
  let targetP = 0, p = 0, spin = mobile ? 2.5 : 2.7;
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
      // fade out before the label reaches a screen edge, so it never shows up half cut off
      if (!el._w) el._w = el.offsetWidth;
      const room = Math.min(sx - 8, W - (sx + (el._w || 120)) - 8, sy - 8, H - sy - 24);
      const edge = clamp(room / 36, 0, 1);
      const vis = clamp((facing - 0.05) * 5, 0, 1) * globeAmt * edge;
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
    if (!reduced) {
      if (p > 0.02 && p < 2.1) flowScatter(t);
      if (p > 1.02) moveCandles(t);
    }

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
    const breathe = reduced ? 1 : 0.8 + 0.2 * Math.sin(t * 1.3);
    mapLineMats.forEach((m) => (m.uniforms.uOpacity.value = 0.5 * globeAmt * breathe));
    mapCenter.value.setFromMatrixPosition(mapGroup.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    mapMat.uniforms.uOpacity.value = 0.9 * globeAmt;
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

    tintStages(clamp(1 - Math.abs(p - 2) * 1.5, 0, 1), clamp((p - 0.4) * 1.6, 0, 1) * clamp((2.6 - p) * 1.6, 0, 1));
    updateLabels(globeAmt);
    updateAxes();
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

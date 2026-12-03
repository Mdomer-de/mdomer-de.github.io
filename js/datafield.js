// Background "data field": a slow constellation of stars, live mini charts and formulas
// drifting upwards behind the 3D universe. Plain Canvas 2D, decorative only.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const ease = (t) => 1 - Math.pow(1 - t, 3);
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}

const BLUE = "79,140,255", CYAN = "126,224,255", SAFFRON = "255,159,67", WHITE = "214,224,255";
const MONO = '"JetBrains Mono", ui-monospace, monospace';

// Formulas: economics, statistics and risk. "{...}" parts are live numbers that keep recalculating.
const FORMULAS = [
  "σ = √( Σ(xᵢ − μ)² / (n − 1) )",
  "β = Cov(rᵢ, rₘ) / Var(rₘ)",
  "VaR₉₅ = μ − 1.645 σ",
  "ŷ = β₀ + β₁x + ε",
  "R² = 1 − SSR / SST",
  "Y = C + I + G + (X − M)",
  "MR = MC",
  "ε = %ΔQ / %ΔP",
  "rₜ = ln(Pₜ / Pₜ₋₁)",
  "E[X] = Σ xᵢ pᵢ",
  "ρ = Cov(X, Y) / σₓσᵧ",
  "Sharpe = (Rₚ − r_f) / σₚ",
  "Y = A Kᵅ L¹⁻ᵅ",
  "P(A|B) = P(B|A) P(A) / P(B)",
  "CVaR = E[ L | L > VaR ]",
  "σ²ₜ = λσ²ₜ₋₁ + (1 − λ) r²ₜ₋₁",
  "₹ → €",
  "μ = {m}",
  "σ = {s}",
  "t = {t}",
  "p = {p}",
  "ρ = {r}",
  "Δ = {d}%",
  "Σ wᵢ = 1.000",
];
const LIVE = {
  m: () => (randn() * 0.004 + 0.0008).toFixed(4),
  s: () => (0.12 + Math.random() * 0.14).toFixed(3),
  t: () => (randn() * 1.2 + 2).toFixed(2),
  p: () => (Math.random() * 0.08).toFixed(3),
  r: () => (Math.random() * 1.6 - 0.6).toFixed(2),
  d: () => { const v = randn() * 1.4; return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2); },
};

const CHARTS = [
  { type: "line", label: "returns" },
  { type: "line", label: "rolling σ" },
  { type: "bell", label: "VaR 95%" },
  { type: "bars", label: "distribution" },
  { type: "candles", label: "OHLC" },
  { type: "scatter", label: "regression" },
  { type: "drawdown", label: "drawdown" },
];

export function createDataField(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const mobile = window.matchMedia("(max-width: 900px)").matches;
  const pr = Math.min(window.devicePixelRatio || 1, 1.5);
  let W = 0, H = 0;

  const counts = mobile
    ? { stars: 46, charts: 3, formulas: 6, link: 95 }
    : { stars: 105, charts: 6, formulas: 12, link: 130 };

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (w === W && h === H) return false;
    W = w; H = h;
    canvas.width = Math.round(W * pr);
    canvas.height = Math.round(H * pr);
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    return true;
  }
  resize();

  // ---------- stars (constellation) ----------
  const stars = [];
  function makeStar(spread) {
    const depth = rand(0.25, 1);
    return {
      x: rand(0, W), y: spread ? rand(0, H) : H + rand(4, 60),
      depth, r: 0.45 + depth * 1.05,
      vy: 5 + depth * 13, phase: rand(0, TAU), tw: rand(0.6, 1.8),
      c: Math.random() < 0.16 ? SAFFRON : Math.random() < 0.5 ? CYAN : WHITE,
    };
  }
  for (let i = 0; i < counts.stars; i++) stars.push(makeStar(true));

  // ---------- formulas ----------
  const formulas = [];
  function renderFormula(f) {
    f.text = f.src.replace(/\{(\w)\}/g, (_, k) => LIVE[k]());
  }
  function makeFormula(spread) {
    const depth = rand(0.35, 1);
    const f = {
      src: pick(FORMULAS), depth,
      size: Math.round(10 + depth * 4),
      x: rand(10, Math.max(20, W - 220)), y: spread ? rand(0, H) : H + rand(10, 120),
      vy: 9 + depth * 14, born: performance.now() / 1000 - (spread ? 10 : 0),
      c: Math.random() < 0.3 ? SAFFRON : Math.random() < 0.5 ? CYAN : WHITE,
      a: 0.14 + depth * 0.18, next: 0,
    };
    renderFormula(f);
    return f;
  }
  for (let i = 0; i < counts.formulas; i++) formulas.push(makeFormula(true));

  // ---------- charts ----------
  const charts = [];
  function walk(n, vol, drift = 0) {
    const out = [0];
    for (let i = 1; i < n; i++) out.push(out[i - 1] + drift + randn() * vol);
    return out;
  }
  function chartData(type) {
    switch (type) {
      case "line": return { pts: walk(48, 1, 0.06) };
      case "drawdown": {
        const p = walk(60, 1, 0.05); let peak = -Infinity;
        return { pts: p.map((v) => { peak = Math.max(peak, v); return v - peak; }) };
      }
      case "bars": {
        const bins = 13;
        return { pts: Array.from({ length: bins }, (_, k) => Math.exp(-((k - 6) ** 2) / (2 * 2.6 ** 2)) * (0.85 + Math.random() * 0.3)) };
      }
      case "candles": {
        const c = []; let o = 0;
        for (let i = 0; i < 18; i++) {
          const cl = o + randn() * 1.1 + 0.05;
          c.push({ o, c: cl, h: Math.max(o, cl) + Math.random() * 0.8, l: Math.min(o, cl) - Math.random() * 0.8 });
          o = cl;
        }
        return { pts: c };
      }
      case "scatter": {
        const slope = rand(0.35, 0.8);
        return { slope, pts: Array.from({ length: 34 }, () => { const x = Math.random(); return { x, y: clamp(0.15 + x * slope + randn() * 0.09, 0.02, 0.98) }; }) };
      }
      default: return {};
    }
  }
  function overlaps(x, y, w, h) {
    return charts.some((c) => x < c.x + c.w + 40 && x + w + 40 > c.x && y < c.y + c.h + 60 && y + h + 60 > c.y);
  }
  function makeChart(spread) {
    const kind = pick(CHARTS);
    const depth = rand(0.45, 1);
    const w = Math.round((mobile ? 110 : 150) + depth * (mobile ? 40 : 80));
    const h = Math.round(w * rand(0.42, 0.55));
    let x = 0, y = 0;
    for (let tries = 0; tries < 10; tries++) {
      x = rand(12, Math.max(14, W - w - 12));
      y = spread ? rand(-h * 0.2, H) : H + rand(20, 200);
      if (!overlaps(x, y, w, h)) break;
    }
    return {
      ...kind, ...chartData(kind.type), w, h, x, y, depth,
      vy: 10 + depth * 12,
      born: performance.now() / 1000 - (spread ? rand(0, 3) : 0),
      c: Math.random() < 0.4 ? SAFFRON : BLUE,
      a: 0.18 + depth * 0.14, tick: 0,
    };
  }
  for (let i = 0; i < counts.charts; i++) charts.push(makeChart(true));

  // ---------- drawing ----------
  const rgba = (c, a) => `rgba(${c},${a})`;
  function edgeFade(y, h) {
    // fade in from the bottom, fade out towards the top
    const top = clamp((y + h) / (H * 0.22), 0, 1);
    const bottom = clamp((H - y) / 120, 0, 1);
    return Math.min(top, bottom);
  }

  function drawChart(c, t) {
    const prog = ease(clamp((t - c.born) / 2.4, 0, 1));
    const a = c.a * edgeFade(c.y, c.h);
    if (a <= 0.005) return;
    const { w, h } = c;
    const x0 = c.x, y0 = c.y, pad = 4;
    const ix = x0 + pad, iw = w - pad * 2, iy = y0 + 16, ih = h - 20;

    ctx.save();
    ctx.globalAlpha = a;
    // label + axes + grid
    ctx.font = `500 9px ${MONO}`;
    ctx.fillStyle = rgba(c.c, 0.95);
    ctx.fillText(c.label.toUpperCase(), x0 + pad, y0 + 9);
    ctx.strokeStyle = rgba(WHITE, 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ix, iy); ctx.lineTo(ix, iy + ih); ctx.lineTo(ix + iw, iy + ih);
    ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.14);
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    for (let g = 1; g <= 2; g++) { const gy = iy + (ih * g) / 3; ctx.moveTo(ix, gy); ctx.lineTo(ix + iw, gy); }
    ctx.stroke();
    ctx.setLineDash([]);

    const col = c.c;
    if (c.type === "line" || c.type === "drawdown") {
      const pts = c.pts;
      let lo = Infinity, hi = -Infinity;
      for (const v of pts) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (c.type === "drawdown") hi = 0;
      const span = hi - lo || 1;
      const n = Math.max(2, Math.floor(pts.length * prog));
      const px = (i) => ix + (i / (pts.length - 1)) * iw;
      const py = (v) => iy + ih - ((v - lo) / span) * ih * 0.9 - ih * 0.05;
      const baseY = c.type === "drawdown" ? py(0) : iy + ih;
      // area
      const grad = ctx.createLinearGradient(0, iy, 0, iy + ih);
      grad.addColorStop(0, rgba(col, c.type === "drawdown" ? 0.05 : 0.35));
      grad.addColorStop(1, rgba(col, c.type === "drawdown" ? 0.35 : 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(px(0), baseY);
      for (let i = 0; i < n; i++) ctx.lineTo(px(i), py(pts[i]));
      ctx.lineTo(px(n - 1), baseY);
      ctx.closePath();
      ctx.fill();
      // line
      ctx.strokeStyle = rgba(col, 1);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, px(i), py(pts[i]));
      ctx.stroke();
      // live head
      const hx = px(n - 1), hy = py(pts[n - 1]);
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      ctx.fillStyle = rgba(col, 0.25 * pulse);
      ctx.beginPath(); ctx.arc(hx, hy, 5 + pulse * 3, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(WHITE, 1);
      ctx.beginPath(); ctx.arc(hx, hy, 1.8, 0, TAU); ctx.fill();
    } else if (c.type === "bars") {
      const n = c.pts.length, bw = iw / n;
      for (let k = 0; k < n; k++) {
        const g = clamp(prog * 1.6 - k * 0.05, 0, 1);
        const bh = c.pts[k] * ih * 0.92 * ease(g);
        ctx.fillStyle = rgba(col, k === 1 || k === 2 ? 0.95 : 0.55);
        ctx.fillRect(ix + k * bw + 1.5, iy + ih - bh, bw - 3, bh);
      }
    } else if (c.type === "bell") {
      const xs = 60, cut = 0.5 - 1.645 / 7; // tail at -1.645σ on a ±3.5σ axis
      const fx = (u) => Math.exp(-(((u - 0.5) * 7) ** 2) / 2);
      const n = Math.max(2, Math.floor(xs * prog));
      // shaded tail
      if (prog > 0.5) {
        ctx.fillStyle = rgba(SAFFRON, 0.45 * clamp((prog - 0.5) * 2, 0, 1));
        ctx.beginPath(); ctx.moveTo(ix, iy + ih);
        for (let i = 0; i <= xs * cut; i++) { const u = i / xs; ctx.lineTo(ix + u * iw, iy + ih - fx(u) * ih * 0.92); }
        ctx.lineTo(ix + cut * iw, iy + ih); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba(SAFFRON, 0.9);
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(ix + cut * iw, iy + 2); ctx.lineTo(ix + cut * iw, iy + ih); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = rgba(col === SAFFRON ? CYAN : col, 1);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const u = i / (xs - 1); (i ? ctx.lineTo : ctx.moveTo).call(ctx, ix + u * iw, iy + ih - fx(u) * ih * 0.92); }
      ctx.stroke();
    } else if (c.type === "candles") {
      const pts = c.pts, n = Math.max(1, Math.floor(pts.length * prog));
      let lo = Infinity, hi = -Infinity;
      for (const k of pts) { lo = Math.min(lo, k.l); hi = Math.max(hi, k.h); }
      const span = hi - lo || 1, bw = iw / pts.length;
      const py = (v) => iy + ih - ((v - lo) / span) * ih * 0.9 - ih * 0.05;
      for (let i = 0; i < n; i++) {
        const k = pts[i], up = k.c >= k.o, cx = ix + i * bw + bw / 2;
        const cc = up ? CYAN : SAFFRON;
        ctx.strokeStyle = rgba(cc, 0.9);
        ctx.beginPath(); ctx.moveTo(cx, py(k.h)); ctx.lineTo(cx, py(k.l)); ctx.stroke();
        ctx.fillStyle = rgba(cc, up ? 0.35 : 0.85);
        const top = py(Math.max(k.o, k.c)), bh = Math.max(1, Math.abs(py(k.o) - py(k.c)));
        ctx.fillRect(cx - bw * 0.32, top, bw * 0.64, bh);
      }
    } else if (c.type === "scatter") {
      const n = Math.floor(c.pts.length * clamp(prog * 1.4, 0, 1));
      ctx.fillStyle = rgba(CYAN, 0.9);
      for (let i = 0; i < n; i++) {
        const p = c.pts[i];
        ctx.beginPath(); ctx.arc(ix + p.x * iw, iy + ih - p.y * ih, 1.6, 0, TAU); ctx.fill();
      }
      if (prog > 0.6) {
        const g = clamp((prog - 0.6) / 0.4, 0, 1);
        ctx.strokeStyle = rgba(SAFFRON, 1);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ix, iy + ih - 0.15 * ih);
        ctx.lineTo(ix + g * iw, iy + ih - (0.15 + g * c.slope) * ih);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawStars(t) {
    const L = counts.link, L2 = L * L;
    ctx.lineWidth = 0.6;
    for (let i = 0; i < stars.length; i++) {
      const a = stars[i];
      const fa = edgeFade(a.y, 0);
      for (let j = i + 1; j < stars.length; j++) {
        const b = stars[j];
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 > L2) continue;
        const k = 1 - Math.sqrt(d2) / L;
        const al = k * k * 0.22 * Math.min(fa, edgeFade(b.y, 0)) * Math.min(a.depth, b.depth);
        if (al < 0.01) continue;
        ctx.strokeStyle = rgba(a.c === SAFFRON || b.c === SAFFRON ? SAFFRON : BLUE, al);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * s.tw + s.phase);
      const al = (0.35 + s.depth * 0.55) * tw * edgeFade(s.y, 0);
      if (al < 0.01) continue;
      if (s.depth > 0.8) {
        ctx.fillStyle = rgba(s.c, al * 0.18);
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 3.2, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = rgba(s.c, al);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
  }

  function drawFormulas(t) {
    ctx.textBaseline = "alphabetic";
    for (const f of formulas) {
      const a = f.a * edgeFade(f.y, f.size);
      if (a < 0.01) continue;
      // characters type in, like a calculation being written out
      const shown = Math.floor(clamp((t - f.born) * 22, 0, f.text.length));
      ctx.font = `400 ${f.size}px ${MONO}`;
      ctx.fillStyle = rgba(f.c, a);
      ctx.fillText(f.text.slice(0, shown), f.x, f.y);
    }
  }

  // ---------- motion ----------
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  let lastScroll = window.scrollY;
  let last = performance.now();
  let running = !reduced;

  function step(dt, t) {
    let ds = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    ds = clamp(ds, -240, 240);
    mx += (tmx - mx) * 0.04; my += (tmy - my) * 0.04;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y -= s.vy * dt + ds * s.depth * 0.3;
      if (s.y < -20) stars[i] = makeStar(false);
      else if (s.y > H + 80) s.y = -10;
    }
    for (let i = 0; i < formulas.length; i++) {
      const f = formulas[i];
      f.y -= f.vy * dt + ds * f.depth * 0.38;
      if (t > f.next && f.src.includes("{")) { renderFormula(f); f.next = t + 0.35 + Math.random() * 0.5; }
      if (f.y < -30) formulas[i] = makeFormula(false);
      else if (f.y > H + 160) f.y = -20;
    }
    for (let i = 0; i < charts.length; i++) {
      const c = charts[i];
      c.y -= c.vy * dt + ds * c.depth * 0.42;
      // line charts keep ticking: a new point arrives, the oldest drops off
      if ((c.type === "line") && t - c.born > 2.4 && t > c.tick) {
        const p = c.pts;
        p.push(p[p.length - 1] + 0.06 + randn());
        p.shift();
        c.tick = t + 0.45;
      }
      if (c.y < -c.h - 30) { charts.splice(i, 1); charts.push(makeChart(false)); i--; }
      else if (c.y > H + 260) c.y = -c.h;
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(mx * -14, my * -10);
    drawStars(t);
    drawFormulas(t);
    for (const c of charts) drawChart(c, t);
    ctx.restore();
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = now / 1000;
    step(dt, t);
    draw(t);
    requestAnimationFrame(frame);
  }

  if (reduced) {
    // still picture: everything fully drawn, nothing moves
    const t = performance.now() / 1000 + 60;
    formulas.forEach((f) => (f.born = 0));
    charts.forEach((c) => (c.born = 0));
    draw(t);
  } else {
    requestAnimationFrame(frame);
  }

  function onResize() {
    if (!resize()) return;
    if (reduced) draw(performance.now() / 1000 + 60);
  }
  if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(canvas);
  else window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", () => {
    if (reduced) return;
    if (document.hidden) running = false;
    else if (!running) { running = true; last = performance.now(); lastScroll = window.scrollY; requestAnimationFrame(frame); }
  });
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    tmx = e.clientX / W - 0.5; tmy = e.clientY / H - 0.5;
  }, { passive: true });

  return { canvas };
}

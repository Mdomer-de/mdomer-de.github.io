// Background "data field": a still constellation of stars plus live mini charts and formulas.
// Nothing drifts: charts stay where they are and update in place like a live feed, then
// fade out and reappear somewhere else. The whole layer dims section by section so the
// 3D graph in front can take over. Plain Canvas 2D, decorative only.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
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

// candlesticks appear twice as often as the rest
const CHARTS = [
  { type: "candles", label: "OHLC" },
  { type: "candles", label: "OHLC · 1m" },
  { type: "line", label: "returns" },
  { type: "line", label: "rolling σ" },
  { type: "bars", label: "distribution" },
  { type: "scatter", label: "regression" },
  { type: "drawdown", label: "drawdown" },
];

// how strongly the layer shows in each part of the page: hero (kept clear), About, Work, Contact
const DIM = [0, 0.55, 0.32, 0.1];
const STAR_DIM = [0, 0.7, 0.55, 0.35];

export function createDataField(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const mobile = window.matchMedia("(max-width: 900px)").matches;
  const pr = Math.min(window.devicePixelRatio || 1, 1.5);
  let W = 0, H = 0;

  const counts = mobile
    ? { stars: 46, charts: 3, formulas: 5, link: 95 }
    : { stars: 105, charts: 6, formulas: 10, link: 130 };

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (w === W && h === H) return false;
    const sx = W ? w / W : 1, sy = H ? h / H : 1;
    W = w; H = h;
    canvas.width = Math.round(W * pr);
    canvas.height = Math.round(H * pr);
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    // keep everything in proportion when the window changes size
    [...stars, ...formulas, ...charts].forEach((o) => { o.x *= sx; o.y0 *= sy; });
    charts.forEach((c) => { c.x = clamp(c.x, 8, Math.max(8, W - c.w - 8)); });
    return true;
  }
  const stars = [], formulas = [], charts = [];
  resize();

  // ---------- scrolling with the page ----------
  // Every item sits on its own depth layer: it moves up as the page scrolls down, at
  // f × the scroll speed (nearer = faster). Off the top, it comes back in below with new content.
  let scroll = window.scrollY;
  const par = (lo, hi) => (reduced ? 0 : rand(lo, hi));
  function position(o, mh) {
    const M = mh + 40, span = H + 2 * M;
    const v = o.y0 - scroll * o.f;
    const cyc = Math.floor((v + M) / span);
    o.y = v - cyc * span;
    const wrapped = o.cyc !== undefined && cyc !== o.cyc;
    o.cyc = cyc;
    return wrapped;
  }

  // ---------- stars (constellation) ----------
  for (let i = 0; i < counts.stars; i++) {
    const depth = rand(0.25, 1);
    const s = {
      x: rand(0, W), y0: rand(0, H), f: par(0.12, 0.4), depth, r: 0.45 + depth * 1.05,
      phase: rand(0, TAU), tw: rand(0.6, 1.8),
      c: Math.random() < 0.16 ? SAFFRON : Math.random() < 0.5 ? CYAN : WHITE,
    };
    s.y0 += scroll * s.f;
    stars.push(s);
  }

  // ---------- placement: keep charts and formulas from stacking on each other ----------
  const boxes = () => [
    ...charts.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h })),
    ...formulas.map((f) => ({ x: f.x, y: f.y - f.size, w: f.w, h: f.size + 4 })),
  ];
  function place(w, h, skip) {
    let best = null, bestHit = Infinity;
    for (let tries = 0; tries < 14; tries++) {
      const x = rand(10, Math.max(12, W - w - 10)), y = rand(70, Math.max(72, H - h - 20));
      const hit = boxes().filter((b) => b !== skip && x < b.x + b.w + 30 && x + w + 30 > b.x && y < b.y + b.h + 30 && y + h + 30 > b.y).length;
      if (hit < bestHit) { best = { x, y }; bestHit = hit; if (!hit) break; }
    }
    return best;
  }

  // ---------- formulas: written out, held, erased, and the next one written, continuously ----------
  function renderFormula(f) { f.text = f.src.replace(/\{(\w)\}/g, (_, k) => LIVE[k]()); }
  function nextFormula(f, now, delay = 0) {
    f.src = pick(FORMULAS);
    renderFormula(f);
    f.w = f.text.length * f.size * 0.6;
    f.x = clamp(f.x, 10, Math.max(10, W - f.w - 10));
    f.phase = "type"; f.t0 = now + delay;
  }
  function makeFormula(now, initial) {
    const depth = rand(0.35, 1);
    const size = Math.round(10 + depth * 4);
    const f = { depth, size, w: 0, x: rand(10, W * 0.8), y0: 0, f: par(0.45, 0.8), next: 0,
      c: Math.random() < 0.3 ? SAFFRON : Math.random() < 0.5 ? CYAN : WHITE,
      a: 0.16 + depth * 0.2 };
    nextFormula(f, now, initial ? rand(0, 3) : 0);
    const p = place(f.w, size);
    f.x = p.x; f.y = p.y + size; f.y0 = f.y + scroll * f.f;
    return f;
  }
  function shownChars(f, t) {
    if (reduced) return f.text.length;
    const n = f.text.length;
    if (f.phase === "type") {
      const k = Math.floor(clamp((t - f.t0) * 18, 0, n));
      if (k >= n) { f.phase = "hold"; f.t0 = t + rand(2.5, 5); }
      return k;
    }
    if (f.phase === "hold") {
      if (t > f.t0) { f.phase = "erase"; f.t0 = t; }
      return n;
    }
    const k = Math.ceil(n - (t - f.t0) * 34);
    if (k <= 0) { nextFormula(f, t, 0.35); return 0; }
    return k;
  }

  // ---------- charts ----------
  const walk = (n, vol, drift = 0) => { const out = [0]; for (let i = 1; i < n; i++) out.push(out[i - 1] + drift + randn() * vol); return out; };
  function newCandle(o) { return { o, c: o, h: o, l: o }; }
  function chartData(type) {
    switch (type) {
      case "line": return { pts: walk(48, 1, 0.05) };
      case "drawdown": {
        const price = walk(60, 1, 0.05);
        return { price, pts: [] };
      }
      case "bars": {
        const bins = 13;
        const target = () => Array.from({ length: bins }, (_, k) => Math.exp(-((k - 6) ** 2) / (2 * 2.6 ** 2)) * (0.8 + Math.random() * 0.35));
        const t0 = target();
        return { pts: t0.slice(), goal: t0, target };
      }
      case "candles": {
        const c = []; let o = 0;
        for (let i = 0; i < 20; i++) {
          const cl = o + randn() * 1.1 + 0.05;
          c.push({ o, c: cl, h: Math.max(o, cl) + Math.random() * 0.8, l: Math.min(o, cl) - Math.random() * 0.8 });
          o = cl;
        }
        c[c.length - 1] = newCandle(o); // the live candle
        return { pts: c };
      }
      case "scatter": {
        const slope = rand(0.35, 0.8);
        const mk = () => { const x = Math.random(); return { x, y: clamp(0.15 + x * slope + randn() * 0.09, 0.02, 0.98) }; };
        return { slope, mk, pts: Array.from({ length: 34 }, mk) };
      }
      default: return {};
    }
  }
  function makeChart(now, initial, keep) {
    const kind = pick(CHARTS);
    const depth = rand(0.45, 1);
    const w = Math.round((mobile ? 110 : 150) + depth * (mobile ? 40 : 80));
    const h = Math.round(w * rand(0.42, 0.55));
    const f = keep ? keep.f : par(0.6, 0.9);
    let x, y0;
    if (keep) { // came back in from below while scrolling: same lane, new chart
      x = rand(10, Math.max(12, W - w - 10)); y0 = keep.y0;
    } else {
      const p = place(w, h);
      x = p.x; y0 = p.y + scroll * f;
    }
    const c = {
      ...kind, ...chartData(kind.type), w, h, x, y0, y: y0 - scroll * f, f, depth, cyc: keep ? keep.cyc : undefined,
      born: now - (initial ? rand(0, 8) : 0), life: rand(16, 30),
      c: Math.random() < 0.4 ? SAFFRON : BLUE,
      a: 0.2 + depth * 0.15, tick: 0, sub: 0,
    };
    if (c.type === "drawdown") updateDrawdown(c);
    return c;
  }
  function updateDrawdown(c) {
    let peak = -Infinity;
    c.pts = c.price.map((v) => { peak = Math.max(peak, v); return v - peak; });
  }

  // live updates, in place
  function tickChart(c, t) {
    if (c.type === "line" && t > c.tick) {
      c.pts.push(c.pts[c.pts.length - 1] + 0.05 + randn()); c.pts.shift();
      c.tick = t + 0.45;
    } else if (c.type === "drawdown" && t > c.tick) {
      c.price.push(c.price[c.price.length - 1] + 0.05 + randn()); c.price.shift();
      updateDrawdown(c);
      c.tick = t + 0.5;
    } else if (c.type === "candles") {
      const last = c.pts[c.pts.length - 1];
      if (t > c.sub) { // the live candle's price keeps moving
        last.c += randn() * 0.28;
        last.h = Math.max(last.h, last.c); last.l = Math.min(last.l, last.c);
        c.sub = t + 0.12;
      }
      if (t > c.tick) { // close it and open the next one
        if (c.tick) { c.pts.shift(); c.pts.push(newCandle(last.c)); }
        c.tick = t + rand(1.3, 2);
      }
    } else if (c.type === "bars") {
      if (t > c.tick) { c.goal = c.target(); c.tick = t + 1.2; }
      for (let k = 0; k < c.pts.length; k++) c.pts[k] += (c.goal[k] - c.pts[k]) * 0.04;
    } else if (c.type === "scatter" && t > c.tick) {
      c.pts[(Math.random() * c.pts.length) | 0] = c.mk();
      c.tick = t + 0.7;
    }
  }

  // ---------- drawing ----------
  const rgba = (c, a) => `rgba(${c},${a})`;
  const lifeFade = (o, t) => Math.min(clamp((t - o.born) / 1.2, 0, 1), clamp((o.born + o.life - t) / 1.4, 0, 1));

  function drawChart(c, t, dim) {
    const prog = ease(clamp((t - c.born) / 2, 0, 1));
    const a = c.a * dim * lifeFade(c, t);
    if (a <= 0.005) return;
    const { w, h } = c;
    const x0 = c.x, y0 = c.y, pad = 4;
    const ix = x0 + pad, iw = w - pad * 2, iy = y0 + 16, ih = h - 20;

    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `500 9px ${MONO}`;
    ctx.fillStyle = rgba(c.c, 0.95);
    ctx.fillText(c.label.toUpperCase(), x0 + pad, y0 + 9);
    // live dot next to the label
    ctx.fillStyle = rgba(SAFFRON, 0.5 + 0.5 * Math.sin(t * 5));
    ctx.beginPath(); ctx.arc(x0 + w - 8, y0 + 6, 2, 0, TAU); ctx.fill();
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
      ctx.strokeStyle = rgba(col, 1);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, px(i), py(pts[i]));
      ctx.stroke();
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
      // last-price line for the live candle
      const last = pts[pts.length - 1];
      ctx.strokeStyle = rgba(WHITE, 0.35);
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(ix, py(last.c)); ctx.lineTo(ix + iw, py(last.c)); ctx.stroke();
      ctx.setLineDash([]);
    } else if (c.type === "scatter") {
      const n = Math.floor(c.pts.length * clamp(prog * 1.4, 0, 1));
      ctx.fillStyle = rgba(CYAN, 0.9);
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (let i = 0; i < n; i++) {
        const p = c.pts[i];
        sx += p.x; sy += p.y; sxx += p.x * p.x; sxy += p.x * p.y;
        ctx.beginPath(); ctx.arc(ix + p.x * iw, iy + ih - p.y * ih, 1.6, 0, TAU); ctx.fill();
      }
      if (prog > 0.6 && n > 2) { // least-squares line, refitted live
        const b = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), a0 = (sy - b * sx) / n;
        const g = clamp((prog - 0.6) / 0.4, 0, 1);
        ctx.strokeStyle = rgba(SAFFRON, 1);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ix, iy + ih - a0 * ih);
        ctx.lineTo(ix + g * iw, iy + ih - (a0 + b * g) * ih);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawStars(t, dim) {
    const L = counts.link, L2 = L * L;
    ctx.lineWidth = 0.6;
    for (let i = 0; i < stars.length; i++) {
      const a = stars[i];
      for (let j = i + 1; j < stars.length; j++) {
        const b = stars[j];
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 > L2) continue;
        const k = 1 - Math.sqrt(d2) / L;
        const al = k * k * 0.22 * Math.min(a.depth, b.depth) * dim;
        if (al < 0.01) continue;
        ctx.strokeStyle = rgba(a.c === SAFFRON || b.c === SAFFRON ? SAFFRON : BLUE, al);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * s.tw + s.phase);
      const al = (0.35 + s.depth * 0.55) * tw * dim;
      if (al < 0.01) continue;
      if (s.depth > 0.8) {
        ctx.fillStyle = rgba(s.c, al * 0.18);
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 3.2, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = rgba(s.c, al);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
  }

  function drawFormulas(t, dim) {
    ctx.textBaseline = "alphabetic";
    for (const f of formulas) {
      const shown = shownChars(f, t);
      const a = f.a * dim;
      if (a < 0.01 || f.y < -20 || f.y > H + 20) continue;
      ctx.font = `400 ${f.size}px ${MONO}`;
      ctx.fillStyle = rgba(f.c, a);
      const s = f.text.slice(0, shown);
      ctx.fillText(s, f.x, f.y);
      if (!reduced && f.phase !== "hold" && Math.sin(t * 12) > -0.3) { // the pen: a blinking cursor while writing
        const cx = f.x + ctx.measureText(s).width + 1;
        ctx.fillStyle = rgba(f.c, a * 1.6);
        ctx.fillRect(cx, f.y - f.size * 0.8, 1.4, f.size * 0.95);
      }
    }
  }

  // ---------- loop ----------
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  let targetP = 0, p = 0;
  let running = !reduced;
  let cleared = false;
  const stageVal = (arr, v) => {
    const i = Math.min(Math.floor(v), arr.length - 2);
    return lerp(arr[i], arr[i + 1], clamp(v - i, 0, 1));
  };

  const now0 = performance.now() / 1000;
  for (let i = 0; i < counts.charts; i++) charts.push(makeChart(now0, true));
  for (let i = 0; i < counts.formulas; i++) formulas.push(makeFormula(now0, true));

  function layout(t) {
    scroll = window.scrollY;
    for (const s of stars) if (position(s, 10)) s.x = rand(0, W);
    for (const f of formulas) {
      if (position(f, f.size)) { f.x = rand(10, W * 0.8); nextFormula(f, t, 0); }
    }
    for (let i = 0; i < charts.length; i++) {
      if (position(charts[i], charts[i].h)) { // scrolled off: a new chart comes in on the other side
        const old = charts[i];
        charts[i] = makeChart(t, false, old);
        charts[i].born = t - 1; // already drawing in
        position(charts[i], charts[i].h);
      }
    }
  }

  function step(t) {
    p += (targetP - p) * 0.08;
    mx += (tmx - mx) * 0.04; my += (tmy - my) * 0.04;
    layout(t);
    for (let i = 0; i < charts.length; i++) {
      const c = charts[i];
      if (t > c.born + c.life) { charts[i] = makeChart(t, false); position(charts[i], charts[i].h); continue; }
      tickChart(c, t);
    }
    for (const f of formulas) {
      if (t > f.next && f.src.includes("{")) { renderFormula(f); f.next = t + 0.35 + Math.random() * 0.5; }
    }
  }

  function draw(t) {
    const dim = stageVal(DIM, p), sdim = stageVal(STAR_DIM, p);
    if (dim < 0.004 && sdim < 0.004) { // first screen: keep it clear
      if (!cleared) { ctx.clearRect(0, 0, W, H); cleared = true; }
      return;
    }
    cleared = false;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(mx * -10, my * -7);
    drawStars(t, sdim);
    drawFormulas(t, dim);
    for (const c of charts) if (c.y > -c.h - 20 && c.y < H + 20) drawChart(c, t, dim);
    ctx.restore();
  }

  function frame(now) {
    if (!running) return;
    const t = now / 1000;
    step(t);
    draw(t);
    requestAnimationFrame(frame);
  }

  function still() {
    // reduced motion: one fully drawn picture, nothing moves
    const t = performance.now() / 1000;
    charts.forEach((c) => { c.born = t - 5; c.life = 1e9; });
    p = targetP;
    layout(t);
    draw(t);
  }
  if (reduced) still(); else requestAnimationFrame(frame);

  function onResize() { if (resize() && reduced) still(); }
  if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(canvas);
  else window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", () => {
    if (reduced) return;
    if (document.hidden) running = false;
    else if (!running) { running = true; requestAnimationFrame(frame); }
  });
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    tmx = e.clientX / W - 0.5; tmy = e.clientY / H - 0.5;
  }, { passive: true });

  return {
    // same 0..3 scroll progress the globe uses: 0 hero, 1 About, 2 Work, 3 Contact
    setProgress(v) {
      const n = clamp(v, 0, 3);
      if (reduced) { if (Math.abs(n - targetP) > 0.05) { targetP = n; still(); } return; }
      targetP = n;
    },
  };
}

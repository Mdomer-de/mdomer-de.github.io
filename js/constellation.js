// Interactive skill network drawn on a 2D canvas
const GROUPS = [
  {
    name: "Finance & Analysis", color: "#4f8cff",
    skills: ["Econometrics", "Statistical modelling", "Valuation & risk", "Credit & counterparty", "Benchmarking", "Document review"],
  },
  {
    name: "Tools", color: "#7ee0ff",
    skills: ["Excel", "PowerPoint", "Python", "SQL", "R", "Tableau", "Word", "Outlook"],
  },
  {
    name: "Commercial", color: "#ff9f43",
    skills: ["Client advisory", "B2B presentation", "Lead qualification", "Stakeholder mgmt", "India ⇄ Germany"],
  },
];

const LINKS = [
  ["Econometrics", "R"], ["Statistical modelling", "Python"], ["Statistical modelling", "R"],
  ["Benchmarking", "Excel"], ["Credit & counterparty", "Valuation & risk"], ["SQL", "Tableau"],
  ["Python", "SQL"], ["Client advisory", "Document review"], ["B2B presentation", "PowerPoint"],
  ["Stakeholder mgmt", "PowerPoint"], ["Lead qualification", "Excel"], ["Benchmarking", "B2B presentation"],
  ["India ⇄ Germany", "Client advisory"], ["Econometrics", "Statistical modelling"], ["Valuation & risk", "Excel"],
];

const DETAIL = {
  "Econometrics": "B.Sc. coursework in econometrics, regression and time series analysis.",
  "Statistical modelling": "B.Sc. Economics & Statistics: statistical inference and probability theory.",
  "Valuation & risk": "Yale Financial Markets (2026): valuation, risk management, debt & equity markets.",
  "Credit & counterparty": "Goldman Sachs Risk Job Simulation (2026): credit risk and counterparty analysis.",
  "Benchmarking": "Benchmarked 8 inbound sample sets against 12 logged tastings at Ginimao Estate.",
  "Document review": "Reviewed transcripts and statements of purpose for all 35 applicants at Germandians.",
  "Excel": "Built the sole buyer-feedback record (Ginimao) and the applicant tracker (Germandians).",
  "PowerPoint": "Variety-comparison decks built for each owner-level meeting at Ginimao.",
  "Python": "Google Data Analytics certificate (2026).",
  "SQL": "Google Data Analytics certificate (2026).",
  "R": "B.Sc. R Programming and the Google Data Analytics certificate.",
  "Tableau": "Google Data Analytics certificate (2026).",
  "Word": "Used daily in both roles.",
  "Outlook": "Used daily in both roles.",
  "Client advisory": "One-on-one advisory calls: 12 of 35 applicants enrolled (33%).",
  "B2B presentation": "Pitched face-to-face to 16 Hamburg speciality cafés and roasteries.",
  "Lead qualification": "Qualified applicants and café buyers across both roles.",
  "Stakeholder mgmt": "Presented to owner-level decision-makers at Ginimao Estate.",
  "India ⇄ Germany": "Both roles bridge India and Germany: coffee trade and university admissions.",
};

const HINT = window.matchMedia("(pointer: fine)").matches ? "Hover a node" : "Tap a node";

export function createConstellation(canvas, detailEl, { reduced = false } = {}) {
  const hintEl = detailEl?.querySelector(".sd-group");
  if (hintEl) hintEl.textContent = HINT;
  const ctx = canvas.getContext("2d");
  const nodes = [];
  const byName = {};
  GROUPS.forEach((g, gi) => {
    const hub = { name: g.name, group: gi, hub: true, color: g.color, x: 0, y: 0, phase: Math.random() * 6.28 };
    nodes.push(hub);
    g.skills.forEach((s, si) => {
      const n = { name: s, group: gi, hub: false, color: g.color, idx: si, count: g.skills.length, x: 0, y: 0, phase: Math.random() * 6.28 };
      nodes.push(n);
      byName[s] = n;
    });
  });
  const hubs = nodes.filter((n) => n.hub);
  const edges = [];
  nodes.forEach((n) => { if (!n.hub) edges.push([hubs[n.group], n, true]); });
  LINKS.forEach(([a, b]) => byName[a] && byName[b] && edges.push([byName[a], byName[b], false]));
  const neighbours = new Map(nodes.map((n) => [n, new Set()]));
  edges.forEach(([a, b]) => { neighbours.get(a).add(b); neighbours.get(b).add(a); });

  let W = 0, H = 0, dpr = 1, narrow = false;
  let hovered = null, visible = false, raf = 0;
  const pointer = { x: -9999, y: -9999 };

  function layout() {
    const rect = canvas.getBoundingClientRect();
    W = rect.width; H = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    narrow = W < 760;
    const hubPos = narrow
      ? [[W * 0.5, H * 0.19], [W * 0.5, H * 0.5], [W * 0.5, H * 0.8]]
      : [[W * 0.2, H * 0.33], [W * 0.5, H * 0.66], [W * 0.8, H * 0.33]];
    const R = narrow ? Math.min(W * 0.32, H * 0.12) : Math.min(W * 0.1, H * 0.23);
    hubs.forEach((h, i) => { h.bx = hubPos[i][0]; h.by = hubPos[i][1]; });
    nodes.forEach((n) => {
      if (n.hub) return;
      const h = hubs[n.group];
      const a = (n.idx / n.count) * Math.PI * 2 - Math.PI / 2 + n.group * 0.5;
      const r = n.idx % 2 ? 1 : 0.82;
      n.bx = h.bx + Math.cos(a) * r * (narrow ? W * 0.3 : R);
      n.by = h.by + Math.sin(a) * r * (narrow ? H * 0.105 : R);
      n.side = Math.cos(a) >= 0 ? 1 : -1;
    });
  }

  function setDetail(n) {
    if (!detailEl) return;
    const g = detailEl.querySelector(".sd-group"), nm = detailEl.querySelector(".sd-name"), tx = detailEl.querySelector(".sd-text");
    if (!n) {
      g.textContent = HINT;
      nm.textContent = "Every skill, and where it was used";
      tx.textContent = "Lines show how my skills connect across finance, tools and commercial work.";
    } else if (n.hub) {
      g.textContent = "Skill group";
      nm.textContent = n.name;
      tx.textContent = GROUPS[n.group].skills.join(" · ");
    } else {
      g.textContent = GROUPS[n.group].name;
      nm.textContent = n.name;
      tx.textContent = DETAIL[n.name] || "";
    }
  }

  function draw(time) {
    const t = time * 0.001;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    nodes.forEach((n) => {
      const amp = reduced ? 0 : n.hub ? 3 : 6;
      n.x = n.bx + Math.sin(t * 0.8 + n.phase) * amp;
      n.y = n.by + Math.cos(t * 0.65 + n.phase) * amp;
    });

    // hover detection
    let best = null, bestD = 34;
    nodes.forEach((n) => {
      const d = Math.hypot(n.x - pointer.x, n.y - pointer.y);
      if (d < bestD) { bestD = d; best = n; }
    });
    if (best !== hovered) { hovered = best; setDetail(hovered); canvas.style.cursor = hovered ? "pointer" : ""; }
    const lit = hovered ? new Set([hovered, ...neighbours.get(hovered)]) : null;

    // edges
    edges.forEach(([a, b, isHub]) => {
      const on = lit ? lit.has(a) && lit.has(b) && (a === hovered || b === hovered) : false;
      const alpha = lit ? (on ? 0.85 : 0.05) : isHub ? 0.22 : 0.12;
      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      grad.addColorStop(0, hexA(a.color, alpha));
      grad.addColorStop(1, hexA(b.color, alpha));
      ctx.strokeStyle = grad;
      ctx.lineWidth = on ? 1.6 : 1;
      ctx.setLineDash(isHub ? [] : [3, 5]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    ctx.setLineDash([]);

    // nodes + labels
    nodes.forEach((n) => {
      const dim = lit && !lit.has(n);
      const isH = n === hovered;
      const r = n.hub ? 7 : isH ? 6 : 4;
      ctx.globalAlpha = dim ? 0.25 : 1;
      ctx.shadowColor = n.color; ctx.shadowBlur = isH || n.hub ? 18 : 8;
      ctx.fillStyle = n.color;
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (n.hub) {
        ctx.strokeStyle = hexA(n.color, 0.35);
        ctx.beginPath(); ctx.arc(n.x, n.y, 16 + (reduced ? 0 : Math.sin(t * 2 + n.phase) * 3), 0, Math.PI * 2); ctx.stroke();
        ctx.font = `600 ${narrow ? 13 : 15}px "Space Grotesk", sans-serif`;
        ctx.fillStyle = "#eef1f7";
        if (narrow) {
          ctx.textAlign = "left";
          ctx.fillStyle = n.color;
          ctx.fillText(n.name.toUpperCase(), 18, n.by - H * 0.105 - 26);
        } else {
          ctx.textAlign = "center";
          ctx.fillText(n.name, n.x, n.y - 26);
        }
      } else {
        ctx.font = `${isH ? 600 : 500} ${narrow ? 11 : 12.5}px "Inter", sans-serif`;
        ctx.fillStyle = isH ? "#ffffff" : "rgba(238,241,247,.72)";
        if (narrow) {
          ctx.textAlign = "center";
          ctx.fillText(n.name, n.x, n.y + 18);
        } else {
          ctx.textAlign = n.side > 0 ? "left" : "right";
          ctx.fillText(n.name, n.x + n.side * 11, n.y + 4);
        }
      }
      ctx.globalAlpha = 1;
    });

    if (visible && !reduced) raf = requestAnimationFrame(draw);
  }

  function hexA(hex, a) {
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
  }

  function redraw() { if (!visible || reduced) requestAnimationFrame(draw); }

  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    redraw();
  });
  // Touch: a tap selects a node (and it stays selected until the next tap)
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    redraw();
  });
  canvas.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    pointer.x = pointer.y = -9999; redraw();
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible) raf = requestAnimationFrame(draw);
  }).observe(canvas);

  layout();
  requestAnimationFrame(draw);
  window.addEventListener("resize", () => { layout(); requestAnimationFrame(draw); });
}

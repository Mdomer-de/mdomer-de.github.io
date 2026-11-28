// Hobbies: animated chessboard (Ruy Lopez on loop) + football passing move ending in a goal
const T = "︎"; // force text (not emoji) presentation of chess glyphs
const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const BACK = ["r", "n", "b", "q", "k", "b", "n", "r"];
const FILES = "abcdefgh";

const MOVES = [
  { san: "e4", m: [["e2", "e4"]] },
  { san: "e5", m: [["e7", "e5"]] },
  { san: "Nf3", m: [["g1", "f3"]] },
  { san: "Nc6", m: [["b8", "c6"]] },
  { san: "Bb5", m: [["f1", "b5"]] },
  { san: "a6", m: [["a7", "a6"]] },
  { san: "Ba4", m: [["b5", "a4"]] },
  { san: "Nf6", m: [["g8", "f6"]] },
  { san: "O-O", m: [["e1", "g1"], ["h1", "f1"]] },
  { san: "Be7", m: [["f8", "e7"]] },
];

const sqPos = (sq) => ({ f: FILES.indexOf(sq[0]), r: parseInt(sq[1], 10) - 1 });

function initChess(board, notation, reduced) {
  // squares
  for (let r = 7; r >= 0; r--) {
    for (let f = 0; f < 8; f++) {
      const s = document.createElement("div");
      s.className = "sq " + ((r + f) % 2 ? "light" : "dark");
      s.dataset.sq = FILES[f] + (r + 1);
      board.append(s);
    }
  }
  // notation list
  for (let i = 0; i < MOVES.length; i += 2) {
    const li = document.createElement("li");
    li.innerHTML = `<span class="mv-no">${i / 2 + 1}.</span>`;
    [MOVES[i], MOVES[i + 1]].forEach((mv, k) => {
      if (!mv) return;
      const s = document.createElement("span");
      s.className = "mv";
      s.textContent = mv.san;
      s.dataset.idx = i + k;
      li.append(s);
    });
    notation.append(li);
  }

  const layer = document.createElement("div");
  layer.className = "pieces";
  board.append(layer);
  let pieces = {};

  function place(el, sq) {
    const { f, r } = sqPos(sq);
    el.style.left = `${f * 12.5}%`;
    el.style.top = `${(7 - r) * 12.5}%`;
    el.dataset.sq = sq;
  }

  function setup() {
    layer.textContent = "";
    pieces = {};
    const add = (type, color, sq) => {
      const el = document.createElement("span");
      el.className = `piece ${color}`;
      el.innerHTML = `<i>${GLYPH[type]}${T}</i>`;
      place(el, sq);
      layer.append(el);
      pieces[sq] = el;
    };
    BACK.forEach((t, f) => { add(t, "w", FILES[f] + "1"); add("p", "w", FILES[f] + "2"); add("p", "b", FILES[f] + "7"); add(t, "b", FILES[f] + "8"); });
    board.querySelectorAll(".sq.hl").forEach((s) => s.classList.remove("hl"));
    notation.querySelectorAll(".mv").forEach((m) => m.classList.remove("active", "done"));
  }

  function play(idx) {
    const mv = MOVES[idx];
    board.querySelectorAll(".sq.hl").forEach((s) => s.classList.remove("hl"));
    mv.m.forEach(([from, to]) => {
      const el = pieces[from];
      if (!el) return;
      delete pieces[from];
      pieces[to] = el;
      place(el, to);
      board.querySelector(`[data-sq="${from}"]`).classList.add("hl");
      board.querySelector(`[data-sq="${to}"]`).classList.add("hl");
    });
    notation.querySelectorAll(".mv").forEach((m) => {
      const i = +m.dataset.idx;
      m.classList.toggle("active", i === idx);
      m.classList.toggle("done", i < idx);
    });
  }

  setup();
  if (reduced) {
    layer.classList.add("instant");
    MOVES.forEach((_, i) => play(i));
    return;
  }

  let idx = 0, timer = 0, running = false;
  const step = () => {
    if (!running) return;
    if (idx < MOVES.length) {
      play(idx++);
      timer = setTimeout(step, 1150);
    } else {
      board.classList.add("resetting");
      timer = setTimeout(() => {
        layer.classList.add("instant");
        setup();
        idx = 0;
        requestAnimationFrame(() => {
          layer.classList.remove("instant");
          board.classList.remove("resetting");
          timer = setTimeout(step, 700);
        });
      }, 2600);
    }
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; timer = setTimeout(step, 500); }
    else if (!e.isIntersecting && running) { running = false; clearTimeout(timer); }
  }, { threshold: 0.25 }).observe(board);
}

function initPitch(svg, reduced) {
  const NS = "http://www.w3.org/2000/svg";
  const team = [[38, 95], [92, 46], [104, 146], [176, 66], [224, 124]];
  const opp = [[128, 96], [150, 122], [196, 92], [236, 58], [272, 95]];
  const route = [0, 1, 3, 2, 4];
  const goal = [296, 95];
  const g = svg.querySelector("#pitch-players");
  team.forEach(([x, y], i) => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 6.5);
    c.setAttribute("class", "pl team");
    c.style.animationDelay = `${i * -0.4}s`;
    g.append(c);
  });
  opp.forEach(([x, y], i) => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 6);
    c.setAttribute("class", "pl opp");
    c.style.animationDelay = `${i * -0.55}s`;
    g.append(c);
  });
  const ball = svg.querySelector("#pitch-ball");
  const trail = svg.querySelector("#pitch-trail");
  const goalText = svg.querySelector("#pitch-goal-text");
  ball.setAttribute("cx", 0); ball.setAttribute("cy", 0);
  const moveBall = ([x, y], instant) => {
    ball.style.transition = instant ? "none" : "transform .65s cubic-bezier(.45,.05,.3,1)";
    ball.style.transform = `translate(${x}px, ${y}px)`;
  };

  const points = route.map((i) => team[i]).concat([goal]);
  if (reduced) {
    moveBall(goal, true);
    trail.setAttribute("d", "M" + points.map((p) => p.join(" ")).join(" L"));
    return;
  }

  let k = 0, timer = 0, running = false, d = "";
  const step = () => {
    if (!running) return;
    if (k === 0) {
      svg.classList.remove("scored");
      d = `M${points[0].join(" ")}`;
      trail.setAttribute("d", d);
      moveBall(points[0], true);
      k = 1;
      timer = setTimeout(step, 700);
      return;
    }
    const p = points[k];
    moveBall(p);
    d += ` L${p.join(" ")}`;
    setTimeout(() => trail.setAttribute("d", d), 400);
    if (k === points.length - 1) {
      timer = setTimeout(() => { svg.classList.add("scored"); goalText.textContent = "GOAL"; }, 650);
      timer = setTimeout(() => { k = 0; step(); }, 2600);
      return;
    }
    k++;
    timer = setTimeout(step, 950);
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; k = 0; step(); }
    else if (!e.isIntersecting && running) { running = false; clearTimeout(timer); }
  }, { threshold: 0.25 }).observe(svg);
}

function initGallery(el) {
  const list = (el.dataset.photos || "").split(",").map((s) => s.trim()).filter(Boolean);
  list.forEach((src, i) => {
    const fig = document.createElement("figure");
    const img = new Image();
    img.src = src; img.alt = `Football photo ${i + 1}`; img.loading = "lazy";
    img.onerror = () => fig.remove();
    fig.append(img);
    el.append(fig);
  });
}

export function initHobbies({ reduced = false } = {}) {
  const board = document.getElementById("chessboard");
  const notation = document.getElementById("notation");
  if (board && notation) initChess(board, notation, reduced);
  const pitch = document.getElementById("pitch");
  if (pitch) initPitch(pitch, reduced);
  const gallery = document.getElementById("football-gallery");
  if (gallery) initGallery(gallery);
}

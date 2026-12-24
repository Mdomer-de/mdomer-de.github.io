import { createConstellation } from "./constellation.js?v=20261224a";
import { initHobbies } from "./hobbies.js?v=20261224a";

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;
const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

/* ---------------- Portraits (photo / Higgsfield video slots) ---------------- */
$$("[data-portrait]").forEach((el) => {
  const video = el.dataset.video, photo = el.dataset.photo;
  if (video) {
    const v = document.createElement("video");
    Object.assign(v, { src: video, muted: true, loop: true, autoplay: true, playsInline: true });
    if (photo) v.poster = photo;
    v.setAttribute("aria-hidden", "true");
    el.prepend(v);
    el.classList.add("has-media");
  } else if (photo) {
    const img = new Image();
    img.src = photo; img.alt = "Portrait of Mohammed Omer Khan";
    img.onerror = () => { img.remove(); el.classList.remove("has-media"); };
    el.prepend(img);
    el.classList.add("has-media");
  }
});

/* ---------------- Background data field: rising charts, formulas, constellation ---------------- */
let datafield = null;
import("./datafield.js?v=20261224a")
  .then((m) => { try { datafield = m.createDataField($("#datafield"), { reduced }); } catch (e) { console.warn("Data field unavailable", e); } })
  .catch((e) => console.warn("Data field failed to load", e));

/* ---------------- 3D universe ---------------- */
let universe = null;
const labels = {};
$$(".city-label").forEach((el) => (labels[el.dataset.city] = el));
import("./universe.js?v=20261224a")
  .then((m) => {
    try { universe = m.createUniverse($("#universe"), { reduced, labels }); }
    catch (e) { console.warn("WebGL unavailable", e); document.body.classList.add("no-webgl"); }
  })
  .catch((e) => { console.warn("3D scene failed to load", e); document.body.classList.add("no-webgl"); });

const stageEls = $$("[data-stage]");
function stageProgress() {
  const vh = window.innerHeight;
  let p = 0;
  stageEls.forEach((el) => {
    const top = el.getBoundingClientRect().top;
    p += Math.min(1, Math.max(0, (vh - top) / (vh * 0.75)));
  });
  return p;
}

/* ---------------- Constellation rail: section dots that link up as you scroll ---------------- */
function initRail() {
  const rail = $(".rail");
  if (!rail) return;
  const dots = $$(".rail-dot", rail);
  const secs = dots.map((d) => $(d.getAttribute("href")));
  if (secs.some((s) => !s)) return;
  const GAP = 260 / (dots.length - 1), CX = 20;
  const XS = [0, 4, -3, 3, -4, 2, -2, 3];
  const pts = dots.map((d, i) => ({ x: CX + (XS[i] || 0), y: i * GAP }));
  dots.forEach((d, i) => { d.style.left = `${pts[i].x}px`; d.style.top = `${pts[i].y}px`; });
  const svg = $(".rail-lines", rail), NS = "http://www.w3.org/2000/svg";
  const lit = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (const cls of ["base", "lit"]) {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("class", cls);
      l.setAttribute("x1", a.x); l.setAttribute("y1", a.y); l.setAttribute("x2", b.x); l.setAttribute("y2", b.y);
      if (cls === "lit") { l.style.strokeDasharray = len; l.style.strokeDashoffset = len; lit.push({ l, len }); }
      svg.appendChild(l);
    }
  }
  let cur = -1, flashT = 0, queued = false;
  const update = () => {
    queued = false;
    const line = scrollY + innerHeight * 0.4;
    const tops = secs.map((s) => s.getBoundingClientRect().top + scrollY);
    const atEnd = scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    let c = 0;
    tops.forEach((t, i) => { if (line >= t) c = i; });
    if (atEnd) c = secs.length - 1;
    const part = c < secs.length - 1 ? Math.min(1, Math.max(0, (line - tops[c]) / (tops[c + 1] - tops[c]))) : 0;
    lit.forEach((s, i) => { const f = i < c ? 1 : i === c ? part : 0; s.l.style.strokeDashoffset = s.len * (1 - f); });
    if (c !== cur) {
      dots.forEach((d, i) => { d.classList.toggle("on", i === c); d.classList.toggle("past", i < c); });
      if (cur !== -1) { // briefly show the new section's name
        dots.forEach((d) => d.classList.remove("flash"));
        dots[c].classList.add("flash");
        clearTimeout(flashT); flashT = setTimeout(() => dots[c].classList.remove("flash"), 1400);
      }
      dots.forEach((d, i) => (i === c ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
      cur = c;
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
  setTimeout(update, 1500); // layout settles after fonts and the preloader
}
initRail();

/* ---------------- Skills constellation ---------------- */
createConstellation($("#constellation"), $("#skill-detail"), { reduced });
initHobbies({ reduced });

/* ---------------- Work carousel: mouse drag, arrows, progress bar, trackpad, touch ---------------- */
function initWorkCarousel() {
  const track = $(".work-track");
  if (!track) return;
  const cards = $$(".case", track);
  const stories = cards.filter((c) => !c.classList.contains("case-cta"));
  const current = $("#work-current");
  const prev = $(".work-prev"), next = $(".work-next");
  const bar = $(".work-bar"), thumb = $(".work-thumb");
  const behavior = reduced ? "auto" : "smooth";
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
  const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
  const padL = () => parseFloat(getComputedStyle(track).paddingLeft) || 0;
  const cardX = (c) => c.offsetLeft - padL(); // scroll position that lines card c up with the left gutter
  const nearestTo = (x) => {
    let idx = 0, best = Infinity;
    cards.forEach((c, i) => { const d = Math.abs(cardX(c) - x); if (d < best) { best = d; idx = i; } });
    return idx;
  };

  const update = () => {
    const max = maxScroll(), x = track.scrollLeft;
    track.closest(".work")?.classList.toggle("no-scroll", max <= 4);
    const ratio = Math.min(1, track.clientWidth / track.scrollWidth);
    thumb.style.width = `${ratio * 100}%`;
    thumb.style.transform = `translateX(${max > 0 ? (x / max) * (1 / ratio - 1) * 100 : 0}%)`;
    const i = x >= max - 4 ? stories.length - 1 : Math.min(nearestTo(x), stories.length - 1);
    current.textContent = String(i + 1).padStart(2, "0");
    prev.disabled = x <= 4;
    next.disabled = x >= max - 4;
  };
  track.addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  document.fonts?.ready.then(update);
  update();

  // Glide to the card nearest x, then turn snapping back on
  let snapTimer = 0;
  const settle = (x) => {
    const target = clampN(cardX(cards[nearestTo(x)]), 0, maxScroll());
    track.scrollTo({ left: target, behavior });
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => track.classList.remove("dragging"), reduced ? 0 : 650);
  };

  const step = (dir) => {
    const x = track.scrollLeft;
    let i = nearestTo(x) + dir;
    if (dir > 0 && x >= maxScroll() - 4) return;
    i = clampN(i, 0, cards.length - 1);
    track.scrollTo({ left: clampN(cardX(cards[i]), 0, maxScroll()), behavior });
  };
  prev.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));

  // Mouse drag (touch and pens already scroll natively)
  let down = false, moved = false, startX = 0, startLeft = 0, lastX = 0, lastT = 0, vel = 0, justDragged = false;
  track.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    down = true; moved = false; vel = 0;
    startX = lastX = e.clientX; startLeft = track.scrollLeft; lastT = performance.now();
  });
  addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 5) {
      moved = true;
      clearTimeout(snapTimer);
      track.classList.add("dragging");
      $(".cursor-ring")?.classList.add("grabbing");
    }
    if (!moved) return;
    e.preventDefault();
    track.scrollLeft = startLeft - dx;
    const now = performance.now();
    vel = 0.8 * vel + 0.2 * ((e.clientX - lastX) / Math.max(1, now - lastT));
    lastX = e.clientX; lastT = now;
  });
  const endDrag = () => {
    if (!down) return;
    down = false;
    $(".cursor-ring")?.classList.remove("grabbing");
    if (!moved) return;
    justDragged = true;
    setTimeout(() => (justDragged = false), 0);
    settle(track.scrollLeft - vel * 220); // a flick carries on a little before it settles
  };
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);
  track.addEventListener("click", (e) => { if (justDragged) { e.preventDefault(); e.stopPropagation(); } }, true);
  track.addEventListener("dragstart", (e) => e.preventDefault());

  // Trackpad sideways swipes / Shift+wheel scroll the carousel natively (keep the page's smooth-scroll out of it)
  track.addEventListener("wheel", (e) => {
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.stopPropagation();
  }, { passive: true });

  // Progress bar: click to jump, drag the bar to scrub
  let barDrag = false, grab = 0;
  const barTo = (clientX) => {
    const r = bar.getBoundingClientRect();
    const tw = thumb.getBoundingClientRect().width;
    const p = clampN((clientX - r.left - grab) / Math.max(1, r.width - tw), 0, 1);
    track.scrollLeft = p * maxScroll();
  };
  bar.addEventListener("pointerdown", (e) => {
    const t = thumb.getBoundingClientRect();
    grab = e.clientX >= t.left && e.clientX <= t.right ? e.clientX - t.left : t.width / 2;
    barDrag = true;
    clearTimeout(snapTimer);
    track.classList.add("dragging");
    bar.setPointerCapture(e.pointerId);
    barTo(e.clientX);
  });
  bar.addEventListener("pointermove", (e) => { if (barDrag) barTo(e.clientX); });
  const endBar = () => { if (!barDrag) return; barDrag = false; settle(track.scrollLeft); };
  bar.addEventListener("pointerup", endBar);
  bar.addEventListener("pointercancel", endBar);
}
initWorkCarousel();

/* ---------------- Side project: snapshot tabs (one per page of the terminal) ---------------- */
(function initShots() {
  const img = $("#shot-img"), link = $("#shot-link");
  const tabs = $$(".shot-tabs button");
  if (!img || !tabs.length) return;
  tabs.forEach((b) => b.addEventListener("click", () => {
    if (b.classList.contains("active")) return;
    tabs.forEach((t) => t.classList.toggle("active", t === b));
    const src = b.dataset.shot;
    const pre = new Image();
    pre.src = src;
    img.classList.add("swapping");
    const show = () => { img.src = src; img.alt = b.dataset.alt; link.href = src; img.classList.remove("swapping"); };
    pre.decode ? pre.decode().then(show, show) : (pre.onload = show);
  }));
})();

/* ---------------- Clock & year ---------------- */
const clockFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const tick = () => ($("#clock").textContent = clockFmt.format(new Date()));
tick(); setInterval(tick, 1000);
$("#year").textContent = new Date().getFullYear();

/* ---------------- Text splitting helpers ---------------- */
function splitChars(el) {
  const text = el.textContent;
  el.textContent = "";
  const chars = [];
  text.split(/(\s+)/).forEach((part) => {
    if (!part) return;
    if (/^\s+$/.test(part)) { el.append(" "); return; }
    const w = document.createElement("span");
    w.className = "word";
    for (const ch of part) {
      const c = document.createElement("span");
      c.className = "char"; c.textContent = ch;
      w.append(c); chars.push(c);
    }
    el.append(w);
  });
  return chars;
}
function splitWords(el) {
  const words = [];
  const walk = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.append(" ");
          else { const s = document.createElement("span"); s.className = "w"; s.textContent = part; frag.append(s); words.push(s); }
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    });
  };
  walk(el);
  return words;
}

/* ---------------- Scramble role text ---------------- */
function startScramble(el, words) {
  const glyphs = "!<>-_\\/[]{}=+*^?#01%$";
  let idx = 0;
  // the slot is exactly as wide as the word on show (mono font, so 1ch = 1 letter):
  // it widens before a longer word scrambles in and narrows once a shorter word has settled
  el.style.width = `${el.textContent.length}ch`;
  const to = (next) => {
    const from = el.textContent;
    const len = Math.max(from.length, next.length);
    el.style.width = `${len}ch`;
    const q = [];
    for (let i = 0; i < len; i++) {
      const start = Math.floor(Math.random() * 18);
      q.push({ from: from[i] || "", to: next[i] || "", start, end: start + 8 + Math.floor(Math.random() * 18) });
    }
    let frame = 0;
    const step = () => {
      let out = "", done = 0;
      for (const c of q) {
        if (frame >= c.end) { done++; out += c.to; }
        else if (frame >= c.start) out += `<span class="sc">${glyphs[Math.floor(Math.random() * glyphs.length)]}</span>`;
        else out += c.from;
      }
      el.innerHTML = out;
      if (done < q.length) { frame++; requestAnimationFrame(step); }
      else el.style.width = `${next.length}ch`;
    };
    step();
  };
  setInterval(() => { idx = (idx + 1) % words.length; to(words[idx]); }, 2600);
}

/* ======================================================================
   Fallback: no GSAP (CDN blocked) or reduced motion -> static, readable page
   ====================================================================== */
function staticSetup() {
  $(".preloader")?.remove();
  $$("[data-count]").forEach((el) => (el.textContent = el.dataset.count));
  $$(".donut .fill").forEach((c) => {
    const C = 2 * Math.PI * 52;
    c.style.strokeDasharray = C;
    c.style.strokeDashoffset = C * (1 - parseFloat(c.dataset.donut));
  });
  $$(".dots .hit").forEach((d) => (d.style.background = "#ff9f43"));
  const onScroll = () => {
    { const sp = stageProgress(); universe?.setProgress(sp); datafield?.setProgress(sp); }
    const max = document.documentElement.scrollHeight - innerHeight;
    $(".scroll-progress i").style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    $(".nav").classList.toggle("scrolled", scrollY > 40);
  };
  addEventListener("scroll", onScroll, { passive: true });
  setInterval(onScroll, 500); // universe may load after first scroll
  onScroll();
}

if (!gsap || !ScrollTrigger || reduced) {
  staticSetup();
} else {
  gsap.registerPlugin(ScrollTrigger);
  // Phones resize the viewport when the address bar shows/hides; don't recalculate (and jump) for that
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* ---------------- Smooth scroll ---------------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  $$('a[href^="#"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      const target = $(a.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.6 });
      else target.scrollIntoView({ behavior: "smooth" });
    })
  );

  /* ---------------- Per-frame: universe stage, progress bar, nav ---------------- */
  const nav = $(".nav");
  const bar = $(".scroll-progress i");
  let lastY = 0;
  gsap.ticker.add(() => {
    const y = window.scrollY;
    { const sp = stageProgress(); universe?.setProgress(sp); datafield?.setProgress(sp); }
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    nav.classList.toggle("scrolled", y > 40);
    nav.classList.toggle("hidden", y > lastY + 2 && y > 300);
    if (y < lastY - 2) nav.classList.remove("hidden");
    lastY = y;
  });

  /* ---------------- Hero setup (hidden until preloader finishes) ---------------- */
  const heroChars = $$("[data-split]").flatMap((el) => { const c = splitChars(el); el.classList.add("is-split"); return c; });
  // Give every letter of the gradient line a slice of ONE shared gradient, so the colour flows across the name
  const gradLine = $(".hero-name .grad");
  const fitGradient = () => {
    if (!gradLine) return;
    const chars = $$(".char", gradLine);
    if (!chars.length) return;
    const x0 = chars[0].offsetLeft;
    const last = chars[chars.length - 1];
    const w = last.offsetLeft + last.offsetWidth - x0; // width of the text itself, not the whole line
    chars.forEach((c) => {
      c.style.backgroundSize = `${w}px 100%`;
      c.style.backgroundPosition = `${x0 - c.offsetLeft}px 0`;
    });
  };
  fitGradient();
  addEventListener("resize", fitGradient);
  document.fonts?.ready.then(fitGradient);
  gsap.set(heroChars, { yPercent: 115, rotate: 8 });
  gsap.set("[data-hero]", { y: 30, opacity: 0 });

  function heroIntro() {
    const tl = gsap.timeline();
    tl.to(heroChars, { yPercent: 0, rotate: 0, duration: 1.3, ease: "expo.out", stagger: 0.035 })
      .to("[data-hero]", { y: 0, opacity: 1, duration: 1, ease: "power3.out", stagger: 0.1 }, "-=0.9")
      // leave the letters with no transform once they've landed (avoids Safari repaint glitches with gradient text)
      .add(() => { gsap.set(heroChars, { clearProps: "transform" }); lenis?.start(); startScramble($("#scramble"), ["markets", "risk", "tastings", "pipelines", "data", "markets"]); });
    return tl;
  }

  /* ---------------- Preloader ---------------- */
  const pre = $(".preloader");
  const count = $(".pre-count");
  const obj = { v: 0 };
  gsap.set(".pre-dots circle", { scale: 0, transformOrigin: "center" });
  gsap.timeline()
    .to(".pre-dots circle", { scale: 1, duration: 0.5, ease: "back.out(3)", stagger: 0.06 }, 0)
    .to(obj, { v: 100, duration: 1.9, ease: "power2.inOut", onUpdate: () => (count.textContent = String(Math.round(obj.v)).padStart(3, "0")) }, 0)
    .to(".pre-line", { strokeDashoffset: 0, duration: 1.5, ease: "power2.inOut" }, 0.3)
    .to(".pre-inner", { opacity: 0, y: -20, duration: 0.5, ease: "power2.in" }, "+=0.15")
    .to(pre, { clipPath: "inset(0 0 100% 0)", duration: 1.1, ease: "expo.inOut" }, "-=0.1")
    .add(heroIntro(), "-=0.55")
    .add(() => pre.remove());

  /* ---------------- Section titles ---------------- */
  $$("[data-split-title]").forEach((el) => {
    const chars = splitChars(el);
    gsap.from(chars, {
      yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.025,
      scrollTrigger: { trigger: el, start: "top 88%" },
    });
  });

  /* ---------------- Generic reveals ---------------- */
  $$("[data-reveal]").forEach((el) =>
    gsap.from(el, { y: 60, opacity: 0, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } })
  );

  /* ---------------- Scroll-scrubbed word highlight ---------------- */
  $$(".scrub-text").forEach((el) => {
    const words = splitWords(el);
    gsap.fromTo(words, { opacity: 0.14 }, {
      opacity: 1, stagger: 0.08, ease: "none",
      scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 50%", scrub: true },
    });
  });

  /* ---------------- Portrait parallax + reveal ---------------- */
  const portraitMedia = $(".portrait-card img, .portrait-card video");
  if (portraitMedia) {
    gsap.fromTo(portraitMedia, { yPercent: -6, scale: 1.08 }, {
      yPercent: 6, scale: 1, ease: "none",
      scrollTrigger: { trigger: ".portrait-card", start: "top bottom", end: "bottom top", scrub: true },
    });
    gsap.from(".portrait-card", {
      clipPath: "inset(100% 0% 0% 0% round 26px)", duration: 1.6, ease: "expo.inOut",
      scrollTrigger: { trigger: ".portrait-card", start: "top 85%" },
    });
  }

  /* ---------------- Stats ---------------- */
  // Safety net: if animation frames don't run (background tab, headless renderer, screenshot tool),
  // jump each stat animation to its end a moment after it triggers, so it never stays frozen at 0.
  const settle = (start, trigger) => ({
    trigger, start, once: true,
    onEnter: (self) => { const a = self.animation; setTimeout(() => a && a.progress() < 1 && a.progress(1), 2800); },
  });
  $$("[data-count]").forEach((el) => {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || "0", 10);
    // The real value stays in the HTML (for link previews, crawlers, no-JS readers).
    // The count-up from 0 starts only as the number reaches the bottom edge, so visitors never see it jump.
    const o = { v: 0 };
    gsap.to(o, {
      v: target, duration: 2.2, ease: "power3.out",
      scrollTrigger: settle("top bottom", el),
      onUpdate: () => (el.textContent = o.v.toFixed(dec)),
      onComplete: () => (el.textContent = target.toFixed(dec)),
    });
  });
  $$(".donut .fill").forEach((c) => {
    const C = 2 * Math.PI * 52;
    gsap.set(c, { strokeDasharray: C, strokeDashoffset: C });
    gsap.to(c, { strokeDashoffset: C * (1 - parseFloat(c.dataset.donut)), duration: 2.2, ease: "power3.out", scrollTrigger: settle("top 92%", c) });
  });
  gsap.to(".dots .hit", {
    backgroundColor: "#ff9f43", boxShadow: "0 0 12px rgba(255,159,67,.8)", duration: 0.4, stagger: 0.16,
    scrollTrigger: settle("top 92%", ".dots"),
  });
  gsap.from(".bar i", { scaleX: 0, duration: 2.2, ease: "power3.out", scrollTrigger: settle("top 92%", ".bar") });
  gsap.from(".medal", { rotateY: 720, scale: 0.4, duration: 2.2, ease: "power3.out", scrollTrigger: settle("top 92%", ".medal") });
  gsap.from(".meter i", { scaleX: 0, duration: 1.4, ease: "power3.out", stagger: 0.1, scrollTrigger: settle("top 85%", ".meters") });

  /* ---------------- Work: cards slide in once (the carousel itself is set up above) ---------------- */
  gsap.from(".work-track .case", {
    x: 80, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.08, clearProps: "transform,opacity",
    scrollTrigger: { trigger: ".work-track", start: "top 85%" },
  });
  gsap.from(".work-bar", { scaleX: 0, transformOrigin: "left", duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ".work-bar", start: "top 95%" } });

  /* ---------------- Timeline line ---------------- */
  gsap.from(".tl-line i", {
    scaleY: 0, ease: "none",
    scrollTrigger: { trigger: ".timeline", start: "top 70%", end: "bottom 65%", scrub: true },
  });

  /* ---------------- Chessboard tilts upright as it scrolls in ---------------- */
  gsap.fromTo("#chessboard", { "--tilt": "62deg", "--spin": "-28deg" }, {
    "--tilt": "38deg", "--spin": "-10deg", ease: "none",
    scrollTrigger: { trigger: ".chess-stage", start: "top bottom", end: "center 45%", scrub: true },
  });

  /* ---------------- Contact marquee responds to scroll velocity ---------------- */
  ScrollTrigger.create({
    trigger: ".contact", start: "top bottom", end: "bottom top",
    onUpdate: (self) => gsap.to(".marquee-track", { skewX: gsap.utils.clamp(-12, 12, self.getVelocity() / -300), duration: 0.4, overwrite: true }),
  });

  /* ---------------- Pointer effects (desktop) ---------------- */
  if (finePointer) {
    const dot = $(".cursor-dot"), ring = $(".cursor-ring");
    const dx = gsap.quickTo(dot, "x", { duration: 0.08 }), dy = gsap.quickTo(dot, "y", { duration: 0.08 });
    const rx = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3" });
    let cursorOn = false;
    window.addEventListener("pointermove", (e) => {
      if (!cursorOn) {
        cursorOn = true;
        gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
        document.documentElement.classList.add("has-cursor");
      }
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      universe?.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    });
    document.addEventListener("pointerover", (e) => {
      const overTrack = !!e.target.closest(".work-track");
      ring.classList.toggle("drag", overTrack);
      ring.classList.toggle("hover", !!e.target.closest("a, button, .case, .cred, #constellation, .work-track"));
    });

    $$("[data-magnetic]").forEach((el) => {
      const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1, 0.4)" });
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.3);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.4);
      });
      el.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    });

    $$(".tilt").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", `${px * 100}%`);
        el.style.setProperty("--my", `${py * 100}%`);
        gsap.to(el, { rotateY: (px - 0.5) * 8, rotateX: (0.5 - py) * 8, transformPerspective: 900, duration: 0.5, ease: "power2.out" });
      });
      el.addEventListener("pointerleave", () => gsap.to(el, { rotateX: 0, rotateY: 0, duration: 0.8, ease: "power3.out" }));
    });
  }

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

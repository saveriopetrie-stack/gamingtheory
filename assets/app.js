/* ============================================================
   全局脚本：导航 / 强调色与深浅主题 / 滚动动画 / 通用工具
   ============================================================ */

const SITE_NAME = "博弈论 · 从入门到顶级";

const NAV = [
  { href: "index.html",     label: "首页" },
  { href: "ch1.html",       label: "01 什么是博弈" },
  { href: "ch2.html",       label: "02 纳什均衡" },
  { href: "ch3.html",       label: "03 动态博弈" },
  { href: "ch4.html",       label: "04 混合策略" },
  { href: "ch5.html",       label: "05 重复博弈" },
  { href: "ch6.html",       label: "06 不完全信息" },
  { href: "ch7.html",       label: "07 拍卖与机制设计" },
  { href: "ch8.html",       label: "08 演化与学习" },
  { href: "ch9.html",       label: "09 行为与前沿" },
  { href: "labs.html",      label: "实验馆" },
  { href: "refs.html",      label: "文献库" },
  { href: "glossary.html",  label: "术语表" },
];

const ACCENTS = [
  { id: "blue",     name: "经典蓝",   c: "#0071e3" },
  { id: "purple",   name: "紫罗兰",   c: "#6b3df0" },
  { id: "pink",     name: "樱粉",     c: "#d6336c" },
  { id: "orange",   name: "暖橙",     c: "#c2690a" },
  { id: "green",    name: "松绿",     c: "#0f7b46" },
  { id: "graphite", name: "石墨",     c: "#3a3a3c" },
];

/* localStorage 在部分浏览器的 file:// 下会抛异常，必须容错 */
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } }

function currentPage() {
  const f = location.pathname.split("/").pop();
  return !f ? "index.html" : f;
}

/* ---------- 导航 ---------- */
function buildNav() {
  const cur = currentPage();
  const links = NAV.map(n =>
    `<a href="${n.href}"${n.href === cur ? ' class="active"' : ""}>${n.label}</a>`
  ).join("");

  const swatches = ACCENTS.map(a =>
    `<button class="swatch" data-accent="${a.id}" title="${a.name}" style="color:${a.c}">
       <span style="background:${a.c}"></span></button>`
  ).join("");

  const nav = document.createElement("nav");
  nav.className = "nav";
  nav.innerHTML = `
    <div class="nav-inner">
      <a class="nav-brand" href="index.html">${SITE_NAME}</a>
      <div class="nav-links">${links}</div>
      <div class="nav-right" style="position:relative">
        <button class="icon-btn" id="paletteBtn" title="配色与外观" aria-label="配色与外观">◐</button>
        <div class="palette" id="palette" role="dialog" aria-label="外观设置">
          <h5>强调色</h5>
          <div class="swatches">${swatches}</div>
          <h5>外观</h5>
          <div class="seg" id="themeSeg">
            <button data-theme="light">浅色</button>
            <button data-theme="dark">深色</button>
            <button data-theme="auto">自动</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.prepend(nav);

  const bar = document.createElement("div");
  bar.className = "progress";
  bar.id = "progressBar";
  document.body.prepend(bar);

  wireAppearance();
}

/* ---------- 配色 / 深浅主题 ---------- */
function applyAppearance() {
  const mode = lsGet("gt-mode") || "auto";
  const accent = lsGet("gt-accent") || "blue";
  const dark = mode === "dark" ||
    (mode === "auto" && window.matchMedia &&
     window.matchMedia("(prefers-color-scheme: dark)").matches);

  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  document.documentElement.setAttribute("data-accent", accent);

  $$("#palette .swatch").forEach(b =>
    b.classList.toggle("on", b.dataset.accent === accent));
  $$("#themeSeg button").forEach(b =>
    b.classList.toggle("on", b.dataset.theme === mode));
}

/* 主题变化后让实验重绘（canvas 画的是固定颜色，不会自动跟随） */
function fireRedraw() {
  (window.__gtRedraws || []).forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });
}

function wireAppearance() {
  const btn = document.getElementById("paletteBtn");
  const panel = document.getElementById("palette");
  if (!btn || !panel) return;

  btn.addEventListener("click", e => {
    e.stopPropagation();
    panel.classList.toggle("open");
  });
  document.addEventListener("click", e => {
    if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove("open");
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") panel.classList.remove("open");
  });

  panel.querySelectorAll(".swatch").forEach(b => b.addEventListener("click", () => {
    lsSet("gt-accent", b.dataset.accent);
    applyAppearance();
    fireRedraw();
  }));
  panel.querySelectorAll("#themeSeg button").forEach(b => b.addEventListener("click", () => {
    lsSet("gt-mode", b.dataset.theme);
    applyAppearance();
    fireRedraw();
  }));

  // 系统深浅色变化时（auto 模式）自动跟随
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onMQ = () => { if ((lsGet("gt-mode") || "auto") === "auto") { applyAppearance(); fireRedraw(); } };
    if (mq.addEventListener) mq.addEventListener("change", onMQ);
    else if (mq.addListener) mq.addListener(onMQ);
  }
  applyAppearance();
}

/* ---------- 阅读进度 + 导航状态 ---------- */
function initProgress() {
  const bar = document.getElementById("progressBar");
  const nav = document.querySelector(".nav");
  function upd() {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + "%";
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", upd, { passive: true });
  window.addEventListener("resize", upd);
  upd();
}

/* ---------- 滚动揭示 ---------- */
function initReveal() {
  const reduce = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;

  const sel = "h2, h3, .matrix-wrap, .note, .formula, table.plain, .card, .card-quiet," +
              ".chapter-card, .toc, .reflist, pre";
  const els = $$(sel).filter(el => !el.closest(".lab") && !el.closest(".hero"));
  els.forEach(el => el.classList.add("reveal"));

  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      io.unobserve(en.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.04 });

  els.forEach((el, i) => {
    el.style.setProperty("--rd", (i % 4) * 60 + "ms");
    io.observe(el);
  });

  // 实验卡片单独处理：进入视口时才初始化内部动画
  $$(".lab").forEach(el => {
    el.classList.add("reveal");
    el.style.setProperty("--rd", "0ms");
    io.observe(el);
  });
}

/* hero 入场 */
function initHero() {
  const hero = document.querySelector(".hero .wrap");
  if (!hero) return;
  [...hero.children].forEach((el, i) => {
    el.classList.add("hero-anim");
    el.style.animationDelay = (120 + i * 110) + "ms";
  });
}

/* 数字滚动 */
function initCountUp() {
  const reduce = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const els = $$("[data-count]");
  if (!els.length || !("IntersectionObserver" in window)) return;
  if (reduce) {
    els.forEach(el => el.textContent = el.dataset.count + (el.dataset.suffix || ""));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      const target = +el.dataset.count;
      const suffix = el.dataset.suffix || "";
      const dur = 1100, t0 = performance.now();
      function tick(now) {
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * e) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.4 });
  els.forEach(el => io.observe(el));
}

/* ---------- 通用工具 ---------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const fmt = (n, d = 2) => Number(n).toFixed(d);
const clamp01 = x => Math.max(0, Math.min(1, x));

/* 生成 2×2 支付矩阵 HTML */
function matrixHTML(opt) {
  const { rows, cols, rowPay, colPay, brRow, brCol, caption } = opt;
  let h = '<div class="matrix-wrap"><table class="matrix"><thead><tr><th></th>';
  cols.forEach(c => h += `<th>${c}</th>`);
  h += "</tr></thead><tbody>";
  rows.forEach((r, i) => {
    h += `<tr><th>${r}</th>`;
    cols.forEach((c, j) => {
      const cls = (brRow && brRow[i][j] ? " br" : "") +
                  (brCol && brCol[i][j] ? " brc" : "");
      h += `<td class="${cls.trim()}">${rowPay[i][j]}, ${colPay[i][j]}</td>`;
    });
    h += "</tr>";
  });
  h += "</tbody></table>";
  if (caption) h += `<p class="matrix-cap">${caption}</p>`;
  h += "</div>";
  return h;
}

/* 2×2 纯策略纳什均衡（下划线法） */
function pureNE(rowPay, colPay) {
  const br = (pay, axis) => {
    const out = [[false, false], [false, false]];
    if (axis === "row") {           // 固定行，跨列取最大 → 列参与者的 BR
      for (let i = 0; i < 2; i++) {
        const m = Math.max(pay[i][0], pay[i][1]);
        for (let j = 0; j < 2; j++) out[i][j] = pay[i][j] === m;
      }
    } else {                        // 固定列，跨行取最大 → 行参与者的 BR
      for (let j = 0; j < 2; j++) {
        const m = Math.max(pay[0][j], pay[1][j]);
        for (let i = 0; i < 2; i++) out[i][j] = pay[i][j] === m;
      }
    }
    return out;
  };
  const brRow = br(rowPay, "col");
  const brCol = br(colPay, "row");
  const ne = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++)
    if (brRow[i][j] && brCol[i][j]) ne.push([i, j]);
  return { brRow, brCol, ne };
}

/* 2×2 混合策略纳什均衡 */
function mixedNE(rowPay, colPay) {
  const [a, b] = rowPay[0], [c, d] = rowPay[1];
  const e = colPay[0][0], f = colPay[0][1], g = colPay[1][0], h = colPay[1][1];
  const denQ = a - b - c + d;
  const denP = e - f - g + h;
  let q = denQ === 0 ? null : (d - b) / denQ;   // 列选第 0 列的概率
  let p = denP === 0 ? null : (h - g) / denP;   // 行选第 0 行的概率
  if (q !== null && (q < -1e-9 || q > 1 + 1e-9)) q = null;
  if (p !== null && (p < -1e-9 || p > 1 + 1e-9)) p = null;
  return { p: p === null ? null : clamp01(p), q: q === null ? null : clamp01(q) };
}

/* Canvas 折线图（首次绘制带描线动画） */
function drawLines(canvas, series, opts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 600;
  const H = opts.height || 200;
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.height = H + "px";
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const css = getComputedStyle(document.documentElement);
  const cText3 = css.getPropertyValue("--text-3").trim() || "#999";
  const cLine  = css.getPropertyValue("--hairline-soft").trim() || "#eee";
  const cText  = css.getPropertyValue("--text").trim() || "#000";

  const pad = { l: 42, r: 14, t: 16, b: 28 };
  const all = series.flatMap(s => s.data);
  if (!all.length) return;
  let min = opts.min !== undefined ? opts.min : Math.min(...all);
  let max = opts.max !== undefined ? opts.max : Math.max(...all);
  if (max === min) { max += 1; min -= 1; }
  const n = Math.max(1, series[0].data.length - 1);
  const X = i => pad.l + (W - pad.l - pad.r) * (i / n);
  const Y = v => pad.t + (H - pad.t - pad.b) * (1 - (v - min) / (max - min));

  function draw(p) {
    g.clearRect(0, 0, W, H);
    // 网格与刻度
    g.strokeStyle = cLine; g.lineWidth = 1;
    g.font = "11px -apple-system, sans-serif"; g.fillStyle = cText3;
    for (let k = 0; k <= 4; k++) {
      const v = min + (max - min) * k / 4, y = Y(v);
      g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke();
      g.fillText(String(Math.round(v * 100) / 100), 6, y + 4);
    }
    // 曲线（按进度裁剪，形成"描出来"的效果）
    g.save();
    g.beginPath();
    g.rect(0, 0, pad.l + (W - pad.l - pad.r + 6) * p, H);
    g.clip();
    series.forEach(s => {
      if (!s.data.length) return;
      g.strokeStyle = s.color; g.lineWidth = 2.2; g.lineJoin = "round"; g.lineCap = "round";
      g.beginPath();
      s.data.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
      g.stroke();
      const last = s.data[s.data.length - 1];
      if (last !== undefined && p > .98) {
        g.fillStyle = s.color;
        g.beginPath(); g.arc(X(s.data.length - 1), Y(last), 3.2, 0, Math.PI * 2); g.fill();
      }
    });
    g.restore();
    // 调用方的叠加层（如理论均衡虚线）——每帧都画，避免被描线动画清掉
    if (opts.after) opts.after(g, { X, Y, W, H, pad });
    // 图例
    g.font = "11.5px -apple-system, sans-serif";
    let lx = pad.l + 2;
    series.forEach(s => {
      g.fillStyle = s.color; g.fillRect(lx, 4, 9, 9);
      g.fillStyle = cText; g.fillText(s.name, lx + 14, 12.5);
      lx += 22 + g.measureText(s.name).width;
    });
  }

  const reduce = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && !canvas.__animated) {
    canvas.__animated = true;
    const dur = 620, t0 = performance.now();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      draw(1 - Math.pow(1 - p, 3));
      if (p < 1) requestAnimationFrame(tick);
    })(performance.now());
  } else {
    draw(1);
  }
}

/* ---------- 启动 ---------- */
/* 任何一步出错都不能拖垮后面的步骤 —— 尤其是 initLabs，
   它一旦不执行，整站实验会全部变成空白 */
function boot() {
  const steps = [buildNav, initProgress, initHero, initCountUp];
  steps.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  try { if (typeof initLabs === "function") initLabs(); } catch (e) { console.error(e); }
  try { initReveal(); } catch (e) { console.error(e); }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}

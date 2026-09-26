/* ============================================================
   互动实验馆 —— 全部模拟器与求解器
   每个实验通过 <div data-lab="名字"> 挂载
   ============================================================ */

/* 主题/强调色切换后，canvas 里画死的颜色不会自动跟随，这里登记重绘回调 */
window.__gtRedraws = window.__gtRedraws || [];
const regRedraw = fn => { window.__gtRedraws.push(fn); };

/* ---------- 公用：读数（跟随主题） ---------- */
function themeColor(name, fallback) {
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue(name).trim();
  return v || fallback;
}
const C = () => ({
  text:  themeColor("--text", "#000"),
  text2: themeColor("--text-2", "#666"),
  text3: themeColor("--text-3", "#999"),
  line:  themeColor("--hairline-soft", "#eee"),
  accent: themeColor("--accent", "#0071e3"),
  accent2: themeColor("--accent-2", "#5e5ce6"),
  red:   themeColor("--red", "#d70015"),
  green: themeColor("--green", "#007a3d"),
});
function hidpi(canvas, h) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 600;
  canvas.width = W * dpr; canvas.height = h * dpr;
  canvas.style.height = h + "px";
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, h);
  return { g, W, H: h };
}

/* ============================================================
   实验 1：迭代囚徒困境（对局 + 全部策略对照）
   ============================================================ */
const PD = { T: 5, R: 3, P: 1, S: 0 };
const PD_STRATS = {
  ALLD: { name: "永远背叛 (ALLD)", fn: () => "D" },
  ALLC: { name: "永远合作 (ALLC)", fn: () => "C" },
  // 注意：传入 bot 的历史 h 中，h[].me 是 bot 自己的上一步，h[].opp 是用户的上一步
  TFT:  { name: "一报还一报 (TFT)", fn: (h) => h.length ? h[h.length - 1].opp : "C" },
  GRIM: { name: "冷酷触发 (Grim)", fn: (h) => h.some(x => x.opp === "D") ? "D" : "C" },
  WSLS: { name: "赢定输变 (WSLS/Pavlov)", fn: (h) => {
            if (!h.length) return "C";
            const l = h[h.length - 1];
            const myPay = l.me === "C" ? (l.opp === "C" ? PD.R : PD.S)
                                      : (l.opp === "C" ? PD.T : PD.P);
            const last = l.me;
            return myPay >= PD.R ? last : (last === "C" ? "D" : "C");
          } },
  TF2T: { name: "两报还一报 (TF2T)", fn: (h) => {
            const n = h.length;
            if (n < 2) return "C";
            return (h[n - 1].opp === "D" && h[n - 2].opp === "D") ? "D" : "C";
          } },
  RAND: { name: "随机 50/50", fn: () => Math.random() < .5 ? "C" : "D" },
};
const PD_ORDER = ["TFT", "GRIM", "WSLS", "TF2T", "ALLD", "ALLC", "RAND"];

function pdPayoff(a, b) {
  if (a === "C" && b === "C") return [PD.R, PD.R];
  if (a === "C" && b === "D") return [PD.S, PD.T];
  if (a === "D" && b === "C") return [PD.T, PD.S];
  return [PD.P, PD.P];
}
function lab_pd(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 1 · 迭代囚徒困境：你和机器对局</h3>
      <span class="badge">T=5, R=3, P=1, S=0</span></div>
    <p class="lab-sub">每轮选「合作 C」或「背叛 D」。支付：双方合作各得 3；你背叛对方合作你得 5、对方 0；都背叛各得 1。
      一次性博弈里，背叛是<strong>严格占优策略</strong>；重复博弈里，未来的影子（shadow of the future）可能救活合作。</p>
    <div class="lab-body">
      <div>
        <div class="row">
          <button class="pill big coop" data-move="C">合作 C</button>
          <button class="pill big def"  data-move="D">背叛 D</button>
          <span style="flex:1"></span>
          <button class="pill" data-reset>重开</button>
        </div>
        <div class="row">
          <label class="field" style="margin:0">对手策略</label>
          <select data-opp>
            ${PD_ORDER.map(k => `<option value="${k}">${PD_STRATS[k].name}</option>`).join("")}
          </select>
          <label class="field" style="margin:0 0 0 12px">轮数</label>
          <select data-rounds>
            <option value="1">1 轮（一次性）</option>
            <option value="10" selected>10 轮（已知终点）</option>
            <option value="50">50 轮</option>
            <option value="0">无限期（每轮 20% 概率结束）</option>
          </select>
        </div>
        <canvas class="plot" data-chart height="190"></canvas>
        <p class="matrix-cap">累计得分曲线 — 你（强调色） vs 对手（红）</p>
      </div>
      <div>
        <div class="lab-panel">
          <h4>比分板</h4>
          <table class="scoretable">
            <tr><td>轮次</td><td><span data-round>0</span></td></tr>
            <tr><td>你的累计</td><td><b data-score1 style="color:var(--accent)">0</b></td></tr>
            <tr><td>对手累计</td><td><b data-score2 style="color:var(--red)">0</b></td></tr>
            <tr><td>你的合作率</td><td><span data-coop>0%</span></td></tr>
          </table>
          <div class="result-box" data-msg>选一个策略，开始对局。</div>
        </div>
        <div class="lab-panel" style="margin-top:14px">
          <h4>对局记录</h4>
          <div class="hist" data-hist></div>
        </div>
      </div>
    </div>`;

  const sel = s => root.querySelector(s);
  let hist = [], round = 0, s1 = 0, s2 = 0, maxRounds = 10, opp = "TFT", over = false;

  function reset() {
    hist = []; round = 0; s1 = 0; s2 = 0; over = false;
    maxRounds = +sel("[data-rounds]").value;
    opp = sel("[data-opp]").value;
    sel("[data-hist]").innerHTML = "";
    sel("[data-msg]").textContent = "选一个策略，开始对局。";
    render();
  }
  function render() {
    sel("[data-round]").textContent = round + (maxRounds ? " / " + maxRounds : "");
    sel("[data-score1]").textContent = s1;
    sel("[data-score2]").textContent = s2;
    const cc = hist.filter(h => h.me === "C").length;
    sel("[data-coop]").textContent = hist.length
      ? Math.round(cc / hist.length * 100) + "%" : "0%";
    const c = C();
    drawLines(sel("[data-chart]"), [
      { name: "你", color: c.accent, data: hist.map((_, i) =>
          hist.slice(0, i + 1).reduce((a, h) => a + h.p1, 0)) },
      { name: "对手", color: c.red, data: hist.map((_, i) =>
          hist.slice(0, i + 1).reduce((a, h) => a + h.p2, 0)) },
    ], { height: 190, min: 0 });
  }
  function play(me) {
    if (over) return;
    const botMove = PD_STRATS[opp].fn(hist.map(h => ({ me: h.opp, opp: h.me })));
    const [p1, p2] = pdPayoff(me, botMove);
    hist.push({ me, opp: botMove, p1, p2 });
    s1 += p1; s2 += p2; round++;
    const row = document.createElement("div");
    row.className = "hist-row";
    row.innerHTML = `<span class="r">R${round}</span>
      <span class="you ${me === "C" ? "c-coop" : "c-def"}">${me === "C" ? "合作" : "背叛"}</span>
      <span class="ai ${botMove === "C" ? "c-coop" : "c-def"}">${botMove === "C" ? "合作" : "背叛"}</span>
      <span class="pt">+${p1} / +${p2}</span>`;
    sel("[data-hist]").prepend(row);
    render();
    if (maxRounds && round >= maxRounds) { over = true; finish(); }
    else if (maxRounds === 0 && Math.random() < .2) { over = true; finish(); }
  }
  function finish() {
    const cc = hist.filter(h => h.me === "C").length / hist.length;
    const iDefected = hist.some(h => h.me === "D");
    let m = "";
    if (opp === "ALLD") m = "对「永远背叛」，你最好的应对就是也一直背叛——合作只会让你每轮得 0。";
    else if (opp === "ALLC") m = "对「永远合作」，背叛能每轮榨取 5 分。但这只在对方永不反击时成立——现实中这样的对手活不长。";
    else if (opp === "TFT") m = cc > .6
      ? "你合作了，TFT 也回报合作，双方都拿到接近 3/轮。TFT 的核心是<strong>善良、可报复、宽容</strong>。"
      : "你背叛了，TFT 下一轮立刻报复。<strong>一报还一报</strong>让背叛的短期收益被未来的损失抵消。";
    else if (opp === "GRIM") m = iDefected
      ? "你背叛过一次，冷酷触发从此永远背叛，你之后每轮最多只能拿 1 分。它是最强的威慑，但也最不宽容。"
      : "你一直合作，冷酷触发也一直合作。但只要背叛一次，它就再也不会原谅你。";
    else if (opp === "WSLS") m = "赢定输变（Pavlov）：赢了就重复，输了就改变。它在有噪声的环境里比 TFT 更能从误会中自我修复。";
    else if (opp === "TF2T") m = "两报还一报只在你<strong>连续</strong>背叛两次后才报复——隔一轮背叛一次它永远不会惩罚你。宽容能抗噪声，但也容易被精明的对手剥削。";
    else m = "随机对手不理会你做了什么，所以对它来说背叛始终更划算——对手不对你的行为做出反应，就没有「未来的影子」，也就没有合作的理由。";
    if (maxRounds === 1) m += "<br><small>这是一次性博弈：背叛是严格占优策略。</small>";
    else if (maxRounds > 1) m += "<br><small>理论提示：轮数有限且已知、且双方完全理性时，<strong>逆向归纳</strong>会让合作从最后一轮开始逐轮瓦解（与第三、五章的连锁店悖论同一逻辑）。</small>";
    sel("[data-msg]").innerHTML = m;
  }
  root.querySelectorAll("[data-move]").forEach(b =>
    b.addEventListener("click", () => play(b.dataset.move)));
  sel("[data-opp]").addEventListener("change", reset);
  sel("[data-rounds]").addEventListener("change", reset);
  sel("[data-reset]").addEventListener("click", reset);
  reset();
  regRedraw(render);
}

/* ============================================================
   实验 2：2×2 博弈求解器（下划线法 + 最佳响应图 + 混合均衡）
   ============================================================ */
function lab_solver(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 2 · 2×2 博弈求解器</h3>
      <span class="badge">纯策略 + 混合策略 NE</span></div>
    <p class="lab-sub">改任意数字，实时看<strong>下划线法</strong>找出的纯策略纳什均衡，以及<strong>最佳响应图</strong>的交点（含混合策略均衡）。
      预设里包含囚徒困境、性别之战、猎鹿、斗鸡、猜硬币。</p>
    <div class="row">
      <label class="field" style="margin:0">预设</label>
      <select data-preset>
        <option value="pd">囚徒困境 Prisoner's Dilemma</option>
        <option value="bos">性别之战 Battle of the Sexes</option>
        <option value="stag">猎鹿博弈 Stag Hunt</option>
        <option value="chicken">斗鸡博弈 Chicken / Hawk-Dove</option>
        <option value="penny">猜硬币 Matching Pennies（零和）</option>
        <option value="custom">自定义</option>
      </select>
      <button class="pill" data-random>随机生成</button>
    </div>
    <div class="lab-body">
      <div>
        <div class="card-quiet" style="padding:18px">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
            <div>
              <h4 style="margin-top:0">行参与者（Row）支付</h4>
              ${[[0,0],[0,1],[1,0],[1,1]].map(([i,j],k) => `
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                  <span style="font-family:var(--font-mono);font-size:12px;min-width:54px;color:var(--text-3)">
                    R${["U","U","D","D"][k]} vs ${["L","R","L","R"][k]}</span>
                  <input type="number" step="1" style="width:78px" data-rp="${i}-${j}">
                </div>`).join("")}
            </div>
            <div>
              <h4 style="margin-top:0">列参与者（Column）支付</h4>
              ${[[0,0],[0,1],[1,0],[1,1]].map(([i,j],k) => `
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                  <span style="font-family:var(--font-mono);font-size:12px;min-width:54px;color:var(--text-3)">
                    C${["U","U","D","D"][k]} vs ${["L","R","L","R"][k]}</span>
                  <input type="number" step="1" style="width:78px" data-cp="${i}-${j}">
                </div>`).join("")}
            </div>
          </div>
        </div>
        <div data-matrix style="margin-top:18px"></div>
      </div>
      <div>
        <div class="lab-panel">
          <h4>均衡解</h4>
          <div data-answer style="font-size:14.5px"></div>
        </div>
        <div class="lab-panel" style="margin-top:14px">
          <h4>最佳响应图</h4>
          <canvas class="plot" data-br height="250" style="height:250px"></canvas>
          <p class="matrix-cap" style="text-align:left">横轴 p＝行选 U 的概率，纵轴 q＝列选 L 的概率。
            强调色＝行的最佳响应，红＝列的最佳响应，交点（黑点）即纳什均衡。</p>
        </div>
      </div>
    </div>`;

  const PRESETS = {
    pd:      { rp: [[3,0],[5,1]], cp: [[3,5],[0,1]] },
    bos:     { rp: [[3,0],[0,2]], cp: [[2,0],[0,3]] },
    stag:    { rp: [[4,0],[3,3]], cp: [[4,3],[0,3]] },
    chicken: { rp: [[-6,2],[0,1]], cp: [[-6,0],[2,1]] },
    penny:   { rp: [[1,-1],[-1,1]], cp: [[-1,1],[1,-1]] },
  };
  const sel = s => root.querySelector(s);
  const readM = () => ({
    rp: [[+sel('[data-rp="0-0"]').value, +sel('[data-rp="0-1"]').value],
         [+sel('[data-rp="1-0"]').value, +sel('[data-rp="1-1"]').value]],
    cp: [[+sel('[data-cp="0-0"]').value, +sel('[data-cp="0-1"]').value],
         [+sel('[data-cp="1-0"]').value, +sel('[data-cp="1-1"]').value]],
  });
  function load(p) {
    [[0,0],[0,1],[1,0],[1,1]].forEach(([i,j]) => {
      sel(`[data-rp="${i}-${j}"]`).value = p.rp[i][j];
      sel(`[data-cp="${i}-${j}"]`).value = p.cp[i][j];
    });
    update();
  }
  function update() {
    const { rp, cp } = readM();
    const { brRow, brCol, ne } = pureNE(rp, cp);
    sel("[data-matrix]").innerHTML = matrixHTML({
      rows: ["U 上", "D 下"], cols: ["L 左", "R 右"],
      rowPay: rp, colPay: cp, brRow, brCol,
      caption: "左下三角＝行参与者的最佳响应；右下三角（红）＝列参与者的最佳响应；两角都有标记＝纯策略纳什均衡。"
    });
    const { p, q } = mixedNE(rp, cp);
    let a = "";
    if (ne.length) {
      a += `<p style="margin:0 0 8px"><b>纯策略纳什均衡</b>（${ne.length} 个）：</p><ul style="margin:0 0 10px;padding-left:18px">`;
      ne.forEach(([i, j]) => a += `<li>(${["U","D"][i]}, ${["L","R"][j]}) → 支付 (${rp[i][j]}, ${cp[i][j]})</li>`);
      a += "</ul>";
    } else {
      a += `<p style="margin:0 0 8px"><b>纯策略纳什均衡</b>：<span class="badge no">无</span></p>`;
    }
    const inside = x => x !== null && x > 1e-9 && x < 1 - 1e-9;
    if (inside(p) && inside(q)) {
      const vRow = q * rp[0][0] + (1 - q) * rp[0][1];
      const vCol = p * cp[0][0] + (1 - p) * cp[1][0];
      a += `<p style="margin:0"><b>混合策略纳什均衡</b>：行以 <code>p=${fmt(p)}</code> 选 U，
            列以 <code>q=${fmt(q)}</code> 选 L。<br>期望支付：行 <code>${fmt(vRow)}</code>，列 <code>${fmt(vCol)}</code>。</p>`;
    } else {
      a += `<p style="margin:0"><b>混合策略纳什均衡</b>：<span class="badge">不在内部（无完全混合均衡）</span></p>`;
    }
    const zero = rp[0][0] + cp[0][0] === 0 && rp[0][1] + cp[0][1] === 0 &&
                 rp[1][0] + cp[1][0] === 0 && rp[1][1] + cp[1][1] === 0;
    if (zero) a += `<p style="margin:10px 0 0"><small>该博弈为<strong>零和博弈</strong>（支付恒等于 0）。
      由 von Neumann 极小极大定理，其值存在且等于混合均衡值。</small></p>`;
    sel("[data-answer]").innerHTML = a;
    drawBR(sel("[data-br]"), rp, cp);
  }
  // 最佳响应是分段常数：对手概率 t 越过无差异点 t* 时跳变，t* 处画一整条"无差异"线
  function brSegments(d0, d1) {        // d(t) = 我选第 1 个策略减去选第 2 个策略的期望差，t∈[0,1] 线性
    const eps = 1e-9, segs = [], ind = [];
    if (Math.abs(d0) < eps && Math.abs(d1) < eps) return { all: true, segs, ind };
    const cuts = [0, 1];
    if (Math.abs(d1 - d0) > eps) { const t = d0 / (d0 - d1); if (t > eps && t < 1 - eps) cuts.splice(1, 0, t); }
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k], b = cuts[k + 1], v = d0 + (d1 - d0) * (a + b) / 2;
      segs.push({ a, b, choice: v > 0 ? 1 : 0 });
    }
    [0, 1].concat(cuts.slice(1, -1)).forEach(t => {
      if (Math.abs(d0 + (d1 - d0) * t) < 1e-7) ind.push(t);
    });
    return { all: false, segs, ind };
  }
  function drawBR(cv, rp, cp) {
    const c = C();
    const { g, W, H } = hidpi(cv, 260);
    const pad = 34, x0 = pad, y0 = H - pad, size = Math.min(W - pad - 14, H - pad - 14);
    const X = p => x0 + p * size, Y = q => y0 - q * size;
    g.strokeStyle = c.line; g.lineWidth = 1;
    g.strokeRect(x0, y0 - size, size, size);
    g.font = "10.5px -apple-system,sans-serif"; g.fillStyle = c.text3;
    g.fillText("0", x0 - 4, y0 + 13); g.fillText("1", x0 + size - 3, y0 + 13);
    g.fillText("1", 12, y0 - size + 4); g.fillText("0", 12, y0 + 3);
    g.fillStyle = c.text2; g.font = "11px -apple-system,sans-serif";
    g.fillText("p (行选U)", x0 + size / 2 - 22, y0 + 26);
    g.save(); g.translate(11, y0 - size / 2 + 20); g.rotate(-Math.PI / 2);
    g.fillText("q (列选L)", 0, 0); g.restore();

    const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    g.lineCap = "round";
    // 行的最佳响应：p*(q)。d(q) = EU(U) − EU(D)
    const rb = brSegments(rp[0][1] - rp[1][1], rp[0][0] - rp[1][0]);
    g.strokeStyle = c.accent; g.lineWidth = 2.6;
    if (rb.all) { g.globalAlpha = .18; g.fillStyle = c.accent; g.fillRect(X(0), Y(1), size, size); g.globalAlpha = 1; }
    rb.segs.forEach(s => line(X(s.choice), Y(s.a), X(s.choice), Y(s.b)));
    rb.ind.forEach(t => line(X(0), Y(t), X(1), Y(t)));
    // 列的最佳响应：q*(p)。d(p) = EU(L) − EU(R)
    const cb = brSegments(cp[1][0] - cp[1][1], cp[0][0] - cp[0][1]);
    g.strokeStyle = c.red; g.lineWidth = 2.6;
    if (cb.all) { g.globalAlpha = .18; g.fillStyle = c.red; g.fillRect(X(0), Y(1), size, size); g.globalAlpha = 1; }
    cb.segs.forEach(s => line(X(s.a), Y(s.choice), X(s.b), Y(s.choice)));
    cb.ind.forEach(t => line(X(t), Y(0), X(t), Y(1)));
    // 标出纳什均衡（交点）
    const dots = pureNE(rp, cp).ne.map(([i, j]) => [i === 0 ? 1 : 0, j === 0 ? 1 : 0]);
    const { p, q } = mixedNE(rp, cp);
    if (p !== null && q !== null && p > 1e-9 && p < 1 - 1e-9 && q > 1e-9 && q < 1 - 1e-9) dots.push([p, q]);
    g.fillStyle = c.text; 
    dots.forEach(([pp, qq]) => { g.beginPath(); g.arc(X(pp), Y(qq), 4.5, 0, Math.PI * 2); g.fill(); });
  }
  sel("[data-preset]").addEventListener("change", e => {
    const v = e.target.value;
    if (v !== "custom") load(PRESETS[v]);
  });
  sel("[data-random]").addEventListener("click", () => {
    const rnd = () => Math.floor(Math.random() * 11) - 5;
    load({ rp: [[rnd(), rnd()], [rnd(), rnd()]], cp: [[rnd(), rnd()], [rnd(), rnd()]] });
    sel("[data-preset]").value = "custom";
  });
  root.querySelectorAll("input[type=number]").forEach(i =>
    i.addEventListener("input", () => { sel("[data-preset]").value = "custom"; update(); }));
  load(PRESETS.pd);
  window.addEventListener("resize", () => {
    const { rp, cp } = readM(); drawBR(sel("[data-br]"), rp, cp);
  });
  regRedraw(update);
}

/* ============================================================
   实验 3：最后通牒博弈（Ultimatum Game）
   ============================================================ */
function lab_ultimatum(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 3 · 最后通牒博弈</h3>
      <span class="badge">子博弈精炼 vs 真实人类</span></div>
    <p class="lab-sub">100 元由你分配。对方可以接受（按方案分）或拒绝（双方归零）。
      <strong>逆向归纳</strong>预测：提议者给最小单位、回应者接受一切正数。但真实实验完全不是这样。</p>
    <div class="lab-body">
      <div>
        <div class="row" style="align-items:center">
          <label class="field" style="margin:0">你给对方</label>
          <input type="range" min="0" max="100" value="40" step="1" data-offer style="flex:1;min-width:180px">
          <b style="font-family:var(--font-mono);min-width:74px;text-align:right" data-offerv>40 元</b>
        </div>
        <div class="row">
          <button class="pill big" data-send>发出方案</button>
          <span class="badge" data-mode>模式：你是提议者</span>
          <span style="flex:1"></span>
          <button class="pill" data-switch>切换为回应者</button>
          <button class="pill" data-reset>清空</button>
        </div>
        <canvas class="plot" data-chart height="170"></canvas>
        <p class="matrix-cap">你的累计收益</p>
      </div>
      <div>
        <div class="lab-panel">
          <h4>结果</h4>
          <div data-msg class="result-box" style="margin-top:0;background:transparent;padding:0 0 4px">拖动滑块，发出你的方案。</div>
          <div style="margin-top:14px">
            <table class="scoretable">
              <tr><td>尝试次数</td><td><span data-n>0</span></td></tr>
              <tr><td>平均出价</td><td><span data-avg>0</span></td></tr>
              <tr><td>接受率</td><td><span data-acc>0%</span></td></tr>
              <tr><td>累计收益</td><td><b data-tot style="color:var(--accent)">0</b></td></tr>
            </table>
          </div>
        </div>
        <div class="lab-panel" style="margin-top:14px">
          <h4>文献基准</h4>
          <p style="font-size:13.5px;margin:0;color:var(--text-2)">
            Güth, Schmittberger &amp; Schwarze (1982)：众数出价 50%，中位数 40–50%；出价低于 20% 时约有一半被拒绝。
            15 个小规模社会的跨文化研究（Henrich et al. 2001）显示平均出价在约 26%–58% 之间，且市场一体化程度越高、平均出价越高。
          </p>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  let proposer = true, n = 0, accN = 0, sumOffer = 0, total = 0, series = [], pending = false;

  sel("[data-offer]").addEventListener("input", e => {
    sel("[data-offerv]").textContent = e.target.value + " 元";
  });
  function chart() {
    drawLines(sel("[data-chart]"),
      [{ name: "累计收益", color: C().accent, data: series.length ? series : [0] }],
      { height: 170, min: 0 });
  }
  function reset() {
    n = 0; accN = 0; sumOffer = 0; total = 0; series = []; pending = false;
    sel("[data-send]").disabled = false;
    sel("[data-n]").textContent = 0; sel("[data-avg]").textContent = 0;
    sel("[data-acc]").textContent = "0%"; sel("[data-tot]").textContent = 0;
    sel("[data-msg]").textContent = proposer ? "拖动滑块，发出你的方案。" : "点「抽取对方方案」，看看对方给你分多少。";
    chart();
  }
  function botRespond(offer) {                       // 人类式回应者：带噪声的公平阈值
    const thr = 18 + Math.random() * 24;             // 阈值 18–42
    const pAccept = 1 / (1 + Math.exp(-(offer - thr) / 3.5));
    return { accept: Math.random() < pAccept, thr: Math.round(thr) };
  }
  function act() {
    if (proposer) {
      const offer = +sel("[data-offer]").value;
      const r = botRespond(offer);
      n++; sumOffer += offer;
      if (r.accept) { accN++; total += 100 - offer; }
      sel("[data-msg]").innerHTML = r.accept
        ? `对方<b style="color:var(--green)">接受</b>（公平阈值约 ${r.thr} 元）。你拿到 <b>${100 - offer}</b> 元。`
        : `对方<b style="color:var(--red)">拒绝</b>（公平阈值约 ${r.thr} 元，你给得太少）。双方拿到 <b>0</b> 元。`;
      upd();
    } else {
      if (pending) return;                           // 上一个方案还没回应
      pending = true; sel("[data-send]").disabled = true;
      const offer = Math.floor(Math.random() * 51);  // 0–50
      sel("[data-msg]").innerHTML = `对方提议：给你 <b>${offer}</b> 元、自己留 ${100 - offer} 元。
        <div class="row" style="margin:12px 0 4px">
          <button class="pill coop" data-accbtn>接受（你得 ${offer}）</button>
          <button class="pill def" data-rejbtn>拒绝（双方 0）</button>
        </div>`;
      sel("[data-msg]").querySelector("[data-accbtn]").onclick = () => resolve(offer, true);
      sel("[data-msg]").querySelector("[data-rejbtn]").onclick = () => resolve(offer, false);
    }
  }
  function resolve(offer, a) {
    pending = false; sel("[data-send]").disabled = false;
    n++; sumOffer += offer;
    if (a) { accN++; total += offer;
      sel("[data-msg]").innerHTML = `你<b style="color:var(--green)">接受</b>了 ${offer} 元。
        <small>理性人应当接受任何正数——但多少人真的会接受 1 元？</small>`; }
    else {
      sel("[data-msg]").innerHTML = `你<b style="color:var(--red)">拒绝</b>了 ${offer} 元，付出代价维护公平。
        <small>这正是 Rabin (1993)、Fehr &amp; Schmidt (1999) 等「社会偏好」理论要解释的行为。</small>`; }
    upd();
  }
  function upd() {
    sel("[data-n]").textContent = n;
    sel("[data-avg]").textContent = n ? fmt(sumOffer / n, 1) : 0;
    sel("[data-acc]").textContent = n ? Math.round(accN / n * 100) + "%" : "0%";
    sel("[data-tot]").textContent = total;
    series.push(total);
    chart();
  }
  sel("[data-send]").addEventListener("click", act);
  sel("[data-switch]").addEventListener("click", () => {
    proposer = !proposer; reset();
    sel("[data-mode]").textContent = "模式：" + (proposer ? "你是提议者" : "你是回应者");
    sel("[data-send]").textContent = proposer ? "发出方案" : "抽取对方方案";
    sel("[data-switch]").textContent = proposer ? "切换为回应者" : "切换为提议者";
  });
  sel("[data-reset]").addEventListener("click", reset);
  reset();
  regRedraw(chart);
}

/* ============================================================
   实验 4：蜈蚣博弈（Centipede Game）
   ============================================================ */
const CENT = [
  { who: 1, stop: [4, 1] }, { who: 2, stop: [2, 8] }, { who: 1, stop: [16, 4] },
  { who: 2, stop: [8, 32] }, { who: 1, stop: [64, 16] }, { who: 2, stop: [32, 128] },
];
const CENT_END = [256, 64];   // N6 也继续时的终点支付（McKelvey & Palfrey 1992 六节点版 ×10）
function lab_centipede(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 4 · 蜈蚣博弈</h3><span class="badge">逆向归纳的尴尬</span></div>
    <p class="lab-sub">两个人轮流决定「拿走（Stop）」还是「继续（Pass）」。继续会让总盘子变大，
      但对方可能先下手。<strong>逆向归纳</strong>说：第一个节点就该拿走。你信吗？</p>
    <div class="lab-body">
      <div>
        <div class="card-quiet" style="padding:18px 20px">
          <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:13px;font-family:var(--font-mono)" data-nodes></div>
          <p style="margin:14px 0 0;font-size:13.5px;color:var(--text-2)" data-status>节点 1，轮到你（玩家 1）。</p>
        </div>
        <div class="row" style="margin-top:18px">
          <button class="pill big def" data-stop>拿走 Stop</button>
          <button class="pill big coop" data-pass>继续 Pass</button>
          <span style="flex:1"></span>
          <label class="field" style="margin:0">对手「继续」概率</label>
          <select data-bot>
            <option value="0">0%（完全理性）</option>
            <option value="0.3">30%</option>
            <option value="0.6" selected>60%（接近真人）</option>
            <option value="0.9">90%</option>
          </select>
          <button class="pill" data-reset>重来</button>
        </div>
      </div>
      <div>
        <div class="lab-panel">
          <h4>理论 vs 现实</h4>
          <p style="font-size:13.5px;margin:0;color:var(--text-2)">
            <b>子博弈精炼均衡（SPNE）</b>：玩家 1 在节点 1 立即拿走，支付 (4, 1)。
            推理方式是从最后一个节点往回推——这叫<strong>逆向归纳</strong>（Selten 1965）。
          </p>
          <p style="font-size:13.5px;margin:12px 0 0;color:var(--text-2)">
            <b>实验事实</b>：McKelvey &amp; Palfrey (1992) 的四节点蜈蚣博弈中，只有约
            <b>7%</b> 的对局在第一个节点就结束；大多数人会继续若干步，也有少数人一直走到最后。
          </p>
        </div>
        <div class="lab-panel" style="margin-top:14px">
          <h4>你的战绩</h4>
          <table class="scoretable">
            <tr><td>已玩局数</td><td><span data-n>0</span></td></tr>
            <tr><td>你在节点1就拿走</td><td><span data-first>0%</span></td></tr>
            <tr><td>平均收益</td><td><b data-avg style="color:var(--accent)">0</b></td></tr>
          </table>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  let node = 0, games = 0, firstStop = 0, sum = 0;
  function paint() {
    sel("[data-nodes]").innerHTML = CENT.map((s, i) => {
      const cls = i === node ? "background:var(--accent);color:#fff;border-radius:6px;padding:2px 8px"
                : i < node ? "color:var(--text-3);text-decoration:line-through" : "color:var(--text-2)";
      return `<span style="${cls}">N${i + 1}(P${s.who})→(${s.stop[0]},${s.stop[1]})</span>`;
    }).concat(`<span style="color:var(--text-2)">终点→(${CENT_END[0]},${CENT_END[1]})</span>`)
      .join('<span style="color:var(--text-3)"> › </span>');
  }
  function reset() {
    node = 0; paint();
    sel("[data-status]").textContent = "节点 1，轮到你（玩家 1）。";
    sel("[data-stop]").disabled = false; sel("[data-pass]").disabled = false;
  }
  function end(pay, why) {
    games++; if (node === 0) firstStop++; sum += pay;
    sel("[data-status]").innerHTML = why + ` 本局你得到 <b>${pay}</b> 元。`;
    sel("[data-n]").textContent = games;
    sel("[data-first]").textContent = Math.round(firstStop / games * 100) + "%";
    sel("[data-avg]").textContent = fmt(sum / games, 1);
    sel("[data-stop]").disabled = true; sel("[data-pass]").disabled = true;
    paint();
  }
  function stop() {
    const p = CENT[node].stop[node % 2 === 0 ? 0 : 1];
    end(p, "你选择了拿走。");
  }
  function pass() {
    node++;
    const botPass = Math.random() < +sel("[data-bot]").value;
    if (botPass) {
      // 最后一个节点（N6）也被跳过 → 走到终点
      if (node >= CENT.length - 1) { node = CENT.length; end(CENT_END[0], "对手在 N6 也选择了继续，走到终点。"); return; }
      node++;
      paint();
      sel("[data-status]").textContent = `对手也继续了。现在节点 ${node + 1}，又轮到你。`;
    } else {
      const myPay = CENT[node].stop[node % 2 === 0 ? 1 : 0];
      end(myPay, `对手在节点 ${node + 1} 拿走了。`);
    }
  }
  sel("[data-stop]").addEventListener("click", stop);
  sel("[data-pass]").addEventListener("click", pass);
  sel("[data-reset]").addEventListener("click", reset);
  reset();
}

/* ============================================================
   实验 5：鹰鸽博弈 · 复制动态（Replicator Dynamics）
   ============================================================ */
function lab_replicator(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 5 · 鹰鸽博弈与复制动态</h3><span class="badge">ESS · 演化稳定</span></div>
    <p class="lab-sub">种群里「鹰」（强硬）与「鸽」（退让）随机配对争夺价值 V 的资源，打架两败俱伤各付成本 C。
      适应度高的策略占比会上升——这就是<strong>复制动态</strong>。调参数看均衡点 x* 怎么移动。</p>
    <div class="lab-body">
      <div>
        <div class="card-quiet" style="padding:20px">
          <div class="row"><label class="field" style="margin:0;min-width:130px">资源价值 V = <b data-vv>4</b></label>
            <input type="range" min="1" max="10" step="0.5" value="4" data-v style="flex:1"></div>
          <div class="row"><label class="field" style="margin:0;min-width:130px">争斗成本 C = <b data-cv>6</b></label>
            <input type="range" min="1" max="14" step="0.5" value="6" data-c style="flex:1"></div>
          <div class="row"><label class="field" style="margin:0;min-width:130px">初始鹰占比 x₀ = <b data-xv>0.90</b></label>
            <input type="range" min="0" max="1" step="0.01" value="0.9" data-x style="flex:1"></div>
          <div class="row" style="margin-bottom:0">
            <button class="pill" data-run>开始演化</button>
            <button class="pill" data-step>单步</button>
            <button class="pill" data-reset>重置</button>
            <span class="badge" data-state>已停止</span>
          </div>
        </div>
        <canvas class="plot" data-chart height="210" style="margin-top:18px"></canvas>
        <p class="matrix-cap">鹰型占比 x(t) 随时间演化（虚线＝理论均衡 x*）</p>
      </div>
      <div>
        <div class="lab-panel">
          <h4>支付矩阵</h4>
          <div data-mtx></div>
          <div class="result-box" data-answer style="margin-top:10px"></div>
        </div>
        <div class="lab-panel" style="margin-top:14px">
          <h4>适应度</h4>
          <table class="scoretable">
            <tr><td>鹰适应度 W<sub>H</sub>(x)</td><td><span data-wh></span></td></tr>
            <tr><td>鸽适应度 W<sub>D</sub>(x)</td><td><span data-wd></span></td></tr>
            <tr><td>当前 x</td><td><b data-xn></b></td></tr>
          </table>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  let V = 4, Cc = 6, x = 0.9, traj = [], timer = null;
  function refresh() {
    const hh = (V - Cc) / 2;
    sel("[data-mtx]").innerHTML = matrixHTML({
      rows: ["鹰 Hawk", "鸽 Dove"], cols: ["鹰 Hawk", "鸽 Dove"],
      rowPay: [[hh, V], [0, V / 2]], colPay: [[hh, 0], [V, V / 2]],
      caption: "行＝该个体，支付为适应度增量"
    });
    const xs = Cc > 0 ? V / Cc : null;
    let a = "";
    if (xs === null) a = "参数无效。";
    else if (V >= Cc) a = `<b>V ≥ C</b>：鹰对鹰也不亏，<b>纯鹰是唯一的 ESS</b>，x* = 1。`;
    else a = `<b>V &lt; C</b>：既不能全鹰也不能全鸽，稳定点是<b>混合均衡 x* = V/C = ${fmt(xs)}</b>。
      鹰占 ${Math.round(xs * 100)}%、鸽占 ${Math.round((1 - xs) * 100)}%。这是<b>演化稳定策略（ESS）</b>，
      对应 Maynard Smith &amp; Price (1973) 的结论。`;
    sel("[data-answer]").innerHTML = a;
    const wh = x * hh + (1 - x) * V, wd = (1 - x) * V / 2;
    sel("[data-wh]").textContent = fmt(wh); sel("[data-wd]").textContent = fmt(wd);
    sel("[data-xn]").textContent = fmt(x, 3);
    sel("[data-vv]").textContent = V; sel("[data-cv]").textContent = Cc;
    sel("[data-xv]").textContent = fmt(x, 2);

    const c = C();
    const xstar = xs === null ? null : Math.min(1, xs);      // V ≥ C 时理论稳定点是全鹰 x* = 1
    drawLines(sel("[data-chart]"), [
      { name: "鹰占比 x(t)", color: c.accent, data: traj.length ? traj : [x] },
    ], { height: 210, min: 0, max: 1, after: (g, { Y, W, pad }) => {
      if (xstar === null) return;                             // 叠加理论均衡线
      g.save();
      g.strokeStyle = c.red; g.setLineDash([5, 4]); g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(pad.l, Y(xstar)); g.lineTo(W - pad.r, Y(xstar)); g.stroke();
      g.setLineDash([]);
      g.fillStyle = c.red; g.font = "11px -apple-system,sans-serif";
      g.fillText("x* = " + fmt(xstar, 2), W - pad.r - 62, Y(xstar) + (xstar > .9 ? 14 : -6));
      g.restore();
    } });
  }
  function step() {
    // 标准复制动态：ẋ = x · (f_H − f̄) = x(1−x)(W_H − W_D)，这里用离散步长逼近
    const hh = (V - Cc) / 2;
    const wh = x * hh + (1 - x) * V, wd = (1 - x) * V / 2;
    const wbar = x * wh + (1 - x) * wd;
    x += 0.25 * x * (wh - wbar);
    x = clamp01(x);
    traj.push(x);
    refresh();
  }
  function reset() { traj = [x]; refresh(); }
  sel("[data-v]").addEventListener("input", e => { V = +e.target.value; stop(); traj = []; refresh(); });
  sel("[data-c]").addEventListener("input", e => { Cc = +e.target.value; stop(); traj = []; refresh(); });
  sel("[data-x]").addEventListener("input", e => { x = +e.target.value; stop(); traj = [x]; refresh(); });
  function stop() { if (timer) { clearInterval(timer); timer = null; sel("[data-state]").textContent = "已停止"; } }
  sel("[data-step]").addEventListener("click", () => { stop(); step(); });
  sel("[data-run]").addEventListener("click", () => {
    if (timer) { stop(); return; }
    sel("[data-state]").textContent = "演化中…";
    timer = setInterval(() => { step(); if (traj.length > 400) stop(); }, 90);
  });
  sel("[data-reset]").addEventListener("click", () => { stop(); reset(); });
  reset();
  regRedraw(refresh);
}

/* ============================================================
   实验 6：拍卖模拟器（收益等价定理）
   ============================================================ */
function lab_auction(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 6 · 拍卖模拟器</h3><span class="badge">收益等价定理</span></div>
    <p class="lab-sub">N 个竞拍者的估值独立地来自 [0,100] 均匀分布。
      一级密封拍卖的<strong>贝叶斯纳什均衡</strong>出价是 b = (N−1)/N · v（会「压价」）；
      二级密封拍卖说真话 b = v 是<strong>占优策略</strong>。跑 2000 次看卖方平均收入。</p>
    <div class="lab-body">
      <div>
        <div class="row">
          <label class="field" style="margin:0">竞拍者人数 N</label>
          <input type="range" min="2" max="12" step="1" value="4" data-n style="flex:1;max-width:220px">
          <b data-nv style="font-family:var(--font-mono)">4</b>
          <button class="pill" data-run style="margin-left:auto">模拟 2000 场</button>
        </div>
        <div class="result-box" data-out>点「模拟 2000 场」开始。</div>
        <canvas class="plot" data-chart height="190" style="margin-top:16px"></canvas>
        <p class="matrix-cap">两种拍卖的卖方收入随 N 变化的理论曲线（收益等价：都是 (N−1)/(N+1)·100）</p>
      </div>
      <div>
        <div class="lab-panel">
          <h4>理论速查</h4>
          <table class="scoretable">
            <tr><td>一级密封均衡出价</td><td>b = <span data-b1></span>·v</td></tr>
            <tr><td>二级密封占优出价</td><td>b = v</td></tr>
            <tr><td>理论预期收入</td><td><b data-rev></b></td></tr>
            <tr><td>分配效率</td><td>100%（估值最高者得）</td></tr>
          </table>
          <p style="font-size:13px;color:var(--text-2);margin:12px 0 0">
            <b>收益等价定理</b>：在独立私人估值、风险中性、估值同分布的条件下，
            任何把物品交给估值最高者的标准拍卖，卖方期望收入相同（Vickrey 1961；Myerson 1981；Riley &amp; Samuelson 1981）。
          </p>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  function theory() {
    const n = +sel("[data-n]").value;
    sel("[data-b1]").textContent = fmt((n - 1) / n, 3);
    sel("[data-rev]").textContent = fmt((n - 1) / (n + 1) * 100, 2);
    const c = C();
    drawLines(sel("[data-chart]"), [
      { name: "理论收入 (N−1)/(N+1)·100", color: c.accent,
        data: [2,3,4,5,6,7,8,9,10,11,12].map(m => (m - 1) / (m + 1) * 100) },
    ], { height: 190, min: 0 });
  }
  sel("[data-n]").addEventListener("input", e => { sel("[data-nv]").textContent = e.target.value; theory(); });
  sel("[data-run]").addEventListener("click", () => {
    const n = +sel("[data-n]").value, TRIALS = 2000;
    let rev1 = 0, rev2 = 0, eff = 0;
    for (let t = 0; t < TRIALS; t++) {
      const v = Array.from({ length: n }, () => Math.random() * 100);
      const maxV = Math.max(...v), arg = v.indexOf(maxV);
      const b1 = v.map(x => (n - 1) / n * x);          // 一级密封 BNE
      const w1 = b1.indexOf(Math.max(...b1));
      rev1 += b1[w1];
      const b2 = v.slice();                            // 二级密封：说真话
      const sorted = b2.slice().sort((a, b) => b - a);
      rev2 += sorted[1];
      if (w1 === arg) eff++;
    }
    const th = (n - 1) / (n + 1) * 100;
    sel("[data-out]").innerHTML = `
      <table class="scoretable">
        <tr><td>一级密封 · 平均收入（模拟）</td><td><b>${fmt(rev1 / TRIALS, 2)}</b></td></tr>
        <tr><td>二级密封 · 平均收入（模拟）</td><td><b>${fmt(rev2 / TRIALS, 2)}</b></td></tr>
        <tr><td>理论值 E[第二高估值]</td><td><b style="color:var(--accent)">${fmt(th, 2)}</b></td></tr>
        <tr><td>一级密封分配有效率</td><td>${fmt(eff / TRIALS * 100, 1)}%</td></tr>
      </table>
      <p style="margin:12px 0 0;font-size:13.5px">两种拍卖的收入差距在模拟噪声范围内 —— 这就是
      <strong>收益等价定理</strong>。它成立的关键前提：独立私人估值、风险中性、竞价者对称。</p>`;
  });
  theory();
  regRedraw(theory);
}

/* ============================================================
   实验 7：重复博弈 · 折现因子与合作可持续条件
   ============================================================ */
function lab_repeated(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 7 · 折现因子与合作边界</h3><span class="badge">无名氏定理</span></div>
    <p class="lab-sub">无限期重复囚徒困境中，冷酷触发策略能否维持合作，取决于参与者对未来有多在乎。
      拖动 δ 看临界点。</p>
    <div class="lab-body">
      <div>
        <div class="card-quiet" style="padding:20px">
          ${[["T","背叛的诱惑",5,1,9],["R","双方合作的报酬",3,1,8],["P","互相惩罚",1,0,6],["S","被背叛的傻瓜",0,-2,4]]
            .map(([k,label,def,mn,mx]) => `
            <div class="row"><label class="field" style="margin:0;min-width:150px">${k}＝${label}</label>
              <input type="range" min="${mn}" max="${mx}" step="0.5" value="${def}" data-p="${k}" style="flex:1">
              <b style="font-family:var(--font-mono);min-width:34px;text-align:right" data-v="${k}">${def}</b></div>`).join("")}
          <hr style="margin:18px 0">
          <div class="row"><label class="field" style="margin:0;min-width:150px">折现因子 δ（耐心）</label>
            <input type="range" min="0" max="0.99" step="0.01" value="0.6" data-d style="flex:1">
            <b style="font-family:var(--font-mono);min-width:44px;text-align:right" data-vd>0.60</b></div>
        </div>
        <div class="result-box" data-out style="margin-top:18px"></div>
      </div>
      <div>
        <div class="lab-panel">
          <h4>判据</h4>
          <div class="formula" style="font-size:13.5px;margin:0 0 12px">
            R/(1−δ) ≥ T + δ·P/(1−δ)
          </div>
          <p style="font-size:13.5px;color:var(--text-2);margin:0">
            左边＝一直合作的现值；右边＝今天背叛、之后永远被惩罚的现值。
            解出临界值 <code>δ* = (T−R)/(T−P)</code>。
          </p>
          <div data-verdict style="margin-top:14px"></div>
        </div>
        <div class="lab-panel" style="margin-top:14px">
          <h4>无名氏定理</h4>
          <p style="font-size:13.5px;color:var(--text-2);margin:0">
            在无限期重复博弈中，只要 δ 足够接近 1，<b>任何</b>可行且个体理性的支付向量都能被某个均衡支撑
            （Friedman 1971；Fudenberg &amp; Maskin 1986）。均衡太多了 —— 这既是力量也是弱点。
          </p>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  const get = k => +sel(`[data-p="${k}"]`).value;
  function upd() {
    ["T","R","P","S"].forEach(k => sel(`[data-v="${k}"]`).textContent = get(k));
    const d = +sel("[data-d]").value;
    sel("[data-vd]").textContent = fmt(d, 2);
    const [T,R,P,S] = [get("T"),get("R"),get("P"),get("S")];
    const coop = R / (1 - d), dev = T + d * P / (1 - d);
    const dstar = (T - P) !== 0 ? (T - R) / (T - P) : null;
    const ok = coop >= dev;
    sel("[data-out]").innerHTML = `
      <table class="scoretable">
        <tr><td>一直合作的现值 R/(1−δ)</td><td><b>${fmt(coop, 1)}</b></td></tr>
        <tr><td>今天背叛的现值 T + δP/(1−δ)</td><td><b>${fmt(dev, 1)}</b></td></tr>
        <tr><td>临界折现因子 δ*</td><td><b>${dstar === null ? "—" : fmt(dstar, 3)}</b></td></tr>
        <tr><td>当前 δ</td><td><b>${fmt(d, 2)}</b></td></tr>
      </table>`;
    const notPD = !(T > R && R > P && P > S);
    sel("[data-verdict]").innerHTML = (notPD ? `<p style="font-size:13px;color:var(--red);margin:0 0 10px">
        注意：当前参数不满足囚徒困境的 T &gt; R &gt; P &gt; S，下面的判据只作参考。</p>` : "") +
      (dstar === null ? "" :
      (ok ? `<span class="badge ok">δ ≥ δ*：合作可被冷酷触发维持</span>`
          : `<span class="badge no">δ &lt; δ*：背叛更划算，合作崩溃</span>`)
      + `<p style="font-size:13px;color:var(--text-2);margin:10px 0 0">
           ${ok ? "未来足够重要，惩罚的威胁就足以约束当下。"
                : "参与者太没有耐心，眼前的诱惑比未来的回报更值钱。"}</p>`);
  }
  root.querySelectorAll("input[type=range]").forEach(i => i.addEventListener("input", upd));
  upd();
  regRedraw(upd);
}

/* ============================================================
   实验 8：猜硬币（Matching Pennies）与随机化的价值
   ============================================================ */
function lab_penny(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 8 · 猜硬币：为什么必须随机</h3><span class="badge">零和 · 混合策略</span></div>
    <p class="lab-sub">你出正面/反面，机器同时出。相同你赢 1 分，不同机器赢 1 分。
      机器在<b>统计你的历史频率</b>并做出最佳响应。任何可被预测的模式都会被榨干——
      唯一的均衡是双方都以 1/2 随机化。</p>
    <div class="lab-body">
      <div>
        <div class="row">
          <button class="pill big" data-m="H">正面 H</button>
          <button class="pill big" data-m="T">反面 T</button>
          <span style="flex:1"></span>
          <button class="pill" data-auto>让机器替我随机 20 次</button>
          <button class="pill" data-reset>重开</button>
        </div>
        <div class="row">
          <label class="field" style="margin:0">机器</label>
          <select data-mode>
            <option value="fp">虚拟行动（对你的历史频率做最佳响应）</option>
            <option value="seq">模式识别（找连续重复/交替规律）</option>
            <option value="rand">完全随机 50/50</option>
          </select>
        </div>
        <canvas class="plot" data-chart height="180"></canvas>
        <p class="matrix-cap">你的累计净得分（混合均衡下应围绕 0 波动）</p>
      </div>
      <div>
        <div class="lab-panel">
          <h4>统计</h4>
          <table class="scoretable">
            <tr><td>轮数</td><td><span data-n>0</span></td></tr>
            <tr><td>你出正面频率</td><td><span data-freq>50%</span></td></tr>
            <tr><td>你的得分</td><td><b data-score style="color:var(--accent)">0</b></td></tr>
            <tr><td>机器得分</td><td><b data-mscore style="color:var(--red)">0</b></td></tr>
          </table>
          <div class="result-box" data-msg style="margin-top:12px">开始出拳。</div>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  let me = [], ai = [], score = 0, mscore = 0, series = [];
  function bot() {
    const mode = sel("[data-mode]").value;
    if (mode === "rand") return Math.random() < .5 ? "H" : "T";
    if (!me.length) return Math.random() < .5 ? "H" : "T";
    const flip = m => m === "H" ? "T" : "H";
    if (mode === "fp") {
      const fH = me.filter(m => m === "H").length / me.length;   // 虚拟行动：估计你出 H 的概率
      if (fH === .5) return Math.random() < .5 ? "H" : "T";
      return flip(fH > .5 ? "H" : "T");                           // 不同则机器赢 → 出你高频面的反面
    }
    if (me.length < 2) return Math.random() < .5 ? "H" : "T";
    const [a, b] = me.slice(-2);
    const guess = a === b ? b : flip(b);                          // 预测你会延续「重复」或「交替」
    return flip(guess);                                           // 再出与预测相反的一面
  }
  function chart() {
    drawLines(sel("[data-chart]"),
      [{ name: "净得分", color: C().accent, data: series.length ? series : [0] }],
      { height: 180 });
  }
  function play(m) {
    const b = bot();
    me.push(m); ai.push(b);
    const win = m === b;
    if (win) score++; else mscore++;
    series.push(score - mscore);
    upd(win, b);
  }
  const m2t = m => m === "H" ? "正面" : "反面";
  function upd(win, b) {
    sel("[data-n]").textContent = me.length;
    const f = me.filter(m => m === "H").length / me.length;
    sel("[data-freq]").textContent = Math.round(f * 100) + "%";
    sel("[data-score]").textContent = score;
    sel("[data-mscore]").textContent = mscore;
    const dev = Math.abs(f - .5);
    sel("[data-msg]").innerHTML = `
      本轮：你 <b>${m2t(me[me.length - 1])}</b> vs 机器 <b>${m2t(b)}</b>，
      你${win ? "<span style='color:var(--green)'>赢</span>" : "<span style='color:var(--red)'>输</span>"}。
      <div style="margin-top:8px;font-size:13.5px;color:var(--text-2)">
      你出正面的频率偏离 50% 的幅度：<b>${fmt(dev, 3)}</b>。
      ${dev > .25 ? "偏离太大了——机器正在系统性地榨你。试着真正随机。" :
        dev > .1 ? "有点可预测。均衡要求精确 50/50。" : "很好，接近不可预测。"}</div>`;
    chart();
  }
  root.querySelectorAll("[data-m]").forEach(b =>
    b.addEventListener("click", () => play(b.dataset.m)));
  sel("[data-auto]").addEventListener("click", () => {
    for (let i = 0; i < 20; i++) play(Math.random() < .5 ? "H" : "T");
  });
  sel("[data-reset]").addEventListener("click", () => {
    me = []; ai = []; score = 0; mscore = 0; series = [];
    sel("[data-n]").textContent = 0; sel("[data-freq]").textContent = "50%";
    sel("[data-score]").textContent = 0; sel("[data-mscore]").textContent = 0;
    sel("[data-msg]").textContent = "开始出拳。";
    chart();
  });
  sel("[data-reset]").click();
  regRedraw(chart);
}

/* ============================================================
   实验 9：信号博弈 / 柠檬市场 简化演示（贝叶斯更新）
   ============================================================ */
function lab_signal(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 9 · 逆向选择：二手车市场</h3><span class="badge">柠檬市场 · 不完全信息</span></div>
    <p class="lab-sub">二手车 1/3 是好车，2/3 是柠檬。好车对你（买家）值 9000，卖家的保留价 8000；
      柠檬对你值 3000，卖家的保留价 2000。卖家知道车况，你不知道。你出价 P，卖家只在 P 不低于保留价时才卖。你会出多少钱？</p>
    <div class="lab-body">
      <div>
        <div class="row">
          <label class="field" style="margin:0">你的出价 P</label>
          <input type="range" min="0" max="9000" step="100" value="5000" data-p style="flex:1">
          <b data-pv style="font-family:var(--font-mono);min-width:64px;text-align:right">5000</b>
        </div>
        <div class="row">
          <button class="pill big" data-buy>出价</button>
          <span style="flex:1"></span>
          <button class="pill" data-reset>重开</button>
        </div>
        <div class="result-box" data-out>拖动滑块出价。先想一想：出多少钱才不亏？</div>
        <canvas class="plot" data-chart height="180" style="margin-top:16px"></canvas>
        <p class="matrix-cap">你的累计收益（成交时＝车的真实价值 − 出价）</p>
      </div>
      <div>
        <div class="lab-panel">
          <h4>推理</h4>
          <div class="formula" style="font-size:13px">
            E[价值 | 卖家愿意卖] 随 P 变化<br>
            P &lt; 2000：无人卖<br>
            2000 ≤ P &lt; 8000：只有柠檬车主卖 → E = 3000<br>
            P ≥ 8000：都卖 → E = ⅓·9000 + ⅔·3000 = 5000
          </div>
          <p style="font-size:13.5px;color:var(--text-2);margin:0">
            出 5000：只有柠檬会卖，每次成交平均亏 2000。出到 8000 才买得到好车，但柠檬也一起卖，平均价值 5000 → 亏 3000。
            不亏的出价只有 <b>2000–3000</b>：只有柠檬成交，而好车（你值 9000、卖家只要 8000）明明值得交易却永远卖不出去。<br>
            这就是 Akerlof (1970) 的<b>逆向选择</b>：信息不对称让好车被挤出市场。
          </p>
        </div>
        <div class="lab-panel" style="margin-top:14px">
          <h4>统计</h4>
          <table class="scoretable">
            <tr><td>成交次数</td><td><span data-n>0</span></td></tr>
            <tr><td>买到好车</td><td><span data-good>0</span></td></tr>
            <tr><td>累计收益</td><td><b data-tot>0</b></td></tr>
          </table>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  let n = 0, good = 0, tot = 0, series = [];
  function chart() {
    drawLines(sel("[data-chart]"),
      [{ name: "累计收益", color: C().accent, data: series.length ? series : [0] }], { height: 180 });
  }
  sel("[data-p]").addEventListener("input", e => sel("[data-pv]").textContent = e.target.value);
  sel("[data-buy]").addEventListener("click", () => {
    const P = +sel("[data-p]").value;
    const isGood = Math.random() < 1 / 3;
    const val = isGood ? 9000 : 3000, reserve = isGood ? 8000 : 2000;
    if (P >= reserve) {
      n++; if (isGood) good++; tot += val - P;
      sel("[data-out]").innerHTML = `成交！这是一辆<b>${isGood ? "好车" : "柠檬车"}</b>（对你值 ${val}）。
        你的收益 <b style="color:${val - P >= 0 ? "var(--green)" : "var(--red)"}">${val - P}</b>。`;
    } else {
      sel("[data-out]").innerHTML = `卖家<b>拒绝</b>了（这是一辆${isGood ? "好车" : "柠檬车"}，卖家至少要 ${reserve}）。
        ${isGood ? "注意：愿意接受你这个价的，只会是柠檬车主。" : ""}`;
    }
    sel("[data-n]").textContent = n; sel("[data-good]").textContent = good;
    sel("[data-tot]").textContent = tot;
    series.push(tot);
    chart();
  });
  sel("[data-reset]").addEventListener("click", () => {
    n = 0; good = 0; tot = 0; series = [];
    sel("[data-n]").textContent = 0; sel("[data-good]").textContent = 0;
    sel("[data-tot]").textContent = 0;
    chart();
  });
  sel("[data-reset]").click();
  regRedraw(chart);
}

/* ============================================================
   实验 10：自测题
   ============================================================ */
const QUIZ = [
  { q:"囚徒困境中，「背叛」之所以是占优策略，是因为：",
    o:["它总能带来最高的总收益","无论对方做什么，背叛的支付都严格更高","背叛之后对方无法报复","纳什均衡要求参与者互相沟通"],
    a:1, e:"占优的定义就是「不论对手选什么，这个策略都（严格）更好」。它不保证总收益最高——恰恰相反，(背叛,背叛) 的 1+1 远小于 (合作,合作) 的 3+3。" },
  { q:"下列哪个博弈<b>没有</b>纯策略纳什均衡？",
    o:["囚徒困境","性别之战","猜硬币（Matching Pennies）","猎鹿博弈"],
    a:2, e:"猜硬币是严格竞争的零和博弈：你想和对方相同，对方想和你不同，任何确定组合下总有一方想偏离。它只有混合策略均衡（各 1/2）。" },
  { q:"蜈蚣博弈中，逆向归纳预测的结论是：",
    o:["双方一直走到最后","第一个参与者立即拿走","随机决定","两人平分总收益"],
    a:1, e:"从最后一个节点往回推：终点前的人会拿走，于是前一个人知道继续会吃亏，也拿走……一路推到节点 1。这个结论在实验中几乎从不被遵守。" },
  { q:"子博弈精炼纳什均衡（SPNE）主要用来剔除什么样的均衡？",
    o:["支付太低的均衡","包含不可置信威胁的均衡","混合策略均衡","帕累托低效的均衡"],
    a:1, e:"Selten (1965) 的核心洞察：有些纳什均衡依赖「真到了那一步我不会真的做」的空洞威胁。SPNE 要求策略在每一个子博弈上都构成纳什均衡。" },
  { q:"无限期重复囚徒困境中，合作可以被维持的条件是：",
    o:["δ > 0","δ ≥ (T−R)/(T−P)","参与者人数 > 2","博弈次数有限"],
    a:1, e:"比较一直合作的现值 R/(1−δ) 与背叛后永久受罚的现值 T + δP/(1−δ)。标准参数下 δ* = 1/2。有限次重复因逆向归纳反而无法维持合作。" },
  { q:"Harsanyi 转换解决的核心问题是：",
    o:["如何在动态博弈中做逆向归纳","如何把不完全信息博弈转化为不完美信息的贝叶斯博弈","如何计算混合策略","如何保证均衡唯一"],
    a:1, e:"Harsanyi (1967–68) 引入「自然」先行动抽取参与者的类型，并假定类型分布是共同知识，从而把不完全信息转化为可用贝叶斯纳什均衡分析的形式。" },
  { q:"二级密封（Vickrey）拍卖中，理性的竞拍者应该：",
    o:["出价等于自己的真实估值","出价略低于真实估值","出价等于对第二高估值的猜测","出价尽可能高"],
    a:0, e:"因为赢家支付第二高价，你的出价只决定「是否赢」，不决定「付多少」，所以压价只会白白降低赢的概率——说真话是弱占优策略。" },
  { q:"收益等价定理告诉我们：",
    o:["所有拍卖卖方收入一定相同","在满足条件的对称独立私人估值环境下，把物品给最高估值者的拍卖期望收入相同","英式拍卖总是收入最高","一级密封拍卖总是收入最低"],
    a:1, e:"前提是：独立私人估值、风险中性、竞价者对称、无保留价差异。（Vickrey 1961；Myerson 1981；Riley & Samuelson 1981）" },
  { q:"鹰鸽博弈中，当 V < C 时的演化稳定状态是：",
    o:["全是鹰","全是鸽","鹰占比 V/C 的混合","随机漂移无稳定点"],
    a:2, e:"令两种策略适应度相等：x·(V−C)/2 + (1−x)·V = (1−x)·V/2，解得 x* = V/C。这是 Maynard Smith 意义上的混合 ESS。" },
  { q:"最后通牒博弈的实验结果是：",
    o:["提议者给最小值、回应者全接受","众数出价约 50%，过低的出价经常被拒绝","每次都能达成帕累托最优","与子博弈精炼预测完全一致"],
    a:1, e:"Güth, Schmittberger & Schwarze (1982) 发现众数出价 50%、低于 20% 的出价约半数被拒。这是行为博弈论诞生的标志性实验之一。" },
  { q:"「颤抖手精炼」(trembling hand perfect) 要剔除的均衡是：",
    o:["依赖对手永不犯错才成立的均衡","支付为负的均衡","所有混合策略均衡","零和博弈的均衡"],
    a:0, e:"Selten (1975)：给每个策略一个极小的犯错概率 ε，再令 ε→0。若某均衡在对手偶尔「手抖」时就崩塌，它不够稳健。" },
  { q:"在机制设计中，「显示原理」(revelation principle) 的意思是：",
    o:["任何机制都可以被一个「让人说真话」的直接机制等价替代","参与者会主动显示偏好","机制必须公开","激励相容与参与约束可以二选一"],
    a:0, e:"若某间接机制 + 某策略实现了一个结果，那么存在一个直接机制，让每个人如实报告类型就是均衡，并实现同样的结果。这极大简化了最优机制的设计空间。" },
];
function lab_quiz(root) {
  root.innerHTML = `
    <div class="lab-head"><h3>实验 10 · 自测：12 道核心题</h3><span class="badge">即时反馈 + 解析</span></div>
    <p class="lab-sub">覆盖占优、纳什均衡、SPNE、重复博弈、贝叶斯、拍卖、ESS、机制设计。做完看总评。</p>
    <div class="lab-body">
      <div><div data-q></div>
        <div class="row" style="margin-top:20px">
          <button class="pill" data-prev>上一题</button>
          <button class="pill" data-next>下一题</button>
          <span style="flex:1"></span>
          <button class="pill" data-reset>重做</button>
        </div>
        <div class="result-box" data-expl style="display:none"></div>
      </div>
      <div>
        <div class="lab-panel">
          <h4>进度</h4>
          <div data-progress style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px"></div>
          <table class="scoretable">
            <tr><td>已答</td><td><span data-answered>0 / 12</span></td></tr>
            <tr><td>正确</td><td><b data-correct style="color:var(--green)">0</b></td></tr>
          </table>
          <div class="result-box" data-final style="display:none;margin-top:12px"></div>
        </div>
      </div>
    </div>`;
  const sel = s => root.querySelector(s);
  let i = 0, ans = new Array(QUIZ.length).fill(null);
  function paint() {
    const q = QUIZ[i];
    sel("[data-q]").innerHTML = `<div class="quiz-q">${i + 1}. ${q.q}</div>` +
      q.o.map((o, k) => `<button class="quiz-opt" data-o="${k}">${"ABCD"[k]}. ${o}</button>`).join("");
    sel("[data-q]").querySelectorAll("[data-o]").forEach(b => {
      const k = +b.dataset.o;
      if (ans[i] !== null) {
        b.disabled = true;
        if (k === q.a) b.classList.add("correct");
        else if (k === ans[i]) b.classList.add("wrong");
      }
      b.addEventListener("click", () => { if (ans[i] === null) { ans[i] = k; paint(); } });
    });
    sel("[data-expl]").style.display = ans[i] !== null ? "block" : "none";
    if (ans[i] !== null) sel("[data-expl]").innerHTML =
      (ans[i] === q.a ? `<b style="color:var(--green)">✓ 正确</b>` :
       `<b style="color:var(--red)">✗ 正确答案是 ${"ABCD"[q.a]}</b>`) + `<br>${q.e}`;
    sel("[data-progress]").innerHTML = QUIZ.map((_, k) =>
      `<span class="badge" style="cursor:pointer;${k === i ? "outline:1px solid var(--accent)" : ""};
        ${ans[k] === null ? "" : (ans[k] === QUIZ[k].a ? "background:var(--accent-soft);color:var(--accent)" : "color:var(--red)")}"
        data-go="${k}">${k + 1}</span>`).join("");
    sel("[data-progress]").querySelectorAll("[data-go]").forEach(b =>
      b.addEventListener("click", () => { i = +b.dataset.go; paint(); }));
    const done = ans.filter(a => a !== null).length;
    sel("[data-answered]").textContent = `${done} / ${QUIZ.length}`;
    sel("[data-correct]").textContent = ans.filter((a, k) => a === QUIZ[k].a).length;
    if (done === QUIZ.length) {
      const c = ans.filter((a, k) => a === QUIZ[k].a).length;
      sel("[data-final]").style.display = "block";
      sel("[data-final]").innerHTML = `<b>得分 ${c}/${QUIZ.length}</b><br>` +
        (c >= 11 ? "你已经具备进入研究生博弈论课程的直觉基础。下一步：读 Osborne & Rubinstein 或 Fudenberg & Tirole。"
         : c >= 8 ? "主干概念清楚了。建议重看错题对应的章节，再回到实验馆跑一遍模拟器。"
         : "建议按 01→09 顺序重读一遍，重点做实验 1、2、7。");
    } else sel("[data-final]").style.display = "none";
  }
  sel("[data-prev]").addEventListener("click", () => { i = (i - 1 + QUIZ.length) % QUIZ.length; paint(); });
  sel("[data-next]").addEventListener("click", () => { i = (i + 1) % QUIZ.length; paint(); });
  sel("[data-reset]").addEventListener("click", () => { ans = new Array(QUIZ.length).fill(null); i = 0; paint(); });
  paint();
}

/* ============================================================
   注册与启动
   ============================================================ */
const LABS = {
  pd: lab_pd, solver: lab_solver, ultimatum: lab_ultimatum,
  centipede: lab_centipede, replicator: lab_replicator,
  auction: lab_auction, repeated: lab_repeated,
  penny: lab_penny, signal: lab_signal, quiz: lab_quiz,
};
function initLabs() {
  $$("[data-lab]").forEach(el => {
    const f = LABS[el.dataset.lab];
    if (f) { try { f(el); } catch (e) { console.error("lab error", el.dataset.lab, e); } }
  });
}

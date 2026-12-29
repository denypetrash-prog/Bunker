/* ==================== Helpers ==================== */
const $ = (selector) => document.querySelector(selector);

// Безпечне підключення обробників: відсутній елемент не ламає весь скрипт
function on(selector, event, handler) {
  const el = $(selector);
  if (el) el.addEventListener(event, handler);
  else console.warn("Елемент не знайдено:", selector);
}
function setText(selector, value) {
  const el = $(selector);
  if (el) el.textContent = value;
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Polyfill для CanvasRenderingContext2D.roundRect
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    if (typeof r === "number") r = [r, r, r, r];
    const [tl = 0, tr = 0, br = 0, bl = 0] = r;
    this.beginPath();
    this.moveTo(x + tl, y);
    this.lineTo(x + w - tr, y);
    this.arcTo(x + w, y, x + w, y + tr, tr);
    this.lineTo(x + w, y + h - br);
    this.arcTo(x + w, y + h, x + w - br, y + h, br);
    this.lineTo(x + bl, y + h);
    this.arcTo(x, y + h, x, y + h - bl, bl);
    this.lineTo(x, y + tl);
    this.arcTo(x, y, x + tl, y, tl);
    this.closePath();
    return this;
  };
}

// Глобальний обробник помилок
window.addEventListener("error", (e) => {
  console.error("Global error:", e.error || e.message);
  const msg = e.error ? e.error.message : e.message;
  if (msg && !msg.includes("roundRect") && !msg.includes("ResizeObserver")) {
    if (!document.getElementById("errorToast") && document.body) {
      const toast = document.createElement("div");
      toast.id = "errorToast";
      toast.style.cssText = "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:rgba(200,75,49,0.95);color:white;padding:12px 20px;border-radius:8px;z-index:9999;font-size:14px;max-width:90vw;text-align:center";
      toast.textContent = t("errorPrefix") + msg;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 5000);
    }
  }
});

/* ==================== Audio ==================== */
let lang = localStorage.getItem("bunkerLang") || "uk";
let soundEnabled = localStorage.getItem("bunkerSound") !== "false";
let audioCtx = null;
let bunkerAmbientInterval = null;

function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playTone(freq, type, duration, vol = 0.08) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + duration);
}

function playRadarPing() {
  if (!soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = 1200;
  gain.gain.setValueAtTime(0.05, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 1);
}

function startBunkerAmbient() {
  if (bunkerAmbientInterval) return;
  bunkerAmbientInterval = setInterval(() => {
    if (!soundEnabled) return;
    playRadarPing();
    setTimeout(() => playTone(60, "sawtooth", 0.5, 0.03), 300);
    if (Math.random() > 0.5) {
      setTimeout(() => playTone(700 + Math.random() * 500, "square", 0.08, 0.02), 800);
    }
  }, 10000);
}

function stopBunkerAmbient() {
  clearInterval(bunkerAmbientInterval);
  bunkerAmbientInterval = null;
}

function playSound(kind) {
  if (!soundEnabled) return;
  if (!ensureAudio()) return;
  if (kind === "card") {
    playTone(800, "sine", 0.06, 0.1);
    setTimeout(() => playTone(1200, "sine", 0.06, 0.1), 60);
  } else if (kind === "alarm") {
    for (let i = 0; i < 4; i++) setTimeout(() => playTone(600 + i * 100, "square", 0.15, 0.12), i * 200);
  } else if (kind === "accident") {
    for (let i = 0; i < 6; i++) setTimeout(() => playTone(400 + i * 80, "sawtooth", 0.1, 0.15), i * 120);
  } else if (kind === "vote") {
    playTone(1000, "sine", 0.08, 0.08);
    setTimeout(() => playTone(1400, "sine", 0.08, 0.08), 80);
  } else if (kind === "phase") {
    playTone(700, "sine", 0.08, 0.08);
    setTimeout(() => playTone(1100, "sine", 0.12, 0.1), 100);
  } else if (kind === "click") {
    playTone(1600, "sine", 0.04, 0.05);
  } else if (kind === "error") {
    playTone(250, "sawtooth", 0.2, 0.12);
  } else if (kind === "win") {
    for (const f of [600, 800, 1000, 1200]) setTimeout(() => playTone(f, "sine", 0.15, 0.1), f * 0.5);
  } else if (kind === "lose") {
    for (const f of [400, 300, 200]) setTimeout(() => playTone(f, "sawtooth", 0.3, 0.12), f * 0.8);
  }
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  code += "-";
  for (let i = 0; i < 3; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/* ==================== Animated Bunker Card (Canvas) ==================== */
// Текстури створюються один раз і використовуються всіма картками (раніше — для кожної окремо)
let _wearTile = null;
let _scanTile = null;
function buildTiles() {
  if (_wearTile) return;
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  _wearTile = document.createElement("canvas");
  _wearTile.width = _wearTile.height = 512;
  const sg = _wearTile.getContext("2d");
  for (let i = 0; i < 5200; i++) {
    sg.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.6})`;
    const z = 1 + Math.floor(rnd() * 3);
    sg.fillRect(rnd() * 512, rnd() * 512, z, z);
  }
  sg.strokeStyle = "rgba(0,0,0,.6)";
  for (let i = 0; i < 22; i++) {
    sg.lineWidth = 1;
    sg.beginPath();
    const a = rnd() * 512, b = rnd() * 512;
    sg.moveTo(a, b);
    sg.lineTo(a + (rnd() - 0.5) * 90, b + (rnd() - 0.5) * 90);
    sg.stroke();
  }
  _scanTile = document.createElement("canvas");
  _scanTile.width = 2; _scanTile.height = 4;
  const pg = _scanTile.getContext("2d");
  pg.fillStyle = "rgba(0,0,0,.22)";
  pg.fillRect(0, 0, 2, 2);
}

class BunkerCard {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.label = options.label || "РОЛЬ";
    this.subLabel = options.subLabel || "";
    this.value = options.value || "";
    this.tone = options.tone || "neutral";
    this.show = true;
    this.animId = null;
    this.destroyed = false;
    this.startTime = performance.now();
    this.D = 1; this.W = 0; this.H = 0;
    this.wear = null; this.scan = null;
    this.dust = null; this.bars = null; this.jit = null;
    this.seed = 11;
    this.resizeHandler = () => this.resize();
    this.init();
  }

  r() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  Y(a) { return `rgba(233,193,27,${Math.max(0, Math.min(1, a))})`; }

  init() {
    this.resize();
    buildTiles();
    this.wear = this.ctx.createPattern(_wearTile, "repeat");
    this.scan = this.ctx.createPattern(_scanTile, "repeat");
    this.createDust();
    window.addEventListener("resize", this.resizeHandler);
    this.animate();
  }

  resize() {
    this.D = Math.min(window.devicePixelRatio || 1, 2);
    this.W = this.canvas.clientWidth || this.canvas.width / this.D;
    this.H = this.canvas.clientHeight || this.canvas.height / this.D;
    this.canvas.width = this.W * this.D;
    this.canvas.height = this.H * this.D;
    this.ctx.setTransform(this.D, 0, 0, this.D, 0, 0);
  }

  createDust() {
    this.dust = Array.from({ length: 120 }, () => ({
      x: this.r(), s: this.r(),
      k: 1 + Math.floor(this.r() * 2),
      m: 1 + Math.floor(this.r() * 3),
      z: 0.5 + this.r() * 1.6
    }));
    this.bars = Array.from({ length: 26 }, () => 1 + Math.floor(this.r() * 3));
    this.jit = Array.from({ length: 60 }, () => [Math.floor(this.r() * 512), Math.floor(this.r() * 512)]);
  }

  gearPath(cx, cy, ro, ri, n, rot) {
    const x = this.ctx;
    const TAU = Math.PI * 2;
    const st = TAU / n;
    x.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + i * st;
      [[a - st * 0.28, ri], [a - st * 0.18, ro], [a + st * 0.18, ro], [a + st * 0.28, ri]].forEach(([aa, rr], j) => {
        const px = cx + Math.cos(aa) * rr, py = cy + Math.sin(aa) * rr;
        (i === 0 && j === 0) ? x.moveTo(px, py) : x.lineTo(px, py);
      });
    }
    x.closePath();
  }

  tre(cx, cy, ri, ro, rot) {
    const x = this.ctx;
    const TAU = Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const a = rot - Math.PI / 2 + k * TAU / 3;
      x.beginPath();
      x.arc(cx, cy, ro, a - 0.5236, a + 0.5236);
      x.arc(cx, cy, ri, a + 0.5236, a - 0.5236, true);
      x.closePath();
      x.fill();
    }
  }

  arcText(str, cx, cy, rad, mid, bottom, size) {
    const x = this.ctx;
    x.font = `500 ${size}px Oswald,Impact,sans-serif`;
    const sps = size * 0.12;
    const ws = [...str].map((ch) => x.measureText(ch).width + sps);
    const tot = ws.reduce((a, b) => a + b, 0) / rad;
    let cum = 0;
    x.textAlign = "center";
    x.textBaseline = "middle";
    [...str].forEach((ch, i) => {
      const w = ws[i];
      const a = bottom ? mid + tot / 2 - (cum + w / 2) / rad : mid - tot / 2 + (cum + w / 2) / rad;
      cum += w;
      x.save();
      x.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      x.rotate(bottom ? a - Math.PI / 2 : a + Math.PI / 2);
      x.fillText(ch, 0, 0);
      x.restore();
    });
  }

  // Текст, що автоматично зменшується, якщо не влазить
  fitText(text, weight, size, maxWidth) {
    const x = this.ctx;
    x.font = `${weight} ${size}px Oswald,Impact,sans-serif`;
    const w = x.measureText(text).width;
    if (w > maxWidth) {
      x.font = `${weight} ${size * maxWidth / w}px Oswald,Impact,sans-serif`;
    }
  }

  updateLabel(label, subLabel, value) {
    this.label = label || this.label;
    this.subLabel = subLabel || this.subLabel;
    this.value = value || this.value;
  }

  setTone(tone) { this.tone = tone; }

  destroy() {
    this.destroyed = true;
    if (this.animId) cancelAnimationFrame(this.animId);
    this.animId = null;
    window.removeEventListener("resize", this.resizeHandler);
  }

  animate() {
    if (this.destroyed) return;
    const now = performance.now();
    const t0 = (now - this.startTime) / 1000;
    const u = (t0 % 10) / 10;
    const TAU = Math.PI * 2;
    const dip = Math.exp(-Math.pow((u - 0.62) * 60, 2)) * 0.4;
    const fl = 0.9 + 0.06 * Math.sin(TAU * 3 * u) + 0.03 * Math.sin(TAU * 13 * u + 1) + 0.02 * Math.sin(TAU * 29 * u) - dip;
    const x = this.ctx;

    const ch = Math.min(this.H * 0.92, this.W * 0.92 / 0.78);
    const cw = ch * 0.78;
    const x0 = (this.W - cw) / 2;
    const y0 = (this.H - ch) / 2;

    x.fillStyle = "#050505";
    x.fillRect(0, 0, this.W, this.H);

    // Фонові шестерні
    x.lineWidth = 3;
    x.strokeStyle = this.Y(0.08 * fl);
    this.gearPath(x0 - cw * 0.15, y0 + ch * 0.88, cw * 0.62, cw * 0.54, 12, -u * TAU / 12);
    x.stroke();
    this.gearPath(x0 + cw * 1.15, y0 + ch * 0.08, cw * 0.55, cw * 0.47, 12, u * TAU / 12);
    x.stroke();

    let g = x.createRadialGradient(this.W / 2, this.H / 2, 0, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.6);
    g.addColorStop(0, this.Y(0.10 * fl));
    g.addColorStop(1, this.Y(0));
    x.fillStyle = g;
    x.fillRect(0, 0, this.W, this.H);

    // Пил
    for (const d of this.dust) {
      const p = (u * d.k + d.s) % 1;
      x.fillStyle = this.Y(0.7 * Math.sin(Math.PI * p));
      x.beginPath();
      x.arc(d.x * this.W + Math.sin(TAU * u * d.m + d.s * TAU) * 24, this.H * (1 - p), d.z, 0, TAU);
      x.fill();
    }

    if (this.show) {
      x.beginPath();
      x.roundRect(x0, y0, cw, ch, cw * 0.05);
      x.fillStyle = "#070707";
      x.fill();
      x.lineWidth = 2;
      x.strokeStyle = this.Y(0.35 * fl);
      x.stroke();

      const cx = x0 + cw / 2;
      const cy = y0 + ch * 0.28;
      const w = cw;

      // Радар
      x.save();
      x.beginPath();
      x.arc(cx, cy, w * 0.25, 0, TAU);
      x.clip();
      const ra = u * 2 * TAU;
      g = x.createRadialGradient(cx, cy, 0, cx, cy, w * 0.25);
      g.addColorStop(0, this.Y(0.0));
      g.addColorStop(1, this.Y(0.22 * fl));
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, w * 0.25, ra - 0.7, ra);
      x.closePath();
      x.fill();
      x.restore();

      // Кільця
      x.strokeStyle = this.Y(0.95 * fl);
      x.lineWidth = w * 0.008;
      x.beginPath(); x.arc(cx, cy, w * 0.30, 0, TAU); x.stroke();
      x.beginPath(); x.arc(cx, cy, w * 0.245, 0, TAU); x.stroke();
      x.setLineDash([w * 0.004, TAU * w * 0.327 / 120 - w * 0.004]);
      x.lineDashOffset = -u * TAU * w * 0.327 / 120 * 3;
      x.lineWidth = w * 0.01;
      x.strokeStyle = this.Y(0.7 * fl);
      x.beginPath(); x.arc(cx, cy, w * 0.327, 0, TAU); x.stroke();
      x.setLineDash([]);

      // Текст по колу
      x.fillStyle = this.Y(0.95 * fl);
      this.arcText("БЕЗПЕКА ПРИТУЛКУ", cx, cy, w * 0.272, -Math.PI / 2, false, w * 0.05);
      this.arcText("ОБ'ЄКТ К-14 · КОНФІДЕНЦІЙНО", cx, cy, w * 0.272, Math.PI / 2, true, w * 0.036);

      // Шестерня + знак радіації
      x.fillStyle = this.Y(0.95 * fl);
      this.gearPath(cx, cy, w * 0.215, w * 0.178, 16, -u * TAU / 16);
      x.fill();
      x.fillStyle = "#070707";
      x.beginPath(); x.arc(cx, cy, w * 0.15, 0, TAU); x.fill();
      x.fillStyle = this.Y(0.95 * fl);
      x.beginPath();
      x.arc(cx, cy, w * 0.15, 0, TAU);
      x.arc(cx, cy, w * 0.137, 0, TAU, true);
      x.fill();
      this.tre(cx, cy, w * 0.034, w * 0.115, u * TAU / 3);
      x.beginPath(); x.arc(cx, cy, w * 0.02, 0, TAU); x.fill();

      // Код і штрихкод
      x.font = `700 ${w * 0.034}px Oswald,sans-serif`;
      x.textAlign = "left";
      x.textBaseline = "middle";
      x.fillStyle = this.Y(0.9 * fl);
      x.fillText("ВЛРИ-14-RVL", x0 + w * 0.055, y0 + ch * 0.048);
      let bx = x0 + w * 0.79;
      for (const b of this.bars) {
        x.fillRect(bx, y0 + ch * 0.915, b * 1.1, ch * 0.04);
        bx += b * 1.1 + 1.6;
      }

      // Заголовок BUNKER
      const jx = dip > 0.1 ? (Math.sin(u * 900) > 0 ? 4 : -4) : 0;
      x.save();
      x.font = `${ch * 0.22}px "Bebas Neue",Impact,sans-serif`;
      x.textAlign = "left";
      x.textBaseline = "alphabetic";
      const mw = x.measureText("BUNKER").width;
      const sx = (w * 0.86) / mw;
      x.translate(x0 + w * 0.07 + jx, y0 + ch * 0.895);
      x.scale(sx, 1);
      x.fillStyle = this.Y(0.97 * fl);
      x.fillText("BUNKER", 0, 0);
      x.fillStyle = "#070707";
      [..."BUNKER"].forEach((l, i) => {
        if (l === "E") return;
        const px = x.measureText("BUNKER".slice(0, i)).width;
        const lw = x.measureText(l).width;
        x.fillRect(px + lw * 0.5 - 1.6, -ch * 0.16, 3.2, ch * 0.16);
      });
      x.restore();

      // Категорія
      x.save();
      x.textAlign = "center";
      x.textBaseline = "middle";
      this.fitText(this.label, 700, w * 0.078, w * 0.84);
      const labelY = y0 + ch * 0.61;
      const labelJitter = dip > 0.1 ? (Math.sin(u * 900) > 0 ? w * 0.008 : -w * 0.008) : 0;
      x.fillStyle = this.Y(0.98 * fl);
      x.shadowColor = "rgba(0,0,0,.95)";
      x.shadowBlur = w * 0.018;
      x.shadowOffsetY = w * 0.006;
      x.fillText(this.label, cx + labelJitter, labelY);
      x.globalAlpha = 0.35 * fl;
      x.fillText(this.label, cx - w * 0.006, labelY + ch * 0.002);
      x.restore();

      // Підпис / значення
      if (this.subLabel || this.value) {
        x.save();
        x.textAlign = "center";
        x.textBaseline = "middle";
        const displayText = this.value ? `${this.subLabel}: ${this.value}` : this.subLabel;
        this.fitText(displayText, 500, w * 0.038, w * 0.86);
        x.fillStyle = this.Y(0.85 * fl);
        x.shadowColor = "rgba(0,0,0,.8)";
        x.shadowBlur = w * 0.012;
        x.shadowOffsetY = w * 0.004;
        x.fillText(displayText, cx, y0 + ch * 0.72);
        x.restore();
      }

      // Світловий промінь
      x.save();
      x.beginPath();
      x.roundRect(x0, y0, cw, ch, cw * 0.05);
      x.clip();
      x.globalCompositeOperation = "lighter";
      const sw = (-0.4 + 1.8 * u) * (cw + ch);
      g = x.createLinearGradient(x0 + sw - cw * 0.2, y0, x0 + sw + cw * 0.2, y0 + ch * 0.5);
      g.addColorStop(0, this.Y(0));
      g.addColorStop(0.5, this.Y(0.10));
      g.addColorStop(1, this.Y(0));
      x.fillStyle = g;
      x.fillRect(x0, y0, cw, ch);
      x.restore();
    }

    // Смуга сканера
    const sy = this.H * u;
    g = x.createLinearGradient(0, sy - 60, 0, sy + 60);
    g.addColorStop(0, this.Y(0));
    g.addColorStop(0.5, this.Y(0.05));
    g.addColorStop(1, this.Y(0));
    x.fillStyle = g;
    x.fillRect(0, sy - 60, this.W, 120);

    // Зерно + сканлайни
    const j = this.jit[Math.floor(u * 60) % this.jit.length];
    x.save();
    x.translate(j[0], j[1]);
    x.fillStyle = this.wear;
    x.fillRect(-512, -512, this.W + 1024, this.H + 1024);
    x.restore();
    x.fillStyle = this.scan;
    x.fillRect(0, 0, this.W, this.H);

    // Віньєтка
    g = x.createRadialGradient(this.W / 2, this.H / 2, Math.min(this.W, this.H) * 0.35, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,.8)");
    x.fillStyle = g;
    x.fillRect(0, 0, this.W, this.H);

    this.animId = requestAnimationFrame(() => this.animate());
  }
}

const bunkerCardInstances = new Map();

function createBunkerCard(canvas, options) {
  const old = bunkerCardInstances.get(canvas);
  if (old) old.destroy();
  const card = new BunkerCard(canvas, options);
  bunkerCardInstances.set(canvas, card);
  return card;
}
function destroyBunkerCard(canvas) {
  const card = bunkerCardInstances.get(canvas);
  if (card) { card.destroy(); bunkerCardInstances.delete(canvas); }
}
function destroyAllBunkerCards() {
  bunkerCardInstances.forEach((card) => card.destroy());
  bunkerCardInstances.clear();
}

/* ==================== i18n ==================== */
const T = {
  uk: {
    brand: "Bunker", ready: "Готовий до запуску", profile: "Профіль", settings: "Налаштування", sound: "Звук",
    scenarioTitle: "Сценарій",
    setupEyebrow: "Симуляція виживання", setupTitle: "Світ закінчився.<br><em>Кімната — ні.</em>",
    setupLead: "Ваші характеристики — єдиний шанс вижити. Переконайте інших, що саме ви маєте право зайти в бункер.",
    scenarioLabel: "Сценарій катастрофи", scenarioName: "Каскадна ядерно-кліматична зима",
    scenarioDesc: "−35°C…−60°C · 15–40 мЗв/год · ізоляція 18 місяців",
    setupSectionScenario: "СЦЕНАРІЙ", setupSectionBunker: "БУНКЕР",
    bunkerLabel: "Кастомізація бункера",
    specObject: "Об'єкт", specAir: "Повітря", specFuel: "Паливо", specFood: "Їжа",
    specWater: "Вода", specOxygen: "Кисень", specPower: "Енергія", specStorage: "Склад", specProtection: "Захист",
    tuneFood: "Запас їжі", tuneWater: "Запас води", tuneOxygen: "Запас кисню", tunePower: "Рівень енергії",
    playersLabel: "Гравців", playersHint: "Гравців має бути більше, ніж місць у бункері (мін. +3)",
    namesLabel: "Список гравців", addPlayer: "+ Додати гравця", expandNames: "Відкрити список на весь екран",
    bunkerSizeLabel: "Місць у бункері", bunkerSizeHint: "Гравців має бути не менше місць + 3",
    secretRoles: "Секретні ролі", secretRolesDesc: "Додати унікальні здібності персонажам",
    modeNuclear: "<strong>☢ Ядерна війна</strong><small>Радіація, виживання у бункері</small>",
    modeZombie: "<strong>🦠 Зомбі-апокаліпсис</strong><small>Виживання серед мертвих</small>",
    modeClimate: "<strong>🌍 Кліматична катастрофа</strong><small>Холод, голод, стихія</small>",
    modeAI: "<strong>🤖 Бунт ШІ</strong><small>Машини проти людей</small>",
    modeAlien: "<strong>👽 Вторгнення прибульців</strong><small>Невідомий ворог</small>",
    modeBio: "<strong>🧪 Біологічна катастрофа</strong><small>Вірусне зараження</small>",
    roomCodeLabel: "Код кімнати", startGame: "Почати гру →",
    saveGame: "Зберегти гру", loadGame: "Завантажити гру",
    roundLabel: "Раунд 1", aliveLabel: "живих",
    phase0: "Обговорення", phase1: "Голосування", phase2: "Результат",
    phaseTitle0: "Хто заслуговує на місце?", phaseTitle1: "Голосування за вхід у бункер", phaseTitle2: "Раунд відбору завершено", pauseTimer: "Ⅱ", systemDiag: "Діагностика систем",
    envThreat: "☢ ЗАГРОЗА ЗОВНІ", envTemp: "🌡 ТЕМПЕРАТУРА", envAir: "ПОВІТРЯ", envBio: "🦠 БІОНЕБЕЗПЕКА",
    envIsolation: "ІЗОЛЯЦІЯ", envTime: "ЧАС", envForecast: "ПРОГНОЗ ДО ВИХОДУ", envAlive: "👥 ЖИВИХ",
    turnOpening: "Зараз відкриває картку", nextTurn: "Наступний хід", revealCard: "Відкрити картку",
    nextPhase0: "До голосування", nextPhase1: "Підтвердити вибір", nextPhase2: "Наступний цикл",
    termObject: "ОБ'ЄКТ", termAccess: "ДОСТУП", termVer: "VER", termArchive: "ARCHIVE",
    roomChat: "Чат кімнати",
    endEyebrow: "Підсумки виживання", endTitle: "Бункер сформовано", endText: "Обрані гравці замкнули люк. Але чи вистачить їм ресурсів?", restart: "Нова гра ↻",
    statAlive: "Живих", statVoted: "Голосів", statEliminated: "Вигнано", statForecast: "До виходу", statAirCapacity: "Повітря",
    statRounds: "Раундів", statEvents: "Подій", statSurvivalRate: "Виживальність",
    modalRole: "Ваш персонаж", toggleCard: "Закрити картку", fullscreenCard: "На весь екран",
    transferHeader: "Передача пристрою", transferText: "Не показуйте екран іншим гравцям.", transferReady: "Я готовий →",
    profileHeader: "Профіль Об'єкта К-14", choosePhoto: "Обрати фото персонажа",
    profileNameLabel: "Ім'я", profileContactLabel: "Email або номер телефону", saveProfile: "Зберегти профіль ✓",
    statGames: "Ігор", statSurvived: "Виживань", statCards: "Карток", adminPanel: "Адмін-панель",
    settingsHeader: "Налаштування", settingsTitle: "Налаштування гри", language: "Мова",
    langUk: "Українська", langDe: "Deutsch", langEn: "English", langRu: "Русский",
    settingsHint: "Зберігається у браузері", resetStats: "Скинути статистику",
    errTooFewPlayers: "Гравців має бути не менше, ніж місць у бункері + 3.",
    categoryBio: "👤 БІОПРОФІЛЬ", categoryHealth: "❤️ ЗДОРОВ'Я", categoryProfession: "⚙️ ПРОФЕСІЯ",
    categoryPsychology: "🧠 ПСИХОЛОГІЯ", categorySkills: "🔧 НАВИЧКИ", categoryBaggage: "🎒 БАГАЖ",
    categoryPhobia: "🎭 ФОБІЯ", categoryFeature: "⭐ ОСОБЛИВІСТЬ",
    categoryAge: "🎂 ВІК", categorySex: "♂️/♀️ СТАТЬ", categoryCharacter: "🎭 ХАРАКТЕР",
    categoryCriminal: "🔒 КРИМІНАЛЬНЕ МИНУЛЕ", categoryHobby: "🎨 ХОБІ", categoryAddiction: "🧪 ЗАЛЕЖНІСТЬ",
    categorySecret: "🤫 ТАЄМНИЦЯ", categoryReputation: "🏆 РЕПУТАЦІЯ", categoryFamily: "💑 СІМ'ЇНИЙ СТАН",
    categoryMutation: "🧬 МУТАЦІЇ", categoryTitle: "👑 ТИТУЛИ", categoryInjury: "🩹 ТРАВМИ",
    categoryIQ: "🧠 IQ", categoryStress: "📉 СТРЕС", categoryMorale: "💡 МОРАЛЬ",
    categoryLeadership: "👥 ЛІДЕРСТВО", categoryConflict: "⚔️ КОНФЛІКТНІСТЬ",
    toggleOpen: "Відкрити картку", toggleClose: "Перевернути назад",
    hidden: "Прихована", revealed: "Відкрита", cardHiddenHint: "Відкрити під час обговорення",
    actionCards: "Карти дії", actionCancel: "Скасувати", actionApply: "Застосувати",
    actionReveal: "Відкрити чужу карту", actionSwap: "Обмінятися властивостями", actionSteal: "Вкрасти навичку",
    actionHide: "Приховати інформацію", actionReplace: "Замінити професію", actionBlock: "Заблокувати голосування",
    actionDescReveal: "Відкрити одну закриту картку іншого гравця.",
    actionDescSwap: "Обмінятися будь-якою властивістю з іншим гравцем.",
    actionDescSteal: "Забрати одну навичку іншого гравця.",
    actionDescHide: "Приховати свої дані від інших на один раунд.",
    actionDescReplace: "Замінити свою професію на випадкову.",
    actionDescBlock: "Заблокувати голос одного гравця на цей раунд.",
    voteTitle: "Голосування", voteSubtitle: "Оберіть одного гравця для вигнання", voteCancel: "Скасувати", voteConfirm: "Виганяти",
    navGame: "Гра", navFacts: "Факти", navSave: "Збереження", navStats: "Статистика",
    startSingle: "Почати з одного телефона →", startRoom: "Створити кімнату →", openRoom: "Відкрити кімнату →",
    lobbyDemoBadge: "ДЕМО · ЛОКАЛЬНИЙ ІНТЕРФЕЙС, БЕЗ ІНТЕРНЕТ-З'ЄДНАННЯ",
    lobbyCommandCenter: "КОМАНДНИЙ ЦЕНТР", lobbyRoomTitle: "Бункер К-14",
    lobbyRoomCodeLabel: "КОД КІМНАТИ", lobbyPlayersLabel: "ГРАВЦІ", lobbyRegionLabel: "РЕГІОН",
    lobbyConnectionLabel: "З'ЄДНАННЯ", lobbyLocalOnly: "DEMO · ЛОКАЛЬНО",
    lobbyMapTitle: "ЗОВНІШНІЙ КОНТУР", lobbyThreat: "ЗАГРОЗА: КРИТИЧНА", lobbySector: "СЕКТОР 14 · ЄВРОПА",
    lobbyMembersTitle: "УЧАСНИКИ КІМНАТИ", lobbyOwner: "ВЛАСНИК", lobbyReady: "ГОТОВИЙ", lobbyNotReady: "НЕ ГОТОВИЙ", lobbyLevel: "РІВЕНЬ", lobbyYou: "Ти",
    lobbyChatTitle: "ЧАТ КІМНАТИ", lobbyStatsTitle: "СТАТИСТИКА КІМНАТИ",
    lobbyAverageLevel: "СЕРЕДНІЙ РІВЕНЬ", lobbyMatches: "ЗІГРАНО МАТЧІВ", lobbyRecord: "РЕКОРД ВИЖИВАННЯ", lobbyDays: "ДНІ",
    lobbyReadyButton: "Готовий", lobbyUnreadyButton: "Скасувати готовність", lobbySettingsButton: "Налаштування",
    lobbyStartButton: "Почати гру", lobbyLeaveButton: "Вийти", lobbyWaiting: "Очікуємо на інших учасників…",
    lobbyAllReady: "Усі готові. Можна починати.", lobbyReadyCount: "Готові: {ready}/{total}",
    lobbyChatPlaceholder: "Написати повідомлення…", lobbyDemoJoin: "+ DEMO гравець", lobbyDemoLeave: "− DEMO гравець",
    lobbyActivity: "АКТИВНІСТЬ", lobbySample1: "Привіт усім!", lobbySample2: "Починаємо?", lobbySample3: "Хто вже грав раніше?",
    lobbyPlayerJoined: "{name} увійшов до бункера", lobbyPlayerLeft: "{name} покинув бункер",
    lobbyIntroProtocol: "АВАРІЙНИЙ ПРОТОКОЛ · К-14",
    lobbyIntroMessage: "Увага! Глобальна катастрофа знищила цивілізацію. У бункері є місце не для всіх. Ваше виживання починається зараз.",
    lobbyIntroDoors: "ГЕРМОДВЕРІ ЗАЧИНЯЮТЬСЯ", lobbyIntroSkip: "Пропустити",
    mobileSwipeHint: "Гортайте вбік, щоб переглянути всі картки",
    statGames2: "Ігор", statSurvived2: "Виживань", statCards2: "Карток",
    navAch: "Досягнення", navLog: "Журнал", navEditor: "Редактор",
    adminHeader: "Режим адміна / Великий екран", adminBigScreen: "Великий екран",
    adminRevealCards: "Залишати відкриті картки", adminSync: "Синхронізувати код кімнати",
    adminRoomCode: "Код кімнати", adminHint: "Виведіть цей екран на проєктор. Картки гравців залишаться видимими.",
    partyLog: "Журнал партії", logClear: "Очистити журнал",
    achievements: "Досягнення",
    contentEditor: "Редактор контенту", editorType: "Тип контенту",
    editorProfession: "Професії", editorPhobia: "Фобії", editorCatastrophe: "Катастрофи",
    editorAction: "Карти дії", editorSecret: "Таємниці", editorHobby: "Хобі",
    editorAdd: "Додати",
    settingAccidentChance: "Шанс аварій", settingEventChance: "Шанс великих подій",
    settingActionCards: "Кількість карт дії", settingDifficulty: "Рівень складності",
    diffEasy: "Легко", diffNormal: "Нормально", diffHard: "Важко",
    achSurvived10: "Вижив 10 раундів", achLastSurvivor: "Останній виживший",
    achNeverEliminated: "Не вигнаний жодного разу",
    statWinner: "Переможець", statMostUseful: "Найкорисніший гравець",
    statMostVotes: "Найбільше голосів", statLongestSurvived: "Найдовше прожив",
    logVote: "Голосував за", logEliminated: "Вигнано", logEvent: "Подія",
    logAction: "Карта дії", cardLog: "Картка",
    appTitle: "Бункер — гра виживання", gameMode: "Режим гри",
    scenarioPrevious: "Попередній сценарій", scenarioNext: "Наступний сценарій",
    decrease: "Зменшити", increase: "Збільшити", removePlayer: "Видалити гравця",
    closeDialog: "Закрити", closePlayerList: "Закрити список гравців",
    playerNamePlaceholder: "Ім'я", playerNameAria: "Ім'я гравця {number}",
    timerLabel: "Час раунду", water: "Вода", filter: "Фільтр", actionBadge: "Дія",
    gameActive: "Гра активна", noVotesCast: "Ніхто не отримав голосів",
    playerEliminated: "{name} вибуває", aliveParticipants: "{count} учасників живі",
    gameFinished: "Гру завершено", groupReachedSurface: "Група вийшла на поверхню",
    survivalByCompromise: "Виживання за компромісом",
    endForecast: "Прогноз на 18 місяців: вижило {alive} з {total}.",
    monthLabel: "Місяць {month}", guest: "Гість", allCardsRevealed: "Усі картки розкрито",
    editorDelete: "Видалити", customAction: "Користувацька карта",
    customScenario: "Користувацький сценарій",
    saveSuccess: "Збережено ✓", loadSuccess: "Завантажено ✓",
    noSavedGame: "Немає збереженої гри", statRound: "Раунд",
    statEliminatedCount: "Вигнано", statMonthsUntilExit: "До виходу",
    longestSurvived: "Найдовше прожив",
    sendMessage: "Надіслати повідомлення", pauseTimerLabel: "Пауза таймера",
    chatPlaceholder: "Повідомлення для обговорення", editorInputPlaceholder: "Введіть новий елемент",
    adminRoomTitle: "Кімната К-14", logTitle: "Події гри", achTitle: "Ваші досягнення",
    editorTitle: "Редагувати контент", cardBack: "Задня частина картки",
    observer: "СПОСТЕРІГАЧ", genderAge: "Стать · вік", profession: "Професія",
    health: "Стан здоров'я", baggage: "Багаж", waterMetric: "Вода", filterMetric: "Фільтр",
    radiationUnit: "мЗв", dayCount: "ДЕНЬ {day}", monthsCount: "{months} МІСЯЦІВ",
    monthsShort: "{months} міс.", turnLabel: "Хід гравця {name}", system: "Система",
    errorPrefix: "Помилка: ", factHistorical: "ІСТОРИЧНИЙ ФАКТ", factScientific: "НАУКОВИЙ ФАКТ",
    factFunny: "ЦІКАВИЙ ФАКТ", factSurvival: "ФАКТ ПРО ВИЖИВАННЯ",
    gameSavedAlert: "Гру збережено", statsAlert: "Раунд: {round}\nЖивих: {alive}/{total}\nВигнано: {eliminated}\nДо виходу: {months} місяців",
    genderMale: "Чоловік", genderFemale: "Жінка", playerBioTitle: "{name}, {sex}, {age} років", peopleAbbr: "ос."
  },
  de: {
    brand: "Bunker", ready: "Bereit zum Start", profile: "Profil", settings: "Einstellungen", sound: "Sound",
    scenarioTitle: "Szenario",
    setupEyebrow: "Überlebenssimulation", setupTitle: "Die Welt ist vorbei.<br><em>Der Raum nicht.</em>",
    setupLead: "Eure Eigenschaften sind eure einzige Überlebenschance. Überzeugt die anderen, dass ihr einen Platz im Bunker verdient.",
    scenarioLabel: "Katastrophenszenario", scenarioName: "Kaskadierender Nuklear-Klimawinter",
    scenarioDesc: "−35°C…−60°C · 15–40 mSv/h · Isolation 18 Monate",
    setupSectionScenario: "SZENARIO", setupSectionBunker: "BUNKER",
    bunkerLabel: "Bunker-Anpassung",
    specObject: "Objekt", specAir: "Luft", specFuel: "Treibstoff", specFood: "Nahrung",
    specWater: "Wasser", specOxygen: "Sauerstoff", specPower: "Energie", specStorage: "Lager", specProtection: "Schutz",
    tuneFood: "Nahrungsvorrat", tuneWater: "Wasservorrat", tuneOxygen: "Sauerstoffvorrat", tunePower: "Energieniveau",
    playersLabel: "Spieler", playersHint: "Mehr Spieler als Plätze im Bunker (min. +3)",
    namesLabel: "Spielernamen", addPlayer: "+ Spieler hinzufügen", expandNames: "Liste im Vollbild öffnen",
    bunkerSizeLabel: "Plätze im Bunker", bunkerSizeHint: "Mindestens Plätze + 3 Spieler",
    secretRoles: "Geheime Rollen", secretRolesDesc: "Einzigartige Charakterfähigkeiten hinzufügen",
    modeNuclear: "<strong>☢ Nuklearer Krieg</strong><small>Strahlung, Bunker-Überleben</small>",
    modeZombie: "<strong>🦠 Zombie-Apokalypse</strong><small>Überleben unter den Toten</small>",
    modeClimate: "<strong>🌍 Klimakatastrophe</strong><small>Kälte, Hunger, Naturgewalt</small>",
    modeAI: "<strong>🤖 KI-Aufstand</strong><small>Maschinen gegen Menschen</small>",
    modeAlien: "<strong>👽 Alien-Invasion</strong><small>Unbekannter Feind</small>",
    modeBio: "<strong>🧪 Biologische Katastrophe</strong><small>Virenverseuchung</small>",
    roomCodeLabel: "Raumcode", startGame: "Spiel starten →",
    saveGame: "Spiel speichern", loadGame: "Spiel laden",
    startSingle: "Mit einem Handy starten →", startRoom: "Raum erstellen →", openRoom: "Raum öffnen →",
    lobbyDemoBadge: "DEMO · LOKALE OBERFLÄCHE, KEINE INTERNETVERBINDUNG",
    lobbyCommandCenter: "KOMMANDOZENTRALE", lobbyRoomTitle: "Bunker K-14",
    lobbyRoomCodeLabel: "RAUMCODE", lobbyPlayersLabel: "SPIELER", lobbyRegionLabel: "REGION",
    lobbyConnectionLabel: "VERBINDUNG", lobbyLocalOnly: "DEMO · LOKAL",
    lobbyMapTitle: "AUSSENBEREICH", lobbyThreat: "BEDROHUNG: KRITISCH", lobbySector: "SEKTOR 14 · EUROPA",
    lobbyMembersTitle: "RAUMMITGLIEDER", lobbyOwner: "HOST", lobbyReady: "BEREIT", lobbyNotReady: "NICHT BEREIT", lobbyLevel: "LEVEL", lobbyYou: "Du",
    lobbyChatTitle: "RAUM-CHAT", lobbyStatsTitle: "RAUMSTATISTIK",
    lobbyAverageLevel: "DURCHSCHNITTSLEVEL", lobbyMatches: "Gespielte Matches", lobbyRecord: "ÜBERLEBENSREKORD", lobbyDays: "TAGE",
    lobbyReadyButton: "Bereit", lobbyUnreadyButton: "Bereitschaft zurücknehmen", lobbySettingsButton: "Einstellungen",
    lobbyStartButton: "Spiel starten", lobbyLeaveButton: "Verlassen", lobbyWaiting: "Warten auf die anderen Spieler…",
    lobbyAllReady: "Alle bereit. Ihr könnt starten.", lobbyReadyCount: "Bereit: {ready}/{total}",
    lobbyChatPlaceholder: "Nachricht schreiben…", lobbyDemoJoin: "+ DEMO-Spieler", lobbyDemoLeave: "− DEMO-Spieler",
    lobbyActivity: "AKTIVITÄT", lobbySample1: "Hallo zusammen!", lobbySample2: "Fangen wir an?",
    lobbySample3: "Wer hat schon einmal gespielt?",
    lobbyPlayerJoined: "{name} ist im Bunker angekommen", lobbyPlayerLeft: "{name} hat den Bunker verlassen",
    lobbyIntroProtocol: "NOTFALLPROTOKOLL · K-14",
    lobbyIntroMessage: "Achtung! Eine globale Katastrophe hat die Zivilisation zerstört. Im Bunker ist nicht für alle Platz. Euer Überleben beginnt jetzt.",
    lobbyIntroDoors: "SCHOTTTORE WERDEN VERRIEGELT", lobbyIntroSkip: "Überspringen",
    mobileSwipeHint: "Seitlich wischen, um alle Karten anzusehen",
    roundLabel: "Runde 1", aliveLabel: "lebend",
    phase0: "Diskussion", phase1: "Abstimmung", phase2: "Ergebnis",
    phaseTitle0: "Wer verdient einen Platz?", phaseTitle1: "Abstimmung über den Bunkereintritt", phaseTitle2: "Auswahlrunde abgeschlossen", pauseTimer: "Ⅱ", systemDiag: "Systemdiagnose",
    envThreat: "☢ AUSSENBEDROHUNG", envTemp: "🌡 TEMPERATUR", envAir: "LUFT", envBio: "🦠 BIOGEFAHR",
    envIsolation: "ISOLATION", envTime: "ZEIT", envForecast: "PROGNOSE BIS ZUM AUSSTIEG", envAlive: "👥 ÜBERLEBENDE",
    turnOpening: "Öffnet jetzt eine Karte", nextTurn: "Nächster Zug", revealCard: "Karte aufdecken",
    nextPhase0: "Zur Abstimmung", nextPhase1: "Auswahl bestätigen", nextPhase2: "Nächster Zyklus",
    termObject: "OBJEKT", termAccess: "ZUGRIFF", termVer: "VER", termArchive: "ARCHIV",
    roomChat: "Raum-Chat",
    endEyebrow: "Überlebensbilanz", endTitle: "Bunker gebildet", endText: "Die ausgewählten Spieler schlossen die Luke. Doch reicht der Vorrat?", restart: "Neues Spiel ↻",
    statAlive: "Lebend", statVoted: "Stimmen", statEliminated: "Ausgeschlossen", statForecast: "Bis zum Ausstieg", statAirCapacity: "Luft",
    statRounds: "Runden", statEvents: "Ereignisse", statSurvivalRate: "Überlebensrate",
    modalRole: "Ihr Charakter", toggleCard: "Karte schließen", fullscreenCard: "Vollbild",
    transferHeader: "Gerät weitergeben", transferText: "Zeigt den Bildschirm nicht den anderen Spielern.", transferReady: "Bereit →",
    profileHeader: "Profil Objekt K-14", choosePhoto: "Charakterfoto wählen",
    profileNameLabel: "Name", profileContactLabel: "E-Mail oder Telefonnummer", saveProfile: "Profil speichern ✓",
    statGames: "Spiele", statSurvived: "Überlebt", statCards: "Karten", adminPanel: "Admin-Panel",
    settingsHeader: "Einstellungen", settingsTitle: "Spieleinstellungen", language: "Sprache",
    langUk: "Українська", langDe: "Deutsch", langEn: "English", langRu: "Русский",
    settingsHint: "Im Browser gespeichert", resetStats: "Statistik zurücksetzen",
    errTooFewPlayers: "Mindestens Plätze + 3 Spieler erforderlich.",
    categoryBio: "👤 BIOPROFIL", categoryHealth: "❤️ GESUNDHEIT", categoryProfession: "⚙️ BERUF",
    categoryPsychology: "🧠 PSYCHOLOGIE", categorySkills: "🔧 FÄHIGKEITEN", categoryBaggage: "🎒 GEPÄCK",
    categoryPhobia: "🎭 PHOBIE", categoryFeature: "⭐ BESONDERHEIT",
    categoryAge: "🎂 ALTER", categorySex: "♂️/♀️ GESCHLECHT", categoryCharacter: "🎭 CHARAKTER",
    categoryCriminal: "🔒 STRAFRECHTLICHE VERGANGENHEIT", categoryHobby: "🎨 HOBBY", categoryAddiction: "🧪 SUCHT",
    categorySecret: "🤫 GEHEIMNIS", categoryReputation: "🏆 RUF", categoryFamily: "💑 FAMILIENSTAND",
    categoryMutation: "🧬 MUTATIONEN", categoryTitle: "👑 TITEL", categoryInjury: "🩹 VERLETZUNGEN",
    categoryIQ: "🧠 IQ", categoryStress: "📉 STRESS", categoryMorale: "💡 MORAL",
    categoryLeadership: "👥 FÜHRUNG", categoryConflict: "⚔️ KONFLIKTBEREITSCHAFT",
    toggleOpen: "Karte öffnen", toggleClose: "Karte zurückdrehen",
    hidden: "Versteckt", revealed: "Offenbart", cardHiddenHint: "Während der Diskussion offenbaren",
    actionCards: "Aktionskarten", actionCancel: "Abbrechen", actionApply: "Anwenden",
    actionReveal: "Fremde Karte öffnen", actionSwap: "Eigenschaften tauschen", actionSteal: "Fähigkeit stehlen",
    actionHide: "Information verbergen", actionReplace: "Beruf ersetzen", actionBlock: "Abstimmung blockieren",
    actionDescReveal: "Decke eine verdeckte Karte eines anderen Spielers auf.",
    actionDescSwap: "Tausche eine beliebige Eigenschaft mit einem anderen Spieler.",
    actionDescSteal: "Stiehl eine Fähigkeit eines anderen Spielers.",
    actionDescHide: "Verbirg deine Daten für eine Runde vor den anderen.",
    actionDescReplace: "Ersetze deinen Beruf durch einen zufälligen.",
    actionDescBlock: "Blockiere die Stimme eines Spielers in dieser Runde.",
    voteTitle: "Abstimmung", voteSubtitle: "Wählen Sie einen Spieler zum Ausschluss", voteCancel: "Abbrechen", voteConfirm: "Ausschließen",
    navGame: "Spiel", navFacts: "Fakten", navSave: "Speichern", navStats: "Statistik",
    statGames2: "Spiele", statSurvived2: "Überlebt", statCards2: "Karten",
    navAch: "Errungenschaften", navLog: "Tagebuch", navEditor: "Editor",
    adminHeader: "Admin-Modus / Großer Bildschirm", adminBigScreen: "Großbildschirm",
    adminRevealCards: "Offene Karten behalten", adminSync: "Raumcode synchronisieren",
    adminRoomCode: "Raumcode", adminHint: "Bildschirm auf Projektor ausgeben. Karten der Spieler bleiben sichtbar.",
    partyLog: "Partietagebuch", logClear: "Tagebuch löschen",
    achievements: "Errungenschaften",
    contentEditor: "Inhalts-Editor", editorType: "Inhaltstyp",
    editorProfession: "Berufe", editorPhobia: "Phobien", editorCatastrophe: "Katastrophen",
    editorAction: "Aktionskarten", editorSecret: "Geheimnisse", editorHobby: "Hobbys",
    editorAdd: "Hinzufügen",
    settingAccidentChance: "Unfallwahrscheinlichkeit", settingEventChance: "Wahrscheinlichkeit großer Ereignisse",
    settingActionCards: "Anzahl Aktionskarten", settingDifficulty: "Schwierigkeitsgrad",
    diffEasy: "Einfach", diffNormal: "Normal", diffHard: "Schwer",
    achSurvived10: "10 Runden überlebt", achLastSurvivor: "Letzter Überlebender",
    achNeverEliminated: "Niemals ausgeschlossen",
    statWinner: "Gewinner", statMostUseful: "Nützlichster Spieler",
    statMostVotes: "Meiste Stimmen", statLongestSurvived: "Am längsten überlebt",
    logVote: "Stimmte für", logEliminated: "Ausgeschlossen", logEvent: "Ereignis",
    logAction: "Aktionskarte", cardLog: "Karte",
    appTitle: "Bunker — Überlebensspiel", gameMode: "Spielmodus",
    scenarioPrevious: "Vorheriges Szenario", scenarioNext: "Nächstes Szenario",
    decrease: "Verringern", increase: "Erhöhen", removePlayer: "Spieler entfernen",
    closeDialog: "Schließen", closePlayerList: "Spielerliste schließen",
    playerNamePlaceholder: "Name", playerNameAria: "Name von Spieler {number}",
    timerLabel: "Rundenzeit", water: "Wasser", filter: "Filter", actionBadge: "AKTION",
    gameActive: "Spiel läuft", noVotesCast: "Niemand hat Stimmen erhalten",
    playerEliminated: "{name} scheidet aus", aliveParticipants: "{count} Spieler leben",
    gameFinished: "Spiel beendet", groupReachedSurface: "Die Gruppe hat die Oberfläche erreicht",
    survivalByCompromise: "Überleben durch Kompromiss",
    endForecast: "Prognose nach 18 Monaten: {alive} von {total} überlebt.",
    monthLabel: "Monat {month}", guest: "Gast", allCardsRevealed: "Alle Karten sind aufgedeckt",
    editorDelete: "Entfernen", customAction: "Benutzerdefinierte Karte",
    customScenario: "Benutzerdefiniertes Szenario",
    saveSuccess: "Gespeichert ✓", loadSuccess: "Geladen ✓",
    noSavedGame: "Kein gespeichertes Spiel", statRound: "Runde",
    statEliminatedCount: "Ausgeschlossen", statMonthsUntilExit: "Bis zum Ausstieg",
    longestSurvived: "Am längsten überlebt",
    sendMessage: "Nachricht senden", pauseTimerLabel: "Timer pausieren",
    chatPlaceholder: "Nachricht für die Diskussion", editorInputPlaceholder: "Neuen Eintrag eingeben",
    adminRoomTitle: "Raum K-14", logTitle: "Spielereignisse", achTitle: "Deine Erfolge",
    editorTitle: "Inhalt bearbeiten", cardBack: "Kartenrückseite",
    observer: "BEOBACHTER", genderAge: "Geschlecht · Alter", profession: "Beruf",
    health: "Gesundheit", baggage: "Gepäck", waterMetric: "Wasser", filterMetric: "Filter",
    radiationUnit: "mSv", dayCount: "TAG {day}", monthsCount: "{months} MONATE",
    monthsShort: "{months} Mon.", turnLabel: "Zug von {name}", system: "System",
    errorPrefix: "Fehler: ", factHistorical: "HISTORISCHE FAKTEN", factScientific: "WISSENSCHAFTLICHE FAKTEN",
    factFunny: "KURIOSITÄT", factSurvival: "ÜBERLEBENSFAKT",
    gameSavedAlert: "Spiel gespeichert", statsAlert: "Runde: {round}\nLebend: {alive}/{total}\nAusgeschlossen: {eliminated}\nBis zum Ausstieg: {months} Monate",
    genderMale: "Mann", genderFemale: "Frau", playerBioTitle: "{name}, {sex}, {age} Jahre", peopleAbbr: "Pers."
  },
  en: {
    brand: "Bunker", ready: "Ready to start", profile: "Profile", settings: "Settings", sound: "Sound",
    scenarioTitle: "Scenario",
    setupEyebrow: "Survival Simulation", setupTitle: "The world has ended.<br><em>The room hasn't.</em>",
    setupLead: "Your stats are your only chance to survive. Convince the others you deserve a spot in the bunker.",
    scenarioLabel: "Catastrophe scenario", scenarioName: "Cascading Nuclear-Climate Winter",
    scenarioDesc: "−35°C…−60°C · 15–40 mSv/h · isolation 18 months",
    setupSectionScenario: "SCENARIO", setupSectionBunker: "BUNKER",
    bunkerLabel: "Bunker customization",
    specObject: "Object", specAir: "Air", specFuel: "Fuel", specFood: "Food",
    specWater: "Water", specOxygen: "Oxygen", specPower: "Power", specStorage: "Storage", specProtection: "Protection",
    tuneFood: "Food supply", tuneWater: "Water supply", tuneOxygen: "Oxygen supply", tunePower: "Power level",
    playersLabel: "Players", playersHint: "More players than bunker spots (min. +3)",
    namesLabel: "Player list", addPlayer: "+ Add player", expandNames: "Open player list fullscreen",
    bunkerSizeLabel: "Bunker spots", bunkerSizeHint: "Players must be at least spots + 3",
    secretRoles: "Secret roles", secretRolesDesc: "Add unique character abilities",
    modeNuclear: "<strong>☢ Nuclear War</strong><small>Radiation, bunker survival</small>",
    modeZombie: "<strong>🦠 Zombie Apocalypse</strong><small>Survive among the dead</small>",
    modeClimate: "<strong>🌍 Climate Catastrophe</strong><small>Cold, hunger, nature</small>",
    modeAI: "<strong>🤖 AI Rebellion</strong><small>Machines against humans</small>",
    modeAlien: "<strong>👽 Alien Invasion</strong><small>Unknown enemy</small>",
    modeBio: "<strong>🧪 Biological Catastrophe</strong><small>Viral infection</small>",
    roomCodeLabel: "Room code", startGame: "Start game →",
    saveGame: "Save game", loadGame: "Load game",
    startSingle: "Start with one phone →", startRoom: "Create room →", openRoom: "Open room →",
    lobbyDemoBadge: "DEMO · LOCAL UI, NO INTERNET CONNECTION",
    lobbyCommandCenter: "COMMAND CENTER", lobbyRoomTitle: "Bunker K-14",
    lobbyRoomCodeLabel: "ROOM CODE", lobbyPlayersLabel: "PLAYERS", lobbyRegionLabel: "REGION",
    lobbyConnectionLabel: "CONNECTION", lobbyLocalOnly: "DEMO · LOCAL",
    lobbyMapTitle: "EXTERNAL PERIMETER", lobbyThreat: "THREAT: CRITICAL", lobbySector: "SECTOR 14 · EUROPE",
    lobbyMembersTitle: "ROOM MEMBERS", lobbyOwner: "HOST", lobbyReady: "READY", lobbyNotReady: "NOT READY", lobbyLevel: "LEVEL", lobbyYou: "You",
    lobbyChatTitle: "ROOM CHAT", lobbyStatsTitle: "ROOM STATS",
    lobbyAverageLevel: "AVERAGE LEVEL", lobbyMatches: "MATCHES PLAYED", lobbyRecord: "SURVIVAL RECORD", lobbyDays: "DAYS",
    lobbyReadyButton: "Ready", lobbyUnreadyButton: "Cancel ready", lobbySettingsButton: "Settings",
    lobbyStartButton: "Start game", lobbyLeaveButton: "Leave", lobbyWaiting: "Waiting for the other players…",
    lobbyAllReady: "Everyone is ready. You can start.", lobbyReadyCount: "Ready: {ready}/{total}",
    lobbyChatPlaceholder: "Write a message…", lobbyDemoJoin: "+ DEMO player", lobbyDemoLeave: "− DEMO player",
    lobbyActivity: "ACTIVITY", lobbySample1: "Hello everyone!", lobbySample2: "Shall we start?",
    lobbySample3: "Who has played before?",
    lobbyPlayerJoined: "{name} entered the bunker", lobbyPlayerLeft: "{name} left the bunker",
    lobbyIntroProtocol: "EMERGENCY PROTOCOL · K-14",
    lobbyIntroMessage: "Attention! A global catastrophe has destroyed civilization. There is not room for everyone in the bunker. Your survival starts now.",
    lobbyIntroDoors: "BLAST DOORS SEALING", lobbyIntroSkip: "Skip",
    mobileSwipeHint: "Swipe sideways to browse all cards",
    roundLabel: "Round 1", aliveLabel: "alive",
    phase0: "Discussion", phase1: "Voting", phase2: "Result",
    phaseTitle0: "Who deserves a spot?", phaseTitle1: "Vote for bunker entry", phaseTitle2: "Selection round complete", pauseTimer: "Ⅱ", systemDiag: "System diagnostics",
    envThreat: "☢ EXTERNAL THREAT", envTemp: "🌡 TEMPERATURE", envAir: "AIR", envBio: "🦠 BIOHAZARD",
    envIsolation: "ISOLATION", envTime: "TIME", envForecast: "FORECAST UNTIL EXIT", envAlive: "👥 SURVIVORS",
    turnOpening: "Now opening a card", nextTurn: "Next turn", revealCard: "Reveal card",
    nextPhase0: "To voting", nextPhase1: "Confirm selection", nextPhase2: "Next cycle",
    termObject: "OBJECT", termAccess: "ACCESS", termVer: "VER", termArchive: "ARCHIVE",
    roomChat: "Room chat",
    endEyebrow: "Survival results", endTitle: "Bunker formed", endText: "The chosen players locked the hatch. But will supplies last?", restart: "New game ↻",
    statAlive: "Alive", statVoted: "Votes", statEliminated: "Eliminated", statForecast: "Until exit", statAirCapacity: "Air",
    statRounds: "Rounds", statEvents: "Events", statSurvivalRate: "Survival rate",
    modalRole: "Your character", toggleCard: "Close card", fullscreenCard: "Full screen",
    transferHeader: "Pass device", transferText: "Don't show the screen to other players.", transferReady: "Ready →",
    profileHeader: "Profile Object K-14", choosePhoto: "Choose character photo",
    profileNameLabel: "Name", profileContactLabel: "Email or phone number", saveProfile: "Save profile ✓",
    statGames: "Games", statSurvived: "Survived", statCards: "Cards", adminPanel: "Admin panel",
    settingsHeader: "Settings", settingsTitle: "Game settings", language: "Language",
    langUk: "Українська", langDe: "Deutsch", langEn: "English", langRu: "Русский",
    settingsHint: "Saved in browser", resetStats: "Reset stats",
    errTooFewPlayers: "At least spots + 3 players required.",
    categoryBio: "👤 BIO PROFILE", categoryHealth: "❤️ HEALTH", categoryProfession: "⚙️ PROFESSION",
    categoryPsychology: "🧠 PSYCHOLOGY", categorySkills: "🔧 SKILLS", categoryBaggage: "🎒 BAGGAGE",
    categoryPhobia: "🎭 PHOBIA", categoryFeature: "⭐ FEATURE",
    categoryAge: "🎂 AGE", categorySex: "♂️/♀️ SEX", categoryCharacter: "🎭 CHARACTER",
    categoryCriminal: "🔒 CRIMINAL RECORD", categoryHobby: "🎨 HOBBY", categoryAddiction: "🧪 ADDICTION",
    categorySecret: "🤫 SECRET", categoryReputation: "🏆 REPUTATION", categoryFamily: "💑 MARITAL STATUS",
    categoryMutation: "🧬 MUTATIONS", categoryTitle: "👑 TITLES", categoryInjury: "🩹 INJURIES",
    categoryIQ: "🧠 IQ", categoryStress: "📉 STRESS", categoryMorale: "💡 MORALE",
    categoryLeadership: "👥 LEADERSHIP", categoryConflict: "⚔️ CONFLICT",
    toggleOpen: "Open card", toggleClose: "Flip card back",
    hidden: "Hidden", revealed: "Revealed", cardHiddenHint: "Reveal during discussion",
    actionCards: "Action cards", actionCancel: "Cancel", actionApply: "Apply",
    actionReveal: "Reveal another's card", actionSwap: "Swap attributes", actionSteal: "Steal skill",
    actionHide: "Hide information", actionReplace: "Replace profession", actionBlock: "Block voting",
    actionDescReveal: "Reveal one hidden card belonging to another player.",
    actionDescSwap: "Swap any attribute with another player.",
    actionDescSteal: "Take one skill from another player.",
    actionDescHide: "Hide your information from others for one round.",
    actionDescReplace: "Replace your profession with a random one.",
    actionDescBlock: "Block one player's vote for this round.",
    voteTitle: "Voting", voteSubtitle: "Select one player to eliminate", voteCancel: "Cancel", voteConfirm: "Eliminate",
    navGame: "Game", navFacts: "Facts", navSave: "Save", navStats: "Stats",
    statGames2: "Games", statSurvived2: "Survived", statCards2: "Cards",
    navAch: "Achievements", navLog: "Journal", navEditor: "Editor",
    adminHeader: "Admin Mode / Big Screen", adminBigScreen: "Big Screen",
    adminRevealCards: "Keep revealed cards", adminSync: "Sync room code",
    adminRoomCode: "Room code", adminHint: "Project this screen. Player cards remain visible.",
    partyLog: "Party Journal", logClear: "Clear journal",
    achievements: "Achievements",
    contentEditor: "Content Editor", editorType: "Content type",
    editorProfession: "Professions", editorPhobia: "Phobias", editorCatastrophe: "Catastrophes",
    editorAction: "Action cards", editorSecret: "Secrets", editorHobby: "Hobbies",
    editorAdd: "Add",
    settingAccidentChance: "Accident chance", settingEventChance: "Major event chance",
    settingActionCards: "Number of action cards", settingDifficulty: "Difficulty level",
    diffEasy: "Easy", diffNormal: "Normal", diffHard: "Hard",
    achSurvived10: "Survived 10 rounds", achLastSurvivor: "Last survivor",
    achNeverEliminated: "Never eliminated",
    statWinner: "Winner", statMostUseful: "Most useful player",
    statMostVotes: "Most votes", statLongestSurvived: "Longest survived",
    logVote: "Voted for", logEliminated: "Eliminated", logEvent: "Event",
    logAction: "Action card", cardLog: "Card",
    appTitle: "Bunker — Survival Game", gameMode: "Game mode",
    scenarioPrevious: "Previous scenario", scenarioNext: "Next scenario",
    decrease: "Decrease", increase: "Increase", removePlayer: "Remove player",
    closeDialog: "Close", closePlayerList: "Close player list",
    playerNamePlaceholder: "Name", playerNameAria: "Player {number} name",
    timerLabel: "Round time", water: "Water", filter: "Filter", actionBadge: "ACTION",
    gameActive: "Game in progress", noVotesCast: "No votes were cast",
    playerEliminated: "{name} is eliminated", aliveParticipants: "{count} players alive",
    gameFinished: "Game over", groupReachedSurface: "The group reached the surface",
    survivalByCompromise: "Survival by compromise",
    endForecast: "18-month forecast: {alive} of {total} survived.",
    monthLabel: "Month {month}", guest: "Guest", allCardsRevealed: "All cards revealed",
    editorDelete: "Remove", customAction: "Custom card",
    customScenario: "Custom scenario",
    saveSuccess: "Saved ✓", loadSuccess: "Loaded ✓",
    noSavedGame: "No saved game", statRound: "Round",
    statEliminatedCount: "Eliminated", statMonthsUntilExit: "Until exit",
    longestSurvived: "Longest survived",
    sendMessage: "Send message", pauseTimerLabel: "Pause timer",
    chatPlaceholder: "Message for the discussion", editorInputPlaceholder: "Enter a new item",
    adminRoomTitle: "Room K-14", logTitle: "Game events", achTitle: "Your achievements",
    editorTitle: "Edit content", cardBack: "Card back",
    observer: "OBSERVER", genderAge: "Gender · age", profession: "Profession",
    health: "Health", baggage: "Baggage", waterMetric: "Water", filterMetric: "Filter",
    radiationUnit: "mSv", dayCount: "DAY {day}", monthsCount: "{months} MONTHS",
    monthsShort: "{months} mo.", turnLabel: "{name}'s turn", system: "System",
    errorPrefix: "Error: ", factHistorical: "HISTORICAL FACT", factScientific: "SCIENTIFIC FACT",
    factFunny: "FUN FACT", factSurvival: "SURVIVAL FACT",
    gameSavedAlert: "Game saved", statsAlert: "Round: {round}\nAlive: {alive}/{total}\nEliminated: {eliminated}\nUntil exit: {months} months",
    genderMale: "Man", genderFemale: "Woman", playerBioTitle: "{name}, {sex}, age {age}", peopleAbbr: "people"
  },
  ru: {
    brand: "Bunker", ready: "Готов к запуску", profile: "Профиль", settings: "Настройки", sound: "Звук",
    scenarioTitle: "Сценарий",
    setupEyebrow: "Симуляция выживания", setupTitle: "Мир закончился.<br><em>Комната — нет.</em>",
    setupLead: "Ваши характеристики — единственный шанс выжить. Убедите других, что именно вы имеете право зайти в бункер.",
    scenarioLabel: "Сценарий катастрофы", scenarioName: "Каскадная ядерно-климатическая зима",
    scenarioDesc: "−35°C…−60°C · 15–40 мЗв/ч · изоляция 18 месяцев",
    setupSectionScenario: "СЦЕНАРИЙ", setupSectionBunker: "БУНКЕР",
    bunkerLabel: "Кастомизация бункера",
    specObject: "Объект", specAir: "Воздух", specFuel: "Топливо", specFood: "Еда",
    specWater: "Вода", specOxygen: "Кислород", specPower: "Энергия", specStorage: "Склад", specProtection: "Защита",
    tuneFood: "Запас еды", tuneWater: "Запас воды", tuneOxygen: "Запас кислорода", tunePower: "Уровень энергии",
    playersLabel: "Игроков", playersHint: "Игроков должно быть больше, чем мест в бункере (мин. +3)",
    namesLabel: "Список игроков", addPlayer: "+ Добавить игрока", expandNames: "Открыть список на весь экран",
    bunkerSizeLabel: "Мест в бункере", bunkerSizeHint: "Игроков не меньше мест + 3",
    secretRoles: "Секретные роли", secretRolesDesc: "Добавить уникальные способности персонажам",
    modeNuclear: "<strong>☢ Ядерная война</strong><small>Радиация, выживание в бункере</small>",
    modeZombie: "<strong>🦠 Зомби-апокалипсис</strong><small>Выживание среди мертвых</small>",
    modeClimate: "<strong>🌍 Климатическая катастрофа</strong><small>Холод, голод, стихия</small>",
    modeAI: "<strong>🤖 Бунт ИИ</strong><small>Машины против людей</small>",
    modeAlien: "<strong>👽 Вторжение пришельцев</strong><small>Неизвестный враг</small>",
    modeBio: "<strong>🧪 Биологическая катастрофа</strong><small>Вирусное заражение</small>",
    roomCodeLabel: "Код комнаты", startGame: "Начать игру →",
    saveGame: "Сохранить игру", loadGame: "Загрузить игру",
    roundLabel: "Раунд 1", aliveLabel: "живых",
    phase0: "Обсуждение", phase1: "Голосование", phase2: "Итог",
    phaseTitle0: "Кто заслуживает место?", phaseTitle1: "Голосование за вход в бункер", phaseTitle2: "Раунд отбора завершён", pauseTimer: "Ⅱ", systemDiag: "Диагностика систем",
    envThreat: "☢ УГРОЗА СНАРУЖИ", envTemp: "🌡 ТЕМПЕРАТУРА", envAir: "ВОЗДУХ", envBio: "🦠 БИООПАСНОСТЬ",
    envIsolation: "ИЗОЛЯЦИЯ", envTime: "ВРЕМЯ", envForecast: "ПРОГНОЗ ДО ВЫХОДА", envAlive: "👥 ЖИВЫХ",
    turnOpening: "Сейчас открывает карту", nextTurn: "Следующий ход", revealCard: "Открыть карту",
    nextPhase0: "К голосованию", nextPhase1: "Подтвердить отбор", nextPhase2: "Следующий цикл",
    termObject: "ОБЪЕКТ", termAccess: "ДОСТУП", termVer: "VER", termArchive: "АРХИВ",
    roomChat: "Чат комнаты",
    endEyebrow: "Итоги выживания", endTitle: "Бункер сформирован", endText: "Выбранные игроки закрыли люк. Но хватит ли ресурсов?", restart: "Новая игра ↻",
    statAlive: "Живых", statVoted: "Голосов", statEliminated: "Выгнано", statForecast: "До выхода", statAirCapacity: "Воздух",
    statRounds: "Раундов", statEvents: "Событий", statSurvivalRate: "Выживаемость",
    modalRole: "Ваш персонаж", toggleCard: "Закрыть карту", fullscreenCard: "На весь экран",
    transferHeader: "Передача устройства", transferText: "Не показывайте экран другим игрокам.", transferReady: "Готов →",
    profileHeader: "Профиль Объекта К-14", choosePhoto: "Выбрать фото персонажа",
    profileNameLabel: "Имя", profileContactLabel: "Email или номер телефона", saveProfile: "Сохранить профиль ✓",
    statGames: "Игр", statSurvived: "Выжило", statCards: "Карт", adminPanel: "Админ-панель",
    settingsHeader: "Настройки", settingsTitle: "Настройки игры", language: "Язык",
    langUk: "Українська", langDe: "Deutsch", langEn: "English", langRu: "Русский",
    settingsHint: "Сохранено в браузере", resetStats: "Сбросить статистику",
    errTooFewPlayers: "Не меньше мест + 3 игроков.",
    categoryBio: "👤 БИОПРОФИЛЬ", categoryHealth: "❤️ ЗДОРОВЬЕ", categoryProfession: "⚙️ ПРОФЕССИЯ",
    categoryPsychology: "🧠 ПСИХОЛОГИЯ", categorySkills: "🔧 НАВЫКИ", categoryBaggage: "🎒 БАГАЖ",
    categoryPhobia: "🎭 ФОБИЯ", categoryFeature: "⭐ ОСОБЕННОСТЬ",
    categoryAge: "🎂 ВОЗРАСТ", categorySex: "♂️/♀️ ПОЛ", categoryCharacter: "🎭 ХАРАКТЕР",
    categoryCriminal: "🔒 КРИМИНАЛЬНОЕ ПРОШЛОЕ", categoryHobby: "🎨 ХОББИ", categoryAddiction: "🧪 ЗАВИСИМОСТЬ",
    categorySecret: "🤫 ТАЙНА", categoryReputation: "🏆 РЕПУТАЦИЯ", categoryFamily: "💑 СЕМЕЙНОЕ ПОЛОЖЕНИЕ",
    categoryMutation: "🧬 МУТАЦИИ", categoryTitle: "👑 ТИТУЛЫ", categoryInjury: "🩹 ТРАВМЫ",
    categoryIQ: "🧠 IQ", categoryStress: "📉 СТРЕСС", categoryMorale: "💡 МОРАЛЬ",
    categoryLeadership: "👥 ЛИДЕРСТВО", categoryConflict: "⚔️ КОНФЛИКТНОСТЬ",
    toggleOpen: "Открыть карту", toggleClose: "Перевернуть обратно",
    hidden: "Скрыта", revealed: "Открыта", cardHiddenHint: "Открыть во время обсуждения",
    actionCards: "Карты действий", actionCancel: "Отмена", actionApply: "Применить",
    actionReveal: "Открыть чужую карту", actionSwap: "Поменять свойства", actionSteal: "Украсть навык",
    actionHide: "Скрыть информацию", actionReplace: "Заменить профессию", actionBlock: "Заблокировать голосование",
    actionDescReveal: "Открыть одну закрытую карту другого игрока.",
    actionDescSwap: "Поменяться любым свойством с другим игроком.",
    actionDescSteal: "Забрать один навык другого игрока.",
    actionDescHide: "Скрыть свои данные от остальных на один раунд.",
    actionDescReplace: "Заменить профессию на случайную.",
    actionDescBlock: "Заблокировать голос одного игрока на этот раунд.",
    voteTitle: "Голосование", voteSubtitle: "Выберите одного игрока для изгнания", voteCancel: "Отмена", voteConfirm: "Изгнать",
    navGame: "Игра", navFacts: "Факты", navSave: "Сохранение", navStats: "Статистика",
    startSingle: "Начать с одного телефона →", startRoom: "Создать комнату →", openRoom: "Открыть комнату →",
    lobbyDemoBadge: "ДЕМО · ЛОКАЛЬНЫЙ ИНТЕРФЕЙС, БЕЗ ИНТЕРНЕТ-СОЕДИНЕНИЯ",
    lobbyCommandCenter: "КОМАНДНЫЙ ЦЕНТР", lobbyRoomTitle: "Бункер К-14",
    lobbyRoomCodeLabel: "КОД КОМНАТЫ", lobbyPlayersLabel: "ИГРОКИ", lobbyRegionLabel: "РЕГИОН",
    lobbyConnectionLabel: "СОЕДИНЕНИЕ", lobbyLocalOnly: "DEMO · ЛОКАЛЬНО",
    lobbyMapTitle: "ВНЕШНИЙ КОНТУР", lobbyThreat: "УГРОЗА: КРИТИЧЕСКАЯ", lobbySector: "СЕКТОР 14 · ЕВРОПА",
    lobbyMembersTitle: "УЧАСТНИКИ КОМНАТЫ", lobbyOwner: "ВЛАДЕЛЕЦ", lobbyReady: "ГОТОВ", lobbyNotReady: "НЕ ГОТОВ", lobbyLevel: "УРОВЕНЬ", lobbyYou: "Ты",
    lobbyChatTitle: "ЧАТ КОМНАТЫ", lobbyStatsTitle: "СТАТИСТИКА КОМНАТЫ",
    lobbyAverageLevel: "СРЕДНИЙ УРОВЕНЬ", lobbyMatches: "СЫГРАНО МАТЧЕЙ", lobbyRecord: "РЕКОРД ВЫЖИВАНИЯ", lobbyDays: "ДНЕЙ",
    lobbyReadyButton: "Готов", lobbyUnreadyButton: "Отменить готовность", lobbySettingsButton: "Настройки",
    lobbyStartButton: "Начать игру", lobbyLeaveButton: "Выйти", lobbyWaiting: "Ожидаем остальных участников…",
    lobbyAllReady: "Все готовы. Можно начинать.", lobbyReadyCount: "Готовы: {ready}/{total}",
    lobbyChatPlaceholder: "Написать сообщение…", lobbyDemoJoin: "+ DEMO игрок", lobbyDemoLeave: "− DEMO игрок",
    lobbyActivity: "АКТИВНОСТЬ", lobbySample1: "Всем привет!", lobbySample2: "Начинаем?",
    lobbySample3: "Кто уже играл раньше?",
    lobbyPlayerJoined: "{name} вошёл в бункер", lobbyPlayerLeft: "{name} покинул бункер",
    lobbyIntroProtocol: "АВАРИЙНЫЙ ПРОТОКОЛ · К-14",
    lobbyIntroMessage: "Внимание! Глобальная катастрофа уничтожила цивилизацию. В бункере есть место не для всех. Ваше выживание начинается сейчас.",
    lobbyIntroDoors: "ГЕРМОДВЕРИ ЗАКРЫВАЮТСЯ", lobbyIntroSkip: "Пропустить",
    mobileSwipeHint: "Листайте в сторону, чтобы просмотреть все карты",
    statGames2: "Игр", statSurvived2: "Выжило", statCards2: "Карт",
    navAch: "Достижения", navLog: "Журнал", navEditor: "Редактор",
    adminHeader: "Режим администратора / Большой экран", adminBigScreen: "Большой экран",
    adminRevealCards: "Оставлять открытые карты", adminSync: "Синхронизировать код комнаты",
    adminRoomCode: "Код комнаты", adminHint: "Выведите экран на проектор. Карты игроков останутся видимыми.",
    partyLog: "Журнал партии", logClear: "Очистить журнал", achievements: "Достижения",
    contentEditor: "Редактор контента", editorType: "Тип контента", editorProfession: "Профессии",
    editorPhobia: "Фобии", editorCatastrophe: "Катастрофы", editorAction: "Карты действий",
    editorSecret: "Тайны", editorHobby: "Хобби", editorAdd: "Добавить",
    settingAccidentChance: "Вероятность аварий", settingEventChance: "Вероятность крупных событий",
    settingActionCards: "Количество карт действий", settingDifficulty: "Сложность",
    diffEasy: "Легко", diffNormal: "Нормально", diffHard: "Сложно",
    achSurvived10: "Пережить 10 раундов", achLastSurvivor: "Последний выживший",
    achNeverEliminated: "Ни разу не изгнан",
    statWinner: "Победитель", statMostUseful: "Самый полезный игрок",
    statMostVotes: "Больше всего голосов", statLongestSurvived: "Дольше всех прожил",
    logVote: "Голосовал за", logEliminated: "Изгнан", logEvent: "Событие", logAction: "Карта действия", cardLog: "Карта",
    appTitle: "Бункер — игра на выживание", gameMode: "Режим игры",
    scenarioPrevious: "Предыдущий сценарий", scenarioNext: "Следующий сценарий",
    decrease: "Уменьшить", increase: "Увеличить", removePlayer: "Удалить игрока",
    closeDialog: "Закрыть", closePlayerList: "Закрыть список игроков",
    playerNamePlaceholder: "Имя", playerNameAria: "Имя игрока {number}",
    timerLabel: "Время раунда", water: "Вода", filter: "Фильтр", actionBadge: "ДЕЙСТВИЕ",
    gameActive: "Игра идёт", noVotesCast: "Никто не получил голосов",
    playerEliminated: "{name} выбывает", aliveParticipants: "Живых участников: {count}",
    gameFinished: "Игра завершена", groupReachedSurface: "Группа вышла на поверхность",
    survivalByCompromise: "Выживание благодаря компромиссу",
    endForecast: "Прогноз на 18 месяцев: выжило {alive} из {total}.",
    monthLabel: "Месяц {month}", guest: "Гость", allCardsRevealed: "Все карты раскрыты",
    editorDelete: "Удалить", customAction: "Пользовательская карта",
    customScenario: "Пользовательский сценарий",
    saveSuccess: "Сохранено ✓", loadSuccess: "Загружено ✓",
    noSavedGame: "Нет сохранённой игры", statRound: "Раунд",
    statEliminatedCount: "Изгнано", statMonthsUntilExit: "До выхода",
    longestSurvived: "Дольше всех прожил",
    sendMessage: "Отправить сообщение", pauseTimerLabel: "Пауза таймера",
    chatPlaceholder: "Сообщение для обсуждения", editorInputPlaceholder: "Введите новый элемент",
    adminRoomTitle: "Комната К-14", logTitle: "События игры", achTitle: "Ваши достижения",
    editorTitle: "Редактировать контент", cardBack: "Оборот карты",
    observer: "НАБЛЮДАТЕЛЬ", genderAge: "Пол · возраст", profession: "Профессия",
    health: "Здоровье", baggage: "Багаж", waterMetric: "Вода", filterMetric: "Фильтр",
    radiationUnit: "мЗв", dayCount: "ДЕНЬ {day}", monthsCount: "{months} МЕСЯЦЕВ",
    monthsShort: "{months} мес.", turnLabel: "Ход игрока {name}", system: "Система",
    errorPrefix: "Ошибка: ", factHistorical: "ИСТОРИЧЕСКИЙ ФАКТ", factScientific: "НАУЧНЫЙ ФАКТ",
    factFunny: "ИНТЕРЕСНЫЙ ФАКТ", factSurvival: "ФАКТ О ВЫЖИВАНИИ",
    gameSavedAlert: "Игра сохранена", statsAlert: "Раунд: {round}\nЖивых: {alive}/{total}\nИзгнано: {eliminated}\nДо выхода: {months} месяцев",
    genderMale: "Мужчина", genderFemale: "Женщина", playerBioTitle: "{name}, {sex}, {age} лет", peopleAbbr: "чел."
  }
};

// Якщо ключа немає в обраній мові — береться українська (раніше показувався сам ключ)
function t(key) {
  return (T[lang] && T[lang][key]) || T.uk[key] || key;
}

function tFormat(key, values = {}) {
  return t(key).replace(/\{(\w+)\}/g, (match, name) => (
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match
  ));
}

function cardText(card, field) {
  const fieldIndex = { title: 0, subtitle: 1, impact: 2 }[field];
  const allTranslations = window.BUNKER_CARD_I18N || {};
  const cardCode = allTranslations[card.code]
    ? card.code
    : Object.keys(allTranslations).find((code) => card.code.startsWith(`${code}-`));
  const translations = allTranslations[cardCode]?.[lang];
  return (fieldIndex === undefined ? "" : translations?.[fieldIndex]) || card[field] || "";
}

function contentText(text) {
  const localeIndex = { de: 0, en: 1, ru: 2 }[lang];
  if (localeIndex === undefined) return text;
  const translations = window.BUNKER_CONTENT_I18N || {};
  if (translations[text]?.[localeIndex]) return translations[text][localeIndex];
  const separator = text.indexOf(": ");
  if (separator > 0) {
    const title = text.slice(0, separator);
    const detail = text.slice(separator + 2);
    if (translations[title]?.[localeIndex] && translations[detail]?.[localeIndex]) {
      return `${translations[title][localeIndex]}: ${translations[detail][localeIndex]}`;
    }
  }
  return text;
}

function playerCardValue(player, category, fallback) {
  const card = player.cards?.find((item) => item.category === category);
  return card ? cardText(card, "title") : fallback;
}

// Виправлено: раніше t("category" + "bio") шукало неіснуючий ключ "categorybio"
function catLabel(cat) {
  const key = cat === "iq" ? "categoryIQ" : "category" + cat.charAt(0).toUpperCase() + cat.slice(1);
  return t(key);
}

/* ==================== Achievements ==================== */
const ACHIEVEMENTS = [
  { id: "survived10", titleKey: "achSurvived10", desc: "Вижити 10 раундів", unlocked: false },
  { id: "lastSurvivor", titleKey: "achLastSurvivor", desc: "Останній виживший у грі", unlocked: false },
  { id: "neverEliminated", titleKey: "achNeverEliminated", desc: "Не вигнаний жодного разу", unlocked: false }
];

function setLang(l) {
  if (!T[l]) return;
  lang = l;
  localStorage.setItem("bunkerLang", l);
  document.documentElement.lang = l;
  document.documentElement.dataset.lang = l;
  applyLang();
  document.title = t("appTitle");
  renderScenarioCarousel();
  updateScenario(0);
  renderLog();
  renderPlayerNameList();
  updateProfileUI();
  renderAchievements();
  renderActionCards();
  if ($("#lobbyView")?.classList.contains("active")) {
    setText("#roomStatus", t("lobbyLocalOnly"));
    renderLobby();
  } else if ($("#gameView")?.classList.contains("active") && players.length) {
    setText("#roomStatus", t("gameActive"));
    renderGameScenario();
    setText("#airCapacity", `${Number($("#bunkerSize")?.value || 0)} ${t("peopleAbbr")}`);
    setPhase(phase, { keep: true });
  } else if ($("#voteView")?.classList.contains("active")) {
    setText("#phaseTitle", t("phaseTitle1"));
    renderVoteGrid();
  } else if ($("#endView")?.classList.contains("active")) {
    setText("#roomStatus", t("gameFinished"));
    renderEndSummary();
  }
  if ($("#modalBackdrop") && !$("#modalBackdrop").hidden) openPlayerModal(modalPlayerId);
  if ($("#fullscreenCardBackdrop") && !$("#fullscreenCardBackdrop").hidden) {
    const player = players.find((item) => String(item.id) === $("#fullscreenCardBackdrop").dataset.playerId);
    const card = player?.cards.find((item) => item.id === $("#fullscreenCardBackdrop").dataset.cardId);
    if (player && card) openFullscreenCard(card, player);
  }
  if (actionCardState) openActionCard(actionCardState.actionId);
}

function applyLang() {
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.getAttribute("data-i18n")); });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.getAttribute("data-i18n-html")); });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.getAttribute("data-i18n-title")); });
  document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => { el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria-label"))); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.getAttribute("data-i18n-placeholder")); });
  document.title = t("appTitle");
  const opt = $("#languageSelect");
  if (opt) opt.value = lang;
  if ($("#startSingleButton")) $("#startSingleButton").innerHTML = t("startSingle");
  if ($("#startRoomButton")) $("#startRoomButton").innerHTML = t($("#roomRow")?.hidden === false ? "openRoom" : "startRoom");
  if ($("#nextPhaseButton")) {
    const labels = [t("nextPhase0"), t("nextPhase1"), t("nextPhase2")];
    $("#nextPhaseButton").innerHTML = `${labels[phase] || labels[0]} <span aria-hidden="true">→</span>`;
  }
  if ($("#phaseTitle")) setText("#phaseTitle", t(["phaseTitle0", "phaseTitle1", "phaseTitle2"][phase] || "phaseTitle0"));
  if ($("#roundNumber")) setText("#roundNumber", t("roundLabel").replace("1", String(round)));
}

/* ==================== Game modes ==================== */
const GAME_MODES = {
  nuclear: {
    id: "nuclear", name: "Ядерна війна", icon: "☢", color: "#c84b31",
    bg: "linear-gradient(180deg, #1a1212 0%, #0d0a0a 100%)",
    scenarios: [
      { name: "Ядерна зима", description: "Радіаційний фон критично високий; температура −40°C; ізоляція 18 місяців." },
      { name: "Радіаційне зараження", description: "Ґрунт і вода заражені; бункер — єдиний притулок." },
      { name: "Електромагнітний імпульс", description: "Відмова системи життєзабезпечення через ЕМІ." }
    ],
    events: [
      "Радіаційний фон у бункері зріс на 12%.",
      "Фільтр очищення повітря потребує заміни.",
      "Запас їжі скоротився через пошкодження контейнерів.",
      "Герметизація шлюзу пошкоджена.",
      "Група вцілілих біля шлюзу просить пустити їх."
    ],
    accidents: [
      { title: "Пожежа в бункері", text: "Вогонь охопив технічний відсік. Потрібно гасити.", tone: "critical" },
      { title: "Розгерметизація", text: "Тиск у бункері падає. Потрібно загерметизувати пошкоджену зону.", tone: "critical" },
      { title: "Коротке замикання", text: "Електросистема вийшла з ладу. Потрібен ремонт проводки.", tone: "warning" },
      { title: "Витік води", text: "Водопровідну систему пошкоджено. Вода витікає.", tone: "warning" },
      { title: "Бунт мешканців", text: "Конфлікт між мешканцями бункера. Потрібно негайно втрутитися.", tone: "warning" },
      { title: "Зараження приміщення", text: "Біологічне зараження виявлено в одному з відсіків.", tone: "critical" }
    ]
  },
  zombie: {
    id: "zombie", name: "Зомбі-апокаліпсис", icon: "🦠", color: "#4e8d68",
    bg: "linear-gradient(180deg, #121a14 0%, #0a100a 100%)",
    scenarios: [
      { name: "Зомбі-вірус", description: "Вірус перетворює людей на зомбі; бункер — єдине безпечне місце." },
      { name: "Мертва зона", description: "Зовнішнє середовище повністю заражене; вихід неможливий." },
      { name: "Епідемія", description: "Швидке поширення інфекції; карантин у бункері." }
    ],
    events: [
      "Зомбі зафіксовано біля входу в бункер.",
      "Запас медикаментів скорочується.",
      "Система сповіщення потребує ремонту.",
      "Одні з дверей заклинило."
    ],
    accidents: [
      { title: "Прорив зомбі", text: "Зомбі прорвалися на один з рівнів бункера.", tone: "critical" },
      { title: "Зараження інфекцією", text: "Один із мешканців виявляє симптоми інфекції.", tone: "critical" }
    ]
  },
  climate: {
    id: "climate", name: "Кліматична катастрофа", icon: "🌍", color: "#b84a39",
    bg: "linear-gradient(180deg, #1a1a2e 0%, #0f0f1a 100%)",
    scenarios: [
      { name: "Новий льодовиковий період", description: "Температура падає до −60°C; вихід неможливий." },
      { name: "Повінь", description: "Критичне підвищення рівня моря; бункер підтоплює." },
      { name: "Шторм", description: "Масові пожежі та стихія; стійке задимлення." }
    ],
    events: [
      "Температура в бункері впала на 5 градусів.",
      "Запас пального для генератора скорочується.",
      "Система опалення пошкоджена."
    ],
    accidents: [
      { title: "Замерзання системи", text: "Труби замерзли; водопостачання перервано.", tone: "warning" },
      { title: "Пошкодження опалення", text: "Система опалення вийшла з ладу.", tone: "critical" }
    ]
  },
  ai: {
    id: "ai", name: "Бунт ШІ", icon: "🤖", color: "#2a5d8f",
    bg: "linear-gradient(180deg, #0f172a 0%, #0b0d14 100%)",
    scenarios: [
      { name: "Повстання ШІ", description: "ШІ перехопив контроль над бункером." },
      { name: "Цифрова пандемія", description: "Вірус поширився через мережу бункера." }
    ],
    events: [
      "Системи бункера працюють з перебоями.",
      "ШІ блокує доступ до одного з відсіків."
    ],
    accidents: [
      { title: "Збій системи", text: "ШІ відмовився керувати бункером.", tone: "critical" },
      { title: "Коротке замикання", text: "Електроніку пошкоджено коротким замиканням.", tone: "warning" }
    ]
  },
  alien: {
    id: "alien", name: "Вторгнення прибульців", icon: "👽", color: "#6a4c93",
    bg: "linear-gradient(180deg, #1a0b2e 0%, #0f051a 100%)",
    scenarios: [
      { name: "Контакт", description: "Прибульці прибули на Землю; бункер — притулок." },
      { name: "Захоплення", description: "Земля захоплена прибульцями." }
    ],
    events: [
      "Виявлено сигнал від прибульців.",
      "Аномальне зараження біля шлюзу."
    ],
    accidents: [
      { title: "Зараження приміщення", text: "Виявлено чужорідне біологічне зараження.", tone: "critical" },
      { title: "Пробій оболонки", text: "Оболонку бункера пошкоджено.", tone: "critical" }
    ]
  },
  bio: {
    id: "bio", name: "Біологічна катастрофа", icon: "🧪", color: "#4a904a",
    bg: "linear-gradient(180deg, #1a2e1a 0%, #0a1a0a 100%)",
    scenarios: [
      { name: "Вірусне зараження", description: "Смертельна хвороба поширилася по світу." },
      { name: "Мутація", description: "Біологічна мутація створює нові загрози." }
    ],
    events: [
      "Виявлено новий штам вірусу.",
      "Запас антибактеріальних засобів скорочується."
    ],
    accidents: [
      { title: "Витік вірусу", text: "Витік вірусу в одному з відсіків бункера.", tone: "critical" },
      { title: "Зараження системи", text: "Систему вентиляції заражено.", tone: "critical" }
    ]
  }
};

let currentModeId = "nuclear";
let currentEnvironment = null;

/* ==================== Content lists (очищені від сміття й дублікатів) ==================== */
const PROFESSIONS_100 = [
  "Фельдшер", "Інженер-теплоенергетик", "Агроном", "Електрик", "Логіст", "Хімік", "Програміст", "Вчитель", "Водій", "Кухар",
  "Пілот", "Поліцейський", "Пожежний", "Будівельник", "Сантехнік", "Художник", "Письменник", "Музикант", "Фотограф", "Кур'єр",
  "Менеджер", "Бухгалтер", "Аналітик", "Юрист", "Суддя", "Терапевт", "Хірург", "Стоматолог", "Аптекар", "Ветеринар",
  "Викладач", "Дослідник", "Астроном", "Біолог", "Геолог", "Метеоролог", "Еколог", "Мікробіолог", "Генетик", "Імунолог",
  "Епідеміолог", "Психіатр", "Психолог", "Археолог", "Бібліотекар", "Архітектор", "Дизайнер", "Кравець", "Пекар", "Кондитер",
  "Зварювальник", "Механік", "Тракторист", "Авіамеханік", "Прораб", "Інспектор", "Економіст", "Фінансист", "Маркетолог", "Редактор",
  "Веб-розробник", "DevOps-інженер", "Системний адміністратор", "Мережевий інженер", "Фахівець з кібербезпеки", "Аналітик даних",
  "Складський працівник", "Охоронець", "Диспетчер", "Оператор колл-центру", "Мисливець", "Рибалка", "Лісник", "Слюсар", "Радист", "Кінолог"
];

const PHOBIAS_100 = [
  "Клаустрофобія", "Агорафобія", "Арахнофобія", "Акрофобія", "Гідрофобія", "Пірофобія", "Мізофобія", "Гемофобія", "Некрофобія", "Танатофобія",
  "Ксенофобія", "Бактеріофобія", "Вірусофобія", "Нікталофобія (страх темряви)", "Страх висоти", "Страх комах", "Страх собак", "Страх котів", "Страх змій", "Страх птахів",
  "Страх голок", "Страх операцій", "Страх лікарів", "Страх стоматологів", "Страх вибухів", "Страх вогню", "Страх води", "Страх бурі", "Страх землетрусу", "Страх літання",
  "Страх ліфтів", "Страх тунелів", "Страх натовпу", "Страх самотності", "Страх підземелля", "Страх печер", "Страх лісу", "Страх океану", "Страх старості", "Страх майбутнього"
];

const HOBBIES_100 = [
  "Читання", "Музика", "Спорт", "Малювання", "Кулінарія", "Технічне моделювання", "Садівництво", "Настільні ігри", "Фотографія", "Письменництво",
  "В'язання", "Вишивання", "Різьба по дереву", "Колекціонування", "Шахи", "Більярд", "Плавання", "Біг", "Йога", "Танці",
  "Гітара", "Фортепіано", "Скрипка", "Бокс", "Дзюдо", "Фехтування", "Стрільба з лука", "Туризм", "Рибальство", "Полювання",
  "Орієнтування на місцевості", "Перша допомога", "Виживання в дикій природі", "Акваріумістика", "Бджільництво", "Столярна справа", "Радіоаматорство", "Астрономія", "Геокешинг", "Скелелазіння"
];

const SECRETS_100 = [
  "Краде їжу", "Приховує хворобу", "Веде чорну бухгалтерію", "Має кримінальне минуле", "Має прихованих дітей", "Має таємну сім'ю",
  "Має великі борги", "Приховує цінні речі", "Знає про слабкість бункера", "Зрадив друга", "Таємно ненавидить когось із групи",
  "Фальшує документи", "Грає на ставках", "Шпигує за іншими", "Приховує справжню професію", "Зламав обладнання бункера",
  "Має таємні запаси їжі", "Приховує вік", "Втік від правосуддя", "Підробив диплом", "Таємно вживає ліки",
  "Шантажує когось у групі", "Має прихований зв'язок із зовнішнім світом", "Брехав про свою освіту", "Втратив сім'ю через власну помилку"
];

const MUTATIONS_100 = [
  "Немає", "Слабка мутація", "Середня мутація", "Висока мутація", "Критична мутація", "Блідна шкіра", "Темна шкіра", "Зелені очі", "Червоні очі", "Різнокольорові очі",
  "Додатковий палець", "Довгі пальці", "Висока зростом", "Низький зріст", "Відсутність волосся", "Гострі зуби", "Металевий імплант", "Кібернетична рука", "Кібернетичне око",
  "Стійкість до радіації", "Стійкість до вірусів", "Стійкість до отрут", "Мутація крові", "Нічний зір", "Підвищена чутливість до світла"
];

const TITLES_100 = [
  "Мешканець", "Виживець", "Агент", "Офіцер", "Капітан", "Майор", "Полковник", "Директор", "Керівник", "Новачок",
  "Ветеран", "Майстер", "Експерт", "Спеціаліст", "Легенда", "Самотній вовк", "Лідер групи", "Розвідник", "Стратег", "Мандрівник"
];

const INJURIES_100 = [
  "Немає", "Легка травма", "Середня травма", "Серйозна травма", "Критична травма", "Рана", "Опік", "Обмороження", "Забій", "Розтягнення",
  "Перелом", "Тріщина кістки", "Вивих", "Пошкодження зору", "Пошкодження слуху", "Травма голови", "Травма спини", "Травма коліна", "Травма плеча", "Травма кисті",
  "Інфікована рана", "Електричний опік", "Хімічний опік", "Радіаційний опік", "Перелом ребра"
];

/* ==================== Character traits ==================== */
const TRAITS = {
  age: Array.from({ length: 68 }, (_, i) => String(18 + i)), // 18–85
  sex: ["Чоловік", "Жінка"],
  character: ["Спокійний", "Агресивний", "Добрий", "Злий", "Зрадливий", "Чесний", "Лідер", "Відчайдушний"],
  criminal: ["Немає", "Крадіжка", "Шахрайство", "Наркоторгівля", "Вбивство", "Тяжкий злочин"],
  hobby: HOBBIES_100,
  addiction: ["Немає", "Нікотин", "Алкоголь", "Азартні ігри", "Кофеїн", "Цукор"],
  secret: SECRETS_100,
  reputation: ["Нейтральна", "Добра", "Погана", "Визнана", "Скандальна", "Невідома"],
  family: ["Неодружений", "Неодружена", "Одружений", "Заміжня", "Розлучений", "Розлучена", "Вдова", "Вдовець"],
  mutation: MUTATIONS_100,
  title: TITLES_100,
  injury: INJURIES_100,
  iq: [
    "65 · Складнощі в навчанні", "75 · Базова освіта", "85 · Практичне мислення", "95 · Середній інтелект",
    "105 · Аналітичний розум", "115 · Вище середнього", "125 · Обдарований", "135 · Дуже розумний",
    "145 · Рівень генія", "155 · Виняткових інтелект"
  ],
  stress: ["Низький", "Середній", "Високий", "Критичний"],
  morale: ["Високий", "Середній", "Низький", "Критичний"],
  leadership: ["Низький", "Середній", "Високий"],
  conflict: ["Низький", "Середній", "Високий", "Критичний"]
};

function randomItem(items) { return items[Math.floor(Math.random() * items.length)]; }
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function generateTrait(category) {
  const items = TRAITS[category];
  return items && items.length ? randomItem(items) : "Невідомо";
}

/* ==================== Dossier pools ==================== */
const bunkerEvents = [
  "Рівень фільтрації води впав до 40%. До заміни картриджа — чотири місяці.",
  "Геотермальний насос працює з перебоями: температура нестабільна.",
  "У спільній зоні вміст CO₂ піднявся до 1.4%; тренування доведеться скоротити.",
  "Гермодвері заклинило зовнішнім льодом. Тиск у шлюзі нестабільний.",
  "У зволожувачі виявлено цвіль — потрібна ізоляція джерела.",
  "Біля шлюзу зафіксовано велику групу вцілілих. Запит на гостинність."
];

const facts = {
  historical: [
    "Швейцарія має одну з найбільших мереж цивільних укриттів у світі.",
    "У часи Холодної війни багато країн будували цивільні укриття на випадок ядерної атаки.",
    "Перші масові бомбосховища з'явилися ще під час Другої світової війни."
  ],
  scientific: [
    "Людина може прожити без води близько 3 днів, а без їжі — кілька тижнів.",
    "Радіація вимірюється в зівертах (мілізівертах).",
    "Кисень становить близько 21% атмосферного повітря.",
    "Високий вміст CO₂ у закритому приміщенні спричиняє головний біль і втрату концентрації."
  ],
  funny: [
    "У бункерах завжди шукають найсмачніші консерви.",
    "Найкраща стратегія виживання — бути найближчим до виходу."
  ],
  survival: [
    "Орієнтовна норма води — близько 2 л на людину на день.",
    "Тривалий дефіцит калорій знижує працездатність.",
    "Тихий режим допомагає економити їжу."
  ]
};

const realisticProfiles = [
  { name: "Олена", sex: "Жінка", age: 46, health: "Гіпертонія II ступеня", cost: "Більше кисню та калорій; ліки від тиску на 3 місяці", profession: "Фельдшер швидкої допомоги", experience: "7 років у невідкладній допомозі", skill: "Зупинка кровотеч, крапельниці, пологи", limit: "Не проводить складні хірургічні втручання", psych: "Критична до хаосу, схильність до лідерства", baggage: "3 упаковки Амоксиклаву та турнікет", color: "#c5cda5" },
  { name: "Ірина", sex: "Жінка", age: 29, health: "Здорове тіло, легка алергія", cost: "Потребує гіпоалергенних засобів", profession: "Агроном-захисник рослин", experience: "9 років у тепличному господарстві", skill: "Гідропоніка, ґрунт, консервація насіння", limit: "Практично не знає ремонту техніки", psych: "Спокійна, адаптується до дефіциту", baggage: "Насіння картоплі, квасолі й зелені", color: "#d0bb9d" },
  { name: "Андрій", sex: "Чоловік", age: 51, health: "Хронічна астма середнього ступеня", cost: "Ризик загострення при пилу або застуді", profession: "Технік-слюсар", experience: "22 роки промислового обслуговування", skill: "Труби, гермодвері, пневмосистеми", limit: "Повільно працює в стані паніки", psych: "Надійний у рутині, не любить ризик", baggage: "Слюсарний набір і запасні клапани", color: "#bbc9c8" },
  { name: "Софія", sex: "Жінка", age: 24, health: "Рубець у легенях після туберкульозу", cost: "Чутлива до запиленого повітря", profession: "Фізіотерапевт", experience: "3 роки реабілітаційної роботи", skill: "Відновлення після травм, мобілізація пацієнтів", limit: "Немає досвіду внутрішньої медицини", psych: "Емоційна, підтримує слабших", baggage: "Еластичний бинт, компас, записник вправ", color: "#c7b99f" },
  { name: "Дмитро", sex: "Чоловік", age: 43, health: "Нікотинова залежність", cost: "Ломка та конфлікти в перші 3 тижні", profession: "Електромонтер", experience: "16 років на об'єктах зв'язку", skill: "Електропроводка, акумулятори, генератори", limit: "Не володіє мікроелектронною пайкою", psych: "Імпульсивний, потребує чіткої дисципліни", baggage: "Реле та запасні запобіжники", color: "#adb99d" },
  { name: "Марія", sex: "Жінка", age: 34, health: "Астигматизм −4.5 діоптрій", cost: "Потребує запасних окулярів", profession: "Фінансовий аналітик", experience: "11 років планування ресурсів", skill: "Облік пайків, графіки дефіциту, логістика", limit: "Практичного досвіду медицини немає", psych: "Авторитарна в кризі, погано приймає критику", baggage: "Зошит, калькулятор, радіоприймач", color: "#c9c0aa" },
  { name: "Олег", sex: "Чоловік", age: 47, health: "Діабет II типу в компенсованому стані", cost: "Контроль цукру й інсуліну", profession: "Кулінар-харчотехнолог", experience: "19 років у харчовому виробництві", skill: "Консервування, розподіл калорій, ферментація", limit: "Обмежена мобільність через ожиріння", psych: "Практичний, конфліктує через нестачу їжі", baggage: "Дріжджі та герметичний набір консервантів", color: "#b8c3d1" }
];

const dossierPools = {
  bio: [
    { title: "Жінка, 46 років", subtitle: "178 см · 76 кг · нормальний метаболізм", impact: "Стабільне фізичне навантаження, звична потреба в калоріях.", tone: "neutral", statusTag: "НЕЙТРАЛЬНО", code: "BIO-01" },
    { title: "Чоловік, 38 років", subtitle: "182 см · 84 кг · висока витривалість", impact: "Витримує довгі технічні зміни та фізичне навантаження.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "BIO-02" },
    { title: "Жінка, 29 років", subtitle: "168 см · 62 кг · помірна витривалість", impact: "Потребує регулярного харчування, добре переносить монотонну роботу.", tone: "neutral", statusTag: "НЕЙТРАЛЬНО", code: "BIO-03" },
    { title: "Чоловік, 51 рік", subtitle: "174 см · 79 кг · знижена витривалість", impact: "Тривалі навантаження потребують перерв та контролю пульсу.", tone: "warning", statusTag: "РИЗИК", code: "BIO-04" }
  ],
  health: [
    { title: "Гіпертонія II ступеня", subtitle: "Ліки від тиску · запас на 3 місяці", impact: "Потребує регулярних показників тиску; стрес може викликати загострення.", tone: "warning", statusTag: "ПОТРЕБУЄ РЕСУРСІВ", code: "MED-01" },
    { title: "Хронічна астма", subtitle: "Ризик загострення від пилу й рідких хімікатів", impact: "Потрібен чистий повітряний контур і резерв інгалятора.", tone: "warning", statusTag: "РИЗИК", code: "MED-02" },
    { title: "Діабет II типу", subtitle: "Інсулін · контроль цукру щодня", impact: "Без контролю температури ліків і регулярного харчування стан погіршується.", tone: "critical", statusTag: "РИЗИК", code: "MED-03" },
    { title: "Стабільний стан", subtitle: "Без хронічних захворювань", impact: "Не створює додаткових потреб у ліках або режимі лікування.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "MED-04" },
    { title: "Стара травма коліна", subtitle: "Обмежене тривале ходіння та підйом вантажів", impact: "Може уповільнити ремонтні роботи у вертикальних зонах бункера.", tone: "warning", statusTag: "РИЗИК", code: "MED-05" }
  ],
  profession: [
    { title: "Фельдшер швидкої", subtitle: "7 років стажу · невідкладна допомога", impact: "Зупиняє кровотечі, ставить крапельниці й приймає пологи.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PRO-01" },
    { title: "Інженер-теплоенергетик", subtitle: "14 років стажу · промислові системи", impact: "Обслуговує геотермальний контур, насоси та вентиляцію.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PRO-02" },
    { title: "Агроном-ґрунтознавець", subtitle: "9 років стажу · захищене ґрунтове господарство", impact: "Організує гідропоніку та раціональний урожай.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PRO-03" },
    { title: "Електрик-монтажник", subtitle: "16 років стажу · промислове живлення", impact: "Ремонт проводки, генератора й акумуляторів у межах низької напруги.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PRO-04" },
    { title: "Військовий логіст", subtitle: "11 років стажу · планування ресурсів", impact: "Розраховує запаси, черги постачання та евакуаційні маршрути.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PRO-05" },
    { title: "Хімік-лаборант", subtitle: "8 років стажу · контрольна лабораторія", impact: "Аналізує воду, ґрунт і небезпечні випари в обмеженому лабораторному циклі.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PRO-06" }
  ],
  psychology: [
    { title: "Стресостійкий", subtitle: "Спокійні рішення у кризі", impact: "Менше панікує та може координувати спільні ремонтні роботи.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PSY-01" },
    { title: "Клаустрофобія", subtitle: "Середній ступінь у замкненому просторі", impact: "У перші тижні можливі панічні атаки та конфлікти.", tone: "warning", statusTag: "РИЗИК", code: "PSY-02" },
    { title: "Авторитарний стиль", subtitle: "Чіткий контроль і низька поступливість", impact: "Працює у структурі наказів, але провокує розкол у колективі.", tone: "warning", statusTag: "РИЗИК", code: "PSY-03" },
    { title: "Висока емпатія", subtitle: "Підтримка потерпілих і пошук компромісів", impact: "Зменшує напругу, але може затягувати складні рішення.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "PSY-04" },
    { title: "Нікотинова залежність", subtitle: "Ломка в перші 2–3 тижні", impact: "Ризик дратівливості й зниження працездатності при нестачі стимуляторів.", tone: "warning", statusTag: "ПОТРЕБУЄ РЕСУРСІВ", code: "PSY-05" }
  ],
  skills: [
    { title: "Пайка електроніки", subtitle: "Мікросхеми · дрібні акумулятори", impact: "Відновлює датчики, рації та блоки живлення.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "SKL-01" },
    { title: "Консервування їжі", subtitle: "Солі, автоклави, герметичні тари", impact: "Подовжує придатність пайків і зменшує втрати.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "SKL-02" },
    { title: "Гідропонне вирощування", subtitle: "pH · поживні розчини · освітлення", impact: "Дозволяє підтримувати врожай у замкненій системі.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "SKL-03" },
    { title: "Орієнтування без GPS", subtitle: "Карта · компас · метеорологічні ознаки", impact: "Допомагає організувати польові маршрути після виходу.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "SKL-04" },
    { title: "Слюсарна справа", subtitle: "Труби · гермодвері · механічні вузли", impact: "Дає змогу ремонтувати шлюзи й трубопроводи.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "SKL-05" }
  ],
  baggage: [
    { title: "Мультиметр і викрутки", subtitle: "2 бокси дрібного інструменту", impact: "Необхідні для перевірки генератора й дрібного ремонту.", tone: "neutral", statusTag: "НЕЙТРАЛЬНО", code: "BAG-01" },
    { title: "Курс антибіотиків", subtitle: "Амоксиклав · 3 упаковки", impact: "Термінове лікування інфекцій; без рецептурного контролю — ризик.", tone: "warning", statusTag: "ПОТРЕБУЄ РЕСУРСІВ", code: "BAG-02" },
    { title: "Герметичне насіння", subtitle: "Картопля · квасоля · листові культури", impact: "Стартовий запас для гідропонного або ґрунтового врожаю.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "BAG-03" },
    { title: "Польова рація", subtitle: "2 комплекти · батареї", impact: "Підтримує зв'язок у бункері та під час коротких виходів.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "BAG-04" },
    { title: "Фільтри для води", subtitle: "Три картриджі зворотного осмосу", impact: "Подовжують роботу водної системи до заміни основного блоку.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "BAG-05" }
  ],
  phobia: [
    { title: "Клаустрофобія", subtitle: "Страх замкненого простору", impact: "Можливі панічні атаки в перші тижні ізоляції.", tone: "warning", statusTag: "РИЗИК", code: "PHB-01" },
    { title: "Агорафобія", subtitle: "Страх відкритих просторів", impact: "Тривога під час планування виходу на поверхню.", tone: "warning", statusTag: "РИЗИК", code: "PHB-02" },
    { title: "Нікотинофобія", subtitle: "Несприйняття куріння", impact: "Конфлікти з курцями в групі.", tone: "neutral", statusTag: "НЕЙТРАЛЬНО", code: "PHB-03" }
  ],
  feature: [
    { title: "Лідерство", subtitle: "Здатність організувати групу", impact: "Підвищує шанси на узгодження рішень.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "FEA-01" },
    { title: "Стресостійкість", subtitle: "Спокій у критичних ситуаціях", impact: "Менше панікує під тиском.", tone: "positive", statusTag: "ПЛЮС ДЛЯ СИСТЕМИ", code: "FEA-02" },
    { title: "Конфліктність", subtitle: "Схильність до сварок", impact: "Може підірвати моральний дух групи.", tone: "warning", statusTag: "РИЗИК", code: "FEA-03" }
  ]
};

/* ==================== State ==================== */
let scenarioIndex = 0;
let players = [];
let selectedIds = [];
let phase = 0;
let round = 1;
let timerId;
let secondsLeft = 120;
let currentEvent = bunkerEvents[0];
let currentPlayerIndex = 0;
let pendingCardId = null;
let endSummary = null;
let gameMode = "local_pass_and_play";
let votes = {};
let voteTurnIndex = 0;
let roomCode = "K14-X7";
let timerPaused = false;
let localPlayerNames = Array(8).fill("");
let bigEventActive = null;
let modalPlayerId = null;
let actionCardState = null;
let adminMode = false;
let lobbyPlayers = [];
let lobbyChatMessages = [];
let lobbyActivity = [];
let lobbyReadyTimers = [];
let lobbyToastTimer = null;
let lobbyIntroTimer = null;
let lobbyAlarmTimer = null;
let lobbyGuestSequence = 0;
// Оголошено ОДИН раз (раніше було 3 дублікати → SyntaxError)
let gameStats = { rounds: 0, events: 0, votes: 0, eliminations: 0 };
let gameSettings = { accidentChance: 0.35, eventChance: 0.35, actionCardCount: 6, difficulty: "normal" };

const ADMIN_EMAIL = "denyspetras@gmail.com"; // УВАГА: перевірка на клієнті — це лише UI, а не захист

/* ==================== Party log ==================== */
const partyLog = [];
const MAX_LOG = 200;
function addLog(type, text) {
  partyLog.unshift({ type, text, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
  if (partyLog.length > MAX_LOG) partyLog.pop();
}

/* ==================== Achievements UI ==================== */
function renderAchievements() {
  const grid = $("#achGrid");
  if (!grid) return;
  grid.innerHTML = ACHIEVEMENTS.map((a) => `
    <div class="ach-card ${a.unlocked ? "unlocked" : "locked"}">
      <div class="ach-icon">${a.unlocked ? "🏆" : "🔒"}</div>
      <div class="ach-info">
        <div class="ach-title">${esc(t(a.titleKey))}</div>
        <div class="ach-desc">${esc(a.desc)}</div>
      </div>
    </div>
  `).join("");
}

function unlockAch(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a && !a.unlocked) {
    a.unlocked = true;
    playSound("win");
  }
}

function checkAchievements() {
  const alive = players.filter((p) => !p.eliminated).length;
  if (round >= 10) unlockAch("survived10");
  if (players.length && alive === 1 && round > 1) unlockAch("lastSurvivor");
  if (players.length && gameStats.eliminations === 0 && round > 3) unlockAch("neverEliminated");
  renderAchievements();
}

function renderLog() {
  const list = $("#logList");
  if (!list) return;
  list.innerHTML = partyLog.map((e) => `
    <div class="log-entry">
      <span class="log-time">${esc(e.time)}</span>
      <span class="log-type">${esc(e.type)}</span>
      <span class="log-text">${esc(contentText(e.text))}</span>
    </div>
  `).join("");
}

/* ==================== Action cards ==================== */
const ACTION_CARDS = [
  { id: "reveal", titleKey: "actionReveal", descKey: "actionDescReveal", color: "#5c768d", needsTarget: true },
  { id: "swap", titleKey: "actionSwap", descKey: "actionDescSwap", color: "#c98a2e", needsTarget: true },
  { id: "steal", titleKey: "actionSteal", descKey: "actionDescSteal", color: "#4e8d68", needsTarget: true },
  { id: "hide", titleKey: "actionHide", descKey: "actionDescHide", color: "#c84b31", needsTarget: false },
  { id: "replace", titleKey: "actionReplace", descKey: "actionDescReplace", color: "#6a4c93", needsTarget: false },
  { id: "block", titleKey: "actionBlock", descKey: "actionDescBlock", color: "#b84a39", needsTarget: true }
];
const acTitle = (ac) => (ac.titleKey ? t(ac.titleKey) : ac.title);
const acDescription = (ac) => (ac.descKey ? t(ac.descKey) : ac.desc);

function renderActionCards() {
  const grid = $("#actionCardGrid");
  if (!grid) return;
  grid.innerHTML = ACTION_CARDS.map((ac) => `
    <button class="action-card" data-action="${esc(ac.id)}" type="button">
      <div class="action-card-header"><span style="font-size:10px">${esc(acTitle(ac))}</span></div>
      <div class="action-card-body">
        <p style="font-size:9px;color:var(--muted);margin:0 0 8px">${esc(acDescription(ac))}</p>
        <span style="font-size:8px;letter-spacing:.08em;text-transform:uppercase;color:${ac.color}">${esc(t("actionBadge"))}</span>
      </div>
    </button>
  `).join("");
  grid.querySelectorAll(".action-card").forEach((el) => {
    el.addEventListener("click", () => { playSound("click"); openActionCard(el.dataset.action); });
  });
}

function openActionCard(actionId) {
  const ac = ACTION_CARDS.find((a) => a.id === actionId);
  const actor = players[currentPlayerIndex];
  if (!ac || !actor) { playSound("error"); return; }
  if (actor.actionCards && !actor.actionCards.includes(actionId)) { playSound("error"); return; }
  actionCardState = { actionId };
  setText("#actionCardTitle", acTitle(ac));
  setText("#actionCardDesc", acDescription(ac));
  const targets = players.filter((p) => !p.eliminated && p.id !== currentPlayerIndex);
  const box = $("#actionCardTargets");
  if (box) {
    box.innerHTML = ac.needsTarget ? targets.map((p) => `
      <label class="target-label" style="display:flex;align-items:center;gap:8px;margin:6px 0;padding:6px;border:1px solid var(--line);border-radius:8px;cursor:pointer">
        <input type="radio" name="actionTarget" value="${p.id}" style="accent-color:${esc(p.color)}" />
        <div class="avatar" style="--avatar:${esc(p.color)};width:36px;height:36px;font-size:24px">${esc(p.name.charAt(0))}</div>
        <span>${esc(p.name)}</span>
      </label>
    `).join("") : "";
  }
  if ($("#actionCardBackdrop")) $("#actionCardBackdrop").hidden = false;
}

function closeActionCard() {
  if ($("#actionCardBackdrop")) $("#actionCardBackdrop").hidden = true;
  actionCardState = null;
}

function applyActionCard() {
  if (!actionCardState) return;
  const ac = ACTION_CARDS.find((a) => a.id === actionCardState.actionId);
  const targetInput = document.querySelector('input[name="actionTarget"]:checked');
  const targetId = targetInput ? Number(targetInput.value) : null;
  const actor = players[currentPlayerIndex];
  const target = targetId !== null ? players[targetId] : null;
  if (!ac || !actor || (ac.needsTarget && !target)) { playSound("error"); return; }

  const actionId = ac.id;
  let done = true;
  if (actionId === "reveal") {
    const hidden = target.cards.find((c) => !c.isRevealed);
    if (hidden) { hidden.isRevealed = true; playSound("card"); } else done = false;
  } else if (actionId === "swap") {
    // Виправлено: у гравця поле "psych", а не "psychology"
    const key = randomItem(["profession", "health", "baggage", "psych"]);
    [actor[key], target[key]] = [target[key], actor[key]];
    playSound("click");
  } else if (actionId === "steal") {
    const skills = target.cards.filter((c) => c.category === "skills");
    if (skills.length) {
      const stolen = randomItem(skills);
      actor.cards.push({ ...stolen, id: `stolen-${stolen.code}-${actor.id}-${Date.now()}`, isRevealed: false });
      playSound("click");
    } else done = false;
  } else if (actionId === "hide") {
    actor._hidden = true; playSound("click");
  } else if (actionId === "replace") {
    actor.profession = randomItem(PROFESSIONS_100); playSound("click");
  } else if (actionId === "block") {
    target._blocked = true; playSound("click");
  }
  if (!done) { playSound("error"); return; }
  if (actor.actionCards) actor.actionCards = actor.actionCards.filter((id) => id !== actionId);
  addLog(t("logAction"), `${actor.name}: ${acTitle(ac)}${target ? " → " + target.name : ""}`);
  closeActionCard();
  destroyAllBunkerCards();
  renderPlayers();
  saveGameState();
}

/* ==================== Content editor ==================== */
function getEditorSource(type) {
  switch (type) {
    case "profession": return PROFESSIONS_100;
    case "phobia": return PHOBIAS_100;
    case "hobby": return HOBBIES_100;
    case "secret": return SECRETS_100;
    case "mutation": return MUTATIONS_100;
    case "title": return TITLES_100;
    case "injury": return INJURIES_100;
    case "action": return ACTION_CARDS;
    case "catastrophe": return GAME_MODES[currentModeId].scenarios;
    default: return null;
  }
}

function renderEditorList() {
  const list = $("#editorList");
  const typeEl = $("#editorType");
  if (!list || !typeEl) return;
  const source = getEditorSource(typeEl.value) || [];
  list.innerHTML = source.map((item, i) => {
    const label = typeof item === "string" ? item : (item.titleKey ? t(item.titleKey) : (item.title || item.name));
    return `
      <div style="display:flex;justify-content:space-between;gap:8px;padding:6px;border:1px solid var(--line);border-radius:8px;margin:4px 0;align-items:center">
        <span>${i + 1}. ${esc(label)}</span>
        <button class="secondary-button" style="padding:4px 8px;font-size:10px" onclick="removeEditorItem(${i})">${esc(t("editorDelete"))}</button>
      </div>`;
  }).join("");
}

window.removeEditorItem = (i) => {
  const source = getEditorSource($("#editorType")?.value);
  if (source) source.splice(i, 1);
  renderEditorList();
};

/* ==================== Admin / stats ==================== */
function computeEndStats() {
  const alive = players.filter((p) => !p.eliminated);
  const votesCount = {};
  Object.values(votes).forEach((v) => { votesCount[v] = (votesCount[v] || 0) + 1; });
  const mostVoted = Object.entries(votesCount).sort((a, b) => b[1] - a[1])[0];
  const longestSurvived = players.reduce((best, p) => ((p.roundSurvived || 0) > (best?.roundSurvived || 0) ? p : best), players[0]);
  return {
    winner: alive[0] || null,
    mostUseful: alive[0] || null,
    mostVoted: mostVoted ? players[Number(mostVoted[0])] : null,
    longestSurvived
  };
}

function switchView(id) {
  try {
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
    const target = document.getElementById(id);
    if (target) target.classList.add("active");
    else console.error("View not found:", id);
  } catch (e) {
    console.error("switchView error:", e);
  }
}

/* ==================== Setup ==================== */
function updateScenario(direction) {
  const modeScenarios = GAME_MODES[currentModeId].scenarios;
  scenarioIndex = (scenarioIndex + direction + modeScenarios.length) % modeScenarios.length;
  setText("#scenarioName", contentText(modeScenarios[scenarioIndex].name));
  setText("#scenarioDescription", contentText(modeScenarios[scenarioIndex].description));
}

function renderGameScenario() {
  const modeCfg = GAME_MODES[currentModeId];
  setText("#gameScenario", `${contentText(modeCfg.name)} · ${contentText(modeCfg.scenarios[scenarioIndex]?.name || "")} · ${t("specObject")} К-14`);
}

function renderScenarioCarousel() {
  const modeCfg = GAME_MODES[currentModeId];
  const track = $("#carouselTrack");
  if (!track) return;
  track.innerHTML = modeCfg.scenarios.map((s, i) => `
    <div class="scenario-card ${i === scenarioIndex ? "active" : ""}" data-index="${i}">
      <div class="scenario-card-header"><strong>${esc(contentText(s.name))}</strong></div>
      <p class="scenario-card-desc">${esc(contentText(s.description))}</p>
      <div class="scenario-card-meta"><span>${i + 1}/${modeCfg.scenarios.length}</span></div>
    </div>
  `).join("");
  track.querySelectorAll(".scenario-card").forEach((card) => {
    card.addEventListener("click", () => {
      scenarioIndex = Number(card.dataset.index);
      renderScenarioCarousel();
      updateScenario(0);
    });
  });
  const active = track.querySelector(".scenario-card.active");
  if (active) active.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
}

function generatePlayers(count) {
  const usedAcrossParty = new Set();
  return Array.from({ length: count }, (_, index) => {
    const cards = Object.keys(dossierPools).map((category) => {
      const candidates = shuffle(dossierPools[category]).filter((item) => !usedAcrossParty.has(`${category}:${item.code}`));
      let source = candidates[0] || shuffle(dossierPools[category])[0];
      if (!candidates.length) {
        source = { ...source, code: `${source.code}-${String(index + 1).padStart(2, "0")}` };
      }
      usedAcrossParty.add(`${category}:${source.code}`);
      return {
        id: `${category}-${source.code}-${index + 1}`,
        category,
        categoryLabel: catLabel(category),
        code: source.code,
        title: source.title,
        subtitle: source.subtitle,
        impact: source.impact,
        statusTag: source.statusTag,
        tone: source.tone,
        isRevealed: false
      };
    });

    const profile = realisticProfiles[index % realisticProfiles.length];
    const traits = {};
    for (const key of Object.keys(TRAITS)) traits[key] = generateTrait(key);
    // Вік і стать узгоджені з профілем (раніше в списку й у модалці були різні значення)
    traits.age = String(profile.age);
    traits.sex = profile.sex;

    return {
      ...profile,
      id: index,
      eliminated: false,
      roundSurvived: 0,
      cards,
      traits,
      photo: localStorage.getItem(`bunkerAvatar_${index}`) || null,
      actionCards: ACTION_CARDS.map((a) => a.id)
    };
  });
}

function validateSetup(count, capacity) {
  return count < capacity + 3 || count > 50 || capacity < 2 || capacity > 8 ? t("errTooFewPlayers") : null;
}

function startGame(event) {
  try {
    if (event && event.preventDefault) event.preventDefault();
    playSound("click");
    const count = Number($("#playerCount").value);
    const capacity = Number($("#bunkerSize").value);
    const err = validateSetup(count, capacity);
    if (err) {
      setText("#setupError", err);
      playSound("error");
      return;
    }
    setText("#setupError", "");
    players = generatePlayers(count);
    // Імена беруться з масиву за індексом (раніше filter(Boolean) зсував імена)
    const inputs = [...document.querySelectorAll("#playerNameList .player-name-input")];
    players.forEach((player, index) => {
      const name = (inputs[index]?.value || localPlayerNames[index] || "").trim();
      if (name) {
        player.name = name;
        const namedSex = sexForName(name);
        if (namedSex) {
          player.sex = namedSex;
          player.traits.sex = namedSex;
        }
      }
    });
    selectedIds = [];
    phase = 0;
    round = 1;
    secondsLeft = 120;
    currentEvent = bunkerEvents[0];
    currentEnvironment = null;
    currentPlayerIndex = 0;
    pendingCardId = null;
    votes = {};
    voteTurnIndex = 0;
    bigEventActive = null;
    timerPaused = false;
    setText("#pauseTimerButton", "Ⅱ");
    gameStats = { rounds: 0, events: 0, votes: 0, eliminations: 0 };
    partyLog.length = 0;

    setText("#bunkerObject", "К-14");
    setText("#bunkerFood", $("#tuneFood")?.value ?? "");
    setText("#bunkerWater", $("#tuneWater")?.value ?? "");
    setText("#bunkerOxygen", $("#tuneOxygen")?.value ?? "");
    setText("#bunkerPower", ($("#tunePower")?.value ?? "") + "%");
    setText("#capacityCount", capacity);
    renderGameScenario();
    setText("#survivorCount", "0");
    setText("#airCapacity", `${capacity} ${t("peopleAbbr")}`);
    setText("#roomStatus", t("gameActive"));
    roomCode = ($("#roomCode")?.value || "").trim().toUpperCase() || "K14-X7";
    setText("#chatRoomCode", roomCode);
    if ($("#chatPanel")) $("#chatPanel").hidden = gameMode !== "online";
    if ($("#chatMessages")) $("#chatMessages").innerHTML = "";
    if (gameMode === "online") addChatMessage(t("system"), `${t("lobbyRoomTitle")} ${roomCode}: ${t("gameActive")}.`);

    switchView("gameView");
    setPhase(0);
    startTimer();
    startBunkerAmbient();
    showTransferScreen();
    saveGameState();
  } catch (e) {
    console.error("startGame error:", e);
    alert("Помилка запуску гри: " + e.message);
  }
}

function startTimer() {
  clearInterval(timerId);
  updateTimer();
  timerId = setInterval(() => {
    if (timerPaused) return;
    secondsLeft = Math.max(0, secondsLeft - 1);
    updateTimer();
    if (secondsLeft === 0) {
      clearInterval(timerId);
      // Обговорення закінчилось → переходимо до голосування й запускаємо таймер знову.
      // Голосування саме собою фазу не завершує — це робить ведучий (раніше фаза "Результат" відкривалась без вигнання).
      if (phase === 0) {
        secondsLeft = 60;
        setPhase(1);
        startTimer();
      }
    }
  }, 1000);
}

function updateTimer() {
  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  setText("#timer", `${minutes}:${seconds}`);
  $("#timer")?.classList.toggle("warning", secondsLeft < 30);
}

function firstAliveIndex() {
  const i = players.findIndex((p) => !p.eliminated);
  return i === -1 ? 0 : i;
}

function setPhase(nextPhase, opts = {}) {
  phase = nextPhase;
  // Голоси й вибір живуть тільки у фазі голосування: новий раунд, початок
  // голосування та результат починаються з чистого лічильника «Stimmen».
  if (!opts.keep) {
    votes = {};
    selectedIds = [];
    voteTurnIndex = 0;
  }
  if (phase === 0 && !opts.keep) {
    currentPlayerIndex = firstAliveIndex();
    pendingCardId = null;
    // Подія раунду кидається один раз на раунд (раніше — при кожній зміні фази, і з жорстко заданими 0.35)
    const modeCfg = GAME_MODES[currentModeId];
    currentEvent = Math.random() < (gameSettings.eventChance ?? 0.35)
      ? randomItem(modeCfg.events)
      : randomItem(bunkerEvents);
    gameStats.events++; // подія раунду теж рахується (раніше рахувались тільки аварії → «Ereignisse 0»)
    currentEnvironment = rollEnvironment();
    bigEventActive = Math.random() < gameSettings.accidentChance ? randomItem(modeCfg.accidents) : null;
    if (bigEventActive) {
      gameStats.events++;
      addLog(t("logEvent"), `${bigEventActive.title}: ${bigEventActive.text}`);
      playSound(bigEventActive.tone === "critical" ? "alarm" : "accident");
    }
    players.forEach((p) => { delete p._hidden; delete p._blocked; });
  }
  document.querySelectorAll(".phase").forEach((item, index) => item.classList.toggle("active", index === phase));
  const titles = [t("phaseTitle0"), t("phaseTitle1"), t("phaseTitle2")];
  const buttonLabels = [t("nextPhase0"), t("nextPhase1"), t("nextPhase2")];
  if ($("#turnPanel")) $("#turnPanel").hidden = phase !== 0;
  setText("#phaseTitle", titles[phase]);
  if ($("#nextPhaseButton")) $("#nextPhaseButton").innerHTML = `${buttonLabels[phase]} <span aria-hidden="true">→</span>`;
  setText("#roundNumber", t("roundLabel").replace("1", String(round)));
  updateEnvPanel();
  gameStats.rounds = round;
  if ($("#situationMetrics")) {
    $("#situationMetrics").innerHTML = `
      <article><span>${esc(t("systemDiag"))}</span><strong>${esc(contentText(currentEvent))}</strong></article>
      <article><span>CO₂</span><strong>${currentEnvironment.co2}%</strong></article>
      <article><span>${esc(t("waterMetric"))}</span><strong>${currentEnvironment.water}%</strong></article>
      <article><span>${esc(t("filterMetric"))}</span><strong>${currentEnvironment.filter}%</strong></article>
      ${bigEventActive ? `<article style="color:#c98a2e"><span>${esc(contentText(bigEventActive.title))}</span><strong>${esc(contentText(bigEventActive.text))}</strong></article>` : ""}
    `;
  }
  renderPlayers();
  checkAchievements();
  saveGameState();
}

function showTransferScreen() {
  const player = players[currentPlayerIndex];
  if (!player) return;
  setText("#transferAvatar", player.avatar || player.name[0] || "?");
  setText("#transferTitle", tFormat("turnLabel", { name: player.name }));
  setText("#transferText", t("transferText"));
  if ($("#transferBackdrop")) $("#transferBackdrop").hidden = false;
}

function setLevel(el, value, warnAt, critAt, reverse = false) {
  if (!el) return;
  el.className = "env-val";
  const v = reverse ? -value : value;
  if (v > critAt) el.classList.add("env-critical");
  else if (v > warnAt) el.classList.add("env-warning");
}

function rollEnvironment() {
  const profiles = {
    nuclear: { radiation: 14, radiationStep: 4, temperature: -35, temperatureStep: -2, bio: 18, bioStep: 4 },
    zombie: { radiation: 0.4, radiationStep: 0.2, temperature: 16, temperatureStep: -1, bio: 35, bioStep: 7 },
    climate: { radiation: 0.2, radiationStep: 0.1, temperature: -8, temperatureStep: -4, bio: 12, bioStep: 5 },
    ai: { radiation: 0.1, radiationStep: 0.1, temperature: 18, temperatureStep: -1, bio: 8, bioStep: 7 },
    alien: { radiation: 3, radiationStep: 2, temperature: 12, temperatureStep: -2, bio: 24, bioStep: 8 },
    bio: { radiation: 0.1, radiationStep: 0.1, temperature: 18, temperatureStep: -1, bio: 42, bioStep: 8 }
  };
  const profile = profiles[currentModeId] || profiles.nuclear;
  const vary = (range) => Math.round(Math.random() * range);
  return {
    radiation: Math.max(0.1, profile.radiation + (round - 1) * profile.radiationStep + vary(3)),
    temperature: profile.temperature + (round - 1) * profile.temperatureStep + vary(3) - 1,
    air: Math.max(18, 100 - round * 7 - vary(8)),
    bio: Math.min(99, profile.bio + (round - 1) * profile.bioStep + vary(8)),
    co2: (0.7 + round * 0.08 + Math.random() * 0.15).toFixed(1),
    water: Math.max(18, 94 - round * 4 - vary(5)),
    filter: Math.max(12, 88 - round * 5 - vary(7))
  };
}

// Єдине джерело правди для лічильників: усе рахується зі стану гравців,
// а не з окремих змінних, які розходились між собою.
function updateGameCounters() {
  const alive = players.filter((p) => !p.eliminated).length;
  const eliminated = players.length - alive;
  gameStats.eliminations = eliminated;
  setText("#envAlive", `${alive} / ${players.length}`);
  setText("#statAliveCount", alive);
  setText("#survivorCount", alive);
  setText("#statEliminatedCount", eliminated);
  setText("#statVotedCount", phase === 1 ? Object.keys(votes).length : 0);
}

function updateEnvPanel() {
  if (!currentEnvironment) currentEnvironment = rollEnvironment();
  const { radiation: rad, temperature: temp, air, bio } = currentEnvironment;
  const months = Math.max(1, 18 - Math.floor(round / 2));
  setText("#envRadiation", `${Number(rad.toFixed(1))} ${t("radiationUnit")}`);
  setText("#envTemperature", `${temp}°C`);
  setText("#envAir", `${air}%`);
  setText("#envBio", `${bio}%`);
  setText("#envDay", tFormat("dayCount", { day: 14 + round }));
  const h = String(Math.floor((round * 7) % 24)).padStart(2, "0");
  const m = String(Math.floor((round * 23) % 60)).padStart(2, "0");
  const s = String(Math.floor((round * 17) % 60)).padStart(2, "0");
  setText("#envTime", `${h}:${m}:${s}`);
  setText("#envForecast", tFormat("monthsCount", { months }));
  setText("#statForecast", tFormat("monthsShort", { months }));
  updateGameCounters();
  setLevel($("#envBio"), bio, 35, 65);
  setLevel($("#envTemperature"), Math.abs(temp - 18), 25, 35);
  setLevel($("#envRadiation"), rad, 18, 25);
}

/* ==================== Cards ==================== */
function replaceGridMarkup(grid, markup) {
  const horizontalScroll = grid.scrollLeft;
  const verticalScroll = grid.scrollTop;
  grid.innerHTML = markup;
  grid.scrollLeft = horizontalScroll;
  grid.scrollTop = verticalScroll;
}

function renderTurnReveal() {
  const player = players[currentPlayerIndex];
  if (!player) return;
  if ($("#turnPanel")) $("#turnPanel").hidden = false;
  setText("#currentPlayerName", `${player.name} · №${String(currentPlayerIndex + 1).padStart(2, "0")}`);
  if ($("#turnProgress")) {
    $("#turnProgress").innerHTML = players.map((item, index) => `
      <span class="${index === currentPlayerIndex ? "active" : ""} ${item.cards.every((card) => card.isRevealed) ? "complete" : ""}">${index + 1}</span>
    `).join("");
  }

  replaceGridMarkup($("#playerGrid"), player.cards.map((card) => {
    const closed = !card.isRevealed;
    return `
      <button class="reveal-card tone-${esc(card.tone)} ${closed ? "closed" : "revealed"} ${pendingCardId === card.id ? "selected" : ""}"
        type="button" data-card-id="${esc(card.id)}">
        <header>
          <span style="font-size:10px;letter-spacing:.06em">${esc(catLabel(card.category))}</span>
          <strong style="font-size:9px">${closed ? esc(card.code) : esc(card.code) + " · " + esc(t("revealed"))}</strong>
        </header>
        <div class="reveal-card-content">
          ${closed ? `
            <canvas class="card-back-canvas" data-card-id="${esc(card.id)}" data-label="${encodeURIComponent(catLabel(card.category))}" title="${esc(t("cardBack"))}"></canvas>
          ` : `
            <h3>${esc(cardText(card, "title"))}</h3>
            ${cardText(card, "subtitle") ? `<small>${esc(cardText(card, "subtitle"))}</small>` : ""}
          `}
        </div>
      </button>
    `;
  }).join(""));

  document.querySelectorAll(".card-back-canvas").forEach((canvas) => {
    const cardData = player.cards.find((c) => c.id === canvas.dataset.cardId);
    createBunkerCard(canvas, {
      label: decodeURIComponent(canvas.dataset.label),
      subLabel: "",
      value: "", // не показуємо значення на закритій картці (інакше розкриття втрачає сенс)
      tone: cardData ? cardData.tone : "neutral"
    });
  });

  document.querySelectorAll(".reveal-card.closed:not([disabled])").forEach((el) => {
    el.addEventListener("click", () => {
      pendingCardId = el.dataset.cardId;
      revealPendingCard();
    });
  });
  document.querySelectorAll(".reveal-card.revealed").forEach((el) => {
    el.addEventListener("click", () => {
      const card = player.cards.find((item) => item.id === el.dataset.cardId);
      if (card) openFullscreenCard(card, player);
    });
  });
}

function sexForName(name) {
  const firstName = String(name || "").normalize("NFC").trim().toLocaleLowerCase().split(/\s+/)[0];
  return NAME_GENDER_BY_FIRST_NAME.get(firstName) || null;
}

const NAME_GENDER_BY_FIRST_NAME = new Map([
  ["олена", "Жінка"], ["olena", "Жінка"], ["elena", "Жінка"], ["лена", "Жінка"],
  ["ірина", "Жінка"], ["ирина", "Жінка"], ["iryna", "Жінка"], ["irina", "Жінка"],
  ["софія", "Жінка"], ["sofia", "Жінка"], ["sophia", "Жінка"],
  ["марія", "Жінка"], ["maria", "Жінка"], ["mariya", "Жінка"], ["mariia", "Жінка"],
  ["андрій", "Чоловік"], ["андрей", "Чоловік"], ["andriy", "Чоловік"], ["andrei", "Чоловік"], ["andrey", "Чоловік"],
  ["максим", "Чоловік"], ["maksym", "Чоловік"], ["maxim", "Чоловік"],
  ["дмитро", "Чоловік"], ["dmytro", "Чоловік"], ["dmitry", "Чоловік"],
  ["олег", "Чоловік"], ["oleh", "Чоловік"], ["oleg", "Чоловік"]
]);

function genderAvatarPath(value) {
  const sex = String(value || "").toLocaleLowerCase();
  if (/(жінка|woman|women|female|frau)/.test(sex)) return "images/avatar_woman.svg";
  if (/(чоловік|man|male|mann)/.test(sex)) return "images/avatar_man.svg";
  return null;
}

function identityCardRevealed(player) {
  return Boolean(player && !player._hidden && player.cards?.some((card) => card.category === "bio" && card.isRevealed));
}

function openFullscreenCard(card, player) {
  const el = $("#fullscreenCardContent");
  if (!el) return;
  const displayedSex = sexForName(player.name) || player.sex;
  const avatarPhoto = identityCardRevealed(player) ? (player.photo || genderAvatarPath(displayedSex)) : null;
  const backdrop = $("#fullscreenCardBackdrop");
  if (backdrop) {
    backdrop.dataset.playerId = String(player.id);
    backdrop.dataset.cardId = card.id;
  }
  el.innerHTML = `
    <div class="fullscreen-card-wrapper">
      <div class="fullscreen-card-art">
        <div class="fullscreen-portrait-panel tone-${esc(card.tone)}">
          <span class="fullscreen-portrait-category">${esc(catLabel(card.category))}</span>
          ${avatarPhoto
            ? `<img src="${esc(avatarPhoto)}" alt="" />`
            : `<div class="fullscreen-portrait-fallback">${esc(player.name.charAt(0))}</div>`}
          <span class="fullscreen-portrait-code">${esc(card.code)}</span>
        </div>
      </div>
      <div class="fullscreen-card-details">
        <span class="fullscreen-player-name">${esc(player.name)}</span>
        <span class="fullscreen-card-category">${esc(catLabel(card.category))}</span>
        <h2 id="fullscreenTitle">${card.isRevealed ? esc(cardText(card, "title")) : esc(t("hidden"))}</h2>
        ${card.isRevealed && cardText(card, "subtitle") ? `<small>${esc(cardText(card, "subtitle"))}</small>` : ""}
        <p>${card.isRevealed ? esc(cardText(card, "impact")) : esc(t("cardHiddenHint"))}</p>
      </div>
    </div>
  `;
  const toggleButton = $("#fullscreenToggleButton");
  if (toggleButton) toggleButton.textContent = t(card.isRevealed ? "toggleClose" : "toggleOpen");
  setText("#fullscreenFooter", `${card.code} · ${player.name}`);
  if (backdrop) backdrop.hidden = false;
}

function closeFullscreenCard() {
  if ($("#fullscreenCardBackdrop")) $("#fullscreenCardBackdrop").hidden = true;
}

function revealPendingCard() {
  if (!pendingCardId) return;
  const player = players[currentPlayerIndex];
  const card = player?.cards.find((item) => item.id === pendingCardId);
  if (!card || card.isRevealed) return;

  card.isRevealed = true;
  addLog(t("cardLog"), `${player.name}: ${catLabel(card.category)} — ${cardText(card, "title")}`);
  pendingCardId = null;
  playSound("card");
  destroyAllBunkerCards();
  renderTurnReveal();
  setTimeout(() => {
    document.querySelector(`.reveal-card[data-card-id="${card.id}"]`)?.classList.add("revealing");
    openFullscreenCard(card, player);
  }, 50);
  saveGameState();
}

function playerCardHtml(player, index, { vote = false } = {}) {
  const eliminated = player.eliminated;
  const result = phase === 2; // результат зафіксовано — плитки не клікабельні
  const selected = !eliminated && !result && selectedIds.includes(player.id);
  const hide = player._hidden;
  const mark = eliminated ? "✕" : result ? "✓" : vote ? (selected ? "✓" : "○") : (selected ? "×" : "+");
  const num = eliminated ? t("observer") : `№${String(index + 1).padStart(2, "0")}`;
  const val = (category, value) => {
    if (hide) return "???";
    return player.cards?.some((card) => card.category === category && card.isRevealed)
      ? esc(playerCardValue(player, category, value))
      : '<span class="card-hidden-value">---</span>';
  };
  const avatarPhoto = identityCardRevealed(player)
    ? (player.photo || genderAvatarPath(sexForName(player.name) || player.sex))
    : null;
  return `
    <article class="player-card ${vote ? "vote-card" : ""} ${selected ? "selected" : ""} ${eliminated ? "eliminated" : ""} ${result ? "result" : ""} ${phase === 1 ? "voting" : ""}" data-id="${player.id}" style="--player-accent:${esc(player.color)}">
      <button class="card-vote" type="button" ${eliminated || result ? "disabled" : ""} aria-label="${esc(t(vote ? "voteConfirm" : "phase1"))} ${esc(player.name)}" aria-pressed="${selected}">${mark}</button>
      <div class="card-top"><div class="avatar ${avatarPhoto ? "has-photo" : ""}" style="--avatar:${esc(player.color)}">${avatarPhoto ? `<img src="${esc(avatarPhoto)}" alt="" />` : esc(player.name.charAt(0))}</div></div>
      <div class="card-info">
        <div class="card-name"><span>${esc(player.name)}</span><small class="card-number">${num}</small></div>
        <div class="card-details">
          <div>${esc(t("genderAge"))}<strong>${val("bio", player.sex + ", " + player.age)}</strong></div>
          <div>${esc(t("profession"))}<strong>${val("profession", player.profession)}</strong></div>
          <div>${esc(t("health"))}<strong>${val("health", player.health)}</strong></div>
          ${vote ? "" : `<div>${esc(t("baggage"))}<strong>${val("baggage", player.baggage)}</strong></div>`}
        </div>
      </div>
    </article>`;
}

function bindPlayerCards(container) {
  if (phase === 2) return; // результат: кліки по плитках нічого не міняють
  container.querySelectorAll(".player-card").forEach((card) => {
    card.addEventListener("click", (event) => {
      const id = Number(card.dataset.id);
      const voting = event.target.closest(".card-vote") || container.id === "voteGrid";
      if (voting && players[id]?.eliminated) return; // виключених не можна вибирати
      if (voting) toggleSelection(id);
      else openPlayerModal(id);
    });
  });
}

function renderPlayers() {
  const grid = $("#playerGrid");
  if (!grid) return;
  if (phase === 0) {
    destroyAllBunkerCards();
    renderTurnReveal();
    return;
  }
  replaceGridMarkup(grid, players.map((p, i) => playerCardHtml(p, i)).join(""));
  bindPlayerCards(grid);
}

// Виправлено: раніше писало у #playerGrid, хоча екран голосування — окремий (#voteGrid)
// Виключені лишаються видимими (сірі, «BEOBACHTER», кнопка disabled), а не зникають.
function renderVoteGrid() {
  const grid = $("#voteGrid");
  if (!grid) return;
  replaceGridMarkup(grid, players.map((p, i) => playerCardHtml(p, i, { vote: true })).join(""));
  updateGameCounters();
  bindPlayerCards(grid);
}

function toggleSelection(id) {
  if (!players[id] || players[id].eliminated) return;
  if (phase === 2) return; // результат зафіксовано, вибір уже не міняється
  if (phase === 1) {
    selectedIds = [id];
    votes[voteTurnIndex] = id;
  } else {
    const capacity = Number($("#bunkerSize")?.value || 0);
    if (selectedIds.includes(id)) selectedIds = selectedIds.filter((s) => s !== id);
    else if (selectedIds.length < capacity) selectedIds.push(id);
  }
  renderPlayers();
  if ($("#voteView")?.classList.contains("active")) renderVoteGrid();
  updateGameCounters();
}

function openPlayerModal(id) {
  modalPlayerId = id;
  const player = players[id];
  if (!player) return;
  const identityRevealed = identityCardRevealed(player);
  const av = $("#modalAvatar");
  if (av) {
    av.textContent = player.name.charAt(0);
    av.style.background = player.color;
    av.style.backgroundImage = "none";
    const avatarPhoto = identityRevealed ? (player.photo || genderAvatarPath(sexForName(player.name) || player.sex)) : null;
    if (avatarPhoto) {
      const img = new Image();
      img.onload = () => { av.style.backgroundImage = `url(${img.src})`; av.textContent = ""; };
      img.src = avatarPhoto;
    }
  }
  setText("#modalRole", $("#secretRoles")?.checked ? `${playerCardValue(player, "profession", player.profession)} · ${player.experience}` : t("modalRole"));
  const sexKey = /жін|woman|female|frau|жен/i.test(player.traits.sex) ? "genderFemale" : "genderMale";
  setText("#modalTitle", identityRevealed
    ? tFormat("playerBioTitle", { name: player.name, sex: t(sexKey), age: player.traits.age })
    : player.name);
  const allCards = [...player.cards];
  for (const key of Object.keys(TRAITS)) {
    if (key === "age" || key === "sex") continue; // вже у заголовку
    allCards.push({
      id: `trait-${key}-${id}`, category: key, categoryLabel: catLabel(key),
      code: `TRAIT-${key.toUpperCase()}`, title: player.traits[key], subtitle: "", impact: "",
      tone: "neutral", statusTag: "ХАРАКТЕРИСТИКА", isRevealed: false
    });
  }
  if ($("#modalStats")) {
    $("#modalStats").innerHTML = allCards.map((card) => `
      <article class="dossier-card severity-${esc(card.tone)} ${card.isRevealed ? "revealed" : "hidden"}">
        <header>
          <span style="font-size:9px">${esc(catLabel(card.category))}</span>
          <strong style="font-size:8px">${esc(card.isRevealed ? t("revealed") : t("hidden"))}</strong>
        </header>
        <h4>${card.isRevealed ? esc(cardText(card, "title")) : esc(t("cardHiddenHint"))}</h4>
        ${card.isRevealed && cardText(card, "subtitle") ? `<small>${esc(cardText(card, "subtitle"))}</small>` : ""}
        <p>${card.isRevealed ? esc(cardText(card, "impact")) : esc(t("cardHiddenHint"))}</p>
      </article>
    `).join("");
    $("#modalStats").dataset.revealed = String(player.cards.filter((c) => c.isRevealed).length);
  }
  if ($("#toggleCardButton")) $("#toggleCardButton").hidden = false;
  if ($("#fullscreenCardButton")) $("#fullscreenCardButton").hidden = false;
  if ($("#modalBackdrop")) $("#modalBackdrop").hidden = false;
}

/* ==================== Phases / voting ==================== */
function handleNextPhase() {
  if (phase === 0) {
    secondsLeft = 60;
    setPhase(1);
    startTimer();
  } else if (phase === 1) {
    openVoteView();
  } else {
    const capacity = Number($("#bunkerSize")?.value || 0);
    const alive = players.filter((p) => !p.eliminated);
    if (alive.length <= capacity) {
      selectedIds = alive.map((p) => p.id);
      stopBunkerAmbient();
      finishGame();
      return;
    }
    round += 1;
    selectedIds = [];
    votes = {};
    voteTurnIndex = 0;
    secondsLeft = 120;
    setPhase(0);
    startTimer();
  }
}

function openVoteView() {
  playSound("vote");
  selectedIds = [];
  votes = {};
  switchView("voteView");
  renderVoteGrid();
}

function closeVoteView() {
  switchView("gameView");
  renderPlayers();
}

function resolveVote() {
  const counts = {};
  // Голоси за вже виключених (напр. зі старого сейву) не рахуються.
  Object.values(votes).forEach((targetId) => {
    if (players[targetId] && !players[targetId].eliminated) counts[targetId] = (counts[targetId] || 0) + 1;
  });
  if (Object.keys(counts).length === 0) {
    setPhase(2);
    setText("#phaseTitle", t("noVotesCast"));
    return;
  }
  gameStats.votes += Object.values(counts).reduce((sum, n) => sum + n, 0);
  const leaders = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const topCount = leaders[0][1];
  const tied = leaders.filter((item) => item[1] === topCount).map((item) => Number(item[0]));
  const target = players[tied[Math.floor(Math.random() * tied.length)]];
  players.forEach((p) => { if (!p.eliminated) p.roundSurvived = round; });
  target.eliminated = true; // лічильник «Ausgeschlossen» перерахує updateGameCounters у setPhase
  addLog(t("logEliminated"), `${target.name} (раунд ${round})`);
  playSound("lose");
  if (gameMode === "online") addChatMessage(t("system"), tFormat("playerEliminated", { name: target.name }));
  setPhase(2);
  setText("#phaseTitle", tFormat("playerEliminated", { name: target.name }));
  setText("#roomStatus", tFormat("aliveParticipants", { count: players.filter((p) => !p.eliminated).length }));
  renderPlayers();
  saveGameState();
}

function renderEndSummary() {
  if (!endSummary) return;
  const { survivors, chronicle } = endSummary;
  setText("#endTitle", t("groupReachedSurface"));
  // Прогноз і відсоток — від усіх гравців: 2 вцілілих з 5 = «2 von 5», 40%.
  setText("#endText", tFormat("endForecast", { alive: survivors.length, total: players.length }));
  setText("#statRounds", round);
  setText("#statEvents", gameStats.events);
  setText("#statSurvivalRate", Math.round((survivors.length / Math.max(1, players.length)) * 100) + "%");
  if ($("#endSurvivors")) {
    $("#endSurvivors").innerHTML = survivors.map((player) => `
      <div class="survivor-mini">
        <div class="avatar-mini" style="--avatar:${esc(player.color)}">${esc(player.name.charAt(0))}</div>
        <strong>${esc(player.name)}</strong>
        <small>${esc(playerCardValue(player, "profession", player.profession))}</small>
      </div>
    `).join("") + `
      <div class="chronicle">
        ${chronicle.map((item) => `<article><span>${esc(tFormat("monthLabel", { month: item.month }))}</span><p>${esc(contentText(item.text))}</p></article>`).join("")}
      </div>`;
  }
}

function finishGame() {
  clearInterval(timerId);
  setText("#roomStatus", t("gameFinished"));
  const survivors = selectedIds.map((id) => players[id]).filter((p) => p && !p.eliminated);
  const hasEngineer = survivors.some((p) => /інженер|електромонтер|слюсар|електрик/i.test(p.profession));
  const hasMedic = survivors.some((p) => /фельдшер|фізіотерапевт|терапевт|хірург/i.test(p.profession));
  const hasAgronomist = survivors.some((p) => /агроном/i.test(p.profession));
  const chronicle = [
    { month: "4", text: hasEngineer ? "Геотермальний насос працював стабільно." : "Геотермальний насос працював з перебоями." },
    { month: "8", text: hasEngineer ? "Дизельне паливо збережено." : "Запас дизеля вичерпано раніше." },
    { month: "11", text: hasMedic ? "Медик купірував інфекцію." : "Без медика пневмонія прогресувала." },
    { month: "16", text: "Розрахунок калорій запобіг дефіциту." },
    { month: "18", text: hasAgronomist ? "Гермодвері відкрито. Теплицю закладено." : "Група вийшла назовні." }
  ];
  // Раніше тут віднімався «фантомний» вцілілий без усіх трьох професій,
  // через що фінал показував «1 von 2» і 20% замість реальних 2 з 5 = 40%.
  endSummary = { survivors, chronicle };
  updateGameCounters();
  renderEndSummary();
  playSound("win");
  switchView("endView");
}

/* ==================== Profile & Save ==================== */
function getProfile() {
  try { return JSON.parse(localStorage.getItem("bunkerProfile") || "null"); } catch (e) { return null; }
}
function saveProfile(profile) {
  localStorage.setItem("bunkerProfile", JSON.stringify(profile));
}

function updateProfileUI() {
  const profile = getProfile() || { name: "", contact: "", photo: null, stats: { games: 0, survived: 0, cards: 0 } };
  const name = profile.name || "";
  const contact = profile.contact || ""; // виправлено: undefined.toLowerCase() ламав інтерфейс
  setText("#profileName", name || t("profile"));
  setText("#profileTitle", name || t("profile"));
  if ($("#profileInputName")) $("#profileInputName").value = name;
  if ($("#profileInputContact")) $("#profileInputContact").value = contact;
  const avatar = $("#profileAvatarLarge");
  const avatarImg = $("#profileAvatarLargeImg");
  if (avatar && avatarImg) {
    if (profile.photo) {
      avatarImg.src = profile.photo;
      avatarImg.hidden = false;
      avatar.hidden = true;
    } else {
      avatar.textContent = (name || "Г").charAt(0).toUpperCase();
      avatar.hidden = false;
      avatarImg.hidden = true;
    }
  }
  const topAvatar = $("#profileAvatar");
  if (topAvatar) {
    topAvatar.textContent = "";
    if (profile.photo) {
      const image = new Image();
      image.alt = "";
      image.src = profile.photo;
      topAvatar.appendChild(image);
    } else {
      topAvatar.textContent = (name || t("profile")).charAt(0).toUpperCase();
    }
  }
  const stats = profile.stats || {};
  setText("#statGames", stats.games || 0);
  setText("#statSurvived", stats.survived || 0);
  setText("#statCards", stats.cards || 0);
  if ($("#adminEntry")) $("#adminEntry").hidden = contact.toLowerCase() !== ADMIN_EMAIL;
}

function saveGameState() {
  try {
    const state = {
      players, selectedIds, phase, round, secondsLeft, currentEvent, currentPlayerIndex,
      pendingCardId, gameMode, votes, voteTurnIndex, roomCode, timerPaused, localPlayerNames,
      bigEventActive, modalPlayerId, gameStats, currentModeId, scenarioIndex, lang, gameSettings, currentEnvironment,
      bunkerSize: $("#bunkerSize")?.value
    };
    localStorage.setItem("bunkerGame", JSON.stringify(state));
  } catch (e) {
    console.warn("Не вдалося зберегти гру:", e); // напр. переповнений localStorage
  }
}

function loadGameState() {
  const raw = localStorage.getItem("bunkerGame");
  if (!raw) return false;
  try {
    const state = JSON.parse(raw);
    if (!state.players || !state.players.length) return false;
    players = state.players;
    players.forEach((player) => {
      const namedSex = sexForName(player.name);
      if (!namedSex) return;
      player.sex = namedSex;
      if (player.traits) player.traits.sex = namedSex;
    });
    selectedIds = state.selectedIds || [];
    phase = state.phase || 0;
    round = state.round || 1;
    secondsLeft = state.secondsLeft || 120;
    currentEvent = state.currentEvent || bunkerEvents[0];
    currentPlayerIndex = state.currentPlayerIndex || 0;
    pendingCardId = state.pendingCardId || null;
    gameMode = state.gameMode || "local_pass_and_play";
    votes = state.votes || {};
    voteTurnIndex = state.voteTurnIndex || 0;
    roomCode = state.roomCode || "K14-X7";
    timerPaused = !!state.timerPaused;
    localPlayerNames = state.localPlayerNames || localPlayerNames;
    bigEventActive = state.bigEventActive || null;
    currentEnvironment = state.currentEnvironment || null;
    modalPlayerId = state.modalPlayerId ?? null;
    gameStats = state.gameStats || { rounds: 0, events: 0, votes: 0, eliminations: 0 };
    // Старі сейви могли тримати вибір/голоси за виключених і «events: 0».
    selectedIds = selectedIds.filter((id) => players[id] && !players[id].eliminated);
    votes = Object.fromEntries(Object.entries(votes).filter(([, id]) => players[id] && !players[id].eliminated));
    if (phase !== 1) { votes = {}; selectedIds = []; voteTurnIndex = 0; }
    gameStats.events = Math.max(gameStats.events || 0, round);
    gameStats.eliminations = players.filter((p) => p.eliminated).length;
    currentModeId = GAME_MODES[state.currentModeId] ? state.currentModeId : "nuclear";
    scenarioIndex = state.scenarioIndex || 0;
    gameSettings = state.gameSettings || { accidentChance: 0.35, eventChance: 0.35, actionCardCount: 6, difficulty: "normal" };
    if (state.bunkerSize && $("#bunkerSize")) $("#bunkerSize").value = state.bunkerSize;
    syncPlayerNameList(Math.max(localPlayerNames.length, minimumPlayerCount()));
    if ($("#accidentChanceSelect")) $("#accidentChanceSelect").value = String(gameSettings.accidentChance);
    if ($("#eventChanceSelect")) $("#eventChanceSelect").value = String(gameSettings.eventChance);
    return true;
  } catch (e) {
    console.error("loadGameState:", e);
    return false;
  }
}

/* ==================== Setup UI wiring ==================== */
function minimumPlayerCount() {
  return Number($("#bunkerSize")?.value || 4) + 3;
}

function syncPlayerNameList(count) {
  count = Math.min(50, Math.max(minimumPlayerCount(), Number(count) || minimumPlayerCount()));
  if ($("#playerCount")) {
    $("#playerCount").value = count;
    $("#playerCount").min = minimumPlayerCount();
  }
  while (localPlayerNames.length < count) localPlayerNames.push("");
  localPlayerNames.length = count;
  renderPlayerNameList();
}

function renderPlayerNameList() {
  const markup = localPlayerNames.map((name, index) => {
    const value = String(name || "");
    const avatar = genderAvatarPath(sexForName(value));
    return `
      <div class="player-name-row">
        <div class="player-name-avatar" aria-hidden="true">
          ${avatar ? `<img src="${esc(avatar)}" alt="" />` : ""}
          <span>${String(index + 1).padStart(2, "0")}</span>
        </div>
        <input class="player-name-input" maxlength="40" value="${esc(value)}" placeholder="${esc(t("playerNamePlaceholder"))}" data-index="${index}" aria-label="${esc(tFormat("playerNameAria", { number: index + 1 }))}" />
        <button type="button" data-remove-name="${index}" aria-label="${esc(t("removePlayer"))}" ${localPlayerNames.length <= minimumPlayerCount() ? "disabled" : ""}>×</button>
      </div>
    `;
  }).join("");

  document.querySelectorAll(".player-name-list").forEach((list) => {
    list.innerHTML = markup;
    list.querySelectorAll(".player-name-input").forEach((input) => {
      input.addEventListener("input", () => {
        const index = Number(input.dataset.index);
        localPlayerNames[index] = input.value;
        document.querySelectorAll(`.player-name-input[data-index="${index}"]`).forEach((linkedInput) => {
          if (linkedInput !== input) linkedInput.value = input.value;
          const avatar = linkedInput.closest(".player-name-row")?.querySelector(".player-name-avatar");
          if (avatar) {
            const image = genderAvatarPath(sexForName(input.value));
            avatar.innerHTML = `${image ? `<img src="${esc(image)}" alt="" />` : ""}<span>${String(index + 1).padStart(2, "0")}</span>`;
          }
        });
      });
    });
    list.querySelectorAll("[data-remove-name]").forEach((button) => {
      button.addEventListener("click", () => {
        if (localPlayerNames.length <= minimumPlayerCount()) return;
        localPlayerNames.splice(Number(button.dataset.removeName), 1);
        syncPlayerNameList(localPlayerNames.length);
      });
    });
  });
}

document.querySelectorAll("[data-step]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = $("#playerCount");
    const count = Math.min(50, Math.max(minimumPlayerCount(), Number(input.value) + Number(button.dataset.step)));
    syncPlayerNameList(count);
  });
});

document.querySelectorAll("[data-size]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = $("#bunkerSize");
    input.value = Math.min(8, Math.max(2, Number(input.value) + Number(button.dataset.size)));
    syncPlayerNameList(Math.max(Number($("#playerCount").value), minimumPlayerCount()));
  });
});

document.querySelectorAll(".mode-option").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".mode-option").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    if (!GAME_MODES[button.dataset.mode]) return;
    currentModeId = button.dataset.mode;
    scenarioIndex = 0;
    const cfg = GAME_MODES[currentModeId];
    document.documentElement.style.setProperty("--mode-bg", cfg.bg);
    document.documentElement.style.setProperty("--mode-color", cfg.color);
    renderScenarioCarousel();
  });
});

function addPlayerName() {
  if (localPlayerNames.length >= 50) return;
  localPlayerNames.push("");
  $("#playerCount").value = localPlayerNames.length;
  renderPlayerNameList();
  if (!$("#playerNamesBackdrop")?.hidden) $("#expandedPlayerNameList .player-name-row:last-child .player-name-input")?.focus();
}
on("#addPlayerButton", "click", addPlayerName);
on("#addPlayerButtonExpanded", "click", addPlayerName);

function setPlayerNamesEditorOpen(isOpen) {
  const backdrop = $("#playerNamesBackdrop");
  if (!backdrop) return;
  backdrop.hidden = !isOpen;
  $("#expandPlayerNamesButton")?.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) $("#expandedPlayerNameList .player-name-input")?.focus();
  else $("#expandPlayerNamesButton")?.focus();
}
on("#expandPlayerNamesButton", "click", () => setPlayerNamesEditorOpen(true));
on("#playerNamesClose", "click", () => setPlayerNamesEditorOpen(false));
on("#playerNamesBackdrop", "click", (event) => {
  if (event.target === $("#playerNamesBackdrop")) setPlayerNamesEditorOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("#playerNamesBackdrop")?.hidden) setPlayerNamesEditorOpen(false);
});

const LOBBY_DEMO_ROSTER = [
  { name: "Player123", sex: "Чоловік", level: 9, ready: true },
  { name: "Софія", sex: "Жінка", level: 7, ready: true },
  { name: "Максим", sex: "Чоловік", level: 8, ready: false },
  { name: "Ірина", sex: "Жінка", level: 6, ready: true },
  { name: "Raven", sex: "Жінка", level: 5, ready: false },
  { name: "Данило", sex: "Чоловік", level: 9, ready: true },
  { name: "Олена", sex: "Жінка", level: 8, ready: false },
  { name: "Андрій", sex: "Чоловік", level: 7, ready: true },
  { name: "Марія", sex: "Жінка", level: 6, ready: false },
  { name: "Олег", sex: "Чоловік", level: 8, ready: true },
  { name: "Міла", sex: "Жінка", level: 7, ready: false }
];

function clearLobbyReadyTimers() {
  lobbyReadyTimers.forEach((timer) => clearTimeout(timer));
  lobbyReadyTimers = [];
}

function renderLobbyChat() {
  const messages = $("#lobbyChatMessages");
  if (!messages) return;
  messages.innerHTML = lobbyChatMessages.slice(-40).map((message) => {
    const avatar = genderAvatarPath(message.sex) || "images/avatar_man.svg";
    const text = message.sampleKey ? t(message.sampleKey) : message.text;
    const time = message.time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `
      <article class="lobby-chat-message ${message.self ? "is-self" : ""}">
        <img src="${esc(avatar)}" alt="" />
        <div class="lobby-chat-message-body">
          <div class="lobby-chat-meta"><strong>${esc(message.author)}</strong><time>${esc(time)}</time></div>
          <p>${esc(text)}</p>
        </div>
      </article>
    `;
  }).join("");
  messages.scrollTop = messages.scrollHeight;
}

function renderLobbyActivity() {
  const list = $("#lobbyActivityList");
  if (!list) return;
  list.innerHTML = lobbyActivity.slice(0, 5).map((activity) => {
    const key = activity.type === "join" ? "lobbyPlayerJoined" : "lobbyPlayerLeft";
    const text = t(key).replace("{name}", activity.name);
    const time = activity.time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `
      <div class="lobby-activity-item ${activity.type}">
        <i aria-hidden="true"></i><span>${esc(text)}</span><time>${esc(time)}</time>
      </div>
    `;
  }).join("");
}

function renderLobby() {
  const list = $("#lobbyPlayerList");
  if (!list) return;
  const readyCount = lobbyPlayers.filter((player) => player.ready).length;
  const total = lobbyPlayers.length;
  const allReady = total > 0 && readyCount === total;
  const self = lobbyPlayers.find((player) => player.self);
  const readyLabel = t("lobbyReadyCount").replace("{ready}", String(readyCount)).replace("{total}", String(total));
  $(".lobby-actions")?.classList.toggle("is-all-ready", allReady);

  list.innerHTML = lobbyPlayers.map((player) => {
    const avatar = genderAvatarPath(player.sex) || "images/avatar_man.svg";
    return `
      <article class="lobby-player-card ${player.self ? "is-self" : ""}">
        <img class="lobby-player-avatar" src="${esc(avatar)}" alt="" />
        <div class="lobby-player-info">
          <strong>${esc(player.name)}</strong>
          <small>${esc(t("lobbyLevel"))} ${esc(player.level)}</small>
        </div>
        <div class="lobby-player-tags">
          ${player.owner ? `<span class="lobby-owner-tag">♛ ${esc(t("lobbyOwner"))}</span>` : ""}
          <span class="lobby-player-status ${player.ready ? "ready" : "not-ready"}">
            <i aria-hidden="true"></i>${esc(t(player.ready ? "lobbyReady" : "lobbyNotReady"))}
          </span>
        </div>
      </article>
    `;
  }).join("");

  setText("#lobbyPlayerCount", `${total}/12`);
  setText("#lobbyReadyCount", readyLabel);
  setText("#lobbyReadySummary", readyLabel);
  setText("#lobbyReadyHint", t(allReady ? "lobbyAllReady" : "lobbyWaiting"));
  setText("#lobbyActionHint", t(allReady ? "lobbyAllReady" : "lobbyWaiting"));
  setText("#lobbyAverageLevel", total
    ? (lobbyPlayers.reduce((sum, player) => sum + player.level, 0) / total).toFixed(1)
    : "—");

  const readyButton = $("#lobbyReadyButton");
  if (readyButton) {
    readyButton.textContent = t(self?.ready ? "lobbyUnreadyButton" : "lobbyReadyButton");
    readyButton.classList.toggle("is-ready", Boolean(self?.ready));
    readyButton.disabled = !self;
  }
  const startButton = $("#lobbyStartButton");
  if (startButton) startButton.disabled = !allReady;
  const joinButton = $("#lobbySimulateJoin");
  if (joinButton) joinButton.disabled = total >= 12;
  const leaveButton = $("#lobbySimulateLeave");
  if (leaveButton) leaveButton.disabled = total <= 1;
  renderLobbyChat();
  renderLobbyActivity();
}

function showLobbyToast(message) {
  const toast = $("#lobbyToast");
  if (!toast) return;
  clearTimeout(lobbyToastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toast.classList.add("visible");
  lobbyToastTimer = setTimeout(() => {
    toast.classList.remove("visible");
    toast.hidden = true;
  }, 2600);
}

function addLobbyActivity(type, name, notify) {
  const activity = { type, name: String(name), time: new Date() };
  lobbyActivity.unshift(activity);
  if (lobbyActivity.length > 10) lobbyActivity.length = 10;
  renderLobbyActivity();
  if (notify !== false) {
    const key = type === "join" ? "lobbyPlayerJoined" : "lobbyPlayerLeft";
    showLobbyToast(t(key).replace("{name}", activity.name));
  }
}

function queueDemoPlayersReady(playersToReady) {
  playersToReady.forEach((player, index) => {
    const timer = setTimeout(() => {
      if (!lobbyPlayers.includes(player)) return;
      player.ready = true;
      renderLobby();
    }, 650 + index * 450);
    lobbyReadyTimers.push(timer);
  });
}

function openDemoLobby() {
  clearLobbyReadyTimers();
  roomCode = ($("#roomCode")?.value || "").trim().toUpperCase() || generateRoomCode();
  $("#roomCode").value = roomCode;
  setText("#lobbyRoomCode", roomCode);
  const desiredCount = Math.min(12, Math.max(7, (Number($("#bunkerSize").value) || 4) + 3));
  const localName = localPlayerNames[0]?.trim() || t("lobbyYou");
  lobbyPlayers = [{
    id: "local-owner",
    name: localName,
    sex: sexForName(localName) || "Чоловік",
    level: 8,
    owner: true,
    self: true,
    ready: false
  }, ...LOBBY_DEMO_ROSTER.slice(0, desiredCount - 1).map((player, index) => ({
    ...player,
    id: `demo-${index + 1}`,
    owner: false,
    self: false
  }))];
  lobbyChatMessages = [
    { author: "Player123", sex: "Чоловік", sampleKey: "lobbySample1", time: new Date() },
    { author: "Софія", sex: "Жінка", sampleKey: "lobbySample2", time: new Date() },
    { author: "Данило", sex: "Чоловік", sampleKey: "lobbySample3", time: new Date() }
  ];
  lobbyActivity = [];
  lobbyGuestSequence = 0;
  setText("#roomStatus", t("lobbyLocalOnly"));
  switchView("lobbyView");
  window.scrollTo(0, 0);
  renderLobby();
  addLobbyActivity("join", lobbyPlayers.find((player) => !player.self)?.name || "Player123");
}

function setLocalLobbyReady(ready) {
  const self = lobbyPlayers.find((player) => player.self);
  if (!self) return;
  clearLobbyReadyTimers();
  self.ready = ready;
  if (ready) queueDemoPlayersReady(lobbyPlayers.filter((player) => !player.self && !player.ready));
  renderLobby();
  playSound("click");
}

function simulateLobbyJoin() {
  if (lobbyPlayers.length >= 12) return;
  lobbyGuestSequence += 1;
  const template = LOBBY_DEMO_ROSTER[(lobbyGuestSequence - 1) % LOBBY_DEMO_ROSTER.length];
  const player = {
    id: `demo-join-${lobbyGuestSequence}`,
    name: `Player${123 + lobbyGuestSequence}`,
    sex: template.sex,
    level: template.level,
    owner: false,
    self: false,
    ready: false
  };
  lobbyPlayers.push(player);
  renderLobby();
  addLobbyActivity("join", player.name);
  if (lobbyPlayers.find((member) => member.self)?.ready) queueDemoPlayersReady([player]);
}

function simulateLobbyLeave() {
  const playerIndex = lobbyPlayers.map((player) => player.self).lastIndexOf(false);
  if (playerIndex < 0) return;
  const [player] = lobbyPlayers.splice(playerIndex, 1);
  renderLobby();
  addLobbyActivity("leave", player.name);
}

function finishDemoLobbyGame() {
  clearTimeout(lobbyIntroTimer);
  clearTimeout(lobbyAlarmTimer);
  lobbyIntroTimer = null;
  lobbyAlarmTimer = null;
  $("#lobbyIntro").hidden = true;
  gameMode = "local_pass_and_play";
  localPlayerNames = lobbyPlayers.map((player) => player.name);
  $("#playerCount").value = localPlayerNames.length;
  renderPlayerNameList();
  startGame();
  $("#transferBackdrop").hidden = true;
}

function startDemoLobbyGame() {
  if (!lobbyPlayers.length || lobbyPlayers.some((player) => !player.ready)) return;
  $("#lobbyStartButton").disabled = true;
  localPlayerNames = lobbyPlayers.map((player) => player.name);
  $("#playerCount").value = localPlayerNames.length;
  renderPlayerNameList();
  $("#lobbyIntro").hidden = false;
  playSound("accident");
  lobbyAlarmTimer = setTimeout(() => playSound("alarm"), 650);
  lobbyIntroTimer = setTimeout(finishDemoLobbyGame, 5200);
}

// Виправлено: gameMode раніше ніколи не ставав "online", тож чат не вмикався
on("#startSingleButton", "click", (e) => { gameMode = "local_pass_and_play"; startGame(e); });
on("#startRoomButton", "click", (e) => {
  const roomRow = $("#roomRow");
  if (roomRow && roomRow.hidden) {
    roomRow.hidden = false;
    $("#roomCode").value = generateRoomCode();
    $("#startRoomButton").innerHTML = t("openRoom");
    playSound("click");
  } else {
    if (e && e.preventDefault) e.preventDefault();
    openDemoLobby();
  }
});
on("#lobbyReadyButton", "click", () => setLocalLobbyReady(!lobbyPlayers.find((player) => player.self)?.ready));
on("#lobbySimulateJoin", "click", simulateLobbyJoin);
on("#lobbySimulateLeave", "click", simulateLobbyLeave);
on("#lobbySettingsButton", "click", () => $("#settingsButton")?.click());
on("#lobbyStartButton", "click", startDemoLobbyGame);
on("#lobbyIntroSkipButton", "click", finishDemoLobbyGame);
on("#lobbyLeaveButton", "click", () => {
  clearLobbyReadyTimers();
  clearTimeout(lobbyToastTimer);
  setText("#roomStatus", t("ready"));
  if ($("#roomRow")) $("#roomRow").hidden = false;
  $("#startRoomButton").innerHTML = t("openRoom");
  switchView("setupView");
  window.scrollTo(0, 0);
});
on("#lobbyChatForm", "submit", (event) => {
  event.preventDefault();
  const input = $("#lobbyChatInput");
  const text = input?.value.trim();
  if (!text) return;
  const self = lobbyPlayers.find((player) => player.self);
  lobbyChatMessages.push({
    author: self?.name || t("lobbyYou"),
    sex: self?.sex || "Чоловік",
    text,
    self: true,
    time: new Date()
  });
  input.value = "";
  renderLobbyChat();
});
on("#setupForm", "submit", startGame);
on("#prevScenario", "click", () => { updateScenario(-1); renderScenarioCarousel(); });
on("#nextScenario", "click", () => { updateScenario(1); renderScenarioCarousel(); });

/* ==================== Game UI wiring ==================== */
on("#nextPhaseButton", "click", handleNextPhase);
on("#modalClose", "click", () => { $("#modalBackdrop").hidden = true; });
on("#modalBackdrop", "click", (event) => { if (event.target === $("#modalBackdrop")) $("#modalBackdrop").hidden = true; });

on("#toggleCardButton", "click", () => {
  const player = players[modalPlayerId];
  if (!player) return;
  const revealed = player.cards.filter((c) => c.isRevealed);
  const hidden = player.cards.find((c) => !c.isRevealed);
  if (revealed.length > 0) revealed[revealed.length - 1].isRevealed = false;
  else if (hidden) hidden.isRevealed = true;
  pendingCardId = null;
  destroyAllBunkerCards();
  if (phase === 0) renderTurnReveal();
  $("#modalBackdrop").hidden = true;
  saveGameState();
});

// Виправлено: раніше показувало на весь екран ЗАКРИТУ картку (спойлер). Тепер — лише відкриту.
on("#fullscreenCardButton", "click", () => {
  const player = players[modalPlayerId];
  if (!player) return;
  const revealed = player.cards.filter((c) => c.isRevealed);
  if (revealed.length) openFullscreenCard(revealed[revealed.length - 1], player);
  else playSound("error");
});
on("#fullscreenToggleButton", "click", () => {
  const backdrop = $("#fullscreenCardBackdrop");
  const player = players[Number(backdrop?.dataset.playerId)];
  const card = player?.cards.find((item) => item.id === backdrop?.dataset.cardId);
  if (!player || !card) return;
  const isRevealing = !card.isRevealed;
  card.isRevealed = isRevealing;
  pendingCardId = null;
  playSound(isRevealing ? "card" : "click");
  closeFullscreenCard();
  if ($("#modalBackdrop") && !$("#modalBackdrop").hidden) openPlayerModal(player.id);
  else if ($("#voteView")?.classList.contains("active")) renderVoteGrid();
  else renderPlayers();
  saveGameState();
  if (isRevealing) openFullscreenCard(card, player);
});
on("#fullscreenClose", "click", closeFullscreenCard);
on("#fullscreenCardBackdrop", "click", (event) => {
  if (event.target === $("#fullscreenCardBackdrop")) closeFullscreenCard();
});

on("#transferConfirm", "click", () => { $("#transferBackdrop").hidden = true; });

on("#passDeviceButton", "click", () => {
  if (gameMode === "online") {
    if (players.every((item) => item.eliminated || item.cards.every((card) => card.isRevealed))) {
      setText("#phaseTitle", t("allCardsRevealed"));
    }
    return;
  }
  // Виправлено: пропускаємо вибулих гравців
  let next = currentPlayerIndex;
  for (let i = 0; i < players.length; i++) {
    next = (next + 1) % players.length;
    if (!players[next].eliminated) break;
  }
  currentPlayerIndex = next;
  pendingCardId = null;
  destroyAllBunkerCards();
  renderTurnReveal();
  showTransferScreen();
});

on("#pauseTimerButton", "click", () => {
  timerPaused = !timerPaused;
  playSound("click");
  $("#pauseTimerButton").textContent = timerPaused ? "▶" : "Ⅱ";
  $("#pauseTimerButton").classList.toggle("paused", timerPaused);
});

on("#brandButton", "click", () => {
  clearInterval(timerId);
  stopBunkerAmbient();
  destroyAllBunkerCards();
  setText("#roomStatus", t("ready"));
  switchView("setupView");
});

on("#restartButton", "click", () => {
  clearInterval(timerId);
  stopBunkerAmbient();
  destroyAllBunkerCards();
  setText("#roomStatus", t("ready"));
  switchView("setupView");
});

on("#soundButton", "click", () => {
  soundEnabled = !soundEnabled;
  localStorage.setItem("bunkerSound", String(soundEnabled));
  $("#soundButton").style.opacity = soundEnabled ? "1" : ".45";
  if ($("#soundToggle")) $("#soundToggle").checked = soundEnabled;
});

function addChatMessage(author, text) {
  const messages = $("#chatMessages");
  if (!messages) return;
  const item = document.createElement("article");
  const strong = document.createElement("strong");
  strong.textContent = author;
  const p = document.createElement("p");
  p.textContent = text; // textContent замість innerHTML — без XSS
  item.append(strong, p);
  messages.appendChild(item);
  messages.scrollTop = messages.scrollHeight;
}

on("#chatForm", "submit", (event) => {
  event.preventDefault();
  const input = $("#chatInput");
  const text = input.value.trim();
  if (!text) return;
  addChatMessage(t("guest"), text);
  input.value = "";
});

/* Vote view */
on("#voteCancel", "click", closeVoteView);
on("#voteConfirm", "click", () => {
  if (selectedIds.length === 0) { playSound("error"); return; }
  addLog(t("logVote"), players[selectedIds[0]]?.name || "");
  resolveVote();
  closeVoteView();
});

/* Action card */
on("#actionCardCancel", "click", closeActionCard);
on("#actionCardConfirm", "click", applyActionCard);
on("#actionCardClose", "click", closeActionCard);

/* Profile */
on("#profileButton", "click", () => { updateProfileUI(); $("#profileBackdrop").hidden = false; });
on("#profileClose", "click", () => { $("#profileBackdrop").hidden = true; });
on("#profileBackdrop", "click", (event) => { if (event.target === $("#profileBackdrop")) $("#profileBackdrop").hidden = true; });
on("#profileForm", "submit", (event) => {
  event.preventDefault();
  const old = getProfile() || {};
  saveProfile({
    name: $("#profileInputName").value.trim(),
    contact: $("#profileInputContact").value.trim(),
    photo: old.photo || null,
    stats: old.stats || { games: 0, survived: 0, cards: 0 }
  });
  updateProfileUI();
  $("#profileBackdrop").hidden = true;
});
// Виправлено: раніше кнопка нічого не відкривала, а вміст дописувався при кожному кліку
on("#adminEntry", "click", () => {
  $("#profileBackdrop").hidden = true;
  if ($("#adminBackdrop")) $("#adminBackdrop").hidden = false;
});

on("#profilePhotoInput", "change", (event) => {
  const file = event.target.files[0];
  if (!file || !file.type.startsWith("image/")) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const profile = getProfile() || {};
    profile.photo = e.target.result;
    saveProfile(profile);
    updateProfileUI();
  };
  reader.readAsDataURL(file);
});

/* Settings */
on("#settingsButton", "click", () => {
  $("#languageSelect").value = lang;
  $("#soundToggle").checked = soundEnabled;
  $("#settingsBackdrop").hidden = false;
});
on("#settingsClose", "click", () => { $("#settingsBackdrop").hidden = true; });
on("#settingsBackdrop", "click", (event) => { if (event.target === $("#settingsBackdrop")) $("#settingsBackdrop").hidden = true; });
on("#languageSelect", "change", (event) => setLang(event.target.value));
on("#soundToggle", "change", (event) => {
  soundEnabled = event.target.checked;
  localStorage.setItem("bunkerSound", String(soundEnabled));
  if ($("#soundButton")) $("#soundButton").style.opacity = soundEnabled ? "1" : ".45";
});
// Виправлено: раніше видаляло весь профіль (ім'я, контакт), а не лише статистику
on("#resetStatsButton", "click", () => {
  const profile = getProfile();
  if (profile) {
    profile.stats = { games: 0, survived: 0, cards: 0 };
    saveProfile(profile);
  }
  updateProfileUI();
});

on("#accidentChanceSelect", "change", (e) => { gameSettings.accidentChance = Number(e.target.value); saveGameState(); });
on("#eventChanceSelect", "change", (e) => { gameSettings.eventChance = Number(e.target.value); saveGameState(); });

/* Admin */
on("#adminBigScreenToggle", "change", (e) => {
  adminMode = e.target.checked;
  if ($("#adminBackdrop")) $("#adminBackdrop").hidden = adminMode ? false : true;
});
on("#adminSyncButton", "click", () => {
  roomCode = ($("#adminRoomCode").value || "").trim().toUpperCase() || "K14-X7";
  setText("#chatRoomCode", roomCode);
  playSound("click");
  startBunkerAmbient();
});
on("#adminClose", "click", () => { adminMode = false; $("#adminBackdrop").hidden = true; });
on("#adminBackdrop", "click", (ev) => { if (ev.target === $("#adminBackdrop")) { adminMode = false; $("#adminBackdrop").hidden = true; } });
on("#logClose", "click", () => { $("#logBackdrop").hidden = true; });
on("#logBackdrop", "click", (ev) => { if (ev.target === $("#logBackdrop")) $("#logBackdrop").hidden = true; });
on("#logClear", "click", () => { partyLog.length = 0; renderLog(); });
on("#achClose", "click", () => { $("#achBackdrop").hidden = true; });
on("#achBackdrop", "click", (ev) => { if (ev.target === $("#achBackdrop")) $("#achBackdrop").hidden = true; });
on("#editorClose", "click", () => { $("#editorBackdrop").hidden = true; });
on("#editorBackdrop", "click", (ev) => { if (ev.target === $("#editorBackdrop")) $("#editorBackdrop").hidden = true; });

/* Editor */
on("#editorType", "change", renderEditorList);
on("#editorAdd", "click", () => {
  const input = $("#editorInput");
  const val = input.value.trim();
  if (!val) return;
  const type = $("#editorType").value;
  const source = getEditorSource(type);
  if (!source) return;
  if (type === "action") source.push({ id: "custom-" + Date.now(), title: val, desc: "Користувацька карта", color: "#c98a2e", needsTarget: false });
  else if (type === "catastrophe") source.push({ name: val, description: "Користувацький сценарій" });
  else source.push(val);
  input.value = "";
  renderEditorList();
  if (type === "action") renderActionCards();
});

/* Save/Load */
on("#saveGameButton", "click", () => {
  saveGameState();
  playSound("click");
  const btn = $("#saveGameButton");
  const orig = btn.textContent;
  btn.textContent = t("saveSuccess");
  setTimeout(() => { btn.textContent = orig; }, 1200);
});
on("#loadGameButton", "click", () => {
  const btn = $("#loadGameButton");
  if (loadGameState()) {
    playSound("click");
    destroyAllBunkerCards();
    switchView("gameView");
    setPhase(phase, { keep: true }); // keep: не перекидаємо подію раунду
    startTimer();
    $("#pauseTimerButton")?.classList.toggle("paused", timerPaused);
    setText("#pauseTimerButton", timerPaused ? "▶" : "Ⅱ");
    const orig = btn.textContent;
    btn.textContent = t("loadSuccess");
    setTimeout(() => { btn.textContent = orig; }, 1200);
  } else {
    playSound("error");
    alert(t("noSavedGame"));
  }
});

/* Bottom nav */
on("#navFacts", "click", () => {
  const cat = randomItem(Object.keys(facts));
  const categoryKey = { historical: "factHistorical", scientific: "factScientific", funny: "factFunny", survival: "factSurvival" }[cat];
  alert(`${t(categoryKey)}: ${contentText(randomItem(facts[cat]))}`);
});
on("#navAch", "click", () => { checkAchievements(); $("#achBackdrop").hidden = false; });
on("#navLog", "click", () => { renderLog(); $("#logBackdrop").hidden = false; });
on("#navSave", "click", () => { saveGameState(); playSound("click"); alert(t("gameSavedAlert")); });
on("#navEditor", "click", () => { renderEditorList(); $("#editorBackdrop").hidden = false; });
on("#navStats", "click", () => {
  updateGameCounters();
  const alive = players.filter((p) => !p.eliminated).length;
  const s = computeEndStats();
  const months = Math.max(1, 18 - Math.floor(round / 2));
  alert(
    tFormat("statsAlert", { round, alive, total: players.length, eliminated: gameStats.eliminations, months }) +
    (s.longestSurvived ? `\n${t("longestSurvived")}: ${s.longestSurvived.name}` : "")
  );
});

/* ==================== Init ==================== */
document.documentElement.lang = lang;
document.documentElement.dataset.lang = lang;
syncPlayerNameList(Math.max(8, localPlayerNames.length, minimumPlayerCount()));
applyLang();
updateProfileUI();
renderAchievements();
renderActionCards(); // раніше ніколи не викликалось
if ($("#soundButton")) $("#soundButton").style.opacity = soundEnabled ? "1" : ".45";

{
  const cfg = GAME_MODES[currentModeId];
  document.documentElement.style.setProperty("--mode-bg", cfg.bg);
  document.documentElement.style.setProperty("--mode-color", cfg.color);
}
renderScenarioCarousel();

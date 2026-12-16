// Виджет «Дом и котёл» для Scriptable: параметры крупно + график за 24 ч.
// Данные: data.json из публичного репозитория home-charts (обновляется раз в час).

const DATA_URL = "https://raw.githubusercontent.com/telcrmtech/home-charts/main/data.json";
const CACHE_NAME = "home_charts_data.json";

// ---------- стиль оформления ----------
// "A" — тёмный градиент, крупная цифра, плавный график с заливкой
// "B" — минимальный светлый (системный), тонкие линии без заливки
// "C" — «дашборд»: плитки значений + компактный двухзонный график
const STYLE = "A";

// ---------- цвета ----------
// DrawContext не умеет динамические цвета — палитры заданы явно для каждого стиля.
const PALETTES = {
  A: {
    darkUI: true,
    bgTop: "#22304A", bgBottom: "#0A0F1A",
    text: "#F5F7FB", muted: "#93A1B5",
    house: "#FF7A59", water: "#F5B942", set: "#6FA8FF", smooth: "#5FD08A", humidity: "#4EC8C5", offline: "#FFB27A",
    up: "#5FD08A", down: "#FF6B6B",
    tile: "#FFFFFF", tileA: 0.07,
    chart: { house: "#FF7A59", water: "#F5B942", set: "#6FA8FF", grid: "#FFFFFF", gridA: 0.06,
             target: "#FFFFFF", targetA: 0.38, label: "#93A1B5", divider: "#FFFFFF", dividerA: 0.10 },
    fill: true, houseWidth: 2.6, waterWidth: 2.0, grid: true,
  },
  B: {
    darkUI: false,
    bgTop: "#FFFFFF", bgBottom: "#F7F7F9",
    text: "#111111", muted: "#8A8A8E",
    house: "#111111", water: "#C77D00", set: "#3A6FD8", smooth: "#2E9E5B", humidity: "#1A9A8A", offline: "#C2410C",
    up: "#2E9E5B", down: "#D94841",
    tile: "#000000", tileA: 0.0,
    chart: { house: "#111111", water: "#D08A1A", set: "#3A6FD8", grid: "#000000", gridA: 0.05,
             target: "#111111", targetA: 0.25, label: "#8A8A8E", divider: "#000000", dividerA: 0.08 },
    fill: false, houseWidth: 1.6, waterWidth: 1.3, grid: false,
  },
  C: {
    darkUI: true,
    bgTop: "#141A24", bgBottom: "#0E1219",
    text: "#F2F4F8", muted: "#8C98AA",
    house: "#FF6B57", water: "#FFC04D", set: "#5AA2FF", smooth: "#4ED08A", humidity: "#4ED0C8", offline: "#FFB27A",
    up: "#4ED08A", down: "#FF6B6B",
    tile: "#FFFFFF", tileA: 0.07,
    chart: { house: "#FF6B57", water: "#FFC04D", set: "#5AA2FF", grid: "#FFFFFF", gridA: 0.05,
             target: "#FFFFFF", targetA: 0.30, label: "#8C98AA", divider: "#FFFFFF", dividerA: 0.10 },
    fill: true, houseWidth: 2.2, waterWidth: 1.8, grid: true,
  },
};
const P = PALETTES[STYLE] || PALETTES.A;
const dark = P.darkUI;
const C = {
  bgTop: new Color(P.bgTop),
  bgBottom: new Color(P.bgBottom),
  text: new Color(P.text),
  muted: new Color(P.muted),
  house: new Color(P.house),
  water: new Color(P.water),
  set: new Color(P.set),
  smooth: new Color(P.smooth),
  humidity: new Color(P.humidity),
  offline: new Color(P.offline),
  up: new Color(P.up),
  down: new Color(P.down),
  tile: new Color(P.tile, P.tileA),
};
const D = P.chart;
const col = (hex, a) => new Color(hex, a === undefined ? 1 : a);

// ---------- данные ----------
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.cacheDirectory(), CACHE_NAME);

function validData(d) {
  return d && typeof d === "object" && d.current && Array.isArray(d.series);
}

async function loadData() {
  try {
    const req = new Request(DATA_URL + "?t=" + Date.now());
    req.timeoutInterval = 15;
    const d = await req.loadJSON();
    if (!validData(d)) throw new Error("bad data");
    try { fm.writeString(cachePath, JSON.stringify(d)); } catch (e) {}
    return { data: d, offline: false };
  } catch (e) {
    try {
      if (fm.fileExists(cachePath)) {
        const d = JSON.parse(fm.readString(cachePath));
        if (validData(d)) return { data: d, offline: true };
      }
    } catch (e2) {}
    return { data: null, offline: true };
  }
}

// ---------- формат ----------
function num(v, digits) {
  if (v === null || v === undefined || isNaN(v)) return "—";
  let s = Number(v).toFixed(digits === undefined ? 1 : digits);
  if (s === "-0.0" || s === "-0") s = s.slice(1);
  return s.replace(".", ",").replace("-", "−");
}
function deg(v, digits) { return num(v, digits) + "°"; }
function pct(v, digits) { return num(v, digits === undefined ? 1 : digits) + " %"; }

function parseTime(s) {
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}
function hhmm(d) {
  if (!d) return "—";
  const p = (n) => (n < 10 ? "0" : "") + n;
  // Москва = UTC+3 круглый год.
  const m = new Date(d.getTime() + 3 * 3600 * 1000);
  return p(m.getUTCHours()) + ":" + p(m.getUTCMinutes());
}
function ageText(d) {
  if (!d) return "";
  const min = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (min < 60) return min + " мин назад";
  const h = Math.floor(min / 60);
  if (h < 24) return h + " ч назад";
  return Math.floor(h / 24) + " дн назад";
}
function trendArrow(delta) {
  if (delta === null || delta === undefined || isNaN(delta)) return "";
  if (delta >= 0.15) return "↗";
  if (delta <= -0.15) return "↘";
  return "→";
}
function deltaText(delta, hours) {
  if (delta === null || delta === undefined || isNaN(delta)) return "";
  const hrs = hours === undefined ? 3 : hours;
  const sign = delta > 0 ? "+" : "";
  return sign + num(delta, 1) + "° за " + hrs + " ч";
}

function seriesHouseDelta(data, hours) {
  const series = data.series || [];
  const houseNow = (data.current || {}).house;
  if (houseNow === null || houseNow === undefined || isNaN(houseNow) || series.length < 2) return null;
  const end = parseTime(data.updated) || parseTime(series[series.length - 1].t);
  if (!end) return null;
  const target = end.getTime() - hours * 3600 * 1000;
  const first = parseTime(series[0].t);
  if (!first || first.getTime() > target + 15 * 60 * 1000) return null;
  let prev = null;
  for (let i = 0; i < series.length; i++) {
    const ti = parseTime(series[i].t);
    const vi = series[i].house;
    if (!ti || vi === null || vi === undefined || isNaN(vi)) continue;
    if (ti.getTime() === target) { prev = vi; break; }
    if (ti.getTime() > target) {
      if (i === 0) { prev = vi; break; }
      const t0 = parseTime(series[i - 1].t);
      const v0 = series[i - 1].house;
      if (!t0 || v0 === null || v0 === undefined || isNaN(v0)) { prev = vi; break; }
      const span = ti.getTime() - t0.getTime();
      const a = span <= 0 ? 1 : (target - t0.getTime()) / span;
      prev = v0 + a * (vi - v0);
      break;
    }
    prev = vi;
  }
  if (prev === null) return null;
  return Math.round((houseNow - prev) * 10) / 10;
}

function houseDelta(data, hours) {
  const cur = data.current || {};
  const key = hours === 1 ? "house_delta_1h" : "house_delta_3h";
  const v = cur[key];
  if (v !== null && v !== undefined && !isNaN(v)) return v;
  return seriesHouseDelta(data, hours);
}

function deltaColor(delta) {
  if (delta === null || delta === undefined || isNaN(delta)) return C.muted;
  if (delta > 0.049) return C.up;
  if (delta < -0.049) return C.down;
  return C.muted;
}

function deltaLine(delta, hours) {
  if (delta === null || delta === undefined || isNaN(delta)) return "";
  const hrs = hours === undefined ? 1 : hours;
  let arrow = "→";
  if (delta > 0.049) arrow = "▲";
  else if (delta < -0.049) arrow = "▼";
  const sign = delta > 0 ? "+" : "";
  return arrow + " " + sign + num(delta, 1) + "° за " + hrs + " ч";
}

// ---------- график (DrawContext) ----------
function toXY(values, x0, x1, yTop, yBottom, lo, hi) {
  const n = values.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const v = values[i];
    if (v === null || v === undefined || isNaN(v)) { pts.push(null); continue; }
    const x = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * (i / (n - 1));
    const y = yBottom - (yBottom - yTop) * ((v - lo) / (hi - lo));
    pts.push(new Point(x, y));
  }
  return pts;
}

function range(values, pad, minSpan) {
  const v = values.filter((x) => x !== null && x !== undefined && !isNaN(x));
  if (!v.length) return [0, 1];
  let lo = Math.min(...v), hi = Math.max(...v);
  if (hi - lo < minSpan) { const c = (lo + hi) / 2; lo = c - minSpan / 2; hi = c + minSpan / 2; }
  const p = (hi - lo) * pad;
  return [lo - p, hi + p];
}

// Кубические кривые Catmull-Rom → возвращает список сегментов [p1, c1, c2, p2].
function segments(pts) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    segs.push([
      p1,
      new Point(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6),
      new Point(p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6),
      p2,
    ]);
  }
  return segs;
}

function addSmooth(path, pts) {
  const clean = pts.filter((p) => p);
  if (!clean.length) return [];
  path.move(clean[0]);
  const segs = segments(clean);
  for (const s of segs) path.addCurve(s[3], s[1], s[2]);
  return clean;
}

function bezierPoint(s, t) {
  const u = 1 - t;
  const x = u * u * u * s[0].x + 3 * u * u * t * s[1].x + 3 * u * t * t * s[2].x + t * t * t * s[3].x;
  const y = u * u * u * s[0].y + 3 * u * u * t * s[1].y + 3 * u * t * t * s[2].y + t * t * t * s[3].y;
  return new Point(x, y);
}

// Плотная ломаная по гладкой кривой (для градиентной заливки).
function densify(pts, per) {
  const clean = pts.filter((p) => p);
  const out = [];
  if (!clean.length) return out;
  out.push(clean[0]);
  for (const s of segments(clean)) {
    for (let k = 1; k <= per; k++) out.push(bezierPoint(s, k / per));
  }
  return out;
}

// Обрезка многоугольника горизонтальной полосой yTop..yBottom.
function clipBand(poly, yTop, yBottom) {
  const clipEdge = (pts, inside, cross) => {
    const res = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ina = inside(a), inb = inside(b);
      if (ina) res.push(a);
      if (ina !== inb) res.push(cross(a, b));
    }
    return res;
  };
  const atY = (a, b, y) => new Point(a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y)), y);
  let p = clipEdge(poly, (q) => q.y >= yTop, (a, b) => atY(a, b, yTop));
  if (p.length < 3) return [];
  p = clipEdge(p, (q) => q.y <= yBottom, (a, b) => atY(a, b, yBottom));
  return p.length < 3 ? [] : p;
}

function fillPoly(ctx, poly, color) {
  if (poly.length < 3) return;
  const path = new Path();
  path.move(poly[0]);
  for (let i = 1; i < poly.length; i++) path.addLine(poly[i]);
  path.closeSubpath();
  ctx.addPath(path);
  ctx.setFillColor(color);
  ctx.fillPath();
}

// Градиент под линией дома: несколько вложенных заливок между линией и
// той же линией, сдвинутой вниз (и затухающей к основанию зоны).
// Мало крупных фигур — без «сетки» из мелких прямоугольников.
function shiftedDown(pts, depth, baseY) {
  return pts.map((p) => {
    const room = Math.max(0, baseY - p.y);
    return new Point(p.x, p.y + Math.min(depth, room));
  });
}

function fillBetween(ctx, upper, lower, color) {
  if (upper.length < 2 || lower.length < 2) return;
  const path = new Path();
  path.move(upper[0]);
  const segs = segments(upper);
  for (const s of segs) path.addCurve(s[3], s[1], s[2]);
  const rev = lower.slice().reverse();
  path.addLine(rev[0]);
  const rsegs = segments(rev);
  for (const s of rsegs) path.addCurve(s[3], s[1], s[2]);
  path.closeSubpath();
  ctx.addPath(path);
  ctx.setFillColor(color);
  ctx.fillPath();
}

function gradientUnder(ctx, pts, baseY, topY, hex, maxAlpha) {
  const clean = pts.filter((p) => p);
  if (clean.length < 2) return;
  const base = clean.map((p) => new Point(p.x, baseY));
  const maxDepth = Math.max(8, baseY - topY);
  // от дальней (слабой) к ближней (сильной)
  const layers = [];
  const nLayers = 9;
  for (let k = 0; k < nLayers; k++) {
    const frac = 1 - k / nLayers; // 1 = до основания, ближе к 0 = у линии
    layers.push({ depth: maxDepth * Math.pow(frac, 1.3), alpha: maxAlpha * (0.10 + 0.16 * (k / (nLayers - 1))) });
  }
  for (const L of layers) {
    const lower = L.depth >= maxDepth - 0.01 ? base : shiftedDown(clean, L.depth, baseY);
    fillBetween(ctx, clean, lower, col(hex, L.alpha));
  }
}

function strokeSmooth(ctx, pts, color, width) {
  const path = new Path();
  const clean = addSmooth(path, pts);
  if (clean.length < 2) return;
  ctx.addPath(path);
  ctx.setStrokeColor(color);
  ctx.setLineWidth(width);
  ctx.strokePath();
}

function dashedH(ctx, x0, x1, y, color, width, dash, gap) {
  ctx.setStrokeColor(color);
  ctx.setLineWidth(width);
  for (let x = x0; x < x1; x += dash + gap) {
    const p = new Path();
    p.move(new Point(x, y));
    p.addLine(new Point(Math.min(x + dash, x1), y));
    ctx.addPath(p);
    ctx.strokePath();
  }
}

function dashedPoly(ctx, pts, color, width, dash, gap) {
  // пунктир по ломаной (для ступенчатой установки)
  let carry = 0, on = true;
  ctx.setStrokeColor(color);
  ctx.setLineWidth(width);
  for (let i = 0; i < pts.length - 1; i++) {
    let a = pts[i], b = pts[i + 1];
    if (!a || !b) continue;
    let len = Math.hypot(b.x - a.x, b.y - a.y);
    let pos = 0;
    while (pos < len) {
      const segLen = (on ? dash : gap) - carry;
      const step = Math.min(segLen, len - pos);
      if (on && step > 0) {
        const t0 = pos / len, t1 = (pos + step) / len;
        const p = new Path();
        p.move(new Point(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0));
        p.addLine(new Point(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1));
        ctx.addPath(p);
        ctx.strokePath();
      }
      pos += step;
      carry += step;
      if (carry >= (on ? dash : gap) - 1e-6) { carry = 0; on = !on; }
    }
  }
}

function text(ctx, str, x, y, w, h, font, color, align) {
  ctx.setFont(font);
  ctx.setTextColor(color);
  if (align === "right") ctx.setTextAlignedRight();
  else if (align === "center") ctx.setTextAlignedCenter();
  else ctx.setTextAlignedLeft();
  ctx.drawTextInRect(str, new Rect(x, y, w, h));
}

function dot(ctx, p, r, color) {
  ctx.setFillColor(color);
  ctx.fillEllipse(new Rect(p.x - r, p.y - r, 2 * r, 2 * r));
}


const MSK_OFFSET_MS = 3 * 3600 * 1000;

function wholeHourTicks(series, stepHours) {
  const times = [];
  for (let i = 0; i < series.length; i++) {
    const d = parseTime(series[i].t);
    if (d) times.push(d.getTime());
  }
  if (times.length < 2) return [];
  const start = times[0], end = times[times.length - 1];
  let tick = Math.ceil(start / 3600000) * 3600000;
  while (tick <= end && (new Date(tick + MSK_OFFSET_MS).getUTCHours() % stepHours) !== 0) {
    tick += 3600000;
  }
  const out = [];
  while (tick <= end + 500) {
    if (tick >= start - 500) {
      out.push({ t: tick, h: new Date(tick + MSK_OFFSET_MS).getUTCHours() });
    }
    tick += stepHours * 3600000;
  }
  return out;
}

function xAtTime(tms, start, end, x0, x1) {
  if (end <= start) return (x0 + x1) / 2;
  return x0 + (x1 - x0) * ((tms - start) / (end - start));
}

function niceTicks(lo, hi, maxN) {
  const span = hi - lo;
  if (!(span > 0)) return [Math.round(((lo + hi) / 2) * 10) / 10];
  let step;
  if (span <= 2) step = 0.5;
  else if (span <= 5) step = 1;
  else if (span <= 10) step = 2;
  else if (span <= 20) step = 5;
  else step = 10;
  const first = Math.ceil((lo + 1e-6) / step) * step;
  const ticks = [];
  for (let v = first; v <= hi - 1e-6; v += step) ticks.push(Math.round(v * 10) / 10);
  return ticks.length ? ticks : [Math.round(((lo + hi) / 2) * 10) / 10];
}

function axisNum(v) {
  const digits = Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1;
  return num(v, digits);
}

function strokeV(ctx, x, y0, y1, color, width) {
  const p = new Path();
  p.move(new Point(x, y0));
  p.addLine(new Point(x, y1));
  ctx.addPath(p);
  ctx.setStrokeColor(color);
  ctx.setLineWidth(width);
  ctx.strokePath();
}

function fillBand(ctx, x0, x1, y0, y1, color) {
  const top = Math.min(y0, y1), bot = Math.max(y0, y1);
  if (bot - top < 0.5) return;
  const p = new Path();
  p.move(new Point(x0, top));
  p.addLine(new Point(x1, top));
  p.addLine(new Point(x1, bot));
  p.addLine(new Point(x0, bot));
  p.closeSubpath();
  ctx.addPath(p);
  ctx.setFillColor(color);
  ctx.fillPath();
}

// Две оси на одной плоскости: слева дом + коридор действующей цели (ступенька день/ночь); справа теплоноситель и установка.
function drawDualAxes(data, opts) {
  const ctx = new DrawContext();
  ctx.size = new Size(opts.w, opts.h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const series = data.series || [];
  const house = series.map((s) => s.house);
  const water = series.map((s) => s.water);
  const setp = series.map((s) => s.set);
  const target = data.target_house === undefined ? 23 : data.target_house;
  // Коридор — ступенькой по действующей цели (с 14.12.2026 21:50: день 22,5 / ночь 23,5, ±0,4; раньше 21,5 / 22,5); запасной вариант 22,6–23,4.
  const loS = series.map((s) => (s.lo === undefined || s.lo === null ? 22.6 : s.lo));
  const hiS = series.map((s) => (s.hi === undefined || s.hi === null ? 23.4 : s.hi));

  const showTimes = !!opts.showTimes;
  const labelH = showTimes ? 13 : 0;
  const padL = opts.scaleLabels ? 20 : 3;
  const padR = opts.scaleLabels ? 22 : 4;
  const top = 6;
  const x0 = padL, x1 = opts.w - padR;
  const plotBottom = opts.h - labelH - 1;
  if (plotBottom - top < 8 || series.length < 2) return ctx.getImage();

  const tStart = parseTime(series[0].t);
  const tEnd = parseTime(series[series.length - 1].t);
  const start = tStart ? tStart.getTime() : 0;
  const end = tEnd ? tEnd.getTime() : 1;

  const [hLo, hHi] = range(house.concat([target], loS, hiS), 0.14, 1.6);
  const [bLo, bHi] = range(water.concat(setp), 0.12, 8);
  const yH = (v) => plotBottom - (plotBottom - top) * ((v - hLo) / (hHi - hLo));
  const yB = (v) => plotBottom - (plotBottom - top) * ((v - bLo) / (bHi - bLo));

  const stepHours = opts.hourStep || 6;
  const ticks = wholeHourTicks(series, stepHours);

  if (P.grid) {
    for (const tk of ticks) {
      const x = xAtTime(tk.t, start, end, x0, x1);
      if (x >= x0 && x <= x1) strokeV(ctx, x, top, plotBottom, col(D.grid, D.gridA), 1);
    }
  }

  // Сегменты с одинаковым коридором: полоса + пунктир границ + линия цели посередине.
  let segStart = 0;
  for (let i = 1; i <= series.length; i++) {
    const endOfSeg = i === series.length || loS[i] !== loS[segStart] || hiS[i] !== hiS[segStart];
    if (!endOfSeg) continue;
    const tA = parseTime(series[segStart].t);
    const tB = i < series.length ? parseTime(series[i].t) : tEnd;
    const sx0 = tA ? Math.max(x0, xAtTime(tA.getTime(), start, end, x0, x1)) : x0;
    const sx1 = tB ? Math.min(x1, xAtTime(tB.getTime(), start, end, x0, x1)) : x1;
    const lo = loS[segStart], hi = hiS[segStart];
    const cTop = Math.max(top, Math.min(plotBottom, yH(hi)));
    const cBot = Math.max(top, Math.min(plotBottom, yH(lo)));
    if (cBot > cTop && sx1 > sx0) {
      fillBand(ctx, sx0, sx1, cTop, cBot, col(D.house, dark ? 0.16 : 0.10));
      dashedH(ctx, sx0, sx1, cTop, col(D.house, 0.28), 0.8, 3, 3);
      dashedH(ctx, sx0, sx1, cBot, col(D.house, 0.28), 0.8, 3, 3);
      const mid = (lo + hi) / 2;
      if (mid >= hLo && mid <= hHi) dashedH(ctx, sx0, sx1, yH(mid), col(D.target, D.targetA), 1, 4, 3);
    }
    segStart = i;
  }

  const wPts = toXY(water, x0, x1, top, plotBottom, bLo, bHi);
  const sPts = toXY(setp, x0, x1, top, plotBottom, bLo, bHi);
  const stepPts = [];
  for (let i = 0; i < sPts.length; i++) {
    if (!sPts[i]) continue;
    if (stepPts.length) stepPts.push(new Point(sPts[i].x, stepPts[stepPts.length - 1].y));
    stepPts.push(sPts[i]);
  }
  dashedPoly(ctx, stepPts, col(D.set, 0.95), 1.6, 5, 3);
  strokeSmooth(ctx, wPts, col(D.water), P.waterWidth);
  const wLast = wPts.filter((p) => p).pop();
  if (wLast) dot(ctx, wLast, 2.3, col(D.water));

  const hPts = toXY(house, x0, x1, top, plotBottom, hLo, hHi);
  strokeSmooth(ctx, hPts, col(D.house), P.houseWidth);
  const hLast = hPts.filter((p) => p).pop();
  if (hLast) { dot(ctx, hLast, 4.0, col(D.house, 0.25)); dot(ctx, hLast, 2.4, col(D.house)); }

  if (opts.scaleLabels) {
    const f = Font.mediumSystemFont(8);
    const minSep = 11;
    const place = (vals, yOf, x, w, color, align) => {
      const placed = [];
      for (const v of vals) {
        const y = yOf(v) - 5;
        if (y < top - 6 || y > plotBottom - 10) continue;
        if (placed.some((py) => Math.abs(py - y) < minSep)) continue;
        text(ctx, axisNum(v) + "°", x, y, w, 11, f, color, align);
        placed.push(y);
      }
    };
    place(niceTicks(hLo, hHi, 4), yH, 0, padL - 3, col(D.house, 0.92), "right");
    place(niceTicks(bLo, bHi, 4), yB, x1 + 3, padR - 3, col(D.water, 0.92), "left");
  }

  if (showTimes && tStart && tEnd) {
    const f = Font.mediumSystemFont(8);
    const lc = col(D.label);
    const tickH = 4;
    const labelW = 16;
    const placedX = [];
    for (const tk of ticks) {
      const x = xAtTime(tk.t, start, end, x0, x1);
      if (x < x0 - 0.5 || x > x1 + 0.5) continue;
      strokeV(ctx, x, plotBottom, plotBottom + tickH, lc, 1);
      // Подпись — только час без ведущего нуля и без :00 (4, 10, 16, 22).
      let lx = x - labelW / 2;
      if (lx < 0) lx = 0;
      if (lx + labelW > opts.w) lx = opts.w - labelW;
      const cx = lx + labelW / 2;
      if (placedX.some((px) => Math.abs(px - cx) < 13)) continue;
      text(ctx, String(tk.h), lx, plotBottom + 3, labelW, 10, f, lc, "center");
      placedX.push(cx);
    }
  }

  return ctx.getImage();
}

// opts: { w, h, mode: "spark" | "medium" | "large", showLegend, showTimes }
function drawChart(data, opts) {
  const ctx = new DrawContext();
  ctx.size = new Size(opts.w, opts.h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const series = data.series || [];
  const house = series.map((s) => s.house);
  const water = series.map((s) => s.water);
  const setp = series.map((s) => s.set);
  const target = data.target_house === undefined ? 23 : data.target_house;

  const labelH = opts.showTimes ? 14 : 0;
  const legendH = opts.showLegend ? 16 : 0;
  const padL = opts.scaleLabels ? 24 : 2;
  const padR = 8;
  const x0 = padL, x1 = opts.w - padR;
  const top = 6;

  if (opts.mode === "spark") {
    const bottom = opts.h - 4;
    const [lo, hi] = range(house.concat([target]), 0.2, 1.0);
    const pts = toXY(house, x0, x1, top, bottom, lo, hi);
    const ty = bottom - (bottom - top) * ((target - lo) / (hi - lo));
    dashedH(ctx, x0, x1, ty, col(D.target, D.targetA), 1, 3, 3);
    if (P.fill) gradientUnder(ctx, pts, bottom, top, D.house, 0.35);
    strokeSmooth(ctx, pts, col(D.house), Math.max(1.6, P.houseWidth - 0.2));
    const last = pts.filter((p) => p).pop();
    if (last) { dot(ctx, last, 3.6, col(D.house, 0.28)); dot(ctx, last, 2.2, col(D.house)); }
    return ctx.getImage();
  }

  if (opts.mode === "dual") return drawDualAxes(data, opts);

  // Две зоны: дом сверху (~60%), котёл снизу (~34%).
  const plotBottom = opts.h - labelH - legendH - 2;
  const plotH = plotBottom - top;
  const gap = Math.max(6, plotH * 0.06);
  const houseTop = top;
  const houseBottom = top + (plotH - gap) * 0.6;
  const boilerTop = houseBottom + gap;
  const boilerBottom = plotBottom;

  // мягкая сетка: вертикальные линии каждые 6 ч
  const n = series.length;
  if (n > 1 && P.grid) {
    const gStep = Math.max(1, Math.round((n - 1) / 4));
    for (let i = 0; i < n; i += gStep) {
      const x = x0 + (x1 - x0) * (i / (n - 1));
      const p = new Path();
      p.move(new Point(x, top));
      p.addLine(new Point(x, plotBottom));
      ctx.addPath(p);
      ctx.setStrokeColor(col(D.grid, D.gridA));
      ctx.setLineWidth(1);
      ctx.strokePath();
    }
  }
  // разделитель зон
  const dv = new Path();
  dv.move(new Point(x0, houseBottom + gap / 2));
  dv.addLine(new Point(x1, houseBottom + gap / 2));
  ctx.addPath(dv);
  ctx.setStrokeColor(col(D.divider, D.dividerA));
  ctx.setLineWidth(1);
  ctx.strokePath();

  // --- зона дома ---
  const [hLo, hHi] = range(house.concat([target]), 0.18, 1.2);
  const hPts = toXY(house, x0, x1, houseTop + 4, houseBottom - 3, hLo, hHi);
  const yOf = (v, lo, hi, yTop, yBottom) => yBottom - (yBottom - yTop) * ((v - lo) / (hi - lo));
  const ty = yOf(target, hLo, hHi, houseTop + 4, houseBottom - 3);
  dashedH(ctx, x0, x1, ty, col(D.target, D.targetA), 1, 4, 3);
  if (P.fill) gradientUnder(ctx, hPts, houseBottom, houseTop, D.house, dark ? 0.42 : 0.32);
  strokeSmooth(ctx, hPts, col(D.house), P.houseWidth);
  const hLast = hPts.filter((p) => p).pop();
  if (hLast) { dot(ctx, hLast, 4.2, col(D.house, 0.25)); dot(ctx, hLast, 2.6, col(D.house)); }

  // --- зона котла ---
  const bVals = water.concat(setp);
  const [bLo, bHi] = range(bVals, 0.15, 6);
  const wPts = toXY(water, x0, x1, boilerTop + 3, boilerBottom - 3, bLo, bHi);
  const sPts = toXY(setp, x0, x1, boilerTop + 3, boilerBottom - 3, bLo, bHi);
  // установка — ступенькой
  const stepPts = [];
  for (let i = 0; i < sPts.length; i++) {
    if (!sPts[i]) continue;
    if (stepPts.length) stepPts.push(new Point(sPts[i].x, stepPts[stepPts.length - 1].y));
    stepPts.push(sPts[i]);
  }
  dashedPoly(ctx, stepPts, col(D.set, 0.95), 1.8, 5, 3);
  strokeSmooth(ctx, wPts, col(D.water), P.waterWidth);
  const wLast = wPts.filter((p) => p).pop();
  if (wLast) dot(ctx, wLast, 2.6, col(D.water));

  // подписи шкал слева
  if (opts.scaleLabels) {
    const f = Font.mediumSystemFont(9);
    const lc = col(D.label);
    text(ctx, num(target, 0) + "°", 0, ty - 6, padL - 4, 12, f, col(D.house, 0.9), "right");
    const sLast = setp.filter((v) => v !== null && v !== undefined).pop();
    if (sLast !== undefined) {
      const sy = yOf(sLast, bLo, bHi, boilerTop + 3, boilerBottom - 3);
      text(ctx, num(sLast, 0) + "°", 0, sy - 6, padL - 4, 12, f, col(D.set, 0.95), "right");
    }
  }

  // время по оси X
  if (opts.showTimes && n > 1) {
    const f = Font.mediumSystemFont(9);
    const lc = col(D.label);
    const y = plotBottom + 2;
    const tickN = opts.timeTicks === 3 ? 3 : 5;
    const idxs = [];
    for (let k = 0; k < tickN; k++) idxs.push(Math.round(k * (n - 1) / (tickN - 1)));
    for (const i of idxs) {
      const x = x0 + (x1 - x0) * (i / (n - 1));
      const t = hhmm(parseTime(series[i].t));
      if (i === 0) text(ctx, t, x, y, 40, 12, f, lc, "left");
      else if (i === n - 1) text(ctx, t, x - 40, y, 40, 12, f, lc, "right");
      else text(ctx, t, x - 20, y, 40, 12, f, lc, "center");
    }
  }

  // легенда
  if (opts.showLegend) {
    const f = Font.mediumSystemFont(10);
    const lc = col(D.label);
    const y = opts.h - legendH + 3;
    const items = [
      ["Дом", D.house, false],
      ["Теплоноситель", D.water, false],
      ["Установка", D.set, true],
    ];
    let total = 0;
    const widths = items.map((it) => it[0].length * 5.6 + 18);
    total = widths.reduce((a, b) => a + b, 0) + 10 * (items.length - 1);
    let x = (opts.w - total) / 2;
    items.forEach((it, k) => {
      if (it[2]) dashedH(ctx, x, x + 12, y + 6, col(it[1]), 2, 3, 2);
      else {
        const p = new Path();
        p.move(new Point(x, y + 6));
        p.addLine(new Point(x + 12, y + 6));
        ctx.addPath(p);
        ctx.setStrokeColor(col(it[1]));
        ctx.setLineWidth(2.4);
        ctx.strokePath();
      }
      text(ctx, it[0], x + 16, y, widths[k] - 14, 13, f, lc, "left");
      x += widths[k] + 10;
    });
  }
  return ctx.getImage();
}

// ---------- сборка виджета ----------
function addLabelValue(stack, label, value, color, size) {
  const row = stack.addStack();
  row.centerAlignContent();
  const l = row.addText(label);
  l.font = Font.systemFont(size);
  l.textColor = C.muted;
  row.addSpacer();
  const v = row.addText(value);
  v.font = Font.semiboldRoundedSystemFont(size + 1);
  v.textColor = color || C.text;
}

function statusLine(updated, offline) {
  if (offline) {
    const a = ageText(updated);
    return a ? "нет связи · " + a : "нет связи";
  }
  return "обновлено " + hhmm(updated);
}

function setBackground(w) {
  const g = new LinearGradient();
  g.colors = [C.bgTop, C.bgBottom];
  g.locations = [0, 1];
  g.startPoint = new Point(0, 0);
  g.endPoint = new Point(STYLE === "B" ? 0 : 0.6, 1);
  w.backgroundGradient = g;
}

function txt(stack, s, font, color, align) {
  const t = stack.addText(s);
  t.font = font;
  t.textColor = color;
  if (align === "right") t.rightAlignText();
  return t;
}

function noDataWidget(w) {
  w.setPadding(14, 14, 14, 14);
  txt(w, "Дом и котёл", Font.semiboldSystemFont(13), C.muted);
  w.addSpacer();
  txt(w, "нет связи", Font.semiboldSystemFont(18), C.offline);
  txt(w, "данных пока нет", Font.systemFont(12), C.muted);
  w.addSpacer();
}

// Плитка значения (для C и для крупных значений A)
function tile(parent, label, value, color, opts) {
  opts = opts || {};
  const c = parent.addStack();
  c.layoutVertically();
  c.setPadding(opts.padV || 6, opts.padH || 9, opts.padV || 6, opts.padH || 9);
  c.cornerRadius = opts.radius || 12;
  c.backgroundColor = C.tile;
  txt(c, label, Font.systemFont(opts.labelSize || 10), C.muted);
  c.addSpacer(1);
  txt(c, value, Font.semiboldRoundedSystemFont(opts.valueSize || 18), color);
  return c;
}

function metricColumn(parent, label, value, color, labelSize, valueSize) {
  const m = parent.addStack();
  m.layoutVertically();
  txt(m, label, Font.systemFont(labelSize), C.muted, "right");
  txt(m, value, STYLE === "B" ? Font.mediumSystemFont(valueSize) : Font.semiboldRoundedSystemFont(valueSize), color, "right");
}


function addMetricGrid(parent, items, opts) {
  opts = opts || {};
  const col = parent.addStack();
  col.layoutVertically();
  col.spacing = opts.rowGap || 6;
  for (let r = 0; r < 2; r++) {
    const row = col.addStack();
    row.spacing = opts.colGap || 8;
    for (let c = 0; c < 2; c++) {
      const it = items[r * 2 + c];
      const cell = row.addStack();
      cell.layoutVertically();
      if (opts.tile) {
        cell.backgroundColor = C.tile;
        cell.cornerRadius = 10;
        cell.setPadding(6, 7, 6, 7);
      }
      txt(cell, it[0], Font.systemFont(opts.labelSize || 9), C.muted);
      txt(cell, it[1], Font.semiboldRoundedSystemFont(opts.valueSize || 14), it[2]);
    }
  }
  return col;
}

// ===================== Стиль A: тёмный градиент, крупная цифра =====================
function layoutA(w, data, offline, family) {
  const cur = data.current || {};
  const updated = parseTime(data.updated);
  const arrow = trendArrow(cur.house_delta_3h);
  const bigFont = (s) => Font.boldRoundedSystemFont(s);

  if (family === "small") {
    w.setPadding(12, 13, 10, 13);
    const head = w.addStack();
    txt(head, "ДОМ", Font.semiboldSystemFont(11), C.muted);
    head.addSpacer();
    txt(head, offline ? "нет связи" : hhmm(updated), Font.systemFont(10), offline ? C.offline : C.muted);
    const big = w.addStack();
    big.bottomAlignContent();
    txt(big, deg(cur.house), bigFont(36), C.text);
    big.addSpacer(4);
    txt(big, arrow, Font.semiboldSystemFont(20), C.house);
    txt(w, "улица " + deg(cur.outdoor) + "  ·  котёл " + deg(cur.water, 0), Font.systemFont(11), C.muted);
    w.addSpacer(4);
    w.addImage(drawChart(data, { w: 132, h: 40, mode: "spark" })).applyFittingContentMode();
    return;
  }

  if (family === "large") {
    w.setPadding(14, 14, 12, 14);
    const CW = 154, CH = 328, LW = 148;
    const d1 = houseDelta(data, 1);
    const dLine = deltaLine(d1, 1);
    const row = w.addStack();
    row.topAlignContent();
    const left = row.addStack();
    left.layoutVertically();
    left.size = new Size(LW, CH);
    const head = left.addStack();
    txt(head, "ДОМ И КОТЁЛ", Font.semiboldSystemFont(11), C.muted);
    left.addSpacer(6);
    txt(left, deg(cur.house), bigFont(52), C.text);
    if (dLine) {
      left.addSpacer(2);
      txt(left, dLine, Font.systemFont(12), deltaColor(d1));
    }
    left.addSpacer();
    addMetricGrid(left, [
      ["Улица", deg(cur.outdoor), C.text],
      ["Влажность", pct(cur.humidity), C.humidity],
      ["Теплонос.", deg(cur.water, 0), C.water],
      ["Установка", deg(cur.set, 0), C.set],
    ], { labelSize: 10, valueSize: 18, rowGap: 10, colGap: 10 });
    left.addSpacer();
    const stL = txt(left, statusLine(updated, offline), Font.systemFont(10), offline ? C.offline : C.muted);
    stL.lineLimit = 1;
    row.addSpacer(8);
    const imgL = row.addImage(drawChart(data, { w: CW, h: CH, mode: "dual", showTimes: true, hourStep: 3, scaleLabels: true }));
    imgL.imageSize = new Size(CW, CH);
    imgL.resizable = false;
    return;
  }

  // medium: слева температура, дельта и сетка 2×2; справа график на всю высоту
  w.setPadding(10, 12, 10, 10);
  const CW = 178, CH = 138, LW = 132;
  const d1m = houseDelta(data, 1);
  const dLineM = deltaLine(d1m, 1);
  const row = w.addStack();
  row.topAlignContent();
  const left = row.addStack();
  left.layoutVertically();
  left.size = new Size(LW, CH);
  txt(left, deg(cur.house), bigFont(36), C.text);
  if (dLineM) {
    left.addSpacer(1);
    txt(left, dLineM, Font.systemFont(10), deltaColor(d1m));
  }
  left.addSpacer(8);
  addMetricGrid(left, [
    ["Улица", deg(cur.outdoor), C.text],
    ["Влажность", pct(cur.humidity), C.humidity],
    ["Теплонос.", deg(cur.water, 0), C.water],
    ["Установка", deg(cur.set, 0), C.set],
  ], { labelSize: 9, valueSize: 14, rowGap: 6, colGap: 8 });
  left.addSpacer();
  const st = txt(left, statusLine(updated, offline), Font.systemFont(9), offline ? C.offline : C.muted);
  st.lineLimit = 1;
  row.addSpacer(6);
  const img = row.addImage(drawChart(data, { w: CW, h: CH, mode: "dual", showTimes: true, hourStep: 6, scaleLabels: true }));
  img.imageSize = new Size(CW, CH);
  img.resizable = false;
}

// ===================== Стиль B: минимальный светлый, тонкие линии =====================
function layoutB(w, data, offline, family) {
  const cur = data.current || {};
  const updated = parseTime(data.updated);
  const arrow = trendArrow(cur.house_delta_3h);
  const hairline = new Color("#000000", 0.08);

  if (family === "small") {
    w.setPadding(13, 14, 12, 14);
    txt(w, "Дом", Font.mediumSystemFont(12), C.muted);
    const big = w.addStack();
    big.bottomAlignContent();
    txt(big, deg(cur.house), Font.lightSystemFont(40), C.text);
    big.addSpacer(3);
    txt(big, arrow, Font.regularSystemFont(18), C.muted);
    w.addSpacer();
    w.addImage(drawChart(data, { w: 130, h: 34, mode: "spark" })).applyFittingContentMode();
    w.addSpacer(4);
    txt(w, offline ? statusLine(updated, true) : "улица " + deg(cur.outdoor), Font.systemFont(11), offline ? C.offline : C.muted);
    return;
  }

  if (family === "large") {
    w.setPadding(18, 20, 14, 20);
    const head = w.addStack();
    txt(head, "Дом и котёл", Font.mediumSystemFont(13), C.muted);
    head.addSpacer();
    txt(head, statusLine(updated, offline), Font.systemFont(11), offline ? C.offline : C.muted);
    w.addSpacer(4);
    const big = w.addStack();
    big.bottomAlignContent();
    txt(big, deg(cur.house), Font.lightSystemFont(64), C.text);
    big.addSpacer(8);
    txt(big, arrow + "  " + deltaText(cur.house_delta_3h), Font.regularSystemFont(14), C.muted);
    w.addSpacer(8);
    const lineCtx = new DrawContext();
    lineCtx.size = new Size(298, 1);
    lineCtx.opaque = false;
    lineCtx.setFillColor(hairline);
    lineCtx.fillRect(new Rect(0, 0, 298, 1));
    const line = w.addImage(lineCtx.getImage());
    line.imageSize = new Size(298, 1);
    w.addSpacer(8);
    const row = w.addStack();
    const cols = [["Улица", deg(cur.outdoor), C.text], ["Теплоноситель", deg(cur.water, 0), C.water],
                  ["Установка", deg(cur.set, 0), C.set],
                  ["Влажность", pct(cur.humidity), C.humidity]];
    cols.forEach((c, i) => {
      if (i) row.addSpacer();
      const s = row.addStack();
      s.layoutVertically();
      txt(s, c[0], Font.systemFont(11), C.muted);
      txt(s, c[1], Font.regularSystemFont(22), c[2]);
    });
    w.addSpacer(10);
    w.addImage(drawChart(data, { w: 298, h: 150, mode: "large", showLegend: true, showTimes: true, timeTicks: 5, scaleLabels: true })).applyFittingContentMode();
    return;
  }

  // medium
  w.setPadding(12, 16, 8, 16);
  const head = w.addStack();
  txt(head, "Дом и котёл", Font.mediumSystemFont(12), C.muted);
  head.addSpacer();
  txt(head, statusLine(updated, offline), Font.systemFont(10), offline ? C.offline : C.muted);
  const main = w.addStack();
  main.bottomAlignContent();
  const leftCol = main.addStack();
  leftCol.layoutVertically();
  const big = leftCol.addStack();
  big.bottomAlignContent();
  txt(big, deg(cur.house), Font.lightSystemFont(40), C.text);
  big.addSpacer(4);
  txt(big, arrow, Font.regularSystemFont(16), C.muted);
  txt(leftCol, deltaText(cur.house_delta_3h), Font.systemFont(11), C.muted);
  main.addSpacer();
  metricColumn(main, "Улица", deg(cur.outdoor), C.text, 10, 15);
  main.addSpacer(14);
  metricColumn(main, "Теплонос.", deg(cur.water, 0), C.water, 10, 15);
  main.addSpacer(14);
  metricColumn(main, "Установка", deg(cur.set, 0), C.set, 10, 15);
  w.addSpacer(4);
  w.addImage(drawChart(data, { w: 306, h: 70, mode: "medium", showLegend: false, showTimes: true, timeTicks: 5, scaleLabels: true })).applyFittingContentMode();
}

// ===================== Стиль C: дашборд с плитками =====================
function layoutC(w, data, offline, family) {
  const cur = data.current || {};
  const updated = parseTime(data.updated);
  const arrow = trendArrow(cur.house_delta_3h);

  if (family === "small") {
    w.setPadding(10, 10, 10, 10);
    const r1 = w.addStack();
    r1.spacing = 6;
    tile(r1, "Дом " + arrow, deg(cur.house), C.house, { valueSize: 22 });
    w.addSpacer(6);
    const r2 = w.addStack();
    r2.spacing = 6;
    tile(r2, "Улица", deg(cur.outdoor), C.text, { valueSize: 15 });
    tile(r2, "Котёл", deg(cur.water, 0), C.water, { valueSize: 15 });
    w.addSpacer(6);
    w.addImage(drawChart(data, { w: 138, h: 30, mode: "spark" })).applyFittingContentMode();
    return;
  }

  if (family === "large") {
    w.setPadding(14, 14, 12, 14);
    const head = w.addStack();
    txt(head, "ДОМ И КОТЁЛ", Font.semiboldSystemFont(12), C.muted);
    head.addSpacer();
    txt(head, statusLine(updated, offline), Font.systemFont(11), offline ? C.offline : C.muted);
    w.addSpacer(8);
    // сетка плиток 2 × 2 (или 3 + 2)
    const row1 = w.addStack();
    row1.spacing = 8;
    tile(row1, "Дом " + arrow, deg(cur.house), C.house, { labelSize: 12, valueSize: 34, padV: 8, padH: 12, radius: 14 });
    row1.addSpacer();
    const d = row1.addStack();
    d.layoutVertically();
    d.setPadding(8, 12, 8, 12);
    d.cornerRadius = 14;
    d.backgroundColor = C.tile;
    txt(d, "За 3 часа", Font.systemFont(12), C.muted);
    d.addSpacer(1);
    txt(d, (cur.house_delta_3h > 0 ? "+" : "") + num(cur.house_delta_3h, 1) + "°", Font.semiboldRoundedSystemFont(34), C.text);
    w.addSpacer(8);
    const row2 = w.addStack();
    row2.spacing = 8;
    tile(row2, "Улица", deg(cur.outdoor), C.text, { labelSize: 11, valueSize: 22, radius: 14 });
    tile(row2, "Теплонос.", deg(cur.water, 0), C.water, { labelSize: 11, valueSize: 22, radius: 14 });
    tile(row2, "Установка", deg(cur.set, 0), C.set, { labelSize: 11, valueSize: 22, radius: 14 });
    tile(row2, "Влажность", pct(cur.humidity), C.humidity, { labelSize: 11, valueSize: 22, radius: 14 });
    w.addSpacer(8);
    w.addImage(drawChart(data, { w: 310, h: 150, mode: "large", showLegend: true, showTimes: true, timeTicks: 5, scaleLabels: true })).applyFittingContentMode();
    return;
  }

  // medium: слева плитки 2×2, справа компактный двухзонный график
  w.setPadding(10, 10, 8, 10);
  const row = w.addStack();
  row.spacing = 8;

  const tiles = row.addStack();
  tiles.layoutVertically();
  tiles.spacing = 6;
  const t1 = tiles.addStack();
  t1.spacing = 6;
  tile(t1, "Дом " + arrow, deg(cur.house), C.house, { valueSize: 22, padV: 5, padH: 8 });
  tile(t1, "Улица", deg(cur.outdoor), C.text, { valueSize: 18, padV: 5, padH: 8 });
  const t2 = tiles.addStack();
  t2.spacing = 6;
  tile(t2, "Теплонос.", deg(cur.water, 0), C.water, { valueSize: 18, padV: 5, padH: 8 });
  tile(t2, "Установка", deg(cur.set, 0), C.set, { valueSize: 18, padV: 5, padH: 8 });
  const stt = txt(tiles, statusLine(updated, offline), Font.systemFont(9), offline ? C.offline : C.muted);
  stt.lineLimit = 1;

  const chartCol = row.addStack();
  chartCol.layoutVertically();
  chartCol.addSpacer();
  chartCol.addImage(drawChart(data, { w: 172, h: 136, mode: "medium", showLegend: false, showTimes: true, timeTicks: 3, scaleLabels: true })).applyFittingContentMode();
  chartCol.addSpacer();
}

async function build() {
  const { data, offline } = await loadData();
  const w = new ListWidget();
  setBackground(w);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  w.url = DATA_URL;

  let family = config.runsInWidget ? (config.widgetFamily || "medium") : "medium";
  if (family !== "small" && family !== "large") family = "medium";

  if (!data) {
    noDataWidget(w);
    return w;
  }
  if (STYLE === "B") layoutB(w, data, offline, family);
  else if (STYLE === "C") layoutC(w, data, offline, family);
  else layoutA(w, data, offline, family);
  return w;
}

const widget = await build();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();

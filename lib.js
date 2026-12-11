(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.GraphLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  function parsePoints(text) {
    // rows split on newlines or semicolons, columns on commas or spaces
    var lines = String(text).split(/[\n;]+/), pts = [], bad = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var parts = line.split(/[,\t ]+/).filter(function (s) { return s !== ''; });
      if (parts.length < 2) { bad.push(line); continue; }
      var x = Number(parts[0].replace(',', '.')), y = Number(parts[1].replace(',', '.'));
      if (!isFinite(x) || !isFinite(y)) { bad.push(line); continue; }
      pts.push({ x: x, y: y });
    }
    return { ok: bad.length === 0, points: pts, bad: bad };
  }

  function bounds(points) {
    if (!points.length) return null;
    var xs = points.map(function (p) { return p.x; }), ys = points.map(function (p) { return p.y; });
    return {
      xMin: Math.min.apply(null, xs), xMax: Math.max.apply(null, xs),
      yMin: Math.min.apply(null, ys), yMax: Math.max.apply(null, ys)
    };
  }

  // round tick step: 1, 2, 2.5 or 5 times a power of ten
  function niceStep(span, target) {
    if (!(span > 0)) return 1;
    var raw = span / Math.max(1, target);
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var norm = raw / mag;
    var mult = norm <= 1 ? 1 : (norm <= 2 ? 2 : (norm <= 2.5 ? 2.5 : (norm <= 5 ? 5 : 10)));
    return mult * mag;
  }

  function niceTicks(min, max, target) {
    if (!(max > min)) return [min];
    var step = niceStep(max - min, target || 5);
    var start = Math.ceil(min / step - 1e-9) * step;
    var out = [];
    for (var v = start; v <= max + step * 1e-9; v += step) {
      out.push(Math.abs(v) < step * 1e-9 ? 0 : Math.round(v / step) * step);
    }
    return out;
  }

  // axis limits grown out to the next tick so the grid is tidy
  function paddedBounds(b, target) {
    if (!b) return null;
    // grow each end out to the next tick on the same grid the axis uses, so the grid is tidy
    var xStep = niceStep(b.xMax - b.xMin, target || 5);
    var yStep = niceStep(b.yMax - b.yMin, target || 5);
    var xLo = Math.floor(b.xMin / xStep + 1e-9) * xStep, xHi = Math.ceil(b.xMax / xStep - 1e-9) * xStep;
    var yLo = Math.floor(b.yMin / yStep + 1e-9) * yStep, yHi = Math.ceil(b.yMax / yStep - 1e-9) * yStep;
    if (xHi === xLo) { xLo -= 1; xHi += 1; }
    if (yHi === yLo) { yLo -= 1; yHi += 1; }
    return { xMin: xLo, xMax: xHi, yMin: yLo, yMax: yHi };
  }

  function scale(value, dMin, dMax, pMin, pMax) {
    if (dMax === dMin) return (pMin + pMax) / 2;
    return pMin + (value - dMin) * (pMax - pMin) / (dMax - dMin);
  }

  function layout(points, width, height, pad) {
    pad = pad === undefined ? 44 : pad;
    var b = paddedBounds(bounds(points));
    if (!b) return null;
    return {
      bounds: b,
      width: width, height: height, pad: pad,
      xTicks: niceTicks(b.xMin, b.xMax, 5),
      yTicks: niceTicks(b.yMin, b.yMax, 5),
      toPx: function (x, y) {
        return {
          px: scale(x, b.xMin, b.xMax, pad, width - pad),
          py: scale(y, b.yMin, b.yMax, height - pad, pad)
        };
      }
    };
  }

  function regression(points) {
    if (!points || points.length < 2) return { ok: false, reason: 'need at least two points' };
    var n = points.length, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (var i = 0; i < n; i++) {
      var p = points[i];
      sx += p.x; sy += p.y; sxx += p.x * p.x; sxy += p.x * p.y; syy += p.y * p.y;
    }
    var den = n * sxx - sx * sx;
    if (Math.abs(den) < 1e-12) return { ok: false, reason: 'all x values are the same: no straight line fits' };
    var m = (n * sxy - sx * sy) / den;
    var b = (sy - m * sx) / n;
    var rDen = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
    var r = rDen === 0 ? null : (n * sxy - sx * sy) / rDen;
    return { ok: true, m: m, b: b, r: r, r2: r === null ? null : r * r, n: n };
  }

  function predict(m, b, x) { return m * x + b; }

  function residuals(points, m, b) {
    if (!points || !points.length) return null;
    var sse = 0, worst = 0, sumAbs = 0;
    for (var i = 0; i < points.length; i++) {
      var e = points[i].y - predict(m, b, points[i].x);
      sse += e * e; sumAbs += Math.abs(e);
      if (Math.abs(e) > Math.abs(worst)) worst = e;
    }
    return { sse: sse, rmse: Math.sqrt(sse / points.length), meanAbs: sumAbs / points.length, worst: worst };
  }

  function interceptX(m, b) {
    if (!m) return null;
    return -b / m;
  }

  function fmtTick(v) {
    if (v === 0) return '0';
    var a = Math.abs(v);
    if (a >= 1e5 || a < 1e-3) return v.toExponential(1).replace('e+', 'e');
    return String(Math.round(v * 1000) / 1000);
  }

  return {
    parsePoints: parsePoints, bounds: bounds, niceStep: niceStep, niceTicks: niceTicks,
    paddedBounds: paddedBounds, scale: scale, layout: layout, regression: regression,
    predict: predict, residuals: residuals, interceptX: interceptX, fmtTick: fmtTick
  };
});

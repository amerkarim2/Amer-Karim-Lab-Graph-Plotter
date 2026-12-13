import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const G = require("../lib.js");

const near = (got, want, tol, msg) => assert.ok(Math.abs(got - want) <= tol, `${msg || ""} got ${got}, wanted ${want} ± ${tol}`);

test("reading the points a student types in", () => {
  const r = G.parsePoints("1 2\n3 4\n5 6");
  assert.equal(r.ok, true);
  assert.deepEqual(r.points, [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }]);
  assert.deepEqual(G.parsePoints("0,1; 2,3").points, [{ x: 0, y: 1 }, { x: 2, y: 3 }], "commas and semicolons");
  assert.deepEqual(G.parsePoints("0\t1").points, [{ x: 0, y: 1 }], "tab separated");
  assert.deepEqual(G.parsePoints("").points, []);
});

test("a line that is not two numbers is reported, not silently dropped", () => {
  const r = G.parsePoints("1 2\nbanana\n3 4");
  assert.equal(r.ok, false);
  assert.deepEqual(r.bad, ["banana"]);
  assert.equal(r.points.length, 2, "the good rows are still kept");
  assert.equal(G.parsePoints("1 2 3").ok, true, "a third column is ignored");
  assert.equal(G.parsePoints("1 x").ok, false);
});

test("the bounds of the data", () => {
  assert.deepEqual(G.bounds([{ x: 1, y: -2 }, { x: 5, y: 8 }]), { xMin: 1, xMax: 5, yMin: -2, yMax: 8 });
  assert.equal(G.bounds([]), null);
});

test("tick steps are round numbers", () => {
  assert.equal(G.niceStep(10, 5), 2);
  assert.equal(G.niceStep(1, 5), 0.2);
  assert.equal(G.niceStep(100, 5), 20);
  assert.equal(G.niceStep(0, 5), 1, "no span still gives a usable step");
});

test("ticks land on round values", () => {
  assert.deepEqual(G.niceTicks(0, 10, 5), [0, 2, 4, 6, 8, 10]);
  assert.deepEqual(G.niceTicks(-3, 3, 5), [-2, 0, 2], "a step of 2 is the roundest fit for this span");
  assert.deepEqual(G.niceTicks(-3, 3, 7), [-3, -2, -1, 0, 1, 2, 3]);
  assert.deepEqual(G.niceTicks(5, 5, 5), [5], "a single value still gets a tick");
});

test("the axis is grown out to the ticks so the grid is tidy", () => {
  const b = G.paddedBounds({ xMin: 0.13, xMax: 0.87, yMin: 2.2, yMax: 3.1 });
  assert.ok(b.xMin <= 0.13 && b.xMax >= 0.87);
  assert.ok(b.yMin <= 2.2 && b.yMax >= 3.1);
  assert.ok(b.xMin === 0 || Math.abs(b.xMin / 0.2 - Math.round(b.xMin / 0.2)) < 1e-9, `xMin ${b.xMin} should sit on a tick`);
});

test("the best-fit line", () => {
  const r = G.regression([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }, { x: 3, y: 7 }]);
  assert.equal(r.ok, true);
  near(r.m, 2, 1e-12, "slope");
  near(r.b, 1, 1e-12, "intercept");
  near(r.r, 1, 1e-12, "a perfect fit");
  near(r.r2, 1, 1e-12);
  assert.equal(r.n, 4);
});

test("a line through points that do not sit on it", () => {
  const r = G.regression([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 5 }]);
  near(r.m, 1.5, 1e-12);
  near(r.b, 2 / 3, 1e-12);
  assert.ok(r.r < 1 && r.r > 0.9, "close but not perfect");
  const res = G.residuals([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 5 }], r.m, r.b);
  near(res.rmse, Math.sqrt((1 / 36 + 1 / 9 + 1 / 36) / 3), 1e-12);
  near(res.worst, 1 / 3, 1e-12);
});

test("lines that cannot be fitted are refused", () => {
  assert.equal(G.regression([{ x: 1, y: 2 }]).ok, false, "one point is not a line");
  const vert = G.regression([{ x: 2, y: 1 }, { x: 2, y: 5 }]);
  assert.equal(vert.ok, false);
  assert.match(vert.reason, /متساوية/);
});

test("a flat line has no correlation to report", () => {
  const flat = G.regression([{ x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }]);
  assert.equal(flat.ok, true);
  near(flat.m, 0, 1e-12);
  near(flat.b, 4, 1e-12);
  assert.equal(flat.r, null, "r is undefined for a flat line, not 0");
});

test("reading a value off the fitted line", () => {
  assert.equal(G.predict(2, 1, 3), 7);
  near(G.interceptX(2, -4), 2, 1e-12);
  assert.equal(G.interceptX(0, 5), null, "a flat line never crosses the axis");
});

test("the pixel mapping", () => {
  near(G.scale(0, 0, 10, 44, 356), 44, 1e-9);
  near(G.scale(10, 0, 10, 44, 356), 356, 1e-9);
  near(G.scale(5, 0, 10, 44, 356), 200, 1e-9);
  near(G.scale(5, 3, 3, 0, 100), 50, 1e-9, "a zero span maps to the middle");
  const L = G.layout([{ x: 0, y: 0 }, { x: 10, y: 20 }], 400, 300);
  const corner = L.toPx(0, 0);
  assert.ok(corner.px >= 44 && corner.px <= 400 - 44);
  assert.ok(corner.py >= 44 && corner.py <= 300 - 44);
  assert.equal(G.layout([], 400, 300), null);
});

test("tick labels", () => {
  assert.equal(G.fmtTick(0), "0");
  assert.equal(G.fmtTick(0.30000000000000004), "0.3");
  assert.equal(G.fmtTick(1e5), "1.0e5");
});

test("the page loads the same library the tests run", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const lib = readFileSync(new URL("../lib.js", import.meta.url), "utf8");
  assert.match(html, /<script src="lib\.js"><\/script>/);
  assert.match(lib, /root\.GraphLib = api/);
  for (const fn of ["parsePoints", "layout", "regression", "residuals"]) {
    assert.match(html, new RegExp("GraphLib\\." + fn + "\\("), `page never calls GraphLib.${fn}`);
  }
  assert.match(html, /Amer Karim/);
});

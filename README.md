# Amer Karim — Lab Graph Plotter

The page is Arabic throughout: heading, labels, hints, card captions, the result rows and every refusal
message. Only the axis names, the numbers and the fitted line stay Latin, inside left-to-right spans.

Type the readings from a physics practical and the page draws them with a
best-fit straight line, then gives the slope, the intercept, how good the fit
is, and the leftover error at each point.

Live page: <https://amerkarim2.github.io/Amer-Karim-Lab-Graph-Plotter/>

## What it does

- draws the points on axes with round tick values, the way graph paper is ruled;
- fits the least-squares line and draws it over the points;
- reports the gradient and the intercept (the two numbers a practical write-up
  asks for), r and r², the root-mean-square and worst residual, and where the
  line crosses the x-axis;
- grows the axis out to whole ticks so the grid is not ragged at the edges.

## What it does not do

Straight lines only. It will not fit a curve, and it does not draw error bars.
If every reading has the same x, there is no line to fit and the page says so
instead of printing a made-up slope.

## Why the numbers can be trusted

`lib.js` holds the maths and is loaded by both the page and the test suite. The
suite checks the parser (spaces, tabs, commas, semicolons, and lines that are
not two numbers being reported back), the tick steps and tick values, the axis
being grown out to whole ticks, a perfect fit (gradient 2, intercept 1, r = 1),
a fit through points that do not sit on a line (gradient 1.5, intercept 2/3,
with the residuals worked out by hand), a vertical set of readings and a single
point both being refused, and a flat line reporting r as undefined rather than
zero.

## Run it

```sh
git clone https://github.com/amerkarim2/Amer-Karim-Lab-Graph-Plotter.git
cd Amer-Karim-Lab-Graph-Plotter
node --test        # 14 tests, Node 18 or newer
```

Open `index.html` in a browser for the page. No build step, no network calls.

## Files

- `lib.js` — parsing, ticks, axis layout, least squares and residuals (UMD: `require("./lib.js")` in Node, `GraphLib` in the browser).
- `index.html` — the page and the canvas plot.
- `test/lab-graph.test.mjs` — maths tests and page-wiring checks.
- `.github/workflows/ci.yml` — runs the suite on Node 18, 20 and 22.

## Licence

MIT. See `LICENSE`.

Built by Amer Karim.

# Ink Register

**Find the gaps before you print.**

A free, offline registration stress tester for two-color screen-print and Risograph artwork. Instead of trying one attractive-looking mock-up, compare every integer translation in a specified square and see where a second ink might uncover paper.

[**Open the live tool**](https://geist-dev.github.io/ink-register/) · [Latest release](https://github.com/Geist-dev/ink-register/releases/latest) · [Technical article](docs/article.md)

![Ink Register desktop proof showing two-color artwork, interior gaps before and after a candidate spread, and an offset heatmap](docs/proof.jpg)

## Start in 30 seconds

1. Open the live tool, or download the release source ZIP, extract it, and open `index.html`. No server, npm install, API key, account or network is required to run the extracted app.
2. Try the built-in geometric sample. With a ±6px shift window and a 3px candidate spread, the worst exposed interior goes from **1,002 to 449 analysis pixels** across 169 exact offsets.
3. For your own artwork, choose two equal-size grayscale PNG / JPEG / WebP files (one per color). Black means ink; transparent and white mean paper. Click **Load both files**.
4. Choose the shift tolerance, tentative spread and darkness threshold. Run the test, inspect the heatmap or enter an X/Y offset, and compare the two proofs.
5. Save a PNG of the selected proof or JSON of every tested offset, the reference geometry size, and the counts. Your original plates are never edited.

## Why this exists

Print studios describe registration error and the use of trapping to hide unintended paper gaps (see [CCS Imaging Center](https://campus.collegeforcreativestudies.edu/imaging-center/2021/06/22/registration-trapping/) and [MICA Grad Lab](https://gradlab.mica.edu/RisoPrinting)). Existing color previewers are useful: [riso-instant-proofer](https://github.com/axlevxa/riso-instant-proofer) previews grayscale artwork in ink colors, and [Colr's Riso tool](https://colr.app/risograph-color-separator/) describes spot-color separation, halftones and offset drift. Ink Register focuses on a different concrete task: deliberately stress an already separated **two-plate** design against all discrete shifts in a bounded window, expose the gap locations, and quantify the trade-off of a candidate spread. This is a scope distinction based on published documentation, not a claim that no other tool offers similar analysis.

## Understand the result

- Plate A stays fixed. Plate B can move by any integer `(dx,dy)` with both coordinates in `[-r,+r]`. Positive x is right; positive y is down.
- The nominal aligned union is eroded by a square of radius r (paper outside the image counts as empty). Only pixels in this interior are evaluated for newly exposed paper. This intentionally excludes artwork edges and existing paper holes. It can also exclude narrow features; we report the size of the evaluated region and warn if there are no B-only interior pixels.
- The candidate B mask is dilated by a square of radius s. It may add undesirable ink at the outside silhouette or into intentional holes. New overlap with A and new ink outside the aligned union are reported separately at alignment.
- The heatmap uses one scale (the original worst count) for both modes. Maxima may occur at different offsets. Inspect them using **Original worst** / **Spread worst**.
- A zero count is **not** a print-quality guarantee. Thresholding ignores shades, antialiasing and halftones; there is no rotation, fractional shift, paper stretch, spot color profile, dot gain, CMYK, physical unit conversion or press simulation. The preview uses illustrative colors. The tool does not generate production-ready trap plates.

Each file is limited to 32 MiB and 25 megapixels decoded. Equal original dimensions are required; the browser reduces the longer side to at most 512 pixels before thresholding. All coordinates and counts refer to this displayed **analysis grid**, not necessarily original printer pixels. A crop in your image editor may be preferable when very fine features need inspection. The sample is binary, so the threshold slider does not affect it.

## Tests

```sh
node --test tests/engine.test.cjs
# optional browser QA (current Node.js and an installed Chromium)
npm install --no-save --ignore-scripts playwright
npx playwright install chromium
node tests/browser.cjs
# or CHROMIUM_PATH=/path/to/chromium node tests/browser.cjs
```

The dependency-free engine suite executes 9 tests: 720 direct-reference morphology comparisons, 100 synthetic fixtures / 1,156 discrete offsets against an independent pixelwise reference, exact threshold boundaries, known rectangle and sample regressions, empty/zero/error cases, and all 625 shifts at the maximum radius. Local Chromium tests cover desktop and 375px mobile, loading real synthetic PNGs, rejecting dimension mismatch, keyboard and number controls, worst shifts, PNG/JSON exports, no external HTTP requests and no page errors.

The engine is CommonJS-compatible:

```js
const IR = require('./engine.js');
const {a,b,w,h} = IR.sample();
const report = IR.analyze(a,b,w,h,6,3);
console.log(report.worstBefore, report.worstAfter);
```

## Privacy and license

Artwork is decoded and processed in local browser memory. No analytics, uploads, storage or third-party assets. The output is a proof and diagnostic data, not a modified source file. MIT licensed. The code, geometric sample, documentation and tests were prepared with generative AI assistance; numerical and browser checks are reproducible here. No print-shop endorsement or physical press trial is claimed.

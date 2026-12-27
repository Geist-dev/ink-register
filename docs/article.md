# A registration proof should show the worst gap, not just a pretty overprint

*Technical note for Ink Register v1.0.0. Written with AI assistance; all artwork and numerical examples are synthetic. No physical print trial or printer endorsement is claimed.*

Two-color print preparation has a deceptively simple problem: a two-plate design may look perfect on a monitor but shift when printed. If adjacent colors end exactly at the same boundary, a small translation can expose paper between them. The [CCS Imaging Center's registration guidance](https://campus.collegeforcreativestudies.edu/imaging-center/2021/06/22/registration-trapping/) and [MICA's print setup guide](https://gradlab.mica.edu/RisoPrinting) both discuss overlap as one way of reducing those gaps. They do not promise perfect registration. A digital preview cannot replace a press proof.

![A synthetic two-plate design with yellow gap overlay and a discrete stress window](proof.jpg)

## Why not just preview one shifted layer?

A color preview lets a designer see the effect of a chosen offset. For example, [riso-instant-proofer](https://github.com/axlevxa/riso-instant-proofer) describes browser rendering of grayscale artwork in selected ink colors. [Colr's separator](https://colr.app/risograph-color-separator/) documents a different workflow involving spot-color decomposition and registration drift. Both are useful tasks. The question explored here is narrower: given two *already separated* raster plates, how many interior pixels could be lost across an entire translation window, and what is the cost of a candidate spread?

This is not evidence that these other tools cannot answer that question, nor a market-size claim. Their documented workflows motivated a dedicated open diagnostic.

## A bounded, reproducible model

Represent each plate by a binary array: 1 for ink, 0 for paper. Images are converted by calculating weighted RGB darkness on a white backing (alpha reduces the darkness), then applying a threshold. The browser caps the grid at 512 pixels on the longest side; it reports the original and analysis dimensions separately.

Let A be the fixed ink and B the second ink. The aligned artwork is their union U. For a shift limit r, define the evaluated region C as the square erosion of U by r. This requires every neighbor within that square to have nominal ink coverage, with out-of-image pixels treated as paper.

For each integer translation d = (dx,dy), define lost pixels by:

```
G(d) = { p in C : A(p) = 0 and B(p - d) = 0 }
```

The number we plot is |G(d)|. All (2r+1)^2 possible translations are counted. There is no random sampling. A radius of six therefore means 169 shifts. Computing interior losses rather than every lost pixel is deliberate: otherwise a shift that moves an outer silhouette would also count those outside-edge changes as if they were internal gaps. A side effect is that thin design features near paper are excluded from this metric. That is why the app reports evaluated area and warns if there is no B-only interior.

A candidate spread B_s is B dilated by a square of radius s. It cannot remove coverage in this binary model, so for every fixed offset the interior gap count with spread cannot exceed the original. But the extra coverage can be undesirable. The app counts new overlap with A and added ink outside the original aligned union, independently of gap reduction. This is a simple square expansion, **not** a selective production trapping algorithm.

The implementation builds summed-area tables for rectangular neighborhoods. Dilation and erosion cost O(width × height), independent of the window radius. The shift sweep checks only nominal B-only interior pixels, so its work is proportional to the number of such pixels times the number of shifts. The separate loss-map function then reconstructs the exact highlighted pixels for the selected shift. Outside-image samples are paper. The app runs entirely in the browser without packages or uploads.

## What the actual test shows

In the built-in 384 × 256 synthetic poster, a nominal boundary between the two inks bends across a circular shape. Using the displayed default settings, the code reports:

| Measurement | Result |
| --- | ---: |
| Shift tolerance | ±6 analysis pixels |
| Candidate spread | 3 analysis pixels |
| Offsets tested | 169 |
| Evaluated reference interior | 31,796 pixels |
| B-only interior | 15,930 pixels |
| Worst original gap count | 1,002 |
| Worst candidate gap count | 449 |
| Newly overlapping ink at original alignment | 939 pixels |
| Added ink outside nominal artwork at original alignment | 3,051 pixels |

The original worst offset is x=+6, y=−6. A spread of six analysis pixels instead of three eliminates measured gaps in this restricted model. It does not imply a better final print: it may fill spaces the artist intended to leave open. At radius r, a dilation of at least r necessarily covers every original B pixel reachable by a permitted displacement within the evaluated interior. This mathematical guarantee is about binary pixel sets, not printing. The visual proof and the outer-ink metric are both necessary.

A second small known fixture has two touching rectangles in a 20×14 grid. With a two-pixel shift window the worst original interior gap count is 12; adding a two-pixel square spread removes those measured gaps.

## Testing beyond the demo

The nine dependency-free automated tests include:
- 720 morphology comparisons against direct neighborhood enumeration;
- 100 small synthetic fixtures, 1,156 offsets, comparing both before and after counts and reconstructing the loss maps against a separate pixelwise reference;
- known rectangles, the poster regression, invalid input, transparent/threshold boundary behavior and the empty-region case;
- all 625 translations at the maximum tolerance of ±12 on a 512 × 512 sample.

The included browser QA script was also run in Chromium: desktop and a 375-pixel viewport, sample inspection, keyboard and manual shift controls, two matching PNG imports, dimension mismatch rejection, PNG and JSON downloads, and no external HTTP requests or page errors. The test data is generated in the browser. There is no real customer file or statistical claim about production errors.

## Use it carefully

Import equal-sized grayscale plates and choose a tolerance **on the displayed grid**. The app does not translate pixels into physical millimeters because it does not know the paper size, resolution or device registration precision. Large images are resampled; hard thresholding ignores soft tints and halftones; translations are discrete and axis-aligned. Actual press registration may include rotation, paper stretch, dot gain, color changes and other effects. Inspect fine features at the appropriate scale and ask your printer before making actual production traps.

[Try Ink Register](https://geist-dev.github.io/ink-register/) · [Repository and test instructions](https://github.com/Geist-dev/ink-register)

# Colorskin Analysis

A browser app for personal colour analysis. You measure or pick your skin tone, find your undertone and season, and try colours on a 3D model with your colouring: tops, makeup, hair colour and jewellery.

Everything runs on your device. Photos never leave the browser.

> **Status:** work in progress. The undertone result has **not** been validated against professional colour analysis yet. See [What is and isn't validated](#what-is-and-isnt-validated).

## Stack

- Next.js, React, TypeScript, Tailwind
- three.js through React Three Fiber for the 3D models (Draco compressed glTF)
- MediaPipe Face Landmarker for on-device face detection
- Models built in Blender from Blender Studio's CC0 Human Base Meshes

## Run it

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## How the undertone is decided

Source: [`src/lib/evidence.ts`](src/lib/evidence.ts)

| Source | What it is | Weight |
|---|---|---|
| Drape test | You judge your own face next to paired colours, like a colour analyst with fabric | 1 per pair |
| Quiz | Vein colour, gold vs silver, sun reaction | 0.75 per answer |
| Photo hue angle | Measured from the photo | **Does not vote** (see below) |

The photo still feeds the **season** through skin lightness, hair lightness and contrast.

### Why the photo does not vote on undertone

On 396 expert labelled photos from the Deep Armocromia dataset, the measured skin hue angle had the same distribution for every season (median 48 to 49 degrees). The best single hue cut separated warm from cool 49% of the time with leave one out validation, which is chance. Lightness and contrast predicted the right season out of four 41% of the time, against 25% chance.

You can rerun this on the calibration page (`/kalibrasyon`). The dataset is not included in this repo. It is available for research use from its authors: [Deep Armocromia](https://lorenzo-stacchio.github.io/Deep-Armocromia) (Stacchio et al., ECCV Workshops 2024). Load its `annotations.csv` and the RGB image folder on that page; images are processed in the browser.

## What the result screen reports

The result screen used to show a single **confidence** label (high, medium, low). It now shows three separate things:

1. **Your choice:** how many drape pairs you answered and how many of those picked a side
2. **Input agreement:** whether the drape test and the quiz lean the same way
   - `agree` both lean the same way
   - `conflict` they lean opposite ways
   - `oneSource` only one of them leans; the other is missing or undecided
   - `unclear` neither leans
3. **Validated:** what has been checked against an independent reference. Currently nothing.

A source leans only when its mean vote is beyond ±0.2. The same margin sets the neutral band of each source row and of the combined undertone, so a row that reads "nötr-soğuk" always counts as leaning cool. An earlier version used 0.2 for the row label and 0.25 for agreement, so a drape lean of exactly 0.25 read "nötr-soğuk" on screen but counted as undecided. The margin itself is a design choice and has not been tested against real results.

### Why the confidence label was removed

`scripts/evidence-sweep.ts` runs every possible drape and quiz input (16,383 combinations with a result) through the logic and compares the old label with the new one:

```bash
pnpm sweep   # Node 22.6+
```

Output:

```
Old confidence label
  high    9676 (59.1%)
  medium  5610 (34.2%)
  low     1097 (6.7%)

Of the old 'high' results
  every answered drape pair was "same"         320 (3.3%)
  no quiz answers at all                       189 (2.0%)
  drape test undecided (|lean| <= 0.2)         3008 (31.1%)
  drape undecided, quiz alone decides          2068 (21.4%)
  by new input agreement:
    agree      3124 (32.3%)
    oneSource  4908 (50.7%)
    unclear    940 (9.7%)
    conflict   704 (7.3%)

New input agreement
  agree      4092 (25.0%)
  conflict   4092 (25.0%)
  oneSource  6800 (41.5%)
  unclear    1399 (8.5%)
```

About a third of the old "high" results had drape and quiz agreeing. 704 of them had the two sources leaning opposite ways.

The old rule was "high" whenever at least three drape pairs were answered and the sources did not openly conflict. So it mostly measured how much was filled in. Answering three pairs with "same" and skipping the quiz returned **neutral, high confidence** with no directional input at all.

**What this sweep does and does not show.** It counts every input combination once. It describes what the label could mean, not how often real users saw each label. It says nothing about accuracy.

### Holding the drape test fixed

`scripts/drape-fixed.ts` holds a few drape answer sets fixed and runs all 64 quiz answer sets against each, grouped by which way the quiz leans:

```bash
pnpm sweep:fixed
```

With four cool drape answers, a warm quiz always shows `conflict`, and the undertone moves at most one step (to neutral-cool, or stays cool in 3 of 22 cases). With an undecided drape test, the agreement line follows the quiz (`oneSource`), but the undertone mostly stays neutral (15 of 22), because "same" answers count as neutral votes at full weight. Whether "I can't see a difference" should count as evidence for a neutral undertone, or as no evidence, is an open design question. One consequence: with a cool-leaning quiz, skipping the drape test gives cool in 10 of 22 cases, while answering three pairs "same" never does (neutral in 15, neutral-cool in 7).

The old rule is kept in [`scripts/legacy-confidence.ts`](scripts/legacy-confidence.ts) so the comparison stays reproducible.

## What is and isn't validated

| Claim | Status |
|---|---|
| Photo hue angle does not separate warm from cool | Measured, 396 photos, Deep Armocromia |
| Photo lightness and contrast carry some season signal | Measured, 41% on 4 seasons vs 25% chance |
| Old confidence label mostly measured completeness | Measured, exhaustive input sweep |
| "Same" drape answers pull the undertone toward neutral, even against a clear quiz | Measured, drape-fixed sweep (`pnpm sweep:fixed`) |
| ±0.2 is the right margin for "leaning" | **Not validated**, design choice |
| Drape test and quiz give the right undertone | **Not validated** |
| `agree` results are more accurate than others | **Not validated** |
| Individual drape pairs carry signal | **Not validated** |
| The drape test gives the same answer when one person repeats it | **Not validated**, repeat run added to the blind test |
| "I can't see a difference" is evidence for a neutral undertone | **Not validated**, open design question (see `pnpm sweep:fixed`) |

The planned blind user test is in [`docs/kullanici-testi.md`](docs/kullanici-testi.md) (Turkish): 15 to 20 people who already had a professional fabric draping, across skin tones, with their professional result revealed only after the test. Results will be reported as counts per label (for example 5 of 6), with participants who could not finish the drape pairs reported separately. Any drape pair that is changed or dropped based on this group will be rechecked with a fresh group. Each participant also repeats the drape test once in the same session, so test-retest consistency is reported before accuracy.

## Project layout

```
src/lib/evidence.ts           undertone decision, input agreement
src/lib/color.ts              CIELAB conversion, season thresholds
src/lib/colorAnalysis.ts      skin, hair and eye sampling from landmarks
src/components/TryOn.tsx      main flow and result screen
src/components/analysis/      photo analysis, drape test, calibration, dataset eval
src/app/kalibrasyon/          calibration and dataset evaluation page
scripts/evidence-sweep.ts     every drape + quiz input, old label vs new (pnpm sweep)
scripts/drape-fixed.ts        drape held fixed, quiz varied (pnpm sweep:fixed)
scripts/legacy-confidence.ts  the old confidence rule, frozen for comparison
docs/kullanici-testi.md       blind user test plan
```

The interface is in Turkish.

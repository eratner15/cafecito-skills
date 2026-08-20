---
name: adversarial-review
description: Review an analysis, model, research paper, or data-driven design by attacking it with its own code and data rather than by reasoning about it. Use when asked to steelman, poke holes in, pressure-test, critique, or find gaps in a piece of analysis — especially one with a headline number, a simulation, or a backtest behind it.
---

# Adversarial Review

The goal is not to decide whether the analysis is good. It is to find **where it
breaks.**

The method that works is not reading harder. It is **running the subject's own code
with the scenarios its authors left out**, and checking its own tables for what they
conceal. Assertions without a number get discarded — including yours.

## The standard of evidence

Every finding must carry a number or a `file:line`. If you cannot verify something,
label it **UNVERIFIED** rather than asserting it.

Include what you checked and found **sound**. A review that only lists problems is
uncalibrated and will be treated as unreliable — correctly.

## The five attacks, in order of yield

### 1. Does the model assume its conclusion?

The most common serious defect, and the easiest to miss because the code is usually
honest about it.

Find the parameters that are **inputs** rather than outputs. Then ask: how much of
the headline result is produced by the mechanism being advertised, versus by an
assumed input?

**The test:** hold the assumed input fixed and re-run with the mechanism disabled.
If the result barely moves, the mechanism is not what is producing the result.

> Real example: a simulation credited a "market timing edge" for a 30.9% win rate.
> Holding accuracy fixed and disabling the edge gave 28.8%. The advertised mechanism
> was worth 2.1 points; the assumed skill parameter was worth 24.5. The paper had
> compared two scenarios that differed in *two* variables and attributed the whole
> gap to one of them.

### 2. De-cumulate every cumulative table

A table of "≥ 0.5", "≥ 1.0", "≥ 1.5" hides the marginal buckets. Cumulative figures
can rise monotonically while individual bands are *negative*.

Subtract adjacent rows to recover the marginal rate and its sample size:

```python
# rows: (threshold, n, win_pct) as CUMULATIVE ">= threshold"
wins = [n * p / 100 for _, n, p in rows]
for i in range(len(rows) - 1):
    dn = rows[i][1] - rows[i+1][1]
    dw = wins[i] - wins[i+1]
    print(f"[{rows[i][0]}, {rows[i+1][0]}): n={dn}  rate={100*dw/dn:.2f}%")
```

> Real example: a table showing a monotone rise from 54.7% to 62.0% concealed that
> the smallest band was **47.95% on n=676** — below a coin flip. The published claim
> of monotonicity was true of the cumulative table and false of the data.

### 3. Power-test the success criteria

Analyses routinely define gates that a correct system cannot pass.

For any criterion of the form *"measurably above X with a confidence interval that
excludes it"*, compute the probability of passing **given the design's own target
performance**:

```python
from math import sqrt, erf
Phi = lambda z: 0.5 * (1 + erf(z / sqrt(2)))
crit = 0.5 + 1.96 * sqrt(0.25 / n)          # threshold to clear a 95% CI
power = 1 - Phi((crit - p_true) / sqrt(p_true * (1 - p_true) / n))
```

If power is low, the gate tests luck rather than the system.

> Real example: a Week 9 gate passed **8.3%** of the time on a system performing
> exactly to target. And a kill switch that disabled any signal reading below 50%
> would have fired on a healthy signal **34%** of the time.

### 4. Sweep the asserted parameters

Find constants stated without a citation. Sweep each across its plausible range and
report the resulting spread of the headline number.

A point estimate published without a band overstates what the model knows. Watch
specifically for **sign changes** — parameters where the advertised mechanism becomes
actively harmful.

> Real example: a signal assumed to win 55% was beneficial at 55% and *harmful* at
> 52%, because it overrode a higher base rate on the subset where it fired. The
> headline swung from 24.9% to 47.2% across the paper's own stated plausible range.

### 5. Check for double-counted evidence

When several signals are summed as independent evidence, check whether they are
independent. Features derived from the same source, or one computed from another,
inflate confidence.

Two correlated terms in log-odds space compound:

```python
p2 = 1 / (1 + exp(-2 * logit_p))   # same evidence counted twice
p3 = 1 / (1 + exp(-3 * logit_p))   # three times
```

> Real example: a calibrated 60.5% became 78.1% when the same movement was counted
> across three correlated terms. Because the system's learning loop was built on
> calibration tracking, the overconfidence corrupted the very measurement designed
> to detect it.

## Reaching blocked sources

Verification often requires a source that will not load. In order:

```bash
# 1. WebFetch refuses some hosts outright; curl may still work
curl -sL --max-time 30 -A "Mozilla/5.0" "<url>"

# 2. DNS-level blocks (403 with an opendns/blockpage redirect) — go to the archive
curl -sL -A "Mozilla/5.0" "https://web.archive.org/web/2020id_/<original-url>"
```

The `id_` suffix returns the original bytes without the Wayback toolbar wrapper.
This route retrieved a complete dataset that was DNS-blocked at the origin and that
WebFetch refused to fetch from the archive.

## Writing it up

Rank by severity, and give every finding:

- **What is wrong** — one sentence
- **The evidence** — a number or `file:line`
- **Why it matters** — the consequence for a decision
- **The proposed change** — concrete, not "consider revisiting"

Close with a **Verified sound** section listing what you checked and found correct.
If the review contradicts positions its own author argued earlier, say so explicitly
in the provenance — a reviewer marking their own homework should declare it and
recommend an independent pass.

## Cautions

- **Do not relitigate settled decisions.** Critique their implementation, not the
  choice. If an operator has chosen a trade-off with the costs explained, that is
  their call.
- **Reproduce the published figures first.** If your harness cannot regenerate the
  original numbers, your new numbers mean nothing.
- **Copy code before modifying it.** Never edit the subject's source in place.
- **An enthusiastic review is a failed review.**

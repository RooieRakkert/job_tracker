---
title: A/B Testing & Experimentation
summary: Design, power and sample size, analysis, variance reduction (CUPED), pitfalls, network effects, causal alternatives.
---

# A/B Testing and Experimentation

The most-asked DS topic at big tech. Structure answers as: **goal → metrics → design →
power → run → analyse → decide**.

## Design checklist

1. **Hypothesis**: change X will improve metric Y because Z.
2. **Metrics**:
   - **Primary / OEC** (overall evaluation criterion): sensitive, attributable, aligned with
     long-term value (e.g. sessions per user, not clicks on the new button).
   - **Guardrails**: latency, crashes, revenue, unsubscribes; must not degrade.
   - **Secondary / diagnostic** metrics explain the mechanism.
3. **Randomization unit**: user (most common), session, page view, device, cluster/region.
   Unit of randomization should match (or be coarser than) unit of analysis, otherwise use the delta method.
4. **Population / triggering**: analyse only users who could see the change (triggered analysis) to reduce dilution.
5. **Sample size and duration**: from power analysis; run whole weeks (weekly seasonality), fix
   duration in advance.
6. **Ramp**: 1% → 5% → 50% to catch bugs before full exposure.

## Statistics

Two-sample test for difference in means $\Delta = \bar x_T - \bar x_C$:

$$
z = \frac{\bar x_T - \bar x_C}{\sqrt{\frac{s_T^2}{n_T} + \frac{s_C^2}{n_C}}}
$$

- **p-value**: probability of data at least this extreme if $H_0$ (no effect) is true. Not the
  probability that $H_0$ is true.
- $\alpha$ = type I error (false positive, usually 0.05); $\beta$ = type II (false negative);
  **power** $= 1 - \beta$ (usually 0.8).
- 95% CI: $\Delta \pm 1.96 \cdot SE$. Report relative lift with CI, not only p-value.
- Proportions: $s^2 = p(1-p)$. Large samples → CLT makes the t/z-test fine even for skewed metrics,
  but heavy tails (revenue) need winsorizing / capping or bootstrap.

**Sample size** per group for a two-sided test, minimum detectable effect $\delta$:

$$
n \approx \frac{2\,(z_{1-\alpha/2} + z_{1-\beta})^2\, \sigma^2}{\delta^2} \approx \frac{16\,\sigma^2}{\delta^2} \quad (\alpha=0.05,\ \text{power}=0.8)
$$

Halving the MDE quadruples the sample size. Example: baseline conversion 10%, detect +1pp
absolute → $\sigma^2 = 0.09$, $n \approx 16 \cdot 0.09 / 0.0001 = 14{,}400$ per group.

## Ratio metrics and the delta method

Metrics like CTR = clicks / page views when randomizing by user: page views are not
independent. Treat as ratio of user-level means $\bar Y / \bar X$ and use the **delta method**:

$$
\text{Var}\left(\frac{\bar Y}{\bar X}\right) \approx \frac{1}{n\,\mu_X^2}\left(\sigma_Y^2 - 2\frac{\mu_Y}{\mu_X}\sigma_{XY} + \frac{\mu_Y^2}{\mu_X^2}\sigma_X^2\right)
$$

(or bootstrap at the user level). Naive per-page-view variance underestimates SE → false positives.

## Variance reduction

- **CUPED**: use the pre-experiment value $X$ of the metric as a covariate:

$$
Y_{cv} = Y - \theta(X - \bar X), \qquad \theta = \frac{\text{Cov}(Y, X)}{\text{Var}(X)}
$$

  Variance shrinks by a factor $1 - \rho^2$. Unbiased because $X$ is independent of assignment.
  Equivalent to regression adjustment (ANCOVA).
- Stratification / post-stratification, triggered analysis, capping outliers, more sensitive
  proxy metrics.

## Pitfalls

- **Peeking**: checking repeatedly and stopping at significance inflates false positives (to
  30%+). Fix: fixed horizon, or **sequential testing** (group sequential with alpha spending,
  mSPRT / always-valid p-values).
- **Multiple testing**: many metrics or variants. Bonferroni ($\alpha/m$, conservative) or
  Benjamini-Hochberg (controls FDR). Pre-register the primary metric.
- **Sample ratio mismatch (SRM)**: observed split differs from design (chi-squared test,
  e.g. $p < 0.001$). Signals a bug in assignment, logging or bots; results untrustworthy.
- **Novelty and primacy effects**: early behaviour differs; look at effect over time, run longer, or analyse new users.
- **Simpson's paradox**: aggregated effect differs from segment effects due to mix changes (e.g. ramp changes over days).
- **Underpowered tests**: non-significant ≠ no effect; significant winners are inflated (winner's curse).
- **Segment fishing**: post-hoc slicing finds spurious effects; treat as hypotheses for a new test.
- **Interference / network effects** (SUTVA violated): social features, two-sided marketplaces
  (drivers/riders), shared budgets/inventory. Fix with **cluster randomization** (graph
  clusters, geo), **switchback** tests (alternate treatment over time windows, per region),
  or budget-split designs. Expect higher variance.
- **Long-term effects**: short tests miss learning effects; use holdouts (long-running control
  group) and surrogate metrics.

## When you can't A/B test: causal inference

| Method | Idea | Key assumption |
| --- | --- | --- |
| Difference-in-differences | compare change over time vs control group | parallel trends |
| Synthetic control | weighted combo of control units mimics treated pre-period | good pre-period fit |
| Regression discontinuity | compare just above/below a cutoff | no manipulation at cutoff |
| Instrumental variables | instrument affects outcome only via treatment | exclusion restriction |
| Propensity matching / IPW | balance observed covariates | no unobserved confounding |
| Interrupted time series | model counterfactual from pre-trend | no concurrent shocks |

Also: **multi-armed bandits** (Thompson sampling) when you want to minimise regret rather than
estimate an effect precisely; **heterogeneous treatment effects** with uplift models / causal forests for targeting.

## Interview questions

- How long should we run this test? *Power analysis on the primary metric's variance and MDE, round up to full weeks.*
- Test result is significant on day 3 but not day 14. Why? *Novelty effect, peeking, or regression to the mean.*
- Treatment and control have 50.6% / 49.4% of users with 2M users. Problem? *Yes, SRM; investigate before reading results.*
- How would you test a new pricing algorithm for a ride-sharing app? *Interference via shared drivers: switchback or geo-randomization.*
- Metric moved up but revenue went down. What do you do? *Check guardrails, segments, mechanism; decision trade-off with stakeholders.*
- Explain p-value to a PM. *If the change had no effect, how surprising would this data be.*
- How does CUPED work and when does it help most? *Pre-period covariate; when the metric is stable per user (high correlation).*

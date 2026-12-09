---
title: Evaluation Metrics
summary: Classification, regression, ranking and calibration metrics with when-to-use and pitfalls.
---

# Evaluation Metrics

Pick the metric that matches the **decision** and **cost of errors**, and report it with a
baseline and a confidence interval.

## Classification

Confusion matrix: TP, FP, TN, FN.

| Metric | Formula | Use when |
| --- | --- | --- |
| Accuracy | $\frac{TP+TN}{N}$ | balanced classes, equal error costs |
| Precision | $\frac{TP}{TP+FP}$ | false positives are costly (spam filter, alerts) |
| Recall / TPR | $\frac{TP}{TP+FN}$ | false negatives are costly (fraud, disease) |
| Specificity / TNR | $\frac{TN}{TN+FP}$ | |
| FPR | $\frac{FP}{FP+TN}$ | x-axis of ROC |
| F1 | $\frac{2PR}{P+R}$ | single number balancing P and R |
| $F_\beta$ | $(1+\beta^2)\frac{PR}{\beta^2P + R}$ | $\beta > 1$ weights recall more |

- **ROC AUC**: probability a random positive scores above a random negative. Threshold- and
  prior-independent. Can look great on heavily imbalanced data because FPR has a huge denominator.
- **PR AUC / average precision**: focuses on the positive class; baseline equals the positive
  rate. Prefer it for rare positives (fraud, CTR).
- **Log loss** (cross-entropy): $-\frac1N\sum [y\log p + (1-y)\log(1-p)]$. Proper scoring rule:
  rewards calibrated probabilities. Punishes confident mistakes hard.
- **MCC**: correlation between prediction and truth, robust to imbalance.
- **Multi-class**: macro average (each class equal), micro (each sample equal, equals accuracy
  for single-label), weighted (by support). Top-k accuracy.
- **Threshold choice** is a business decision: maximise expected value using costs, fix
  precision at X and maximise recall, or use capacity (top-k alerts per day).

## Regression

| Metric | Formula | Notes |
| --- | --- | --- |
| MSE / RMSE | $\frac1n\sum (y-\hat y)^2$ | optimal prediction is the mean; outlier-sensitive |
| MAE | $\frac1n\sum \lvert y-\hat y\rvert$ | optimal prediction is the median; robust |
| Huber | quadratic near 0, linear beyond $\delta$ | robust training loss |
| MAPE | $\frac1n\sum \lvert (y-\hat y)/y\rvert$ | scale-free, fails near zero |
| $R^2$ | $1 - \frac{SS_{res}}{SS_{tot}}$ | variance explained; can be negative out-of-sample |
| RMSLE | RMSE on $\log(1+y)$ | relative errors, under-prediction penalised more |
| Quantile (pinball) | see forecasting note | prediction intervals |

Tip: the loss you train with implies which statistic you predict (mean vs median vs quantile).

## Ranking

Relevance $rel_i$ at position $i$, cut-off $K$.

- **Precision@K** = relevant in top K / K. **Recall@K** = relevant in top K / all relevant.
- **MRR** = mean over queries of $1/\text{rank of first relevant}$. Good when only one answer matters.
- **MAP**: mean over queries of average precision (precision at each relevant hit, averaged).
- **NDCG@K**: graded relevance with log position discount:

$$
DCG@K = \sum_{i=1}^K \frac{2^{rel_i} - 1}{\log_2(i+1)}, \qquad NDCG@K = \frac{DCG@K}{IDCG@K}
$$

- Online: CTR, dwell time, successful sessions, interleaving win rate.
- Pitfall: offline labels come from logged (biased) exposures; unseen items are not negatives.

## Calibration

A model is calibrated if, among predictions $p \approx 0.8$, about 80% are positive. Matters
when probabilities feed decisions: bidding, expected value, risk scores, combining models.

- **Reliability diagram**: bin predictions, plot mean predicted vs observed rate.
- **ECE** (expected calibration error): $\sum_b \frac{n_b}{N}\lvert \text{acc}_b - \text{conf}_b\rvert$.
  Depends on binning.
- **Brier score**: $\frac1N\sum (p - y)^2$, proper scoring rule = calibration + refinement.
- Fix with **Platt scaling** (logistic on scores; few params, good for SVM-like sigmoids),
  **isotonic regression** (non-parametric, needs more data), **temperature scaling** (deep nets).
  Fit on a held-out set, not the training set.
- Things that break calibration: class re-weighting / downsampling (correct with
  $p' = \frac{p}{p + (1-p)/w}$ when a fraction $w$ of negatives was kept), boosting, focal loss, dataset shift.
- AUC is unaffected by calibration (rank-based); log loss and Brier are.

## Choosing and reporting

- Offline metric should correlate with the online metric; validate that correlation.
- Use **confidence intervals** (bootstrap) and compare against simple baselines.
- **Slice** metrics by segment (country, device, new vs returning) to catch regressions and fairness issues.
- For imbalanced data: PR AUC, recall at fixed precision, not accuracy.

## Interview questions

- ROC AUC vs PR AUC on 0.1% positives? *PR AUC; ROC is dominated by the many easy negatives.*
- Your model has 99% accuracy on fraud. Good? *Probably not; check precision/recall, base rate 1%.*
- Why might log loss improve but AUC stay flat? *Better calibration, same ranking.*
- You downsampled negatives 10x. What happens to predicted probabilities? *Inflated; re-calibrate.*
- How would you evaluate a search ranking change? *NDCG offline on judged queries, then interleaving / A/B.*
- MAE vs RMSE? *RMSE when large errors are disproportionately bad; MAE for robustness.*

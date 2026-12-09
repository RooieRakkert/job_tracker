---
title: Bias-Variance & Model Selection
summary: Decomposition, under/overfitting, cross-validation, leakage, hyperparameter search, information criteria.
---

# Bias-Variance and Model Selection

## Decomposition

For squared loss, with $y = f(x) + \varepsilon$, $\text{Var}(\varepsilon) = \sigma^2$, and
$\hat f$ trained on a random dataset:

$$
\mathbb E\big[(y - \hat f(x))^2\big] = \underbrace{\big(\mathbb E[\hat f(x)] - f(x)\big)^2}_{\text{bias}^2} + \underbrace{\mathbb E\big[(\hat f(x) - \mathbb E[\hat f(x)])^2\big]}_{\text{variance}} + \underbrace{\sigma^2}_{\text{irreducible}}
$$

- **High bias** (underfit): train and validation error both high, close together. Fix with a
  richer model, more features, less regularization, longer training.
- **High variance** (overfit): train error low, validation error much higher. Fix with more
  data, regularization, simpler model, bagging, early stopping, feature selection, augmentation.
- **Learning curves** (error vs training set size) tell them apart: converging high curves =
  bias; large persistent gap = variance (more data will help).
- Ensembles: **bagging reduces variance** (averages correlated-but-not-identical models),
  **boosting reduces bias** (sequentially fits residuals).
- **Double descent**: in heavily over-parameterised models, test error can fall again past the
  interpolation threshold; the classic U-curve is not the whole story for deep nets.

## Data splits

- **Train / validation / test**: tune on validation, report once on test. Reusing test for
  decisions leaks it.
- **k-fold CV** (k = 5 or 10): lower-variance estimate, k times the cost. Report mean ± std.
- **Stratified** k-fold for classification (keep class ratios), especially when imbalanced.
- **Group** k-fold when rows share an entity (user, patient, session); all of an entity's rows go in one fold.
- **Time-series split** (rolling origin) when order matters; never shuffle the future into training.
- **Nested CV**: inner loop tunes hyperparameters, outer loop estimates generalization of
  the whole procedure. Use when data is small and you need an unbiased estimate.
- LOOCV: almost unbiased, high variance, expensive (except closed form for linear models).

## Data leakage (top interview topic)

- **Target leakage**: features computed using the label or information after the prediction
  time (e.g. "account closed" when predicting churn, aggregates over the full period).
- **Train-test contamination**: fitting scalers / imputers / feature selection / target
  encoders on all data before splitting. Put preprocessing **inside** the CV pipeline
  (`sklearn.pipeline.Pipeline`).
- Duplicates or near-duplicates across splits; same user in train and test.
- Symptom: suspiciously good offline results that collapse in production.

## Hyperparameter search

| Method | Idea | When |
| --- | --- | --- |
| Grid search | all combinations | 1-2 params, cheap models |
| Random search | sample the space | better than grid when few params matter (Bergstra & Bengio) |
| Bayesian optimization | surrogate (GP / TPE) + acquisition function | expensive evaluations (Optuna, Hyperopt) |
| Successive halving / Hyperband | kill bad configs early | many configs, iterative training |
| Population-based training | evolve configs during training | large deep learning runs |

Search learning rates and regularization strengths on a **log scale**.

## Model comparison

- **Information criteria** (likelihood models, penalise parameters $k$, $n$ samples):
  $\text{AIC} = 2k - 2\ln \hat L$, $\text{BIC} = k\ln n - 2\ln \hat L$. BIC penalises more,
  picks simpler models; lower is better. Only compare on the same data.
- **Statistical tests between models**: paired t-test over CV folds is optimistic (folds overlap);
  use corrected resampled t-test, 5x2 CV, or McNemar's test on a single test set. Bootstrap CIs on the metric difference.
- **Occam's razor**: among models within noise of the best, prefer the simpler one
  (cheaper to serve, debug and explain). "One standard error rule".
- Consider latency, cost, interpretability, robustness to drift and maintenance burden, not only the metric.

## Feature selection

- Filter: correlation, mutual information, chi-squared (fast, ignores interactions).
- Wrapper: recursive feature elimination, forward/backward selection (expensive, overfit risk).
- Embedded: L1, tree importances. Prefer **permutation importance** or SHAP over impurity
  importance (biased to high-cardinality features).
- Always select **inside** the CV loop.

## Imbalanced data

- Use appropriate metrics (PR AUC, recall at precision).
- Class weights or resampling (undersample majority, SMOTE oversampling) inside CV only.
- Threshold tuning often matters more than resampling.
- Re-calibrate probabilities if you resampled.

## Interview questions

- Explain the bias-variance trade-off with an example. *k in kNN: small k = low bias, high
  variance; large k = smooth, high bias.*
- Your validation score is much better than production. Why? *Leakage, distribution shift,
  wrong split (random instead of time or group), training/serving skew.*
- How does regularization strength relate to bias and variance? *More regularization: higher bias, lower variance.*
- When would you use group k-fold? *Multiple rows per user, to measure generalization to new users.*
- Random vs grid search? *Random explores more distinct values of the important hyperparameters for the same budget.*
- Does more data always help? *Only reduces variance; a high-bias model plateaus.*
